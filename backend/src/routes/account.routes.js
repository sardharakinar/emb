const { Router } = require('express');
const { authUser, requireRole } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const noStore = require('../middlewares/no-store');
const { limiter } = require('../middlewares/rate-limit');
const v = require('../validators/account.validators');
const { idParams } = require('../validators/me.validators');
const account = require('../controllers/account.controller');

const router = Router();
const worker = [authUser, requireRole('worker')];

const reportLimiter = limiter({ windowMin: 60, max: 10, message: 'Too many reports. Please try again later.' });
const deleteLimiter = limiter({ windowMin: 60, max: 5, message: 'Too many attempts. Please try again later.' });

router.get('/me/notifications', noStore, authUser, validate({ query: v.notificationsQuery }), account.listNotifications);
router.get('/me/notifications/unread-count', noStore, authUser, account.unreadCount);
router.patch('/me/notifications/read', authUser, validate({ body: v.markReadBody }), account.markRead);

router.post('/reports', reportLimiter, authUser, validate({ body: v.reportBody }), account.createReport);

router.post('/me/account/delete', deleteLimiter, noStore, authUser, validate({ body: v.deleteAccountBody }), account.deleteAccount);

router.get('/me/job-alerts', noStore, worker, account.listAlerts);
router.post('/me/job-alerts', worker, validate({ body: v.jobAlertBody }), account.createAlert);
router.patch('/me/job-alerts/:id', worker, validate({ params: idParams, body: v.jobAlertPatch }), account.updateAlert);
router.delete('/me/job-alerts/:id', worker, validate({ params: idParams }), account.deleteAlert);

module.exports = router;
