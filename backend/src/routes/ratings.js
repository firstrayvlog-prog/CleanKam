// Rating routes for subscribers are in src/routes/subscribers.js under /ratings/*
// This stub provides alias endpoints at /api/ratings.

const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const prisma = require('../config/database');
const auth = require('../middleware/auth');
const { validate } = require('../middleware/errorHandler');

router.use(auth);

// GET /api/ratings
router.get('/', async (req, res, next) => {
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

// POST /api/ratings
router.post(
  '/',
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

module.exports = router;
