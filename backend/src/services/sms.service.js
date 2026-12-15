const env = require('../config/env');
const logger = require('../config/logger');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { maskMobile } = require('../utils/mobile');

const outbox = [];

const providers = {
  async console({ mobile, code }) {
    if (env.isTest) {
      outbox.push({ mobile, code, at: new Date() });
      return;
    }
    logger.warn({ to: maskMobile(mobile), devCode: code }, 'OTP (console SMS provider, development only)');
  },

  async msg91({ mobile, code }) {
    const url = new URL('https://control.msg91.com/api/v5/otp');
    url.searchParams.set('template_id', env.MSG91_TEMPLATE_ID);
    url.searchParams.set('mobile', mobile.replace(/^\+/, ''));
    url.searchParams.set('otp', code);
    url.searchParams.set('otp_expiry', String(env.OTP_TTL_MIN));

    let body;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { authkey: env.MSG91_AUTH_KEY, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      body = await res.json().catch(() => ({}));
      if (!res.ok || body.type !== 'success') throw new Error(body.message || `HTTP ${res.status}`);
    } catch (err) {
      logger.error({ err: err.message, to: maskMobile(mobile) }, 'MSG91 send failed');
      throw new AppError(502, CODES.SMS_FAILED, 'Could not send the OTP SMS. Please try again in a minute.');
    }
  },
};

async function sendOtpSms({ mobile, code }) {
  return providers[env.SMS_PROVIDER]({ mobile, code });
}

module.exports = { sendOtpSms, outbox };
