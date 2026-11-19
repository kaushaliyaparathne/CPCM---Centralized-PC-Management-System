'use strict';

const WELCOME_TITLE = 'CPCM System';

const WELCOME_MESSAGE =
    'Welcome to CPCM System! Your computer has been successfully connected to the Centralized PC Management System.';

const COMMAND_TIMEOUT = 30000;

// Folder on the managed PC where the popup script is stored.
const REMOTE_SCRIPT_DIR = 'C:\\ProgramData\\CPCM';
const REMOTE_SCRIPT_FILE = 'welcome-notification.ps1';

// ==================================================
// NOTE: Never use backticks inside the PowerShell
// code below. They end the JavaScript template
// literal. Use splatting (@{ }) instead of `
// line continuations.
// ==================================================

// ==================================================
// POWERSHELL STRING ESCAPE
// ==================================================

function psQuote(value) {
    return "'" + String(value).replace(/'/g, "''") + "'";
}

// ==================================================
// ENCODE POWERSHELL SCRIPT (UTF-16LE -> BASE64)
// ==================================================

function encodePowerShell(script) {
    return Buffer.from(script, 'utf16le').toString('base64');
}

// ==================================================
// USER NOTIFICATION SCRIPT (runs in user's session)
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
    # Windows balloon notification
    $notify = New-Object System.Windows.Forms.NotifyIcon
    $notify.Icon = [System.Drawing.SystemIcons]::Information
    $notify.Visible = $true
    $notify.BalloonTipTitle = $title
    $notify.BalloonTipText = $message
    $notify.BalloonTipIcon = [System.Windows.Forms.ToolTipIcon]::Info
    $notify.ShowBalloonTip(10000)

    # Welcome popup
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
// REMOTE SCRIPT (runs as SYSTEM via MeshCentral)
// ==================================================

function createRemoteScript(taskName, encodedNotification) {
    return String.raw`
$ErrorActionPreference = 'Stop'

try {
    # Detect logged-in Windows user
    $computer = Get-CimInstance Win32_ComputerSystem
    $loggedUser = $computer.UserName

    if ([string]::IsNullOrWhiteSpace($loggedUser)) {
        Write-Output 'CPCM_NOTIFY_SKIPPED_NO_LOGGED_IN_USER'
        exit 0
    }

    $taskName   = ${psQuote(taskName)}
    $scriptDir  = ${psQuote(REMOTE_SCRIPT_DIR)}
    $scriptPath = Join-Path $scriptDir ${psQuote(REMOTE_SCRIPT_FILE)}
    $encoded    = '${encodedNotification}'

    # Save popup script to disk
    if (-not (Test-Path $scriptDir)) {
        New-Item -ItemType Directory -Path $scriptDir -Force | Out-Null
    }

    $scriptText = [System.Text.Encoding]::Unicode.GetString([System.Convert]::FromBase64String($encoded))
    Set-Content -Path $scriptPath -Value $scriptText -Encoding UTF8 -Force

    # Scheduled task action
    $actionArgument = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $scriptPath + '"'

    $actionParams = @{
        Execute  = 'powershell.exe'
        Argument = $actionArgument
    }
    $action = New-ScheduledTaskAction @actionParams

    # Run inside the existing logged-in session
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

    # Register and start task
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

        console.log('========================================');
        console.log('CPCM NEW PC WELCOME NOTIFICATION');
        console.log('PC NAME:', pcName);
        console.log('NODE ID:', nodeId);
        console.log('========================================');

        const notificationScript = createNotificationScript();
        const encodedNotification = encodePowerShell(notificationScript);

        const remoteScript = createRemoteScript(taskName, encodedNotification);
        const encodedCommand = encodePowerShell(remoteScript);

        const remoteCommand =
            'powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ' +
            encodedCommand;

        console.log(
            `[CPCM Welcome] Sending notification command to ${pcName || nodeId}`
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
// EXPORT
// ==================================================

module.exports = {
    sendWelcomeNotification
};