const express = require('express');
const router = express.Router();
const { body, query } = require('express-validator');
const prisma = require('../../config/database');
const adminAuth = require('../../middleware/adminAuth');
const { validate } = require('../../middleware/errorHandler');

router.use(adminAuth);

// ─── Helper: generate receipt number ────────────────────────────────────────
async function generateReceiptNumber() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `CK-${year}${month}-`;

  const count = await prisma.payment.count({
    where: { receiptNumber: { startsWith: prefix } },
  });

  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}${seq}`;
}

// ─── GET /api/admin/payments ───────────────────────────────────────────────
router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('month').optional().isInt({ min: 1, max: 12 }),
    query('year').optional().isInt({ min: 2020 }),
    query('ward').optional().isInt({ min: 1, max: 4 }),
    query('method').optional().isIn(['upi', 'cash', 'qr']),
    query('status').optional().isIn(['pending', 'completed', 'failed']),
  ],
  validate,
  async (req, res, next) => {
    try {
      const page = parseInt(req.query.page || 1, 10);
      const limit = parseInt(req.query.limit || 20, 10);
      const skip = (page - 1) * limit;

      const where = {};
      if (req.query.month) where.month = parseInt(req.query.month, 10);
      if (req.query.year) where.year = parseInt(req.query.year, 10);
      if (req.query.method) where.method = req.query.method;
      if (req.query.status) where.status = req.query.status;

      // Ward filter joins through user
      let userIds;
      if (req.query.ward) {
        const wardUsers = await prisma.user.findMany({
          where: { ward: parseInt(req.query.ward, 10) },
          select: { id: true },
        });
        userIds = wardUsers.map((u) => u.id);
        where.userId = { in: userIds };
      }

      const [total, payments] = await Promise.all([
        prisma.payment.count({ where }),
        prisma.payment.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { id: true, name: true, phone: true, ward: true } },
          },
        }),
      ]);

      return res.status(200).json({
        success: true,
        data: payments,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/admin/payments/cash ─────────────────────────────────────────
// Admin records a cash payment on behalf of a subscriber
router.post(
  '/cash',
  [
    body('userId').notEmpty().withMessage('User ID is required.'),
    body('month').isInt({ min: 1, max: 12 }).withMessage('Month must be 1-12.'),
    body('year').isInt({ min: 2020 }).withMessage('Enter a valid year.'),
    body('amount').isFloat({ min: 1 }).withMessage('Amount must be positive.'),
    body('planId').optional().isString(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { userId, month, year, amount, planId } = req.body;

      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found.' });
      }

      const receiptNumber = await generateReceiptNumber();

      let subscriptionId = null;
      if (planId) {
        const plan = await prisma.plan.findUnique({ where: { id: planId } });
        if (plan) {
          const startDate = new Date(year, month - 1, 1);
          const endDate = new Date(year, month - 1 + plan.duration, 0, 23, 59, 59);
          const sub = await prisma.subscription.create({
            data: {
              userId,
              planId,
              startDate,
              endDate,
              status: 'active',
            },
          });
          subscriptionId = sub.id;
        }
      }

      const payment = await prisma.payment.create({
        data: {
          userId,
          subscriptionId,
          amount: parseFloat(amount),
          method: 'cash',
          status: 'completed',
          receiptNumber,
          month: parseInt(month, 10),
          year: parseInt(year, 10),
          recordedBy: req.admin.id,
        },
        include: {
          user: { select: { id: true, name: true, phone: true, ward: true } },
        },
      });

      return res.status(201).json({ success: true, message: 'Cash payment recorded.', data: payment });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /api/admin/payments/summary ───────────────────────────────────────
// Totals grouped by method for current month (or filtered month/year)
router.get(
  '/summary',
  [
    query('month').optional().isInt({ min: 1, max: 12 }),
    query('year').optional().isInt({ min: 2020 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const now = new Date();
      const month = parseInt(req.query.month || now.getMonth() + 1, 10);
      const year = parseInt(req.query.year || now.getFullYear(), 10);

      const payments = await prisma.payment.findMany({
        where: { month, year, status: 'completed' },
        select: { method: true, amount: true },
      });

      const summary = { upi: 0, cash: 0, qr: 0, total: 0 };
      for (const p of payments) {
        const amt = parseFloat(p.amount);
        summary[p.method] = (summary[p.method] || 0) + amt;
        summary.total += amt;
      }

      // Round to 2 decimal places
      for (const key of Object.keys(summary)) {
        summary[key] = parseFloat(summary[key].toFixed(2));
      }

      return res.status(200).json({
        success: true,
        data: { month, year, summary, count: payments.length },
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
