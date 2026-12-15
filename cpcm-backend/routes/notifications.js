const express = require('express');
const db = require('../config/db');

const router = express.Router();

const NOTIFICATION_COLUMNS = `
    id,
    title,
    message,
    type,
    category,
    pc_id,
    pc_name,
    ip_address,
    location,
    is_read,
    created_at
`;

function parseId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// ==================================================
// GET ALL NOTIFICATIONS
// GET /api/notifications
// ==================================================

router.get('/', async (req, res) => {
    try {
        const {
            status = 'all',
            category,
            search,
            page = 1,
            limit = 100
        } = req.query;

        const currentPage = Math.max(1, Number(page) || 1);
        const pageLimit = Math.min(200, Math.max(1, Number(limit) || 100));
        const offset = (currentPage - 1) * pageLimit;

        const conditions = [];
        const params = [];

        if (status === 'unread') {
            conditions.push('is_read = FALSE');
        } else if (status === 'read') {
            conditions.push('is_read = TRUE');
        } else if (status !== 'all') {
            return res.status(400).json({
                success: false,
                message: 'Invalid notification status.'
            });
        }

        if (category) {
            conditions.push('category = ?');
            params.push(category);
        }

        if (search) {
            conditions.push(
                `(title LIKE ?
                OR message LIKE ?
                OR pc_name LIKE ?
                OR ip_address LIKE ?)`
            );

            const searchValue = `%${search}%`;
            params.push(searchValue, searchValue, searchValue, searchValue);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(' AND ')}`
            : '';

        const [countRows] = await db.query(
            `SELECT COUNT(*) AS total
             FROM notifications
             ${whereClause}`,
            params
        );

        const [notifications] = await db.query(
            `SELECT ${NOTIFICATION_COLUMNS}
             FROM notifications
             ${whereClause}
             ORDER BY created_at DESC, id DESC
             LIMIT ? OFFSET ?`,
            [...params, pageLimit, offset]
        );

        const total = Number(countRows[0].total);

        return res.status(200).json({
            success: true,
            total,
            notifications,
            pagination: {
                currentPage,
                limit: pageLimit,
                totalPages: Math.ceil(total / pageLimit)
            }
        });

    } catch (error) {
        console.error('Notifications fetch error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve notifications.'
        });
    }
});

// ==================================================
// FIXED ROUTES (must be BEFORE any "/:id" route)
// ==================================================

// GET /api/notifications/unread-count

router.get('/unread-count', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT COUNT(*) AS unreadCount
             FROM notifications
             WHERE is_read = FALSE`
        );

        return res.status(200).json({
            success: true,
            unreadCount: Number(rows[0].unreadCount)
        });

    } catch (error) {
        console.error('Unread notification count error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve unread count.'
        });
    }
});

// PATCH /api/notifications/read-all

router.patch('/read-all', async (req, res) => {
    try {
        const [result] = await db.query(
            `UPDATE notifications
             SET is_read = TRUE
             WHERE is_read = FALSE`
        );

        return res.status(200).json({
            success: true,
            message: 'All notifications marked as read.',
            updatedCount: result.affectedRows
        });

    } catch (error) {
        console.error('Mark all notifications as read error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to update notifications.'
        });
    }
});

// DELETE /api/notifications/clear-all
// (was previously AFTER "/:id", so it never ran and returned
//  "Invalid notification ID.")

router.delete('/clear-all', async (req, res) => {
    try {
        const [result] = await db.query(`DELETE FROM notifications`);

        return res.status(200).json({
            success: true,
            message: 'All notifications cleared.',
            deletedCount: result.affectedRows
        });

    } catch (error) {
        console.error('Clear notifications error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to clear notifications.'
        });
    }
});

// ==================================================
// ID ROUTES
// ==================================================

// GET /api/notifications/:id

router.get('/:id', async (req, res) => {
    try {
        const notificationId = parseId(req.params.id);

        if (!notificationId) {
            return res.status(400).json({
                success: false,
                message: 'Invalid notification ID.'
            });
        }

        const [notifications] = await db.query(
            `SELECT ${NOTIFICATION_COLUMNS}
             FROM notifications
             WHERE id = ?
             LIMIT 1`,
            [notificationId]
        );

        if (!notifications.length) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found.'
            });
        }

        return res.status(200).json({
            success: true,
            notification: notifications[0]
        });

    } catch (error) {
        console.error('Notification details error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve notification details.'
        });
    }
});

// PATCH /api/notifications/:id/read

router.patch('/:id/read', async (req, res) => {
    try {
        const notificationId = parseId(req.params.id);

        if (!notificationId) {
            return res.status(400).json({
                success: false,
                message: 'Invalid notification ID.'
            });
        }

        const [result] = await db.query(
            `UPDATE notifications
             SET is_read = TRUE
             WHERE id = ?`,
            [notificationId]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Notification marked as read.'
        });

    } catch (error) {
        console.error('Mark notification as read error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to update notification.'
        });
    }
});

// DELETE /api/notifications/:id

router.delete('/:id', async (req, res) => {
    try {
        const notificationId = parseId(req.params.id);

        if (!notificationId) {
            return res.status(400).json({
                success: false,
                message: 'Invalid notification ID.'
            });
        }

        const [result] = await db.query(
            `DELETE FROM notifications
             WHERE id = ?`,
            [notificationId]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Notification deleted successfully.'
        });

    } catch (error) {
        console.error('Delete notification error:', error);

        return res.status(500).json({
            success: false,
            message: 'Unable to delete notification.'
        });
    }
});

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;