const express = require('express');
const router = express.Router();
const { body, query } = require('express-validator');
const prisma = require('../../config/database');
const adminAuth = require('../../middleware/adminAuth');
const { validate } = require('../../middleware/errorHandler');

router.use(adminAuth);

// ─── GET /api/admin/complaints ────────────────────────────────────────────
router.get(
  '/',
  [
    query('status').optional().isIn(['open', 'in_progress', 'resolved']),
    query('ward').optional().isInt({ min: 1, max: 4 }),
    query('type')
      .optional()
      .isIn(['missed_pickup', 'quality', 'staff_behavior', 'other']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const page = parseInt(req.query.page || 1, 10);
      const limit = parseInt(req.query.limit || 20, 10);
      const skip = (page - 1) * limit;

      const where = {};
      if (req.query.status) where.status = req.query.status;
      if (req.query.ward) where.ward = parseInt(req.query.ward, 10);
      if (req.query.type) where.type = req.query.type;

      const [total, complaints] = await Promise.all([
        prisma.complaint.count({ where }),
        prisma.complaint.findMany({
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
        data: complaints,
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

// ─── GET /api/admin/complaints/:id ────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const complaint = await prisma.complaint.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true, phone: true, ward: true, address: true } },
      },
    });

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found.' });
    }

    return res.status(200).json({ success: true, data: complaint });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/admin/complaints/:id ────────────────────────────────────────
// Update status and/or add admin note
router.put(
  '/:id',
  [
    body('status')
      .optional()
      .isIn(['open', 'in_progress', 'resolved'])
      .withMessage('Status must be open, in_progress, or resolved.'),
    body('adminNote').optional().isString(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { status, adminNote } = req.body;

      const existing = await prisma.complaint.findUnique({ where: { id: req.params.id } });
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Complaint not found.' });
      }

      const updateData = {};
      if (status !== undefined) {
        updateData.status = status;
        if (status === 'resolved' && !existing.resolvedAt) {
          updateData.resolvedAt = new Date();
        }
      }
      if (adminNote !== undefined) updateData.adminNote = adminNote;

      const complaint = await prisma.complaint.update({
        where: { id: req.params.id },
        data: updateData,
        include: {
          user: { select: { id: true, name: true, phone: true } },
        },
      });

      return res.status(200).json({ success: true, message: 'Complaint updated.', data: complaint });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
