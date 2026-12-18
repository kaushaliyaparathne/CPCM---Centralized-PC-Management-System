
'use strict';

const express = require('express');
const db = require('../config/db');

const router = express.Router();

// ==================================================
// TABLE COLUMN CACHE
// ==================================================

const columnCache = {};

function normalizeColumnName(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

async function getColumns(tableName) {
    if (columnCache[tableName]) {
        return columnCache[tableName];
    }

    const allowedTables = [
        'pcs',
        'software_install_targets',
        'software_install_requests',
        'approved_software'
    ];

    if (!allowedTables.includes(tableName)) {
        throw new Error(`Invalid table name: ${tableName}`);
    }

    const [rows] = await db.query(
        `SHOW COLUMNS FROM \`${tableName}\``
    );

    const columns = new Map();

    rows.forEach(row => {
        columns.set(
            normalizeColumnName(row.Field),
            row.Field
        );
    });

    columnCache[tableName] = columns;

    return columns;
}

function findColumn(columns, possibleNames) {
    for (const name of possibleNames) {
        const normalized = normalizeColumnName(name);

        if (columns.has(normalized)) {
            return columns.get(normalized);
        }
    }

    return null;
}

function requireColumn(columns, possibleNames, tableName) {
    const column = findColumn(columns, possibleNames);

    if (!column) {
        throw new Error(
            `Required database column missing in ${tableName}: ${possibleNames.join(' / ')}`
        );
    }

    return column;
}

function quoteIdentifier(name) {
    return `\`${String(name).replace(/`/g, '``')}\``;
}

async function getColumnNames(tableName) {
    const columns = await getColumns(tableName);
    return [...columns.values()];
}

// ==================================================
// SOFTWARE STATUS SUMMARY
// ==================================================

function calculateSoftwareSummary(rows) {
    const summary = {
        total: rows.length,
        success: 0,
        failed: 0,
        pending: 0,
        other: 0
    };

    rows.forEach(row => {
        const value = String(row.status || '').toLowerCase();

        if (['success', 'completed', 'installed'].includes(value)) {
            summary.success++;
        } else if (['failed', 'error'].includes(value)) {
            summary.failed++;
        } else if (
            ['pending', 'queued', 'installing', 'running'].includes(value)
        ) {
            summary.pending++;
        } else {
            summary.other++;
        }
    });

    return summary;
}

// ==================================================
// PC SUMMARY REPORT
// GET /api/reports/summary
// ==================================================

router.get('/summary', async (req, res) => {
    try {
        const columns = await getColumns('pcs');

        const statusColumn = requireColumn(
            columns,
            ['status'],
            'pcs'
        );

        const [rows] = await db.query(`
            SELECT
                COUNT(*) AS total,

                SUM(
                    CASE
                        WHEN LOWER(${quoteIdentifier(statusColumn)}) = 'online'
                        THEN 1 ELSE 0
                    END
                ) AS online,

                SUM(
                    CASE
                        WHEN LOWER(${quoteIdentifier(statusColumn)}) = 'offline'
                        THEN 1 ELSE 0
                    END
                ) AS offline

            FROM pcs
        `);

        const total = Number(rows[0].total || 0);
        const online = Number(rows[0].online || 0);
        const offline = Number(rows[0].offline || 0);

        return res.json({
            success: true,
            data: {
                total,
                online,
                offline,
                other: Math.max(0, total - online - offline)
            }
        });

    } catch (error) {
        console.error('PC Summary Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to load PC summary.'
        });
    }
});

// ==================================================
// PC DETAILS REPORT
// GET /api/reports/pcs
// ==================================================

