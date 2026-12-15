const { Job, DesignerProfile, Location, JobCategory } = require('../models');
const { JOB_STATUS } = require('../constants');

const PAGE_SIZE = 5000;

function openJobs(now = new Date()) {
  return { status: JOB_STATUS.APPROVED, expiresAt: { $gt: now } };
}

const LISTED = { isListed: true };

async function summary() {
  const now = new Date();
  const [jobTotal, jobLast, designerTotal, designerLast, groups] = await Promise.all([
    Job.countDocuments(openJobs(now)),
    Job.findOne(openJobs(now)).sort({ updatedAt: -1 }).select('updatedAt').lean(),
    DesignerProfile.countDocuments(LISTED),
    DesignerProfile.findOne(LISTED).sort({ updatedAt: -1 }).select('updatedAt').lean(),
    Job.aggregate([
      { $match: openJobs(now) },
      { $group: { _id: { city: '$city', category: '$category' }, jobs: { $sum: 1 }, lastmod: { $max: '$updatedAt' } } },
    ]),
  ]);

  const [cities, categories] = await Promise.all([
    Location.find({ _id: { $in: [...new Set(groups.map((g) => String(g._id.city)))] }, isActive: true }).select('slug').lean(),
    JobCategory.find({ _id: { $in: [...new Set(groups.map((g) => String(g._id.category)))] }, isActive: true }).select('slug').lean(),
  ]);
  const citySlug = new Map(cities.map((c) => [String(c._id), c.slug]));
  const categorySlug = new Map(categories.map((c) => [String(c._id), c.slug]));

  const byCity = new Map();
  const landings = [];
  for (const g of groups) {
    const city = citySlug.get(String(g._id.city));
    if (!city) continue;
    const total = byCity.get(city) || { city, category: null, jobs: 0, lastmod: g.lastmod };
    total.jobs += g.jobs;
    if (g.lastmod > total.lastmod) total.lastmod = g.lastmod;
    byCity.set(city, total);
    const category = categorySlug.get(String(g._id.category));
    if (category) landings.push({ city, category, jobs: g.jobs, lastmod: g.lastmod });
  }
  landings.sort((a, b) => b.jobs - a.jobs || a.city.localeCompare(b.city) || a.category.localeCompare(b.category));
  const cityLandings = [...byCity.values()].sort((a, b) => b.jobs - a.jobs || a.city.localeCompare(b.city));

  return {
    pageSize: PAGE_SIZE,
    jobs: { total: jobTotal, pages: Math.ceil(jobTotal / PAGE_SIZE), lastmod: jobLast ? jobLast.updatedAt : null },
    designers: { total: designerTotal, pages: Math.ceil(designerTotal / PAGE_SIZE), lastmod: designerLast ? designerLast.updatedAt : null },
    landings: [...cityLandings, ...landings],
  };
}

async function jobPage(page) {
  const docs = await Job.find(openJobs())
    .sort({ _id: 1 })
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .select('slug updatedAt')
    .lean();
  return docs.map((d) => ({ slug: d.slug, lastmod: d.updatedAt }));
}

async function designerPage(page) {
  const docs = await DesignerProfile.find(LISTED)
    .sort({ _id: 1 })
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .select('_id updatedAt')
    .lean();
  return docs.map((d) => ({ id: String(d._id), lastmod: d.updatedAt }));
}

module.exports = { summary, jobPage, designerPage, PAGE_SIZE };
