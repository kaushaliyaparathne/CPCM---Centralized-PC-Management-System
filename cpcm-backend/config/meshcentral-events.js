const { Session } = require('libmeshctrl');
const db = require('./db');
const { syncMeshCentralDevices } = require('./meshcentral');

let session = null;
let starting = false;
let syncTimer = null;
let syncInProgress = false;

async function runDeviceSync() {
  if (syncInProgress) {
    console.log('Device synchronization is already running.');
    return;
  }

  syncInProgress = true;

  try {
    console.log('Starting MeshCentral device synchronization...');

    const result = await syncMeshCentralDevices();

    console.log(
      `Device synchronization completed: ${result.synced}/${result.total}`
    );
  } catch (error) {
    console.error(
      'MeshCentral device synchronization failed:',
      error.message
    );
  } finally {
    syncInProgress = false;
  }
}

async function updatePCStatus(nodeId, status) {
  try {
    let result;

    if (status === 'online') {
      [result] = await db.query(
        `UPDATE pcs
         SET status = 'online',
             last_seen = NOW()
         WHERE meshcentral_node_id = ?`,
        [nodeId]
      );
    } else if (status === 'offline') {
      [result] = await db.query(
        `UPDATE pcs
         SET status = 'offline'
         WHERE meshcentral_node_id = ?`,
        [nodeId]
      );
    }

    if (result && result.affectedRows > 0) {
      console.log(`PC status updated: ${nodeId} => ${status}`);
    } else {
      console.warn(
        `No matching PC found in database for node: ${nodeId}`
      );
    }
  } catch (error) {
    console.error('PC status update failed:', error.message);
  }
}

async function startMeshCentralEvents() {
  if (starting || session) {
    return;
  }

  starting = true;

  try {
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

    console.log('MeshCentral session connected.');

    session.listen_to_events(async (message) => {
      const event =
        message?.event &&
        typeof message.event === 'object'
          ? message.event
          : message;

      const action = event?.action;
      const nodeId = event?.nodeid;

      // Session-count event එකට PC node ID එකක් නැහැ.
      // ඒ නිසා එය status update එකක් ලෙස process නොකර skip කරනවා.
      if (action === 'wssessioncount') {
        return;
      }

      console.log('\n========== FULL MESHCENTRAL EVENT ==========');
      console.log(JSON.stringify(message, null, 2));
      console.log('============================================\n');

      console.log('Event action:', action);
      console.log('Event node ID:', nodeId);
      console.log('Event connection:', event?.conn);

      if (!action || !nodeId) {
        console.log(
          'Ignoring event: action or node ID is missing.'
        );
        return;
      }

      let status = null;

      if (action === 'nodeconnect') {
        const conn = Number(event.conn);

        if (
          Number.isFinite(conn) &&
          (conn & 1) === 1
        ) {
          status = 'online';
        } else if (conn === 0) {
          status = 'offline';
        }
      } else if (action === 'nodedisconnect') {
        status = 'offline';
      }

      if (!status) {
        console.log(
          `No status change for event action: ${action}`
        );
        return;
      }

      await updatePCStatus(nodeId, status);
    });

    session.on_close((error) => {
      console.error(
        'MeshCentral event connection closed:',
        error || 'Connection closed'
      );

      session = null;
      starting = false;

      if (syncTimer) {
        clearInterval(syncTimer);
        syncTimer = null;
      }
    });

    console.log('MeshCentral status event listener started.');

    // Initial device synchronization.
    await runDeviceSync();

    // Synchronize devices every 60 seconds.
    if (!syncTimer) {
      syncTimer = setInterval(() => {
        runDeviceSync();
      }, 60 * 1000);
    }
  } catch (error) {
    session = null;

    console.error(
      'MeshCentral event listener failed:',
      error.message
    );
  } finally {
    starting = false;
  }
}

module.exports = {
  startMeshCentralEvents
};