router.get('/pcs', async (req, res) => {
    try {
        const columns = await getColumns('pcs');

        const possibleFields = [
            'id',
            'display_id',
            'pc_name',
            'ip_address',
            'assigned_table',
            'position_slot',
            'os',
            'status',
            'last_seen',
            'meshcentral_node_id'
        ];

        const fields = possibleFields
            .map(field => {
                const actual = findColumn(columns, [field]);

                return actual
                    ? { actual, alias: field }
                    : null;
            })
            .filter(Boolean);

        if (!fields.length) {
            throw new Error('No PC report columns found.');
        }

        const conditions = [];
        const values = [];

        const search = String(req.query.search || '').trim();
        const status = String(req.query.status || '').trim();
        const table = String(req.query.table || '').trim();

        if (search) {
            const searchNames = [
                'pc_name',
                'ip_address',
                'os',
                'assigned_table'
            ];

            const searchFields = searchNames
                .map(name => findColumn(columns, [name]))
                .filter(Boolean);

            if (searchFields.length) {
                conditions.push(
                    `(${searchFields.map(
                        field => `${quoteIdentifier(field)} LIKE ?`
                    ).join(' OR ')})`
                );

                searchFields.forEach(() => {
                    values.push(`%${search}%`);
                });
            }
        }

        const statusColumn = findColumn(columns, ['status']);

        if (status && status.toLowerCase() !== 'all' && statusColumn) {
            conditions.push(
                `LOWER(${quoteIdentifier(statusColumn)}) = LOWER(?)`
            );

            values.push(status);
        }

        const assignedTableColumn = findColumn(
            columns,
            ['assigned_table']
        );

        if (
            table &&
            table.toLowerCase() !== 'all' &&
            assignedTableColumn
        ) {
            conditions.push(
                `${quoteIdentifier(assignedTableColumn)} = ?`
            );

            values.push(table);
        }

        const where = conditions.length
            ? `WHERE ${conditions.join(' AND ')}`
            : '';

        const orderColumn =
            findColumn(columns, ['display_id']) ||
            findColumn(columns, ['id']);

        if (!orderColumn) {
            throw new Error('PC table requires an id or display_id column.');
        }

        const selectFields = fields.map(field => {
            if (field.actual === field.alias) {
                return quoteIdentifier(field.actual);
            }

            return `${quoteIdentifier(field.actual)} AS ${quoteIdentifier(field.alias)}`;
        });

        const [rows] = await db.query(`
            SELECT ${selectFields.join(', ')}
            FROM pcs
            ${where}
            ORDER BY ${quoteIdentifier(orderColumn)} ASC
        `, values);

        return res.json({
            success: true,
            count: rows.length,
            data: rows
        });

    } catch (error) {
        console.error('PC Report Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to load PC report.'
        });
    }
});

// ==================================================
// PC FULL EXPORT
// GET /api/reports/export/pcs
// ==================================================

router.get('/export/pcs', async (req, res) => {
    try {
        const columns = await getColumns('pcs');

        const orderColumn =
            findColumn(columns, ['display_id']) ||
            findColumn(columns, ['id']);

        const orderBy = orderColumn
            ? `ORDER BY ${quoteIdentifier(orderColumn)} ASC`
            : '';

        const [rows] = await db.query(`
            SELECT *
            FROM pcs
            ${orderBy}
        `);

        return res.json({
            success: true,
            report: 'PC Management Full Export',
            count: rows.length,
            columns: await getColumnNames('pcs'),
            data: rows
        });

    } catch (error) {
        console.error('PC Full Export Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to export all PC details.',
            error: error.message
        });
    }
});

// ==================================================
// SOFTWARE DEPLOYMENT REPORT
// GET /api/reports/software-deployments
// FILTERED DASHBOARD DATA
// ==================================================

