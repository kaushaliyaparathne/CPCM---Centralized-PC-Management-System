'use strict';

const net = require('net');
const db = require('./db');

const {
    safeCreateNotification
} = require('../utils/notificationService');

const LOCK_NAME = 'cpcm_meshcentral_sync_lock';
const PC_ID_LOCK = 'cpcm_pcs_display_id_lock';

const COMMAND_TIMEOUT = 30000;
const SESSION_TIMEOUT = 15000;
const DEVICE_LIST_TIMEOUT = 15000;
const IP_COMMAND_CONCURRENCY = 5;

// Agent ping (used to detect online/offline because MeshCentral's device
// list in this setup contains no connection-status field).
const AGENT_PING_TIMEOUT = 6000;
const AGENT_PING_CONCURRENCY = 10;
const STATUS_LOOKUP_TIMEOUT = 20000;
const PING_MARKER = 'CPCM_PING_OK';

// Optional last-resort TCP check (0 = disabled), e.g. 445 or 3389.
const STATUS_PROBE_PORT =
    Number(process.env.MESHCENTRAL_STATUS_PROBE_PORT) || 0;

const VALID_STATUSES = ['online', 'offline'];

// ==================================================
// GENERIC HELPERS
// ==================================================

function withTimeout(promise, ms, label) {
    let timer;

    const timeout = new Promise((_, reject) => {
        timer = setTimeout(
            () => reject(new Error(`${label} timed out after ${ms} ms`)),
            ms
        );
    });

    return Promise.race([promise, timeout]).finally(() =>
        clearTimeout(timer)
    );
}

async function mapLimit(items, limit, fn) {
    const results = new Array(items.length);
    let next = 0;

    async function worker() {
        while (true) {
            const index = next++;

            if (index >= items.length) return;

            results[index] = await fn(items[index], index);
        }
    }

    const workers = Array.from(
        { length: Math.min(limit, items.length) },
        worker
    );

    await Promise.all(workers);

    return results;
}

function tcpProbe(host, port, timeoutMs = 1500) {
    return new Promise(resolve => {
        const socket = new net.Socket();
        let done = false;

        const finish = result => {
            if (done) return;
            done = true;
            socket.destroy();
            resolve(result);
        };

        socket.setTimeout(timeoutMs);
        socket.once('connect', () => finish(true));
        socket.once('timeout', () => finish(false));
        socket.once('error', () => finish(false));

        socket.connect(port, host);
    });
}

// ==================================================
// COLLECT COMMAND OUTPUT
// ==================================================

function collectOutputStrings(value, result = [], visited = new Set()) {
    if (typeof value === 'string') {
        result.push(value);
        return result;
    }

    if (value === null || value === undefined) return result;
    if (typeof value !== 'object') return result;
    if (visited.has(value)) return result;

    visited.add(value);

    if (Array.isArray(value)) {
        for (const item of value) {
            collectOutputStrings(item, result, visited);
        }

        return result;
    }

    for (const item of Object.values(value)) {
        collectOutputStrings(item, result, visited);
    }

    return result;
}

// ==================================================
// COMMON DEVICE HELPERS
// ==================================================

function isValidIPv4(ip) {
    if (typeof ip !== 'string') return false;

    const value = ip.trim();
    const parts = value.split('.');

    if (parts.length !== 4) return false;

    const valid = parts.every(part => {
        if (!/^\d+$/.test(part)) return false;

        const number = Number(part);

        return number >= 0 && number <= 255;
    });

    if (!valid) return false;

    if (
        value.startsWith('127.') ||
        value.startsWith('169.254.') ||
        value === '0.0.0.0'
    ) {
        return false;
    }

    return true;
}

function extractDevices(response) {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.devices)) return response.devices;
    if (Array.isArray(response?.result)) return response.result;
    if (Array.isArray(response?.nodes)) return response.nodes;

    return [];
}

function getNode(device) {
    return device?.node || device;
}

function getNodeId(device) {
    const node = getNode(device);

    const id =
        node?._id ||
        node?.nodeid ||
        node?.nodeId ||
        node?.node_id ||
        node?.id ||
        device?.nodeid ||
        device?.nodeId ||
        device?.node_id ||
        null;

    return id ? String(id) : null;
}

