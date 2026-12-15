const { ok } = require('../utils/api-response');
const jobs = require('../services/jobs.service');

const LIST_CACHE = 'public, max-age=60, stale-while-revalidate=120';

async function list(req, res) {
  const { items, meta } = await jobs.searchJobs(req.validated.query);
  res.set('Cache-Control', LIST_CACHE);
  return ok(res, items, meta);
}

async function detail(req, res) {
  const job = await jobs.getJobBySlug(req.validated.params.slug);
  res.set('Cache-Control', LIST_CACHE);
  return ok(res, job);
}

async function contact(req, res) {
  const data = await jobs.contactForJob({ jobId: req.validated.params.id, channel: req.validated.query.channel, user: req.user });
  res.set('Cache-Control', 'no-store');
  return ok(res, data);
}

module.exports = { list, detail, contact };
