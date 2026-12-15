const { Schema, model } = require('mongoose');
const softDelete = require('./plugins/soft-delete');
const toJSON = require('./plugins/to-json');
const localizedName = require('./schemas/localized-name');

const jobCategorySchema = new Schema(
  {
    name: { type: localizedName, required: true },
    slug: { type: String, required: true, trim: true, lowercase: true, match: /^[a-z0-9-]+$/ },
    icon: { type: String, trim: true, maxlength: 60 },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    jobCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

jobCategorySchema.plugin(softDelete);
jobCategorySchema.plugin(toJSON);

jobCategorySchema.index({ slug: 1 }, { unique: true });
jobCategorySchema.index({ isActive: 1, sortOrder: 1 });

module.exports = model('JobCategory', jobCategorySchema, 'jobCategories');
