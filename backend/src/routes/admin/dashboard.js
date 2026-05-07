const express = require('express');
const router = express.Router();
const prisma = require('../../config/database');
const adminAuth = require('../../middleware/adminAuth');

router.use(adminAuth);

// ─── GET /api/admin/dashboard/metrics ─────────────────────────────────────
router.get('/metrics', async (req, res, next) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [
      totalSubscribers,
      activeSubscribers,
      revenueThisMonth,
      openComplaints,
      avgRatingResult,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          status: 'completed',
          createdAt: { gte: startOfMonth, lte: endOfMonth },
        },
      }),
      prisma.complaint.count({ where: { status: 'open' } }),
      prisma.rating.aggregate({
        _avg: { score: true },
      }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalSubscribers,
        activeSubscribers,
        revenueThisMonth: parseFloat(revenueThisMonth._sum.amount || 0).toFixed(2),
        openComplaints,
        averageRating: avgRatingResult._avg.score
          ? parseFloat(avgRatingResult._avg.score).toFixed(2)
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/admin/dashboard/revenue-chart ────────────────────────────────
// Monthly revenue for last 12 months
router.get('/revenue-chart', async (req, res, next) => {
  try {
    const now = new Date();
    const results = [];

    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;

      const startOfMonth = new Date(year, month - 1, 1);
      const endOfMonth = new Date(year, month, 0, 23, 59, 59);

      const aggregate = await prisma.payment.aggregate({
        _sum: { amount: true },
        where: {
          status: 'completed',
          createdAt: { gte: startOfMonth, lte: endOfMonth },
        },
      });

      results.push({
        year,
        month,
        label: date.toLocaleString('en-IN', { month: 'short', year: 'numeric' }),
        revenue: parseFloat(aggregate._sum.amount || 0).toFixed(2),
      });
    }

    return res.status(200).json({ success: true, data: results });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
