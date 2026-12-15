const { Router } = require('express');
const env = require('../config/env');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { safeEqual } = require('../utils/crypto');
const { ok } = require('../utils/api-response');
const { limiter } = require('../middlewares/rate-limit');
const { runOnce } = require('../jobs/scheduler');

const router = Router();

function requireCronSecret(req, res, next) {
  if (!env.CRON_SECRET) return next(new AppError(404, CODES.NOT_FOUND, 'Route not found'));
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || !safeEqual(token, env.CRON_SECRET)) return next(new AppError(401, CODES.UNAUTHENTICATED, 'Invalid cron secret'));
  return next();
}

router.post(
  '/tasks',
  limiter({ windowMin: 5, max: 10, message: 'Too many task runs' }),
  requireCronSecret,
  async (req, res) => {
    res.set('Cache-Control', 'no-store');
    return ok(res, await runOnce());
  },
);

module.exports = router;
