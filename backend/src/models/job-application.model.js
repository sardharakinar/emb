const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');
const { APPLICATION_STATUS } = require('../constants');

const statusEntry = new Schema(
  {
    status: { type: String, enum: Object.values(APPLICATION_STATUS), required: true },
    at: { type: Date, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const jobApplicationSchema = new Schema(
  {
    job: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    worker: { type: Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
    employer: { type: Schema.Types.ObjectId, ref: 'EmployerProfile', required: true },
    status: { type: String, enum: Object.values(APPLICATION_STATUS), default: APPLICATION_STATUS.APPLIED },
    coverNote: { type: String, trim: true, maxlength: 500 },
    statusHistory: { type: [statusEntry], default: () => [{ status: APPLICATION_STATUS.APPLIED }] },
  },
  { timestamps: true },
);

jobApplicationSchema.plugin(toJSON);

jobApplicationSchema.index({ job: 1, worker: 1 }, { unique: true });
jobApplicationSchema.index({ worker: 1, createdAt: -1, _id: -1 });
jobApplicationSchema.index({ employer: 1, status: 1, createdAt: -1 });
jobApplicationSchema.index({ job: 1, createdAt: -1, _id: -1 });

module.exports = model('JobApplication', jobApplicationSchema, 'jobApplications');
