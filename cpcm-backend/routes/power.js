
const express = require('express');
const db = require('../config/db');

const router = express.Router();

// Save an activity record in the database
async function saveActivityLog({
    pc,
    action,
    status,
    description,
    errorMessage = null,
    performedBy = 'System'
}) {
    try {
        await db.query(
            `INSERT INTO activity_logs
            (
                pc_id,
                pc_name,
                ip_address,
                action_type,
                description,
                status,
                error_message,
                performed_by
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                pc?.id || null,
                pc?.pc_name || null,
                pc?.ip_address || null,
                action,
                description,
                status,
                errorMessage,
                performedBy
            ]
        );
    } catch (error) {
        // Logging failure should not interrupt the power action
        console.error('Activity log save error:', error.message);
    }
}

// Get the logged-in user's name when available
function getPerformedBy(req) {
    const user = req.user || {};

    return String(
        user.username ||
        user.email ||
        user.name ||
        user.id ||
        'System'
    ).slice(0, 100);
}

router.post('/:id', async (req, res) => {
    let session;
    let pc = null;
    let action = 'unknown';

    const performedBy = getPerformedBy(req);

    try {
        if (process.env.CPCM_POWER_ACTIONS_ENABLED !== 'true') {
            return res.status(403).json({
                success: false,
                message: 'Power actions are disabled.'
            });
        }

        const pcId = Number(req.params.id);
        action = req.body.action;
        const { confirm } = req.body;

        if (!Number.isSafeInteger(pcId) || pcId < 1) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PC ID.'
            });
        }

        if (
            !['shutdown', 'restart'].includes(action) ||
            confirm !== true
        ) {
            return res.status(400).json({
                success: false,
                message: 'A valid action and confirmation are required.'
            });
        }

        const [rows] = await db.query(
            `SELECT
                id,
                pc_name,
                ip_address,
                status,
                meshcentral_node_id
             FROM pcs
             WHERE id = ?`,
            [pcId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'PC not found.'
            });
        }

        pc = rows[0];

        if (!pc.meshcentral_node_id) {
            await saveActivityLog({
                pc,
                action,
                status: 'failed',
                description: `${action} request failed for ${pc.pc_name}.`,
                errorMessage: 'PC is not linked to MeshCentral.',
                performedBy
            });

            return res.status(409).json({
                success: false,
                message: 'PC is not linked to MeshCentral.'
            });
        }

        const required = [
            'MESHCENTRAL_URL',
            'MESHCENTRAL_USER',
            'MESHCENTRAL_PASSWORD',
            'MESHCENTRAL_GROUP'
        ];

        if (required.some(key => !process.env[key])) {
            await saveActivityLog({
                pc,
                action,
                status: 'failed',
                description: `${action} request failed for ${pc.pc_name}.`,
                errorMessage: 'MeshCentral configuration is incomplete.',
                performedBy
            });

            return res.status(500).json({
                success: false,
                message: 'MeshCentral configuration is incomplete.'
            });
        }

        const { Session } = await import('libmeshctrl');

        session = await Session.create(
            process.env.MESHCENTRAL_URL,
            {
                user: process.env.MESHCENTRAL_USER,
                password: process.env.MESHCENTRAL_PASSWORD,
                ...(process.env.MESHCENTRAL_DOMAIN
                    ? { domain: process.env.MESHCENTRAL_DOMAIN }
                    : {})
            }
        );

        const devices = await session.list_devices({
            details: true,
            group: process.env.MESHCENTRAL_GROUP
        });

        const device = devices.find(
            item => item.node?._id === pc.meshcentral_node_id
        );

        if (!device) {
            await saveActivityLog({
                pc,
                action,
                status: 'failed',
                description: `${action} request failed for ${pc.pc_name}.`,
                errorMessage: 'PC not found in the configured MeshCentral group.',
                performedBy
            });

            return res.status(409).json({
                success: false,
                message: 'PC not found in the configured MeshCentral group.'
            });
        }

        if (device.node.conn !== 1) {
            await saveActivityLog({
                pc,
                action,
                status: 'failed',
                description: `${action} request failed for ${pc.pc_name}.`,
                errorMessage: 'PC is not online in MeshCentral.',
                performedBy
            });

            return res.status(409).json({
                success: false,
                message: 'PC is not online in MeshCentral.'
            });
        }

        if (action === 'shutdown') {
            await session.power_off_devices([
                pc.meshcentral_node_id
            ]);
        } else {
            await session.reset_devices([
                pc.meshcentral_node_id
            ]);
        }

        // Save successful power action
        await saveActivityLog({
            pc,
            action,
            status: 'success',
            description: `${action} request sent successfully to ${pc.pc_name}.`,
            performedBy
        });

        return res.json({
            success: true,
            message: `${action} request sent to ${pc.pc_name}.`,
            pc: pc.pc_name,
            action
        });

    } catch (error) {
        console.error('Power action failed:', error.message);

        if (pc && ['shutdown', 'restart'].includes(action)) {
            await saveActivityLog({
                pc,
                action,
                status: 'failed',
                description: `${action} request failed for ${pc.pc_name}.`,
                errorMessage: error.message,
                performedBy
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Power action failed. Check backend logs.'
        });

    } finally {
        if (session) {
            try {
                await session.close();
            } catch (error) {
                console.error(
                    'MeshCentral session close error:',
                    error.message
                );
            }
        }
    }
});

module.exports = router;