import express from 'express';
import multer from 'multer';
import * as uploadController from './upload.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

const upload = multer({ dest: 'tmp/' });

router.post(
  '/',
  protect,
  restrictTo(
    'admin',
    'superadmin',
    'movie_admin',
    'series_admin',
    'blog_admin'
  ),
  upload.single('image'),
  uploadController.uploadImage
);

router.get(
  '/',
  protect,
  restrictTo(
    'admin',
    'superadmin',
    'movie_admin',
    'series_admin',
    'blog_admin'
  ),
  uploadController.getImages
);

router.post(
  '/url',
  protect,
  restrictTo(
    'admin',
    'superadmin',
    'movie_admin',
    'series_admin',
    'blog_admin'
  ),
  uploadController.uploadImageUrl
);

export default router;
