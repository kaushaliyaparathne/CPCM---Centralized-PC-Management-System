
const express = require('express');
const db = require('../config/db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

// ==================================================
// GET ALL ACTIVITY LOGS
// GET /api/activity-logs
// ==================================================

router.get('/', authenticateToken, async (req, res) => {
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

        return res.status(200).json({
            success: true,
            total: logs.length,
            logs
        });

    } catch (error) {
        console.error('Activity logs fetch error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve activity logs.'
        });
    }
});
// ==================================================
// CREATE ACTIVITY LOG
// POST /api/activity-logs
// ==================================================

router.post('/', authenticateToken, async (req, res) => {
    try {
        const {
            pc_id,
            pc_name,
            ip_address,
            action_type,
            description
        } = req.body || {};

        if (
            typeof action_type !== 'string' ||
            !action_type.trim() ||
            action_type.trim().length > 50
        ) {
            return res.status(400).json({
                success: false,
                message: 'Valid action type is required.'
            });
        }

        const allowedActions = [
            'Table Created',
            'Table Updated',
            'Table Deleted',
            'PC Assigned to Table',
            'PC Removed from Table'
        ];

        if (!allowedActions.includes(action_type.trim())) {
            return res.status(400).json({
                success: false,
                message: 'Unsupported activity action.'
            });
        }

        const validPcId =
            pc_id === null || pc_id === undefined || pc_id === ''
                ? null
                : Number(pc_id);

        if (
            validPcId !== null &&
            (!Number.isSafeInteger(validPcId) || validPcId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PC ID.'
            });
        }

        await db.query(
            `INSERT INTO activity_logs (
                pc_id,
                pc_name,
                ip_address,
                action_type,
                description,
                status,
                performed_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                validPcId,
                pc_name || null,
                ip_address || null,
                action_type.trim(),
                description || null,
                'success',
                req.user.username || req.user.email || 'CPCM Admin'
            ]
        );

        return res.status(201).json({
            success: true,
            message: 'Activity recorded successfully.'
        });

    } catch (error) {
        console.error('Create activity log error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to record activity.'
        });
    }
});
// ==================================================
// DELETE SELECTED ACTIVITY LOGS
// DELETE /api/activity-logs/bulk
// ==================================================

router.delete('/bulk', authenticateToken, async (req, res) => {
    try {
        const { ids } = req.body || {};

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please select at least one activity record.'
            });
        }

        const numericIds = ids.map(Number);

        const hasInvalidIds = numericIds.some(
            id => !Number.isSafeInteger(id) || id <= 0
        );

        if (hasInvalidIds) {
            return res.status(400).json({
                success: false,
                message: 'Invalid activity record IDs.'
            });
        }

        const validIds = [...new Set(numericIds)];

        const placeholders = validIds
            .map(() => '?')
            .join(', ');

        const [result] = await db.query(
            `DELETE FROM activity_logs
             WHERE id IN (${placeholders})`,
            validIds
        );

        return res.status(200).json({
            success: true,
            message: `${result.affectedRows} activity record(s) deleted successfully.`,
            deletedCount: result.affectedRows
        });

    } catch (error) {
        console.error('Activity logs delete error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to delete selected activity records.'
        });
    }
});

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;
