import express from 'express';
import multer from 'multer';
import * as uploadController from './upload.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

const IMAGE_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const upload = multer({
  dest: 'tmp/',
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = ('.' + (file.originalname.split('.').pop() || '')).toLowerCase();
    if (IMAGE_TYPES[ext] && IMAGE_TYPES[ext] === file.mimetype) {
      return cb(null, true);
    }
    return cb(new Error('Only JPG, PNG, WebP or GIF images are allowed'));
  },
});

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
