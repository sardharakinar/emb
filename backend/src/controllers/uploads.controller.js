const { ok, created } = require('../utils/api-response');
const uploads = require('../services/uploads.service');

async function presign(req, res) {
  res.set('Cache-Control', 'no-store');
  return ok(res, await uploads.presign(req.user, req.validated.body));
}

async function confirm(req, res) {
  return created(res, await uploads.confirm(req.user, req.validated.body));
}

async function receiveLocal(req, res) {
  await uploads.receiveLocal(req.validated.params.token, req.get('content-type'), req.body);
  return res.status(200).end();
}

module.exports = { presign, confirm, receiveLocal };
