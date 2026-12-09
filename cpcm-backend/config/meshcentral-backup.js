'use strict';

const db = require('./db');

const LOCK_NAME = 'cpcm_meshcentral_sync_lock';

// Same lock name as routes/pcs.js, so display_id numbers
// never clash between Add / Delete / Sync.
const PC_ID_LOCK = 'cpcm_pcs_display_id_lock';

const COMMAND_TIMEOUT = 30000;

// ==================================================
// COMMON HELPERS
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

    return (
        node?._id ||
        node?.nodeid ||
        node?.id ||
        device?.nodeid ||
        null
    );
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
        node?.os_description ||
        device?.osdesc ||
        null;

    return typeof value === 'string' && value.trim()
        ? value.trim()
        : null;
}

// MeshCentral IDs may appear as "node//abc" or just "abc".
// Return all forms so lookups never miss because of the prefix.
function nodeIdVariants(nodeId) {
    const clean = String(nodeId).trim();
    const bare = clean.replace(/^node\/\/+/i, '');
    const prefixed = `node//${bare}`;

    return Array.from(new Set([clean, bare, prefixed]));
}

// ==================================================
// LIVE CONNECTION STATUS
// ==================================================

function parseStatusValue(value, isBitmask) {
    if (value === true) return 'online';
    if (value === false) return 'offline';

    if (typeof value === 'number' && Number.isFinite(value)) {
        if (isBitmask) {
            return (value & 1) === 1 ? 'online' : 'offline';
        }

        return value === 1 ? 'online' : value === 0 ? 'offline' : null;
    }

    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();

        if (['true', 'online', 'connected'].includes(normalized)) {
            return 'online';
        }

        if (['false', 'offline', 'disconnected'].includes(normalized)) {
            return 'offline';
        }

        if (/^\d+$/.test(normalized)) {
            return parseStatusValue(Number(normalized), isBitmask);
        }
    }

    return null;
}

function readExplicitStatus(device) {
    const node = getNode(device);

    for (const value of [node?.conn, device?.conn]) {
        const status = parseStatusValue(value, true);

        if (status !== null) return status;
    }

    for (const value of [node?.connected, device?.connected]) {
        const status = parseStatusValue(value, false);

        if (status !== null) return status;
    }

    return null;
}

function isStatusFieldAvailable(devices) {
    return devices.some(
        device => readExplicitStatus(device) !== null
    );
}

function getLiveStatus(device) {
    const explicit = readExplicitStatus(device);

    // MeshCentral normally includes conn only for connected agents.
    return explicit !== null ? explicit : 'offline';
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

    if (rawTime === null || rawTime === undefined) {
        return null;
    }

    let timestamp = Number(rawTime);

    if (!Number.isFinite(timestamp) || timestamp <= 0) {
        return null;
    }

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

    const missing = required.filter(
        key => !process.env[key]
    );

    if (missing.length > 0) {
        throw new Error(
            `Missing MeshCentral settings: ${missing.join(', ')}`
        );
    }

    const { Session } = await import('libmeshctrl');

    return Session.create(
        process.env.MESHCENTRAL_URL,
        {
            user: process.env.MESHCENTRAL_USER,
            password: process.env.MESHCENTRAL_PASSWORD,
            ...(process.env.MESHCENTRAL_DOMAIN
                ? { domain: process.env.MESHCENTRAL_DOMAIN }
                : {})
        }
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
        await connection.query(
            'SELECT RELEASE_LOCK(?)',
            [LOCK_NAME]
        );
    } catch (error) {
        console.error(
            '[MESHCENTRAL] Lock release failed:',
            error.message
        );
    }
}

// ==================================================
// GET DEVICES FROM THE CONFIGURED MESHCENTRAL GROUP
// ==================================================

async function getMeshCentralDevices(session) {
    const group = String(
        process.env.MESHCENTRAL_GROUP || ''
    ).trim();

    if (!group) {
        throw new Error(
            'MESHCENTRAL_GROUP is not configured.'
        );
    }

    // First try MeshCentral's group filter.
    const response = await session.list_devices({ group });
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

    // Fallback: retrieve all devices, but never sync all of them.
    const allResponse = await session.list_devices();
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
            node?.meshname,
            device?.meshname
        ]
            .filter(Boolean)
            .map(value => String(value).trim().toLowerCase());

        return candidates.some(
            value => value === normalizedGroup
        );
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
// FIND AN EXISTING REGISTERED PC FOR THIS NODE
// ==================================================

async function findRegisteredPC(connection, nodeId) {
    const variants = nodeIdVariants(nodeId);

    const [rows] = await connection.query(
        `SELECT
            id,
            ip_address,
            os,
            meshcentral_node_id
         FROM pcs
         WHERE meshcentral_node_id IN (?)
         LIMIT 1`,
        [variants]
    );

    return rows[0] || null;
}

// ==================================================
// REGISTER A NEW DEVICE DIRECTLY IN pcs
//
// Uses the same numbering lock as routes/pcs.js.
// location = 'Unassigned', position_slot = NULL.
// Assign it to a table later in Table Management.
// ==================================================

