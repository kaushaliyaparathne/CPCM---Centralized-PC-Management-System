
const db = require('./db');

const {
    createSession,
    syncMeshCentralDevices,
    refreshDeviceIP
} = require('./meshcentral');

// ==================================================
// STATE
// ==================================================

let session = null;
let starting = false;
let syncTimer = null;
let reconnectTimer = null;
let syncPromise = null;
let eventListenerStop = null;

const SYNC_INTERVAL =
    Number(process.env.MESHCENTRAL_SYNC_INTERVAL_MS) ||
    5 * 60 * 1000;

const IP_REFRESH_DELAY =
    Number(process.env.MESHCENTRAL_IP_REFRESH_DELAY_MS) ||
    20000;

const IP_REFRESH_MAX_ATTEMPTS = 3;
const RECONNECT_DELAY = 10000;

const pendingIpRefresh = new Map();

let ipQueue = Promise.resolve();

// ==================================================
// ERROR FORMATTER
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
            message: 'Unknown error (no error details returned)',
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
    console.error('Error message:', details.message);

    if (details.stack) {
        console.error('Error stack:', details.stack);
    }
}

// ==================================================
// DEVICE SYNCHRONIZATION
// ==================================================

function runDeviceSync() {
    if (syncPromise) {
        console.log(
            'MeshCentral synchronization already running.'
        );

        return syncPromise;
    }

    syncPromise = (async () => {
        try {
            console.log('\n====================================');
            console.log('Starting MeshCentral synchronization...');
            console.log('====================================');

            const result = await syncMeshCentralDevices();

            console.log(
                'Synchronization completed:',
                result
            );

            return {
                success: true,
                ...result
            };

        } catch (error) {
            logError(
                'Device synchronization failed:',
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
// PC STATUS UPDATE
// ==================================================

async function updatePCStatus(nodeId, status) {
    try {
        if (!nodeId) return false;

        if (!['online', 'offline'].includes(status)) {
            return false;
        }

        const query = status === 'online'
            ? `
                UPDATE pcs
                SET
                    status = 'online',
                    last_seen = NOW()
                WHERE meshcentral_node_id = ?
            `
            : `
                UPDATE pcs
                SET status = 'offline'
                WHERE meshcentral_node_id = ?
            `;

        const [result] = await db.query(
            query,
            [nodeId]
        );

        if (result.affectedRows > 0) {
            console.log(
                `PC STATUS UPDATED: ${nodeId} => ${status.toUpperCase()}`
            );

            return true;
        }

        console.log(
            `PC status unchanged or not registered: ${nodeId} => ${status}`
        );

        return false;

    } catch (error) {
        logError(
            'PC status database update failed:',
            error
        );

        return false;
    }
}

// ==================================================
// AUTOMATIC IP REFRESH
// ==================================================

async function refreshNodeIP(nodeId, attempt) {
    try {
        if (!session) {
            console.log(
                'IP refresh skipped: MeshCentral session unavailable.'
            );
            return;
        }

        console.log(
            `Refreshing IP for ${nodeId} (attempt ${attempt})...`
        );

        const result = await refreshDeviceIP(
            nodeId,
            session
        );

        console.log('IP refresh result:', result);

        if (result?.reason === 'not_registered') {
            console.log(
                `PC not registered. Running full sync: ${nodeId}`
            );

            runDeviceSync().catch((error) => {
                logError(
                    'Sync after new PC connection failed:',
                    error
                );
            });

            return;
        }

        if (result?.reason === 'agent_offline') {
            console.log(
                `IP refresh stopped. Agent is offline: ${nodeId}`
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
                    `IP detection failed after ${IP_REFRESH_MAX_ATTEMPTS} attempts: ${nodeId}`
                );
            }
        }

    } catch (error) {
        logError(
            `IP refresh failed for ${nodeId}:`,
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

    if (pendingIpRefresh.has(nodeId)) {
        clearTimeout(
            pendingIpRefresh.get(nodeId)
        );
    }

    const timer = setTimeout(() => {
        pendingIpRefresh.delete(nodeId);

        ipQueue = ipQueue
            .then(() => refreshNodeIP(nodeId, attempt))
            .catch((error) => {
                logError(
                    'IP refresh queue error:',
                    error
                );
            });

    }, delay);

    pendingIpRefresh.set(nodeId, timer);
}

// ==================================================
// NORMALIZE MESHCENTRAL EVENT
// ==================================================

function normalizeEvent(message) {
    let event = message;

    if (
        message?.event &&
        typeof message.event === 'object'
    ) {
        event = message.event;
    }

    const action = String(
        event?.action || ''
    ).toLowerCase();

    const nodeId =
        event?.nodeid ||
        event?.nodeId ||
        event?.node?._id ||
        event?.node?.nodeid ||
        event?.node?.id ||
        null;

    return {
        action,
        nodeId,
        event
    };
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

    if (!action) return;

    const ignoredActions = [
        'msg',
        'runcommands',
        'wssessioncount'
    ];

    if (ignoredActions.includes(action)) return;

    if (!nodeId) {
        console.log(
            'MeshCentral event received without node ID:',
            action
        );

        return;
    }

    console.log(
        `MeshCentral event received: ${action} | ${nodeId}`
    );

    let status = null;

    if (action === 'nodeconnect') {
        status = 'online';
    } else if (action === 'nodedisconnect') {
        status = 'offline';
    }

    if (!status) return;

    console.log(
        `Detected PC connection status: ${nodeId} => ${status}`
    );

    await updatePCStatus(nodeId, status);

    if (status === 'online') {
        scheduleIPRefresh(nodeId);
    } else {
        if (pendingIpRefresh.has(nodeId)) {
            clearTimeout(
                pendingIpRefresh.get(nodeId)
            );

            pendingIpRefresh.delete(nodeId);
        }

        console.log(
            `PC disconnected. Pending IP refresh cancelled: ${nodeId}`
        );
    }

    return event;
}

// ==================================================
// STOP TIMERS
// ==================================================

function stopSyncTimer() {
    if (syncTimer) {
        clearInterval(syncTimer);
        syncTimer = null;

        console.log(
            'MeshCentral automatic sync timer stopped.'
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
        } catch (error) {
            logError(
                'Stopping MeshCentral event listener failed:',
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
    if (reconnectTimer || starting) return;

    console.log(
        `Reconnecting to MeshCentral in ${RECONNECT_DELAY / 1000} seconds...`
    );

    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;

        startMeshCentralEvents().catch((error) => {
            logError(
                'MeshCentral reconnect failed:',
                error
            );
        });

    }, RECONNECT_DELAY);
}

// ==================================================
// START MESHCENTRAL EVENT LISTENER
// ==================================================

async function startMeshCentralEvents() {
    if (starting || session) {
        console.log(
            'MeshCentral event listener already started.'
        );

        return;
    }

    starting = true;

    let newSession = null;

    try {
        console.log('\n====================================');
        console.log('Connecting to MeshCentral...');
        console.log('====================================');

        // Validate required settings.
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

        // Use the SAME session creator as meshcentral.js.
        newSession = await createSession();

        if (!newSession) {
            throw new Error(
                'MeshCentral Session.create returned an empty session.'
            );
        }

        if (
            typeof newSession.listen_to_events !== 'function'
        ) {
            throw new Error(
                'MeshCentral session does not support listen_to_events().'
            );
        }

        if (
            typeof newSession.on_close !== 'function'
        ) {
            throw new Error(
                'MeshCentral session does not support on_close().'
            );
        }

        session = newSession;

        console.log(
            'MeshCentral event session connected successfully.'
        );

        // Register connection close handler.
        newSession.on_close((error) => {
            logError(
                'MeshCentral event connection closed:',
                error
            );

            if (session !== newSession) return;

            stopEventListener();

            session = null;

            stopSyncTimer();
            clearPendingIPRefreshes();

            scheduleReconnect();
        });

        // Register MeshCentral events.
        eventListenerStop = newSession.listen_to_events(
            (message) => {
                handleMeshCentralEvent(message).catch((error) => {
                    logError(
                        'MeshCentral event processing failed:',
                        error
                    );
                });
            }
        );

        console.log(
            'MeshCentral status event listener started successfully.'
        );

        // Initial synchronization.
        try {
            await runDeviceSync();

        } catch (error) {
            logError(
                'Initial MeshCentral sync failed:',
                error
            );
        }

        // Make sure session is still active.
        if (session !== newSession) {
            console.warn(
                'MeshCentral session closed during initialization.'
            );

            return;
        }

        // Automatic synchronization.
        if (!syncTimer) {
            syncTimer = setInterval(() => {
                if (!session) return;

                runDeviceSync().catch((error) => {
                    logError(
                        'Scheduled MeshCentral sync failed:',
                        error
                    );
                });

            }, SYNC_INTERVAL);
        }

        console.log(
            `Automatic synchronization enabled: Every ${SYNC_INTERVAL / 60000} minute(s).`
        );

        console.log(
            'MeshCentral event listener is READY.'
        );

    } catch (error) {
        logError(
            'MeshCentral event listener failed:',
            error
        );

        if (newSession) {
            try {
                if (newSession === session) {
                    stopEventListener();
                    session = null;
                }

                newSession.close();

            } catch (closeError) {
                logError(
                    'MeshCentral session close failed:',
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
// EXPORT
// ==================================================

module.exports = {
    startMeshCentralEvents,
    runDeviceSync,
    updatePCStatus,
    handleMeshCentralEvent
};
