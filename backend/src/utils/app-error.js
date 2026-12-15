const CODES = require('../constants/error-codes');

class AppError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = 'Bad request', details) {
    return new AppError(400, CODES.BAD_REQUEST, message, details);
  }

  static validation(details) {
    return new AppError(400, CODES.VALIDATION_ERROR, 'Some fields are invalid', details);
  }

  static unauthenticated(message = 'Please log in') {
    return new AppError(401, CODES.UNAUTHENTICATED, message);
  }

  static forbidden(message = 'You do not have permission to do this') {
    return new AppError(403, CODES.FORBIDDEN, message);
  }

  static notFound(what = 'Resource') {
    return new AppError(404, CODES.NOT_FOUND, `${what} not found`);
  }

  static conflict(message, details) {
    return new AppError(409, CODES.CONFLICT, message, details);
  }
}

module.exports = AppError;
