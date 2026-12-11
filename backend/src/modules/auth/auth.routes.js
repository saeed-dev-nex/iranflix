import express from 'express';
import * as authController from './auth.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js'; // We need to create this

const router = express.Router();

// Public Routes
router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/request-otp', authController.requestOtp);
router.post('/verify-otp', authController.verifyOtp);
router.post('/google', authController.googleLogin);
router.post('/verify-email', authController.verifyEmail);
router.post('/forgot-password', authController.forgotPassword);
router.put('/reset-password/:token', authController.resetPassword);
router.post('/register-admin', authController.registerAdmin); // Uses token logic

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
