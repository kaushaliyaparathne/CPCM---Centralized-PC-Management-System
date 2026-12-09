
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { finished } = require('node:stream/promises');

const db = require('../config/db');
const { createNotification } = require('../utils/notificationService');

const router = express.Router();

// ==================================================
// CONFIGURATION
// ==================================================

const MAX_FILE_SIZE = 100 * 1024 * 1024;
const MAX_TARGET_PCS = 200;
const MAX_FILTER_PCS = 200;
const MAX_RECEIVE_FILES = 20;

const TARGET_FOLDER = 'C:\\CPCM\\CPCM-Shared';
const REMOTE_RECEIVED_FOLDER = 'C:\\CPCM\\CPCM-Received';
const MAIN_RECEIVED_FOLDER = 'C:\\CPCM\\CPCM-Received';

const uploadDirectory = path.join(
    __dirname,
    '..',
    'uploads',
    'file-distribution'
);

fs.mkdirSync(uploadDirectory, { recursive: true });
fs.mkdirSync(MAIN_RECEIVED_FOLDER, { recursive: true });

// ==================================================
// ERROR HELPER
// ==================================================

function getErrorMessage(error) {
    if (!error) return 'Unknown error occurred.';
    if (typeof error === 'string') return error;
    if (error.message) return String(error.message);
    if (error.error) return getErrorMessage(error.error);
    if (error.reason) return getErrorMessage(error.reason);

    try {
        const serialized = JSON.stringify(error);
        if (serialized && serialized !== '{}') return serialized;
    } catch {
        // Ignore JSON conversion errors.
    }

    return String(error);
}

// ==================================================
// FILE CLEANUP
// ==================================================

function deleteLocalFile(filePath) {
    if (!filePath) return;

    fs.unlink(filePath, error => {
        if (error && error.code !== 'ENOENT') {
            console.error(
                'File cleanup error:',
                getErrorMessage(error)
            );
        }
    });
}

// ==================================================
// ACTIVITY LOG
// ==================================================

async function saveFileActivityLog({
    pcId,
    pcName,
    ipAddress,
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
                pcId || null,
                pcName || null,
                ipAddress || null,
                'File Distribution',
                description,
                status,
                errorMessage,
                String(performedBy || 'System').slice(0, 100)
            ]
        );
    } catch (error) {
        console.error(
            'File activity log error:',
            getErrorMessage(error)
        );
    }
}

// ==================================================
// FILE DISTRIBUTION NOTIFICATION
// ==================================================

async function saveFileNotification({
    pcId,
    pcName,
    ipAddress,
    location = null,
    filename,
    status,
    errorMessage = null,
    action = 'shared'
}) {
    try {
        const isSuccess = status === 'success';

        let title;
        let message;

        if (action === 'received') {
            title = isSuccess
                ? 'File Received Successfully'
                : 'File Receive Failed';

            message = isSuccess
                ? `File "${filename}" was successfully received from ${pcName} to the Main PC.`
                : `Failed to receive file "${filename}" from ${pcName}. ${errorMessage || ''}`;
        } else {
            title = isSuccess
                ? 'File Shared Successfully'
                : 'File Sharing Failed';

            message = isSuccess
                ? `File "${filename}" was successfully sent to ${pcName}.`
                : `Failed to send file "${filename}" to ${pcName}. ${errorMessage || ''}`;
        }

        await createNotification({
            title,
            message,
            type: isSuccess ? 'success' : 'error',
            category: 'File Distribution',
            pc_id: pcId || null,
            pc_name: pcName || null,
            ip_address: ipAddress || null,
            location: location || null
        });

    } catch (error) {
        console.error(
            '[FILE NOTIFICATION] Database insert failed:',
            getErrorMessage(error)
        );
    }
}

// ==================================================
// USER HELPER
// ==================================================

function getPerformedBy(req) {
    const user = req.user || {};

    return (
        user.username ||
        user.email ||
        user.name ||
        user.id ||
        'System'
    );
}

// ==================================================
// MULTER CONFIGURATION
// ==================================================

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadDirectory);
    },

    filename: (req, file, callback) => {
        const extension = path.extname(file.originalname);

        callback(
            null,
            `${crypto.randomUUID()}${extension}`
        );
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1
    }
});

// ==================================================
// GENERAL HELPERS
// ==================================================

function parseTargetPcIds(value) {
    let ids = value;

    if (typeof ids === 'string') {
        try {
            ids = JSON.parse(ids);
        } catch {
            return null;
        }
    }

    if (
        !Array.isArray(ids) ||
        ids.length === 0 ||
        ids.length > MAX_TARGET_PCS
    ) {
        return null;
    }

    const parsedIds = ids.map(Number);

    if (
        parsedIds.some(
            id => !Number.isSafeInteger(id) || id <= 0
        )
    ) {
        return null;
    }

    return [...new Set(parsedIds)];
}

