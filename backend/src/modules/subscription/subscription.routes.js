import express from 'express';
import { protect } from '../../common/middlewares/authMiddleware.js';
import * as subscriptionController from './subscription.controller.js';

const router = express.Router();

router.get('/plans', subscriptionController.getPlans);

router.use(protect);
router.get('/me', subscriptionController.getMySubscription);
router.get('/history', subscriptionController.getTransactionHistory);
router.post('/payment/mock', subscriptionController.mockPayment);
router.post('/coupons/validate', subscriptionController.validateCoupon);

export default router;
