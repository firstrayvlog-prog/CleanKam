const express = require('express');
const router = express.Router();
const prisma = require('../config/database');
const auth = require('../middleware/auth');

// Public read-only schedule info for subscribers is handled in subscribers.js
// This file can expose a general read endpoint if needed

router.use(auth);

// GET /api/schedules – all active schedules (for any logged-in user to browse)
router.get('/', async (req, res, next) => {
  try {
    const schedules = await prisma.schedule.findMany({
      where: { isActive: true },
      orderBy: [{ ward: 'asc' }, { dayOfWeek: 'asc' }],
    });
    return res.status(200).json({ success: true, data: schedules });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
