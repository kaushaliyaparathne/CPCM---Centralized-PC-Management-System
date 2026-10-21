
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Get all PCs
router.get('/', async (req, res) => {
    try {
        const [pcs] = await db.query(
            'SELECT * FROM pcs ORDER BY id DESC'
        );

        res.json(pcs);
    } catch (error) {
        console.error('Fetch PCs error:', error.message);

        res.status(500).json({
            message: 'Failed to fetch PCs'
        });
    }
});

// Add a new PC
router.post('/', async (req, res) => {
    try {
        const { pc_name, ip_address, location } = req.body;

        if (!pc_name || !pc_name.trim()) {
            return res.status(400).json({
                message: 'PC name is required'
            });
        }

        const [result] = await db.query(
            `INSERT INTO pcs (pc_name, ip_address, location)
             VALUES (?, ?, ?)`,
            [
                pc_name.trim(),
                ip_address || null,
                location || null
            ]
        );

        res.status(201).json({
            message: 'PC added successfully',
            id: result.insertId
        });

    } catch (error) {
        console.error('Add PC error:', error.message);

        res.status(500).json({
            message: 'Failed to add PC',
            error: error.message
        });
    }
});

module.exports = router;