function getSafeFilename(filename) {
    const safeName = path
        .basename(filename)
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
        .replace(/[. ]+$/g, '')
        .trim();

    if (
        !safeName ||
        safeName === '.' ||
        safeName === '..'
    ) {
        throw new Error('Invalid destination filename.');
    }

    return safeName;
}

function getSafeFolderName(name) {
    let safeName = String(name || 'Unknown-PC')
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
        .replace(/[. ]+$/g, '')
        .trim();

    if (
        !safeName ||
        safeName === '.' ||
        safeName === '..'
    ) {
        safeName = 'Unknown-PC';
    }

    const reservedNames = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;

    if (reservedNames.test(safeName)) {
        safeName = `PC-${safeName}`;
    }

    return safeName.slice(0, 100);
}

// ==================================================
// PC RECEIVED FOLDER NAME
// Format: ID - 01 DESKTOP-PC
// ==================================================

function getPcReceivedFolderName(pc) {
    const displayId = Number(pc.display_id || pc.id);

    if (
        !Number.isSafeInteger(displayId) ||
        displayId <= 0
    ) {
        throw new Error('Invalid PC display ID.');
    }

    const formattedId = String(displayId).padStart(2, '0');

    const safePcName = getSafeFolderName(pc.pc_name);

    return getSafeFolderName(
        `ID - ${formattedId} ${safePcName}`
    );
}

// ==================================================
// INSTALLER FILE CHECK
// ==================================================

function isInstallerFile(filename) {
    const extension = path.extname(filename).toLowerCase();

    const blockedExtensions = [
        '.exe',
        '.msi',
        '.msix',
        '.msixbundle',
        '.appx',
        '.appxbundle',
        '.msp',
        '.mst',
        '.bat',
        '.cmd',
        '.ps1',
        '.psm1',
        '.com',
        '.scr',
        '.dll',
        '.sys',
        '.vbs',
        '.vbe',
        '.js',
        '.jse',
        '.jar',
        '.sh',
        '.hta',
        '.reg'
    ];

    return blockedExtensions.includes(extension);
}

// ==================================================
// UPDATE TRANSFER
// ==================================================

async function updateTransfer(
    transferId,
    status,
    errorMessage = null
) {
    await db.query(
        `UPDATE file_transfers
         SET status = ?,
             error_message = ?,
             completed_at = ?
         WHERE id = ?`,
        [
            status,
            errorMessage,
            status === 'completed' || status === 'failed'
                ? new Date()
                : null,
            transferId
        ]
    );
}

// ==================================================
// PC FILTER PARSER
// ==================================================

function parsePcIdFilter(query = {}) {
    const raw =
        query.pcIds !== undefined
            ? query.pcIds
            : query.pcId;

    if (
        raw === undefined ||
        raw === null ||
        raw === '' ||
        raw === 'all'
    ) {
        return {
            valid: true,
            values: []
        };
    }

    const parts = (Array.isArray(raw) ? raw : [raw])
        .flatMap(item => String(item).split(','))
        .map(item => item.trim())
        .filter(Boolean);

    if (parts.length === 0) {
        return {
            valid: true,
            values: []
        };
    }

    const ids = parts.map(Number);

    if (
        ids.some(
            id => !Number.isSafeInteger(id) || id <= 0
        )
    ) {
        return {
            valid: false,
            values: []
        };
    }

    const unique = [...new Set(ids)];

    if (unique.length > MAX_FILTER_PCS) {
        return {
            valid: false,
            values: []
        };
    }

    return {
        valid: true,
        values: unique
    };
}

// ==================================================
// DOWNLOAD STREAM HELPER
// ==================================================

async function downloadRemoteFile(
    session,
    nodeId,
    remotePath,
    localPath
) {
    try {
        console.log('Starting remote file download');
        console.log('Remote path:', remotePath);
        console.log('Local path:', localPath);

        const downloadStream = await session.download_file(
            nodeId,
            remotePath,
            localPath,
            true
        );

        if (!downloadStream) {
            throw new Error(
                'MeshCentral did not return a download stream.'
            );
        }

        await finished(downloadStream);

        console.log('Download stream completed successfully.');

        return true;

    } catch (error) {
        const message = getErrorMessage(error);

        console.error('Remote download stream error:', message);

        throw new Error(message);
    }
}

// ==================================================
// MESHCENTRAL SESSION
// ==================================================

