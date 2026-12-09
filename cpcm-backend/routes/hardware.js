
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const { createSession } = require('../config/meshcentral');

// ==================================================
// CONFIGURATION
// ==================================================

const HARDWARE_COMMAND_TIMEOUT = Math.max(
    10000,
    Number(process.env.MESHCENTRAL_HARDWARE_TIMEOUT_MS) || 45000
);

const HARDWARE_CACHE_DURATION = Math.max(
    5000,
    Number(process.env.CPCM_HARDWARE_CACHE_MS) || 30000
);

const hardwareCache = new Map();
const hardwareRequests = new Map();

// Serialize hardware commands to prevent overlapping
// non-namespaced MeshCentral run_command calls.
let hardwareCommandQueue = Promise.resolve();

function queueHardwareCommand(pc) {
    const task = hardwareCommandQueue.then(() => collectHardware(pc));
    hardwareCommandQueue = task.catch(() => undefined);
    return task;
}

// ==================================================
// POWERSHELL HARDWARE COLLECTION
// ==================================================

const HARDWARE_COMMAND = String.raw`
$ErrorActionPreference = 'SilentlyContinue'

# CPU
$cpu = Get-CimInstance -ClassName Win32_Processor |
    Select-Object -First 1

$cpuUsage = $null

if ($cpu -and $null -ne $cpu.LoadPercentage) {
    $cpuUsage = [math]::Round([double]$cpu.LoadPercentage, 2)
}

# MEMORY
$osInfo = Get-CimInstance -ClassName Win32_OperatingSystem

$totalRAM = 0.0
$freeRAM = 0.0

if ($osInfo) {
    $totalRAM = [double]$osInfo.TotalVisibleMemorySize
    $freeRAM = [double]$osInfo.FreePhysicalMemory
}

$usedRAM = [math]::Max(0, ($totalRAM - $freeRAM))
$ramUsage = 0

if ($totalRAM -gt 0) {
    $ramUsage = [math]::Round(($usedRAM / $totalRAM) * 100, 2)
}

# DISKS
$disks = @(
    Get-CimInstance -ClassName Win32_LogicalDisk -Filter "DriveType=3" |
    ForEach-Object {
        $size = [double]$_.Size
        $free = [double]$_.FreeSpace
        $used = [math]::Max(0, ($size - $free))
        $usage = 0

        if ($size -gt 0) {
            $usage = [math]::Round(($used / $size) * 100, 2)
        }

        [PSCustomObject]@{
            drive = $_.DeviceID
            volumeName = $_.VolumeName
            totalGB = [math]::Round($size / 1GB, 2)
            usedGB = [math]::Round($used / 1GB, 2)
            freeGB = [math]::Round($free / 1GB, 2)
            usagePercent = $usage
        }
    }
)

# NETWORK ADAPTERS
$adapters = @(
    Get-NetAdapter -ErrorAction SilentlyContinue |
    Where-Object { $_.Status -eq 'Up' } |
    ForEach-Object {
        [PSCustomObject]@{
            name = $_.Name
            description = $_.InterfaceDescription
            macAddress = $_.MacAddress
            status = $_.Status
            linkSpeed = [string]$_.LinkSpeed
        }
    }
)

# IPV4 CONFIGURATION
$networkConfigs = @(
    Get-NetIPConfiguration -ErrorAction SilentlyContinue |
    Where-Object { $_.NetAdapter.Status -eq 'Up' } |
    ForEach-Object {
        [PSCustomObject]@{
            adapter = $_.InterfaceAlias
            ipv4 = @(
                $_.IPv4Address |
                ForEach-Object { $_.IPAddress }
            )
        }
    }
)

# OPERATING SYSTEM AND UPTIME
$lastBoot = $null
$uptime = $null

if ($osInfo -and $osInfo.LastBootUpTime) {
    $lastBoot = $osInfo.LastBootUpTime
    $uptime = (Get-Date) - $lastBoot
}

# BUILD HARDWARE RESPONSE
$hardware = [PSCustomObject]@{
    cpu = @{
        name = if ($cpu) { $cpu.Name } else { $null }
        manufacturer = if ($cpu) { $cpu.Manufacturer } else { $null }
        cores = if ($cpu) { $cpu.NumberOfCores } else { $null }
        logicalProcessors = if ($cpu) { $cpu.NumberOfLogicalProcessors } else { $null }
        maxClockMHz = if ($cpu) { $cpu.MaxClockSpeed } else { $null }
        usagePercent = $cpuUsage
    }

    memory = @{
        totalGB = [math]::Round($totalRAM / 1MB, 2)
        usedGB = [math]::Round($usedRAM / 1MB, 2)
        freeGB = [math]::Round($freeRAM / 1MB, 2)
        usagePercent = $ramUsage
    }

    disks = $disks

    operatingSystem = @{
        name = if ($osInfo) { $osInfo.Caption } else { $null }
        version = if ($osInfo) { $osInfo.Version } else { $null }
        build = if ($osInfo) { $osInfo.BuildNumber } else { $null }
        architecture = if ($osInfo) { $osInfo.OSArchitecture } else { $null }
    }

    network = @{
        adapters = $adapters
        configurations = $networkConfigs
    }

    system = @{
        computerName = $env:COMPUTERNAME
        lastBootTime = if ($lastBoot) {
            $lastBoot.ToString('yyyy-MM-dd HH:mm:ss')
        } else {
            $null
        }
        uptimeDays = if ($uptime) { $uptime.Days } else { $null }
        uptimeHours = if ($uptime) { $uptime.Hours } else { $null }
        uptimeMinutes = if ($uptime) { $uptime.Minutes } else { $null }
    }

    collectedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
}

Write-Output 'CPCM_HARDWARE_JSON_BEGIN'
$hardware | ConvertTo-Json -Depth 8 -Compress
Write-Output 'CPCM_HARDWARE_JSON_END'
`;

