import express from 'express';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';
import * as adminController from './admin.controller.js';
import { aiLimiter } from '../../common/middlewares/rateLimit.js';

const router = express.Router();

router.use(protect);

router.get(
  '/dashboard',
  restrictTo(
    'superadmin',
    'admin',
    'movie_admin',
    'series_admin',
    'blog_admin',
    'comment_admin'
  ),
  adminController.getDashboardStats
);

// AI Translation
router.post(
  '/translate',
  restrictTo('superadmin', 'admin', 'movie_admin', 'series_admin', 'blog_admin'),
  adminController.translateText
);

// Person biography + photo search (TMDB + AI)
router.get(
  '/person-search',
  restrictTo('superadmin', 'admin', 'movie_admin', 'series_admin'),
  aiLimiter,
  adminController.searchPersons
);
router.post(
  '/person-bio',
  restrictTo('superadmin', 'admin', 'movie_admin', 'series_admin'),
  aiLimiter,
  adminController.getPersonBio
);

// Super Admin Only Routes
router.use(restrictTo('superadmin'));

// Subscription Plans
router.get('/plans', adminController.getAdminPlans);
router.put('/plans/:id', adminController.updatePlan);

// Coupons
router.get('/coupons', adminController.getCoupons);
router.post('/coupons', adminController.createCoupon);
router.delete('/coupons/:id', adminController.deleteCoupon);

// Outbound proxy/relay diagnostics
router.get('/outbound-test', adminController.outboundTest);

// Financials
router.get('/financials/stats', adminController.getFinancialStats);

export default router;
