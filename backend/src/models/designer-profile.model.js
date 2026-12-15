const { Schema, model } = require('mongoose');
const softDelete = require('./plugins/soft-delete');
const toJSON = require('./plugins/to-json');
const { AVAILABILITY, DESIGN_CATEGORIES, RATE_UNITS } = require('../constants');

const designerProfileSchema = new Schema(
  {
    worker: { type: Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    city: { type: Schema.Types.ObjectId, ref: 'Location', required: true },
    area: { type: Schema.Types.ObjectId, ref: 'Location' },
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    designCategories: {
      type: [{ type: String, enum: DESIGN_CATEGORIES }],
      validate: { validator: (v) => v.length >= 1, message: 'choose at least one design category' },
    },
    software: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    products: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    rate: {
      amount: { type: Number, min: 0 },
      maxAmount: { type: Number, min: 0 },
      per: { type: String, enum: RATE_UNITS },
    },
    availability: { type: String, enum: AVAILABILITY, default: 'available' },
    headline: { type: String, trim: true, maxlength: 120 },
    portfolio: { type: [{ type: Schema.Types.ObjectId, ref: 'PortfolioFile' }], default: [] },
    isListed: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    featuredUntil: Date,
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

designerProfileSchema.plugin(softDelete);
designerProfileSchema.plugin(toJSON);

designerProfileSchema.index({ worker: 1 }, { unique: true });
designerProfileSchema.index({ user: 1 }, { unique: true });
designerProfileSchema.index({ isListed: 1, isFeatured: -1, lastActiveAt: -1, _id: -1 });
designerProfileSchema.index({ isListed: 1, city: 1, isFeatured: -1, lastActiveAt: -1, _id: -1 });
designerProfileSchema.index({ createdAt: -1, _id: -1 });
designerProfileSchema.index({ isFeatured: 1, featuredUntil: -1 });
designerProfileSchema.index({ software: 1 });

module.exports = model('DesignerProfile', designerProfileSchema, 'designerProfiles');
