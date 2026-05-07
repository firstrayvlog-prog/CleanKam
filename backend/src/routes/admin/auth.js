const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const prisma = require('../../config/database');
const { validate } = require('../../middleware/errorHandler');

// ─── Helpers ────────────────────────────────────────────────────────────────

function generateAdminAccessToken(sub) {
  return jwt.sign({ sub, role: 'admin', type: 'access' }, process.env.JWT_ACCESS_SECRET, {
    expiresIn: '15m',
  });
}

function generateAdminRefreshToken(sub) {
  return jwt.sign({ sub, role: 'admin', type: 'refresh' }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: '7d',
  });
}

// ─── POST /api/admin/auth/login ──────────────────────────────────────────
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Enter a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const admin = await prisma.admin.findUnique({ where: { email } });
      if (!admin) {
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
      }

      if (!admin.isActive) {
        return res.status(403).json({ success: false, message: 'Admin account is deactivated.' });
      }

      const valid = await bcrypt.compare(password, admin.passwordHash);
      if (!valid) {
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
      }

      const accessToken = generateAdminAccessToken(admin.id);
      const refreshToken = generateAdminRefreshToken(admin.id);

      return res.status(200).json({
        success: true,
        message: 'Admin login successful.',
        accessToken,
        refreshToken,
        admin: {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ─── POST /api/admin/auth/refresh ───────────────────────────────────────
router.post(
  '/refresh',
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

      if (decoded.type !== 'refresh' || decoded.role !== 'admin') {
        return res.status(401).json({ success: false, message: 'Invalid token type.' });
      }

      const admin = await prisma.admin.findUnique({ where: { id: decoded.sub } });
      if (!admin || !admin.isActive) {
        return res.status(401).json({ success: false, message: 'Admin not found or deactivated.' });
      }

      const newAccessToken = generateAdminAccessToken(admin.id);
      const newRefreshToken = generateAdminRefreshToken(admin.id);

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

module.exports = router;
