
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const {
    syncMeshCentralDevices
} = require('../config/meshcentral');

// GET: Get all registered PCs
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                id,
                pc_name,
                ip_address,
                location,
                os,
                status,
                last_seen
            FROM pcs
            ORDER BY id DESC
        `);

        res.json(rows);
    } catch (error) {
        console.error('Get PCs error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to retrieve PCs.'
        });
    }
});

// POST: Register a new PC manually
router.post('/', async (req, res) => {
    try {
        const {
            pc_name,
            ip_address,
            location,
            os
        } = req.body;

        if (
            typeof pc_name !== 'string' ||
            !pc_name.trim() ||
            typeof ip_address !== 'string' ||
            !ip_address.trim() ||
            typeof location !== 'string' ||
            !location.trim() ||
            typeof os !== 'string' ||
            !os.trim()
        ) {
            return res.status(400).json({
                success: false,
                message:
                    'PC name, IP address, location and OS are required.'
            });
        }

        const [result] = await db.query(
            `INSERT INTO pcs
                (pc_name, ip_address, location, os, status)
             VALUES (?, ?, ?, ?, ?)`,
            [
                pc_name.trim(),
                ip_address.trim(),
                location.trim(),
                os.trim(),
                'unknown'
            ]
        );

        res.status(201).json({
            success: true,
            message: 'PC registered successfully.',
            id: result.insertId
        });
    } catch (error) {
        console.error('Add PC error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to add PC.'
        });
    }
});

// PUT: Update an existing PC
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const {
            pc_name,
            ip_address,
            location,
            os
        } = req.body;

        if (
            typeof pc_name !== 'string' ||
            !pc_name.trim() ||
            typeof ip_address !== 'string' ||
            !ip_address.trim() ||
            typeof location !== 'string' ||
            !location.trim() ||
            typeof os !== 'string' ||
            !os.trim()
        ) {
            return res.status(400).json({
                success: false,
                message:
                    'PC name, IP address, location and OS are required.'
            });
        }

        const [result] = await db.query(
            `UPDATE pcs
             SET pc_name = ?,
                 ip_address = ?,
                 location = ?,
                 os = ?
             WHERE id = ?`,
            [
                pc_name.trim(),
                ip_address.trim(),
                location.trim(),
                os.trim(),
                id
            ]
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                'SELECT id FROM pcs WHERE id = ?',
                [id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'PC not found.'
                });
            }
        }

        res.json({
            success: true,
            message: 'PC details updated successfully.'
        });
    } catch (error) {
        console.error('Update PC error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to update PC.'
        });
    }
});

// DELETE: Remove a registered PC
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query(
            'DELETE FROM pcs WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'PC not found.'
            });
        }

        res.json({
            success: true,
            message: 'PC deleted successfully.'
        });
    } catch (error) {
        console.error('Delete PC error:', error);

        res.status(500).json({
            success: false,
            message: 'Failed to delete PC.'
        });
    }
});

// POST: Sync MeshCentral devices into CPCM database
router.post('/sync-meshcentral', async (req, res) => {
    try {
        const result = await syncMeshCentralDevices();

        console.log('MeshCentral sync result:', result);

        res.json({
            success: true,
            message: 'MeshCentral sync completed.',
            ...result
        });
    } catch (error) {
        console.error('MeshCentral sync error details:');
        console.dir(error, { depth: 5 });

        res.status(500).json({
            success: false,
            message: 'Failed to sync MeshCentral devices.',
            error: error?.message || String(error)
        });
    }
});

module.exports = router;
