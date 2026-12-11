import express from 'express';
import {
  createPost,
  getAllPosts,
  getPostBySlug,
  getPostById,
  updatePost,
  deletePost,
  getBlogCategories,
} from './blog.controller.js';
import {
  protect,
  restrictTo,
  optionalProtect,
} from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

router
  .route('/')
  .get(optionalProtect, getAllPosts)
  .post(protect, restrictTo('admin', 'superadmin', 'blog_admin'), createPost);

router.route('/categories').get(getBlogCategories);

router
  .route('/:id')
  .get(getPostById)
  .put(protect, restrictTo('admin', 'superadmin', 'blog_admin'), updatePost)
  .delete(protect, restrictTo('admin', 'superadmin', 'blog_admin'), deletePost);

router.route('/:slug').get(getPostBySlug);

export default router;
