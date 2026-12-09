
'use strict';

const express = require('express');
const router = express.Router();

const db = require('../config/db');
const authenticateToken = require('../middleware/auth');

const { removeMeshCentralDevice } = require('../config/meshcentral-admin');
const { runDeviceSync } = require('../config/meshcentral-events');

router.use(authenticateToken);

// ==================================================
// CONFIGURATION
// ==================================================

const PC_ID_LOCK = 'cpcm_pcs_display_id_lock';
const MAX_SLOT = 6;

const SYNC_RETRY_ATTEMPTS = 4;
const SYNC_RETRY_DELAY_MS = 2500;
const SYNC_TIMEOUT_MS = 45000;

let manualSyncInProgress = false;

// ==================================================
// HELPERS
// ==================================================

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout(promise, ms) {
    let timer;

    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
            const error = new Error(
                `MeshCentral sync timed out after ${Math.round(ms / 1000)} seconds.`
            );
            error.code = 'SYNC_TIMEOUT';
            reject(error);
        }, ms);
    });

    return Promise.race([promise, timeout]).finally(() => {
        clearTimeout(timer);
    });
}

function isValidId(id) {
    return /^[1-9]\d*$/.test(String(id));
}

// Accept both the new API field and the old frontend field.
function getAssignedTable(body) {
    if (body && Object.prototype.hasOwnProperty.call(body, 'assigned_table')) {
        return body.assigned_table;
    }

    return body?.location;
}

function validatePCDetails(body) {
    const assignedTable = getAssignedTable(body);

    return (
        typeof body?.pc_name === 'string' &&
        !!body.pc_name.trim() &&

        typeof body?.ip_address === 'string' &&
        !!body.ip_address.trim() &&

        typeof assignedTable === 'string' &&
        !!assignedTable.trim() &&

        typeof body?.os === 'string' &&
        !!body.os.trim()
    );
}

function parsePositionSlot(body) {
    const provided =
        !!body &&
        Object.prototype.hasOwnProperty.call(body, 'position_slot');

    if (!provided) {
        return {
            provided: false,
            value: null,
            error: null
        };
    }

    const raw = body.position_slot;

    if (raw === null || raw === undefined || raw === '') {
        return {
            provided: true,
            value: null,
            error: null
        };
    }

    const slot = Number(raw);

    if (!Number.isInteger(slot) || slot < 1 || slot > MAX_SLOT) {
        return {
            provided: true,
            value: null,
            error: `position_slot must be a whole number between 1 and ${MAX_SLOT}.`
        };
    }

    return {
        provided: true,
        value: slot,
        error: null
    };
}

function getPerformedBy(req) {
    return (
        req.user?.username ||
        req.user?.email ||
        'CPCM Admin'
    );
}

// ==================================================
// ACTIVITY LOG
// ==================================================

async function recordActivity({
    pc_id = null,
    pc_name = null,
    ip_address = null,
    action_type,
    description,
    performed_by
}) {
    try {
        await db.query(
            `INSERT INTO activity_logs (
                pc_id,
                pc_name,
                ip_address,
                action_type,
                description,
                status,
                error_message,
                performed_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                pc_id,
                pc_name,
                ip_address,
                action_type,
                description,
                'success',
                null,
                performed_by || 'CPCM Admin'
            ]
        );

    } catch (error) {
        console.error(
            'Activity logging failed:',
            error.message
        );
    }
}

// ==================================================
// DATABASE LOCK HELPERS
// ==================================================

async function acquirePCNumberLock(connection) {
    const [rows] = await connection.query(
        'SELECT GET_LOCK(?, 15) AS acquired',
        [PC_ID_LOCK]
    );

    if (Number(rows[0]?.acquired) !== 1) {
        throw new Error(
            'Could not acquire PC numbering lock. Please try again.'
        );
    }
}

async function releasePCNumberLock(connection) {
    try {
        await connection.query(
            'SELECT RELEASE_LOCK(?)',
            [PC_ID_LOCK]
        );

    } catch (error) {
        console.error(
            'PC numbering lock release failed:',
            error.message
        );
    }
}

// ==================================================
// RESEQUENCE DISPLAY IDs
// Original database IDs are never changed.
// ==================================================

async function resequenceDisplayIds(connection) {
    const [rows] = await connection.execute(
        `SELECT id
         FROM pcs
         ORDER BY display_id ASC, id ASC
         FOR UPDATE`
    );

    if (rows.length === 0) {
        return;
    }

    await connection.execute(
        `UPDATE pcs
         SET display_id = -display_id`
    );

    for (let i = 0; i < rows.length; i++) {
        await connection.execute(
            `UPDATE pcs
             SET display_id = ?
             WHERE id = ?`,
            [i + 1, rows[i].id]
        );
    }

    console.log(
        `PC display IDs resequenced: ${rows.length} PCs`
    );
}

// ==================================================
// MESHCENTRAL SYNC WITH RETRY
// ==================================================

async function runDeviceSyncWithRetry() {
    let result;

    for (
        let attempt = 1;
        attempt <= SYNC_RETRY_ATTEMPTS;
        attempt++
    ) {
        result = await withTimeout(
            runDeviceSync(),
            SYNC_TIMEOUT_MS
        );

        if (result?.busy !== true) {
            return result;
        }

        console.log(
            `MeshCentral sync busy (attempt ${attempt}/${SYNC_RETRY_ATTEMPTS}).`
        );

        if (attempt < SYNC_RETRY_ATTEMPTS) {
            await sleep(SYNC_RETRY_DELAY_MS);
        }
    }

    return result;
}

// ==================================================
// GET ALL PCs
// GET /api/pcs
// ==================================================

router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT
                id,
                display_id,
                pc_name,
                ip_address,
                assigned_table,
                assigned_table AS location,
                position_slot,
                os,
                status,
                last_seen
             FROM pcs
             ORDER BY display_id ASC`
        );

        return res.json({
            success: true,
            count: rows.length,
            data: rows
        });

    } catch (error) {
        console.error('Get PCs error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve PCs.',
            error: error.message
        });
    }
});

