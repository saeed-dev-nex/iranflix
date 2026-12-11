import Playlist from './playlist.model.js';
import { catchAsync } from '../../common/utils/catchAsync.js';
import AppError from '../../common/utils/AppError.js';

export const createPlaylist = catchAsync(async (req, res, next) => {
  const { name, isPublic } = req.body;

  const playlist = await Playlist.create({
    user: req.user.id,
    name,
    isPublic: !!isPublic,
    items: [],
  });

  // TODO: Update user.subscription.playlistCount if we want to sync it
  // For now relying on countDocuments in middleware is safer SSOT

  res.status(201).json({
    success: true,
    data: playlist,
  });
});

export const getMyPlaylists = catchAsync(async (req, res, next) => {
  const playlists = await Playlist.find({ user: req.user.id }).populate(
    'items.contentId'
  );

  res.status(200).json({
    success: true,
    count: playlists.length,
    data: playlists,
  });
});

export const getPlaylist = catchAsync(async (req, res, next) => {
  const playlist = await Playlist.findById(req.params.id).populate(
    'items.contentId'
  );

  if (!playlist) {
    return next(new AppError('Playlist not found', 404));
  }

  // Check ownership or public
  if (playlist.user.toString() !== req.user.id && !playlist.isPublic) {
    return next(new AppError('Not authorized to view this playlist', 403));
  }

  res.status(200).json({
    success: true,
    data: playlist,
  });
});

export const deletePlaylist = catchAsync(async (req, res, next) => {
  const playlist = await Playlist.findOneAndDelete({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!playlist) {
    return next(new AppError('Playlist not found', 404));
  }

  res.status(204).json({
    success: true,
    data: null,
  });
});

export const addItemToPlaylist = catchAsync(async (req, res, next) => {
  const { contentId, contentType } = req.body;
  const playlist = await Playlist.findOne({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!playlist) return next(new AppError('Playlist not found', 404));

  // Check if item exists
  const exists = playlist.items.find(
    (i) => i.contentId.toString() === contentId
  );
  if (exists) return next(new AppError('Item already in playlist', 400));

  playlist.items.push({ contentId, contentType });
  await playlist.save();

  res.status(200).json({
    success: true,
    data: playlist,
  });
});

export const removeItemFromPlaylist = catchAsync(async (req, res, next) => {
  const { contentId } = req.body; // or req.params.itemId
  const playlist = await Playlist.findOne({
    _id: req.params.id,
    user: req.user.id,
  });

  if (!playlist) return next(new AppError('Playlist not found', 404));

  playlist.items = playlist.items.filter(
    (i) => i.contentId.toString() !== contentId
  );
  await playlist.save();

  res.status(200).json({
    success: true,
    data: playlist,
  });
});

// Admin: Get playlists of a specific user
export const getUserPlaylists = catchAsync(async (req, res, next) => {
  const playlists = await Playlist.find({ user: req.params.userId }).populate(
    'items.contentId'
  );

  res.status(200).json({
    success: true,
    count: playlists.length,
    data: playlists,
  });
});

// Admin: Delete any playlist
export const deletePlaylistAdmin = catchAsync(async (req, res, next) => {
  const playlist = await Playlist.findByIdAndDelete(req.params.id);

  if (!playlist) {
    return next(new AppError('Playlist not found', 404));
  }

  res.status(204).json({
    success: true,
    data: null,
  });
});