// ==================================================
// MESHCENTRAL OUTPUT HELPERS
// ==================================================

function getCommandOutput(result, nodeId) {
    let output = result;

    if (result && typeof result === 'object') {
        output = result[nodeId];

        if (output === undefined) {
            const values = Object.values(result);
            output = values.length === 1 ? values[0] : result;
        }
    }

    if (output && typeof output === 'object') {
        output =
            output.stdout ??
            output.output ??
            output.result ??
            output.data;
    }

    if (typeof output !== 'string') {
        output = output == null ? '' : String(output);
    }

    return output;
}

// ==================================================
// PARSE HARDWARE JSON
// ==================================================

function parseHardwareOutput(output) {
    const text = String(output || '');

    const match = text.match(
        /CPCM_HARDWARE_JSON_BEGIN\s*([\s\S]*?)\s*CPCM_HARDWARE_JSON_END/
    );

    if (!match) {
        const preview = text.trim().slice(0, 500);

        throw new Error(
            preview
                ? `MeshCentral did not return the expected hardware JSON. Output: ${preview}`
                : 'MeshCentral returned an empty hardware response.'
        );
    }

    let hardware;

    try {
        hardware = JSON.parse(match[1].trim());
    } catch (error) {
        throw new Error(
            `Invalid hardware JSON returned by the PC: ${error.message}`
        );
    }

    if (!hardware || typeof hardware !== 'object') {
        throw new Error(
            'The remote PC returned invalid hardware information.'
        );
    }

    return hardware;
}

// ==================================================
// COLLECT HARDWARE FROM MESHCENTRAL
// ==================================================

async function collectHardware(pc) {
    let session;

    const startedAt = Date.now();
    const nodeId = pc.meshcentral_node_id;

    console.log(
        `[Hardware] Starting collection: ${pc.pc_name} (${nodeId})`
    );

    try {
        session = await createSession();

        if (!session) {
            throw new Error('Unable to create MeshCentral session.');
        }

        if (typeof session.run_command !== 'function') {
            throw new Error(
                'MeshCentral session does not provide run_command(). Check config/meshcentral.js.'
            );
        }

        console.log(
            `[Hardware] Running PowerShell command for ${pc.pc_name}`
        );

        const result = await session.run_command(
            nodeId,
            HARDWARE_COMMAND,
            { powershell: true },
            HARDWARE_COMMAND_TIMEOUT
        );

        const output = getCommandOutput(result, nodeId);
        const hardware = parseHardwareOutput(output);

        console.log(
            `[Hardware] Completed ${pc.pc_name} in ${Date.now() - startedAt}ms`
        );

        return hardware;

    } catch (error) {
        console.error(
            `[Hardware] Failed for ${pc.pc_name} (${nodeId}) after ${Date.now() - startedAt}ms:`,
            error
        );

        throw error;

    } finally {
        if (session && typeof session.close === 'function') {
            try {
                await Promise.resolve(session.close());
            } catch (closeError) {
                console.error(
                    '[Hardware] Session close error:',
                    closeError.message
                );
            }
        }
    }
}

