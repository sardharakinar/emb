const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');

const MAX_DEPTH = 10;

function findUnsafeKey(value, path = '', depth = 0) {
  if (depth > MAX_DEPTH || value === null || typeof value !== 'object') return null;
  for (const key of Object.keys(value)) {
    const here = path ? `${path}.${key}` : key;
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') return here;
    const nested = findUnsafeKey(value[key], here, depth + 1);
    if (nested) return nested;
  }
  return null;
}

function rejectUnsafeKeys(req, res, next) {
  for (const source of ['body', 'query', 'params']) {
    const bad = findUnsafeKey(req[source]);
    if (bad) return next(new AppError(400, CODES.UNSAFE_INPUT, 'Request contains a field name that is not allowed', { source, field: bad }));
  }
  return next();
}

module.exports = rejectUnsafeKeys;
