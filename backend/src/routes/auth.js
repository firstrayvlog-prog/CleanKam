const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const prisma = require('../config/database');
const { validate } = require('../middleware/errorHandler');
const { sendOTP } = require('../services/smsService');

// ─── Helpers ───────────────────────────────────────────────────────────────

function generateOTPCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateAccessToken(sub, role) {
  return jwt.sign({ sub, role, type: 'access' }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
  });
}

function generateRefreshToken(sub, role) {
  return jwt.sign({ sub, role, type: 'refresh' }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: '7d',
  });
}

// ─── POST /api/auth/send-otp ────────────────────────────────────────────────
router.post(
  '/send-otp',
  [
    body('phone')
      .trim()
      .matches(/^[6-9]\d{9}$/)
      .withMessage('Enter a valid 10-digit Indian mobile number.'),
    body('purpose')
      .optional()
      .isIn(['login', 'register'])
      .withMessage('Purpose must be login or register.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { phone, purpose = 'login' } = req.body;

      // Invalidate old unused OTPs for this phone+purpose
      await prisma.oTP.updateMany({
        where: { phone, purpose, isUsed: false },
        data: { isUsed: true },
      });

      const code = generateOTPCode();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      // Find user if exists
      const user = await prisma.user.findUnique({ where: { phone } });

      await prisma.oTP.create({
        data: {
          phone,
          code,
          purpose,
          expiresAt,
          userId: user ? user.id : null,
        },
      });

      const smsResult = await sendOTP(phone, code);

      return res.status(200).json({
        success: true,
        message: 'OTP sent successfully.',
        ...(process.env.NODE_ENV !== 'production' && smsResult.devMode && { devOtp: code }),
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/auth/verify-otp ─────────────────────────────────────────────
router.post(
  '/verify-otp',
  [
    body('phone')
      .trim()
      .matches(/^[6-9]\d{9}$/)
      .withMessage('Enter a valid 10-digit Indian mobile number.'),
    body('otp')
      .trim()
      .isLength({ min: 6, max: 6 })
      .isNumeric()
      .withMessage('OTP must be 6 digits.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { phone, otp } = req.body;

      const otpRecord = await prisma.oTP.findFirst({
        where: {
          phone,
          code: otp,
          isUsed: false,
          expiresAt: { gte: new Date() },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!otpRecord) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired OTP.',
        });
      }

      // Mark OTP as used
      await prisma.oTP.update({ where: { id: otpRecord.id }, data: { isUsed: true } });

      const user = await prisma.user.findUnique({ where: { phone } });

      if (!user) {
        // OTP verified but user not registered yet
        return res.status(200).json({
          success: true,
          message: 'OTP verified. Please complete registration.',
          otpVerified: true,
          registered: false,
        });
      }

      if (!user.isActive) {
        return res.status(403).json({ success: false, message: 'Account is deactivated.' });
      }

      const accessToken = generateAccessToken(user.id, 'user');
      const refreshToken = generateRefreshToken(user.id, 'user');

      return res.status(200).json({
        success: true,
        message: 'Login successful.',
        registered: true,
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          ward: user.ward,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/auth/register ────────────────────────────────────────────────
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required.'),
    body('phone')
      .trim()
      .matches(/^[6-9]\d{9}$/)
      .withMessage('Enter a valid 10-digit Indian mobile number.'),
    body('ward').isInt({ min: 1, max: 4 }).withMessage('Ward must be 1 to 4.'),
    body('address').trim().notEmpty().withMessage('Address is required.'),
    body('houseNumber').trim().notEmpty().withMessage('House number is required.'),
    body('password')
      .optional()
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters.'),
    body('email').optional().isEmail().withMessage('Enter a valid email address.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, phone, ward, address, houseNumber, password, email } = req.body;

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
          passwordHash,
          email: email || null,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          ward: true,
          address: true,
          houseNumber: true,
          createdAt: true,
        },
      });

      const accessToken = generateAccessToken(user.id, 'user');
      const refreshToken = generateRefreshToken(user.id, 'user');

      return res.status(201).json({
        success: true,
        message: 'Registration successful.',
        accessToken,
        refreshToken,
        user,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/auth/login ───────────────────────────────────────────────────
router.post(
  '/login',
  [
    body('phone')
      .trim()
      .matches(/^[6-9]\d{9}$/)
      .withMessage('Enter a valid 10-digit Indian mobile number.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { phone, password } = req.body;

      const user = await prisma.user.findUnique({ where: { phone } });

      if (!user || !user.passwordHash) {
        return res.status(401).json({ success: false, message: 'Invalid phone number or password.' });
      }

      if (!user.isActive) {
        return res.status(403).json({ success: false, message: 'Account is deactivated.' });
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        return res.status(401).json({ success: false, message: 'Invalid phone number or password.' });
      }

      const accessToken = generateAccessToken(user.id, 'user');
      const refreshToken = generateRefreshToken(user.id, 'user');

      return res.status(200).json({
        success: true,
        message: 'Login successful.',
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          ward: user.ward,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/auth/refresh-token ──────────────────────────────────────────
router.post(
  '/refresh-token',
  [body('refreshToken').notEmpty().withMessage('Refresh token is required.')],
  validate,
  async (req, res, next) => {
    try {
      const { refreshToken } = req.body;

      let decoded;
      try {
        decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
      } catch (err) {
        return res.status(401).json({ success: false, message: 'Invalid or expired refresh token.' });
      }

      if (decoded.type !== 'refresh' || decoded.role !== 'user') {
        return res.status(401).json({ success: false, message: 'Invalid token type.' });
      }

      const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
      if (!user || !user.isActive) {
        return res.status(401).json({ success: false, message: 'User not found or deactivated.' });
      }

      const newAccessToken = generateAccessToken(user.id, 'user');
      const newRefreshToken = generateRefreshToken(user.id, 'user');

      return res.status(200).json({
        success: true,
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/auth/logout ─────────────────────────────────────────────────
// Stateless JWT – client simply discards tokens. We acknowledge the request.
router.post('/logout', (req, res) => {
  return res.status(200).json({ success: true, message: 'Logged out successfully.' });
});

module.exports = router;
