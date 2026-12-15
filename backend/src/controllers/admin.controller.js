const { ok, created } = require('../utils/api-response');
const dashboard = require('../services/admin/dashboard.service');
const users = require('../services/admin/users.service');
const jobs = require('../services/admin/jobs.service');
const designers = require('../services/admin/designers.service');
const catalog = require('../services/admin/catalog.service');
const reports = require('../services/admin/reports.service');
const system = require('../services/admin/system.service');

const actor = (req) => ({ id: req.admin.id, ip: req.ip });
const body = (req) => req.validated.body;
const query = (req) => req.validated.query;
const id = (req) => req.validated.params.id;

const list = (fn) => async (req, res) => {
  const { items, meta } = await fn(query(req));
  return ok(res, items, meta);
};

module.exports = {
  dashboard: async (req, res) => ok(res, await dashboard.getDashboard()),

  listUsers: list(users.listUsers),
  getUser: async (req, res) => ok(res, await users.getUser(id(req))),
  setUserStatus: async (req, res) => ok(res, await users.setStatus(actor(req), id(req), body(req))),
  setUserVerified: async (req, res) => ok(res, await users.setVerified(actor(req), id(req), body(req))),

  listJobs: list(jobs.listJobs),
  getJob: async (req, res) => ok(res, await jobs.getJob(id(req))),
  updateJob: async (req, res) => ok(res, await jobs.updateJob(actor(req), id(req), body(req))),
  approveJob: async (req, res) => ok(res, await jobs.approveJob(actor(req), id(req))),
  rejectJob: async (req, res) => ok(res, await jobs.rejectJob(actor(req), id(req), body(req))),
  featureJob: async (req, res) => ok(res, await jobs.featureJob(actor(req), id(req), body(req))),
  closeJob: async (req, res) => ok(res, await jobs.closeJob(actor(req), id(req))),
  deleteJob: async (req, res) => ok(res, await jobs.deleteJob(actor(req), id(req))),

  listDesigners: list(designers.listDesigners),
  updateDesigner: async (req, res) => ok(res, await designers.updateDesigner(actor(req), id(req), body(req))),
  listFiles: list(designers.listFiles),
  moderateFile: async (req, res) => ok(res, await designers.moderateFile(actor(req), id(req), body(req))),

  listCategories: async (req, res) => ok(res, await catalog.listCategories()),
  createCategory: async (req, res) => created(res, await catalog.createCategory(actor(req), body(req))),
  updateCategory: async (req, res) => ok(res, await catalog.updateCategory(actor(req), id(req), body(req))),
  deleteCategory: async (req, res) => ok(res, await catalog.deleteCategory(actor(req), id(req))),
  listLocations: list(catalog.listLocations),
  createLocation: async (req, res) => created(res, await catalog.createLocation(actor(req), body(req))),
  updateLocation: async (req, res) => ok(res, await catalog.updateLocation(actor(req), id(req), body(req))),
  deleteLocation: async (req, res) => ok(res, await catalog.deleteLocation(actor(req), id(req))),
  listMasterData: async (req, res) => ok(res, await catalog.listMasterData(query(req))),
  createMasterData: async (req, res) => created(res, await catalog.createMasterData(actor(req), body(req))),
  updateMasterData: async (req, res) => ok(res, await catalog.updateMasterData(actor(req), id(req), body(req))),
  deleteMasterData: async (req, res) => ok(res, await catalog.deleteMasterData(actor(req), id(req))),

  listReports: list(reports.listReports),
  getReport: async (req, res) => ok(res, await reports.getReport(id(req))),
  actOnReport: async (req, res) => ok(res, await reports.actOnReport(actor(req), id(req), body(req))),

  getSettings: async (req, res) => ok(res, await system.getSettings()),
  updateSettings: async (req, res) => ok(res, await system.updateSettings(actor(req), body(req))),
  listAdmins: async (req, res) => ok(res, await system.listAdmins()),
  createAdmin: async (req, res) => created(res, await system.createAdmin(actor(req), body(req))),
  updateAdmin: async (req, res) => ok(res, await system.updateAdmin(actor(req), id(req), body(req))),
  resetAdminPassword: async (req, res) => ok(res, await system.resetAdminPassword(actor(req), id(req), body(req))),
  listAuditLogs: list(system.listAuditLogs),
};
