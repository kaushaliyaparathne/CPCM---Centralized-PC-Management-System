import 'dotenv/config';
import { Session } from 'libmeshctrl';

let session;

try {
  session = await Session.create(process.env.MESHCENTRAL_URL, {
    user: process.env.MESHCENTRAL_USER,
    password: process.env.MESHCENTRAL_PASSWORD,
    ...(process.env.MESHCENTRAL_DOMAIN
      ? { domain: process.env.MESHCENTRAL_DOMAIN }
      : {})
  });

  console.log('Current domain:');
  console.log(session._currentDomain);

  const devices = await session.list_devices({
    details: true,
    group: process.env.MESHCENTRAL_GROUP
  });

  for (const device of devices) {
    console.log('\nDevice information:');
    console.log({
      name: device.node?.name,
      nodeId: device.node?._id,
      connection: device.node?.conn,
      group: device.node?.groupname
    });
  }
} catch (error) {
  console.error('Diagnostic error:', error);
} finally {
  if (session) await session.close();
}
