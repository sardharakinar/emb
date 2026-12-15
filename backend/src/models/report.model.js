const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');
const { REPORT_TARGETS, REPORT_REASONS, REPORT_STATUS } = require('../constants');

const reportSchema = new Schema(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: REPORT_TARGETS, required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: REPORT_STATUS, default: 'open' },
    action: { type: String, trim: true, maxlength: 500 },
    handledBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
    resolvedAt: Date,
  },
  { timestamps: true },
);

reportSchema.plugin(toJSON);

reportSchema.index({ status: 1, createdAt: -1, _id: -1 });
reportSchema.index({ createdAt: -1, _id: -1 });
reportSchema.index({ targetType: 1, targetId: 1 });
reportSchema.index({ reporter: 1, targetType: 1, targetId: 1 }, { unique: true });

module.exports = model('Report', reportSchema, 'reports');
