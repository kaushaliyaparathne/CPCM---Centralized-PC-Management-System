'use strict';

const db = require('./db');

const {
    createSession,
    syncMeshCentralDevices,
    refreshDeviceIP
} = require('./meshcentral');

const {
    createNotification
} = require('../utils/notificationService');

// ==================================================
// CONFIGURATION
// ==================================================

const SYNC_INTERVAL =
    Number(process.env.MESHCENTRAL_SYNC_INTERVAL_MS) ||
    5 * 60 * 1000;

// Maximum time one synchronization may run.
// If MeshCentral stops answering, the sync is abandoned after this
// time so the "already running" state is always released.
// Keep this lower than the timeout used in routes/pcs.js (45 s).
const SYNC_TIMEOUT_MS =
    Number(process.env.MESHCENTRAL_SYNC_TIMEOUT_MS) ||
    40 * 1000;

const IP_REFRESH_DELAY =
    Number(process.env.MESHCENTRAL_IP_REFRESH_DELAY_MS) ||
    20000;

const IP_REFRESH_MAX_ATTEMPTS = 3;
const RECONNECT_DELAY = 10000;

const DEBUG_EVENTS =
    String(process.env.MESHCENTRAL_DEBUG_EVENTS || 'false')
        .toLowerCase() === 'true';

// ==================================================
// STATE
// ==================================================

let session = null;
let starting = false;
let syncTimer = null;
let reconnectTimer = null;
let syncPromise = null;
let eventListenerStop = null;

const pendingIpRefresh = new Map();

let ipQueue = Promise.resolve();

// ==================================================
// ERROR HANDLING
// ==================================================

function getErrorDetails(error) {
    if (error instanceof Error) {
        return {
            message: error.message,
            stack: error.stack
        };
    }

    if (typeof error === 'string') {
        return {
            message: error,
            stack: null
        };
    }

    if (error === undefined || error === null) {
        return {
            message: 'Unknown error',
            stack: null
        };
    }

    try {
        return {
            message: JSON.stringify(error),
            stack: null
        };
    } catch {
        return {
            message: String(error),
            stack: null
        };
    }
}

function logError(title, error) {
    const details = getErrorDetails(error);

    console.error(`\n${title}`);
    console.error('Error:', details.message);

    if (details.stack) {
        console.error(details.stack);
    }
}

// ==================================================
// TIMEOUT HELPER
// Rejects with code 'SYNC_TIMEOUT' when the promise
// takes longer than the given time.
// ==================================================

function withTimeout(promise, ms) {
    let timer;

    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
            const err = new Error(
                `MeshCentral sync timed out after ${Math.round(ms / 1000)} seconds.`
            );
            err.code = 'SYNC_TIMEOUT';
            reject(err);
        }, ms);
    });

    return Promise.race([promise, timeout]).finally(() =>
        clearTimeout(timer)
    );
}

// ==================================================
// DEVICE SYNCHRONIZATION
//
// Only one sync runs at a time. Callers that arrive while a
// sync is running receive the same promise.
//
// The sync is limited by SYNC_TIMEOUT_MS, so syncPromise is
// always cleared (in finally) even when MeshCentral hangs.
// ==================================================

function runDeviceSync() {
    if (syncPromise) {
        console.log(
            '[PC SYNC] Synchronization already running.'
        );

        return syncPromise;
    }

    syncPromise = (async () => {
        try {
            console.log('\n====================================');
            console.log('[PC SYNC] Starting synchronization...');
            console.log('====================================');

            const result = await withTimeout(
                syncMeshCentralDevices(),
                SYNC_TIMEOUT_MS
            );

            if (result?.busy === true) {
                console.warn(
                    '[PC SYNC] syncMeshCentralDevices() reported busy. ' +
                    'Its own lock in config/meshcentral.js may be stuck.'
                );
            }

            console.log(
                '[PC SYNC] Synchronization completed:',
                result
            );

            return {
                success: true,
                ...result
            };

        } catch (error) {
            logError(
                '[PC SYNC] Synchronization failed:',
                error
            );

            throw error;

        } finally {
            syncPromise = null;
        }
    })();

    return syncPromise;
}