async function insertNewPC(connection, device) {
    const nodeId = String(getNodeId(device));
    const pcName = String(getNodeName(device)).trim();
    const ipAddress = getNodeIPv4(device) || 'Unknown';
    const os = getNodeOS(device) || 'Unknown';
    const status = getLiveStatus(device);

    const [lockRows] = await connection.query(
        'SELECT GET_LOCK(?, 15) AS acquired',
        [PC_ID_LOCK]
    );

    if (Number(lockRows[0]?.acquired) !== 1) {
        throw new Error('Could not acquire PC numbering lock.');
    }

    try {
        const [numberRows] = await connection.query(
            `SELECT COALESCE(MAX(display_id), 0) + 1 AS next_id
             FROM pcs`
        );

        const nextDisplayId = Number(numberRows[0].next_id);

        await connection.query(
            `INSERT INTO pcs (
                display_id,
                pc_name,
                ip_address,
                location,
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
    } finally {
        try {
            await connection.query(
                'SELECT RELEASE_LOCK(?)',
                [PC_ID_LOCK]
            );
        } catch (error) {
            console.error(
                'PC numbering lock release failed:',
                error.message
            );
        }
    }
}

// ==================================================
// MANUAL / AUTOMATIC MESHCENTRAL SYNC
//
// Existing PCs: update pcs.
// New PCs: added to pcs directly.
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
        skipped: 0,
        failed: 0,
        busy: false
    };

    try {
        session = await createMeshCentralSession();
        connection = await db.getConnection();

        lockAcquired = await acquireSyncLock(connection);

        if (!lockAcquired) {
            console.log(
                '[MESHCENTRAL SYNC] Another synchronization is running.'
            );

            return {
                ...summary,
                skipped: 1,
                busy: true
            };
        }

        const devices = await getMeshCentralDevices(session);

        summary.total = devices.length;

        console.log(
            `[MESHCENTRAL SYNC] ${devices.length} devices received. ` +
            `Status field available: ${isStatusFieldAvailable(devices)}`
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

                const cleanNodeId = String(nodeId);

                const existing = await findRegisteredPC(
                    connection,
                    cleanNodeId
                );

                // New device: register it.
                if (!existing) {
                    await insertNewPC(connection, device);
                    summary.added++;
                    continue;
                }

                // Registered device: update live details.
                const ipAddress =
                    getNodeIPv4(device) ||
                    existing.ip_address;

                const os =
                    getNodeOS(device) ||
                    existing.os ||
                    'Unknown';

                const status = getLiveStatus(device);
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
                         status = COALESCE(?, status),
                         last_seen = COALESCE(
                             FROM_UNIXTIME(?),
                             last_seen
                         )
                     WHERE id = ?`,
                    [
                        pcName,
                        ipAddress,
                        os,
                        status,
                        lastSeen,
                        existing.id
                    ]
                );

                summary.updated++;

                console.log(
                    `[MESHCENTRAL SYNC] Updated ${pcName}: ${status}, ${ipAddress}`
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
        console.error(
            '[MESHCENTRAL SYNC] Failed:',
            error.message
        );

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
// COLLECT COMMAND OUTPUT
// ==================================================

function collectOutputStrings(
    value,
    result = [],
    visited = new Set()
) {
    if (typeof value === 'string') {
        result.push(value);
        return result;
    }

    if (value === null || value === undefined) {
        return result;
    }

    if (typeof value !== 'object') {
        return result;
    }

    if (visited.has(value)) {
        return result;
    }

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
        console.warn(
            `[AUTO IP] ${pcName}: No valid IPv4 returned.`
        );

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
//
// Updates existing registered PCs only.
// Never inserts or renumbers PCs.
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
        skipped: 0,
        failed: 0,
        busy: false
    };

    try {
        session = await createMeshCentralSession();
        connection = await db.getConnection();

        lockAcquired = await acquireSyncLock(connection);

        if (!lockAcquired) {
            console.log(
                '[AUTO IP] Another PC synchronization is running.'
            );

            return {
                ...summary,
                skipped: 1,
                busy: true
            };
        }

        const [pcRows] = await connection.query(
            `SELECT
                id,
                pc_name,
                ip_address,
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

        const devices = await getMeshCentralDevices(session);

        // Index devices by every Node ID format.
        const devicesByNodeId = new Map();

        for (const device of devices) {
            const nodeId = getNodeId(device);

            if (nodeId) {
                for (const variant of nodeIdVariants(nodeId)) {
                    devicesByNodeId.set(variant, device);
                }
            }
        }

        for (const pc of pcRows) {
            const nodeId = String(pc.meshcentral_node_id);
            const pcName = pc.pc_name || nodeId;

            const device = devicesByNodeId.get(nodeId);

            if (!device) {
                summary.skipped++;

                console.log(
                    `[AUTO IP] ${pcName}: Not found in MeshCentral.`
                );

                continue;
            }

            try {
                summary.checked++;

                const liveStatus = getLiveStatus(device);

                await connection.query(
                    `UPDATE pcs
                     SET status = ?
                     WHERE id = ?`,
                    [liveStatus, pc.id]
                );

                if (liveStatus === 'offline') {
                    summary.skipped++;

                    console.log(
                        `[AUTO IP] ${pcName}: Offline. Keeping existing IP.`
                    );

                    continue;
                }

                const currentIP = await getRemoteIPv4(
                    session,
                    nodeId,
                    pcName
                );

                if (!currentIP) {
                    summary.failed++;
                    continue;
                }

                if (currentIP === pc.ip_address) {
                    summary.unchanged++;

                    console.log(
                        `[AUTO IP] ${pcName}: IP unchanged (${currentIP}).`
                    );

                    continue;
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
        }

        console.log('[AUTO IP] Refresh completed:', summary);

        return summary;

    } catch (error) {
        console.error(
            '[AUTO IP] Refresh failed:',
            error.message
        );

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