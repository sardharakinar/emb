const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');
const { JOB_TYPES } = require('../constants');

const jobAlertSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: Schema.Types.ObjectId, ref: 'JobCategory' },
    city: { type: Schema.Types.ObjectId, ref: 'Location' },
    area: { type: Schema.Types.ObjectId, ref: 'Location' },
    jobType: { type: String, enum: JOB_TYPES },
    isActive: { type: Boolean, default: true },
    lastNotifiedAt: Date,
  },
  { timestamps: true },
);

jobAlertSchema.plugin(toJSON);

jobAlertSchema.index({ user: 1, createdAt: -1 });
jobAlertSchema.index({ isActive: 1, category: 1, city: 1 });

module.exports = model('JobAlert', jobAlertSchema, 'jobAlerts');
