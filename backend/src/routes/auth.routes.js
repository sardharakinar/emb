const { Router } = require('express');
const validate = require('../middlewares/validate');
const noStore = require('../middlewares/no-store');
const trustedOrigin = require('../middlewares/trusted-origin');
const { authUser } = require('../middlewares/auth');
const { otpRequestLimiter, otpVerifyLimiter } = require('../middlewares/rate-limit');
const { requestOtpBody, verifyOtpBody, updateMeBody } = require('../validators/auth.validators');
const auth = require('../controllers/auth.controller');

const router = Router();

router.use(noStore);
router.post('/otp/request', otpRequestLimiter, validate({ body: requestOtpBody }), auth.requestOtp);
router.post('/otp/verify', otpVerifyLimiter, validate({ body: verifyOtpBody }), auth.verifyOtp);
router.post('/refresh', trustedOrigin, auth.refresh);
router.post('/logout', trustedOrigin, auth.logout);
router.post('/logout-all', authUser, auth.logoutAll);
router.get('/me', authUser, auth.me);
router.patch('/me', authUser, validate({ body: updateMeBody }), auth.updateMe);

module.exports = router;
