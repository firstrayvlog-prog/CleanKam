// Notification routes for subscribers are in src/routes/subscribers.js under /notifications/*
// This stub provides alias endpoints at /api/notifications.

const express = require('express');
const router = express.Router();
const prisma = require('../config/database');
const auth = require('../middleware/auth');

router.use(auth);

// GET /api/notifications
router.get('/', async (req, res, next) => {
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

// PUT /api/notifications/:id/read
router.put('/:id/read', async (req, res, next) => {
  try {
    const notification = await prisma.notification.findUnique({ where: { id: req.params.id } });
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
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
});

module.exports = router;
