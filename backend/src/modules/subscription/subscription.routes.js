import express from 'express';
import { protect } from '../../common/middlewares/authMiddleware.js';
import * as subscriptionController from './subscription.controller.js';
import { couponLimiter, paymentLimiter } from '../../common/middlewares/rateLimit.js';

const router = express.Router();

router.get('/plans', subscriptionController.getPlans);

// Gateway callback is public: Zarinpal redirects the browser here
// without our JWT. It only locates the transaction; settlement is
// proven by the server-side verify call inside the handler.
router.get(
  '/payment/zarinpal/callback',
  subscriptionController.zarinpalCallback
);

router.use(protect);
router.get('/me', subscriptionController.getMySubscription);
router.get('/history', subscriptionController.getTransactionHistory);
router.post('/payment/mock', subscriptionController.mockPayment);
router.post(
  '/payment/zarinpal/request',
  paymentLimiter,
  subscriptionController.zarinpalRequest
);
router.post('/coupons/validate', couponLimiter, subscriptionController.validateCoupon);

export default router;
