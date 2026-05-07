const express = require('express');
const router = express.Router();
const { body, query, param } = require('express-validator');
const crypto = require('crypto');
const prisma = require('../config/database');
const auth = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');
const { getRazorpay } = require('../config/razorpay');

// All subscriber routes require auth
router.use(auth);

// ─── Helper: generate receipt number ───────────────────────────────────────
async function generateReceiptNumber() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  const prefix = `CK-${year}${month}-`;

  // Count payments this month
  const count = await prisma.payment.count({
    where: {
      receiptNumber: { startsWith: prefix },
    },
  });

  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}${seq}`;
}

// ─── GET /api/subscribers/me ────────────────────────────────────────────────
router.get('/me', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        ward: true,
        address: true,
        houseNumber: true,
        isActive: true,
        fcmToken: true,
        createdAt: true,
        updatedAt: true,
        subscriptions: {
          where: { status: 'active' },
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return res.status(200).json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/subscribers/me ────────────────────────────────────────────────
router.put(
  '/me',
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty.'),
    body('email').optional().isEmail().withMessage('Enter a valid email.'),
    body('address').optional().trim().notEmpty().withMessage('Address cannot be empty.'),
    body('fcmToken').optional().isString(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, address, fcmToken } = req.body;

      const updateData = {};
      if (name !== undefined) updateData.name = name;
      if (email !== undefined) updateData.email = email;
      if (address !== undefined) updateData.address = address;
      if (fcmToken !== undefined) updateData.fcmToken = fcmToken;

      const user = await prisma.user.update({
        where: { id: req.user.id },
        data: updateData,
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          ward: true,
          address: true,
          houseNumber: true,
          fcmToken: true,
          updatedAt: true,
        },
      });

      return res.status(200).json({ success: true, message: 'Profile updated.', data: user });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /api/subscribers/schedule ─────────────────────────────────────────
router.get('/schedule', async (req, res, next) => {
  try {
    const schedules = await prisma.schedule.findMany({
      where: { ward: req.user.ward, isActive: true },
      orderBy: { dayOfWeek: 'asc' },
    });

    return res.status(200).json({ success: true, data: { ward: req.user.ward, schedules } });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/subscribers/pickups ──────────────────────────────────────────
router.get('/pickups', async (req, res, next) => {
  try {
    const scheduleIds = await prisma.schedule.findMany({
      where: { ward: req.user.ward, isActive: true },
      select: { id: true },
    });

    const ids = scheduleIds.map((s) => s.id);

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const pickups = await prisma.pickup.findMany({
      where: {
        scheduleId: { in: ids },
        scheduledDate: { gte: thirtyDaysAgo, lte: thirtyDaysLater },
      },
      include: { schedule: true },
      orderBy: { scheduledDate: 'asc' },
    });

    return res.status(200).json({ success: true, data: pickups });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/subscribers/plans ────────────────────────────────────────────
router.get('/plans', async (req, res, next) => {
  try {
    const plans = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { duration: 'asc' },
    });
    return res.status(200).json({ success: true, data: plans });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/subscribers/payments ─────────────────────────────────────────
router.get('/payments', async (req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json({ success: true, data: payments });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/subscribers/payments/initiate ───────────────────────────────
router.post(
  '/payments/initiate',
  [
    body('planId').notEmpty().withMessage('Plan ID is required.'),
    body('method').isIn(['upi', 'qr']).withMessage('Method must be upi or qr.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { planId, method } = req.body;

      const plan = await prisma.plan.findUnique({ where: { id: planId } });
      if (!plan || !plan.isActive) {
        return res.status(404).json({ success: false, message: 'Plan not found.' });
      }

      const razorpay = getRazorpay();
      const amountInPaise = Math.round(parseFloat(plan.price) * 100);

      const receiptNumber = await generateReceiptNumber();

      const order = await razorpay.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: receiptNumber,
        notes: {
          userId: req.user.id,
          planId,
          method,
        },
      });

      // Create pending payment record
      const payment = await prisma.payment.create({
        data: {
          userId: req.user.id,
          amount: plan.price,
          method,
          status: 'pending',
          razorpayOrderId: order.id,
          receiptNumber,
          year: new Date().getFullYear(),
          month: new Date().getMonth() + 1,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Order created successfully.',
        data: {
          orderId: order.id,
          amount: amountInPaise,
          currency: 'INR',
          paymentId: payment.id,
          receiptNumber,
          plan,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/subscribers/payments/verify ─────────────────────────────────
router.post(
  '/payments/verify',
  [
    body('razorpayOrderId').notEmpty().withMessage('Order ID is required.'),
    body('razorpayPaymentId').notEmpty().withMessage('Payment ID is required.'),
    body('razorpaySignature').notEmpty().withMessage('Signature is required.'),
    body('planId').notEmpty().withMessage('Plan ID is required.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { razorpayOrderId, razorpayPaymentId, razorpaySignature, planId } = req.body;

      // Verify signature
      const body = razorpayOrderId + '|' + razorpayPaymentId;
      const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(body)
        .digest('hex');

      if (expectedSignature !== razorpaySignature) {
        return res.status(400).json({ success: false, message: 'Payment signature verification failed.' });
      }

      // Find the pending payment
      const payment = await prisma.payment.findFirst({
        where: { razorpayOrderId, userId: req.user.id },
      });

      if (!payment) {
        return res.status(404).json({ success: false, message: 'Payment record not found.' });
      }

      // Get the plan to compute subscription dates
      const plan = await prisma.plan.findUnique({ where: { id: planId } });
      if (!plan) {
        return res.status(404).json({ success: false, message: 'Plan not found.' });
      }

      const startDate = new Date();
      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + plan.duration);

      // Create subscription
      const subscription = await prisma.subscription.create({
        data: {
          userId: req.user.id,
          planId,
          startDate,
          endDate,
          status: 'active',
        },
      });

      // Update payment record
      const updatedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: {
          razorpayPaymentId,
          status: 'completed',
          subscriptionId: subscription.id,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Payment verified and subscription activated.',
        data: {
          payment: updatedPayment,
          subscription,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/subscribers/payments/cash ───────────────────────────────────
// Record intent to pay cash (actual recording is done by admin)
router.post(
  '/payments/cash',
  [
    body('planId').notEmpty().withMessage('Plan ID is required.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { planId } = req.body;

      const plan = await prisma.plan.findUnique({ where: { id: planId } });
      if (!plan || !plan.isActive) {
        return res.status(404).json({ success: false, message: 'Plan not found.' });
      }

      const receiptNumber = await generateReceiptNumber();

      const payment = await prisma.payment.create({
        data: {
          userId: req.user.id,
          amount: plan.price,
          method: 'cash',
          status: 'pending',
          receiptNumber,
          year: new Date().getFullYear(),
          month: new Date().getMonth() + 1,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Cash payment request recorded. Please pay to the collection agent.',
        data: { payment, plan },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /api/subscribers/payments/:id/receipt ─────────────────────────────
router.get(
  '/payments/:id/receipt',
  [param('id').notEmpty()],
  validate,
  async (req, res, next) => {
    try {
      const payment = await prisma.payment.findFirst({
        where: { id: req.params.id, userId: req.user.id },
        include: { user: { select: { name: true, phone: true, ward: true, address: true, houseNumber: true } } },
      });

      if (!payment) {
        return res.status(404).json({ success: false, message: 'Payment not found.' });
      }

      return res.status(200).json({ success: true, data: payment });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/subscribers/complaints ──────────────────────────────────────
router.post(
  '/complaints',
  [
    body('type')
      .isIn(['missed_pickup', 'quality', 'staff_behavior', 'other'])
      .withMessage('Invalid complaint type.'),
    body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { type, description } = req.body;

      const complaint = await prisma.complaint.create({
        data: {
          userId: req.user.id,
          type,
          description,
          ward: req.user.ward,
          status: 'open',
        },
      });

      return res.status(201).json({ success: true, message: 'Complaint submitted.', data: complaint });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /api/subscribers/complaints ───────────────────────────────────────
router.get('/complaints', async (req, res, next) => {
  try {
    const complaints = await prisma.complaint.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json({ success: true, data: complaints });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/subscribers/ratings ─────────────────────────────────────────
router.post(
  '/ratings',
  [
    body('score').isInt({ min: 1, max: 5 }).withMessage('Score must be between 1 and 5.'),
    body('comment').optional().isString(),
    body('week').isInt({ min: 1, max: 53 }).withMessage('Week must be between 1 and 53.'),
    body('year').isInt({ min: 2020 }).withMessage('Enter a valid year.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { score, comment, week, year } = req.body;

      const rating = await prisma.rating.create({
        data: {
          userId: req.user.id,
          score: parseInt(score, 10),
          comment: comment || null,
          week: parseInt(week, 10),
          year: parseInt(year, 10),
        },
      });

      return res.status(201).json({ success: true, message: 'Rating submitted.', data: rating });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /api/subscribers/ratings ──────────────────────────────────────────
router.get('/ratings', async (req, res, next) => {
  try {
    const ratings = await prisma.rating.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return res.status(200).json({ success: true, data: ratings });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/subscribers/notifications ────────────────────────────────────
router.get('/notifications', async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: {
        OR: [
          { userId: req.user.id },
          { userId: null, ward: req.user.ward },
          { userId: null, ward: null },
        ],
      },
      orderBy: { sentAt: 'desc' },
      take: 50,
    });
    return res.status(200).json({ success: true, data: notifications });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/subscribers/notifications/:id/read ───────────────────────────
router.put(
  '/notifications/:id/read',
  [param('id').notEmpty()],
  validate,
  async (req, res, next) => {
    try {
      const notification = await prisma.notification.findUnique({ where: { id: req.params.id } });

      if (!notification) {
        return res.status(404).json({ success: false, message: 'Notification not found.' });
      }

      // Only mark personal notifications; broadcast ones stay global
      if (notification.userId && notification.userId !== req.user.id) {
        return res.status(403).json({ success: false, message: 'Forbidden.' });
      }

      const updated = await prisma.notification.update({
        where: { id: req.params.id },
        data: { isRead: true },
      });

      return res.status(200).json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
