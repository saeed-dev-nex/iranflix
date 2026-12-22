import express from 'express';
import * as authController from './auth.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';
import {
  loginLimiter,
  authLimiter,
} from '../../common/middlewares/rateLimit.js';

const router = express.Router();

// Invite/reset tokens must never be cached or leaked via Referer (M11).
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  next();
};

// Public Routes
router.get('/setup/status', authLimiter, authController.setupStatus);
router.post('/setup/superadmin', noStore, loginLimiter, authController.setupSuperadmin);
router.post('/login', loginLimiter, authController.login);
router.post('/register', noStore, authLimiter, authController.register);
// Bale verification-page flow: public configured flag + pending-account
// link token gated by email+password (loginLimiter throttles guessing).
router.get('/bale/config', authLimiter, authController.baleConfig);
router.post(
  '/bale/pending-link-token',
  noStore,
  loginLimiter,
  authController.createPendingBaleLinkToken
);
router.post('/request-otp', authLimiter, authController.requestOtp);
router.post('/verify-otp', authLimiter, authController.verifyOtp);
router.post(
  '/resend-verification',
  authLimiter,
  authController.resendVerification
);
router.post('/google', authLimiter, authController.googleLogin);
router.post('/verify-email', authLimiter, authController.verifyEmail);
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.put('/reset-password/:token', noStore, authLimiter, authController.resetPassword);
router.post('/register-admin', noStore, authLimiter, authController.registerAdmin); // token in POST body

// Protected Routes
router.get('/me', protect, authController.getMe);
// Bale link/unlink for active accounts; pending accounts link via the
// register response deep link or /bale/pending-link-token above.
router.post('/bale/link-token', protect, authController.createBaleLinkToken);
router.delete('/bale/link', protect, authController.unlinkBale);

// We will implement 'protect' and 'restrictTo' in the next step
router.post(
  '/invite',
  noStore,
  protect,
  restrictTo('superadmin'),
  authController.inviteAdmin
);

export default router;
