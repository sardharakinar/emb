const { Router } = require('express');
const validate = require('../middlewares/validate');
const noStore = require('../middlewares/no-store');
const trustedOrigin = require('../middlewares/trusted-origin');
const { authAdmin } = require('../middlewares/auth');
const { adminLoginLimiter } = require('../middlewares/rate-limit');
const { adminLoginBody, changePasswordBody } = require('../validators/auth.validators');
const adminAuth = require('../controllers/admin-auth.controller');

const router = Router();

router.use(noStore);
router.post('/login', adminLoginLimiter, trustedOrigin, validate({ body: adminLoginBody }), adminAuth.login);
router.post('/refresh', trustedOrigin, adminAuth.refresh);
router.post('/logout', trustedOrigin, adminAuth.logout);
router.get('/me', authAdmin, adminAuth.me);
router.post('/change-password', authAdmin, validate({ body: changePasswordBody }), adminAuth.changePassword);

module.exports = router;
