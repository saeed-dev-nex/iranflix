import express from 'express';
import {
  getAllTransactions,
  getMyTransactions,
} from './transaction.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', restrictTo('superadmin', 'admin'), getAllTransactions);
router.get('/my', getMyTransactions);

export default router;
