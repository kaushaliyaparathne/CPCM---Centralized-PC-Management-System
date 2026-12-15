
const {
    createNotification
} = require('./utils/notificationService');

async function testNotification() {
    try {
        const result = await createNotification({
            title: 'CPCM Notification Test',
            message: 'Notification system is working successfully.',
            type: 'success',
            category: 'System'
        });

        console.log('Notification created:', result);

        process.exit(0);

    } catch (error) {
        console.error(error);
        process.exit(1);
    }
}

testNotification();
