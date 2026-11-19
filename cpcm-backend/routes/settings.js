const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { pipeline } = require('stream/promises');

require('dotenv').config();

const router = express.Router();

// ==================================================
// DATABASE CONFIGURATION
// ==================================================

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'cpcm_db';
const DB_PORT = Number(process.env.DB_PORT) || 3306;

// ==================================================
// MYSQL EXECUTABLE PATHS
// ==================================================

// Can be overridden in .env using MYSQLDUMP_PATH and MYSQL_PATH.

const MYSQL_BIN_DIR =
    process.env.MYSQL_BIN_DIR ||
    'C:\\Program Files\\MySQL\\MySQL Server 26.7\\bin';

const MYSQLDUMP_PATH =
    process.env.MYSQLDUMP_PATH ||
    path.join(MYSQL_BIN_DIR, 'mysqldump.exe');

const MYSQL_PATH =
    process.env.MYSQL_PATH ||
    path.join(MYSQL_BIN_DIR, 'mysql.exe');

// ==================================================
// BACKUP FOLDER
// ==================================================

const BACKUP_DIR =
    process.env.CPCM_BACKUP_DIR ||
    'C:\\CPCM\\Backups';

const TEMP_RESTORE_DIR = path.join(
    os.tmpdir(),
    'cpcm-restore'
);

// ==================================================
// UPLOAD CONFIGURATION
// ==================================================

const MAX_RESTORE_SIZE = 200 * 1024 * 1024; // 200 MB

fs.mkdirSync(BACKUP_DIR, { recursive: true });
fs.mkdirSync(TEMP_RESTORE_DIR, { recursive: true });

// ==================================================
// DATE HELPERS
// ==================================================

function getLocalDate() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function getLocalTimestamp() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    return `${year}-${month}-${day}-${hours}-${minutes}-${seconds}`;
}

// ==================================================
// MYSQL ENVIRONMENT
// ==================================================

function getMySQLEnv() {
    return {
        ...process.env,
        MYSQL_PWD: DB_PASSWORD,
    };
}

// ==================================================
// MYSQLDUMP ARGUMENTS
// ==================================================

function getDumpArguments() {
    return [
        '--host=' + DB_HOST,
        '--port=' + DB_PORT,
        '--user=' + DB_USER,
        '--default-character-set=utf8mb4',
        '--single-transaction',
        '--quick',
        '--routines',
        '--triggers',
        '--events',
        '--hex-blob',
        '--databases',
        DB_NAME,
    ];
}

// ==================================================
// CREATE SQL BACKUP FILE
// ==================================================

async function createBackupFile(filePath) {
    return new Promise(async (resolve, reject) => {
        let processError = '';
        let settled = false;

        const finish = (error) => {
            if (settled) return;
            settled = true;

            if (error) {
                fs.promises.unlink(filePath).catch(() => {});
                reject(error);
            } else {
                resolve(filePath);
            }
        };

        let mysqlDump;

        try {
            mysqlDump = spawn(
                MYSQLDUMP_PATH,
                getDumpArguments(),
                {
                    env: getMySQLEnv(),
                    windowsHide: true,
                    stdio: ['ignore', 'pipe', 'pipe'],
                }
            );
        } catch (error) {
            finish(error);
            return;
        }

        mysqlDump.stderr.on('data', (chunk) => {
            processError += chunk.toString();

            if (processError.length > 10000) {
                processError = processError.slice(-10000);
            }
        });

        const outputStream = fs.createWriteStream(filePath);

        const streamPromise = pipeline(
            mysqlDump.stdout,
            outputStream
        );

        const processPromise = new Promise((resolveProcess, rejectProcess) => {
            mysqlDump.once('error', rejectProcess);

            mysqlDump.once('close', (code) => {
                if (code === 0) {
                    resolveProcess();
                } else {
                    rejectProcess(
                        new Error(
                            processError.trim() ||
                            `mysqldump failed with exit code ${code}.`
                        )
                    );
                }
            });
        });

        try {
            await Promise.all([
                streamPromise,
                processPromise,
            ]);

            const stats = await fs.promises.stat(filePath);

            if (stats.size === 0) {
                throw new Error('MySQL generated an empty backup file.');
            }

            finish(null);

        } catch (error) {
            finish(
                new Error(
                    error.message ||
                    'Unable to create database backup.'
                )
            );
        }
    });
}

