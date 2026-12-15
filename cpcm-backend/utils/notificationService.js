
const db = require('../config/db');

// ==================================================
// NOTIFICATION VALIDATION
// ==================================================

const ALLOWED_TYPES = ['success', 'warning', 'error', 'info'];

const validateNotification = ({
    title,
    message,
    type = 'info',
    pc_id = null
}) => {
    if (
        typeof title !== 'string' ||
        !title.trim() ||
        title.trim().length > 150
    ) {
        throw new Error('Valid notification title is required.');
    }

    if (
        typeof message !== 'string' ||
        !message.trim()
    ) {
        throw new Error('Valid notification message is required.');
    }

    if (!ALLOWED_TYPES.includes(type)) {
        throw new Error('Invalid notification type.');
    }

    const validPcId =
        pc_id === null ||
        pc_id === undefined ||
        pc_id === ''
            ? null
            : Number(pc_id);

    if (
        validPcId !== null &&
        (!Number.isSafeInteger(validPcId) || validPcId <= 0)
    ) {
        throw new Error('Invalid PC ID.');
    }

    return {
        title: title.trim(),
        message: message.trim().slice(0, 1000),
        type,
        pc_id: validPcId
    };
};

// ==================================================
// CREATE NOTIFICATION
// ==================================================

const createNotification = async (data = {}) => {
    const {
        title,
        message,
        type,
        pc_id
    } = validateNotification(data);

    const {
        category = 'System',
        pc_name = null,
        ip_address = null,
        location = null
    } = data;

    const [result] = await db.query(
        `INSERT INTO notifications (
            title,
            message,
            type,
            category,
            pc_id,
            pc_name,
            ip_address,
            location
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            title,
            message,
            type,
            typeof category === 'string' ? category.trim() : 'System',
            pc_id,
            pc_name || null,
            ip_address || null,
            location || null
        ]
    );

    return {
        success: true,
        notificationId: result.insertId
    };
};

// ==================================================
// SAFE CREATE NOTIFICATION
// ==================================================

const safeCreateNotification = async (data = {}) => {
    try {
        return await createNotification(data);
    } catch (error) {
        console.error(
            '[NOTIFICATION] Save failed:',
            error.message || error
        );

        return {
            success: false,
            notificationId: null,
            error: error.message || 'Notification save failed.'
        };
    }
};

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    createNotification,
    safeCreateNotification
};
