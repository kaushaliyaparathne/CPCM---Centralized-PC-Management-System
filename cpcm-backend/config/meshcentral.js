
'use strict';

const WELCOME_TITLE = 'CPCM System';

const WELCOME_MESSAGE =
    'Welcome to CPCM System! Your computer has been successfully connected to the Centralized PC Management System.';

const COMMAND_TIMEOUT = 30000;

const REMOTE_SCRIPT_DIR = 'C:\\ProgramData\\CPCM';
const REMOTE_SCRIPT_FILE = 'welcome-notification.ps1';

function psQuote(value) {
    return "'" + String(value).replace(/'/g, "''") + "'";
}

function encodePowerShell(script) {
    return Buffer.from(script, 'utf16le').toString('base64');
}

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

        const notificationScript = createNotificationScript();
        const encodedNotification = encodePowerShell(notificationScript);

        const remoteScript = createRemoteScript(
            taskName,
            encodedNotification
        );

        const encodedCommand = encodePowerShell(remoteScript);

        const remoteCommand =
            'powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ' +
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
// MESHCENTRAL SESSION
// ==================================================

async function createSession() {
    const { Session } = require('libmeshctrl');

    const url = process.env.MESHCENTRAL_URL;
    const user = process.env.MESHCENTRAL_USER;
    const password = process.env.MESHCENTRAL_PASSWORD;

    if (!url || !user || !password) {
        throw new Error(
            'MeshCentral configuration is missing. Check .env file.'
        );
    }

    return await Session.create(url, {
        user,
        password,
        ...(process.env.MESHCENTRAL_DOMAIN
            ? { domain: process.env.MESHCENTRAL_DOMAIN }
            : {})
    });
}


// ==================================================
// SYNC MESHCENTRAL DEVICES
// ==================================================

async function syncMeshCentralDevices() {
    const backupSync = require('./meshcentral-backup');

    return await backupSync.syncMeshCentralDevices();
}


// ==================================================
// VALIDATE IPV4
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


// ==================================================
// REFRESH DEVICE IP
// ==================================================

async function refreshDeviceIP(nodeId, session) {
    if (!nodeId || !session) {
        return {
            success: false,
            reason: 'invalid_parameters'
        };
    }

    const db = require('./db');

    try {
        const result = await session.device_info(nodeId);

        const node = result?.node;

        if (!node) {
            return {
                success: false,
                reason: 'not_registered'
            };
        }

        if (node.conn === 0) {
            return {
                success: false,
                reason: 'agent_offline'
            };
        }

        const possibleIPs = [
            node.host,
            node.ip,
            node.address,
            node.lastaddr
        ];

        const ipAddress = possibleIPs.find(isValidIPv4);

        if (!ipAddress) {
            return {
                success: false,
                reason: 'no_ip'
            };
        }

        await db.promise().query(
            `UPDATE pcs
             SET ip_address = ?
             WHERE meshcentral_node_id = ?`,
            [ipAddress, nodeId]
        );

        console.log(
            `PC IP updated: ${node.name || nodeId} -> ${ipAddress}`
        );

        return {
            success: true,
            nodeId,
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

        throw error;
    }
}

module.exports = {
    createSession,
    syncMeshCentralDevices,
    refreshDeviceIP,
    sendWelcomeNotification
};