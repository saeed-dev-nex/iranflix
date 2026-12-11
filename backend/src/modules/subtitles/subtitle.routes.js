import express from 'express';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';
import * as subtitleController from './subtitle.controller.js';

import multer from 'multer';

const router = express.Router();
const SUBTITLE_EXTS = ['.srt', '.vtt', '.ass'];
const upload = multer({
  dest: 'tmp/',
  limits: { fileSize: 5 * 1024 * 1024, files: 50 },
  fileFilter: (req, file, cb) => {
    const ext = ('.' + (file.originalname.split('.').pop() || '')).toLowerCase();
    if (SUBTITLE_EXTS.includes(ext)) return cb(null, true);
    return cb(new Error('Only .srt, .vtt or .ass subtitle files are allowed'));
  },
});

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
  upload.array('subtitles', 50),
  subtitleController.bulkUploadSeasonSubtitles
);

export default router;
