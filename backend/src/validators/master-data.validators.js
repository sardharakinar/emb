const { z } = require('zod');
const { objectId } = require('./common');
const { LOCATION_TYPES, MASTER_DATA_TYPES } = require('../constants');

const listLocations = {
  query: z
    .object({
      type: z.enum(LOCATION_TYPES),
      parent: objectId.optional(),
    })
    .refine((q) => q.type === 'country' || q.parent, { message: 'parent is required unless type is country', path: ['parent'] }),
};

const listMasterData = {
  query: z.object({ type: z.enum(MASTER_DATA_TYPES) }),
};

module.exports = { listLocations, listMasterData };