function getNodeName(device) {
    const node = getNode(device);

    return node?.name || device?.name || null;
}

function getNodeIPv4(device) {
    const node = getNode(device);

    const candidates = [
        node?.host,
        node?.ip,
        node?.address,
        node?.lastaddr,
        node?.defaultRouteIp,
        device?.host,
        device?.ip,
        device?.lastaddr
    ];

    return candidates.find(isValidIPv4) || null;
}

function getNodeOS(device) {
    const node = getNode(device);

    const value =
        node?.osdesc ||
        node?.osDescription ||
        node?.os_description ||
        device?.osdesc ||
        device?.osDescription ||
        null;

    return typeof value === 'string' && value.trim()
        ? value.trim()
        : null;
}

function nodeIdVariants(nodeId) {
    const clean = String(nodeId).trim();
    const bare = clean.replace(/^node\/\/+/i, '');
    const prefixed = `node//${bare}`;

    return Array.from(new Set([clean, bare, prefixed]));
}

// ==================================================
// LIVE CONNECTION STATUS
// ==================================================

function parseConnectionStatus(value) {
    if (value === true) return 'online';
    if (value === false) return 'offline';

    if (typeof value === 'number' && Number.isFinite(value)) {
        // MeshCentral "conn" is a bitmask: 1 = mesh agent connected.
        return (value & 1) === 1 ? 'online' : 'offline';
    }

    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();

        if (['true', 'online', 'connected', 'up'].includes(normalized)) {
            return 'online';
        }

        if (
            ['false', 'offline', 'disconnected', 'down'].includes(normalized)
        ) {
            return 'offline';
        }

        if (/^\d+$/.test(normalized)) {
            return (Number(normalized) & 1) === 1 ? 'online' : 'offline';
        }
    }

    return null;
}

const STATUS_KEYS = [
    'conn',
    'connected',
    'online',
    'isOnline',
    'isConnected',
    'is_connected',
    'agentConnected',
    'connectionState'
];

function readExplicitStatus(device) {
    if (!device || typeof device !== 'object') return null;

    const node = getNode(device);

    for (const source of [node, device]) {
        for (const key of STATUS_KEYS) {
            const value = source?.[key];

            if (value !== undefined && value !== null) {
                const status = parseConnectionStatus(value);

                if (status !== null) return status;
            }
        }
    }

    return null;
}

/**
 * Sends a tiny command to the MeshCentral agent.
 * The agent answers only when the PC is on and connected, so a reply means
 * ONLINE. The marker is built at run time so that an error message that
 * echoes the command text can never be mistaken for a reply.
 */
async function pingAgent(session, nodeId) {
    try {
        const response = await withTimeout(
            session.run_command(
                nodeId,
                "Write-Output ('CPCM_' + 'PING_' + 'OK')",
                { powershell: true },
                AGENT_PING_TIMEOUT
            ),
            AGENT_PING_TIMEOUT + 1500,
            'Agent ping'
        );

        return collectOutputStrings(response)
            .join('\n')
            .includes(PING_MARKER);
    } catch (error) {
        return false;
    }
}

/**
 * Builds a Map(nodeId -> 'online' | 'offline').
 *  1) status fields in the device list (if the server ever provides them)
 *  2) agent ping through MeshCentral (reply = online, no reply = offline)
 *  3) optional TCP probe (MESHCENTRAL_STATUS_PROBE_PORT)
 * A device whose status could not be determined is left out of the Map,
 * so its existing database status is NOT changed by mistake.
 */
