const AppError = require('../utils/app-error');

module.exports = (req, res, next) => next(AppError.notFound(`Route ${req.method} ${req.path}`));
