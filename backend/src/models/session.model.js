const { Schema, model } = require('mongoose');

const sessionSchema = new Schema(
  {
    subjectType: { type: String, enum: ['user', 'admin'], required: true },
    subject: { type: Schema.Types.ObjectId, required: true, refPath: 'subjectModel' },
    subjectModel: { type: String, enum: ['User', 'AdminUser'], required: true },
    refreshTokenHash: { type: String, required: true, select: false },
    family: { type: String, required: true },
    userAgent: { type: String, maxlength: 300 },
    ip: String,
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    revokedReason: { type: String, enum: ['rotated', 'logout', 'logout-all', 'reuse', 'password-change', 'blocked', 'account-deleted'] },
  },
  { timestamps: true },
);

sessionSchema.index({ refreshTokenHash: 1 }, { unique: true });
sessionSchema.index({ subject: 1, revokedAt: 1 });
sessionSchema.index({ family: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = model('Session', sessionSchema, 'sessions');
