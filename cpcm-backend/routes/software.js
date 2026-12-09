const express = require('express');
const router = express.Router();

const db = require('../config/db');
const authenticateToken = require('../middleware/auth');
const { safeCreateNotification } = require('../utils/notificationService');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

// ==================================================
// CONFIGURATION
// ==================================================

const projectRoot = path.resolve(__dirname, '..', '..');

const uploadDirectory = path.join(
  projectRoot,
  'software-packages'
);

// Root folder + installer folder on the sub PC.
// Both are created automatically if they do not exist.
const remoteRootDirectory = 'C:\\CPCM';
const remoteDirectory = 'C:\\CPCM\\CPCM-Installers';

const COMMAND_TIMEOUT = 180000;
const INSTALL_TIMEOUT = 600000;
const DEPLOYMENT_TIMEOUT = 900000;

const INSTALL_POLL_INTERVAL = 10000;
const POLL_COMMAND_TIMEOUT = 60000;
const WORKER_START_GRACE = 90000;
const MAX_POLL_FAILURES = 6;

// Prevent simultaneous software deployments to the same PC.
const activeDeploymentNodes = new Set();

// Set AUTO_INSTALL_MSI=true in .env to also run the installer silently
// after copying it (works for both .msi and .exe packages).
const AUTO_INSTALL_MSI = process.env.AUTO_INSTALL_MSI === 'true';

fs.mkdirSync(uploadDirectory, { recursive: true });

// ==================================================
// MULTER UPLOAD
// ==================================================

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (_req, file, cb) => {
    const safeName = path.basename(file.originalname)
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    cb(null, `${Date.now()}-${safeName}`);
  },
});

const installerUpload = multer({
  storage,

  limits: {
    fileSize: 500 * 1024 * 1024,
  },

  fileFilter: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (!['.exe', '.msi'].includes(extension)) {
      return cb(
        new Error('Only .exe and .msi installer files are allowed.')
      );
    }

    cb(null, true);
  },
});

// ==================================================
// COMMON HELPERS
// ==================================================

function getErrorMessage(error) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  if (error && typeof error === 'object') {
    if (typeof error.message === 'string') {
      return error.message;
    }

    if (typeof error.result === 'string') {
      return error.result;
    }

    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }

  return String(error || 'Unknown error occurred.');
}

// ==================================================
// OFFLINE PC ERROR HELPERS
// ==================================================

function isOfflineError(error) {
  const message = getErrorMessage(error).toLowerCase();

  const offlineIndicators = [
    'agent not connected',
    'agent is not connected',
    'device offline',
    'pc is offline',
    'node offline',
    'not connected',
    'no route to host',
    'connection refused',
    'file explorer connection timed out',
    'could not connect to remote file explorer',
    'remote file explorer initialization timed out',
    'unable to route',
    'failed to connect'
  ];

  return offlineIndicators.some((indicator) =>
    message.includes(indicator)
  );
}

function getPCDeploymentError(error, pcName) {
  if (isOfflineError(error)) {
    return `${pcName} is offline or its MeshCentral agent is not connected. Please turn on the PC and try again.`;
  }

  return getErrorMessage(error);
}

function isValidId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function removeUploadedFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    return;
  }

  try {
    fs.unlinkSync(filePath);
  } catch (error) {
    console.error(
      '[Software] File removal error:',
      getErrorMessage(error)
    );
  }
}

function getInstallerLocalPath(installerPath) {
  if (!installerPath) {
    throw new Error('Installer path is missing.');
  }

  const resolvedPath = path.resolve(
    projectRoot,
    installerPath
  );

  const relativePath = path.relative(
    uploadDirectory,
    resolvedPath
  );

  if (
    relativePath === '..' ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error('Invalid installer path.');
  }

  if (!fs.existsSync(resolvedPath)) {
    throw new Error('Installer file not found on server.');
  }

  if (!fs.statSync(resolvedPath).isFile()) {
    throw new Error('Installer path is not a file.');
  }

  return resolvedPath;
}

function escapePowerShellString(value) {
  return String(value).replace(/'/g, "''");
}

function validateNodeId(nodeId) {
  if (
    typeof nodeId !== 'string' ||
    !nodeId.trim() ||
    !nodeId.trim().startsWith('node//')
  ) {
    throw new Error(
      `Invalid MeshCentral node ID: ${String(nodeId)}`
    );
  }

  return nodeId.trim();
}

function getRequestedBy(req) {
  return (
    req.user?.username ||
    req.user?.name ||
    req.user?.email ||
    'CPCM Admin'
  );
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function throwIfCancelled(ctx) {
  if (ctx?.cancelled) {
    throw new Error('Deployment was cancelled after a timeout.');
  }
}

function withTimeout(promise, timeoutMs, message) {
  let timer;

  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(message));
    }, timeoutMs);
  });

  return Promise.race([
    promise,
    timeoutPromise,
  ]).finally(() => {
    clearTimeout(timer);
  });
}

// Clean optional text fields (install command / silent arguments).
function cleanOptionalText(value, maxLength) {
  if (typeof value !== 'string') {
    return null;
  }

  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLength);

  return cleaned || null;
}

// Silent arguments used for the automatic installation.
function resolveSilentArgs(extension, silentArgs) {
  const custom = cleanOptionalText(silentArgs, 255);

  if (custom) {
    return custom;
  }

  return extension === '.msi' ? '/qn /norestart' : '';
}

// ==================================================
// SOFTWARE DEPLOYMENT NOTIFICATION
// ==================================================

async function saveSoftwareNotification({
  pc,
  software,
  outcome,   // 'installed' | 'copied' | 'install_failed' | 'failed' | 'offline'
  message = ''
}) {
  const name = `${software.software_name} ${software.version}`.trim();

  let title;
  let type;
  let text;

  switch (outcome) {
    case 'installed':
      title = 'Software Installed Successfully';
      type = 'success';
      text = `${name} was successfully installed on ${pc.pc_name}. ${message}`;
      break;

    case 'copied':
      title = 'Software Installer Delivered';
      type = 'success';
      text = `Installer for ${name} was successfully copied to ${pc.pc_name}. ${message}`;
      break;

    case 'install_failed':
      title = 'Software Installation Not Verified';
      type = 'warning';
      text = `Installer for ${name} was copied to ${pc.pc_name}, but installation could not be verified. ${message}`;
      break;

    case 'offline':
      title = 'Software Installation Failed';
      type = 'error';
      text = `Could not deploy ${name} to ${pc.pc_name}. The PC is offline.`;
      break;

    default:
      title = 'Software Installation Failed';
      type = 'error';
      text = `Failed to deploy ${name} to ${pc.pc_name}. ${message}`;
  }

  await safeCreateNotification({
    title,
    message: text.trim(),
    type,
    category: 'Software Deployment',
    pc_id: pc.id,
    pc_name: pc.pc_name,
    ip_address: pc.ip_address || null,
    location: pc.location || null
  });
}

// ==================================================
// DATABASE COLUMNS (added automatically if missing)
// ==================================================

