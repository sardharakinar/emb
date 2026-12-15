const { JobCategory, Location, MasterData, WebsiteSetting } = require('../models');

const NAME_FIELDS = 'name slug sortOrder';

async function listCategories() {
  return JobCategory.find({ isActive: true }).select(`${NAME_FIELDS} icon jobCount`).sort({ sortOrder: 1, 'name.en': 1 }).lean({ virtuals: false });
}

async function listLocations({ type, parent }) {
  const filter = { type, isActive: true };
  if (type !== 'country') filter.parent = parent;
  return Location.find(filter).select(`${NAME_FIELDS} type parent point`).sort({ sortOrder: 1, 'name.en': 1 }).lean();
}

async function listMasterData({ type }) {
  return MasterData.find({ type, isActive: true }).select(`${NAME_FIELDS} type`).sort({ sortOrder: 1, 'name.en': 1 }).lean();
}

async function getPublicSettings() {
  const settings = await WebsiteSetting.findOne({ key: 'main' })
    .select('siteName logoUrl theme contact seo languages jobExpiryDays')
    .lean();
  return settings;
}

module.exports = { listCategories, listLocations, listMasterData, getPublicSettings };
