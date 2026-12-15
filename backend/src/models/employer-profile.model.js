const { Schema, model } = require('mongoose');
const softDelete = require('./plugins/soft-delete');
const toJSON = require('./plugins/to-json');
const { VERIFICATION_STATUS, GST_REGEX } = require('../constants');

const employerProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    companyName: { type: String, required: true, trim: true, maxlength: 120 },
    ownerName: { type: String, trim: true, maxlength: 80 },
    logo: { type: Schema.Types.ObjectId, ref: 'PortfolioFile' },
    gstNumber: { type: String, trim: true, uppercase: true, match: [GST_REGEX, 'invalid GST number'] },
    address: { type: String, trim: true, maxlength: 300 },
    city: { type: Schema.Types.ObjectId, ref: 'Location', required: true },
    area: { type: Schema.Types.ObjectId, ref: 'Location' },
    machineCount: { type: Number, min: 0, max: 10000 },
    products: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    about: { type: String, trim: true, maxlength: 1000 },
    verification: {
      status: { type: String, enum: VERIFICATION_STATUS, default: 'none' },
      documents: { type: [{ type: Schema.Types.ObjectId, ref: 'PortfolioFile' }], default: [] },
      note: { type: String, trim: true, maxlength: 500 },
      reviewedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
      reviewedAt: Date,
    },
  },
  { timestamps: true },
);

employerProfileSchema.virtual('isVerified').get(function isVerified() {
  return this.verification && this.verification.status === 'verified';
});

employerProfileSchema.plugin(softDelete);
employerProfileSchema.plugin(toJSON);

employerProfileSchema.index({ user: 1 }, { unique: true });
employerProfileSchema.index({ city: 1, 'verification.status': 1 });

module.exports = model('EmployerProfile', employerProfileSchema, 'employerProfiles');