// ==================================================
// UPDATE PC STATUS + CREATE NOTIFICATION
// ==================================================

async function updatePCStatus(nodeId, status) {
    try {
        if (!nodeId) return false;

        if (!['online', 'offline'].includes(status)) {
            return false;
        }

        // --------------------------------------------------
        // GET CURRENT PC INFORMATION
        // --------------------------------------------------

        const [pcs] = await db.query(
            `SELECT
                id,
                pc_name,
                ip_address,
                location,
                status
             FROM pcs
             WHERE meshcentral_node_id = ?
             LIMIT 1`,
            [nodeId]
        );

        if (!pcs.length) {
            console.warn(
                `[PC STATUS] No matching PC found: ${nodeId}`
            );

            return false;
        }

        const pc = pcs[0];

        const previousStatus = String(
            pc.status || 'unknown'
        ).toLowerCase();

        const statusChanged = previousStatus !== status;

        // --------------------------------------------------
        // UPDATE DATABASE ONLY IF STATUS CHANGED
        // --------------------------------------------------

        let updated = false;

        if (statusChanged) {
            const [result] = await db.query(
                `UPDATE pcs
                 SET
                    status = ?,
                    last_seen = CASE
                        WHEN ? = 'online' THEN NOW()
                        ELSE last_seen
                    END
                 WHERE meshcentral_node_id = ?
                   AND NOT (status <=> ?)`,
                [
                    status,
                    status,
                    nodeId,
                    status
                ]
            );

            updated = result.affectedRows > 0;

        } else if (status === 'online') {

            // Update last_seen even when already online.
            await db.query(
                `UPDATE pcs
                 SET last_seen = NOW()
                 WHERE meshcentral_node_id = ?`,
                [nodeId]
            );

        }

        if (updated) {
            console.log(
                `[PC STATUS] ${nodeId}: ` +
                `${previousStatus.toUpperCase()} => ${status.toUpperCase()}`
            );
        } else if (statusChanged) {
            // Another event may have updated the status
            // while this event was being processed.
            console.log(
                `[PC STATUS] Status already updated by another event: ${nodeId}`
            );
        } else {
            console.log(
                `[PC STATUS] ${nodeId} already ${status.toUpperCase()}`
            );
        }

        // --------------------------------------------------
        // CREATE NOTIFICATION ONLY WHEN STATUS CHANGES
        // --------------------------------------------------

        if (updated) {
            const pcName =
                pc.pc_name || `PC (${nodeId})`;

            const pcIP =
                pc.ip_address || 'IP address unavailable';

            const pcLocation =
                pc.location || 'Location not assigned';

            try {
                await createNotification({
                    title:
                        status === 'online'
                            ? 'PC Online'
                            : 'PC Offline',

                    message:
                        status === 'online'
                            ? `${pcName} is now online and available for remote management.`
                            : `${pcName} is now offline and unavailable for remote management.`,

                    type:
                        status === 'online'
                            ? 'success'
                            : 'warning',

                    category: 'PC Management',

                    pc_id: pc.id,
                    pc_name: pcName,
                    ip_address: pc.ip_address || null,
                    location: pcLocation
                });

                console.log(
                    `[NOTIFICATION] ${pcName} => ${status.toUpperCase()}`
                );

            } catch (notificationError) {
                // Notification failure must not affect
                // MeshCentral PC status synchronization.

                logError(
                    '[NOTIFICATION] Failed to create PC status notification:',
                    notificationError
                );
            }
        }

        return true;

    } catch (error) {
        logError(
            '[PC STATUS] Database update failed:',
            error
        );

        return false;
    }
}

// ==================================================
// CANCEL PENDING IP REFRESH
// ==================================================

