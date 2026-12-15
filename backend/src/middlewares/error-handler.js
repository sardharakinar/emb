const mongoose = require('mongoose');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { fail } = require('../utils/api-response');
const logger = require('../config/logger');

function toAppError(err) {
  if (err instanceof AppError) return err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return AppError.validation(details);
  }

  if (err instanceof mongoose.Error.CastError) {
    return new AppError(400, CODES.INVALID_ID, `Invalid value for ${err.path}`);
  }

  if (err && err.code === 11000) {
    const fields = Object.keys(err.keyValue || err.keyPattern || {});
    return new AppError(409, CODES.DUPLICATE, 'This record already exists', { fields });
  }

  if (err && err.type === 'entity.parse.failed') {
    return AppError.badRequest('Request body is not valid JSON');
  }

  if (err && err.type === 'entity.too.large') {
    return new AppError(413, CODES.BAD_REQUEST, 'Request body is too large');
  }

  return null;
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const appError = toAppError(err);
  if (appError) {
    if (appError.statusCode >= 500) logger.error({ err }, appError.message);
    return fail(res, appError.statusCode, appError.code, appError.message, appError.details);
  }

  logger.error({ err, path: req.path }, 'Unhandled error');
  return fail(res, 500, CODES.INTERNAL, 'Something went wrong. Please try again.');
}

module.exports = errorHandler;
