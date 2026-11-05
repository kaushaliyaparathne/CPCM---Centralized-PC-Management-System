
import 'dotenv/config';
import { Session } from 'libmeshctrl';

async function main() {
  let session;

  try {
    const required = [
      'MESHCENTRAL_URL',
      'MESHCENTRAL_USER',
      'MESHCENTRAL_PASSWORD',
      'MESHCENTRAL_GROUP'
    ];

    const missing = required.filter(
      (key) => !process.env[key]
    );

    if (missing.length > 0) {
      throw new Error(
        `Missing .env variables: ${missing.join(', ')}`
      );
    }

    console.log('Connecting to MeshCentral...');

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

    console.log('\nMeshCentral connection successful.');
    console.log(`Devices found: ${devices.length}`);

    // Basic device summary
    console.log('\n--- Device Summary ---');

    console.table(
      devices.map((device) => {
        const node = device.node ?? {};

        return {
          name: node.name ?? 'Unknown',
          nodeId: node._id ?? 'Not provided',
          ip: node.host ?? 'Unknown',
          os: node.osdesc ?? 'Unknown',
          group: node.groupname ?? 'Unknown'
        };
      })
    );

    // Detailed device information
    console.log('\n--- Device Details ---');

    devices.forEach((device, index) => {
      const node = device.node ?? {};

      console.log(
        `\nDevice ${index + 1}: ${node.name ?? 'Unknown'}`
      );

      console.log('\nDevice fields:');
      console.log(Object.keys(device));

      console.log('\nNode fields:');
      console.log(Object.keys(node));

      // Show connection-related fields
      const connectionFields = {};

      for (const [key, value] of Object.entries(device)) {
        if (/connect|online|state|lastseen|last_seen/i.test(key)) {
          connectionFields[`device.${key}`] = value;
        }
      }

      for (const [key, value] of Object.entries(node)) {
        if (/connect|online|state|lastseen|last_seen/i.test(key)) {
          connectionFields[`node.${key}`] = value;
        }
      }

      console.log('\nConnection-related fields:');
      console.dir(connectionFields, { depth: 5 });

      console.log('\nNode connection value (node.conn):');
      console.dir(node.conn, { depth: 5 });

      console.log('\nLast connection details:');
      console.dir(device.lastConnect, { depth: 5 });

      console.log('\nSystem data:');
      console.dir(device.sys, { depth: 3 });

      console.log('\nNetwork data:');
      console.dir(device.net, { depth: 3 });
    });

    if (devices.length === 0) {
      console.log(
        '\nNo devices found. Check the agent installation and MeshCentral group.'
      );
    }
  } catch (error) {
    console.error('\nMeshCentral test failed.');
    console.error('Error type:', typeof error);
    console.error('Error value:', String(error));
    console.dir(error, { depth: 5 });

    if (error instanceof Error) {
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
    }

    process.exitCode = 1;
  } finally {
    if (session) {
      try {
        await session.close();
      } catch (error) {
        console.error(
          'Session close error:',
          String(error)
        );
      }
    }
  }
}

main();
