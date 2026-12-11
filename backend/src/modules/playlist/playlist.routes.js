import express from 'express';
import {
  protect,
  restrictTo,
} from '../../common/middlewares/authMiddleware.js';
import * as playlistController from './playlist.controller.js';
import {
  checkPlaylistLimit,
  checkPlaylistItemLimit,
} from '../../common/middlewares/subscriptionMiddleware.js';

const router = express.Router();

router.use(protect);

// Admin Routes
router.get(
  '/user/:userId',
  restrictTo('admin', 'superadmin'),
  playlistController.getUserPlaylists
);
router.delete(
  '/admin/:id',
  restrictTo('admin', 'superadmin'),
  playlistController.deletePlaylistAdmin
);

router
  .route('/')
  // ... rest of file
  .get(playlistController.getMyPlaylists)
  .post(checkPlaylistLimit, playlistController.createPlaylist);

router
  .route('/:id')
  .get(playlistController.getPlaylist)
  .delete(playlistController.deletePlaylist);

router.post(
  '/:id/items',
  checkPlaylistItemLimit,
  playlistController.addItemToPlaylist
);
router.delete('/:id/items', playlistController.removeItemFromPlaylist);

export default router;
