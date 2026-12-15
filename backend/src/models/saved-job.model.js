const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');

const savedJobSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    job: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

savedJobSchema.plugin(toJSON);

savedJobSchema.index({ user: 1, job: 1 }, { unique: true });
savedJobSchema.index({ user: 1, createdAt: -1 });

module.exports = model('SavedJob', savedJobSchema, 'savedJobs');
