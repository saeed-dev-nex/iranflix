import express from 'express';
import { getHomepageWidgets } from '../pages/page.controller.js';
import { optionalProtect } from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

router.get('/', optionalProtect, getHomepageWidgets);

export default router;
