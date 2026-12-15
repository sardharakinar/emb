const { Schema, model } = require('mongoose');
const { CONTACT_CHANNELS } = require('../constants');

const contactLogSchema = new Schema(
  {
    from: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    toUser: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    job: { type: Schema.Types.ObjectId, ref: 'Job' },
    channel: { type: String, enum: CONTACT_CHANNELS, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

contactLogSchema.index({ toUser: 1, createdAt: -1 });
contactLogSchema.index({ from: 1, createdAt: -1 });

module.exports = model('ContactLog', contactLogSchema, 'contactLogs');