async function resolveStatuses(session, devices) {
    const statuses = new Map();
    const missing = [];

    for (const device of devices) {
        const id = getNodeId(device);

        if (!id) continue;

        const status = readExplicitStatus(device);

        if (status) {
            statuses.set(id, status);
        } else {
            missing.push(device);
        }
    }

    if (missing.length === 0) return statuses;

    const lookup = async () => {
        // Round 1: ping every device whose status is unknown.
        await mapLimit(missing, AGENT_PING_CONCURRENCY, async device => {
            const id = getNodeId(device);

            if (await pingAgent(session, id)) {
                statuses.set(id, 'online');
            }
        });

        // Round 2: retry devices that did not answer, to avoid marking
        // a PC offline because of one slow or lost reply.
        const noReply = missing.filter(
            device => !statuses.has(getNodeId(device))
        );

        await mapLimit(noReply, AGENT_PING_CONCURRENCY, async device => {
            const id = getNodeId(device);

            statuses.set(
                id,
                (await pingAgent(session, id)) ? 'online' : 'offline'
            );
        });

        // Optional: TCP probe can only upgrade an "offline" result.
        if (STATUS_PROBE_PORT > 0) {
            const offline = missing.filter(
                device => statuses.get(getNodeId(device)) === 'offline'
            );

            await mapLimit(offline, 10, async device => {
                const ip = getNodeIPv4(device);

                if (ip && (await tcpProbe(ip, STATUS_PROBE_PORT))) {
                    statuses.set(getNodeId(device), 'online');
                }
            });
        }
    };

    try {
        await withTimeout(lookup(), STATUS_LOOKUP_TIMEOUT, 'Status lookup');
    } catch (error) {
        // Devices that finished before the timeout keep their result;
        // the rest stay "unknown" and are left unchanged in the database.
        console.warn('[MESHCENTRAL]', error.message);
    }

    return statuses;
}

function statusFor(statuses, device) {
    const id = getNodeId(device);

    return id ? statuses.get(id) || null : null;
}

// ==================================================
// PC STATUS UPDATE + NOTIFICATION
// ==================================================

async function updatePCStatusWithNotification(connection, pc, newStatus) {
    if (!VALID_STATUSES.includes(newStatus)) {
        return { changed: false, reason: 'invalid_or_unknown_status' };
    }

    const previousStatus = String(pc.status || '').trim().toLowerCase();

    if (previousStatus === newStatus) {
        return { changed: false, reason: 'status_unchanged' };
    }

    const [result] = await connection.query(
        `UPDATE pcs
         SET status = ?,
             last_seen = CASE
                 WHEN ? = 'online' THEN NOW()
                 ELSE last_seen
             END
         WHERE id = ?
           AND status <=> ?`,
        [newStatus, newStatus, pc.id, pc.status]
    );

    if (result.affectedRows === 0) {
        return { changed: false, reason: 'status_changed_by_another_process' };
    }

    if (!VALID_STATUSES.includes(previousStatus)) {
        console.log(
            `[PC STATUS] ${pc.pc_name}: Initial status set to ${newStatus}.`
        );

        return { changed: true, notified: false, previousStatus, newStatus };
    }

    const pcName = pc.pc_name || `PC ${pc.id}`;
    const isOnline = newStatus === 'online';

    const notification = await safeCreateNotification({
        title: isOnline ? 'PC Online' : 'PC Offline',
        message: isOnline
            ? `${pcName} is now online and available for remote management.`
            : `${pcName} is now offline and unavailable for remote management.`,
        type: isOnline ? 'success' : 'warning',
        category: 'PC Management',
        pc_id: pc.id,
        pc_name: pcName,
        ip_address: pc.ip_address || null,
        location: pc.location || null
    });

    if (notification?.success) {
        console.log(
            `[PC NOTIFICATION] ${pcName}: ` +
            `${previousStatus} -> ${newStatus}. ` +
            `Notification ID: ${notification.notificationId}`
        );
    } else {
        console.error(
            `[PC NOTIFICATION] Could not save notification for ${pcName}.`,
            notification?.error || ''
        );
    }

    return {
        changed: true,
        notified: Boolean(notification?.success),
        previousStatus,
        newStatus
    };
}

// ==================================================
// LAST SEEN
// ==================================================

function getLastSeen(device) {
    const node = getNode(device);

    const rawTime =
        device?.lastConnect?.time ??
        node?.lastConnect?.time ??
        device?.lastconnect?.time ??
        node?.lastconnect?.time ??
        device?.lastseen ??
        node?.lastseen ??
        null;

    if (rawTime === null || rawTime === undefined) return null;

    let timestamp = Number(rawTime);

    if (!Number.isFinite(timestamp) || timestamp <= 0) return null;

    if (timestamp > 100000000000) {
        timestamp = Math.floor(timestamp / 1000);
    }

    return timestamp;
}

// ==================================================
// MESHCENTRAL SESSION
// ==================================================

