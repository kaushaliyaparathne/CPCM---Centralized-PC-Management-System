
const express = require('express');
const db = require('../config/db');

const router = express.Router();

const VALID_ACTIONS = ['shutdown', 'restart'];
const MAX_BULK_PCS = 48;

// ============================================
// ACTIVITY LOG
// ============================================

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
        console.error('Activity log error:', error.message);
    }
}

// ============================================
// USER
// ============================================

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

// ============================================
// MESH CENTRAL SESSION
// ============================================

async function createMeshSession() {
    const required = [
        'MESHCENTRAL_URL',
        'MESHCENTRAL_USER',
        'MESHCENTRAL_PASSWORD',
        'MESHCENTRAL_GROUP'
    ];

    if (required.some(key => !process.env[key])) {
        throw new Error(
            'MeshCentral configuration is incomplete.'
        );
    }

    const { Session } = await import('libmeshctrl');

    return Session.create(
        process.env.MESHCENTRAL_URL,
        {
            user: process.env.MESHCENTRAL_USER,
            password: process.env.MESHCENTRAL_PASSWORD,
            ...(process.env.MESHCENTRAL_DOMAIN
                ? { domain: process.env.MESHCENTRAL_DOMAIN }
                : {})
        }
    );
}

// ============================================
// POWER ACTION PROCESSOR
// ============================================

async function executePowerAction(
    req,
    res,
    pcIds,
    action,
    isBulk = false
) {
    let session;

    const performedBy = getPerformedBy(req);

    try {
        if (process.env.CPCM_POWER_ACTIONS_ENABLED !== 'true') {
            return res.status(403).json({
                success: false,
                message: 'Power actions are disabled.'
            });
        }

        if (!VALID_ACTIONS.includes(action)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid power action.'
            });
        }

        if (!Array.isArray(pcIds) || pcIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please select at least one PC.'
            });
        }

        const ids = [...new Set(pcIds.map(Number))];

        if (
            ids.length > MAX_BULK_PCS ||
            ids.some(id =>
                !Number.isSafeInteger(id) || id < 1
            )
        ) {
            return res.status(400).json({
                success: false,
                message: `Select between 1 and ${MAX_BULK_PCS} valid PCs.`
            });
        }

        const placeholders = ids.map(() => '?').join(',');

        const [pcs] = await db.query(
            `SELECT
                id,
                pc_name,
                ip_address,
                status,
                meshcentral_node_id
             FROM pcs
             WHERE id IN (${placeholders})`,
            ids
        );

        const pcMap = new Map(
            pcs.map(pc => [Number(pc.id), pc])
        );

        const results = [];

        // Create one session
        session = await createMeshSession();

        const devices = await session.list_devices({
            details: true,
            group: process.env.MESHCENTRAL_GROUP
        });

        const deviceMap = new Map(
            devices.map(device => [
                device.node?._id,
                device
            ])
        );

        // Process every selected PC independently
        for (const pcId of ids) {
            const pc = pcMap.get(pcId);

            if (!pc) {
                results.push({
                    pcId,
                    pc: null,
                    success: false,
                    message: 'PC not found.'
                });
                continue;
            }

            try {
                if (!pc.meshcentral_node_id) {
                    throw new Error(
                        'PC is not linked to MeshCentral.'
                    );
                }

                const device = deviceMap.get(
                    pc.meshcentral_node_id
                );

                if (!device) {
                    throw new Error(
                        'PC not found in MeshCentral group.'
                    );
                }

                if (device.node?.conn !== 1) {
                    throw new Error(
                        'PC is offline in MeshCentral.'
                    );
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

                await saveActivityLog({
                    pc,
                    action,
                    status: 'success',
                    description:
                        `${action} request sent successfully to ${pc.pc_name}.`,
                    performedBy
                });

                results.push({
                    pcId,
                    pc: pc.pc_name,
                    success: true,
                    message: `${action} request sent successfully.`
                });

            } catch (error) {
                console.error(
                    `Failed for ${pc.pc_name}:`,
                    error.message
                );

                await saveActivityLog({
                    pc,
                    action,
                    status: 'failed',
                    description:
                        `${action} request failed for ${pc.pc_name}.`,
                    errorMessage: error.message,
                    performedBy
                });

                results.push({
                    pcId,
                    pc: pc.pc_name,
                    success: false,
                    message: error.message
                });
            }
        }

        const successful = results.filter(
            item => item.success
        ).length;

        const failed = results.length - successful;

        const response = {
            success: successful > 0,
            action,
            total: ids.length,
            successful,
            failed,
            results,
            message:
                `${action}: ${successful} successful, ${failed} failed.`
        };

        if (!isBulk) {
            const result = results[0];

            return res.status(
                result?.success ? 200 : 409
            ).json({
                ...result,
                action
            });
        }

        if (successful === 0) {
            return res.status(409).json(response);
        }

        return res.status(
            failed > 0 ? 207 : 200
        ).json(response);

    } catch (error) {
        console.error('Power action error:', error);

        return res.status(500).json({
            success: false,
            message: error.message ||
                'Power action failed. Check backend logs.'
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
}

// ============================================
// BULK POWER ACTION
// Keep this route BEFORE /:id
// ============================================

router.post('/bulk', async (req, res) => {
    console.log('BULK POWER REQUEST:', req.body)
    const { pcIds, action, confirm } = req.body;

    if (confirm !== true) {
        return res.status(400).json({
            success: false,
            message: 'Confirmation is required.'
        });
    }

    return executePowerAction(
        req,
        res,
        pcIds,
        action,
        true
    );
});

// ============================================
// SINGLE PC POWER ACTION
// ============================================

router.post('/:id', async (req, res) => {
    const pcId = Number(req.params.id);
    const { action, confirm } = req.body;

    if (
        !Number.isSafeInteger(pcId) ||
        pcId < 1
    ) {
        return res.status(400).json({
            success: false,
            message: 'Invalid PC ID.'
        });
    }

    if (confirm !== true) {
        return res.status(400).json({
            success: false,
            message: 'Confirmation is required.'
        });
    }

    return executePowerAction(
        req,
        res,
        [pcId],
        action,
        false
    );
});

module.exports = router;
