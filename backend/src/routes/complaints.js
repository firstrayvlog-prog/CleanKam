// Complaint routes for subscribers are in src/routes/subscribers.js under /complaints/*
// This stub allows mounting at /api/complaints if needed separately.

const express = require('express');
const router = express.Router();
const prisma = require('../config/database');
const auth = require('../middleware/auth');

router.use(auth);

// GET /api/complaints – alias for subscriber's own complaints
router.get('/', async (req, res, next) => {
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

module.exports = router;
