const { MOBILE_REGEX } = require('../constants');

const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;

function normalizeMobile(input) {
  if (typeof input !== 'string') return null;
  let value = input.replace(/[\s\-().]/g, '');
  if (/^00\d+$/.test(value)) value = `+${value.slice(2)}`;
  if (/^[6-9]\d{9}$/.test(value)) value = `+91${value}`;
  else if (/^0[6-9]\d{9}$/.test(value)) value = `+91${value.slice(1)}`;
  else if (/^91[6-9]\d{9}$/.test(value)) value = `+${value}`;
  if (!MOBILE_REGEX.test(value)) return null;
  if (value.startsWith('+91') && !INDIAN_MOBILE.test(value)) return null;
  return value;
}

function maskMobile(mobile) {
  if (!mobile || mobile.length < 9) return mobile;
  return `${mobile.slice(0, 5)}${'•'.repeat(mobile.length - 8)}${mobile.slice(-3)}`;
}

module.exports = { normalizeMobile, maskMobile };
