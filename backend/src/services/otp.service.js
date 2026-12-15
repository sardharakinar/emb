const env = require('../config/env');
const { OtpVerification } = require('../models');
const AppError = require('../utils/app-error');
const CODES = require('../constants/error-codes');
const { hmac, safeEqual, numericCode } = require('../utils/crypto');
const { sendOtpSms } = require('./sms.service');

const HOUR = 60 * 60 * 1000;

function hashOtp({ mobile, purpose, code }) {
  return hmac(env.OTP_SECRET, `${purpose}|${mobile}|${code}`);
}

async function requestOtp({ mobile, purpose, ip }) {
  const now = Date.now();

  const latest = await OtpVerification.findOne({ mobile, purpose }).sort({ createdAt: -1 }).lean();
  if (latest) {
    const waitMs = latest.createdAt.getTime() + env.OTP_RESEND_SEC * 1000 - now;
    if (waitMs > 0) {
      const retryAfterSec = Math.ceil(waitMs / 1000);
      throw new AppError(429, CODES.OTP_COOLDOWN, `Please wait ${retryAfterSec} seconds before asking for a new OTP`, { retryAfterSec });
    }
  }

  const since = new Date(now - HOUR);
  const [perMobile, perIp] = await Promise.all([
    OtpVerification.countDocuments({ mobile, purpose, createdAt: { $gte: since } }),
    ip ? OtpVerification.countDocuments({ ip, createdAt: { $gte: since } }) : 0,
  ]);
  if (perMobile >= env.OTP_MAX_PER_HOUR || perIp >= env.OTP_MAX_PER_IP_HOUR) {
    throw new AppError(429, CODES.OTP_LIMIT, 'Too many OTP requests. Please try again after an hour.');
  }

  await OtpVerification.updateMany({ mobile, purpose, consumedAt: null }, { $set: { consumedAt: new Date(now) } });

  const code = numericCode(6);
  const otp = await OtpVerification.create({
    mobile,
    purpose,
    otpHash: hashOtp({ mobile, purpose, code }),
    expiresAt: new Date(now + env.OTP_TTL_MIN * 60 * 1000),
    ip,
  });

  try {
    await sendOtpSms({ mobile, code });
  } catch (err) {
    await OtpVerification.deleteOne({ _id: otp._id });
    throw err;
  }

  return { code, expiresInSec: env.OTP_TTL_MIN * 60, resendInSec: env.OTP_RESEND_SEC };
}

async function checkOtp({ mobile, purpose, code }) {
  const now = new Date();
  const pending = await OtpVerification.findOne({ mobile, purpose, consumedAt: null, expiresAt: { $gt: now } })
    .sort({ createdAt: -1 })
    .lean();
  if (!pending) throw new AppError(400, CODES.OTP_EXPIRED, 'This OTP has expired. Please ask for a new one.');

  const counted = await OtpVerification.findOneAndUpdate(
    { _id: pending._id, consumedAt: null, attempts: { $lt: env.OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { new: true, projection: '+otpHash' },
  ).lean();
  if (!counted) {
    throw new AppError(429, CODES.OTP_TOO_MANY_ATTEMPTS, 'Too many wrong attempts. Please ask for a new OTP.');
  }

  if (!safeEqual(counted.otpHash, hashOtp({ mobile, purpose, code }))) {
    const attemptsLeft = env.OTP_MAX_ATTEMPTS - counted.attempts;
    if (attemptsLeft <= 0) {
      throw new AppError(429, CODES.OTP_TOO_MANY_ATTEMPTS, 'Too many wrong attempts. Please ask for a new OTP.');
    }
    throw new AppError(400, CODES.OTP_INVALID, 'The OTP is not correct', { attemptsLeft });
  }

  return {
    id: counted._id,
    consume: async () => {
      const done = await OtpVerification.updateOne({ _id: counted._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
      if (done.modifiedCount !== 1) throw new AppError(400, CODES.OTP_EXPIRED, 'This OTP was already used. Please ask for a new one.');
    },
    keep: () => OtpVerification.updateOne({ _id: counted._id, attempts: { $gt: 0 } }, { $inc: { attempts: -1 } }),
  };
}

module.exports = { requestOtp, checkOtp, hashOtp };
