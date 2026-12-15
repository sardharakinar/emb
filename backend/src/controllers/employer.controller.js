const { ok, created } = require('../utils/api-response');
const employer = require('../services/employer.service');
const employerJobs = require('../services/employer-jobs.service');
const employerApplications = require('../services/employer-applications.service');

const noStore = (res) => res.set('Cache-Control', 'no-store');

async function getProfile(req, res) {
  noStore(res);
  return ok(res, await employer.getProfile(req.user.id));
}

async function putProfile(req, res) {
  const { profile, isNew } = await employer.saveProfile(req.user.id, req.validated.body);
  noStore(res);
  return isNew ? created(res, profile) : ok(res, profile);
}

async function requestVerification(req, res) {
  return ok(res, await employer.requestVerification(req.user.id, req.validated.body));
}

async function deleteLogo(req, res) {
  return ok(res, await employer.removeLogo(req.user.id));
}

async function listJobs(req, res) {
  const { items, meta } = await employerJobs.listMyJobs(req.user.id, req.validated.query);
  noStore(res);
  return ok(res, items, meta);
}

async function getJob(req, res) {
  noStore(res);
  return ok(res, await employerJobs.getMyJob(req.user.id, req.validated.params.id));
}

async function createJob(req, res) {
  return created(res, await employerJobs.createJob(req.user.id, req.validated.body));
}

async function updateJob(req, res) {
  const { job, sentForReview } = await employerJobs.updateJob(req.user.id, req.validated.params.id, req.validated.body);
  return ok(res, job, { sentForReview });
}

async function submitJob(req, res) {
  return ok(res, await employerJobs.submitJob(req.user.id, req.validated.params.id));
}

async function closeJob(req, res) {
  return ok(res, await employerJobs.closeJob(req.user.id, req.validated.params.id));
}

async function renewJob(req, res) {
  return ok(res, await employerJobs.renewJob(req.user.id, req.validated.params.id));
}

async function deleteJob(req, res) {
  return ok(res, await employerJobs.deleteJob(req.user.id, req.validated.params.id));
}

async function listApplications(req, res) {
  const { items, meta } = await employerApplications.listForJob(req.user.id, req.validated.params.id, req.validated.query);
  noStore(res);
  return ok(res, items, meta);
}

async function setApplicationStatus(req, res) {
  return ok(res, await employerApplications.setStatus(req.user.id, req.validated.params.id, req.validated.body));
}

async function contactCandidate(req, res) {
  noStore(res);
  return ok(res, await employerApplications.contactCandidate(req.user.id, req.validated.params.id, req.validated.query));
}

module.exports = {
  getProfile,
  putProfile,
  requestVerification,
  deleteLogo,
  listJobs,
  getJob,
  createJob,
  updateJob,
  submitJob,
  closeJob,
  renewJob,
  deleteJob,
  listApplications,
  setApplicationStatus,
  contactCandidate,
};
