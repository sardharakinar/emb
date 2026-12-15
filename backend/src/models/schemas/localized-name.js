const { Schema } = require('mongoose');

const localizedName = new Schema(
  {
    en: { type: String, required: true, trim: true, maxlength: 120 },
    hi: { type: String, trim: true, maxlength: 120 },
    gu: { type: String, trim: true, maxlength: 120 },
  },
  { _id: false },
);

module.exports = localizedName;