async function createMeshCentralSession() {
    const requiredSettings = [
        'MESHCENTRAL_URL',
        'MESHCENTRAL_USER',
        'MESHCENTRAL_PASSWORD',
        'MESHCENTRAL_GROUP'
    ];

    const missingSettings = requiredSettings.filter(
        key => !process.env[key]
    );

    if (missingSettings.length > 0) {
        throw new Error(
            `Missing MeshCentral settings: ${missingSettings.join(', ')}`
        );
    }

    const { Session } = await import('libmeshctrl');

    return Session.create(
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
}

async function getMeshCentralDevice(session, nodeId) {
    if (!nodeId) {
        throw new Error(
            'This PC is not linked to a MeshCentral device.'
        );
    }

    const devices = await session.list_devices({
        details: true,
        group: process.env.MESHCENTRAL_GROUP
    });

    const device = (devices || []).find(
        item => item.node && item.node._id === nodeId
    );

    if (!device || !device.node) {
        throw new Error(
            'PC was not found in the MeshCentral group.'
        );
    }

    const node = device.node;

    if ((Number(node.conn) & 1) !== 1) {
        throw new Error('Selected PC is offline.');
    }

    return node;
}

// ==================================================
// DATABASE PC
// IMPORTANT: pcs table uses assigned_table,
// not location.
// ==================================================

async function getDatabasePC(pcId) {
    const id = Number(pcId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error('Invalid PC ID.');
    }

    const [rows] = await db.query(
        `SELECT
            id,
            display_id,
            pc_name,
            ip_address,
            assigned_table AS location,
            status,
            meshcentral_node_id
         FROM pcs
         WHERE id = ?
         LIMIT 1`,
        [id]
    );

    if (rows.length === 0) {
        throw new Error(
            'Selected PC was not found in the database.'
        );
    }

    const pc = rows[0];

    if (!pc.meshcentral_node_id) {
        throw new Error(
            'Selected PC does not have a MeshCentral device ID.'
        );
    }

    return pc;
}

// ==================================================
// REMOTE FILE EXPLORER
// ==================================================

async function openRemoteExplorer(session, nodeId) {
    const originalDomain = session._currentDomain;

    let explorer;

    try {
        session._currentDomain = null;

        explorer = await session.file_explorer(
            nodeId,
            true
        );

        session._currentDomain = originalDomain;

        if (!explorer) {
            throw new Error(
                'MeshCentral could not open the remote file explorer.'
            );
        }

        await explorer.initialized;

        return explorer;

    } catch (error) {
        session._currentDomain = originalDomain;

        if (
            explorer &&
            typeof explorer.close === 'function'
        ) {
            try {
                await explorer.close();
            } catch {
                // Ignore cleanup errors.
            }
        }

        throw error;
    }
}

// ==================================================
// REMOTE CPCM FOLDER CREATION
// ==================================================

async function ensureRemoteDirectory(explorer, directory) {
    try {
        await explorer.mkdir(directory);

    } catch (mkdirError) {
        try {
            const entries = await explorer.ls(directory);

            if (Array.isArray(entries)) {
                return true;
            }

        } catch {
            // Preserve original mkdir error.
        }

        throw new Error(
            `Could not create/access folder "${directory}": ${getErrorMessage(mkdirError)}`
        );
    }

    const entries = await explorer.ls(directory);

    if (!Array.isArray(entries)) {
        throw new Error(
            `Folder creation could not be verified: ${directory}`
        );
    }

    return true;
}

async function ensureCpcmFolders(explorer, subFolder) {
    const allowedFolders = new Set([
        'CPCM-Shared',
        'CPCM-Received'
    ]);

    if (!allowedFolders.has(subFolder)) {
        throw new Error('Invalid CPCM folder name.');
    }

    const baseFolder = 'C:\\CPCM';

    const targetFolder = path.win32.join(
        baseFolder,
        subFolder
    );

    await ensureRemoteDirectory(
        explorer,
        baseFolder
    );

    await ensureRemoteDirectory(
        explorer,
        targetFolder
    );

    console.log(
        `[File Distribution] Remote folder ready: ${targetFolder}`
    );

    return targetFolder;
}

async function closeRemoteExplorer(explorer) {
    if (
        explorer &&
        typeof explorer.close === 'function'
    ) {
        try {
            await explorer.close();

        } catch (error) {
            console.error(
                'Remote file explorer close error:',
                getErrorMessage(error)
            );
        }
    }
}

// ==================================================
// SEND FILE TO SUB PC
// ==================================================

async function sendFileToDevice(
    session,
    nodeId,
    localFilePath,
    destination
) {
    const originalDomain = session._currentDomain;

    let explorer;

    try {
        explorer = await openRemoteExplorer(
            session,
            nodeId
        );

        await ensureCpcmFolders(
            explorer,
            'CPCM-Shared'
        );

        console.log(
            '[File Distribution] Uploading file:',
            destination
        );

        const result = await explorer.upload(
            fs.createReadStream(localFilePath),
            destination
        );

        if (
            !result ||
            result.result !== 'success'
        ) {
            throw new Error(
                result?.result ||
                'MeshCentral file upload failed.'
            );
        }

        return result;

    } finally {
        session._currentDomain = originalDomain;

        await closeRemoteExplorer(explorer);
    }
}

// ==================================================
// GET TRANSFER HISTORY
// ==================================================

router.get('/history', async (req, res) => {
    try {
        const parsed = parsePcIdFilter(req.query);

        if (!parsed.valid) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PC ID.'
            });
        }

        let query = `
            SELECT
                ft.id,
                ft.pc_id,
                p.pc_name,
                p.ip_address,
                p.assigned_table AS location,
                ft.original_filename,
                ft.stored_filename,
                ft.file_size,
                ft.status,
                ft.error_message,
                ft.created_at,
                ft.completed_at
            FROM file_transfers ft
            LEFT JOIN pcs p ON p.id = ft.pc_id
        `;

        const params = [];

        if (parsed.values.length > 0) {
            const placeholders = parsed.values
                .map(() => '?')
                .join(',');

            query += ` WHERE ft.pc_id IN (${placeholders})`;
            params.push(...parsed.values);
        }

        query += `
            ORDER BY ft.created_at DESC, ft.id DESC
            LIMIT 200
        `;

        const [rows] = await db.query(query, params);

        return res.json({
            success: true,
            total: rows.length,
            selectedPcIds: parsed.values,
            transfers: rows
        });

    } catch (error) {
        const message = getErrorMessage(error);

        console.error('Transfer history error:', message);

        return res.status(500).json({
            success: false,
            message: 'Failed to load transfer history.',
            error: message
        });
    }
});

