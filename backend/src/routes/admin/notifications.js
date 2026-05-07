const express = require('express');
const router = express.Router();
const { body, query } = require('express-validator');
const adminAuth = require('../../middleware/adminAuth');
const { validate } = require('../../middleware/errorHandler');
const prisma = require('../../config/database');
const { sendToUser, broadcast } = require('../../services/notificationService');

router.use(adminAuth);

// ─── POST /api/admin/notifications/send ───────────────────────────────────
// Send SMS/push to a specific ward or all wards (broadcast)
router.post(
  '/send',
  [
    body('title').trim().notEmpty().withMessage('Title is required.'),
    body('body').trim().notEmpty().withMessage('Body is required.'),
    body('type')
      .isIn(['sms', 'push', 'both'])
      .withMessage('Type must be sms, push, or both.'),
    body('ward')
      .optional({ nullable: true })
      .isInt({ min: 1, max: 4 })
      .withMessage('Ward must be 1-4 or null for all wards.'),
    body('userId')
      .optional({ nullable: true })
      .isString()
      .withMessage('User ID must be a string if provided.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { title, body: notifBody, type, ward, userId } = req.body;

      let result;

      if (userId) {
        // Send to a specific user
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) {
          return res.status(404).json({ success: false, message: 'User not found.' });
        }
        const notification = await sendToUser({
          userId,
          title,
          body: notifBody,
          type,
          ward: user.ward,
        });
        result = { notification, recipientCount: 1 };
      } else {
        // Broadcast to ward or all
        result = await broadcast({
          ward: ward || null,
          title,
          body: notifBody,
          type,
        });
      }

      return res.status(200).json({
        success: true,
        message: `Notification sent to ${result.recipientCount ?? 1} recipient(s).`,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /api/admin/notifications ─────────────────────────────────────────
// Log of all sent notifications
router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('ward').optional().isInt({ min: 1, max: 4 }),
    query('type').optional().isIn(['sms', 'push', 'both']),
  ],
  validate,
  async (req, res, next) => {
    try {
      const page = parseInt(req.query.page || 1, 10);
      const limit = parseInt(req.query.limit || 20, 10);
      const skip = (page - 1) * limit;

      const where = {};
      if (req.query.ward) where.ward = parseInt(req.query.ward, 10);
      if (req.query.type) where.type = req.query.type;

      const [total, notifications] = await Promise.all([
        prisma.notification.count({ where }),
        prisma.notification.findMany({
          where,
          skip,
          take: limit,
          orderBy: { sentAt: 'desc' },
          include: {
            user: { select: { id: true, name: true, phone: true } },
          },
        }),
      ]);

      return res.status(200).json({
        success: true,
        data: notifications,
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

module.exports = router;
