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

// ==================================================
// IPV4 VALIDATION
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

// ==================================================
// CREATE WELCOME NOTIFICATION SCRIPT (runs on the user's desktop)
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
// CREATE REMOTE SCRIPT (runs as SYSTEM, creates a task for the user)
//
// FIX: the cmdlets used "New-ScheduledTaskAction @{ ... }", which passes
// a hashtable as a positional argument instead of splatting it.
// Parameters are now stored in variables and splatted with @variable.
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

    $scriptText = [System.Text.Encoding]::UTF8.GetString(
        [System.Convert]::FromBase64String($encoded)
    )

    Set-Content -Path $scriptPath -Value $scriptText -Encoding UTF8 -Force

    $actionArgument = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $scriptPath + '"'

    $actionParams = @{
        Execute  = 'powershell.exe'
        Argument = $actionArgument
    }
    $action = New-ScheduledTaskAction @actionParams

    $principalParams = @{
        UserId    = $loggedUser
        LogonType = 'Interactive'
        RunLevel  = 'Limited'
    }
    $principal = New-ScheduledTaskPrincipal @principalParams

    $settingsParams = @{
        AllowStartIfOnBatteries    = $true
        DontStopIfGoingOnBatteries = $true
        ExecutionTimeLimit         = (New-TimeSpan -Minutes 2)
    }
    $settings = New-ScheduledTaskSettingsSet @settingsParams

    $registerParams = @{
        TaskName  = $taskName
        Action    = $action
        Principal = $principal
        Settings  = $settings
        Force     = $true
    }
    Register-ScheduledTask @registerParams | Out-Null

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
//
// FIX: the notification script was Base64-encoded as UTF-16 twice and
// wrapped in "powershell.exe -EncodedCommand", which produced a command
// of ~11 KB. That can exceed Windows command-line limits. The inner
// script is now UTF-8 Base64 and the remote script is sent directly
// (MeshCentral already runs it with PowerShell because of
// { powershell: true }).
// ==================================================

async function sendWelcomeNotification(session, nodeId, pcName) {
    const label = pcName || nodeId;

    try {
        if (!session) {
            return { success: false, reason: 'MeshCentral session is missing' };
        }

        if (!nodeId) {
            return { success: false, reason: 'PC node ID is missing' };
        }

        const safeNodeId = String(nodeId)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 80);

        const taskName = `CPCM-Welcome-${safeNodeId}`;

        const encodedNotification = Buffer
            .from(createNotificationScript(), 'utf8')
            .toString('base64');

        const remoteScript = createRemoteScript(
            taskName,
            encodedNotification
        );

        console.log(`[CPCM Welcome] Sending notification to ${label}`);

        const result = await session.run_command(
            nodeId,
            remoteScript,
            { powershell: true },
            COMMAND_TIMEOUT
        );

        const output = JSON.stringify(result ?? '');

        if (output.includes('CPCM_NOTIFY_ERROR')) {
            console.error(`[CPCM Welcome] Remote error on ${label}:`, output);

            return {
                success: false,
                pcName: label,
                reason: 'remote_script_error',
                output: result
            };
        }

        if (output.includes('CPCM_NOTIFY_SKIPPED_NO_LOGGED_IN_USER')) {
            console.log(`[CPCM Welcome] ${label}: No logged-in user. Skipped.`);

            return {
                success: false,
                pcName: label,
                reason: 'no_logged_in_user',
                output: result
            };
        }

        console.log(`[CPCM Welcome] Remote command returned for ${label}`);

        return { success: true, pcName: label, output: result };
    } catch (error) {
        console.error(`[CPCM Welcome] Failed for ${label}:`, error.message);

        return { success: false, pcName: label, reason: error.message };
    }
}

// ==================================================
// CREATE MESHCENTRAL SESSION
//
// FIX: libmeshctrl is loaded with dynamic import() like in
// meshcentral-backup.js. require() fails when the package is ESM-only.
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

    const { Session } = await import('libmeshctrl');

    return await Session.create(url, {
        user,
        password,
        ...(process.env.MESHCENTRAL_DOMAIN
            ? { domain: process.env.MESHCENTRAL_DOMAIN }
            : {})
    });
}

// ==================================================
// BACKUP SYNC MODULE LOADER
//
// The real synchronization code lives in meshcentral-backup.js.
// If one sync hangs, it is detected after SYNC_STUCK_AFTER_MS and the
// module is reloaded from disk. (meshcentral-backup.js now also has its
// own timeouts, so hangs are much less likely.)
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
        return { success: false, reason: 'invalid_parameters' };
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
            return { success: false, reason: 'not_registered' };
        }

        const pc = registeredPCs[0];

        // Get device information from MeshCentral.
        const response = await session.device_info(nodeId);

        const node =
            response?.node ||
            response?.device ||
            response;

        if (!node || typeof node !== 'object') {
            return { success: false, reason: 'not_registered' };
        }

        // Skip when MeshCentral explicitly says the agent is offline.
        // "conn" is a bitmask: bit 1 = mesh agent connected.
        const connValue = node.conn;

        if (
            (connValue !== undefined &&
                connValue !== null &&
                Number.isFinite(Number(connValue)) &&
                (Number(connValue) & 1) === 0) ||
            node.connected === false
        ) {
            return { success: false, reason: 'agent_offline' };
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
            return { success: false, reason: 'no_ip' };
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
            [ipAddress, pc.id, String(nodeId)]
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
            return { success: false, reason: 'not_registered' };
        }

        console.error(`[CPCM IP] Failed for ${nodeId}:`, error.message);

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