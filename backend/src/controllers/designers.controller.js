const { ok } = require('../utils/api-response');
const designers = require('../services/designers.service');

const LIST_CACHE = 'public, max-age=60, stale-while-revalidate=120';

async function list(req, res) {
  const { items, meta } = await designers.searchDesigners(req.validated.query);
  res.set('Cache-Control', LIST_CACHE);
  return ok(res, items, meta);
}

async function detail(req, res) {
  const designer = await designers.getDesigner(req.validated.params.id);
  res.set('Cache-Control', LIST_CACHE);
  return ok(res, designer);
}

async function contact(req, res) {
  const data = await designers.contactForDesigner({ designerId: req.validated.params.id, channel: req.validated.query.channel, user: req.user });
  res.set('Cache-Control', 'no-store');
  return ok(res, data);
}

module.exports = { list, detail, contact };
