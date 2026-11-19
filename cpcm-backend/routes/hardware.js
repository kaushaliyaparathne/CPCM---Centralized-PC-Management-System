
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const {
    createSession
} = require('../config/meshcentral');

// ==================================================
// CONFIGURATION
// ==================================================

const HARDWARE_COMMAND_TIMEOUT =
    Number(process.env.MESHCENTRAL_HARDWARE_TIMEOUT_MS) || 30000;

// ==================================================
// POWERSHELL HARDWARE COLLECTION
// ==================================================

const HARDWARE_COMMAND = String.raw`
$ErrorActionPreference = 'SilentlyContinue'

# CPU INFORMATION
$cpu = Get-CimInstance -ClassName Win32_Processor |
    Select-Object -First 1

$cpuUsage = Get-CimInstance -ClassName Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'" |
    Select-Object -First 1

# RAM INFORMATION
$osInfo = Get-CimInstance -ClassName Win32_OperatingSystem

$totalRAM = [double]$osInfo.TotalVisibleMemorySize
$freeRAM = [double]$osInfo.FreePhysicalMemory
$usedRAM = $totalRAM - $freeRAM

$ramUsage = 0

if ($totalRAM -gt 0) {
    $ramUsage = [math]::Round(($usedRAM / $totalRAM) * 100, 2)
}

# DISK INFORMATION
$disks = @(
    Get-CimInstance -ClassName Win32_LogicalDisk -Filter "DriveType=3" |
    ForEach-Object {
        $size = [double]$_.Size
        $free = [double]$_.FreeSpace
        $used = $size - $free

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

# NETWORK ADAPTER INFORMATION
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

# NETWORK IP CONFIGURATION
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

# SYSTEM INFORMATION
$lastBoot = $osInfo.LastBootUpTime
$uptime = (Get-Date) - $lastBoot

# BUILD HARDWARE RESPONSE
$hardware = [PSCustomObject]@{
    cpu = @{
        name = $cpu.Name
        manufacturer = $cpu.Manufacturer
        cores = $cpu.NumberOfCores
        logicalProcessors = $cpu.NumberOfLogicalProcessors
        maxClockMHz = $cpu.MaxClockSpeed
        usagePercent = if ($cpuUsage) {
            [math]::Round(
                [double]$cpuUsage.PercentProcessorTime,
                2
            )
        } else {
            $null
        }
    }

    memory = @{
        totalGB = [math]::Round($totalRAM / 1MB, 2)
        usedGB = [math]::Round($usedRAM / 1MB, 2)
        freeGB = [math]::Round($freeRAM / 1MB, 2)
        usagePercent = $ramUsage
    }

    disks = $disks

    operatingSystem = @{
        name = $osInfo.Caption
        version = $osInfo.Version
        build = $osInfo.BuildNumber
        architecture = $osInfo.OSArchitecture
    }

    network = @{
        adapters = $adapters
        configurations = $networkConfigs
    }

    system = @{
        computerName = $env:COMPUTERNAME
        lastBootTime = $lastBoot.ToString('yyyy-MM-dd HH:mm:ss')
        uptimeDays = $uptime.Days
        uptimeHours = $uptime.Hours
        uptimeMinutes = $uptime.Minutes
    }

    collectedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
}

# RETURN JSON OUTPUT
Write-Output 'CPCM_HARDWARE_JSON_BEGIN'
$hardware | ConvertTo-Json -Depth 6 -Compress
Write-Output 'CPCM_HARDWARE_JSON_END'
`;

// ==================================================
// EXTRACT MESHCENTRAL COMMAND OUTPUT
// ==================================================

function getCommandOutput(result, nodeId) {
    let output =
        result?.[nodeId] ??
        Object.values(result || {})[0] ??
        result;

    if (typeof output !== 'string') {
        output =
            output?.stdout ??
            output?.output ??
            output?.result ??
            output?.data ??
            JSON.stringify(output);
    }

    return String(output || '');
}

// ==================================================
// PARSE HARDWARE JSON
// ==================================================

function parseHardwareOutput(output) {
    const match = output.match(
        /CPCM_HARDWARE_JSON_BEGIN\s*([\s\S]*?)\s*CPCM_HARDWARE_JSON_END/
    );

    if (!match) {
        throw new Error(
            'Hardware information was not returned by the remote PC.'
        );
    }

    return JSON.parse(match[1].trim());
}

// ==================================================
// GET HARDWARE DETAILS
// GET /api/hardware/:pcId
// ==================================================

router.get('/:pcId', async (req, res) => {
    let session;

    try {
        // Validate PC ID
        const pcId = Number(req.params.pcId);

        if (!Number.isInteger(pcId) || pcId <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid PC ID.'
            });
        }

        // Find PC in database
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

        const pc = rows[0];

        if (!pc) {
            return res.status(404).json({
                success: false,
                message: 'PC not found.'
            });
        }

        // Check MeshCentral node ID
        if (!pc.meshcentral_node_id) {
            return res.status(400).json({
                success: false,
                message: 'This PC is not connected to MeshCentral.'
            });
        }

        // Check PC status
        if (pc.status !== 'online') {
            return res.status(409).json({
                success: false,
                message: 'PC is currently offline.'
            });
        }

        // Create MeshCentral session
        session = await createSession();

        if (!session) {
            throw new Error('Unable to create MeshCentral session.');
        }

        // Execute PowerShell command on remote PC
        const result = await session.run_command(
            pc.meshcentral_node_id,
            HARDWARE_COMMAND,
            { powershell: true },
            HARDWARE_COMMAND_TIMEOUT
        );

        // Extract command output
        const output = getCommandOutput(
            result,
            pc.meshcentral_node_id
        );

        // Parse returned hardware information
        const hardware = parseHardwareOutput(output);

        // Successful response
        return res.status(200).json({
            success: true,
            message: 'Hardware information retrieved successfully.',

            pc: {
                id: pc.id,
                name: pc.pc_name,
                ipAddress: pc.ip_address,
                status: pc.status
            },

            hardware
        });

    } catch (error) {
        console.error(
            'Hardware monitoring error:',
            error
        );

        const message = String(error.message || '');

        if (/agent not connected/i.test(message)) {
            return res.status(409).json({
                success: false,
                message: 'MeshCentral agent is not connected to this PC.'
            });
        }

        if (/timeout|timed out/i.test(message)) {
            return res.status(504).json({
                success: false,
                message: 'Hardware monitoring request timed out.',
                error: message
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Unable to retrieve hardware information.',
            error: message
        });

    } finally {
        // Close MeshCentral session
        if (session) {
            try {
                session.close();
            } catch (error) {
                console.error(
                    'Hardware session close error:',
                    error.message
                );
            }
        }
    }
});

module.exports = router;
