const express = require('express');
const router = express.Router();
const { body, query, param } = require('express-validator');
const bcrypt = require('bcryptjs');
const prisma = require('../../config/database');
const adminAuth = require('../../middleware/adminAuth');
const { validate } = require('../../middleware/errorHandler');

router.use(adminAuth);

// ─── GET /api/admin/subscribers ────────────────────────────────────────────
// List with pagination, search, ward filter
router.get(
  '/',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('ward').optional().isInt({ min: 1, max: 4 }),
    query('search').optional().isString(),
    query('isActive').optional().isBoolean(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const page = parseInt(req.query.page || 1, 10);
      const limit = parseInt(req.query.limit || 20, 10);
      const skip = (page - 1) * limit;

      const where = {};
      if (req.query.ward) where.ward = parseInt(req.query.ward, 10);
      if (req.query.isActive !== undefined) where.isActive = req.query.isActive === 'true';
      if (req.query.search) {
        const s = req.query.search.trim();
        where.OR = [
          { name: { contains: s, mode: 'insensitive' } },
          { phone: { contains: s } },
          { houseNumber: { contains: s, mode: 'insensitive' } },
        ];
      }

      const [total, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            ward: true,
            address: true,
            houseNumber: true,
            isActive: true,
            createdAt: true,
            subscriptions: {
              where: { status: 'active' },
              include: { plan: true },
              take: 1,
              orderBy: { createdAt: 'desc' },
            },
          },
        }),
      ]);

      return res.status(200).json({
        success: true,
        data: users,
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

// ─── POST /api/admin/subscribers ───────────────────────────────────────────
router.post(
  '/',
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body('phone')
      .trim()
      .matches(/^[6-9]\d{9}$/)
      .withMessage('Enter a valid 10-digit Indian mobile number.'),
    body('ward').isInt({ min: 1, max: 4 }).withMessage('Ward must be 1-4.'),
    body('address').trim().notEmpty().withMessage('Address is required.'),
    body('houseNumber').trim().notEmpty().withMessage('House number is required.'),
    body('email').optional().isEmail(),
    body('password').optional().isLength({ min: 6 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, phone, ward, address, houseNumber, email, password } = req.body;

      const existing = await prisma.user.findUnique({ where: { phone } });
      if (existing) {
        return res.status(409).json({ success: false, message: 'Phone number already registered.' });
      }

      let passwordHash = null;
      if (password) {
        passwordHash = await bcrypt.hash(password, 12);
      }

      const user = await prisma.user.create({
        data: {
          name,
          phone,
          ward: parseInt(ward, 10),
          address,
          houseNumber,
          email: email || null,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          ward: true,
          address: true,
          houseNumber: true,
          isActive: true,
          createdAt: true,
        },
      });

      return res.status(201).json({ success: true, message: 'Subscriber created.', data: user });
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /api/admin/subscribers/:id ────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: {
        subscriptions: { include: { plan: true }, orderBy: { createdAt: 'desc' } },
        payments: { orderBy: { createdAt: 'desc' }, take: 20 },
        complaints: { orderBy: { createdAt: 'desc' }, take: 10 },
        ratings: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Subscriber not found.' });
    }

    // Remove passwordHash from response
    const { passwordHash, ...safeUser } = user;
    return res.status(200).json({ success: true, data: safeUser });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/admin/subscribers/:id ────────────────────────────────────────
router.put(
  '/:id',
  [
    body('name').optional().trim().notEmpty(),
    body('email').optional().isEmail(),
    body('address').optional().trim().notEmpty(),
    body('houseNumber').optional().trim().notEmpty(),
    body('ward').optional().isInt({ min: 1, max: 4 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, address, houseNumber, ward } = req.body;

      const updateData = {};
      if (name !== undefined) updateData.name = name;
      if (email !== undefined) updateData.email = email;
      if (address !== undefined) updateData.address = address;
      if (houseNumber !== undefined) updateData.houseNumber = houseNumber;
      if (ward !== undefined) updateData.ward = parseInt(ward, 10);

      const user = await prisma.user.update({
        where: { id: req.params.id },
        data: updateData,
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          ward: true,
          address: true,
          houseNumber: true,
          isActive: true,
          updatedAt: true,
        },
      });

      return res.status(200).json({ success: true, message: 'Subscriber updated.', data: user });
    } catch (err) {
      next(err);
    }
  }
);

// ─── PATCH /api/admin/subscribers/:id/deactivate ───────────────────────────
router.patch('/:id/deactivate', async (req, res, next) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: false },
      select: { id: true, name: true, isActive: true },
    });
    return res.status(200).json({ success: true, message: 'Subscriber deactivated.', data: user });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /api/admin/subscribers/:id/activate ────────────────────────────
router.patch('/:id/activate', async (req, res, next) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: true },
      select: { id: true, name: true, isActive: true },
    });
    return res.status(200).json({ success: true, message: 'Subscriber activated.', data: user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
