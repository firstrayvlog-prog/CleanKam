const cron = require('node-cron');
const prisma = require('../config/database');
const { sendToUser } = require('./notificationService');

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Daily 8AM IST: send pickup reminders to users in wards that have a pickup today.
 * Cron: "0 8 * * *" (server must run in IST, or adjust offset)
 */
function scheduleDailyPickupReminders() {
  cron.schedule('0 8 * * *', async () => {
    try {
      console.log('[CRON] Running daily pickup reminder job...');

      const today = new Date();
      const dayOfWeek = today.getDay(); // 0=Sun ... 6=Sat

      // Find all active schedules for today
      const schedules = await prisma.schedule.findMany({
        where: { dayOfWeek, isActive: true },
      });

      if (schedules.length === 0) {
        console.log('[CRON] No pickups scheduled for today (day ' + dayOfWeek + ').');
        return;
      }

      const wardSet = new Set(schedules.map((s) => s.ward));

      for (const ward of wardSet) {
        const schedule = schedules.find((s) => s.ward === ward);
        const users = await prisma.user.findMany({
          where: { ward, isActive: true },
          select: { id: true },
        });

        for (const user of users) {
          await sendToUser({
            userId: user.id,
            title: 'Trash Pickup Reminder',
            body: `Your trash will be collected today (${DAY_NAMES[dayOfWeek]}) between ${schedule.timeSlot}. Please keep your bins ready.`,
            type: 'sms',
            ward,
          });
        }

        console.log(`[CRON] Sent pickup reminders to ${users.length} users in Ward ${ward}.`);
      }
    } catch (err) {
      console.error('[CRON] Pickup reminder job failed:', err);
    }
  });

  console.log('[CRON] Daily pickup reminder job scheduled (8:00 AM).');
}

/**
 * Monthly on the 25th: send payment reminders to subscribers whose subscription
 * ends within the next 7 days.
 * Cron: "0 9 25 * *"
 */
function scheduleMonthlyPaymentReminders() {
  cron.schedule('0 9 25 * *', async () => {
    try {
      console.log('[CRON] Running monthly payment reminder job...');

      const now = new Date();
      const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      // Find subscriptions expiring within the next 7 days
      const expiringSubscriptions = await prisma.subscription.findMany({
        where: {
          status: 'active',
          endDate: {
            gte: now,
            lte: sevenDaysLater,
          },
        },
        include: {
          user: { select: { id: true, name: true } },
          plan: { select: { name: true, price: true } },
        },
      });

      for (const sub of expiringSubscriptions) {
        const daysLeft = Math.ceil((new Date(sub.endDate) - now) / (1000 * 60 * 60 * 24));
        await sendToUser({
          userId: sub.user.id,
          title: 'Payment Reminder – CleanKam',
          body: `Dear ${sub.user.name}, your ${sub.plan.name} subscription expires in ${daysLeft} day(s). Please renew to continue uninterrupted trash collection service.`,
          type: 'sms',
        });
      }

      console.log(`[CRON] Sent payment reminders to ${expiringSubscriptions.length} subscribers.`);
    } catch (err) {
      console.error('[CRON] Payment reminder job failed:', err);
    }
  });

  console.log('[CRON] Monthly payment reminder job scheduled (9:00 AM on the 25th).');
}

/**
 * Daily midnight: mark subscriptions whose endDate has passed as 'expired'.
 * Cron: "0 0 * * *"
 */
function scheduleSubscriptionExpiryCheck() {
  cron.schedule('0 0 * * *', async () => {
    try {
      console.log('[CRON] Running subscription expiry check...');

      const now = new Date();

      const result = await prisma.subscription.updateMany({
        where: {
          status: 'active',
          endDate: { lt: now },
        },
        data: { status: 'expired' },
      });

      console.log(`[CRON] Marked ${result.count} subscription(s) as expired.`);
    } catch (err) {
      console.error('[CRON] Subscription expiry check failed:', err);
    }
  });

  console.log('[CRON] Subscription expiry check scheduled (midnight daily).');
}

/**
 * Initialise all cron jobs.
 */
function initScheduler() {
  scheduleDailyPickupReminders();
  scheduleMonthlyPaymentReminders();
  scheduleSubscriptionExpiryCheck();
  console.log('[CRON] All scheduled jobs initialised.');
}

module.exports = { initScheduler };
