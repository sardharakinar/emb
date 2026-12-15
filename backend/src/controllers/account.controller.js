const { ok, created } = require('../utils/api-response');
const notifications = require('../services/notifications.service');
const reports = require('../services/reports.service');
const alerts = require('../services/job-alerts.service');
const account = require('../services/account.service');
const tokens = require('../services/token.service');

async function listNotifications(req, res) {
  const { items, meta } = await notifications.listNotifications(req.user.id, req.validated.query);
  return ok(res, items, meta);
}

async function unreadCount(req, res) {
  return ok(res, { unread: await notifications.unreadCount(req.user.id) });
}

async function markRead(req, res) {
  return ok(res, await notifications.markRead(req.user.id, req.validated.body));
}

async function createReport(req, res) {
  return created(res, await reports.createReport(req.user.id, req.validated.body));
}

async function deleteAccount(req, res) {
  const result = await account.deleteAccount(req.user.id);
  tokens.clearRefreshCookie(res, 'user');
  return ok(res, result);
}

async function listAlerts(req, res) {
  const { items, meta } = await alerts.listAlerts(req.user.id);
  return ok(res, items, meta);
}

async function createAlert(req, res) {
  return created(res, await alerts.createAlert(req.user.id, req.validated.body));
}

async function updateAlert(req, res) {
  return ok(res, await alerts.updateAlert(req.user.id, req.validated.params.id, req.validated.body));
}

async function deleteAlert(req, res) {
  return ok(res, await alerts.deleteAlert(req.user.id, req.validated.params.id));
}

module.exports = { listNotifications, unreadCount, markRead, createReport, deleteAccount, listAlerts, createAlert, updateAlert, deleteAlert };