async function createMeshCentralSession() {
    const required = [
        'MESHCENTRAL_URL',
        'MESHCENTRAL_USER',
        'MESHCENTRAL_PASSWORD',
        'MESHCENTRAL_GROUP'
    ];

    const missing = required.filter(key => !process.env[key]);

    if (missing.length > 0) {
        throw new Error(`Missing MeshCentral settings: ${missing.join(', ')}`);
    }

    const { Session } = await import('libmeshctrl');

    return withTimeout(
        Session.create(process.env.MESHCENTRAL_URL, {
            user: process.env.MESHCENTRAL_USER,
            password: process.env.MESHCENTRAL_PASSWORD,
            ...(process.env.MESHCENTRAL_DOMAIN
                ? { domain: process.env.MESHCENTRAL_DOMAIN }
                : {})
        }),
        SESSION_TIMEOUT,
        'MeshCentral login'
    );
}

// ==================================================
// MYSQL SYNC LOCK
// ==================================================

async function acquireSyncLock(connection) {
    const [rows] = await connection.query(
        'SELECT GET_LOCK(?, 1) AS lock_status',
        [LOCK_NAME]
    );

    return Number(rows[0]?.lock_status) === 1;
}

async function releaseSyncLock(connection) {
    try {
        await connection.query('SELECT RELEASE_LOCK(?)', [LOCK_NAME]);
    } catch (error) {
        console.error('[MESHCENTRAL] Lock release failed:', error.message);
    }
}

// ==================================================
// GET DEVICES FROM CONFIGURED GROUP
// ==================================================

async function getMeshCentralDevices(session) {
    const group = String(process.env.MESHCENTRAL_GROUP || '').trim();

    if (!group) {
        throw new Error('MESHCENTRAL_GROUP is not configured.');
    }

    const response = await withTimeout(
        session.list_devices({ group }),
        DEVICE_LIST_TIMEOUT,
        'list_devices'
    );

    const devices = extractDevices(response);

    if (devices.length > 0) {
        console.log(
            `[MESHCENTRAL] ${devices.length} devices returned for group "${group}".`
        );

        return devices;
    }

    console.warn(
        `[MESHCENTRAL] No devices returned for "${group}". Trying verified fallback.`
    );

    const allResponse = await withTimeout(
        session.list_devices(),
        DEVICE_LIST_TIMEOUT,
        'list_devices (all)'
    );

    const allDevices = extractDevices(allResponse);

    console.log(
        `[MESHCENTRAL] Without group filter: ${allDevices.length} devices.`
    );

    const normalizedGroup = group.toLowerCase();

    const filtered = allDevices.filter(device => {
        const node = getNode(device);

        const candidates = [
            node?.groupname,
            device?.groupname,
            node?.groupName,
            device?.groupName,
            node?.meshname,
            device?.meshname,
            node?.meshName,
            device?.meshName
        ]
            .filter(Boolean)
            .map(value => String(value).trim().toLowerCase());

        return candidates.some(value => value === normalizedGroup);
    });

    if (filtered.length === 0) {
        throw new Error(
            `Could not verify MeshCentral group "${group}". Synchronization cancelled for safety.`
        );
    }

    console.log(
        `[MESHCENTRAL] ${filtered.length} devices matched group "${group}" using verified group names.`
    );

    return filtered;
}

// ==================================================
// FIND REGISTERED PC
// ==================================================

async function findRegisteredPC(connection, nodeId) {
    const variants = nodeIdVariants(nodeId);

    const [rows] = await connection.query(
        `SELECT
            id,
            display_id,
            pc_name,
            ip_address,
            assigned_table AS location,
            position_slot,
            os,
            status,
            meshcentral_node_id
         FROM pcs
         WHERE meshcentral_node_id IN (?)
         LIMIT 1`,
        [variants]
    );

    return rows[0] || null;
}

// ==================================================
// REGISTER NEW PC
// ==================================================

