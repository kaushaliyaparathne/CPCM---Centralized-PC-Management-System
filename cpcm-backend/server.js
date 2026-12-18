
'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

require('dotenv').config();

const db = require('./config/db');

// ==================================================
// ROUTE IMPORTS
// ==================================================

const pcsRouter = require('./routes/pcs');
const tablesRouter = require('./routes/tables');
const softwareRouter = require('./routes/software');
const powerRouter = require('./routes/power');
const authRouter = require('./routes/auth');
const fileDistributionRouter = require('./routes/fileDistribution');
const activityLogsRouter = require('./routes/activityLogs');
const meshCentralRouter = require('./routes/meshcentral');
const settingsRouter = require('./routes/settings');
const hardwareRouter = require('./routes/hardware');
const notificationsRouter = require('./routes/notifications');
const reportsRouter = require('./routes/reports');

const authenticateToken = require('./middleware/auth');

const {
    startMeshCentralEvents
} = require('./config/meshcentral-events');

const {
    refreshAllDeviceIPs
} = require('./config/meshcentral');

// ==================================================
// APP CONFIGURATION
// ==================================================

const app = express();
const PORT = process.env.PORT || 5000;

// ==================================================
// AUTOMATIC IP REFRESH SETTINGS
// ==================================================

const IP_REFRESH_INITIAL_DELAY = 30 * 1000;
const IP_REFRESH_INTERVAL = 5 * 60 * 1000;

let ipRefreshTimeout = null;
let ipRefreshInterval = null;
let isIPRefreshRunning = false;

// ==================================================
// AUTOMATIC IPV4 REFRESH
// ==================================================

async function runAutomaticIPRefresh() {
    if (isIPRefreshRunning) {
        console.log(
            '[CPCM Auto IP] Previous refresh is still running. Skipping.'
        );
        return;
    }

    isIPRefreshRunning = true;

    try {
        console.log('');
        console.log('====================================');
        console.log('[CPCM Auto IP] Starting IPv4 refresh...');
        console.log('====================================');

        const result = await refreshAllDeviceIPs();

        if (result) {
            console.log('[CPCM Auto IP] Refresh completed.');
            console.log(
                '[CPCM Auto IP] Summary:',
                JSON.stringify(result, null, 2)
            );
        } else {
            console.log(
                '[CPCM Auto IP] Refresh completed without a summary.'
            );
        }
    } catch (error) {
        console.error(
            '[CPCM Auto IP] Refresh failed:',
            error.message
        );
    } finally {
        isIPRefreshRunning = false;

        console.log(
            '[CPCM Auto IP] Refresh process finished.'
        );
        console.log('====================================');
    }
}

// ==================================================
// START AUTOMATIC IP REFRESH SCHEDULER
// ==================================================

function startAutomaticIPRefresh() {
    console.log('');
    console.log('====================================');
    console.log('[CPCM Auto IP] Scheduler initialized.');
    console.log('[CPCM Auto IP] First refresh: 30 seconds after startup.');
    console.log('[CPCM Auto IP] Refresh interval: Every 5 minutes.');
    console.log('====================================');

    ipRefreshTimeout = setTimeout(async () => {
        await runAutomaticIPRefresh();
    }, IP_REFRESH_INITIAL_DELAY);

    ipRefreshInterval = setInterval(() => {
        runAutomaticIPRefresh();
    }, IP_REFRESH_INTERVAL);
}

// ==================================================
// STOP AUTOMATIC IP REFRESH SCHEDULER
// ==================================================

function stopAutomaticIPRefresh() {
    if (ipRefreshTimeout) {
        clearTimeout(ipRefreshTimeout);
        ipRefreshTimeout = null;
    }

    if (ipRefreshInterval) {
        clearInterval(ipRefreshInterval);
        ipRefreshInterval = null;
    }

    console.log(
        '[CPCM Auto IP] Automatic IP refresh scheduler stopped.'
    );
}

// ==================================================
// GLOBAL MIDDLEWARE
// ==================================================

app.use(helmet());

app.use(cors());

app.use(express.json({
    limit: '10mb'
}));

app.use(express.urlencoded({
    extended: true,
    limit: '10mb'
}));

// ==================================================
// BACKEND HEALTH CHECK
// GET /
// PUBLIC
// ==================================================

app.get('/', (req, res) => {
    return res.status(200).json({
        success: true,
        connected: true,
        status: 'connected',
        message: 'CPCM Backend is running successfully!',
        port: PORT
    });
});

// ==================================================
// DATABASE CONNECTION TEST
// GET /api/db-test
// PUBLIC
// ==================================================

app.get('/api/db-test', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT DATABASE() AS database_name'
        );

        return res.status(200).json({
            success: true,
            connected: true,
            message: 'MySQL connection successful!',
            database: rows[0].database_name
        });
    } catch (error) {
        console.error(
            'Database connection error:',
            error.message
        );

        return res.status(500).json({
            success: false,
            connected: false,
            message: 'Database connection failed.',
            error: error.message
        });
    }
});

// ==================================================
// AUTHENTICATION API
// PUBLIC
// ==================================================

app.use('/api/auth', authRouter);

// ==================================================
// PC MANAGEMENT API
// AUTHENTICATION HANDLED INSIDE pcsRouter
// ==================================================

app.use('/api/pcs', pcsRouter);

// ==================================================
// TABLE MANAGEMENT API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/tables',
    authenticateToken,
    tablesRouter
);

console.log('Tables routes registered:');
console.log('GET    /api/tables');

// ==================================================
// SETTINGS API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/settings',
    authenticateToken,
    settingsRouter
);

