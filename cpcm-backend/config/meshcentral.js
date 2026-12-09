'use strict';

// ==================================================
// CPCM WELCOME NOTIFICATION SETTINGS
// ==================================================

const WELCOME_TITLE = 'CPCM System';

const WELCOME_MESSAGE =
    'Welcome to CPCM System! Your computer has been successfully connected to the Centralized PC Management System.';

const COMMAND_TIMEOUT = 30000;

const REMOTE_SCRIPT_DIR = 'C:\\ProgramData\\CPCM';
const REMOTE_SCRIPT_FILE = 'welcome-notification.ps1';

// ==================================================
// DATABASE
// ==================================================

const db = require('./db');

// ==================================================
// POWERSHELL HELPERS
// ==================================================

function psQuote(value) {
    return "'" + String(value).replace(/'/g, "''") + "'";
}

function encodePowerShell(script) {
    return Buffer
        .from(script, 'utf16le')
        .toString('base64');
}

// ==================================================
// IPV4 VALIDATION
// ==================================================

function isValidIPv4(ip) {
    if (typeof ip !== 'string') {
        return false;
    }

    const value = ip.trim();
    const parts = value.split('.');

    if (parts.length !== 4) {
        return false;
    }

    const valid = parts.every(part => {
        if (!/^\d+$/.test(part)) {
            return false;
        }

        const number = Number(part);

        return number >= 0 && number <= 255;
    });

    if (!valid) {
        return false;
    }

    if (
        value.startsWith('127.') ||
        value.startsWith('169.254.') ||
        value === '0.0.0.0'
    ) {
        return false;
    }

    return true;
}

// ==================================================
// CREATE WELCOME NOTIFICATION SCRIPT
// ==================================================

function createNotificationScript() {
    return String.raw`
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$title = ${psQuote(WELCOME_TITLE)}
$message = ${psQuote(WELCOME_MESSAGE)}

$notify = $null

try {
    $notify = New-Object System.Windows.Forms.NotifyIcon
    $notify.Icon = [System.Drawing.SystemIcons]::Information
    $notify.Visible = $true
    $notify.BalloonTipTitle = $title
    $notify.BalloonTipText = $message
    $notify.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info

    $notify.ShowBalloonTip(10000)

    [System.Windows.Forms.MessageBox]::Show(
        $message,
        $title,
        [System.Windows.Forms.MessageBoxButtons]::OK,
        [System.Windows.Forms.MessageBoxIcon]::Information
    ) | Out-Null
}
finally {
    if ($notify) {
        $notify.Visible = $false
        $notify.Dispose()
    }
}
`;
}

// ==================================================
// CREATE REMOTE NOTIFICATION SCRIPT
// ==================================================

function createRemoteScript(taskName, encodedNotification) {
    return String.raw`
$ErrorActionPreference = 'Stop'

try {
    $computer = Get-CimInstance Win32_ComputerSystem
    $loggedUser = $computer.UserName

    if ([string]::IsNullOrWhiteSpace($loggedUser)) {
        Write-Output 'CPCM_NOTIFY_SKIPPED_NO_LOGGED_IN_USER'
        exit 0
    }

    $taskName = ${psQuote(taskName)}
    $scriptDir = ${psQuote(REMOTE_SCRIPT_DIR)}
    $scriptPath = Join-Path $scriptDir ${psQuote(REMOTE_SCRIPT_FILE)}
    $encoded = '${encodedNotification}'

    if (-not (Test-Path $scriptDir)) {
        New-Item -ItemType Directory -Path $scriptDir -Force | Out-Null
    }

    $scriptText = [System.Text.Encoding]::Unicode.GetString(
        [System.Convert]::FromBase64String($encoded)
    )

    Set-Content -Path $scriptPath -Value $scriptText -Encoding UTF8 -Force

    $actionArgument = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $scriptPath + '"'

    $action = New-ScheduledTaskAction @{
        Execute = 'powershell.exe'
        Argument = $actionArgument
    }

    $principal = New-ScheduledTaskPrincipal @{
        UserId = $loggedUser
        LogonType = 'Interactive'
        RunLevel = 'Limited'
    }

    $settings = New-ScheduledTaskSettingsSet @{
        AllowStartIfOnBatteries = $true
        DontStopIfGoingOnBatteries = $true
        ExecutionTimeLimit = (New-TimeSpan -Minutes 2)
    }

    Register-ScheduledTask @{
        TaskName = $taskName
        Action = $action
        Principal = $principal
        Settings = $settings
        Force = $true
    } | Out-Null

    Start-ScheduledTask -TaskName $taskName

    Write-Output 'CPCM_WELCOME_NOTIFICATION_STARTED'
}
catch {
    Write-Output ('CPCM_NOTIFY_ERROR: ' + $_.Exception.Message)
    exit 1
}
`;
}

// ==================================================
// SEND WELCOME NOTIFICATION
// ==================================================

async function sendWelcomeNotification(session, nodeId, pcName) {
    try {
        if (!session) {
            return {
                success: false,
                reason: 'MeshCentral session is missing'
            };
        }

        if (!nodeId) {
            return {
                success: false,
                reason: 'PC node ID is missing'
            };
        }

        const safeNodeId = String(nodeId)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 80);

        const taskName = `CPCM-Welcome-${safeNodeId}`;

        const notificationScript =
            createNotificationScript();

        const encodedNotification =
            encodePowerShell(notificationScript);

        const remoteScript = createRemoteScript(
            taskName,
            encodedNotification
        );

        const encodedCommand =
            encodePowerShell(remoteScript);

        const remoteCommand =
            'powershell.exe -NoProfile ' +
            '-ExecutionPolicy Bypass ' +
            '-EncodedCommand ' +
            encodedCommand;

        console.log(
            `[CPCM Welcome] Sending notification to ${pcName || nodeId}`
        );

        const result = await session.run_command(
            nodeId,
            remoteCommand,
            { powershell: true },
            COMMAND_TIMEOUT
        );

        console.log(
            `[CPCM Welcome] Remote command returned for ${pcName || nodeId}`
        );

        return {
            success: true,
            pcName: pcName || nodeId,
            output: result
        };

    } catch (error) {
        console.error(
            `[CPCM Welcome] Failed for ${pcName || nodeId}:`,
            error.message
        );

        return {
            success: false,
            pcName: pcName || nodeId,
            reason: error.message
        };
    }
}