async function insertNewPC(connection, device, liveStatus) {
    const rawNodeId = getNodeId(device);
    const rawPCName = getNodeName(device);

    if (!rawNodeId || !rawPCName) {
        throw new Error(
            'Cannot register PC: missing MeshCentral Node ID or PC name.'
        );
    }

    const nodeId = String(rawNodeId).trim();
    const pcName = String(rawPCName).trim();
    const ipAddress = getNodeIPv4(device) || 'Unknown';
    const os = getNodeOS(device) || 'Unknown';
    const status = liveStatus || 'offline';

    const [lockRows] = await connection.query(
        'SELECT GET_LOCK(?, 15) AS acquired',
        [PC_ID_LOCK]
    );

    if (Number(lockRows[0]?.acquired) !== 1) {
        throw new Error('Could not acquire PC numbering lock.');
    }

    try {
        // Recheck after acquiring the numbering lock to avoid duplicates.
        const existing = await findRegisteredPC(connection, nodeId);

        if (existing) {
            console.log(`[MESHCENTRAL SYNC] ${pcName}: Already registered.`);

            return false;
        }

        const [numberRows] = await connection.query(
            `SELECT COALESCE(MAX(display_id), 0) + 1 AS next_id
             FROM pcs`
        );

        const nextDisplayId = Number(numberRows[0]?.next_id);

        if (!Number.isInteger(nextDisplayId) || nextDisplayId < 1) {
            throw new Error('Could not generate a valid PC display ID.');
        }

        await connection.query(
            `INSERT INTO pcs (
                display_id,
                pc_name,
                ip_address,
                assigned_table,
                position_slot,
                os,
                status,
                meshcentral_node_id
            )
            VALUES (?, ?, ?, ?, NULL, ?, ?, ?)`,
            [
                nextDisplayId,
                pcName,
                ipAddress,
                'Unassigned',
                os,
                status,
                nodeId
            ]
        );

        console.log(
            `[MESHCENTRAL SYNC] ${pcName}: Registered as new PC (Display ID ${nextDisplayId}).`
        );

        return true;
    } finally {
        try {
            await connection.query('SELECT RELEASE_LOCK(?)', [PC_ID_LOCK]);
        } catch (error) {
            console.error(
                '[MESHCENTRAL] PC numbering lock release failed:',
                error.message
            );
        }
    }
}

// ==================================================
// MANUAL / AUTOMATIC MESHCENTRAL SYNC
// ==================================================

async function syncMeshCentralDevices() {
    let session = null;
    let connection = null;
    let lockAcquired = false;

    const summary = {
        total: 0,
        online: 0,
        offline: 0,
        unknown: 0,
        updated: 0,
        added: 0,
        statusChanged: 0,
        notificationsCreated: 0,
        skipped: 0,
        failed: 0,
        busy: false
    };

    try {
        connection = await db.getConnection();

        lockAcquired = await acquireSyncLock(connection);

        if (!lockAcquired) {
            console.log(
                '[MESHCENTRAL SYNC] Another synchronization is running.'
            );

            return { ...summary, skipped: 1, busy: true };
        }

        session = await createMeshCentralSession();

        const devices = await getMeshCentralDevices(session);
        const statuses = await resolveStatuses(session, devices);

        summary.total = devices.length;

        console.log(
            `[MESHCENTRAL SYNC] ${devices.length} devices received. ` +
            `Status known for ${statuses.size}/${devices.length}.`
        );

        for (const device of devices) {
            try {
                const nodeId = getNodeId(device);
                const pcName = getNodeName(device);

                if (!nodeId || !pcName) {
                    summary.skipped++;

                    console.warn(
                        '[MESHCENTRAL SYNC] Device skipped: missing Node ID or PC name.'
                    );

                    continue;
                }

                const status = statusFor(statuses, device);

                const existing = await findRegisteredPC(connection, nodeId);

                if (!existing) {
                    const inserted = await insertNewPC(
                        connection,
                        device,
                        status
                    );

                    if (inserted) {
                        summary.added++;
                    } else {
                        summary.skipped++;
                    }

                    continue;
                }

                const ipAddress =
                    getNodeIPv4(device) || existing.ip_address;

                const os = getNodeOS(device) || existing.os || 'Unknown';

                const lastSeen = getLastSeen(device);

                if (status === 'online') {
                    summary.online++;
                } else if (status === 'offline') {
                    summary.offline++;
                } else {
                    summary.unknown++;
                }

                await connection.query(
                    `UPDATE pcs
                     SET pc_name = ?,
                         ip_address = ?,
                         os = ?,
                         last_seen = COALESCE(FROM_UNIXTIME(?), last_seen)
                     WHERE id = ?`,
                    [pcName, ipAddress, os, lastSeen, existing.id]
                );

                if (status !== null) {
                    const statusResult = await updatePCStatusWithNotification(
                        connection,
                        {
                            ...existing,
                            pc_name: pcName,
                            ip_address: ipAddress
                        },
                        status
                    );

                    if (statusResult.changed) summary.statusChanged++;
                    if (statusResult.notified) summary.notificationsCreated++;
                }

                summary.updated++;

                console.log(
                    `[MESHCENTRAL SYNC] Updated ${pcName}: ` +
                    `${status || 'unknown'}, ${ipAddress}`
                );
            } catch (pcError) {
                summary.failed++;

                console.error(
                    '[MESHCENTRAL SYNC] Device processing failed:',
                    pcError.message
                );
            }
        }

        console.log('[MESHCENTRAL SYNC] Completed:', summary);

        return summary;
    } catch (error) {
        console.error('[MESHCENTRAL SYNC] Failed:', error.message);

        throw error;
    } finally {
        if (connection && lockAcquired) {
            await releaseSyncLock(connection);
        }

        if (connection) {
            connection.release();
        }

        if (session) {
            try {
                await session.close();
            } catch (error) {
                console.error(
                    '[MESHCENTRAL SYNC] Session close failed:',
                    error.message
                );
            }
        }
    }
}

