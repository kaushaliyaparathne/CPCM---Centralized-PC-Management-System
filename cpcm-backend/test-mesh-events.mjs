
import 'dotenv/config';
import { Session } from 'libmeshctrl';

const session = await Session.create(
  process.env.MESHCENTRAL_URL,
  {
    user: process.env.MESHCENTRAL_USER,
    password: process.env.MESHCENTRAL_PASSWORD,
    ...(process.env.MESHCENTRAL_DOMAIN
      ? { domain: process.env.MESHCENTRAL_DOMAIN }
      : {})
  }
);

console.log('Connected. Listening for node connection events...');

session.listen_to_events((message) => {
  const event = message.event || message;

  if (
    event.action === 'nodeconnect' ||
    event.action === 'nodedisconnect' ||
    event.action === 'nodechange' ||
    event.action === 'changenode'
  ) {
    console.log('\n--- Relevant event ---');
    console.log(JSON.stringify(event, null, 2));
  }
});

session.on_close((error) => {
  console.log('Connection closed:', error);
});