// ==================================================
// CREATE MESHCENTRAL SESSION
// ==================================================

async function createSession() {
    const url = process.env.MESHCENTRAL_URL;
    const user = process.env.MESHCENTRAL_USER;
    const password = process.env.MESHCENTRAL_PASSWORD;

    if (!url || !user || !password) {
        throw new Error(
            'MeshCentral configuration is missing. Check .env file.'
        );
    }

    const { Session } = require('libmeshctrl');

    return await Session.create(url, {
        user,
        password,
        ...(process.env.MESHCENTRAL_DOMAIN
            ? {
                domain: process.env.MESHCENTRAL_DOMAIN
            }
            : {})
    });
}

// ==================================================
// BACKUP SYNC MODULE LOADER
//
// The real synchronization code lives in meshcentral-backup.js.
// That module keeps its own "busy" state. If one sync hangs, that
// state can stay "busy" forever and every later sync is refused.
//
// To recover automatically, this loader tracks the sync calls that
// have not finished yet. When one has been running longer than
// SYNC_STUCK_AFTER_MS, the backup module is reloaded from disk,
// which gives it a fresh (not busy) state.
//
// SYNC_STUCK_AFTER_MS must be larger than the sync timeout in
// meshcentral-events.js (40 seconds).
// ==================================================

const BACKUP_MODULE = './meshcentral-backup';

const SYNC_STUCK_AFTER_MS =
    Number(process.env.MESHCENTRAL_SYNC_STUCK_MS) || 45 * 1000;

// Sync calls that have started but not finished: id -> start time.
const inFlightSyncs = new Map();
let nextSyncId = 0;

function loadBackupModule(forceReload = false) {
    if (forceReload) {
        try {
            delete require.cache[require.resolve(BACKUP_MODULE)];
        } catch (error) {
            console.error(
                '[CPCM SYNC] Could not clear module cache:',
                error.message
            );
        }
    }

    return require(BACKUP_MODULE);
}

function hasStuckSync() {
    const now = Date.now();

    for (const startedAt of inFlightSyncs.values()) {
        if (now - startedAt > SYNC_STUCK_AFTER_MS) {
            return true;
        }
    }

    return false;
}

