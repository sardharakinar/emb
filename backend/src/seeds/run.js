const slugify = require('../utils/slugify');
const { JobCategory, Location, MasterData, WebsiteSetting } = require('../models');
const categories = require('./categories');
const locations = require('./locations');
const masterData = require('./master-data');
const settings = require('./settings');

async function upsertLocation({ type, slug, name, parent, sortOrder, point }) {
  const existing = await Location.findOne({ type, slug, parent: parent ? parent._id : null });
  if (existing) {
    existing.name = name;
    existing.sortOrder = sortOrder;
    if (point && !existing.point) existing.point = point;
    await existing.save();
    return existing;
  }
  return Location.create({ type, slug, name, parent: parent ? parent._id : null, sortOrder, point });
}

async function seedCategories() {
  await Promise.all(
    categories.map((c, i) =>
      JobCategory.updateOne({ slug: c.slug }, { $set: { name: c.name, icon: c.icon, sortOrder: i + 1 }, $setOnInsert: { isActive: true } }, { upsert: true }),
    ),
  );
  return categories.length;
}

async function seedLocations() {
  let count = 1;
  const country = await upsertLocation({ type: 'country', ...locations.country, sortOrder: 1 });
  for (const [si, s] of locations.states.entries()) {
    const state = await upsertLocation({ type: 'state', slug: s.slug, name: s.name, parent: country, sortOrder: si + 1 });
    count += 1;
    for (const [ci, c] of s.cities.entries()) {
      const city = await upsertLocation({ type: 'city', slug: c.slug, name: c.name, parent: state, sortOrder: ci + 1 });
      count += 1;
      for (const [ai, { name, point }] of c.areas.entries()) {
        await upsertLocation({ type: 'area', slug: slugify(name.en), name, parent: city, sortOrder: ai + 1, point });
        count += 1;
      }
    }
  }
  return count;
}

async function seedMasterData() {
  let count = 0;
  for (const [type, items] of Object.entries(masterData)) {
    await Promise.all(
      items.map((name, i) =>
        MasterData.updateOne({ type, slug: slugify(name.en) }, { $set: { name, sortOrder: i + 1 }, $setOnInsert: { isActive: true } }, { upsert: true }),
      ),
    );
    count += items.length;
  }
  return count;
}

async function seedSettings() {
  const { key, ...defaults } = settings;
  await WebsiteSetting.updateOne({ key }, { $setOnInsert: defaults }, { upsert: true, runValidators: true });
  return 1;
}

async function runSeed() {
  return {
    categories: await seedCategories(),
    locations: await seedLocations(),
    masterData: await seedMasterData(),
    settings: await seedSettings(),
  };
}

module.exports = { runSeed };