function cancelIPRefresh(nodeId) {
    if (!nodeId) return;

    const timer = pendingIpRefresh.get(nodeId);

    if (timer) {
        clearTimeout(timer);
        pendingIpRefresh.delete(nodeId);

        console.log(
            `[IP REFRESH] Cancelled pending refresh: ${nodeId}`
        );
    }
}

// ==================================================
// IP REFRESH
// ==================================================

async function refreshNodeIP(nodeId, attempt) {
    try {
        if (!session) {
            console.log(
                '[IP REFRESH] Skipped: MeshCentral session unavailable.'
            );

            return;
        }

        console.log(
            `[IP REFRESH] ${nodeId} | Attempt ${attempt}`
        );

        const result = await refreshDeviceIP(
            nodeId,
            session
        );

        console.log(
            '[IP REFRESH] Result:',
            result
        );

        if (result?.reason === 'not_registered') {
            console.log(
                `[IP REFRESH] PC not registered. Running sync: ${nodeId}`
            );

            runDeviceSync().catch((error) => {
                logError(
                    '[IP REFRESH] Sync failed:',
                    error
                );
            });

            return;
        }

        if (result?.reason === 'agent_offline') {
            console.log(
                `[IP REFRESH] Agent is offline: ${nodeId}`
            );

            return;
        }

        if (
            result?.reason === 'no_ip' ||
            result?.success === false
        ) {
            if (attempt < IP_REFRESH_MAX_ATTEMPTS) {
                scheduleIPRefresh(
                    nodeId,
                    attempt + 1,
                    30000
                );
            } else {
                console.warn(
                    `[IP REFRESH] Maximum attempts reached: ${nodeId}`
                );
            }
        }

    } catch (error) {
        logError(
            `[IP REFRESH] Failed for ${nodeId}:`,
            error
        );

        if (attempt < IP_REFRESH_MAX_ATTEMPTS) {
            scheduleIPRefresh(
                nodeId,
                attempt + 1,
                30000
            );
        }
    }
}

function scheduleIPRefresh(
    nodeId,
    attempt = 1,
    delay = IP_REFRESH_DELAY
) {
    if (!nodeId) return;

    cancelIPRefresh(nodeId);

    const timer = setTimeout(() => {
        pendingIpRefresh.delete(nodeId);

        ipQueue = ipQueue
            .then(() => refreshNodeIP(nodeId, attempt))
            .catch((error) => {
                logError(
                    '[IP REFRESH] Queue failed:',
                    error
                );
            });

    }, delay);

    pendingIpRefresh.set(nodeId, timer);
}

// ==================================================
// EVENT NORMALIZATION
// ==================================================

function parseEventMessage(message) {
    let parsed = message;

    if (typeof parsed === 'string') {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            return null;
        }
    }

    if (!parsed || typeof parsed !== 'object') {
        return null;
    }

    if (
        parsed.event &&
        typeof parsed.event === 'object'
    ) {
        return parsed.event;
    }

    if (
        parsed.data &&
        typeof parsed.data === 'object' &&
        (
            parsed.data.action ||
            parsed.data.nodeid ||
            parsed.data.nodeId
        )
    ) {
        return parsed.data;
    }

    return parsed;
}

function normalizeEvent(message) {
    const event = parseEventMessage(message);

    if (!event) {
        return {
            action: '',
            nodeId: null,
            event: null
        };
    }

    const rawAction =
        event.action ||
        event.eventType ||
        event.eventtype ||
        '';

    const action = String(rawAction)
        .trim()
        .toLowerCase()
        .replace(/[\s_-]/g, '');

    const node =
        event.node ||
        event.device ||
        event.deviceInfo ||
        {};

    const rawNodeId =
        event.nodeid ||
        event.nodeId ||
        event.node_id ||
        event.meshNodeId ||
        node._id ||
        node.nodeid ||
        node.nodeId ||
        node.id ||
        null;

    const nodeId =
        rawNodeId !== null && rawNodeId !== undefined
            ? String(rawNodeId).trim()
            : null;

    return {
        action,
        nodeId: nodeId || null,
        event
    };
}

