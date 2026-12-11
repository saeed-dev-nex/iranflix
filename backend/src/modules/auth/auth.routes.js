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

// Public Routes
router.post('/login', loginLimiter, authController.login);
router.post('/register', authLimiter, authController.register);
router.post('/request-otp', authLimiter, authController.requestOtp);
router.post('/verify-otp', authLimiter, authController.verifyOtp);
router.post('/google', authLimiter, authController.googleLogin);
router.post('/verify-email', authLimiter, authController.verifyEmail);
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.put('/reset-password/:token', authLimiter, authController.resetPassword);
router.post('/register-admin', authLimiter, authController.registerAdmin); // Uses token logic

// Protected Routes
router.get('/me', protect, authController.getMe);

// We will implement 'protect' and 'restrictTo' in the next step
router.post(
  '/invite',
  protect,
  restrictTo('superadmin'),
  authController.inviteAdmin
);

export default router;