async function ensureSoftwareColumns() {
  const columns = [
    ['install_command', 'VARCHAR(500) NULL'],
    ['silent_args', 'VARCHAR(255) NULL'],
  ];

  try {
    for (const [name, definition] of columns) {
      const [rows] = await db.query(
        'SHOW COLUMNS FROM approved_software LIKE ?',
        [name]
      );

      if (!rows.length) {
        await db.query(
          `ALTER TABLE approved_software ADD COLUMN ${name} ${definition}`
        );

        console.log(
          `[Software] Added column approved_software.${name}`
        );
      }
    }
  } catch (error) {
    console.error(
      '[Software] Column check failed:',
      getErrorMessage(error)
    );
  }
}

const columnsReady = ensureSoftwareColumns();

// ==================================================
// MESHCENTRAL OUTPUT HELPERS
// ==================================================

function extractOutput(value) {
  if (value === null || value === undefined) {
    return '';
  }

  if (typeof value === 'string') {
    return value;
  }

  if (
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return String(value);
  }

  if (Buffer.isBuffer(value)) {
    return value.toString('utf8');
  }

  if (Array.isArray(value)) {
    return value.map(extractOutput).join('\n');
  }

  if (typeof value === 'object') {
    const fields = [
      'stdout',
      'output',
      'result',
      'response',
      'data',
      'message',
    ];

    const parts = [];

    for (const field of fields) {
      if (value[field] !== undefined) {
        parts.push(extractOutput(value[field]));
      }
    }

    if (parts.length) {
      return parts.join('\n');
    }

    return Object.entries(value)
      .map(([key, item]) => {
        return `${key}: ${extractOutput(item)}`;
      })
      .join('\n');
  }

  return String(value);
}

function getCommandOutput(result, nodeId) {
  if (typeof result === 'string') {
    return result;
  }

  if (!result || typeof result !== 'object') {
    return '';
  }

  if (result[nodeId] !== undefined) {
    return extractOutput(result[nodeId]);
  }

  const shortId = nodeId.split('/').pop();

  const matchingKey = Object.keys(result).find((key) => {
    return (
      key === nodeId ||
      (
        key.startsWith('node//') &&
        key.endsWith(shortId)
      )
    );
  });

  if (matchingKey) {
    return extractOutput(result[matchingKey]);
  }

  return extractOutput(result);
}

// ==================================================
// MESHCENTRAL SESSION
// ==================================================

async function createMeshCentralSession() {
  const required = [
    'MESHCENTRAL_URL',
    'MESHCENTRAL_USER',
    'MESHCENTRAL_PASSWORD',
  ];

  const missing = required.filter((key) => {
    return !process.env[key];
  });

  if (missing.length) {
    throw new Error(
      `Missing MeshCentral settings: ${missing.join(', ')}`
    );
  }

  const { Session } = await import('libmeshctrl');

  const session = await Session.create(
    process.env.MESHCENTRAL_URL,
    {
      user: process.env.MESHCENTRAL_USER,
      password: process.env.MESHCENTRAL_PASSWORD,

      ...(process.env.MESHCENTRAL_DOMAIN
        ? {
            domain: process.env.MESHCENTRAL_DOMAIN,
          }
        : {}),
    }
  );

  if (!session) {
    throw new Error('Could not create MeshCentral session.');
  }

  console.log('[Deploy] MeshCentral session connected.');

  return session;
}

// ==================================================
// REMOTE COMMAND HELPER
// ==================================================

async function runRemotePowerShell(
  session,
  nodeId,
  command,
  timeout = COMMAND_TIMEOUT
) {
  nodeId = validateNodeId(nodeId);

  const result = await withTimeout(
    session.run_command(
      [nodeId],
      command,
      { powershell: true },
      timeout
    ),
    timeout + 5000,
    'Remote PowerShell command timed out.'
  );

  return getCommandOutput(result, nodeId);
}

// ==================================================
// REMOTE FILE EXPLORER
// ==================================================

async function closeRemoteFiles(remoteFiles) {
  if (!remoteFiles) {
    return;
  }

  try {
    await Promise.resolve(remoteFiles.close());
  } catch (error) {
    console.warn(
      '[Deploy] File Explorer close warning:',
      getErrorMessage(error)
    );
  }
}

// --------------------------------------------------
// STEP A: CREATE REMOTE FOLDERS (FIRST TIME / AUTO)
// Uses PowerShell on the sub PC, so nested folders
// (C:\CPCM and C:\CPCM\CPCM-Installers) are created
// in one go. If the folders already exist nothing
// is changed.
// --------------------------------------------------

async function ensureRemoteFolderExists(session, nodeId) {
  nodeId = validateNodeId(nodeId);

  console.log(
    `[Deploy] Making sure remote folder exists: ${remoteDirectory}`
  );

  const command = [
    "$ErrorActionPreference = 'Stop'",

    `$root = '${escapePowerShellString(remoteRootDirectory)}'`,
    `$folder = '${escapePowerShellString(remoteDirectory)}'`,

    'try {',

    '  if (-not (Test-Path -LiteralPath $root -PathType Container)) {',
    '    New-Item -ItemType Directory -Path $root -Force | Out-Null',
    '  }',

    '  if (-not (Test-Path -LiteralPath $folder -PathType Container)) {',
    '    New-Item -ItemType Directory -Path $folder -Force | Out-Null',
    "    Write-Output 'CPCM_FOLDER_CREATED'",
    '  }',

    '  if (Test-Path -LiteralPath $folder -PathType Container) {',
    "    Write-Output 'CPCM_FOLDER_READY'",
    '  } else {',
    "    Write-Output 'CPCM_FOLDER_MISSING'",
    '  }',

    '} catch {',
    '  Write-Output ("CPCM_FOLDER_ERROR: " + $_.Exception.Message)',
    '}',
  ].join('\r\n');

  const output = await runRemotePowerShell(
    session,
    nodeId,
    command,
    COMMAND_TIMEOUT
  );

  console.log(
    '[Deploy] Folder check output:',
    output.trim() || '(empty)'
  );

  if (output.includes('CPCM_FOLDER_CREATED')) {
    console.log(
      `[Deploy] Remote folder created: ${remoteDirectory}`
    );
  }

  if (!output.includes('CPCM_FOLDER_READY')) {
    throw new Error(
      `Could not create remote folder ${remoteDirectory}. Output: ${
        output.trim().slice(-500) || '(empty)'
      }`
    );
  }

  console.log(
    `[Deploy] Remote installer folder ready: ${remoteDirectory}`
  );
}

// --------------------------------------------------
// STEP B: CHECK FOLDER THROUGH FILE EXPLORER
// Tries ls first. If the folder is missing it tries
// to create it with mkdir (fallback), then lists again.
// --------------------------------------------------

async function listRemoteFolder(remoteFiles, folderPath) {
  try {
    const entries = await withTimeout(
      remoteFiles.ls(folderPath),
      COMMAND_TIMEOUT,
      'Remote installer folder check timed out.'
    );

    return Array.isArray(entries) ? entries : null;
  } catch (error) {
    console.warn(
      `[Deploy] Could not list ${folderPath}:`,
      getErrorMessage(error)
    );

    return null;
  }
}