// ==================================================
// GET TRANSFER STATISTICS
// ==================================================

router.get('/stats', async (req, res) => {
    try {
        const parsed = parsePcIdFilter(req.query);

        if (!parsed.valid) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PC ID.'
            });
        }

        let query = `
            SELECT
                COUNT(*) AS total_transfers,
                COALESCE(SUM(status = 'completed'), 0) AS completed,
                COALESCE(SUM(status = 'pending'), 0) AS pending,
                COALESCE(SUM(status = 'failed'), 0) AS failed
            FROM file_transfers
        `;

        const params = [];

        if (parsed.values.length > 0) {
            const placeholders = parsed.values
                .map(() => '?')
                .join(',');

            query += ` WHERE pc_id IN (${placeholders})`;
            params.push(...parsed.values);
        }

        const [rows] = await db.query(query, params);

        return res.json({
            success: true,
            selectedPcIds: parsed.values,
            stats: rows[0]
        });

    } catch (error) {
        const message = getErrorMessage(error);

        console.error('Transfer stats error:', message);

        return res.status(500).json({
            success: false,
            message: 'Failed to load transfer statistics.',
            error: message
        });
    }
});

// ==================================================
// DELETE TRANSFER HISTORY
// ==================================================

router.delete('/history/:id', async (req, res) => {
    try {
        const transferId = Number(req.params.id);

        if (
            !Number.isSafeInteger(transferId) ||
            transferId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid transfer ID.'
            });
        }

        const [rows] = await db.query(
            `SELECT id, stored_filename
             FROM file_transfers
             WHERE id = ?`,
            [transferId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Transfer record not found.'
            });
        }

        const storedFilename = rows[0].stored_filename;

        await db.query(
            `DELETE FROM file_transfers WHERE id = ?`,
            [transferId]
        );

        const [remaining] = await db.query(
            `SELECT COUNT(*) AS total
             FROM file_transfers
             WHERE stored_filename = ?`,
            [storedFilename]
        );

        if (
            Number(remaining[0].total) === 0 &&
            storedFilename
        ) {
            const safeFilename = path.basename(storedFilename);

            const filePath = path.join(
                uploadDirectory,
                safeFilename
            );

            deleteLocalFile(filePath);
        }

        return res.json({
            success: true,
            message: 'Transfer history deleted successfully.',
            deletedId: transferId
        });

    } catch (error) {
        const message = getErrorMessage(error);

        console.error('Delete transfer error:', message);

        return res.status(500).json({
            success: false,
            message: 'Failed to delete transfer history.',
            error: message
        });
    }
});

// ==================================================
// UPLOAD AND DISTRIBUTE FILE
// ==================================================

