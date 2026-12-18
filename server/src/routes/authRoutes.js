const express = require('express');
const { rateLimit } = require('express-rate-limit');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { registerRules, loginRules } = require('../validators/authValidator');
const buildAuthController = require('../controllers/authController');

function authRoutes(config) {
  const router = express.Router();
  const ctrl = buildAuthController(config);

  // Slows down password guessing: limited attempts per IP per 15 minutes.
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.authRateLimit ?? 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { message: 'Too many attempts. Please try again in 15 minutes.' } },
  });

  router.post('/register', authLimiter, registerRules, validate, asyncHandler(ctrl.register));
  router.post('/login', authLimiter, loginRules, validate, asyncHandler(ctrl.login));
  router.get('/me', requireAuth(config), ctrl.me);

  return router;
}

module.exports = authRoutes;