async function ensureRemoteFolder(remoteFiles) {
  console.log(
    `[Deploy] Checking installer folder: ${remoteDirectory}`
  );

  let entries = await listRemoteFolder(
    remoteFiles,
    remoteDirectory
  );

  if (entries) {
    console.log(
      `[Deploy] Installer folder found. Files: ${entries.length}`
    );

    return entries;
  }

  // Folder not found -> create it (root first, then sub folder).
  console.log(
    '[Deploy] Installer folder not found. Creating it now...'
  );

  if (typeof remoteFiles.mkdir === 'function') {
    for (const folder of [remoteRootDirectory, remoteDirectory]) {
      try {
        await withTimeout(
          Promise.resolve(remoteFiles.mkdir(folder)),
          COMMAND_TIMEOUT,
          `Creating remote folder timed out: ${folder}`
        );
      } catch (error) {
        // The folder may already exist; that is fine.
        console.warn(
          `[Deploy] mkdir ${folder}:`,
          getErrorMessage(error)
        );
      }
    }
  }

  entries = await listRemoteFolder(
    remoteFiles,
    remoteDirectory
  );

  if (!entries) {
    throw new Error(
      `Installer folder could not be created or accessed: ${remoteDirectory}`
    );
  }

  console.log(
    `[Deploy] Installer folder created. Files: ${entries.length}`
  );

  return entries;
}

// ==================================================
// OPEN REMOTE FILE EXPLORER
// ==================================================

async function openRemoteFileExplorer(session, nodeId) {
  const originalDomain = session._currentDomain;
  let remoteFiles = null;

  try {
    session._currentDomain = null;

    remoteFiles = await withTimeout(
      session.file_explorer(nodeId, true),
      COMMAND_TIMEOUT,
      'MeshCentral File Explorer connection timed out.'
    );
  } finally {
    session._currentDomain = originalDomain;
  }

  if (!remoteFiles) {
    throw new Error('Could not open remote File Explorer.');
  }

  await withTimeout(
    remoteFiles.initialized,
    COMMAND_TIMEOUT,
    'Remote File Explorer initialization timed out.'
  );

  return remoteFiles;
}

// ==================================================
// PREPARE REMOTE FOLDER + UPLOAD INSTALLER
// ==================================================

async function prepareAndUploadInstaller(
  session,
  nodeId,
  installerLocalPath,
  remotePath
) {
  nodeId = validateNodeId(nodeId);

  if (!fs.existsSync(installerLocalPath)) {
    throw new Error('Installer file does not exist on CPCM server.');
  }

  const originalDomain = session._currentDomain;
  let remoteFiles = null;
  let uploadStream = null;
  let step = 'starting';

  try {
    // 1. Create C:\CPCM\CPCM-Installers automatically (first time).
    step = 'creating folder with PowerShell';

    try {
      await ensureRemoteFolderExists(session, nodeId);
    } catch (error) {
      // Not fatal: the File Explorer mkdir fallback below will retry.
      console.warn(
        '[Deploy] PowerShell folder step failed, using File Explorer fallback:',
        getErrorMessage(error)
      );
    }

    // 2. Open File Explorer.
    step = 'opening remote File Explorer';
    console.log('[Deploy] Opening remote File Explorer...');

    remoteFiles = await openRemoteFileExplorer(session, nodeId);

    console.log('[Deploy] Remote File Explorer initialized.');

    // 3. Confirm the folder is visible (creates it again if needed).
    step = 'checking folder in File Explorer';
    await ensureRemoteFolder(remoteFiles);

    console.log('[Deploy] Remote installer folder ready.');

    const fileSize = fs.statSync(installerLocalPath).size;

    console.log('[Deploy] Uploading installer:', remotePath);
    console.log('[Deploy] Installer size:', fileSize);

    step = 'uploading installer file';

    uploadStream = fs.createReadStream(installerLocalPath);

    const result = await withTimeout(
      remoteFiles.upload(uploadStream, remotePath),
      DEPLOYMENT_TIMEOUT,
      'Installer upload timed out.'
    );

    if (!result || result.result !== 'success') {
      throw new Error(
        result?.result || 'MeshCentral installer upload failed.'
      );
    }

    console.log('[Deploy] Installer uploaded successfully.');

    // Best-effort check that the file is really in the remote folder.
    // The upload result above is the real success signal.
    try {
      const fileName = remotePath.split('\\').pop().toLowerCase();

      const entries = await withTimeout(
        remoteFiles.ls(remoteDirectory),
        30000,
        'Remote folder listing timed out.'
      );

      if (Array.isArray(entries)) {
        const found = entries.some((entry) => {
          const name = String(entry?.n || entry?.name || entry || '')
            .toLowerCase();

          return name === fileName;
        });

        console.log(
          found
            ? '[Deploy] Installer file confirmed in remote folder.'
            : '[Deploy] Could not confirm file by listing (upload still reported success).'
        );
      }
    } catch (error) {
      console.warn(
        '[Deploy] Remote listing check skipped:',
        getErrorMessage(error)
      );
    }

    return true;
  } catch (error) {
    throw new Error(
      `Remote installer preparation/upload failed (step: ${step}): ${getErrorMessage(error)}`
    );
  } finally {
    session._currentDomain = originalDomain;

    if (uploadStream && !uploadStream.destroyed) {
      uploadStream.destroy();
    }

    await closeRemoteFiles(remoteFiles);
  }
}

// ==================================================
// INSTALL WORKER SCRIPT (MSI + EXE) WITH REGISTRY VERIFICATION
// ==================================================