// ==================================================
// REMOTE IPV4 COMMAND
// ==================================================

async function getRemoteIPv4(session, nodeId, pcName) {
    const powershellScript = [
        "$ErrorActionPreference = 'Stop'",
        "$upAdapters = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' })",
        "$indexes = @($upAdapters | Select-Object -ExpandProperty ifIndex)",
        "$addresses = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -ne '127.0.0.1' -and $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -ne '0.0.0.0' })",
        "$selected = $null",
        "$routes = @(Get-NetRoute -AddressFamily IPv4 -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric)",
        "if ($routes.Count -gt 0) {",
        "    $routeIndex = $routes[0].InterfaceIndex",
        "    $selected = $addresses | Where-Object { $_.InterfaceIndex -eq $routeIndex } | Select-Object -First 1",
        "}",
        "if (-not $selected -and $indexes.Count -gt 0) {",
        "    $selected = $addresses | Where-Object { $indexes -contains $_.InterfaceIndex } | Select-Object -First 1",
        "}",
        "if (-not $selected) {",
        "    $selected = $addresses | Select-Object -First 1",
        "}",
        "if ($selected) {",
        "    Write-Output ('CPCM_IP=' + $selected.IPAddress)",
        "} else {",
        "    Write-Output 'CPCM_IP=NOT_FOUND'",
        "}"
    ].join('\r\n');

    const encodedCommand = Buffer
        .from(powershellScript, 'utf16le')
        .toString('base64');

    const command =
        'powershell.exe -NoProfile -NonInteractive ' +
        '-ExecutionPolicy Bypass -EncodedCommand ' +
        encodedCommand;

    const response = await session.run_command(
        nodeId,
        command,
        { powershell: true },
        COMMAND_TIMEOUT
    );

    const output = collectOutputStrings(response).join('\n');

    const match = output.match(
        /CPCM_IP\s*=\s*(\d{1,3}(?:\.\d{1,3}){3})/i
    );

    if (!match || !isValidIPv4(match[1])) {
        console.warn(`[AUTO IP] ${pcName}: No valid IPv4 returned.`);

        console.warn(
            `[AUTO IP DEBUG] ${pcName} response:`,
            output.slice(0, 2000) ||
            JSON.stringify(response).slice(0, 2000)
        );

        return null;
    }

    return match[1];
}

// ==================================================
// AUTOMATIC IPV4 REFRESH
// ==================================================

