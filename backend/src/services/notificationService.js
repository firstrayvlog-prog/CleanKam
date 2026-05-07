const prisma = require('../config/database');
const { sendSMS } = require('./smsService');

/**
 * Send a notification to a single user.
 * Persists a Notification record and dispatches SMS if requested.
 *
 * @param {object} opts
 * @param {string}  opts.userId  - target user ID
 * @param {string}  opts.title   - notification title
 * @param {string}  opts.body    - notification body
 * @param {string}  opts.type    - 'sms' | 'push' | 'both'
 * @param {number}  [opts.ward]  - ward number (optional metadata)
 */
async function sendToUser({ userId, title, body, type, ward }) {
  // Persist the notification record
  const notification = await prisma.notification.create({
    data: {
      userId,
      ward: ward || null,
      title,
      body,
      type,
    },
  });

  if (type === 'sms' || type === 'both') {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true },
    });
    if (user) {
      await sendSMS(user.phone, `${title}: ${body}`);
    }
  }

  // Push notifications would be dispatched via FCM here
  // (FCM integration omitted – extend with firebase-admin when needed)
  if (type === 'push' || type === 'both') {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { fcmToken: true },
    });
    if (user && user.fcmToken) {
      // TODO: dispatch via firebase-admin messaging
      console.log(`[PUSH] Would send push to FCM token: ${user.fcmToken}`);
    }
  }

  return notification;
}

/**
 * Broadcast a notification to all users in a ward (or all wards if ward is null).
 *
 * @param {object} opts
 * @param {number|null} opts.ward  - target ward (null = broadcast to all)
 * @param {string}      opts.title
 * @param {string}      opts.body
 * @param {string}      opts.type  - 'sms' | 'push' | 'both'
 */
async function broadcast({ ward, title, body, type }) {
  // Create a single broadcast record (no userId)
  const notification = await prisma.notification.create({
    data: {
      userId: null,
      ward: ward || null,
      title,
      body,
      type,
    },
  });

  // Fetch target users
  const whereClause = { isActive: true };
  if (ward) {
    whereClause.ward = ward;
  }

  const users = await prisma.user.findMany({
    where: whereClause,
    select: { id: true, phone: true, fcmToken: true },
  });

  // Dispatch SMS in batches to avoid rate limiting
  if (type === 'sms' || type === 'both') {
    const batchSize = 20;
    for (let i = 0; i < users.length; i += batchSize) {
      const batch = users.slice(i, i + batchSize);
      await Promise.allSettled(
        batch.map((u) => sendSMS(u.phone, `${title}: ${body}`))
      );
    }
  }

  if (type === 'push' || type === 'both') {
    const fcmUsers = users.filter((u) => u.fcmToken);
    if (fcmUsers.length > 0) {
      console.log(`[PUSH] Would send push to ${fcmUsers.length} FCM tokens`);
      // Extend with firebase-admin multicast send
    }
  }

  return { notification, recipientCount: users.length };
}

module.exports = { sendToUser, broadcast };
