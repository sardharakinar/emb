const { Schema, model } = require('mongoose');
const { OTP_PURPOSES, MOBILE_REGEX } = require('../constants');

const otpVerificationSchema = new Schema(
  {
    mobile: { type: String, required: true, match: MOBILE_REGEX },
    otpHash: { type: String, required: true, select: false },
    purpose: { type: String, enum: OTP_PURPOSES, required: true },
    attempts: { type: Number, default: 0, min: 0 },
    expiresAt: { type: Date, required: true },
    consumedAt: Date,
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

otpVerificationSchema.index({ mobile: 1, purpose: 1, createdAt: -1 });
otpVerificationSchema.index({ ip: 1, createdAt: -1 });
otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

module.exports = model('OtpVerification', otpVerificationSchema, 'otpVerifications');
