const { Schema, model } = require('mongoose');
const softDelete = require('./plugins/soft-delete');
const toJSON = require('./plugins/to-json');
const { FILE_KINDS, IMAGE_MIME_TYPES, MAX_IMAGE_BYTES, MODERATION_STATUS } = require('../constants');

const portfolioFileSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: FILE_KINDS, required: true },
    r2Key: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    mimeType: { type: String, enum: [...IMAGE_MIME_TYPES, 'application/pdf'], required: true },
    sizeBytes: { type: Number, required: true, min: 1, max: MAX_IMAGE_BYTES },
    width: { type: Number, min: 1 },
    height: { type: Number, min: 1 },
    caption: { type: String, trim: true, maxlength: 140 },
    moderation: { type: String, enum: MODERATION_STATUS, default: 'pending' },
  },
  { timestamps: true },
);

portfolioFileSchema.plugin(softDelete);
portfolioFileSchema.plugin(toJSON);

portfolioFileSchema.index({ r2Key: 1 }, { unique: true });
portfolioFileSchema.index({ owner: 1, kind: 1 });
portfolioFileSchema.index({ moderation: 1, createdAt: 1, _id: 1 });

module.exports = model('PortfolioFile', portfolioFileSchema, 'portfolioFiles');