// ==================================================
// CREATE UNIQUE BACKUP FILENAME
// ==================================================

function getBackupFilename(prefix = 'cpcm-backup') {
    const date = getLocalDate();

    let filename = `${prefix}-${date}.sql`;
    let fullPath = path.join(BACKUP_DIR, filename);

    if (fs.existsSync(fullPath)) {
        filename = `${prefix}-${getLocalTimestamp()}.sql`;
        fullPath = path.join(BACKUP_DIR, filename);
    }

    return {
        filename,
        fullPath,
    };
}

// ==================================================
// DOWNLOAD DATABASE BACKUP
// GET /api/settings/backup
// ==================================================

router.get('/backup', async (req, res) => {
    let backupPath;

    try {
        const { filename, fullPath } = getBackupFilename();

        backupPath = fullPath;

        await createBackupFile(backupPath);

        return res.download(
            backupPath,
            filename,
            (error) => {
                if (error) {
                    console.error(
                        'Backup download error:',
                        error.message
                    );

                    if (!res.headersSent) {
                        res.status(500).json({
                            success: false,
                            message: 'Unable to download database backup.',
                        });
                    }
                }
            }
        );

    } catch (error) {
        console.error(
            'Database backup error:',
            error.message
        );

        if (!res.headersSent) {
            return res.status(500).json({
                success: false,
                message: 'Database backup failed.',
                error: error.message,
            });
        }
    }
});

// ==================================================
// MULTER UPLOAD CONFIGURATION
// ==================================================

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, TEMP_RESTORE_DIR);
    },

    filename: (req, file, callback) => {
        callback(
            null,
            `restore-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2)}.sql`
        );
    },
});

const upload = multer({
    storage,

    limits: {
        fileSize: MAX_RESTORE_SIZE,
        files: 1,
    },

    fileFilter: (req, file, callback) => {
        if (!/\.sql$/i.test(file.originalname)) {
            return callback(
                new Error('Only .sql backup files are allowed.')
            );
        }

        callback(null, true);
    },
});

// ==================================================
// RUN MYSQL RESTORE
// ==================================================

async function importSQLFile(filePath) {
    return new Promise(async (resolve, reject) => {
        let processError = '';
        let settled = false;

        const finish = (error) => {
            if (settled) return;
            settled = true;

            if (error) {
                reject(error);
            } else {
                resolve();
            }
        };

        let mysqlProcess;

        try {
            mysqlProcess = spawn(
                MYSQL_PATH,
                [
                    '--host=' + DB_HOST,
                    '--port=' + DB_PORT,
                    '--user=' + DB_USER,
                    '--default-character-set=utf8mb4',
                    DB_NAME,
                ],
                {
                    env: getMySQLEnv(),
                    windowsHide: true,
                    stdio: ['pipe', 'ignore', 'pipe'],
                }
            );
        } catch (error) {
            finish(error);
            return;
        }

        mysqlProcess.stderr.on('data', (chunk) => {
            processError += chunk.toString();

            if (processError.length > 10000) {
                processError = processError.slice(-10000);
            }
        });

        const processPromise = new Promise((resolveProcess, rejectProcess) => {
            mysqlProcess.once('error', rejectProcess);

            mysqlProcess.once('close', (code) => {
                if (code === 0) {
                    resolveProcess();
                } else {
                    rejectProcess(
                        new Error(
                            processError.trim() ||
                            `MySQL restore failed with exit code ${code}.`
                        )
                    );
                }
            });
        });

        const inputPromise = pipeline(
            fs.createReadStream(filePath),
            mysqlProcess.stdin
        );

        try {
            await Promise.all([
                inputPromise,
                processPromise,
            ]);

            finish(null);

        } catch (error) {
            finish(
                new Error(
                    error.message ||
                    'Unable to import SQL backup.'
                )
            );
        }
    });
}

