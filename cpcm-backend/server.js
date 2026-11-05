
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
// ==================================================

app.get('/', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'CPCM Backend is running successfully!',
        port: PORT
    });
});

// ==================================================
// DATABASE CONNECTION TEST
// GET /api/db-test
// ==================================================

app.get('/api/db-test', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT DATABASE() AS database_name'
        );

        return res.status(200).json({
            success: true,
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
            message: 'Database connection failed.',
            error: error.message
        });
    }
});

// ==================================================
// AUTHENTICATION API
// ==================================================

app.use(
    '/api/auth',
    authRouter
);

// ==================================================
// PC MANAGEMENT API
// ==================================================

app.use(
    '/api/pcs',
    pcsRouter
);

// ==================================================
// SETTINGS API
// ==================================================

app.use(
    '/api/settings',
    authenticateToken,
    settingsRouter
);

// ==================================================
// SOFTWARE INSTALLATION API
// ==================================================

app.use(
    '/api/software',
    softwareRouter
);

// ==================================================
// POWER MANAGEMENT API
// ==================================================

app.use(
    '/api/power',
    authenticateToken,
    powerRouter
);

// ==================================================
// ACTIVITY LOGS API
// ==================================================

app.use(
    '/api/activity-logs',
    activityLogsRouter
);

// ==================================================
// FILE DISTRIBUTION API
// ==================================================

app.use(
    '/api/file-distribution',
    authenticateToken,
    fileDistributionRouter
);

// ==================================================
// MESHCENTRAL INTEGRATION API
// ==================================================

app.use(
    '/api/meshcentral',
    meshCentralRouter
);

// ==================================================
// INVALID ROUTE HANDLER
// ==================================================

app.use((req, res) => {
    return res.status(404).json({
        success: false,
        message: 'API route not found.',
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
    console.log('       CPCM BACKEND SERVER');
    console.log('====================================');

    console.log(
        `Backend URL: http://localhost:${PORT}`
    );

    console.log('MySQL database configuration loaded.');
    console.log('API routes registered successfully.');

    console.log('File Distribution API registered.');
    console.log('Received Files API registered.');

    console.log('====================================');

    // Start MeshCentral event listener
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

module.exports = app;
