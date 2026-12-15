const { dbState } = require('../config/db');
const { ok } = require('../utils/api-response');

function health(req, res) {
  const db = dbState();
  res.set('Cache-Control', 'no-store');
  return ok(res, { status: db === 'connected' ? 'ok' : 'degraded', db, uptimeSec: Math.round(process.uptime()) }, undefined, db === 'connected' ? 200 : 503);
}

module.exports = { health };
