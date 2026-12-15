const { z } = require('zod');
const { LANGUAGES } = require('../constants');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'must be a valid id');

const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const lang = z.enum(LANGUAGES).optional();

module.exports = { objectId, pagination, lang };
