const { AuditLog } = require('../../models');

function plain(value) {
  if (value == null) return undefined;
  return JSON.parse(JSON.stringify(value));
}

function record(actor, { action, entity, entityId, before, after }) {
  return AuditLog.create({ actor: actor.id, action, entity, entityId, before: plain(before), after: plain(after), ip: actor.ip });
}

function pick(doc, fields) {
  if (!doc) return undefined;
  const source = typeof doc.toObject === 'function' ? doc.toObject({ transform: false }) : doc;
  const out = {};
  for (const field of fields) {
    const value = field.split('.').reduce((v, k) => (v == null ? v : v[k]), source);
    if (value !== undefined) out[field] = value;
  }
  return out;
}

module.exports = { record, pick };