function buildWorkerScript(
  installerPath,
  statusPath,
  softwareName,
  softwareVersion,
  installerType,
  silentArgs
) {
  const safeInstaller = escapePowerShellString(installerPath);
  const safeStatus = escapePowerShellString(statusPath);
  const safeName = escapePowerShellString(softwareName);
  const safeVersion = escapePowerShellString(softwareVersion);
  const safeType = escapePowerShellString(installerType);
  const safeArgs = escapePowerShellString(silentArgs || '');

  const logPath = statusPath.replace(/\.json$/i, '.log');
  const safeLog = escapePowerShellString(logPath);

  return [
    "$ErrorActionPreference = 'Stop'",

    `$installer = '${safeInstaller}'`,
    `$statusFile = '${safeStatus}'`,
    `$logFile = '${safeLog}'`,
    `$softwareName = '${safeName}'`,
    `$softwareVersion = '${safeVersion}'`,
    `$installerType = '${safeType}'`,
    `$silentArgs = '${safeArgs}'`,

    '',

    'function Write-Status($state, $exitCode, $errorMessage, $verified, $installedName, $installedVersion) {',

    '  $obj = @{',
    '    state = $state',
    '    exitCode = $exitCode',
    '    error = $errorMessage',
    '    verified = $verified',
    '    installedName = $installedName',
    '    installedVersion = $installedVersion',
    '    updatedAt = (Get-Date).ToString("o")',
    '  }',

    '  $tempFile = "$statusFile.tmp"',
    '  $json = $obj | ConvertTo-Json -Compress',
    '  [System.IO.File]::WriteAllText($tempFile, $json, [System.Text.Encoding]::ASCII)',
    '  Move-Item -LiteralPath $tempFile -Destination $statusFile -Force',
    '}',

    '',

    'function Find-InstalledSoftware {',

    '  $registryPaths = @(',
    "    'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',",
    "    'HKLM:\\Software\\Wow6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',",
    "    'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'",
    '  )',

    '  $matches = foreach ($registryPath in $registryPaths) {',

    '    Get-ItemProperty -Path $registryPath -ErrorAction SilentlyContinue |',

    '      Where-Object {',
    '        $_.DisplayName -and',
    '        $_.DisplayName.IndexOf($softwareName, [StringComparison]::OrdinalIgnoreCase) -ge 0',
    '      }',
    '  }',

    '  foreach ($app in $matches) {',

    '    $installedVersion = [string]$app.DisplayVersion',

    '    if (',
    '      $installedVersion -eq $softwareVersion -or',
    '      $installedVersion.StartsWith($softwareVersion + ".")',
    '    ) {',
    '      return $app',
    '    }',
    '  }',

    '  return $null',
    '}',

    '',

    'try {',

    "  Write-Status 'Running' $null $null $false $null $null",

    '  if (-not (Test-Path -LiteralPath $installer -PathType Leaf)) {',
    '    throw "Installer file not found: $installer"',
    '  }',

    "  if ($installerType -eq 'msi') {",

    "    $arguments = '/i \"' + $installer + '\" ' + $silentArgs + ' /L*v \"' + $logFile + '\"'",

    "    $process = Start-Process -FilePath 'msiexec.exe' -ArgumentList $arguments -Wait -PassThru",

    '  } elseif ($silentArgs) {',

    '    $process = Start-Process -FilePath $installer -ArgumentList $silentArgs -Wait -PassThru',

    '  } else {',

    '    $process = Start-Process -FilePath $installer -Wait -PassThru',

    '  }',

    '  $exitCode = [int]$process.ExitCode',

    '  if ($exitCode -notin @(0, 3010, 1641)) {',

    '    $errorMessage = "Installer returned exit code: $exitCode"',

    "    Write-Status 'Failed' $exitCode $errorMessage $false $null $null",

    '    exit',
    '  }',

    '  # Allow the installer to finish registry updates.',

    '  $installedApp = $null',

    '  for ($attempt = 1; $attempt -le 15; $attempt++) {',

    '    $installedApp = Find-InstalledSoftware',

    '    if ($installedApp) {',
    '      break',
    '    }',

    '    Start-Sleep -Seconds 2',
    '  }',

    '  if ($installedApp) {',

    "    Write-Status 'Completed' $exitCode $null $true $installedApp.DisplayName $installedApp.DisplayVersion",

    '  } else {',

    '    $errorMessage = "Installer completed, but software name/version could not be verified in Windows Uninstall Registry. Expected: $softwareName $softwareVersion"',

    "    Write-Status 'Failed' $exitCode $errorMessage $false $null $null",

    '  }',

    '}',

    'catch {',

    '  $errorMessage = $_.Exception.Message',

    "  Write-Status 'Failed' 9999 $errorMessage $false $null $null",

    '}',

  ].join('\r\n');
}

// ==================================================
// INSTALL STATUS PARSER
// ==================================================

function parseInstallStatus(output) {
  const text = String(output || '');

  const match = text.match(
    /\{[\s\S]*?"state"\s*:\s*"[^"]+"[\s\S]*?\}/i
  );

  if (!match) {
    return null;
  }

  try {
    const status = JSON.parse(match[0]);

    if (
      !status ||
      typeof status.state !== 'string'
    ) {
      return null;
    }

    return status;
  } catch {
    return null;
  }
}

// ==================================================
// SILENT INSTALLATION + REAL STATUS VERIFICATION
// ==================================================

async function installPackage(
  session,
  nodeId,
  installerFilename,
  software,
  extension,
  ctx
) {
  nodeId = validateNodeId(nodeId);

  const runId = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

  const remotePath =
    `${remoteDirectory}\\${installerFilename}`;

  const workerPath =
    `${remoteDirectory}\\CPCM-Install-${runId}.ps1`;

  const statusPath =
    `${remoteDirectory}\\CPCM-Install-${runId}.json`;

  const installerType = extension === '.msi' ? 'msi' : 'exe';

  const silentArgs = resolveSilentArgs(
    extension,
    software.silent_args
  );

  const workerScript = buildWorkerScript(
    remotePath,
    statusPath,
    software.software_name,
    software.version,
    installerType,
    silentArgs
  );

  const workerBase64 = Buffer.from(
    workerScript,
    'utf8'
  ).toString('base64');

  // --------------------------------------------------
  // Worker launch
  // --------------------------------------------------

  const launchCommand = [
    "$ErrorActionPreference = 'Stop'",

    `$workerPath = '${escapePowerShellString(workerPath)}'`,

    `$bytes = [Convert]::FromBase64String('${workerBase64}')`,

    '[System.IO.File]::WriteAllBytes($workerPath, $bytes)',

    "$psArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', $workerPath)",

    "Start-Process -FilePath 'powershell.exe' -ArgumentList $psArgs -WindowStyle Hidden",

    "Write-Output 'CPCM_WORKER_STARTED'",
  ].join('\r\n');

  const readCommand = [
    `$statusFile = '${escapePowerShellString(statusPath)}'`,

    'if (Test-Path -LiteralPath $statusFile) {',

    '  Get-Content -LiteralPath $statusFile -Raw',

    '} else {',

    "  Write-Output 'CPCM_STATUS_MISSING'",

    '}',
  ].join('\r\n');

  const cleanupCommand = [
    `Remove-Item -LiteralPath '${escapePowerShellString(workerPath)}' -Force -ErrorAction SilentlyContinue`,

    `Remove-Item -LiteralPath '${escapePowerShellString(statusPath)}' -Force -ErrorAction SilentlyContinue`,

    `Remove-Item -LiteralPath '${escapePowerShellString(statusPath)}.tmp' -Force -ErrorAction SilentlyContinue`,
  ].join('\r\n');

  let finalStatus = null;

  try {
    throwIfCancelled(ctx);

    console.log(
      `[Deploy] Starting ${installerType.toUpperCase()} installation on ${nodeId}`
    );

    // 1. Start background worker

    const launchOutput = await runRemotePowerShell(
      session,
      nodeId,
      launchCommand,
      COMMAND_TIMEOUT
    );

    console.log(
      '[Deploy] Worker launch output:',
      launchOutput
    );

    if (!launchOutput.includes('CPCM_WORKER_STARTED')) {
      throw new Error(
        `Could not start installer worker. Output: ${
          launchOutput.slice(-1000) || '(empty)'
        }`
      );
    }

    console.log('[Deploy] Background installer started.');

    // 2. Poll installation status

    const startedAt = Date.now();
    const deadline = startedAt + INSTALL_TIMEOUT;

    let lastState = null;
    let failures = 0;

    while (Date.now() < deadline) {
      throwIfCancelled(ctx);

      await delay(INSTALL_POLL_INTERVAL);

      throwIfCancelled(ctx);

      let output = '';

      try {
        output = await runRemotePowerShell(
          session,
          nodeId,
          readCommand,
          POLL_COMMAND_TIMEOUT
        );

        failures = 0;
      } catch (error) {
        failures += 1;

        console.warn(
          `[Deploy] Status check failed (${failures}/${MAX_POLL_FAILURES}):`,
          getErrorMessage(error)
        );

        if (failures >= MAX_POLL_FAILURES) {
          throw new Error(
            `Lost contact with the remote PC during installation: ${getErrorMessage(error)}`
          );
        }

        continue;
      }

      const status = parseInstallStatus(output);

      if (!status) {
        if (
          output.includes('CPCM_STATUS_MISSING') &&
          lastState === null &&
          Date.now() - startedAt > WORKER_START_GRACE
        ) {
          throw new Error(
            'Installer worker did not create its status file.'
          );
        }

        continue;
      }

      if (status.state !== lastState) {
        lastState = status.state;

        console.log(
          `[Deploy] ${nodeId} installation state: ${status.state}`
        );
      }

      if (
        status.state === 'Completed' ||
        status.state === 'Failed'
      ) {
        finalStatus = status;
        break;
      }
    }

    if (!finalStatus) {
      throw new Error(
        'Installation did not finish before the timeout.'
      );
    }
  } finally {
    // 3. Cleanup remote temporary files

    try {
      await runRemotePowerShell(
        session,
        nodeId,
        cleanupCommand,
        POLL_COMMAND_TIMEOUT
      );
    } catch (error) {
      console.warn(
        '[Deploy] Remote cleanup warning:',
        getErrorMessage(error)
      );
    }
  }

  // 4. Final installation verification

  const exitCode = Number(finalStatus.exitCode);

  console.log(
    '[Deploy] Final install result:',
    JSON.stringify(finalStatus)
  );

  const acceptedExitCodes = [0, 3010, 1641];

  if (
    finalStatus.state === 'Completed' &&
    acceptedExitCodes.includes(exitCode) &&
    finalStatus.verified === true &&
    finalStatus.installedName &&
    finalStatus.installedVersion
  ) {
    const message =
      `Installed and verified: ${finalStatus.installedName} ` +
      `Version ${finalStatus.installedVersion}.` +
      (
        exitCode === 3010
          ? ' Restart required.'
          : exitCode === 1641
            ? ' Installer initiated a restart.'
            : ''
      );

    console.log(`[Deploy] VERIFIED SUCCESS: ${nodeId}`);

    return {
      success: true,
      exitCode,
      message,
      verified: true,
      installedName: finalStatus.installedName,
      installedVersion: finalStatus.installedVersion,
    };
  }

  throw new Error(
    finalStatus.error ||
    'Installation could not be verified on the remote PC.'
  );
}

