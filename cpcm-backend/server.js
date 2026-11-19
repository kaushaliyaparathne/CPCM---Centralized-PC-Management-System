
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

require('dotenv').config();

const db = require('./config/db');

// ==================================================
// ROUTE IMPORTS
// ==================================================

const pcsRouter = require('./routes/pcs');
const softwareRouter = require('./routes/software');
const powerRouter = require('./routes/power');
const authRouter = require('./routes/auth');
const fileDistributionRouter = require('./routes/fileDistribution');
const activityLogsRouter = require('./routes/activityLogs');
const meshCentralRouter = require('./routes/meshcentral');
const settingsRouter = require('./routes/settings');
const hardwareRouter = require('./routes/hardware');
const authenticateToken = require('./middleware/auth');

const {
    startMeshCentralEvents
} = require('./config/meshcentral-events');

// ==================================================
// APP CONFIGURATION
// ==================================================

const app = express();
const PORT = process.env.PORT || 5000;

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
// Public API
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
// Public API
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
// POST /api/auth/...
// Public login endpoint
// ==================================================

app.use('/api/auth', authRouter);

// ==================================================
// PC MANAGEMENT API
// Authentication handled inside pcsRouter
// ==================================================

app.use('/api/pcs', pcsRouter);

// ==================================================
// SETTINGS API
// JWT protected
// ==================================================

app.use(
    '/api/settings',
    authenticateToken,
    settingsRouter
);

// ==================================================
// SOFTWARE DEPLOYMENT API
// JWT protected
// ==================================================

app.use(
    '/api/software',
    authenticateToken,
    softwareRouter
);

// ==================================================
// POWER MANAGEMENT API
// JWT protected
// ==================================================

app.use(
    '/api/power',
    authenticateToken,
    powerRouter
);
// ==================================================
// HARDWARE MONITORING API
// JWT protected
// ==================================================

app.use(
    '/api/hardware',
    authenticateToken,
    hardwareRouter
);
// ==================================================
// ACTIVITY LOGS API
// JWT protected
// ==================================================

app.use(
    '/api/activity-logs',
    authenticateToken,
    activityLogsRouter
);

console.log('Activity Logs routes registered:');
console.log('GET    /api/activity-logs');
console.log('POST   /api/activity-logs');
console.log('DELETE /api/activity-logs/bulk');

// ==================================================
// FILE DISTRIBUTION API
// JWT protected
// ==================================================

app.use(
    '/api/file-distribution',
    authenticateToken,
    fileDistributionRouter
);

// ==================================================
// MESHCENTRAL INTEGRATION API
// JWT protected
// ==================================================

app.use(
    '/api/meshcentral',
    authenticateToken,
    meshCentralRouter
);

console.log('MeshCentral routes registered:');
console.log('GET    /api/meshcentral/status');
console.log('POST   /api/meshcentral/sync');

// ==================================================
// INVALID ROUTE HANDLER
// Must be AFTER all route registrations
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

    console.log('====================================');
    console.log('          CPCM BACKEND SERVER');
    console.log('====================================');

    console.log(`Backend URL: http://localhost:${PORT}`);

    console.log('MySQL database configuration loaded.');

    console.log('API routes registered successfully.');

    console.log('');
    console.log('JWT PROTECTED APIs:');

    console.log('- PC Management (router middleware)');
    console.log('- Settings');
    console.log('- Software Deployment');
    console.log('- Power Management');
    console.log('- Activity Logs');
    console.log('- File Distribution');
    console.log('- MeshCentral');

    console.log('');
    console.log('PUBLIC APIs:');

    console.log('- Authentication');
    console.log('- Backend Health Check');
    console.log('- Database Connection Test');

    console.log('');
    console.log('MESHCENTRAL ENDPOINTS:');

    console.log('GET  /api/meshcentral/status');
    console.log('POST /api/meshcentral/sync');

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
// EXPORT APP
// ==================================================

module.exports = app;
