const path = require('node:path');
const { Router } = require('express');
const { health } = require('../controllers/health.controller');
const masterDataRoutes = require('./master-data.routes');
const authRoutes = require('./auth.routes');
const adminAuthRoutes = require('./admin-auth.routes');
const adminRoutes = require('./admin.routes');
const publicRoutes = require('./public.routes');
const workerRoutes = require('./worker.routes');
const employerRoutes = require('./employer.routes');
const accountRoutes = require('./account.routes');
const internalRoutes = require('./internal.routes');

const router = Router();

router.get('/health', health);
router.get('/docs/openapi.yaml', (req, res) => res.sendFile(path.join(__dirname, '..', 'docs', 'openapi.yaml')));
router.use(masterDataRoutes);
router.use(publicRoutes);
router.use(workerRoutes);
router.use(employerRoutes);
router.use(accountRoutes);
router.use('/auth', authRoutes);
router.use('/admin/auth', adminAuthRoutes);
router.use('/admin', adminRoutes);
router.use('/internal', internalRoutes);

module.exports = router;
