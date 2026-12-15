const { Schema, model } = require('mongoose');
const softDelete = require('./plugins/soft-delete');
const toJSON = require('./plugins/to-json');
const { USER_ROLES, USER_STATUS, LANGUAGES, MOBILE_REGEX } = require('../constants');

const userSchema = new Schema(
  {
    mobile: { type: String, required: true, trim: true, match: [MOBILE_REGEX, 'mobile must be in E.164 format, e.g. +919876543210'] },
    role: { type: String, enum: Object.values(USER_ROLES), required: true },
    status: { type: String, enum: Object.values(USER_STATUS), default: USER_STATUS.ACTIVE },
    isVerified: { type: Boolean, default: false },
    preferredLanguage: { type: String, enum: LANGUAGES, default: 'en' },
    notifyBy: {
      whatsapp: { type: Boolean, default: false },
      sms: { type: Boolean, default: false },
    },
    lastLoginAt: Date,
  },
  { timestamps: true },
);

userSchema.plugin(softDelete);
userSchema.plugin(toJSON);

userSchema.index({ mobile: 1 }, { unique: true, partialFilterExpression: { deletedAt: { $type: 'null' } } });
userSchema.index({ role: 1, status: 1, createdAt: -1, _id: -1 });
userSchema.index({ role: 1, createdAt: -1, _id: -1 });
userSchema.index({ createdAt: -1, _id: -1 });

module.exports = model('User', userSchema, 'users');
