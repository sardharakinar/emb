const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const { fail } = require('../utils/api-response');
const CODES = require('../constants/error-codes');
const { safeEqual } = require('../utils/crypto');

function isInternal(req) {
  const key = req.get('x-internal-key');
  return Boolean(env.INTERNAL_API_KEY && key && safeEqual(key, env.INTERNAL_API_KEY));
}

function limiter({ windowMin, max, message, skipInternal = false }) {
  return rateLimit({
    windowMs: windowMin * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => env.isTest || (skipInternal && isInternal(req)),
    handler: (req, res) => fail(res, 429, CODES.RATE_LIMITED, message),
  });
}

const apiLimiter = limiter({
  windowMin: env.RATE_LIMIT_WINDOW_MIN,
  max: env.RATE_LIMIT_MAX,
  message: 'Too many requests. Please wait a few minutes and try again.',
  skipInternal: true,
});

const otpRequestLimiter = limiter({
  windowMin: 15,
  max: 10,
  message: 'Too many OTP requests from this network. Please try again later.',
});

const otpVerifyLimiter = limiter({
  windowMin: 15,
  max: 30,
  message: 'Too many OTP attempts. Please try again later.',
});

const adminLoginLimiter = limiter({
  windowMin: 15,
  max: 10,
  message: 'Too many login attempts. Please try again later.',
});

module.exports = { isInternal, limiter, apiLimiter, otpRequestLimiter, otpVerifyLimiter, adminLoginLimiter };
