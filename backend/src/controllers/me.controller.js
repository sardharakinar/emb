const { ok, created } = require('../utils/api-response');
const worker = require('../services/worker.service');
const applications = require('../services/applications.service');

const noStore = (res) => res.set('Cache-Control', 'no-store');

async function getWorkerProfile(req, res) {
  noStore(res);
  return ok(res, await worker.getProfile(req.user.id));
}

async function putWorkerProfile(req, res) {
  const { profile, isNew } = await worker.saveProfile(req.user.id, req.validated.body);
  noStore(res);
  return isNew ? created(res, profile) : ok(res, profile);
}

async function putDesignerListing(req, res) {
  const { profile, isNew } = await worker.saveDesignerListing(req.user.id, req.validated.body);
  noStore(res);
  return isNew ? created(res, profile) : ok(res, profile);
}

async function deletePortfolioFile(req, res) {
  return ok(res, await worker.removeFile(req.user.id, req.validated.params.id));
}

async function apply(req, res) {
  return created(res, await applications.apply(req.user.id, req.validated.params.id, req.validated.body));
}

async function listApplications(req, res) {
  const { items, meta } = await applications.listApplications(req.user.id, req.validated.query);
  noStore(res);
  return ok(res, items, meta);
}

async function withdrawApplication(req, res) {
  return ok(res, await applications.withdraw(req.user.id, req.validated.params.id));
}

async function listSaved(req, res) {
  const { items, meta } = await applications.listSaved(req.user.id, req.validated.query);
  noStore(res);
  return ok(res, items, meta);
}

async function saveJob(req, res) {
  return ok(res, await applications.saveJob(req.user.id, req.validated.params.jobId));
}

async function unsaveJob(req, res) {
  return ok(res, await applications.unsaveJob(req.user.id, req.validated.params.jobId));
}

async function jobState(req, res) {
  noStore(res);
  return ok(res, await applications.jobState(req.user.id, req.validated.params.jobId));
}

module.exports = {
  getWorkerProfile,
  putWorkerProfile,
  putDesignerListing,
  deletePortfolioFile,
  apply,
  listApplications,
  withdrawApplication,
  listSaved,
  saveJob,
  unsaveJob,
  jobState,
};
