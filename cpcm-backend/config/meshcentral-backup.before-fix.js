
'use strict';

const db = require('./db');

const LOCK_NAME = 'cpcm_meshcentral_sync_lock';
const COMMAND_TIMEOUT = 30000;

// ==================================================
// COMMON HELPERS
// ==================================================

function isValidIPv4(ip) {
    if (typeof ip !== 'string') return false;

    const value = ip.trim();
    const parts = value.split('.');

    if (parts.length !== 4) return false;

    return parts.every(part => {
        if (!/^\d+$/.test(part)) return false;

        const number = Number(part);

        return number >= 0 && number <= 255;
    });
}

function extractDevices(response) {
    if (Array.isArray(response)) return response;

    if (Array.isArray(response?.devices)) {
        return response.devices;
    }

    if (Array.isArray(response?.result)) {
        return response.result;
    }

    if (Array.isArray(response?.nodes)) {
        return response.nodes;
    }

    return [];
}

function getNode(device) {
    return device?.node || device;
}

function getNodeId(device) {
    const node = getNode(device);

    return node?._id || node?.nodeid || node?.id || null;
}

function getNodeIPv4(device) {
    const node = getNode(device);

    const candidates = [
        node?.host,
        node?.ip,
        node?.address,
        node?.lastaddr,
        node?.defaultRouteIp
    ];

    return candidates.find(isValidIPv4) || null;
}

function getLiveStatus(device) {
    const node = getNode(device);

    if (Number(node?.conn) === 1) return 'online';
    if (Number(node?.conn) === 0) return 'offline';

    return 'unknown';
}

function getLastSeen(device) {
    const timestamp = Number(device?.lastConnect?.time);

    if (Number.isFinite(timestamp) && timestamp > 0) {
        return timestamp;
    }

    return null;
}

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

async function getMeshCentralDevices(session) {
    const response = await session.list_devices({
        details: true,
        group: process.env.MESHCENTRAL_GROUP
    });

    return extractDevices(response);
}

// ==================================================
// MANUAL MESHCENTRAL SYNC
// Updates existing CPCM PCs only.
// Does not insert or delete PCs.
// ==================================================

async function syncMeshCentralDevices() {
    let session = null;
    let connection = null;
    let lockAcquired = false;

    const summary = {
        total: 0,
        updated: 0,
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

        for (const device of devices) {
            try {
                const node = getNode(device);
                const nodeId = getNodeId(device);

                if (!nodeId || !node?.name) {
                    summary.skipped++;
                    continue;
                }

                // Only update PCs already registered in CPCM.
                const [existingRows] = await connection.query(
                    `SELECT id, ip_address
                     FROM pcs
                     WHERE meshcentral_node_id = ?
                     LIMIT 1`,
                    [String(nodeId)]
                );

                if (existingRows.length === 0) {
                    summary.skipped++;

                    console.log(
                        `[MESHCENTRAL SYNC] ${node.name}: not registered in CPCM. Skipped.`
                    );

                    continue;
                }

                const existing = existingRows[0];
                const ipAddress =
                    getNodeIPv4(device) || existing.ip_address;

                const os = node.osdesc || 'Unknown';
                const status = getLiveStatus(device);
                const lastSeen = getLastSeen(device);

                await connection.query(
                    `UPDATE pcs
                     SET pc_name = ?,
                         ip_address = ?,
                         os = ?,
                         status = ?,
                         last_seen = COALESCE(
                             FROM_UNIXTIME(? / 1000),
                             last_seen
                         )
                     WHERE id = ?
                       AND meshcentral_node_id = ?`,
                    [
                        node.name,
                        ipAddress,
                        os,
                        status,
                        lastSeen,
                        existing.id,
                        String(nodeId)
                    ]
                );

                summary.updated++;

                console.log(
                    `[MESHCENTRAL SYNC] Updated ${node.name}: ${status}, ${ipAddress}`
                );

            } catch (pcError) {
                summary.failed++;

                console.error(
                    '[MESHCENTRAL SYNC] Device update failed:',
                    pcError.message
                );
            }
        }

        console.log(
            '[MESHCENTRAL SYNC] Completed:',
            summary
        );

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
// READ REMOTE PC IPV4
// Uses CPCM_IP marker from PowerShell.
// ==================================================

function collectOutputStrings(value, result = []) {
    if (typeof value === 'string') {
        result.push(value);
        return result;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            collectOutputStrings(item, result);
        }

        return result;
    }

    if (value && typeof value === 'object') {
        for (const item of Object.values(value)) {
            collectOutputStrings(item, result);
        }
    }

    return result;
}

async function getRemoteIPv4(session, nodeId, pcName) {
    const powershellScript = [
        "$ErrorActionPreference = 'Stop'",
        "$adapters = Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' }",
        "$indexes = @($adapters | Select-Object -ExpandProperty ifIndex)",
        "$addresses = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object {",
        "    $_.IPAddress -ne '127.0.0.1' -and",
        "    $_.IPAddress -notlike '169.254.*' -and",
        "    ($indexes.Count -eq 0 -or $indexes -contains $_.InterfaceIndex)",
        "}",
        "$selected = $addresses | Select-Object -First 1",
        "if ($selected) { Write-Output ('CPCM_IP=' + $selected.IPAddress) }",
        "else { Write-Output 'CPCM_IP=NOT_FOUND' }"
    ].join('; ');

    const encodedCommand = Buffer
        .from(powershellScript, 'utf16le')
        .toString('base64');

    const command =
        'powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ' +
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

        return null;
    }

    return match[1];
}

// ==================================================
// AUTOMATIC IPV4 REFRESH
// Updates IP addresses only.
// Does not insert, delete, rename, or renumber PCs.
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

        // Only PCs already registered in CPCM.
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
        const devicesByNodeId = new Map();

        for (const device of devices) {
            const nodeId = getNodeId(device);

            if (nodeId) {
                devicesByNodeId.set(
                    String(nodeId),
                    device
                );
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

                // Do not update offline or unknown devices.
                if (liveStatus !== 'online') {
                    summary.skipped++;

                    console.log(
                        `[AUTO IP] ${pcName}: ${liveStatus}. Keeping existing IP.`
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

                // Update ONLY ip_address.
                const [updateResult] = await connection.query(
                    `UPDATE pcs
                     SET ip_address = ?
                     WHERE id = ?
                       AND meshcentral_node_id = ?`,
                    [
                        currentIP,
                        pc.id,
                        nodeId
                    ]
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

        console.log(
            '[AUTO IP] Refresh completed:',
            summary
        );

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
