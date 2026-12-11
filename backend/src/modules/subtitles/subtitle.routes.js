import express from 'express';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';
import * as subtitleController from './subtitle.controller.js';

import multer from 'multer';

const router = express.Router();
const upload = multer({ dest: 'tmp/' });

// All subtitle routes should be protected and restricted to admins
router.use(protect, restrictTo('admin', 'superadmin'));

router.get('/search', subtitleController.searchSubtitles);
router.post(
  '/upload',
  upload.single('subtitle'),
  subtitleController.uploadSubtitle
);

router.post('/movie/:movieId/auto-match', subtitleController.autoMatchMovie);
router.post(
  '/series/:seriesId/season/:seasonNumber/auto-match',
  subtitleController.autoMatchSeason
);
router.post(
  '/series/:seriesId/season/:seasonNumber/bulk-upload',
  upload.array('subtitles'),
  subtitleController.bulkUploadSeasonSubtitles
);

export default router;
