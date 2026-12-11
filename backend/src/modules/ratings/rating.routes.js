import express from 'express';
import { protect } from '../../common/middlewares/authMiddleware.js';
import { submitRating, getUserRating } from './rating.controller.js';

const router = express.Router();

router.post('/', protect, submitRating);
router.get('/user', protect, getUserRating);

export default router;
