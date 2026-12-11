import express from 'express';
import * as seriesController from './series.controller.js'; // کنترلری که در مرحله قبل ساختیم
import {
  protect,
  optionalProtect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';

import episodeRouter from './episode.routes.js';

const router = express.Router();

// Mount episode routes
router.use('/:seriesId/episodes', episodeRouter);

// --- Public Routes ---
router.get('/', optionalProtect, seriesController.getAllSeries);
router.get('/available-years', seriesController.getAvailableYears);
router.get('/:id/similar', seriesController.getSimilarSeries);
router.get(
  '/id/:id',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.getSeriesById
);
router.get('/:slug', optionalProtect, seriesController.getSeriesBySlug);

// --- Protected Routes (Admin Only) ---
router.post(
  '/import',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.importSeries
);

// Manual Create/Update/Delete
router.post(
  '/',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.createSeries
);
router.put(
  '/:id',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.updateSeries
);
router.delete(
  '/:id',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.deleteSeries
);

router.post(
  '/:id/sync',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.syncSeries
);

router.post(
  '/:id/translate-people',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.translatePeople
);

router.post(
  '/:id/translate-seasons-episodes',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.translateSeasonsEpisodes
);

// Import stream links from JSON for all episodes
router.post(
  '/:id/import-stream-links',
  protect,
  restrictTo('admin', 'superadmin', 'series_admin'),
  seriesController.importStreamLinks
);

export default router;
