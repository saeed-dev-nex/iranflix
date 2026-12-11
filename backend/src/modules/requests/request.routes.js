import express from 'express';
import {
  createRequest,
  getMyRequests,
  getAllRequests,
  updateRequestStatus,
} from './request.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';
import {
  restrictToPremium,
  restrictToGoldOrDiamond,
} from '../../common/middlewares/subscriptionMiddleware.js';

const router = express.Router();

router.use(protect);

router
  .route('/')
  .post(restrictToGoldOrDiamond, createRequest)
  .get(restrictTo('admin', 'superadmin'), getAllRequests);

router.get('/my', getMyRequests);

router.put('/:id', restrictTo('admin', 'superadmin'), updateRequestStatus);

export default router;
