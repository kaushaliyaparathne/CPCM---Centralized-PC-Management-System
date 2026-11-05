const express = require('express');
const multer = require('multer');
const { spawn } = require('child_process');

const router = express.Router();
const db = require('../config/db');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, callback) => {
    if (!file.originalname.toLowerCase().endsWith('.sql')) {
      return callback(new Error('Only .sql backup files are allowed.'));
    }

    callback(null, true);
  }
});

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = process.env.DB_PORT || '3306';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'cpcm_db';

const MYSQLDUMP_PATH =
  process.env.MYSQLDUMP_PATH ||
  'C:\\Program Files\\MySQL\\MySQL Server 26.7\\bin\\mysqldump.exe';

const MYSQL_PATH =
  process.env.MYSQL_PATH ||
  'C:\\Program Files\\MySQL\\MySQL Server 26.7\\bin\\mysql.exe';

function mysqlEnvironment() {
  return {
    ...process.env,
    MYSQL_PWD: DB_PASSWORD
  };
}

// CREATE DATABASE BACKUP
router.get('/backup', async (req, res) => {
  try {
    await db.query('SELECT 1');

    const args = [
      '--host=' + DB_HOST,
      '--port=' + DB_PORT,
      '--user=' + DB_USER,
      '--single-transaction',
      '--routines',
      '--triggers',
      '--default-character-set=utf8mb4',
      DB_NAME
    ];

    const process = spawn(MYSQLDUMP_PATH, args, {
      env: mysqlEnvironment(),
      windowsHide: true
    });

    let errorOutput = '';

    process.stderr.on('data', (chunk) => {
      errorOutput += chunk.toString();
    });

    process.on('error', (error) => {
      console.error('Backup process error:', error.message);

      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: 'Unable to start MySQL backup. Check MYSQLDUMP_PATH.'
        });
      } else {
        res.destroy(error);
      }
    });

    res.setHeader('Content-Type', 'application/sql');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="cpcm_db_backup_${Date.now()}.sql"`
    );

    process.stdout.pipe(res);

    process.on('close', (code) => {
      if (code !== 0) {
        console.error('MySQL backup failed:', errorOutput);

        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            message: 'Database backup failed.'
          });
        } else {
          res.destroy();
        }
      }
    });

  } catch (error) {
    console.error('Backup error:', error.message);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: 'Unable to create database backup.'
      });
    }
  }
});


// RESTORE DATABASE FROM SQL BACKUP
router.post(
  '/restore',
  upload.single('backup'),
  async (req, res) => {
    try {
      if (!req.file || !req.file.buffer?.length) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid SQL backup file.'
        });
      }

      // Verify that the database connection is available.
      await db.query('SELECT 1');

      const args = [
        '--host=' + DB_HOST,
        '--port=' + DB_PORT,
        '--user=' + DB_USER,
        '--default-character-set=utf8mb4',
        '--binary-mode=1',
        DB_NAME
      ];

      const process = spawn(MYSQL_PATH, args, {
        env: mysqlEnvironment(),
        windowsHide: true,
        stdio: ['pipe', 'ignore', 'pipe']
      });

      let errorOutput = '';
      let processError = null;

      process.stderr.on('data', (chunk) => {
        errorOutput += chunk.toString();
      });

      process.on('error', (error) => {
        processError = error;
      });

      process.stdin.end(req.file.buffer);

      process.on('close', async (code) => {
        if (processError || code !== 0) {
          console.error(
            'Database restore failed:',
            processError?.message || errorOutput
          );

          return res.status(500).json({
            success: false,
            message: 'Database restore failed. Check the backup file and MySQL configuration.'
          });
        }

        try {
          await db.query('SELECT 1');

          return res.json({
            success: true,
            message: 'Database restore completed successfully.'
          });
        } catch (error) {
          console.error('Post-restore database check failed:', error.message);

          return res.status(500).json({
            success: false,
            message: 'Restore process finished, but the database connection check failed.'
          });
        }
      });

    } catch (error) {
      console.error('Restore error:', error.message);

      return res.status(500).json({
        success: false,
        message: error.message || 'Unable to restore database.'
      });
    }
  }
);

module.exports = router;