const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');

const SIX_MONTHS_SECONDS = 180 * 24 * 60 * 60;

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, trim: true, maxlength: 60 },
    messageKey: { type: String, required: true, trim: true, maxlength: 120 },
    params: { type: Schema.Types.Mixed, default: {} },
    link: { type: String, trim: true, maxlength: 300 },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.plugin(toJSON);

notificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ user: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: SIX_MONTHS_SECONDS });

module.exports = model('Notification', notificationSchema, 'notifications');