// ==================================================
// DETERMINE PC STATUS
// ==================================================

function getStatusFromEvent(action, event) {

    // MeshCentral sends nodeconnect with a connection count.
    // conn: 1 or greater = Online
    // conn: 0 = Offline

    if (action === 'nodeconnect') {
        if (
            event.conn !== undefined &&
            event.conn !== null
        ) {
            const connectionCount = Number(event.conn);

            if (
                Number.isFinite(connectionCount) &&
                connectionCount >= 0
            ) {
                return connectionCount > 0
                    ? 'online'
                    : 'offline';
            }
        }

        // Fallback if conn is not included.
        return 'online';
    }

    // Explicit disconnect event.
    if (action === 'nodedisconnect') {
        return 'offline';
    }

    // Other events must not change PC status.
    return null;
}

// ==================================================
// HANDLE MESHCENTRAL EVENTS
// ==================================================

async function handleMeshCentralEvent(message) {
    const {
        action,
        nodeId,
        event
    } = normalizeEvent(message);

    if (!event) {
        console.warn(
            '[MESHCENTRAL EVENT] Invalid event received.'
        );

        return false;
    }

    if (!action) {
        console.log(
            '[MESHCENTRAL EVENT] Event without action:',
            Object.keys(event)
        );

        if (DEBUG_EVENTS) {
            console.log(
                JSON.stringify(event, null, 2)
            );
        }

        return false;
    }

    const ignoredActions = [
        'msg',
        'runcommands',
        'wssessioncount'
    ];

    if (ignoredActions.includes(action)) {
        return false;
    }

    console.log(
        `[MESHCENTRAL EVENT] Action: ${action} | Node: ${nodeId || 'Not available'}`
    );

    if (DEBUG_EVENTS) {
        console.log(
            '[MESHCENTRAL EVENT] Full event:',
            JSON.stringify(event, null, 2)
        );
    }

    if (!nodeId) {
        console.warn(
            `[MESHCENTRAL EVENT] Node ID not found for action: ${action}`
        );

        return false;
    }

    // Determine status using actual MeshCentral conn value.
    const status = getStatusFromEvent(action, event);

    if (!status) {
        console.log(
            `[MESHCENTRAL EVENT] No status change for action: ${action}`
        );

        return false;
    }

    console.log(
        `[PC STATUS] Detected: ${nodeId} => ${status.toUpperCase()}`,
        action === 'nodeconnect'
            ? `| Connection count: ${event.conn}`
            : ''
    );

    const updated = await updatePCStatus(
        nodeId,
        status
    );

    // Refresh IP only when the PC is online.
    if (status === 'online') {
        scheduleIPRefresh(nodeId);
    } else {
        cancelIPRefresh(nodeId);
    }

    return updated;
}

// ==================================================
// STOP TIMERS
// ==================================================

function stopSyncTimer() {
    if (syncTimer) {
        clearInterval(syncTimer);
        syncTimer = null;

        console.log(
            '[MESHCENTRAL] Automatic sync timer stopped.'
        );
    }
}

function clearPendingIPRefreshes() {
    for (const timer of pendingIpRefresh.values()) {
        clearTimeout(timer);
    }

    pendingIpRefresh.clear();
}

function stopEventListener() {
    if (
        session &&
        typeof session.stop_listening_to_events === 'function' &&
        eventListenerStop
    ) {
        try {
            session.stop_listening_to_events(
                eventListenerStop
            );

            console.log(
                '[MESHCENTRAL] Event listener stopped.'
            );

        } catch (error) {
            logError(
                '[MESHCENTRAL] Failed to stop event listener:',
                error
            );
        }
    }

    eventListenerStop = null;
}

// ==================================================
// RECONNECT
// ==================================================