router.get('/software-deployments', async (req, res) => {
    try {
        const targetColumns = await getColumns(
            'software_install_targets'
        );

        const requestColumns = await getColumns(
            'software_install_requests'
        );

        const softwareColumns = await getColumns(
            'approved_software'
        );

        const targetId = requireColumn(
            targetColumns, ['id'], 'software_install_targets'
        );

        const targetRequestId = requireColumn(
            targetColumns,
            ['requestid', 'request_id'],
            'software_install_targets'
        );

        const targetPcId = requireColumn(
            targetColumns,
            ['pcid', 'pc_id'],
            'software_install_targets'
        );

        const targetPcName = requireColumn(
            targetColumns,
            ['pcname', 'pc_name', 'pc name'],
            'software_install_targets'
        );

        const targetStatus = requireColumn(
            targetColumns, ['status'], 'software_install_targets'
        );

        const targetMessage = requireColumn(
            targetColumns, ['message'], 'software_install_targets'
        );

        const targetStartedAt = requireColumn(
            targetColumns,
            ['startedat', 'started_at', 'started at'],
            'software_install_targets'
        );

        const targetCompletedAt = requireColumn(
            targetColumns,
            ['completedat', 'completed_at', 'completed at'],
            'software_install_targets'
        );

        const requestId = requireColumn(
            requestColumns, ['id'], 'software_install_requests'
        );

        const requestSoftwareId = requireColumn(
            requestColumns,
            ['softwareid', 'software_id'],
            'software_install_requests'
        );

        const requestedAt = requireColumn(
            requestColumns,
            ['requestedat', 'requested_at', 'requested at'],
            'software_install_requests'
        );

        const requestedBy = requireColumn(
            requestColumns,
            ['requestedby', 'requested_by', 'requested by'],
            'software_install_requests'
        );

        const softwareId = requireColumn(
            softwareColumns, ['id'], 'approved_software'
        );

        const softwareName = requireColumn(
            softwareColumns,
            ['softwarename', 'software_name', 'software name'],
            'approved_software'
        );

        const softwareVersion = requireColumn(
            softwareColumns, ['version'], 'approved_software'
        );

        const conditions = [];
        const values = [];

        const search = String(req.query.search || '').trim();
        const status = String(req.query.status || '').trim();
        const from = String(req.query.from || '').trim();
        const to = String(req.query.to || '').trim();

        if (search) {
            conditions.push(`(
                s.${quoteIdentifier(softwareName)} LIKE ?
                OR s.${quoteIdentifier(softwareVersion)} LIKE ?
                OR t.${quoteIdentifier(targetPcName)} LIKE ?
                OR CAST(t.${quoteIdentifier(targetPcId)} AS CHAR) LIKE ?
                OR CAST(t.${quoteIdentifier(targetId)} AS CHAR) LIKE ?
            )`);

            for (let i = 0; i < 5; i++) {
                values.push(`%${search}%`);
            }
        }

        if (status && status.toLowerCase() !== 'all') {
            conditions.push(
                `LOWER(t.${quoteIdentifier(targetStatus)}) = LOWER(?)`
            );

            values.push(status);
        }

        if (from) {
            conditions.push(
                `DATE(r.${quoteIdentifier(requestedAt)}) >= ?`
            );

            values.push(from);
        }

        if (to) {
            conditions.push(
                `DATE(r.${quoteIdentifier(requestedAt)}) <= ?`
            );

            values.push(to);
        }

        const where = conditions.length
            ? `WHERE ${conditions.join(' AND ')}`
            : '';

        const [rows] = await db.query(`
            SELECT
                t.${quoteIdentifier(targetId)} AS target_id,
                r.${quoteIdentifier(requestId)} AS request_id,
                s.${quoteIdentifier(softwareName)} AS software_name,
                s.${quoteIdentifier(softwareVersion)} AS version,
                t.${quoteIdentifier(targetPcId)} AS pc_id,
                t.${quoteIdentifier(targetPcName)} AS pc_name,
                t.${quoteIdentifier(targetStatus)} AS status,
                t.${quoteIdentifier(targetMessage)} AS message,
                r.${quoteIdentifier(requestedBy)} AS requested_by,
                r.${quoteIdentifier(requestedAt)} AS requested_at,
                t.${quoteIdentifier(targetStartedAt)} AS started_at,
                t.${quoteIdentifier(targetCompletedAt)} AS completed_at

            FROM software_install_targets t

            LEFT JOIN software_install_requests r
                ON t.${quoteIdentifier(targetRequestId)}
                = r.${quoteIdentifier(requestId)}

            LEFT JOIN approved_software s
                ON r.${quoteIdentifier(requestSoftwareId)}
                = s.${quoteIdentifier(softwareId)}

            ${where}

            ORDER BY t.${quoteIdentifier(targetId)} DESC
        `, values);

        return res.json({
            success: true,
            count: rows.length,
            summary: calculateSoftwareSummary(rows),
            data: rows
        });

    } catch (error) {
        console.error('Software Deployment Report Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to load Software Deployment Report.',
            error: error.message
        });
    }
});

