const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');
const { ADMIN_ROLES, USER_STATUS } = require('../constants');
const { PERMISSIONS } = require('../constants/permissions');

const adminUserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ADMIN_ROLES), required: true },
    permissions: { type: [{ type: String, enum: PERMISSIONS }], default: [] },
    status: { type: String, enum: Object.values(USER_STATUS), default: USER_STATUS.ACTIVE },
    twoFactor: {
      enabled: { type: Boolean, default: false },
      secret: { type: String, select: false },
    },
    failedLoginCount: { type: Number, default: 0, min: 0 },
    lockedUntil: Date,
    passwordChangedAt: Date,
    lastLoginAt: Date,
  },
  { timestamps: true },
);

adminUserSchema.plugin(toJSON);

adminUserSchema.index({ email: 1 }, { unique: true });

module.exports = model('AdminUser', adminUserSchema, 'adminUsers');