function scheduleReconnect() {
    if (reconnectTimer || starting) {
        return;
    }

    console.log(
        `[MESHCENTRAL] Reconnecting in ${RECONNECT_DELAY / 1000} seconds...`
    );

    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;

        startMeshCentralEvents().catch((error) => {
            logError(
                '[MESHCENTRAL] Reconnection failed:',
                error
            );
        });

    }, RECONNECT_DELAY);
}

// ==================================================
// START EVENT LISTENER
// ==================================================

async function startMeshCentralEvents() {
    if (starting || session) {
        console.log(
            '[MESHCENTRAL] Event listener already started.'
        );

        return;
    }

    starting = true;

    let newSession = null;

    try {
        console.log('\n====================================');
        console.log('[MESHCENTRAL] Connecting...');
        console.log('====================================');

        const required = [
            'MESHCENTRAL_URL',
            'MESHCENTRAL_USER',
            'MESHCENTRAL_PASSWORD',
            'MESHCENTRAL_GROUP'
        ];

        const missing = required.filter(
            (key) => !process.env[key]
        );

        if (missing.length > 0) {
            throw new Error(
                `Missing MeshCentral settings: ${missing.join(', ')}`
            );
        }

        newSession = await createSession();

        if (!newSession) {
            throw new Error(
                'MeshCentral session was not created.'
            );
        }

        if (
            typeof newSession.listen_to_events !== 'function'
        ) {
            throw new Error(
                'listen_to_events() is not available.'
            );
        }

        if (
            typeof newSession.on_close !== 'function'
        ) {
            throw new Error(
                'on_close() is not available.'
            );
        }

        session = newSession;

        console.log(
            '[MESHCENTRAL] Event session connected.'
        );

        // Handle session close.
        newSession.on_close((error) => {
            if (error) {
                logError(
                    '[MESHCENTRAL] Connection closed:',
                    error
                );
            } else {
                console.warn(
                    '[MESHCENTRAL] Connection closed.'
                );
            }

            if (session !== newSession) {
                return;
            }

            stopEventListener();

            session = null;

            stopSyncTimer();
            clearPendingIPRefreshes();

            scheduleReconnect();
        });

        // Register event listener.
        eventListenerStop = newSession.listen_to_events(
            (message) => {
                handleMeshCentralEvent(message).catch((error) => {
                    logError(
                        '[MESHCENTRAL] Event processing failed:',
                        error
                    );
                });
            }
        );

        console.log(
            '[MESHCENTRAL] Status event listener registered.'
        );

        // Initial PC synchronization.
        try {
            await runDeviceSync();
        } catch (error) {
            logError(
                '[MESHCENTRAL] Initial synchronization failed:',
                error
            );
        }

        if (session !== newSession) {
            console.warn(
                '[MESHCENTRAL] Session closed during initialization.'
            );

            return;
        }

        // Automatic synchronization.
        if (!syncTimer) {
            syncTimer = setInterval(() => {
                if (!session) return;

                runDeviceSync().catch((error) => {
                    logError(
                        '[MESHCENTRAL] Scheduled sync failed:',
                        error
                    );
                });

            }, SYNC_INTERVAL);
        }

        console.log(
            `[MESHCENTRAL] Automatic sync: Every ${SYNC_INTERVAL / 60000} minute(s).`
        );

        console.log(
            '[MESHCENTRAL] Event listener is READY.'
        );

    } catch (error) {
        logError(
            '[MESHCENTRAL] Event listener startup failed:',
            error
        );

        if (newSession) {
            try {
                if (session === newSession) {
                    stopEventListener();
                    session = null;
                }

                newSession.close();

            } catch (closeError) {
                logError(
                    '[MESHCENTRAL] Session close failed:',
                    closeError
                );
            }
        }

        stopSyncTimer();
        clearPendingIPRefreshes();

        scheduleReconnect();

    } finally {
        starting = false;
    }
}

// ==================================================
// EXPORTS
// ==================================================

module.exports = {
    startMeshCentralEvents,
    runDeviceSync,
    updatePCStatus,
    handleMeshCentralEvent
};