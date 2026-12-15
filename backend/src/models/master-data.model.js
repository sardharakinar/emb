const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');
const localizedName = require('./schemas/localized-name');
const { MASTER_DATA_TYPES } = require('../constants');

const masterDataSchema = new Schema(
  {
    type: { type: String, enum: MASTER_DATA_TYPES, required: true },
    name: { type: localizedName, required: true },
    slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9-]+$/ },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

masterDataSchema.plugin(toJSON);

masterDataSchema.index({ type: 1, slug: 1 }, { unique: true });
masterDataSchema.index({ type: 1, isActive: 1, sortOrder: 1 });

module.exports = model('MasterData', masterDataSchema, 'masterData');
