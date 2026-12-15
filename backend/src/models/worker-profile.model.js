const { Schema, model } = require('mongoose');
const softDelete = require('./plugins/soft-delete');
const toJSON = require('./plugins/to-json');
const { JOB_TYPES, PAYMENT_TYPES, AVAILABILITY, MOBILE_REGEX } = require('../constants');

const workerProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    photo: { type: Schema.Types.ObjectId, ref: 'PortfolioFile' },
    whatsapp: { type: String, trim: true, match: MOBILE_REGEX },
    city: { type: Schema.Types.ObjectId, ref: 'Location', required: true },
    area: { type: Schema.Types.ObjectId, ref: 'Location' },
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    isFresher: { type: Boolean, default: true },
    categories: {
      type: [{ type: Schema.Types.ObjectId, ref: 'JobCategory' }],
      validate: { validator: (v) => v.length <= 5, message: 'choose up to 5 categories' },
    },
    skills: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    software: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    expectedSalary: {
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
      paymentType: { type: String, enum: PAYMENT_TYPES },
    },
    jobTypes: { type: [{ type: String, enum: JOB_TYPES }], default: [] },
    availability: { type: String, enum: AVAILABILITY, default: 'available' },
    about: { type: String, trim: true, maxlength: 1000 },
    portfolio: { type: [{ type: Schema.Types.ObjectId, ref: 'PortfolioFile' }], default: [] },
    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true },
);

workerProfileSchema.path('expectedSalary.max').validate(function maxAboveMin(max) {
  const min = this.expectedSalary && this.expectedSalary.min;
  return max == null || min == null || max >= min;
}, 'expected salary max must be at least min');

workerProfileSchema.path('portfolio').validate((v) => v.length <= 20, 'up to 20 portfolio images');

workerProfileSchema.plugin(softDelete);
workerProfileSchema.plugin(toJSON);

workerProfileSchema.index({ user: 1 }, { unique: true });
workerProfileSchema.index({ city: 1, area: 1, experienceYears: 1 });
workerProfileSchema.index({ categories: 1, city: 1 });

module.exports = model('WorkerProfile', workerProfileSchema, 'workerProfiles');
