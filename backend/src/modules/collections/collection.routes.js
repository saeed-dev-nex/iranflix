import express from 'express';
import {
  createCollection,
  getAllCollections,
  getPublishedCollections,
  getCollectionBySlug,
  getCollectionById,
  updateCollection,
  deleteCollection,
  reorderItems,
} from './collection.controller.js';
import {
  protect,
  restrictTo,
  optionalProtect,
} from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

// Public routes
router.get('/published', getPublishedCollections);
router.get('/:slug', optionalProtect, getCollectionBySlug);

// Protected routes (Admin only)
router.use(protect);
router.use(
  restrictTo('admin', 'superadmin', 'movie_admin', 'series_admin', 'blog_admin')
);

router.post('/', createCollection);
router.get('/', getAllCollections);
router.get('/id/:id', getCollectionById);
router.put('/:id', updateCollection);
router.delete('/:id', deleteCollection);
router.patch('/:id/reorder', reorderItems);

export default router;
