const { Location, JobCategory } = require('../models');

function place(doc) {
  if (!doc || !doc._id) return null;
  return { id: String(doc._id), slug: doc.slug, name: doc.name };
}

async function resolvePlaces({ city, area, categories }) {
  const resolved = { city: null, area: null, categories: [], missing: false };
  if (city) {
    resolved.city = await Location.findOne({ type: 'city', slug: city, isActive: true }).select('slug name').lean();
    if (!resolved.city) resolved.missing = true;
  }
  if (area && !resolved.missing) {
    const filter = { type: 'area', slug: area, isActive: true };
    if (resolved.city) filter.parent = resolved.city._id;
    resolved.area = await Location.findOne(filter).select('slug name parent point').lean();
    if (!resolved.area) resolved.missing = true;
  }
  if (categories && categories.length && !resolved.missing) {
    resolved.categories = await JobCategory.find({ slug: { $in: categories }, isActive: true }).select('slug name').lean();
    if (!resolved.categories.length) resolved.missing = true;
  }
  return resolved;
}

function resolvedMeta(resolved) {
  return {
    city: place(resolved.city),
    area: place(resolved.area),
    categories: resolved.categories.map(place),
  };
}

module.exports = { place, resolvePlaces, resolvedMeta };
