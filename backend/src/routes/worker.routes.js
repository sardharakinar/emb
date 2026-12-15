const express = require('express');
const { authUser, requireRole } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { limiter } = require('../middlewares/rate-limit');
const { MAX_IMAGE_BYTES } = require('../constants');
const v = require('../validators/me.validators');
const { idParams } = require('../validators/public.validators');
const me = require('../controllers/me.controller');
const uploads = require('../controllers/uploads.controller');
const storage = require('../services/storage.service');

const router = express.Router();
const worker = [authUser, requireRole('worker')];
const uploader = [authUser, requireRole('worker', 'employer')];

const applyLimiter = limiter({ windowMin: 15, max: 30, message: 'Too many applications. Please wait a few minutes.' });
const uploadLimiter = limiter({ windowMin: 15, max: 40, message: 'Too many uploads. Please wait a few minutes.' });

router.get('/me/worker-profile', worker, me.getWorkerProfile);
router.put('/me/worker-profile', worker, validate({ body: v.workerProfileBody }), me.putWorkerProfile);
router.put('/me/designer-listing', worker, validate({ body: v.designerListingBody }), me.putDesignerListing);
router.delete('/me/portfolio/:id', worker, validate({ params: v.idParams }), me.deletePortfolioFile);

router.post('/jobs/:id/apply', applyLimiter, worker, validate({ params: idParams, body: v.applyBody }), me.apply);
router.get('/me/applications', worker, validate({ query: v.applicationsQuery }), me.listApplications);
router.delete('/me/applications/:id', worker, validate({ params: v.idParams }), me.withdrawApplication);

router.get('/me/saved-jobs', worker, validate({ query: v.pageQuery }), me.listSaved);
router.put('/me/saved-jobs/:jobId', worker, validate({ params: v.jobIdParams }), me.saveJob);
router.delete('/me/saved-jobs/:jobId', worker, validate({ params: v.jobIdParams }), me.unsaveJob);
router.get('/me/job-state/:jobId', worker, validate({ params: v.jobIdParams }), me.jobState);

router.post('/uploads/presign', uploadLimiter, uploader, validate({ body: v.presignBody }), uploads.presign);
router.post('/uploads/confirm', uploadLimiter, uploader, validate({ body: v.confirmBody }), uploads.confirm);

if (storage.driverName === 'local') {
  router.put(
    '/uploads/local/:token',
    uploadLimiter,
    express.raw({ type: () => true, limit: MAX_IMAGE_BYTES }),
    validate({ params: v.localUploadParams }),
    uploads.receiveLocal,
  );
}

module.exports = router;
