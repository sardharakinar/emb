const { Schema, model } = require('mongoose');

const auditLogSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'AdminUser', required: true },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    entity: { type: String, required: true, trim: true, maxlength: 60 },
    entityId: { type: Schema.Types.ObjectId },
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditLogSchema.index({ entity: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

module.exports = model('AuditLog', auditLogSchema, 'auditLogs');
