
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

// ==================================================
// VALIDATE PC ID
// ==================================================

function isValidId(id) {
    return /^[1-9]\d*$/.test(String(id));
}

// ==================================================
// VALIDATE PC DETAILS
// ==================================================

function validatePCDetails(body) {
    const { pc_name, ip_address, location, os } = body || {};

    return (
        typeof pc_name === 'string' && !!pc_name.trim() &&
        typeof ip_address === 'string' && !!ip_address.trim() &&
        typeof location === 'string' && !!location.trim() &&
        typeof os === 'string' && !!os.trim()
    );
}

// ==================================================
// CURRENT USER
// ==================================================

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
// Serialize Add/Delete numbering operations.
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
//
// Original pcs.id values NEVER change.
// Only display_id is updated.
// ==================================================

async function resequenceDisplayIds(connection) {

    // Get all PCs in their current display order.
    const [rows] = await connection.execute(
        `SELECT id
         FROM pcs
         ORDER BY display_id ASC, id ASC
         FOR UPDATE`
    );

    if (rows.length === 0) {
        return;
    }

    // Temporarily make all display IDs negative.
    // This avoids conflicts with the UNIQUE constraint.
    await connection.execute(
        `UPDATE pcs
         SET display_id = -display_id`
    );

    // Assign 1, 2, 3, 4...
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
                location,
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
            message: 'Failed to retrieve PCs.'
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
                'PC name, IP address, location and OS are required.'
        });
    }

    const cleanName = req.body.pc_name.trim();
    const cleanIP = req.body.ip_address.trim();
    const cleanLocation = req.body.location.trim();
    const cleanOS = req.body.os.trim();

    let connection;
    let transactionStarted = false;
    let lockAcquired = false;

    try {
        connection = await db.getConnection();

        // Serialize simultaneous Add/Delete requests.
        await acquirePCNumberLock(connection);
        lockAcquired = true;

        await connection.beginTransaction();
        transactionStarted = true;

        // Find the next available display number.
        const [numberRows] = await connection.execute(
            `SELECT COALESCE(MAX(display_id), 0) + 1 AS next_id
             FROM pcs`
        );

        const nextDisplayId = Number(numberRows[0].next_id);

        // Register PC.
        const [result] = await connection.execute(
            `INSERT INTO pcs (
                display_id,
                pc_name,
                ip_address,
                location,
                os,
                status
             )
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                nextDisplayId,
                cleanName,
                cleanIP,
                cleanLocation,
                cleanOS,
                'unknown'
            ]
        );

        await connection.commit();
        transactionStarted = false;

        // Activity log uses the original database ID.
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
            display_id: nextDisplayId
        });

    } catch (error) {

        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error('Add PC rollback error:', rollbackError);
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
                    'PC name, IP address, location and OS are required.'
            });
        }

        const cleanName = req.body.pc_name.trim();
        const cleanIP = req.body.ip_address.trim();
        const cleanLocation = req.body.location.trim();
        const cleanOS = req.body.os.trim();

        const [existingRows] = await db.query(
            `SELECT
                id,
                display_id,
                pc_name,
                ip_address,
                location,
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

        if (oldPC.location !== cleanLocation) {
            changes.push('location');
        }

        if (oldPC.os !== cleanOS) {
            changes.push('operating system');
        }

        await db.query(
            `UPDATE pcs
             SET
                pc_name = ?,
                ip_address = ?,
                location = ?,
                os = ?
             WHERE id = ?`,
            [
                cleanName,
                cleanIP,
                cleanLocation,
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
            display_id: oldPC.display_id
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
            message: 'Failed to update PC.'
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

        // Prevent another Add/Delete during resequencing.
        await acquirePCNumberLock(connection);
        lockAcquired = true;

        await connection.beginTransaction();
        transactionStarted = true;

        // Get the original PC record.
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

        // Remove linked MeshCentral device if available.
        if (nodeId) {
            await removeMeshCentralDevice(nodeId);
        }

        // Delete using the original database ID.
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

        // Reassign display IDs: 1, 2, 3, 4...
        await resequenceDisplayIds(connection);

        // Commit deletion and resequencing together.
        await connection.commit();
        transactionStarted = false;

        // Activity logging after successful commit.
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
            message: nodeId
                ? 'PC successfully deleted from CPCM Database and MeshCentral. Display IDs updated.'
                : 'PC successfully deleted from CPCM Database. Display IDs updated.',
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
    try {
        console.log(
            '\nManual MeshCentral synchronization requested.'
        );

        const result = await runDeviceSync();

        if (result.skipped) {
            return res.status(409).json({
                success: false,
                message:
                    'Synchronization is already running. Please try again shortly.',
                ...result
            });
        }

        console.log('MeshCentral sync result:', result);

        return res.json({
            success: true,
            message: 'MeshCentral synchronization completed.',
            ...result
        });

    } catch (error) {
        console.error('MeshCentral sync error:', error);

        return res.status(500).json({
            success: false,
            message:
                'Failed to synchronize MeshCentral devices.',
            error: error?.message || String(error)
        });
    }
});

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;
