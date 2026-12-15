const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');
const { LANGUAGES } = require('../constants');

const hexColor = { type: String, trim: true, match: /^#[0-9a-fA-F]{6}$/ };

const websiteSettingSchema = new Schema(
  {
    key: { type: String, required: true, default: 'main' },
    siteName: { type: String, required: true, trim: true, maxlength: 80 },
    logoUrl: { type: String, trim: true },
    theme: {
      primary: { ...hexColor, default: '#142D4E' },
      secondary: { ...hexColor, default: '#0D9488' },
      accent: { ...hexColor, default: '#F59E0B' },
    },
    contact: {
      phone: String,
      email: String,
      whatsapp: String,
      address: String,
    },
    seo: {
      title: { type: String, trim: true, maxlength: 70 },
      description: { type: String, trim: true, maxlength: 170 },
      ogImageUrl: String,
    },
    languages: {
      enabled: { type: [{ type: String, enum: LANGUAGES }], default: LANGUAGES },
      default: { type: String, enum: LANGUAGES, default: 'en' },
    },
    jobExpiryDays: { type: Number, min: 1, max: 365, default: 30 },
    autoApproveVerifiedEmployers: { type: Boolean, default: true },
  },
  { timestamps: true },
);

websiteSettingSchema.plugin(toJSON);

websiteSettingSchema.index({ key: 1 }, { unique: true });

module.exports = model('WebsiteSetting', websiteSettingSchema, 'websiteSettings');