async function refreshAllDeviceIPs() {
    let session = null;
    let connection = null;
    let lockAcquired = false;

    const summary = {
        total: 0,
        checked: 0,
        updated: 0,
        unchanged: 0,
        statusChanged: 0,
        notificationsCreated: 0,
        skipped: 0,
        failed: 0,
        busy: false
    };

    try {
        connection = await db.getConnection();

        lockAcquired = await acquireSyncLock(connection);

        if (!lockAcquired) {
            console.log('[AUTO IP] Another PC synchronization is running.');

            return { ...summary, skipped: 1, busy: true };
        }

        const [pcRows] = await connection.query(
            `SELECT
                id,
                pc_name,
                ip_address,
                assigned_table AS location,
                status,
                meshcentral_node_id
             FROM pcs
             WHERE meshcentral_node_id IS NOT NULL
               AND meshcentral_node_id <> ''
             ORDER BY display_id ASC, id ASC`
        );

        summary.total = pcRows.length;

        if (pcRows.length === 0) {
            console.log('[AUTO IP] No registered PCs found.');

            return summary;
        }

        session = await createMeshCentralSession();

        const devices = await getMeshCentralDevices(session);
        const statuses = await resolveStatuses(session, devices);

        const devicesByNodeId = new Map();

        for (const device of devices) {
            const nodeId = getNodeId(device);

            if (nodeId) {
                for (const variant of nodeIdVariants(nodeId)) {
                    devicesByNodeId.set(variant, device);
                }
            }
        }

        // Step 1: update statuses (fast, sequential DB work).
        const onlinePCs = [];

        for (const pc of pcRows) {
            const nodeId = String(pc.meshcentral_node_id);
            const pcName = pc.pc_name || nodeId;

            const device = nodeIdVariants(nodeId)
                .map(variant => devicesByNodeId.get(variant))
                .find(Boolean);

            if (!device) {
                summary.skipped++;

                console.log(`[AUTO IP] ${pcName}: Not found in MeshCentral.`);

                continue;
            }

            try {
                summary.checked++;

                const liveStatus = statusFor(statuses, device);

                if (liveStatus !== null) {
                    const statusResult = await updatePCStatusWithNotification(
                        connection,
                        pc,
                        liveStatus
                    );

                    if (statusResult.changed) summary.statusChanged++;
                    if (statusResult.notified) summary.notificationsCreated++;
                }

                if (liveStatus !== 'online') {
                    summary.skipped++;

                    console.log(
                        `[AUTO IP] ${pcName}: ` +
                        `${liveStatus || 'Unknown status'}. Keeping existing IP.`
                    );

                    continue;
                }

                onlinePCs.push({ pc, nodeId, pcName });
            } catch (pcError) {
                summary.failed++;

                console.error(
                    `[AUTO IP] Failed for ${pcName}:`,
                    pcError.message
                );
            }
        }

        // Step 2: query IPs of online PCs a few at a time.
        await mapLimit(onlinePCs, IP_COMMAND_CONCURRENCY, async item => {
            const { pc, nodeId, pcName } = item;

            try {
                const currentIP = await getRemoteIPv4(session, nodeId, pcName);

                if (!currentIP) {
                    summary.failed++;
                    return;
                }

                if (currentIP === pc.ip_address) {
                    summary.unchanged++;

                    console.log(
                        `[AUTO IP] ${pcName}: IP unchanged (${currentIP}).`
                    );

                    return;
                }

                const [updateResult] = await connection.query(
                    `UPDATE pcs
                     SET ip_address = ?
                     WHERE id = ?`,
                    [currentIP, pc.id]
                );

                if (updateResult.affectedRows > 0) {
                    summary.updated++;

                    console.log(
                        `[AUTO IP] UPDATED ${pcName}: ` +
                        `${pc.ip_address || 'Unknown'} -> ${currentIP}`
                    );
                } else {
                    summary.unchanged++;
                }
            } catch (pcError) {
                summary.failed++;

                console.error(
                    `[AUTO IP] Failed for ${pcName}:`,
                    pcError.message
                );
            }
        });

        console.log('[AUTO IP] Refresh completed:', summary);

        return summary;
    } catch (error) {
        console.error('[AUTO IP] Refresh failed:', error.message);

        throw error;
    } finally {
        if (connection && lockAcquired) {
            await releaseSyncLock(connection);
        }

        if (connection) {
            connection.release();
        }

        if (session) {
            try {
                await session.close();
            } catch (error) {
                console.error(
                    '[AUTO IP] Session close failed:',
                    error.message
                );
            }
        }
    }
}

// ==================================================
// MODULE EXPORTS
// ==================================================

module.exports = {
    syncMeshCentralDevices,
    refreshAllDeviceIPs
};