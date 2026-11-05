
const { Session } = require('libmeshctrl');
const db = require('./db');

let session;
let starting = false;

async function startMeshCentralEvents() {
  if (starting || session) return;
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

    session.listen_to_events(async (message) => {
      const event = message.event || message;

      if (!event.nodeid) return;

      let status;

      if (event.action === 'nodeconnect') {
        if (event.conn === 1) status = 'online';
        else if (event.conn === 0) status = 'offline';
      } else if (event.action === 'nodedisconnect') {
        status = 'offline';
      }

      if (!status) return;

      try {
        if (status === 'online') {
          await db.query(
            `UPDATE pcs
             SET status = 'online',
                 last_seen = NOW()
             WHERE meshcentral_node_id = ?`,
            [event.nodeid]
          );
        } else {
          await db.query(
            `UPDATE pcs
             SET status = 'offline'
             WHERE meshcentral_node_id = ?`,
            [event.nodeid]
          );
        }

        console.log(
          `MeshCentral event: ${event.nodeid} => ${status}`
        );
      } catch (error) {
        console.error('PC status update failed:', error.message);
      }
    });

    session.on_close((error) => {
      console.error(
        'MeshCentral event connection closed:',
        error || 'Connection closed'
      );
      session = null;
      starting = false;
    });

    console.log('MeshCentral status event listener started.');
  } catch (error) {
    session = null;
    console.error('MeshCentral event listener failed:', error);
  } finally {
    starting = false;
  }
}

module.exports = { startMeshCentralEvents };

