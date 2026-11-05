import 'dotenv/config';
import { Session } from 'libmeshctrl';
import fs from 'node:fs';

let session;
let files;

async function main() {
  try {
    if (!fs.existsSync('./cpcm-upload-test.txt')) {
      throw new Error('Test file cpcm-upload-test.txt not found.');
    }

    session = await Session.create(
      process.env.MESHCENTRAL_URL,
      {
        user: process.env.MESHCENTRAL_USER,
        password: process.env.MESHCENTRAL_PASSWORD,
        ...(process.env.MESHCENTRAL_DOMAIN
          ? { domain: process.env.MESHCENTRAL_DOMAIN }
          : {})
      }
    );

    const devices = await session.list_devices({
      details: true,
      group: process.env.MESHCENTRAL_GROUP
    });

    const online = devices.filter(
      d => Number(d.node?.conn) === 1
    );

    console.log('Devices found:', devices.length);
    console.log('Online devices:', online.length);

    if (online.length !== 1) {
      throw new Error('Expected exactly one online test PC.');
    }

    const nodeId = online[0].node?._id;

    if (!nodeId) {
      throw new Error('Node ID not found.');
    }

    console.log('Opening file tunnel...');

    const originalDomain = session._currentDomain;

try {
  // Prevent libmeshctrl from adding an extra node/ prefix
  session._currentDomain = null;

  files = await session.file_explorer(nodeId, true);
} finally {
  session._currentDomain = originalDomain;
}

await files.initialized;
    console.log('File tunnel connected.');

    const result = await files.upload(
      fs.createReadStream('./cpcm-upload-test.txt'),
      'C:\\CPCM-Shared\\cpcm-upload-test.txt'
    );

    console.log('Upload result:', result);
    console.log('Upload test finished.');
  } catch (error) {
    console.error('Upload test failed:', error?.message ?? error);
    process.exitCode = 1;
  } finally {
    if (files) files.close();
    if (session) await session.close().catch(() => {});
  }
}

main();
