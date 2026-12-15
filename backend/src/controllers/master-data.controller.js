const service = require('../services/master-data.service');
const AppError = require('../utils/app-error');
const { ok } = require('../utils/api-response');
const { withId, withIds } = require('../utils/lean-id');

const CACHE = 'public, max-age=300, stale-while-revalidate=600';

async function categories(req, res) {
  res.set('Cache-Control', CACHE);
  return ok(res, withIds(await service.listCategories()));
}

async function locations(req, res) {
  res.set('Cache-Control', CACHE);
  return ok(res, withIds(await service.listLocations(req.validated.query)));
}

async function masterData(req, res) {
  res.set('Cache-Control', CACHE);
  return ok(res, withIds(await service.listMasterData(req.validated.query)));
}

async function publicSettings(req, res) {
  const settings = await service.getPublicSettings();
  if (!settings) throw AppError.notFound('Settings');
  res.set('Cache-Control', CACHE);
  return ok(res, withId(settings));
}

module.exports = { categories, locations, masterData, publicSettings };
