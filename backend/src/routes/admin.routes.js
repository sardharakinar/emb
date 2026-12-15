const { Router } = require('express');
const validate = require('../middlewares/validate');
const noStore = require('../middlewares/no-store');
const { authAdmin, requirePermission } = require('../middlewares/auth');
const v = require('../validators/admin.validators');
const c = require('../controllers/admin.controller');

const router = Router();
const can = (...permissions) => requirePermission(...permissions);
const byId = validate({ params: v.idParams });

router.use(noStore, authAdmin);

router.get('/dashboard', can('dashboard.view'), c.dashboard);

router.get('/users', can('users.view'), validate({ query: v.usersQuery }), c.listUsers);
router.get('/users/:id', can('users.view'), byId, c.getUser);
router.patch('/users/:id/status', can('users.block'), validate({ params: v.idParams, body: v.userStatusBody }), c.setUserStatus);
router.patch('/users/:id/verify', can('users.verify'), validate({ params: v.idParams, body: v.userVerifyBody }), c.setUserVerified);

router.get('/jobs', can('jobs.view'), validate({ query: v.jobsQuery }), c.listJobs);
router.get('/jobs/:id', can('jobs.view'), byId, c.getJob);
router.put('/jobs/:id', can('jobs.edit'), validate({ params: v.idParams, body: v.jobBody }), c.updateJob);
router.post('/jobs/:id/approve', can('jobs.approve'), byId, c.approveJob);
router.post('/jobs/:id/reject', can('jobs.approve'), validate({ params: v.idParams, body: v.rejectBody }), c.rejectJob);
router.post('/jobs/:id/feature', can('jobs.feature'), validate({ params: v.idParams, body: v.featureBody }), c.featureJob);
router.post('/jobs/:id/close', can('jobs.edit'), byId, c.closeJob);
router.delete('/jobs/:id', can('jobs.delete'), byId, c.deleteJob);

router.get('/designers', can('designers.view'), validate({ query: v.designersQuery }), c.listDesigners);
router.patch('/designers/:id', can('designers.verify'), validate({ params: v.idParams, body: v.designerPatchBody }), c.updateDesigner);

router.get('/files', can('portfolio.moderate'), validate({ query: v.filesQuery }), c.listFiles);
router.patch('/files/:id', can('portfolio.moderate'), validate({ params: v.idParams, body: v.fileModerationBody }), c.moderateFile);

router.get('/categories', can('categories.manage'), c.listCategories);
router.post('/categories', can('categories.manage'), validate({ body: v.categoryBody }), c.createCategory);
router.put('/categories/:id', can('categories.manage'), validate({ params: v.idParams, body: v.categoryBody }), c.updateCategory);
router.delete('/categories/:id', can('categories.manage'), byId, c.deleteCategory);

router.get('/locations', can('locations.manage'), validate({ query: v.locationsQuery }), c.listLocations);
router.post('/locations', can('locations.manage'), validate({ body: v.locationBody }), c.createLocation);
router.put('/locations/:id', can('locations.manage'), validate({ params: v.idParams, body: v.locationBody }), c.updateLocation);
router.delete('/locations/:id', can('locations.manage'), byId, c.deleteLocation);

router.get('/master-data', can('master-data.manage'), validate({ query: v.masterDataQuery }), c.listMasterData);
router.post('/master-data', can('master-data.manage'), validate({ body: v.masterDataBody }), c.createMasterData);
router.put('/master-data/:id', can('master-data.manage'), validate({ params: v.idParams, body: v.masterDataBody }), c.updateMasterData);
router.delete('/master-data/:id', can('master-data.manage'), byId, c.deleteMasterData);

router.get('/reports', can('reports.view'), validate({ query: v.reportsQuery }), c.listReports);
router.get('/reports/:id', can('reports.view'), byId, c.getReport);
router.patch('/reports/:id', can('reports.action'), validate({ params: v.idParams, body: v.reportActionBody }), c.actOnReport);

router.get('/settings', can('settings.manage'), c.getSettings);
router.put('/settings', can('settings.manage'), validate({ body: v.settingsBody }), c.updateSettings);

router.get('/admins', can('admins.manage'), c.listAdmins);
router.post('/admins', can('admins.manage'), validate({ body: v.adminCreateBody }), c.createAdmin);
router.patch('/admins/:id', can('admins.manage'), validate({ params: v.idParams, body: v.adminUpdateBody }), c.updateAdmin);
router.post('/admins/:id/password', can('admins.manage'), validate({ params: v.idParams, body: v.adminPasswordBody }), c.resetAdminPassword);

router.get('/audit-logs', can('audit.view'), validate({ query: v.auditQuery }), c.listAuditLogs);

module.exports = router;
