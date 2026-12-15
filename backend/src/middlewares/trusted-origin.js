const env = require('../config/env');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');

function trustedOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin && !env.corsOrigins.includes(origin)) {
    throw new AppError(403, CODES.UNTRUSTED_ORIGIN, 'Request origin is not allowed');
  }
  next();
}

module.exports = trustedOrigin;