// ==================================================
// RESTORE DATABASE
// POST /api/settings/restore
// ==================================================

router.post(
    '/restore',
    (req, res, next) => {
        upload.single('backup')(req, res, (error) => {
            if (!error) {
                return next();
            }

            if (error instanceof multer.MulterError) {
                return res.status(
                    error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
                ).json({
                    success: false,
                    message:
                        error.code === 'LIMIT_FILE_SIZE'
                            ? 'Backup file is too large. Maximum size is 200 MB.'
                            : error.message,
                });
            }

            return res.status(400).json({
                success: false,
                message: error.message || 'Invalid backup upload.',
            });
        });
    },
    async (req, res) => {
        const uploadedFile = req.file?.path;

        try {
            if (!uploadedFile) {
                return res.status(400).json({
                    success: false,
                    message: 'Please select an SQL backup file.',
                });
            }

            const stats = await fs.promises.stat(uploadedFile);

            if (stats.size === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'The selected backup file is empty.',
                });
            }

            // Check that the uploaded file is readable.
            const handle = await fs.promises.open(uploadedFile, 'r');

            const headerBuffer = Buffer.alloc(4096);

            const { bytesRead } = await handle.read(
                headerBuffer,
                0,
                headerBuffer.length,
                0
            );

            await handle.close();

            const header = headerBuffer
                .subarray(0, bytesRead)
                .toString('utf8')
                .replace(/^\uFEFF/, '')
                .trim();

            if (
                !header ||
                header.includes('\u0000')
            ) {
                return res.status(400).json({
                    success: false,
                    message: 'The selected file does not appear to be a valid SQL file.',
                });
            }

            // --------------------------------------------------
            // SAFETY BACKUP BEFORE RESTORE
            // --------------------------------------------------

            console.log(
                'Creating automatic pre-restore database backup...'
            );

            const safetyBackup = getBackupFilename(
                'cpcm-pre-restore'
            );

            await createBackupFile(safetyBackup.fullPath);

            console.log(
                'Pre-restore backup created:',
                safetyBackup.filename
            );

            // --------------------------------------------------
            // IMPORT SELECTED SQL FILE
            // --------------------------------------------------

            console.log(
                'Starting CPCM database restore...'
            );

            await importSQLFile(uploadedFile);

            console.log(
                'CPCM database restore completed.'
            );

            return res.status(200).json({
                success: true,
                message: 'Database restored successfully. A safety backup was created before restoration.',
                safetyBackup: safetyBackup.filename,
            });

        } catch (error) {
            console.error(
                'Database restore error:',
                error.message
            );

            return res.status(500).json({
                success: false,
                message: 'Database restore failed. Check the backend terminal for details.',
                error: error.message,
            });

        } finally {
            if (uploadedFile) {
                fs.promises.unlink(uploadedFile).catch(() => {});
            }
        }
    }
);

// ==================================================
// DATABASE STATUS
// GET /api/settings/database-status
// ==================================================

router.get('/database-status', async (req, res) => {
    try {
        const db = require('../config/db');

        const [rows] = await db.query(`
            SELECT
                DATABASE() AS database_name,
                NOW() AS server_time
        `);

        return res.status(200).json({
            success: true,
            database: rows[0].database_name,
            serverTime: rows[0].server_time,
        });

    } catch (error) {
        console.error(
            'Database status error:',
            error.message
        );

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve database status.',
        });
    }
});

module.exports = router;