// ==================================================
// SOFTWARE DEPLOYMENT API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/software',
    authenticateToken,
    softwareRouter
);

// ==================================================
// POWER MANAGEMENT API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/power',
    authenticateToken,
    powerRouter
);

// ==================================================
// HARDWARE MONITORING API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/hardware',
    authenticateToken,
    hardwareRouter
);

// ==================================================
// ACTIVITY LOGS API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/activity-logs',
    authenticateToken,
    activityLogsRouter
);

// ==================================================
// REPORTS API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/reports',
    authenticateToken,
    reportsRouter
);

console.log('');
console.log('====================================');
console.log('REPORTS ROUTES REGISTERED');
console.log('====================================');
console.log('GET    /api/reports/summary');
console.log('GET    /api/reports/pcs');
console.log('GET    /api/reports/software-deployments');
console.log('====================================');

// ==================================================
// NOTIFICATIONS API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/notifications',
    authenticateToken,
    notificationsRouter
);

console.log('Notifications routes registered:');
console.log('GET    /api/notifications');
console.log('GET    /api/notifications/unread-count');
console.log('GET    /api/notifications/:id');
console.log('PATCH  /api/notifications/:id/read');
console.log('PATCH  /api/notifications/read-all');
console.log('DELETE /api/notifications/:id');
console.log('DELETE /api/notifications/clear-all');

// ==================================================
// FILE DISTRIBUTION API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/file-distribution',
    authenticateToken,
    fileDistributionRouter
);

// ==================================================
// MESHCENTRAL INTEGRATION API
// JWT PROTECTED
// ==================================================

app.use(
    '/api/meshcentral',
    authenticateToken,
    meshCentralRouter
);

console.log('');
console.log('MeshCentral routes registered:');
console.log('GET    /api/meshcentral/status');
console.log('POST   /api/meshcentral/sync');

// ==================================================
// INVALID ROUTE HANDLER
// MUST BE AFTER ALL ROUTES
// ==================================================

app.use((req, res) => {
    console.log(
        `404 - API route not found: ${req.method} ${req.originalUrl}`
    );

    return res.status(404).json({
        success: false,
        message: 'API route not found.',
        method: req.method,
        path: req.originalUrl
    });
});

// ==================================================
// GLOBAL ERROR HANDLER
// ==================================================

app.use((err, req, res, next) => {
    console.error(
        'Server error:',
        err.stack || err.message
    );

    if (res.headersSent) {
        return next(err);
    }

    return res.status(err.status || 500).json({
        success: false,
        message:
            err.status && err.status < 500
                ? err.message
                : 'Internal server error.'
    });
});

// ==================================================
// START SERVER
// ==================================================

const server = app.listen(PORT, () => {
    console.log('');
    console.log('====================================');
    console.log('          CPCM BACKEND SERVER');
    console.log('====================================');

    console.log(`Backend URL: http://localhost:${PORT}`);

    console.log('MySQL database configuration loaded.');
    console.log('API routes registered successfully.');

    console.log('');
    console.log('JWT PROTECTED APIs:');
    console.log('- PC Management (router middleware)');
    console.log('- Table Management');
    console.log('- Settings');
    console.log('- Software Deployment');
    console.log('- Power Management');
    console.log('- Hardware Monitoring');
    console.log('- Activity Logs');
    console.log('- Reports');
    console.log('- Notifications');
    console.log('- File Distribution');
    console.log('- MeshCentral');

    console.log('');
    console.log('PUBLIC APIs:');
    console.log('- Authentication');
    console.log('- Backend Health Check');
    console.log('- Database Connection Test');

    console.log('');
    console.log('REPORTS ENDPOINTS:');
    console.log('GET  /api/reports/summary');
    console.log('GET  /api/reports/pcs');
    console.log('GET  /api/reports/software-deployments');

    console.log('');
    console.log('MESHCENTRAL ENDPOINTS:');
    console.log('GET  /api/meshcentral/status');
    console.log('POST /api/meshcentral/sync');

    console.log('');
    console.log('AUTOMATIC IP REFRESH:');
    console.log('- First refresh after 30 seconds');
    console.log('- Next refresh every 5 minutes');
    console.log('- Existing registered PCs only');

    console.log('====================================');

    // ==================================================
    // START MESHCENTRAL EVENT LISTENER
    // ==================================================

    try {
        startMeshCentralEvents();

        console.log(
            'MeshCentral event listener initialization requested.'
        );
    } catch (error) {
        console.error(
            'MeshCentral event listener error:',
            error.message
        );
    }

    // ==================================================
    // START AUTOMATIC IP REFRESH SCHEDULER
    // ==================================================

    try {
        startAutomaticIPRefresh();
    } catch (error) {
        console.error(
            '[CPCM Auto IP] Scheduler startup error:',
            error.message
        );
    }
});

// ==================================================
// SERVER ERROR EVENTS
// ==================================================

server.on('error', (error) => {
    console.error(
        'CPCM server startup error:',
        error.message
    );
});

// ==================================================
// GRACEFUL SHUTDOWN
// ==================================================

function shutdown(signal) {
    console.log(
        `\n[CPCM Server] ${signal} received. Shutting down...`
    );

    stopAutomaticIPRefresh();

    server.close(() => {
        console.log(
            '[CPCM Server] HTTP server closed.'
        );
    });
}

// ==================================================
// PROCESS SIGNAL HANDLERS
// ==================================================

process.once('SIGINT', () => {
    shutdown('SIGINT');
});

process.once('SIGTERM', () => {
    shutdown('SIGTERM');
});

// ==================================================
// EXPORT APP
// ==================================================

module.exports = app;
