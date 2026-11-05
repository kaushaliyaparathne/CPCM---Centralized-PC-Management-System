
const db = require('./db');

// Validate IPv4 address.
function isValidIPv4(ip) {
  if (typeof ip !== 'string') {
    return false;
  }

  const parts = ip.split('.');

  if (parts.length !== 4) {
    return false;
  }

  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) {
      return false;
    }

    const number = Number(part);
    return number >= 0 && number <= 255;
  });
}

// Extract IPv4 address from MeshCentral node.host.
function getIPv4Address(host) {
  if (!host) {
    return null;
  }

  let rawIpAddress = String(host)
    .split('%')[0]
    .trim();

  if (
    rawIpAddress.startsWith('[') &&
    rawIpAddress.includes(']')
  ) {
    rawIpAddress = rawIpAddress.slice(
      1,
      rawIpAddress.indexOf(']')
    );
  }

  return isValidIPv4(rawIpAddress)
    ? rawIpAddress
    : null;
}

// Find a connection value in the returned device data.
// The exact field must be confirmed from the diagnostic output.
function getConnectionValue(device) {
  const node = device?.node || {};

  const candidates = [
    node.conn,
    device?.conn,
    node.connection,
    device?.connection
  ];

  for (const value of candidates) {
    if (
      value !== undefined &&
      value !== null &&
      value !== ''
    ) {
      return value;
    }
  }

  return undefined;
}

// Determine device status.
function getDeviceStatus(conn, previousStatus) {
  if (
    conn === undefined ||
    conn === null ||
    conn === ''
  ) {
    // Do not overwrite a status when connection
    // information is unavailable.
    return previousStatus || 'unknown';
  }

  const connectionValue = Number(conn);

  if (!Number.isFinite(connectionValue)) {
    return previousStatus || 'unknown';
  }

  return (connectionValue & 1) === 1
    ? 'online'
    : 'offline';
}

async function syncMeshCentralDevices() {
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
        `Missing MeshCentral settings: ${missing.join(', ')}`
      );
    }

    const { Session } = await import('libmeshctrl');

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

    console.log(
      'MeshCentral devices found:',
      devices.length
    );

    // Diagnostic output to inspect actual MeshCentral fields.
    console.log(
      'FULL MESHCENTRAL DEVICE DATA:',
      JSON.stringify(devices, null, 2)
    );

    let synced = 0;

    for (const device of devices) {
      const node = device.node;

      if (!node?._id || !node.name) {
        console.log(
          'Skipping device: missing node ID or name.'
        );
        continue;
      }

      const pcName = node.name;
      const nodeId = node._id;
      const os = node.osdesc || 'Unknown';
      const ipAddress = getIPv4Address(node.host);

      const connectionValue = getConnectionValue(device);

      console.log('------------------------------');
      console.log('PC Name:', pcName);
      console.log('Node ID:', nodeId);
      console.log('Host:', node.host);
      console.log('Detected IP:', ipAddress);
      console.log('Connection value:', connectionValue);

      // Find existing PC.
      const [existing] = await db.query(
        `SELECT id, status, last_seen
         FROM pcs
         WHERE meshcentral_node_id = ?
         LIMIT 1`,
        [nodeId]
      );

      const previousStatus =
        existing.length > 0
          ? existing[0].status
          : 'unknown';

      const status = getDeviceStatus(
        connectionValue,
        previousStatus
      );

      // Get last connection time.
      const lastConnectTime = Number(
        device.lastConnect?.time
      );

      const lastSeenMs =
        Number.isFinite(lastConnectTime) &&
        lastConnectTime > 0
          ? lastConnectTime
          : null;

      if (existing.length > 0) {
        await db.query(
          `UPDATE pcs
           SET pc_name = ?,
               ip_address = COALESCE(?, ip_address),
               os = ?,
               status = ?,
               last_seen = COALESCE(
                 FROM_UNIXTIME(? / 1000),
                 last_seen
               )
           WHERE meshcentral_node_id = ?`,
          [
            pcName,
            ipAddress,
            os,
            status,
            lastSeenMs,
            nodeId
          ]
        );

        console.log(`Updated PC: ${pcName}`);
      } else {
        await db.query(
          `INSERT INTO pcs
           (
             pc_name,
             ip_address,
             location,
             os,
             status,
             meshcentral_node_id,
             last_seen
           )
           VALUES (?, ?, ?, ?, ?, ?, 
             FROM_UNIXTIME(? / 1000)
           )`,
          [
            pcName,
            ipAddress || 'Unknown',
            'Computer Lab 01',
            os,
            status,
            nodeId,
            lastSeenMs
          ]
        );

        console.log(`Registered new PC: ${pcName}`);
      }

      synced++;

      console.log(
        `SYNC RESULT: ${pcName} | ` +
        `IP: ${ipAddress || 'Existing IP preserved'} | ` +
        `Status: ${status}`
      );

      console.log('------------------------------');
    }

    console.log(
      `MeshCentral synchronization completed. ` +
      `Total: ${devices.length}, Synced: ${synced}`
    );

    return {
      total: devices.length,
      synced
    };

  } catch (error) {
    console.error(
      'MeshCentral synchronization error:',
      error.message
    );

    throw error;

  } finally {
    if (session) {
      try {
        session.close();
      } catch (error) {
        console.error(
          'MeshCentral session close error:',
          error.message
        );
      }
    }
  }
}

module.exports = {
  syncMeshCentralDevices
};
