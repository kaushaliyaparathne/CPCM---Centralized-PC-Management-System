
const express = require('express');
const db = require('../config/db');

const router = express.Router();

// GET all activity logs
router.get('/', async (req, res) => {
    try {
        const [logs] = await db.query(
            `SELECT
                id,
                pc_id,
                pc_name,
                ip_address,
                action_type,
                description,
                status,
                error_message,
                performed_by,
                created_at
             FROM activity_logs
             ORDER BY created_at DESC, id DESC
             LIMIT 500`
        );

        return res.json({
            success: true,
            total: logs.length,
            logs
        });

    } catch (error) {
        console.error(
            'Activity logs fetch error:',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve activity logs.'
        });
    }
});

module.exports = router;
