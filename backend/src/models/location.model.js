const { Schema, model } = require('mongoose');
const toJSON = require('./plugins/to-json');
const localizedName = require('./schemas/localized-name');
const point = require('./schemas/point');
const { LOCATION_TYPES } = require('../constants');

const PARENT_TYPE = { state: 'country', city: 'state', area: 'city' };

const locationSchema = new Schema(
  {
    type: { type: String, enum: LOCATION_TYPES, required: true },
    name: { type: localizedName, required: true },
    slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9-]+$/ },
    parent: { type: Schema.Types.ObjectId, ref: 'Location', default: null },
    ancestors: { type: [{ type: Schema.Types.ObjectId, ref: 'Location' }], default: [] },
    point: { type: point, default: undefined },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

locationSchema.pre('validate', async function checkParent() {
  if (this.type === 'country') {
    if (this.parent) this.invalidate('parent', 'a country has no parent');
    this.ancestors = [];
    return;
  }
  if (!this.parent) {
    this.invalidate('parent', `a ${this.type} needs a parent ${PARENT_TYPE[this.type]}`);
    return;
  }
  if (!this.isNew && !this.isModified('parent')) return;
  const parent = await this.constructor.findById(this.parent).select('type ancestors').lean();
  if (!parent || parent.type !== PARENT_TYPE[this.type]) {
    this.invalidate('parent', `parent must be a ${PARENT_TYPE[this.type]}`);
    return;
  }
  this.ancestors = [...parent.ancestors, parent._id];
});

locationSchema.plugin(toJSON);

locationSchema.index({ type: 1, parent: 1, slug: 1 }, { unique: true });
locationSchema.index({ type: 1, parent: 1, isActive: 1, sortOrder: 1 });
locationSchema.index({ ancestors: 1 });
locationSchema.index({ point: '2dsphere' });

module.exports = model('Location', locationSchema, 'locations');
