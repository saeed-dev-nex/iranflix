import express from 'express';
import * as movieController from './movie.controller.js';
import {
  protect,
  optionalProtect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';

const router = express.Router();

// --- Protected Routes (Admin Only) ---
router.post(
  '/import',
  protect,
  restrictTo('admin', 'superadmin', 'movie_admin'),
  movieController.importMovie
);

router.post(
  '/:id/translate-people',
  protect,
  restrictTo('admin', 'superadmin', 'movie_admin'),
  movieController.translatePeople
);

router.get(
  '/search-tmdb',
  protect,
  restrictTo('admin', 'superadmin', 'movie_admin'),
  movieController.searchTMDB
);

// --- Public Routes ---
router.get('/', optionalProtect, movieController.getMovies);
router.get('/available-years', movieController.getAvailableYears);
router.get('/:id/similar', movieController.getSimilarMovies);
router.get('/:slug', optionalProtect, movieController.getMovieBySlug);
router.get(
  '/id/:id',
  protect,
  restrictTo('admin', 'superadmin', 'movie_admin'),
  movieController.getMovieById
);

// Manual Create/Update/Delete
router.post(
  '/',
  protect,
  restrictTo('admin', 'superadmin', 'movie_admin'),
  movieController.createMovie
);
router.put(
  '/:id',
  protect,
  restrictTo('admin', 'superadmin', 'movie_admin'),
  movieController.updateMovie
);
router.delete(
  '/:id',
  protect,
  restrictTo('admin', 'superadmin', 'movie_admin'),
  movieController.deleteMovie
);

export default router;