// ==================================================
// DEPLOY SOFTWARE TO ONE PC
// ==================================================

async function deployToPC(
  session,
  pc,
  software,
  ctx,
  onCopied
) {
  const nodeId = validateNodeId(pc.meshcentral_node_id);

  if (activeDeploymentNodes.has(nodeId)) {
    throw new Error(
      `Another software deployment is already running on ${pc.pc_name}.`
    );
  }

  activeDeploymentNodes.add(nodeId);

  try {
    const extension = path
      .extname(software.installer_filename)
      .toLowerCase();

    const localPath = getInstallerLocalPath(software.installer_path);

    const safeFilename = path
      .basename(software.installer_filename)
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    const remotePath = `${remoteDirectory}\\${safeFilename}`;

    // Step 1: auto-create C:\CPCM\CPCM-Installers (if missing)
    // and copy the installer.

    throwIfCancelled(ctx);

    await prepareAndUploadInstaller(
      session,
      nodeId,
      localPath,
      remotePath
    );

    // Step 2: copy finished -> mark SUCCESS immediately.

    const copiedMessage =
      `Installer copied to ${remotePath} on ${pc.pc_name}.`;

    await onCopied(copiedMessage);

    // Step 3 (optional): silent install. Never turns Success into Failed.
    // installStatus tells the notification code what really happened:
    //   'copied'         -> installer copied only
    //   'installed'      -> installed and verified
    //   'install_failed' -> copied, but install not verified

    if (!AUTO_INSTALL_MSI) {
      return {
        success: true,
        installStatus: 'copied',
        message: copiedMessage,
      };
    }

    if (!['.msi', '.exe'].includes(extension)) {
      return {
        success: true,
        installStatus: 'copied',
        message: `${copiedMessage} Auto-install skipped (unsupported file type).`,
      };
    }

    try {
      throwIfCancelled(ctx);

      const result = await installPackage(
        session,
        nodeId,
        safeFilename,
        software,
        extension,
        ctx
      );

      return {
        success: true,
        installStatus: 'installed',
        message: `${copiedMessage} ${result.message}`.slice(0, 1000),
      };
    } catch (error) {
      return {
        success: true,
        installStatus: 'install_failed',
        message:
          `${copiedMessage} Install not verified: ${getErrorMessage(error)}`
            .slice(0, 1000),
      };
    }
  } finally {
    activeDeploymentNodes.delete(nodeId);
  }
}

// ==================================================
// BACKGROUND DEPLOYMENT RUNNER
// ==================================================

async function runDeployment({ requestId, pcs, software, targetIds }) {
  let session = null;

  if (!pcs || pcs.length === 0) {
    console.log(
      `[Deploy] Request ${requestId}: No online PCs to deploy.`
    );
    return;
  }

  try {
    // Create one MeshCentral session for online PCs only.
    session = await createMeshCentralSession();

    for (const pc of pcs) {
      const targetId = targetIds.get(pc.id);
      const ctx = { cancelled: false };
      let markedSuccess = false;

      try {
        // Check current PC status again before connecting.
        const [currentPC] = await db.query(
          `SELECT status
           FROM pcs
           WHERE id = ?`,
          [pc.id]
        );

        if (
          !currentPC.length ||
          String(currentPC[0].status).toLowerCase() !== 'online'
        ) {
          throw new Error(
            'PC is offline. Please turn on the PC and try again.'
          );
        }

        await db.query(
          `UPDATE software_install_targets
           SET status = 'In Progress',
               message = ?,
               started_at = NOW(),
               completed_at = NULL
           WHERE id = ?`,
          [
            'PC is online. Connecting to MeshCentral and copying installer.',
            targetId
          ]
        );

        console.log('');
        console.log('========================================');
        console.log(`[Deploy] PC: ${pc.pc_name}`);
        console.log(`[Deploy] Software: ${software.software_name}`);
        console.log('========================================');

        const onCopied = async (message) => {
          await db.query(
            `UPDATE software_install_targets
             SET status = 'Success',
                 message = ?,
                 completed_at = NOW()
             WHERE id = ?`,
            [message.slice(0, 1000), targetId]
          );

          markedSuccess = true;
        };

        let result;

        try {
          result = await withTimeout(
            deployToPC(session, pc, software, ctx, onCopied),
            DEPLOYMENT_TIMEOUT,
            'Deployment timed out. Check MeshCentral connectivity and remote PC.'
          );
        } catch (error) {
          ctx.cancelled = true;
          throw error;
        }

        await db.query(
          `UPDATE software_install_targets
           SET status = 'Success',
               message = ?
           WHERE id = ?`,
          [result.message.slice(0, 1000), targetId]
        );

        console.log(`[Deploy] SUCCESS: ${pc.pc_name}`);

        // SUCCESS NOTIFICATION (installed / copied / not verified)
        await saveSoftwareNotification({
          pc,
          software,
          outcome: result.installStatus || 'copied',
          message: result.message
        });

      } catch (error) {
        const message = getPCDeploymentError(error, pc.pc_name);

        console.error(
          `[Deploy] FAILED: ${pc.pc_name}`,
          message
        );

        try {
          if (markedSuccess) {
            // Installer was copied successfully.
            // Keep Success if only the optional installation step failed.
            await db.query(
              `UPDATE software_install_targets
               SET status = 'Success',
                   message = ?
               WHERE id = ?`,
              [
                `Installer copied. Later step failed: ${message}`.slice(0, 1000),
                targetId
              ]
            );

            await saveSoftwareNotification({
              pc,
              software,
              outcome: 'install_failed',
              message
            });
          } else {
            await db.query(
              `UPDATE software_install_targets
               SET status = 'Failed',
                   message = ?,
                   completed_at = NOW()
               WHERE id = ?`,
              [message.slice(0, 1000), targetId]
            );

            // FAILURE NOTIFICATION
            await saveSoftwareNotification({
              pc,
              software,
              outcome: 'failed',
              message
            });
          }
        } catch (updateError) {
          console.error(
            '[Deploy] Failed to update target:',
            getErrorMessage(updateError)
          );
        }
      }
    }

    console.log(`[Deploy] Request ${requestId} completed.`);

  } catch (error) {
    const message = getErrorMessage(error);

    console.error('[Deploy] Deployment error:', message);

    try {
      await db.query(
        `UPDATE software_install_targets
         SET status = 'Failed',
             message = ?,
             completed_at = NOW()
         WHERE request_id = ?
           AND status IN ('Pending', 'In Progress')`,
        [
          `Deployment could not continue: ${message}`.slice(0, 1000),
          requestId
        ]
      );

      // Only reached when the MeshCentral session could not be created,
      // so every online PC is still waiting. Notify each one.
      for (const pc of pcs) {
        await saveSoftwareNotification({
          pc,
          software,
          outcome: 'failed',
          message: `Deployment could not continue: ${message}`
        });
      }
    } catch (updateError) {
      console.error(
        '[Deploy] Failed to update pending targets:',
        getErrorMessage(updateError)
      );
    }

  } finally {
    if (session) {
      try {
        await session.close();
        console.log('[Deploy] MeshCentral session closed.');
      } catch (error) {
        console.error(
          '[Deploy] Session close error:',
          getErrorMessage(error)
        );
      }
    }
  }
}

