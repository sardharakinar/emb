const { Router } = require('express');
const validate = require('../middlewares/validate');
const { authUser } = require('../middlewares/auth');
const { limiter } = require('../middlewares/rate-limit');
const v = require('../validators/public.validators');
const jobs = require('../controllers/jobs.controller');
const designers = require('../controllers/designers.controller');
const sitemap = require('../controllers/sitemap.controller');

const contactLimiter = limiter({ windowMin: 15, max: 40, message: 'Too many contact requests. Please slow down.' });

const router = Router();

router.get('/jobs', validate({ query: v.jobSearchQuery }), jobs.list);
router.get('/jobs/:slug', validate({ params: v.slugParams }), jobs.detail);
router.get('/jobs/:id/contact', contactLimiter, authUser, validate({ params: v.idParams, query: v.contactQuery }), jobs.contact);

router.get('/designers', validate({ query: v.designerSearchQuery }), designers.list);
router.get('/designers/:id', validate({ params: v.idParams }), designers.detail);
router.get('/designers/:id/contact', contactLimiter, authUser, validate({ params: v.idParams, query: v.contactQuery }), designers.contact);

router.get('/sitemap', sitemap.summary);
router.get('/sitemap/jobs', validate({ query: v.sitemapPageQuery }), sitemap.jobs);
router.get('/sitemap/designers', validate({ query: v.sitemapPageQuery }), sitemap.designers);

module.exports = router;