// ==================================================
// MANUAL MESHCENTRAL SYNC
// ==================================================

async function syncMeshCentralDevices() {
    let forceReload = false;

    if (hasStuckSync()) {
        console.warn(
            '[CPCM SYNC] A previous synchronization looks stuck. ' +
            'Reloading the sync module to release its lock.'
        );

        inFlightSyncs.clear();
        forceReload = true;
    }

    const backupSync = loadBackupModule(forceReload);

    if (
        !backupSync ||
        typeof backupSync.syncMeshCentralDevices !== 'function'
    ) {
        throw new Error(
            'meshcentral-backup.js must export syncMeshCentralDevices()'
        );
    }

    const syncId = ++nextSyncId;
    inFlightSyncs.set(syncId, Date.now());

    try {
        return await backupSync.syncMeshCentralDevices();
    } finally {
        inFlightSyncs.delete(syncId);
    }
}

// ==================================================
// AUTOMATIC IPV4 REFRESH
// ==================================================

async function refreshAllDeviceIPs() {
    const backupSync = loadBackupModule();

    if (
        !backupSync ||
        typeof backupSync.refreshAllDeviceIPs !== 'function'
    ) {
        throw new Error(
            'meshcentral-backup.js must export refreshAllDeviceIPs()'
        );
    }

    return await backupSync.refreshAllDeviceIPs();
}

// ==================================================
// REFRESH SINGLE DEVICE IP
// ==================================================

async function refreshDeviceIP(nodeId, session) {
    if (!nodeId || !session) {
        return {
            success: false,
            reason: 'invalid_parameters'
        };
    }

    try {
        // Confirm that this PC is already registered.
        const [registeredPCs] = await db.query(
            `SELECT id, pc_name, ip_address
             FROM pcs
             WHERE meshcentral_node_id = ?
             LIMIT 1`,
            [String(nodeId)]
        );

        if (registeredPCs.length === 0) {
            return {
                success: false,
                reason: 'not_registered'
            };
        }

        const pc = registeredPCs[0];

        // Get device information from MeshCentral.
        const response = await session.device_info(nodeId);

        const node =
            response?.node ||
            response?.device ||
            response;

        if (!node || typeof node !== 'object') {
            return {
                success: false,
                reason: 'not_registered'
            };
        }

        // Do not run IP update when MeshCentral
        // explicitly confirms that the agent is offline.
        if (
            node.conn !== undefined &&
            node.conn !== null &&
            Number(node.conn) === 0
        ) {
            return {
                success: false,
                reason: 'agent_offline'
            };
        }

        const possibleIPs = [
            node.host,
            node.ip,
            node.address,
            node.lastaddr,
            node.defaultRouteIp
        ];

        const ipAddress = possibleIPs.find(isValidIPv4);

        if (!ipAddress) {
            return {
                success: false,
                reason: 'no_ip'
            };
        }

        if (ipAddress === pc.ip_address) {
            return {
                success: true,
                unchanged: true,
                nodeId,
                pcName: pc.pc_name,
                ipAddress
            };
        }

        // Update only the IP of the existing registered PC.
        const [updateResult] = await db.query(
            `UPDATE pcs
             SET ip_address = ?
             WHERE id = ?
               AND meshcentral_node_id = ?`,
            [
                ipAddress,
                pc.id,
                String(nodeId)
            ]
        );

        if (updateResult.affectedRows > 0) {
            console.log(
                `[CPCM IP] ${pc.pc_name}: ` +
                `${pc.ip_address || 'Unknown'} -> ${ipAddress}`
            );
        }

        return {
            success: true,
            nodeId,
            pcName: pc.pc_name,
            ipAddress
        };

    } catch (error) {
        if (
            error.message &&
            error.message.toLowerCase().includes('invalid device')
        ) {
            return {
                success: false,
                reason: 'not_registered'
            };
        }

        console.error(
            `[CPCM IP] Failed for ${nodeId}:`,
            error.message
        );

        throw error;
    }
}

// ==================================================
// MODULE EXPORTS
// ==================================================

module.exports = {
    createSession,
    syncMeshCentralDevices,
    refreshAllDeviceIPs,
    refreshDeviceIP,
    sendWelcomeNotification
};