router.post(
    '/upload',

    (req, res, next) => {
        upload.single('file')(req, res, error => {
            if (!error) return next();

            if (error instanceof multer.MulterError) {
                return res.status(400).json({
                    success: false,
                    message:
                        error.code === 'LIMIT_FILE_SIZE'
                            ? 'Maximum file size is 100 MB.'
                            : error.message
                });
            }

            const message = getErrorMessage(error);

            console.error('Upload error:', message);

            return res.status(400).json({
                success: false,
                message: 'File upload failed.',
                error: message
            });
        });
    },

    async (req, res) => {
        let session = null;
        let connection = null;
        let transferRecordsCreated = false;

        const transferTargets = [];

        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'Please select a file.'
                });
            }

            if (isInstallerFile(req.file.originalname)) {
                deleteLocalFile(req.file.path);

                return res.status(400).json({
                    success: false,
                    message:
                        'Installer files are not allowed here. Please use Software Deployment.'
                });
            }

            const pcIds = parseTargetPcIds(
                req.body.targetPcIds
            );

            if (!pcIds) {
                deleteLocalFile(req.file.path);

                return res.status(400).json({
                    success: false,
                    message: 'Select valid target PCs.'
                });
            }

            const placeholders = pcIds
                .map(() => '?')
                .join(',');

            // IMPORTANT FIX:
            // Use assigned_table AS location.
            // Do not select pcs.location.

            const [pcs] = await db.query(
                `SELECT
                    id,
                    display_id,
                    pc_name,
                    ip_address,
                    assigned_table AS location,
                    meshcentral_node_id
                 FROM pcs
                 WHERE id IN (${placeholders})`,
                pcIds
            );

            const foundIds = new Set(
                pcs.map(pc => Number(pc.id))
            );

            if (pcIds.some(id => !foundIds.has(id))) {
                deleteLocalFile(req.file.path);

                return res.status(400).json({
                    success: false,
                    message: 'One or more selected PCs do not exist.'
                });
            }

            connection = await db.getConnection();

            try {
                await connection.beginTransaction();

                for (const pc of pcs) {
                    const [result] = await connection.query(
                        `INSERT INTO file_transfers
                        (
                            pc_id,
                            original_filename,
                            stored_filename,
                            file_size,
                            status
                        )
                        VALUES (?, ?, ?, ?, 'pending')`,
                        [
                            pc.id,
                            req.file.originalname,
                            req.file.filename,
                            req.file.size
                        ]
                    );

                    transferTargets.push({
                        transferId: result.insertId,
                        pcId: Number(pc.id),
                        pcName: pc.pc_name,
                        ipAddress: pc.ip_address,
                        location: pc.location,
                        nodeId: pc.meshcentral_node_id,
                        status: 'pending'
                    });
                }

                await connection.commit();

                transferRecordsCreated = true;

            } catch (error) {
                await connection.rollback();
                throw error;

            } finally {
                connection.release();
                connection = null;
            }

            session = await createMeshCentralSession();

            const safeFilename = getSafeFilename(
                req.file.originalname
            );

            const destination =
                `${TARGET_FOLDER}\\${safeFilename}`;

            const results = [];
            const performedBy = getPerformedBy(req);

            for (const target of transferTargets) {
                try {
                    await getMeshCentralDevice(
                        session,
                        target.nodeId
                    );

                    const uploadResult = await sendFileToDevice(
                        session,
                        target.nodeId,
                        req.file.path,
                        destination
                    );

                    await updateTransfer(
                        target.transferId,
                        'completed'
                    );

                    target.status = 'completed';

                    await saveFileActivityLog({
                        pcId: target.pcId,
                        pcName: target.pcName,
                        ipAddress: target.ipAddress,
                        status: 'success',
                        description:
                            `File "${req.file.originalname}" successfully distributed to ${target.pcName}.`,
                        performedBy
                    });

                    await saveFileNotification({
                        pcId: target.pcId,
                        pcName: target.pcName,
                        ipAddress: target.ipAddress,
                        location: target.location,
                        filename: req.file.originalname,
                        status: 'success',
                        action: 'shared'
                    });

                    results.push({
                        pcId: target.pcId,
                        pcName: target.pcName,
                        transferId: target.transferId,
                        status: 'completed',
                        fileSize:
                            uploadResult.size || req.file.size
                    });

                } catch (error) {
                    const errorMessage = getErrorMessage(error);

                    console.error(
                        `File transfer failed for ${target.pcName}:`,
                        errorMessage
                    );

                    await updateTransfer(
                        target.transferId,
                        'failed',
                        errorMessage
                    );

                    target.status = 'failed';

                    await saveFileActivityLog({
                        pcId: target.pcId,
                        pcName: target.pcName,
                        ipAddress: target.ipAddress,
                        status: 'failed',
                        description:
                            `File "${req.file.originalname}" distribution failed for ${target.pcName}.`,
                        errorMessage,
                        performedBy
                    });

                    await saveFileNotification({
                        pcId: target.pcId,
                        pcName: target.pcName,
                        ipAddress: target.ipAddress,
                        location: target.location,
                        filename: req.file.originalname,
                        status: 'failed',
                        errorMessage,
                        action: 'shared'
                    });

                    results.push({
                        pcId: target.pcId,
                        pcName: target.pcName,
                        transferId: target.transferId,
                        status: 'failed',
                        error: errorMessage
                    });
                }
            }

            const completedCount = results.filter(
                item => item.status === 'completed'
            ).length;

            const failedCount = results.filter(
                item => item.status === 'failed'
            ).length;

            const overallStatus =
                completedCount === results.length
                    ? 'completed'
                    : completedCount === 0
                        ? 'failed'
                        : 'partial';

            return res.status(200).json({
                success: completedCount > 0,

                message:
                    overallStatus === 'completed'
                        ? 'File successfully distributed to all selected PCs.'
                        : overallStatus === 'failed'
                            ? 'File transfer failed for all selected PCs.'
                            : 'File transfer completed with some failures.',

                filename: req.file.originalname,
                fileSize: req.file.size,
                status: overallStatus,
                totalTargets: results.length,
                completed: completedCount,
                failed: failedCount,
                results
            });

        } catch (error) {
            const errorMessage = getErrorMessage(error);

            console.error(
                'File distribution error:',
                errorMessage
            );

            if (transferRecordsCreated && req.file) {
                try {
                    await db.query(
                        `UPDATE file_transfers
                         SET status = 'failed',
                             error_message = ?,
                             completed_at = ?
                         WHERE stored_filename = ?
                           AND status = 'pending'`,
                        [
                            errorMessage,
                            new Date(),
                            req.file.filename
                        ]
                    );

                    for (const target of transferTargets) {
                        if (target.status === 'pending') {
                            await saveFileActivityLog({
                                pcId: target.pcId,
                                pcName: target.pcName,
                                ipAddress: target.ipAddress,
                                status: 'failed',
                                description:
                                    `File "${req.file.originalname}" distribution failed for ${target.pcName}.`,
                                errorMessage,
                                performedBy: getPerformedBy(req)
                            });

                            await saveFileNotification({
                                pcId: target.pcId,
                                pcName: target.pcName,
                                ipAddress: target.ipAddress,
                                location: target.location,
                                filename: req.file.originalname,
                                status: 'failed',
                                errorMessage,
                                action: 'shared'
                            });

                            target.status = 'failed';
                        }
                    }

                } catch (updateError) {
                    console.error(
                        'Failed to update transfer records:',
                        getErrorMessage(updateError)
                    );
                }
            }

            if (req.file && !transferRecordsCreated) {
                deleteLocalFile(req.file.path);
            }

            return res.status(500).json({
                success: false,
                message: 'Failed to distribute the file.',
                error: errorMessage
            });

        } finally {
            if (connection) {
                connection.release();
            }

            if (session) {
                try {
                    await session.close();
                } catch (error) {
                    console.error(
                        'MeshCentral session close error:',
                        getErrorMessage(error)
                    );
                }
            }
        }
    }
);

