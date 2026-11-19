
const express = require('express');
const router = express.Router();

const { Session } = require('libmeshctrl');

const {
    syncMeshCentralDevices
} = require('../config/meshcentral');

// ==================================================
// MESHCENTRAL CONNECTION STATUS
// GET /api/meshcentral/status
// ==================================================

router.get('/status', async (req, res) => {
    let session = null;

    try {
        const required = [
            'MESHCENTRAL_URL',
            'MESHCENTRAL_USER',
            'MESHCENTRAL_PASSWORD'
        ];

        const missing = required.filter(
            (key) => !process.env[key]
        );

        if (missing.length > 0) {
            return res.status(503).json({
                success: false,
                connected: false,
                status: 'disconnected',
                message: `Missing settings: ${missing.join(', ')}`
            });
        }

        session = await Session.create(
            process.env.MESHCENTRAL_URL,
            {
                user: process.env.MESHCENTRAL_USER,
                password: process.env.MESHCENTRAL_PASSWORD,
                ...(process.env.MESHCENTRAL_DOMAIN
                    ? {
                        domain: process.env.MESHCENTRAL_DOMAIN
                    }
                    : {})
            }
        );

        return res.status(200).json({
            success: true,
            connected: true,
            status: 'connected',
            message: 'MeshCentral connection successful.',
            group: process.env.MESHCENTRAL_GROUP || 'Not configured'
        });

    } catch (error) {
        console.error(
            'MeshCentral connection test failed:',
            error.message
        );

        return res.status(503).json({
            success: false,
            connected: false,
            status: 'disconnected',
            message: error.message || 'MeshCentral connection failed.'
        });

    } finally {
        if (session) {
            try {
                session.close();
            } catch (error) {
                console.error(
                    'MeshCentral session close error:',
                    error.message
                );
            }
        }
    }
});

// ==================================================
// SYNCHRONIZE MESHCENTRAL DEVICES
// POST /api/meshcentral/sync
// ==================================================

router.post('/sync', async (req, res) => {
    try {
        if (!process.env.MESHCENTRAL_GROUP) {
            return res.status(500).json({
                success: false,
                message: 'MESHCENTRAL_GROUP is not configured.'
            });
        }

        const result = await syncMeshCentralDevices();

        return res.status(200).json({
            success: true,
            message: 'MeshCentral synchronization completed.',
            total: result.total,
            synced: result.synced
        });

    } catch (error) {
        console.error(
            'Manual MeshCentral synchronization failed:',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: error.message || 'Device synchronization failed.'
        });
    }
});

module.exports = router;