// ==================================================
// ADD NEW PC
// POST /api/pcs
// ==================================================

router.post('/', async (req, res) => {
    if (!validatePCDetails(req.body)) {
        return res.status(400).json({
            success: false,
            message:
                'PC name, IP address, assigned table and OS are required.'
        });
    }

    const slot = parsePositionSlot(req.body);

    if (slot.error) {
        return res.status(400).json({
            success: false,
            message: slot.error
        });
    }

    const cleanName = req.body.pc_name.trim();
    const cleanIP = req.body.ip_address.trim();
    const cleanTable = getAssignedTable(req.body).trim();
    const cleanOS = req.body.os.trim();

    let connection;
    let transactionStarted = false;
    let lockAcquired = false;

    try {
        connection = await db.getConnection();

        await acquirePCNumberLock(connection);
        lockAcquired = true;

        await connection.beginTransaction();
        transactionStarted = true;

        const [numberRows] = await connection.execute(
            `SELECT COALESCE(MAX(display_id), 0) + 1 AS next_id
             FROM pcs`
        );

        const nextDisplayId = Number(numberRows[0].next_id);

        const [result] = await connection.execute(
            `INSERT INTO pcs (
                display_id,
                pc_name,
                ip_address,
                assigned_table,
                position_slot,
                os,
                status
             )
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                nextDisplayId,
                cleanName,
                cleanIP,
                cleanTable,
                slot.value,
                cleanOS,
                'unknown'
            ]
        );

        await connection.commit();
        transactionStarted = false;

        await recordActivity({
            pc_id: result.insertId,
            pc_name: cleanName,
            ip_address: cleanIP,
            action_type: 'PC Added',
            description:
                `${cleanName} was registered successfully. Display ID: ${nextDisplayId}.`,
            performed_by: getPerformedBy(req)
        });

        return res.status(201).json({
            success: true,
            message: 'PC registered successfully.',
            id: result.insertId,
            display_id: nextDisplayId,
            assigned_table: cleanTable,
            location: cleanTable,
            position_slot: slot.value
        });

    } catch (error) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Add PC rollback error:',
                    rollbackError
                );
            }
        }

        console.error('Add PC error:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'This PC already exists.'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Failed to add PC.',
            error: error.message
        });

    } finally {
        if (connection) {
            if (lockAcquired) {
                await releasePCNumberLock(connection);
            }

            connection.release();
        }
    }
});

// ==================================================
// UPDATE PC
// PUT /api/pcs/:id
// ==================================================

router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PC ID.'
            });
        }

        if (!validatePCDetails(req.body)) {
            return res.status(400).json({
                success: false,
                message:
                    'PC name, IP address, assigned table and OS are required.'
            });
        }

        const slot = parsePositionSlot(req.body);

        if (slot.error) {
            return res.status(400).json({
                success: false,
                message: slot.error
            });
        }

        const cleanName = req.body.pc_name.trim();
        const cleanIP = req.body.ip_address.trim();
        const cleanTable = getAssignedTable(req.body).trim();
        const cleanOS = req.body.os.trim();

        const [existingRows] = await db.query(
            `SELECT
                id,
                display_id,
                pc_name,
                ip_address,
                assigned_table,
                position_slot,
                os
             FROM pcs
             WHERE id = ?`,
            [id]
        );

        if (existingRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'PC not found.'
            });
        }

        const oldPC = existingRows[0];
        const changes = [];

        if (oldPC.pc_name !== cleanName) {
            changes.push('PC name');
        }

        if (oldPC.ip_address !== cleanIP) {
            changes.push('IP address');
        }

        const tableChanged =
            oldPC.assigned_table !== cleanTable;

        if (tableChanged) {
            changes.push('assigned table');
        }

        if (oldPC.os !== cleanOS) {
            changes.push('operating system');
        }

        let finalSlot = oldPC.position_slot;

        if (slot.provided) {
            finalSlot = slot.value;
        } else if (tableChanged) {
            finalSlot = null;
        }

        await db.query(
            `UPDATE pcs
             SET
                pc_name = ?,
                ip_address = ?,
                assigned_table = ?,
                position_slot = ?,
                os = ?
             WHERE id = ?`,
            [
                cleanName,
                cleanIP,
                cleanTable,
                finalSlot,
                cleanOS,
                id
            ]
        );

        if (changes.length > 0) {
            await recordActivity({
                pc_id: Number(id),
                pc_name: cleanName,
                ip_address: cleanIP,
                action_type: 'PC Updated',
                description:
                    `${cleanName} details updated: ${changes.join(', ')}.`,
                performed_by: getPerformedBy(req)
            });
        }

        return res.json({
            success: true,
            message: 'PC details updated successfully.',
            id: Number(id),
            display_id: oldPC.display_id,
            assigned_table: cleanTable,
            location: cleanTable,
            position_slot: finalSlot
        });

    } catch (error) {
        console.error('Update PC error:', error);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'A PC with these details already exists.'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Failed to update PC.',
            error: error.message
        });
    }
});

// ==================================================
// DELETE PC
// DELETE /api/pcs/:id
// ==================================================

router.delete('/:id', async (req, res) => {
    const pcId = Number(req.params.id);

    if (!Number.isSafeInteger(pcId) || pcId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid PC ID.'
        });
    }

    let connection;
    let transactionStarted = false;
    let lockAcquired = false;

    try {
        connection = await db.getConnection();

        await acquirePCNumberLock(connection);
        lockAcquired = true;

        await connection.beginTransaction();
        transactionStarted = true;

        const [rows] = await connection.execute(
            `SELECT
                id,
                display_id,
                pc_name,
                ip_address,
                meshcentral_node_id
             FROM pcs
             WHERE id = ?
             FOR UPDATE`,
            [pcId]
        );

        if (rows.length === 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                success: false,
                message: 'PC not found.'
            });
        }

        const pc = rows[0];
        const nodeId = pc.meshcentral_node_id;

        if (nodeId) {
            await removeMeshCentralDevice(nodeId);
        }

        const [deleteResult] = await connection.execute(
            `DELETE FROM pcs
             WHERE id = ?`,
            [pcId]
        );

        if (deleteResult.affectedRows !== 1) {
            throw new Error(
                'PC database record could not be deleted.'
            );
        }

        await resequenceDisplayIds(connection);

        await connection.commit();
        transactionStarted = false;

        await recordActivity({
            pc_id: pc.id,
            pc_name: pc.pc_name,
            ip_address: pc.ip_address,
            action_type: 'PC Deleted',
            description:
                `${pc.pc_name} was deleted. Previous Display ID: ${pc.display_id}.`,
            performed_by: getPerformedBy(req)
        });

        return res.status(200).json({
            success: true,
            message:
                'PC deleted successfully from CPCM Database. Display IDs updated.',
            deletedPC: {
                id: pc.id,
                display_id: pc.display_id,
                pc_name: pc.pc_name,
                ip_address: pc.ip_address,
                meshcentral_node_id: nodeId || null
            },
            meshcentralDeleted: Boolean(nodeId)
        });

    } catch (error) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    'Delete rollback error:',
                    rollbackError
                );
            }
        }

        console.error('PC delete error:', error);

        if (
            error.code === 'ER_ROW_IS_REFERENCED_2' ||
            error.code === 'ER_ROW_IS_REFERENCED'
        ) {
            return res.status(409).json({
                success: false,
                message:
                    'This PC cannot be deleted because related records exist in the database.'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Failed to delete PC.',
            error: error.message
        });

    } finally {
        if (connection) {
            if (lockAcquired) {
                await releasePCNumberLock(connection);
            }

            connection.release();
        }
    }
});

// ==================================================
// SYNCHRONIZE MESHCENTRAL DEVICES
// POST /api/pcs/sync-meshcentral
// ==================================================

router.post('/sync-meshcentral', async (req, res) => {
    if (manualSyncInProgress) {
        return res.status(409).json({
            success: false,
            busy: true,
            message:
                'A manual synchronization is already in progress. Please wait a moment.'
        });
    }

    manualSyncInProgress = true;

    try {
        console.log(
            '\nManual MeshCentral synchronization requested.'
        );

        const result = await runDeviceSyncWithRetry();

        if (result?.busy === true) {
            return res.status(409).json({
                ...result,
                success: false,
                message:
                    'Synchronization is still running in the background. ' +
                    'Wait about a minute and try again. If this keeps ' +
                    'happening, restart the CPCM backend.'
            });
        }

        console.log('MeshCentral sync result:', result);

        return res.json({
            ...result,
            success: true,
            message: 'MeshCentral synchronization completed.'
        });

    } catch (error) {
        console.error('MeshCentral sync error:', error);

        if (error?.code === 'SYNC_TIMEOUT') {
            return res.status(504).json({
                success: false,
                message:
                    'MeshCentral did not respond in time. Check that MeshCentral is running, then try again.',
                error: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message:
                'Failed to synchronize MeshCentral devices.',
            error: error?.message || String(error)
        });

    } finally {
        manualSyncInProgress = false;
    }
});

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;
