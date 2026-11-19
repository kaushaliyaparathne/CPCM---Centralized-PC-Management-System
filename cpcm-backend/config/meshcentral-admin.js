
const { spawn } = require('child_process');
const path = require('path');

const DEFAULT_MESHCTRL_PATH =
    'C:\\Program Files\\Open Source\\MeshCentral\\node_modules\\meshcentral\\meshctrl.js';

function getWebSocketUrl(value) {
    if (!value) {
        throw new Error('MESHCENTRAL_URL is missing.');
    }

    const url = value.trim();

    if (url.startsWith('https://')) {
        return url.replace(/^https:/i, 'wss:');
    }

    if (url.startsWith('http://')) {
        return url.replace(/^http:/i, 'ws:');
    }

    if (url.startsWith('wss://') || url.startsWith('ws://')) {
        return url;
    }

    throw new Error('Invalid MESHCENTRAL_URL. Use https:// or wss://.');
}

function removeMeshCentralDevice(nodeId) {
    return new Promise((resolve, reject) => {
        if (!nodeId || typeof nodeId !== 'string') {
            return reject(new Error('Valid MeshCentral device ID is required.'));
        }

        const meshCtrlPath =
            process.env.MESHCENTRAL_MESHCTRL_PATH || DEFAULT_MESHCTRL_PATH;

        const url = getWebSocketUrl(process.env.MESHCENTRAL_URL);
        const username = process.env.MESHCENTRAL_USER;
        const password = process.env.MESHCENTRAL_PASSWORD;
        const domain = process.env.MESHCENTRAL_DOMAIN;

        if (!username || !password) {
            return reject(
                new Error('MeshCentral username or password is missing.')
            );
        }

        const args = [
            meshCtrlPath,
            'RemoveDevice',
            '--id',
            nodeId,
            '--url',
            url,
            '--loginuser',
            username,
            '--loginpass',
            password
        ];

        if (domain) {
            args.push('--domain', domain);
        }

        const child = spawn(process.execPath, args, {
            windowsHide: true,
            env: process.env
        });

        let stdout = '';
        let stderr = '';
        let settled = false;

        const timeout = setTimeout(() => {
            if (!settled) {
                settled = true;
                child.kill();
                reject(new Error('MeshCentral device deletion timed out.'));
            }
        }, 60000);

        child.stdout.on('data', data => {
            stdout += data.toString();
        });

        child.stderr.on('data', data => {
            stderr += data.toString();
        });

        child.on('error', error => {
            if (settled) return;

            settled = true;
            clearTimeout(timeout);
            reject(error);
        });

        child.on('close', code => {
            if (settled) return;

            settled = true;
            clearTimeout(timeout);

            if (code === 0) {
                return resolve({
                    success: true,
                    nodeId,
                    output: stdout.trim()
                });
            }

            reject(
                new Error(
                    `MeshCentral RemoveDevice failed (exit code ${code}). ` +
                    `${stderr.trim() || stdout.trim() || 'No error details returned.'}`
                )
            );
        });
    });
}

module.exports = {
    removeMeshCentralDevice
};