// ==================================================
// LIST REMOTE RECEIVED FILES
// GET /api/file-distribution/remote-files/:pcId
// ==================================================

router.get('/remote-files/:pcId', async (req, res) => {
    let session = null;
    let explorer = null;

    try {
        const pc = await getDatabasePC(req.params.pcId);

        session = await createMeshCentralSession();

        await getMeshCentralDevice(
            session,
            pc.meshcentral_node_id
        );

        explorer = await openRemoteExplorer(
            session,
            pc.meshcentral_node_id
        );

        await ensureCpcmFolders(
            explorer,
            'CPCM-Received'
        );

        const remoteItems = await explorer.ls(
            REMOTE_RECEIVED_FOLDER
        );

        const files = (
            Array.isArray(remoteItems) ? remoteItems : []
        )
            .map(item => {
                const name = String(item.n || '');

                if (
                    !name ||
                    name === '.' ||
                    name === '..'
                ) {
                    return null;
                }

                const remotePath = path.win32.join(
                    REMOTE_RECEIVED_FOLDER,
                    name
                );

                return {
                    name,
                    path: remotePath,
                    relativePath: name,
                    size: Number(item.s || 0),
                    type: Number(item.t),
                    isDirectory: Number(item.t) === 2,
                    isFile: Number(item.t) === 3,
                    modified: item.d || null
                };
            })
            .filter(Boolean);

        return res.json({
            success: true,

            pc: {
                id: pc.id,
                display_id: pc.display_id,
                pc_name: pc.pc_name,
                ip_address: pc.ip_address
            },

            folder: REMOTE_RECEIVED_FOLDER,
            total: files.length,
            files
        });

    } catch (error) {
        const errorMessage = getErrorMessage(error);

        console.error(
            'Remote file listing error:',
            errorMessage
        );

        return res.status(500).json({
            success: false,
            message: 'Failed to load files from the selected Sub PC.',
            error: errorMessage
        });

    } finally {
        await closeRemoteExplorer(explorer);

        if (session) {
            try {
                await session.close();
            } catch (error) {
                console.error(
                    'Remote listing session close error:',
                    getErrorMessage(error)
                );
            }
        }
    }
});

