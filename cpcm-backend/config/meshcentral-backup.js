
const db = require('./db');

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

    const liveDevices = await session.list_devices({
      group: process.env.MESHCENTRAL_GROUP
    });

    // Diagnostic output: inspect available MeshCentral fields.
    console.log(
      'MeshCentral live device response:',
      JSON.stringify(liveDevices, null, 2)
    );

    console.log(
      'MeshCentral device data:',
      JSON.stringify(devices, null, 2)
    );

    let synced = 0;

    for (const device of devices) {
      const node = device.node;

      if (!node?._id || !node.name) {
        continue;
      }

      const pcName = node.name;
      const nodeId = node._id;
      const os = node.osdesc || 'Unknown';

      // Accept only an IPv4 address from node.host.
      // IPv6 values such as fe80::... are not stored as IPv4.
      const rawIpAddress = String(node.host || '')
        .split('%')[0]
        .trim();

      const isIPv4 =
        /^\d{1,3}(?:\.\d{1,3}){3}$/.test(rawIpAddress) &&
        rawIpAddress.split('.').every(
          (part) =>
            Number(part) >= 0 &&
            Number(part) <= 255
        );

      const ipAddress = isIPv4
        ? rawIpAddress
        : null;

      // Preserve existing status if MeshCentral does not
      // supply a recognized connection value.
      const [currentRows] = await db.query(
        `SELECT status
         FROM pcs
         WHERE meshcentral_node_id = ?`,
        [nodeId]
      );

      let status = currentRows[0]?.status || 'unknown';

      if (node.conn === 1) {
        status = 'online';
      } else if (node.conn === 0) {
        status = 'offline';
      }

      // MeshCentral lastConnect.time is milliseconds.
      const lastConnectTime = Number(
        device.lastConnect?.time
      );

      const lastSeenMs =
        Number.isFinite(lastConnectTime) &&
        lastConnectTime > 0
          ? lastConnectTime
          : null;

      const [existing] = await db.query(
        `SELECT id
         FROM pcs
         WHERE meshcentral_node_id = ?`,
        [nodeId]
      );

      if (existing.length > 0) {
        // If no IPv4 is available, preserve the saved IP.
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
      } else {
        // For a new device, use Unknown if IPv4 is unavailable.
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
           VALUES (
             ?, ?, ?, ?, ?, ?,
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
      }

      synced++;

      console.log(
        `Synced ${pcName}: status=${status}, IP=${ipAddress || 'Preserved existing IP / unavailable'}`
      );
    }

    return {
      total: devices.length,
      synced
    };
  } finally {
    if (session) {
      try {
        await session.close();
      } catch (error) {
        console.error(
          'MeshCentral session close error:',
          String(error)
        );
      }
    }
  }
}

module.exports = { syncMeshCentralDevices };