// ==================================================
// INTERRUPTED DEPLOYMENT CLEANUP
// ==================================================

async function markInterruptedDeployments() {
  try {
    const [result] = await db.query(
      `UPDATE software_install_targets
       SET
         status = 'Failed',
         message = ?,
         completed_at = NOW()
       WHERE status IN ('Pending', 'In Progress')`,
      [
        'Interrupted: server restarted before installation finished.',
      ]
    );

    if (result.affectedRows) {
      console.warn(
        `[Deploy] ${result.affectedRows} interrupted deployment(s) updated.`
      );
    }
  } catch (error) {
    console.error(
      '[Deploy] Interrupted deployment cleanup error:',
      getErrorMessage(error)
    );
  }
}

markInterruptedDeployments();

// ==================================================
// GET EXISTING INSTALLER FILES FROM SUB PC
// GET /api/software/remote-installers/:pcId
// If the folder does not exist yet (first time),
// it is created automatically and an empty list
// is returned.
// ==================================================

router.get(
  '/remote-installers/:pcId',
  authenticateToken,
  async (req, res) => {
    let session = null;
    let remoteFiles = null;

    try {
      const pcId = Number(req.params.pcId);

      if (!isValidId(pcId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid PC ID.'
        });
      }

      // Get selected PC from database.
      const [pcs] = await db.query(
        `SELECT
            id,
            pc_name,
            meshcentral_node_id
         FROM pcs
         WHERE id = ?`,
        [pcId]
      );

      if (!pcs.length) {
        return res.status(404).json({
          success: false,
          message: 'PC not found.'
        });
      }

      const pc = pcs[0];

      const nodeId = validateNodeId(
        pc.meshcentral_node_id
      );

      // Connect to MeshCentral.
      session = await createMeshCentralSession();

      // Create the remote folders first if they do not exist.
      await ensureRemoteFolderExists(session, nodeId);

      remoteFiles = await openRemoteFileExplorer(session, nodeId);

      // Read the folder (creates it again only if still missing).
      const entries = await ensureRemoteFolder(remoteFiles);

      const installerFiles = entries
        .filter((entry) => {
          const name = String(
            entry?.n || entry?.name || ''
          );

          const extension = path
            .extname(name)
            .toLowerCase();

          return (
            !entry?.t &&
            ['.msi', '.exe'].includes(extension)
          );
        })
        .map((entry) => {
          const name = String(
            entry?.n || entry?.name || ''
          );

          return {
            name,
            extension: path
              .extname(name)
              .toLowerCase(),
            size: Number(
              entry?.s || entry?.size || 0
            ),
            path: `${remoteDirectory}\\${name}`
          };
        });

      return res.json({
        success: true,
        pc: {
          id: pc.id,
          name: pc.pc_name
        },
        folder: remoteDirectory,
        total: installerFiles.length,
        files: installerFiles
      });

    } catch (error) {
      console.error(
        '[Software] Remote installer listing error:',
        getErrorMessage(error)
      );

      return res.status(500).json({
        success: false,
        message: 'Failed to load installer files from Sub PC.',
        error: getErrorMessage(error)
      });

    } finally {
      await closeRemoteFiles(remoteFiles);

      if (session) {
        try {
          await session.close();
        } catch (error) {
          console.warn(
            '[Software] Session close warning:',
            getErrorMessage(error)
          );
        }
      }
    }
  }
);

// ==================================================
// SOFTWARE PACKAGES
// ==================================================

// GET /api/software/packages  (approved packages)

router.get('/packages', async (_req, res) => {
  try {
    await columnsReady;

    const [packages] = await db.query(
      `SELECT
         id,
         software_name,
         version,
         description,
         installer_filename,
         installer_path,
         install_command,
         silent_args
       FROM approved_software
       WHERE approved = 1
       ORDER BY software_name ASC`
    );

    res.json(packages);
  } catch (error) {
    console.error(
      '[Software] Packages error:',
      getErrorMessage(error)
    );

    res.status(500).json({
      success: false,
      message: 'Failed to load approved software.',
    });
  }
});

// POST /api/software/packages  (upload, waits for approval)