// ==================================================
// RECEIVE SELECTED FILES
// POST /api/file-distribution/remote-files/:pcId/receive
// ==================================================

router.post(
    '/remote-files/:pcId/receive',
    async (req, res) => {
        let session = null;
        let explorer = null;

        try {
            const pc = await getDatabasePC(req.params.pcId);

            const requestedFiles = req.body?.files;

            if (
                !Array.isArray(requestedFiles) ||
                requestedFiles.length === 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'Select at least one file to receive.'
                });
            }

            if (requestedFiles.length > MAX_RECEIVE_FILES) {
                return res.status(400).json({
                    success: false,
                    message:
                        `You can receive a maximum of ${MAX_RECEIVE_FILES} files at a time.`
                });
            }

            // ==========================================
            // CREATE MAIN PC RECEIVED FOLDER
            // ==========================================

            const pcFolderName = getPcReceivedFolderName(pc);

            const pcReceivedFolder = path.join(
                MAIN_RECEIVED_FOLDER,
                pcFolderName
            );

            fs.mkdirSync(
                pcReceivedFolder,
                { recursive: true }
            );

            console.log(
                '[File Distribution] Main PC receive folder:',
                pcReceivedFolder
            );

            // ==========================================
            // MESHCENTRAL CONNECTION
            // ==========================================

            session = await createMeshCentralSession();

            await getMeshCentralDevice(
                session,
                pc.meshcentral_node_id
            );

            explorer = await openRemoteExplorer(
                session,
                pc.meshcentral_node_id
            );

            await ensureCpcmFolders(
                explorer,
                'CPCM-Received'
            );

            // ==========================================
            // GET REMOTE FILES
            // ==========================================

            const remoteItems = await explorer.ls(
                REMOTE_RECEIVED_FOLDER
            );

            const availableFiles = (
                Array.isArray(remoteItems) ? remoteItems : []
            )
                .filter(item => Number(item.t) === 3)
                .map(item => {
                    const name = String(item.n || '');

                    return {
                        name,
                        size: Number(item.s || 0),
                        path: path.win32.join(
                            REMOTE_RECEIVED_FOLDER,
                            name
                        )
                    };
                })
                .filter(item =>
                    item.name &&
                    item.name !== '.' &&
                    item.name !== '..'
                );

            // ==========================================
            // VALIDATE SELECTED FILE PATHS
            // ==========================================

            const requestedPaths = new Set(
                requestedFiles
                    .filter(item => typeof item === 'string')
                    .map(item =>
                        path.win32.normalize(item).toLowerCase()
                    )
            );

            if (requestedPaths.size === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'The selected file paths are invalid.'
                });
            }

            const filesToReceive = availableFiles.filter(
                file =>
                    requestedPaths.has(
                        path.win32.normalize(file.path).toLowerCase()
                    )
            );

            if (filesToReceive.length === 0) {
                return res.status(400).json({
                    success: false,
                    message:
                        'The selected files were not found in the Sub PC received-files folder.'
                });
            }

            // ==========================================
            // RECEIVE FILES
            // ==========================================

            const performedBy = getPerformedBy(req);
            const results = [];

            for (const remoteFile of filesToReceive) {
                let localPath = null;

                try {
                    if (
                        !remoteFile.name ||
                        remoteFile.size > MAX_FILE_SIZE ||
                        remoteFile.size < 0
                    ) {
                        throw new Error(
                            'Invalid file name or file size. Maximum file size is 100 MB.'
                        );
                    }

                    const safeName = getSafeFilename(
                        remoteFile.name
                    );

                    const extension = path.extname(safeName);

                    const baseName = path.basename(
                        safeName,
                        extension
                    );

                    let finalName = safeName;
                    let counter = 1;

                    localPath = path.join(
                        pcReceivedFolder,
                        finalName
                    );

                    // Never overwrite an existing file.

                    while (fs.existsSync(localPath)) {
                        finalName =
                            `${baseName}_${counter}${extension}`;

                        localPath = path.join(
                            pcReceivedFolder,
                            finalName
                        );

                        counter += 1;
                    }

                    // ==================================
                    // DOWNLOAD FROM SUB PC
                    // ==================================

                    await downloadRemoteFile(
                        session,
                        pc.meshcentral_node_id,
                        remoteFile.path,
                        localPath
                    );

                    if (!fs.existsSync(localPath)) {
                        throw new Error(
                            'The downloaded file was not created on the Main PC.'
                        );
                    }

                    const receivedSize = fs.statSync(
                        localPath
                    ).size;

                    if (
                        receivedSize === 0 &&
                        remoteFile.size > 0
                    ) {
                        throw new Error(
                            'The received file is empty.'
                        );
                    }

                    if (
                        remoteFile.size > 0 &&
                        receivedSize !== remoteFile.size
                    ) {
                        throw new Error(
                            `File size mismatch. Expected ${remoteFile.size} bytes but received ${receivedSize} bytes.`
                        );
                    }

                    // ==================================
                    // SUCCESS ACTIVITY LOG
                    // ==================================

                    await saveFileActivityLog({
                        pcId: pc.id,
                        pcName: pc.pc_name,
                        ipAddress: pc.ip_address,
                        status: 'success',
                        description:
                            `Received file "${remoteFile.name}" from ${pc.pc_name} to Main PC folder "${pcFolderName}".`,
                        performedBy
                    });

                    // ==================================
                    // SUCCESS NOTIFICATION
                    // ==================================

                    await saveFileNotification({
                        pcId: pc.id,
                        pcName: pc.pc_name,
                        ipAddress: pc.ip_address,
                        location: pc.location,
                        filename: remoteFile.name,
                        status: 'success',
                        action: 'received'
                    });

                    results.push({
                        name: remoteFile.name,
                        savedAs: finalName,
                        size: receivedSize,
                        status: 'completed',
                        pcId: pc.id,
                        displayId: pc.display_id,
                        pcName: pc.pc_name,
                        folderName: pcFolderName,
                        destination: localPath
                    });

                    console.log(
                        '[File Distribution] Received file successfully:',
                        localPath
                    );

                } catch (fileError) {
                    const errorMessage = getErrorMessage(fileError);

                    // Remove incomplete downloaded file.

                    if (
                        localPath &&
                        fs.existsSync(localPath)
                    ) {
                        try {
                            fs.unlinkSync(localPath);
                        } catch (cleanupError) {
                            console.error(
                                'Received file cleanup error:',
                                getErrorMessage(cleanupError)
                            );
                        }
                    }

                    console.error(
                        `Receive file error (${remoteFile.name}):`,
                        errorMessage
                    );

                    // ==================================
                    // FAILURE ACTIVITY LOG
                    // ==================================

                    await saveFileActivityLog({
                        pcId: pc.id,
                        pcName: pc.pc_name,
                        ipAddress: pc.ip_address,
                        status: 'failed',
                        description:
                            `Failed to receive file "${remoteFile.name}" from ${pc.pc_name}.`,
                        errorMessage,
                        performedBy
                    });

                    // ==================================
                    // FAILURE NOTIFICATION
                    // ==================================

                    await saveFileNotification({
                        pcId: pc.id,
                        pcName: pc.pc_name,
                        ipAddress: pc.ip_address,
                        location: pc.location,
                        filename: remoteFile.name,
                        status: 'failed',
                        errorMessage,
                        action: 'received'
                    });

                    results.push({
                        name: remoteFile.name,
                        status: 'failed',
                        pcId: pc.id,
                        displayId: pc.display_id,
                        pcName: pc.pc_name,
                        error: errorMessage
                    });
                }
            }

            // ==========================================
            // FINAL RESULTS
            // ==========================================

            const completed = results.filter(
                item => item.status === 'completed'
            ).length;

            const failed = results.filter(
                item => item.status === 'failed'
            ).length;

            return res
                .status(completed > 0 ? 200 : 500)
                .json({
                    success: completed > 0,

                    message:
                        completed === results.length
                            ? 'Selected files were received successfully.'
                            : completed > 0
                                ? 'Some files were received, but some failed.'
                                : 'Failed to receive the selected files.',

                    pcId: pc.id,
                    displayId: pc.display_id,
                    pcName: pc.pc_name,

                    folderName: pcFolderName,
                    destination: pcReceivedFolder,

                    total: results.length,
                    completed,
                    failed,
                    results
                });

        } catch (error) {
            const errorMessage = getErrorMessage(error);

            console.error(
                'Receive files error:',
                errorMessage
            );

            return res.status(500).json({
                success: false,
                message:
                    'Failed to receive files from the selected Sub PC.',
                error: errorMessage
            });

        } finally {
            await closeRemoteExplorer(explorer);

            if (session) {
                try {
                    await session.close();
                } catch (error) {
                    console.error(
                        'Receive session close error:',
                        getErrorMessage(error)
                    );
                }
            }
        }
    }
);

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;
