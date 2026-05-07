require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const { errorHandler } = require('./middleware/errorHandler');
const { initScheduler } = require('./services/schedulerService');

// ─── Route imports ───────────────────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const subscriberRoutes = require('./routes/subscribers');
const scheduleRoutes = require('./routes/schedules');
const paymentRoutes = require('./routes/payments');
const complaintRoutes = require('./routes/complaints');
const notificationRoutes = require('./routes/notifications');
const ratingRoutes = require('./routes/ratings');

// Admin routes
const adminAuthRoutes = require('./routes/admin/auth');
const adminDashboardRoutes = require('./routes/admin/dashboard');
const adminSubscriberRoutes = require('./routes/admin/subscribers');
const adminScheduleRoutes = require('./routes/admin/schedules');
const adminPaymentRoutes = require('./routes/admin/payments');
const adminComplaintRoutes = require('./routes/admin/complaints');
const adminNotificationRoutes = require('./routes/admin/notifications');

// ─── App setup ────────────────────────────────────────────────────────────────
const app = express();

// Security headers
app.use(helmet());

// CORS – allow all origins in development; restrict in production via env
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:3000', 'http://localhost:8080', 'http://localhost:5173'];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl)
      if (!origin) return callback(null, true);
      if (
        process.env.NODE_ENV !== 'production' ||
        allowedOrigins.includes(origin)
      ) {
        return callback(null, true);
      }
      callback(new Error(`Origin ${origin} not allowed by CORS.`));
    },
    credentials: true,
  })
);

// Request logging
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Body parsers
// NOTE: /api/payments/webhook needs raw body for signature verification;
// express.raw() is applied in that router before express.json() sees it.
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'CleanKam API',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

// ─── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/subscribers', subscriberRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ratings', ratingRoutes);

// Admin
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin/dashboard', adminDashboardRoutes);
app.use('/api/admin/subscribers', adminSubscriberRoutes);
app.use('/api/admin/schedules', adminScheduleRoutes);
app.use('/api/admin/payments', adminPaymentRoutes);
app.use('/api/admin/complaints', adminComplaintRoutes);
app.use('/api/admin/notifications', adminNotificationRoutes);

// ─── 404 Handler ──────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || '3000', 10);

app.listen(PORT, () => {
  console.log(`\n🚛  CleanKam API running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
  console.log(`   Health: http://localhost:${PORT}/health\n`);

  // Start cron jobs
  initScheduler();
});

module.exports = app;
