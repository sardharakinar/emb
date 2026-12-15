const crypto = require('node:crypto');

function normalizeTitle(title) {
  return String(title).toLowerCase().replace(/[^a-z0-9ऀ-ॿ઀-૿]+/g, ' ').trim();
}

function jobFingerprint({ employer, category, city, area, title }) {
  const raw = [employer, category, city, area || '', normalizeTitle(title)].map(String).join('|');
  return crypto.createHash('sha256').update(raw).digest('hex');
}

module.exports = { jobFingerprint, normalizeTitle };