// ==================================================
// GET HARDWARE DETAILS
// GET /api/hardware/:pcId
// ==================================================

router.get('/:pcId', async (req, res) => {
    const pcId = Number(req.params.pcId);

    if (!Number.isSafeInteger(pcId) || pcId <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid PC ID.'
        });
    }

    try {
        // FIND PC
        const [rows] = await db.query(
            `SELECT
                id,
                pc_name,
                ip_address,
                status,
                meshcentral_node_id
             FROM pcs
             WHERE id = ?
             LIMIT 1`,
            [pcId]
        );

        const pc = rows && rows[0];

        if (!pc) {
            return res.status(404).json({
                success: false,
                message: 'PC not found.'
            });
        }

        // CHECK MESHCENTRAL NODE
        if (!pc.meshcentral_node_id) {
            return res.status(400).json({
                success: false,
                message: 'This PC is not connected to MeshCentral.'
            });
        }

        // CHECK PC STATUS
        if (String(pc.status || '').toLowerCase() !== 'online') {
            return res.status(409).json({
                success: false,
                message: 'PC is currently offline.'
            });
        }

        const pcResponse = {
            id: pc.id,
            name: pc.pc_name,
            ipAddress: pc.ip_address,
            status: pc.status
        };

        // CHECK CACHE
        const cached = hardwareCache.get(pcId);

        if (
            cached &&
            Date.now() - cached.timestamp < HARDWARE_CACHE_DURATION
        ) {
            return res.status(200).json({
                success: true,
                message: 'Hardware information retrieved from cache.',
                pc: pcResponse,
                hardware: cached.hardware,
                cached: true
            });
        }

        // PREVENT DUPLICATE REQUESTS
        let hardwarePromise = hardwareRequests.get(pcId);

        if (!hardwarePromise) {
            hardwarePromise = queueHardwareCommand(pc)
                .then((hardware) => {
                    hardwareCache.set(pcId, {
                        hardware,
                        timestamp: Date.now()
                    });

                    return hardware;
                })
                .finally(() => {
                    if (
                        hardwareRequests.get(pcId) === hardwarePromise
                    ) {
                        hardwareRequests.delete(pcId);
                    }
                });

            hardwareRequests.set(pcId, hardwarePromise);
        }

        const hardware = await hardwarePromise;

        return res.status(200).json({
            success: true,
            message: 'Hardware information retrieved successfully.',
            pc: pcResponse,
            hardware,
            cached: false
        });

    } catch (error) {
        const message = String(
            error?.message || 'Unknown error'
        );

        console.error(
            `[Hardware API] PC ${pcId}:`,
            message
        );

        // AGENT CONNECTION ERROR
        if (
            /agent.*not connected|not connected.*agent|not connected to this pc/i.test(message)
        ) {
            return res.status(409).json({
                success: false,
                message: 'MeshCentral agent is not connected to this PC.',
                error: message
            });
        }

        // TIMEOUT ERROR
        if (/timeout|timed out/i.test(message)) {
            return res.status(504).json({
                success: false,
                message: 'Hardware request timed out. Check that the remote PC is online and its MeshCentral Agent is connected.',
                error: message
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve hardware information.',
            error: message
        });
    }
});

// ==================================================
// CACHE CLEANUP
// ==================================================

const cacheCleanupTimer = setInterval(() => {
    const now = Date.now();

    for (const [pcId, cached] of hardwareCache.entries()) {
        if (
            now - cached.timestamp >= HARDWARE_CACHE_DURATION
        ) {
            hardwareCache.delete(pcId);
        }
    }

}, Math.max(HARDWARE_CACHE_DURATION, 60000));

if (typeof cacheCleanupTimer.unref === 'function') {
    cacheCleanupTimer.unref();
}

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;