router.post(
  '/packages',
  authenticateToken,
  installerUpload.single('installer'),

  async (req, res) => {
    let connection;
    let savedFilePath = req.file?.path;

    try {
      await columnsReady;

      const softwareName =
        req.body.software_name?.trim();

      const version =
        req.body.version?.trim();

      const description =
        req.body.description?.trim() || '';

      const installCommand = cleanOptionalText(
        req.body.install_command,
        500
      );

      const silentArgs = cleanOptionalText(
        req.body.silent_args,
        255
      );

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Please select an installer file.',
        });
      }

      if (!softwareName || !version) {
        removeUploadedFile(savedFilePath);
        savedFilePath = null;

        return res.status(400).json({
          success: false,
          message: 'Software name and version are required.',
        });
      }

      const installerPath = path.relative(
        projectRoot,
        req.file.path
      ).split(path.sep).join('/');

      connection = await db.getConnection();

      const [result] = await connection.query(
        `INSERT INTO approved_software
         (
           software_name,
           version,
           description,
           installer_filename,
           installer_path,
           install_command,
           silent_args,
           approved
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          softwareName,
          version,
          description,
          req.file.filename,
          installerPath,
          installCommand,
          silentArgs,
        ]
      );

      savedFilePath = null;

      res.status(201).json({
        success: true,
        message: 'Software uploaded. Admin approval is required.',

        software: {
          id: result.insertId,
          software_name: softwareName,
          version,
          description,
          installer_filename: req.file.filename,
          installer_path: installerPath,
          install_command: installCommand,
          silent_args: silentArgs,
          approved: 0,
        },
      });
    } catch (error) {
      removeUploadedFile(savedFilePath);

      console.error(
        '[Software] Upload error:',
        getErrorMessage(error)
      );

      res.status(500).json({
        success: false,
        message: 'Failed to save software.',
        error: getErrorMessage(error),
      });
    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);

// GET /api/software/pending

router.get(
  '/pending',
  authenticateToken,

  async (_req, res) => {
    try {
      await columnsReady;

      const [packages] = await db.query(
        `SELECT
           id,
           software_name,
           version,
           description,
           installer_filename,
           installer_path,
           install_command,
           silent_args,
           approved
         FROM approved_software
         WHERE approved = 0
         ORDER BY id DESC`
      );

      res.json({
        success: true,
        total: packages.length,
        packages,
      });
    } catch (error) {
      console.error(
        '[Software] Pending error:',
        getErrorMessage(error)
      );

      res.status(500).json({
        success: false,
        message: 'Failed to load pending software.',
      });
    }
  }
);

// PUT /api/software/packages/:id  (edit details)

router.put(
  '/packages/:id',
  authenticateToken,

  async (req, res) => {
    try {
      await columnsReady;

      const id = Number(req.params.id);

      if (!isValidId(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid software ID.',
        });
      }

      const softwareName =
        req.body.software_name?.trim();

      const version =
        req.body.version?.trim();

      if (!softwareName || !version) {
        return res.status(400).json({
          success: false,
          message: 'Software name and version are required.',
        });
      }

      const [result] = await db.query(
        `UPDATE approved_software
         SET
           software_name = ?,
           version = ?,
           description = ?,
           install_command = ?,
           silent_args = ?
         WHERE id = ?`,
        [
          softwareName,
          version,
          req.body.description?.trim() || '',
          cleanOptionalText(req.body.install_command, 500),
          cleanOptionalText(req.body.silent_args, 255),
          id,
        ]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Software package not found.',
        });
      }

      res.json({
        success: true,
        message: 'Software package updated successfully.',
        software_id: id,
      });
    } catch (error) {
      console.error(
        '[Software] Update error:',
        getErrorMessage(error)
      );

      res.status(500).json({
        success: false,
        message: 'Failed to update software package.',
      });
    }
  }
);

// PUT /api/software/packages/:id/approve

router.put(
  '/packages/:id/approve',
  authenticateToken,

  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!isValidId(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid software ID.',
        });
      }

      const [result] = await db.query(
        `UPDATE approved_software
         SET approved = 1
         WHERE id = ? AND approved = 0`,
        [id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Pending software not found.',
        });
      }

      res.json({
        success: true,
        message: 'Software approved successfully.',
        software_id: id,
      });
    } catch (error) {
      console.error(
        '[Software] Approval error:',
        getErrorMessage(error)
      );

      res.status(500).json({
        success: false,
        message: 'Failed to approve software.',
      });
    }
  }
);

// DELETE /api/software/packages/:id  (approved package)

router.delete(
  '/packages/:id',
  authenticateToken,

  async (req, res) => {
    const id = Number(req.params.id);

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid software ID.',
      });
    }

    try {
      const [packages] = await db.query(
        `SELECT id, installer_path
         FROM approved_software
         WHERE id = ? AND approved = 1`,
        [id]
      );

      if (!packages.length) {
        return res.status(404).json({
          success: false,
          message: 'Approved software package not found.',
        });
      }

      const [history] = await db.query(
        `SELECT COUNT(*) AS total
         FROM software_install_requests
         WHERE software_id = ?`,
        [id]
      );

      if (Number(history[0].total) > 0) {
        return res.status(409).json({
          success: false,
          message: 'Cannot delete this package because installation history exists. Delete its history records first.',
        });
      }

      const [result] = await db.query(
        `DELETE FROM approved_software
         WHERE id = ? AND approved = 1`,
        [id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Approved software package not found.',
        });
      }

      try {
        const installerPath = getInstallerLocalPath(
          packages[0].installer_path
        );

        removeUploadedFile(installerPath);
      } catch (error) {
        console.warn(
          '[Software] Installer cleanup skipped:',
          getErrorMessage(error)
        );
      }

      res.json({
        success: true,
        message: 'Software package deleted successfully.',
        software_id: id,
      });
    } catch (error) {
      console.error(
        '[Software] Delete package error:',
        getErrorMessage(error)
      );

      res.status(500).json({
        success: false,
        message: 'Failed to delete software package.',
      });
    }
  }
);

// DELETE /api/software/packages/:id/reject  (pending package)

router.delete(
  '/packages/:id/reject',
  authenticateToken,

  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!isValidId(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid software ID.',
        });
      }

      const [rows] = await db.query(
        `SELECT installer_path
         FROM approved_software
         WHERE id = ? AND approved = 0`,
        [id]
      );

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: 'Pending software not found.',
        });
      }

      let installerPath = null;

      try {
        installerPath = getInstallerLocalPath(
          rows[0].installer_path
        );
      } catch (error) {
        console.warn(
          '[Software] File cleanup skipped:',
          getErrorMessage(error)
        );
      }

      const [result] = await db.query(
        `DELETE FROM approved_software
         WHERE id = ? AND approved = 0`,
        [id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: 'Pending software not found.',
        });
      }

      removeUploadedFile(installerPath);

      res.json({
        success: true,
        message: 'Software rejected and removed successfully.',
        software_id: id,
      });
    } catch (error) {
      console.error(
        '[Software] Reject error:',
        getErrorMessage(error)
      );

      res.status(500).json({
        success: false,
        message: 'Failed to reject software.',
      });
    }
  }
);

// ==================================================
// INSTALLATION HISTORY
// ==================================================

// GET /api/software/requests

router.get('/requests', async (_req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
         t.id AS target_id,
         r.id AS request_id,
         s.software_name,
         s.version,
         t.pc_id,
         t.pc_name,
         t.status,
         t.message,
         r.requested_at,
         t.started_at,
         t.completed_at
       FROM software_install_targets t
       JOIN software_install_requests r
         ON r.id = t.request_id
       JOIN approved_software s
         ON s.id = r.software_id
       ORDER BY r.requested_at DESC, t.id DESC`
    );

    res.json(rows);
  } catch (error) {
    console.error(
      '[Software] History error:',
      getErrorMessage(error)
    );

    res.status(500).json({
      success: false,
      message: 'Failed to load installation history.',
    });
  }
});

// DELETE /api/software/requests/:targetId