// ==================================================
// SOFTWARE FULL EXPORT
// GET /api/reports/export/software-deployments
//
// Exports all records from all three tables separately.
// Also includes joined deployment details.
// No dashboard filters are applied.
// ==================================================

router.get('/export/software-deployments', async (req, res) => {
    try {
        const targetColumns = await getColumns(
            'software_install_targets'
        );

        const requestColumns = await getColumns(
            'software_install_requests'
        );

        const softwareColumns = await getColumns(
            'approved_software'
        );

        const targetNames = [...targetColumns.values()];
        const requestNames = [...requestColumns.values()];
        const softwareNames = [...softwareColumns.values()];

        // --------------------------------------------------
        // 1. Get every raw record from each database table.
        // These queries are independent. No JOIN is used.
        // --------------------------------------------------

        const targetId = findColumn(targetColumns, ['id']);
        const requestId = findColumn(requestColumns, ['id']);
        const softwareId = findColumn(softwareColumns, ['id']);

        const targetOrder = targetId
            ? `ORDER BY ${quoteIdentifier(targetId)} DESC`
            : '';

        const requestOrder = requestId
            ? `ORDER BY ${quoteIdentifier(requestId)} DESC`
            : '';

        const softwareOrder = softwareId
            ? `ORDER BY ${quoteIdentifier(softwareId)} DESC`
            : '';

        const [
            [targets],
            [requests],
            [software]
        ] = await Promise.all([
            db.query(`
                SELECT *
                FROM software_install_targets
                ${targetOrder}
            `),

            db.query(`
                SELECT *
                FROM software_install_requests
                ${requestOrder}
            `),

            db.query(`
                SELECT *
                FROM approved_software
                ${softwareOrder}
            `)
        ]);

        // --------------------------------------------------
        // 2. Create joined deployment details.
        // --------------------------------------------------

        const targetRequestId = findColumn(
            targetColumns,
            ['requestid', 'request_id']
        );

        const requestSoftwareId = findColumn(
            requestColumns,
            ['softwareid', 'software_id']
        );

        let deployments = [];

        if (
            targetId &&
            targetRequestId &&
            requestId &&
            requestSoftwareId &&
            softwareId
        ) {
            const selectFields = [];

            targetNames.forEach(column => {
                selectFields.push(
                    `t.${quoteIdentifier(column)} AS ${quoteIdentifier(`target_${column}`)}`
                );
            });

            requestNames.forEach(column => {
                selectFields.push(
                    `r.${quoteIdentifier(column)} AS ${quoteIdentifier(`request_${column}`)}`
                );
            });

            softwareNames.forEach(column => {
                selectFields.push(
                    `s.${quoteIdentifier(column)} AS ${quoteIdentifier(`software_${column}`)}`
                );
            });

            const [joinedRows] = await db.query(`
                SELECT
                    ${selectFields.join(', ')}

                FROM software_install_targets t

                LEFT JOIN software_install_requests r
                    ON t.${quoteIdentifier(targetRequestId)}
                    = r.${quoteIdentifier(requestId)}

                LEFT JOIN approved_software s
                    ON r.${quoteIdentifier(requestSoftwareId)}
                    = s.${quoteIdentifier(softwareId)}

                ORDER BY t.${quoteIdentifier(targetId)} DESC
            `);

            deployments = joinedRows;
        }

        // --------------------------------------------------
        // 3. Return separate data arrays to frontend.
        // --------------------------------------------------

        return res.json({
            success: true,
            report: 'Software Deployment Full Export',
            generatedAt: new Date().toISOString(),

            counts: {
                targets: targets.length,
                requests: requests.length,
                software: software.length,
                deployments: deployments.length
            },

            includedTables: [
                'software_install_targets',
                'software_install_requests',
                'approved_software'
            ],

            columns: {
                targets: targetNames,
                requests: requestNames,
                software: softwareNames
            },

            data: {
                targets,
                requests,
                software,
                deployments
            }
        });

    } catch (error) {
        console.error('Software Full Export Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to export all software deployment details.',
            error: error.message
        });
    }
});

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;
