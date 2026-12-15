const express = require('express');
const { authUser, requireRole } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { limiter } = require('../middlewares/rate-limit');
const v = require('../validators/employer.validators');
const c = require('../controllers/employer.controller');

const router = express.Router();
const employer = [authUser, requireRole('employer')];

const postLimiter = limiter({ windowMin: 60, max: 30, message: 'Too many job changes. Please wait a little.' });

router.get('/me/employer-profile', employer, c.getProfile);
router.put('/me/employer-profile', employer, validate({ body: v.employerProfileBody }), c.putProfile);
router.delete('/me/employer-profile/logo', employer, c.deleteLogo);
router.post('/me/verification', employer, validate({ body: v.verificationBody }), c.requestVerification);

router.get('/me/jobs', employer, validate({ query: v.myJobsQuery }), c.listJobs);
router.post('/me/jobs', postLimiter, employer, validate({ body: v.jobBody }), c.createJob);
router.get('/me/jobs/:id', employer, validate({ params: v.idParams }), c.getJob);
router.put('/me/jobs/:id', postLimiter, employer, validate({ params: v.idParams, body: v.jobBody }), c.updateJob);
router.post('/me/jobs/:id/submit', postLimiter, employer, validate({ params: v.idParams }), c.submitJob);
router.post('/me/jobs/:id/close', employer, validate({ params: v.idParams }), c.closeJob);
router.post('/me/jobs/:id/renew', postLimiter, employer, validate({ params: v.idParams }), c.renewJob);
router.delete('/me/jobs/:id', employer, validate({ params: v.idParams }), c.deleteJob);

router.get('/me/jobs/:id/applications', employer, validate({ params: v.idParams, query: v.jobApplicationsQuery }), c.listApplications);
router.patch('/me/applications/:id/status', employer, validate({ params: v.idParams, body: v.applicationStatusBody }), c.setApplicationStatus);
router.get('/me/applications/:id/contact', employer, validate({ params: v.idParams, query: v.contactQuery }), c.contactCandidate);

module.exports = router;