router.delete(
  '/requests/:targetId',
  authenticateToken,

  async (req, res) => {
    const targetId = Number(req.params.targetId);

    if (!isValidId(targetId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid installation history ID.',
      });
    }

    let connection;

    try {
      connection = await db.getConnection();

      await connection.beginTransaction();

      const [targets] = await connection.query(
        `SELECT request_id
         FROM software_install_targets
         WHERE id = ?
         FOR UPDATE`,
        [targetId]
      );

      if (!targets.length) {
        await connection.rollback();

        return res.status(404).json({
          success: false,
          message: 'Installation history record not found.',
        });
      }

      const requestId = targets[0].request_id;

      await connection.query(
        `DELETE FROM software_install_targets
         WHERE id = ?`,
        [targetId]
      );

      const [remaining] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM software_install_targets
         WHERE request_id = ?`,
        [requestId]
      );

      if (Number(remaining[0].total) === 0) {
        await connection.query(
          `DELETE FROM software_install_requests
           WHERE id = ?`,
          [requestId]
        );
      }

      await connection.commit();

      res.json({
        success: true,
        message: 'Installation history deleted successfully.',
        target_id: targetId,
      });
    } catch (error) {
      if (connection) {
        try {
          await connection.rollback();
        } catch {}
      }

      console.error(
        '[Software] Delete history error:',
        getErrorMessage(error)
      );

      res.status(500).json({
        success: false,
        message: 'Failed to delete installation history.',
      });
    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);

// ==================================================
// SOFTWARE DEPLOYMENT
// ==================================================

// POST /api/software/requests
// Creates history for all selected PCs.
// Deploys only to online PCs.
// Responds immediately (202) and deploys in the background.

router.post(
  '/requests',
  authenticateToken,

  async (req, res) => {
    const softwareId = Number(req.body.software_id);

    const requestedPcIds = Array.isArray(req.body.pc_ids)
      ? req.body.pc_ids
      : [];

    const validPcIds = requestedPcIds
      .map(Number)
      .filter(isValidId);

    const pcIds = [...new Set(validPcIds)];

    if (
      !isValidId(softwareId) ||
      pcIds.length === 0 ||
      validPcIds.length !== requestedPcIds.length
    ) {
      return res.status(400).json({
        success: false,
        message: 'A valid software_id and pc_ids are required.',
      });
    }

    let connection;

    try {
      await columnsReady;

      connection = await db.getConnection();

      await connection.beginTransaction();

      // 1. Get approved software.

      const [softwareRows] = await connection.query(
        `SELECT
           id,
           software_name,
           version,
           installer_filename,
           installer_path,
           install_command,
           silent_args
         FROM approved_software
         WHERE id = ? AND approved = 1`,
        [softwareId]
      );

      if (!softwareRows.length) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: 'Software does not exist or is not approved.',
        });
      }

      const software = softwareRows[0];

      // Check installer on CPCM server.

      try {
        getInstallerLocalPath(software.installer_path);
      } catch (error) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: getErrorMessage(error),
        });
      }

      // 2. Get selected PCs (ip_address + location are needed
      //    for the notification details).

      const placeholders = pcIds.map(() => '?').join(', ');

      const [pcs] = await connection.query(
  `SELECT
     id,
     pc_name,
     ip_address,
     assigned_table AS location,
     meshcentral_node_id,
     status
   FROM pcs
   WHERE id IN (${placeholders})`,
  pcIds
);

      if (pcs.length !== pcIds.length) {
        await connection.rollback();

        return res.status(400).json({
          success: false,
          message: 'One or more selected PCs do not exist.',
        });
      }

      // 3. Separate online and offline PCs.

      const onlinePCs = [];
      const offlinePCs = [];

      for (const pc of pcs) {
        const isOnline =
          String(pc.status || '').toLowerCase() === 'online';

        if (isOnline) {
          try {
            validateNodeId(pc.meshcentral_node_id);
          } catch (error) {
            await connection.rollback();

            return res.status(400).json({
              success: false,
              message: `${pc.pc_name}: ${getErrorMessage(error)}`,
            });
          }

          onlinePCs.push(pc);
        } else {
          offlinePCs.push(pc);
        }
      }

      // 4. Create installation request.

      const [requestResult] = await connection.query(
        `INSERT INTO software_install_requests
         (software_id, requested_at, requested_by)
         VALUES (?, NOW(), ?)`,
        [softwareId, getRequestedBy(req)]
      );

      const requestId = requestResult.insertId;

      const targetIds = new Map();

      // 5. Create history records for every selected PC.
      // Offline PCs are immediately marked as Failed.

      for (const pc of pcs) {
        const isOnline =
          String(pc.status || '').toLowerCase() === 'online';

        const initialStatus = isOnline
          ? 'Pending'
          : 'Failed';

        const initialMessage = isOnline
          ? 'PC is online. Waiting for deployment.'
          : 'PC is offline. Please turn on the PC and try again.';

        const [targetResult] = await connection.query(
          `INSERT INTO software_install_targets
           (
             request_id,
             pc_id,
             pc_name,
             status,
             message,
             completed_at
           )
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            requestId,
            pc.id,
            pc.pc_name,
            initialStatus,
            initialMessage,
            isOnline ? null : new Date()
          ]
        );

        targetIds.set(pc.id, targetResult.insertId);
      }

      // 6. Commit database transaction.

      await connection.commit();

      connection.release();
      connection = null;

      // 7. Respond to frontend.

      res.status(202).json({
        success: true,

        message:
          `Installation request submitted. ` +
          `${onlinePCs.length} PC(s) online, ` +
          `${offlinePCs.length} PC(s) offline.`,

        request_id: requestId,

        software_name: software.software_name,

        total_targets: pcs.length,

        online_targets: onlinePCs.length,

        offline_targets: offlinePCs.length,

        offline_pcs: offlinePCs.map((pc) => pc.pc_name)
      });

      // Notifications for offline PCs (already marked Failed).
      for (const pc of offlinePCs) {
        saveSoftwareNotification({
          pc,
          software,
          outcome: 'offline'
        }).catch(() => {});
      }

      // 8. Deploy only to online PCs.
      // Never create a MeshCentral session for an all-offline request.

      if (onlinePCs.length > 0) {
        runDeployment({
          requestId,
          pcs: onlinePCs,
          software,
          targetIds
        }).catch((error) => {
          console.error(
            '[Deploy] Background deployment crashed:',
            getErrorMessage(error)
          );
        });
      } else {
        console.log(
          `[Deploy] Request ${requestId}: All selected PCs are offline.`
        );
      }

    } catch (error) {
      const message = getErrorMessage(error);

      console.error(
        '[Software] Deployment request error:',
        message
      );

      if (connection) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          console.error(
            '[Software] Rollback error:',
            getErrorMessage(rollbackError)
          );
        }
      }

      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message: 'Software deployment failed.',
          error: message,
        });
      }

    } finally {
      if (connection) {
        connection.release();
      }
    }
  }
);

// ==================================================
// MULTER ERROR HANDLING
// ==================================================

router.use((error, _req, res, next) => {
  const message = getErrorMessage(error);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,

      message: error.code === 'LIMIT_FILE_SIZE'
        ? 'Installer file exceeds the 500 MB upload limit.'
        : message,
    });
  }

  if (message.includes('installer files are allowed')) {
    return res.status(400).json({
      success: false,
      message,
    });
  }

  next(error);
});

// ==================================================
// EXPORT
// ==================================================

module.exports = router;