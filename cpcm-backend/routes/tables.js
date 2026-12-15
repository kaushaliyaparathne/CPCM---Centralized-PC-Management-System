
'use strict';

const express = require('express');
const db = require('../config/db');

const router = express.Router();

// ==========================================
// GET TABLE / PC SLOT INFORMATION
// GET /api/tables
// ==========================================
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                id,
                pc_name,
                ip_address,
                assigned_table,
                assigned_table AS location,
                position_slot
            FROM pcs
            ORDER BY id ASC
        `);

        return res.status(200).json({
            success: true,
            count: rows.length,
            data: rows
        });

    } catch (error) {
        console.error('[TABLES API] Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve table and slot information.',
            error: error.message
        });
    }
});

module.exports = router;
