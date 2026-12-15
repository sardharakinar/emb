const { ok } = require('../utils/api-response');
const sitemap = require('../services/sitemap.service');

const CACHE = 'public, max-age=600, stale-while-revalidate=1800';

async function summary(req, res) {
  res.set('Cache-Control', CACHE);
  return ok(res, await sitemap.summary());
}

async function jobs(req, res) {
  res.set('Cache-Control', CACHE);
  return ok(res, await sitemap.jobPage(req.validated.query.page));
}

async function designers(req, res) {
  res.set('Cache-Control', CACHE);
  return ok(res, await sitemap.designerPage(req.validated.query.page));
}

module.exports = { summary, jobs, designers };
