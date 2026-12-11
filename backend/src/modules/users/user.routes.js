import express from 'express';
import {
  getAllUsers,
  getAllAdmins,
  updateUserStatus,
  updateAdmin,
  deleteAdmin,
  getUserHistory,
  getProfile,
  updateProfile,
  updatePreferences,
  requestPasswordChange,
  changePassword,
  updateMyPassword,
  addFavorite,
  removeFavorite,
  getFavorites,
  generateReferralLink,
  getReferralStats,
  recordWatchHistory,
} from './user.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

// Referral
router.post('/referral/generate', generateReferralLink);
router.get('/referral/stats', getReferralStats);

// Profile routes
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/profile/password', updateMyPassword);
router.post('/profile/password-otp', requestPasswordChange);
router.post('/profile/change-password', changePassword);

// Preferences
router.put('/preferences', updatePreferences);

// Favorites
router.get('/favorites', getFavorites);
router.put('/favorites', addFavorite);
router.delete('/favorites/:contentId', removeFavorite);

// Watch History
router.get('/watch-history', getUserHistory);
router.post('/watch-history', recordWatchHistory);

// Admin routes
router.get('/', restrictTo('admin', 'superadmin'), getAllUsers);
router.put('/:id/status', restrictTo('admin', 'superadmin'), updateUserStatus);
router.get('/:id/history', restrictTo('admin', 'superadmin'), getUserHistory);

// SuperAdmin routes
router.get('/admins', restrictTo('superadmin'), getAllAdmins);
router
  .route('/admin/:id')
  .put(restrictTo('superadmin'), updateAdmin)
  .delete(restrictTo('superadmin'), deleteAdmin);

export default router;
