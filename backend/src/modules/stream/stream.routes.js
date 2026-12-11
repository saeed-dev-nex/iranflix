import express from 'express';
import { streamVideo, proxyStream, ingestMovie } from './stream.controller.js';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js'; //

const router = express.Router();

// Helper to ingest MKV -> HLS (Admin only)
router.post('/ingest', protect, restrictTo('admin', 'superadmin'), ingestMovie);

// Proxy stream for external URLs (MKV, MP4, etc.)
// Usage: /api/stream/proxy?url=base64EncodedUrl
router.get('/proxy', protect, proxyStream);

// مثال فراخوانی: /api/stream/movie/64daf0...
// مثال فراخوانی: /api/stream/episode/64daf0...
router.get('/:type/:id', protect, streamVideo);

export default router;
