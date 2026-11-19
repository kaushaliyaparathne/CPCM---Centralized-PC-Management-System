require('dotenv').config();

async function testMeshCommand() {
  let session;
  let eventListener;

  const nodeId =
    'node//UQ5VXG@Asf8TK9dqi@EtnXPzuB2QGQivcvoZdnWq4rxL0GclBdruqMjG7dMKwk92';

  try {
    const { Session } = await import('libmeshctrl');

    console.log('Connecting to MeshCentral...');

    session = await Session.create(
      process.env.MESHCENTRAL_URL,
      {
        user: process.env.MESHCENTRAL_USER,
        password: process.env.MESHCENTRAL_PASSWORD,
        ...(process.env.MESHCENTRAL_DOMAIN
          ? { domain: process.env.MESHCENTRAL_DOMAIN }
          : {}),
      }
    );

    console.log('MeshCentral connected.');

    // Listen for raw console events
    console.log('Starting raw event listener...');

    eventListener = session.listen_to_events((data) => {
      console.log('\n========== RAW MESHCENTRAL EVENT ==========');
      console.dir(data, { depth: null });
      console.log('===========================================\n');
    }, {
      action: 'msg',
      type: 'console',
    });

    console.log('Sending test command...');

    const result = await session.run_command(
  [nodeId],
  `$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path 'C:\\CPCM' | Out-Null
New-Item -ItemType Directory -Force -Path 'C:\\CPCM\\CPCM-Shared' | Out-Null
if (
    (Test-Path -LiteralPath 'C:\\CPCM' -PathType Container) -and
    (Test-Path -LiteralPath 'C:\\CPCM\\CPCM-Shared' -PathType Container)
) {
    Write-Output 'CPCM_FOLDER_READY'
}
else {
    throw 'CPCM folder creation verification failed.'
}`,
  { powershell: true },
  30000
);

    console.log('\nCOMMAND RESULT:');
    console.dir(result, { depth: null });

  } catch (error) {
    console.log('\nREMOTE COMMAND TEST FAILED:');
    console.dir(error, { depth: null });

  } finally {
    if (session && eventListener) {
      session.stop_listening_to_events(eventListener);
    }

    if (session) {
      await session.close();
    }
  }
}

testMeshCommand();