import express from 'express';
import {
  getOnboardingOptions,
  savePreferences,
  searchActors,
} from './onboarding.controller.js';
import { protect } from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

router.get('/options', protect, getOnboardingOptions);
router.get('/search-actors', protect, searchActors);
router.post('/save', protect, savePreferences);

export default router;
