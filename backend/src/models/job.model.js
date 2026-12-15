const crypto = require('node:crypto');
const { Schema, model } = require('mongoose');
const softDelete = require('./plugins/soft-delete');
const toJSON = require('./plugins/to-json');
const point = require('./schemas/point');
const slugify = require('../utils/slugify');
const { jobFingerprint } = require('../utils/fingerprint');
const { JOB_STATUS, JOB_TYPES, PAYMENT_TYPES, MOBILE_REGEX } = require('../constants');

const jobSchema = new Schema(
  {
    employer: { type: Schema.Types.ObjectId, ref: 'EmployerProfile', required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    slug: { type: String, trim: true },
    category: { type: Schema.Types.ObjectId, ref: 'JobCategory', required: true },
    companyName: { type: String, required: true, trim: true, maxlength: 120 },
    city: { type: Schema.Types.ObjectId, ref: 'Location', required: true },
    area: { type: Schema.Types.ObjectId, ref: 'Location' },
    address: { type: String, trim: true, maxlength: 300 },
    location: { type: point, default: undefined },
    salary: {
      min: { type: Number, min: 0 },
      max: { type: Number, min: 0 },
      paymentType: { type: String, enum: PAYMENT_TYPES, required: true },
      negotiable: { type: Boolean, default: false },
    },
    experience: {
      min: { type: Number, min: 0, max: 60, default: 0 },
      max: { type: Number, min: 0, max: 60 },
      fresherAllowed: { type: Boolean, default: false },
    },
    education: { type: String, trim: true, lowercase: true },
    jobType: { type: String, enum: JOB_TYPES, required: true },
    workFromHome: { type: Boolean, default: false },
    vacancies: { type: Number, min: 1, max: 500, default: 1 },
    skills: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    products: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    description: { type: String, required: true, trim: true, minlength: 20, maxlength: 5000 },
    contactNumber: { type: String, required: true, trim: true, match: MOBILE_REGEX },
    whatsappNumber: { type: String, trim: true, match: MOBILE_REGEX },
    deadline: Date,
    status: { type: String, enum: Object.values(JOB_STATUS), default: JOB_STATUS.DRAFT },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    submittedAt: Date,
    approvedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
    approvedAt: Date,
    expiresAt: Date,
    closedAt: Date,
    expiryNoticeAt: Date,
    alertsSentAt: Date,
    isFeatured: { type: Boolean, default: false },
    featuredUntil: Date,
    fingerprint: { type: String },
    counts: {
      views: { type: Number, default: 0, min: 0 },
      applications: { type: Number, default: 0, min: 0 },
      contacts: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true },
);

jobSchema.path('salary.max').validate(function salaryRange(max) {
  const min = this.salary && this.salary.min;
  return max == null || min == null || max >= min;
}, 'salary max must be at least min');

jobSchema.path('experience.max').validate(function experienceRange(max) {
  const min = this.experience && this.experience.min;
  return max == null || min == null || max >= min;
}, 'experience max must be at least min');

jobSchema.pre('validate', function setDerivedFields() {
  if (!this.slug || this.isModified('title')) {
    this.slug = `${slugify(this.title) || 'job'}-${crypto.randomBytes(3).toString('hex')}`;
  }
  if (this.isModified('title') || this.isModified('category') || this.isModified('city') || this.isModified('area') || this.isNew) {
    this.fingerprint = jobFingerprint(this);
  }
});

jobSchema.virtual('isOpen').get(function isOpen() {
  return this.status === JOB_STATUS.APPROVED && (!this.expiresAt || this.expiresAt > new Date());
});

jobSchema.plugin(softDelete);
jobSchema.plugin(toJSON);

jobSchema.index({ slug: 1 }, { unique: true });
jobSchema.index({ status: 1, approvedAt: -1, _id: -1 });
jobSchema.index({ status: 1, city: 1, approvedAt: -1, _id: -1 });
jobSchema.index({ status: 1, city: 1, category: 1, approvedAt: -1, _id: -1 });
jobSchema.index({ status: 1, area: 1, approvedAt: -1, _id: -1 });
jobSchema.index({ status: 1, isFeatured: 1, approvedAt: -1, _id: -1 });
jobSchema.index({ status: 1, expiresAt: 1 });
jobSchema.index({ status: 1, alertsSentAt: 1, approvedAt: -1 });
jobSchema.index({ status: 1, submittedAt: 1, _id: 1 });
jobSchema.index({ status: 1, createdAt: -1, _id: -1 });
jobSchema.index({ createdAt: -1, _id: -1 });
jobSchema.index({ employer: 1, status: 1, approvedAt: -1, _id: -1 });
jobSchema.index({ employer: 1, updatedAt: -1, _id: -1 });
jobSchema.index({ fingerprint: 1, status: 1 });
jobSchema.index({ location: '2dsphere' });

module.exports = model('Job', jobSchema, 'jobs');
