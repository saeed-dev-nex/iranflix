import Episode from './models/episode.model.js';
import TVSeries from './models/tvSeries.model.js';
import AppError from '../../common/utils/AppError.js';
import { applyStreamEntitlement } from '../../common/utils/entitlement.js';
import { pickSchemaFields } from '../../common/utils/security.js';

const catchAsync = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// --- Create Episode ---
export const createEpisode = catchAsync(async (req, res, next) => {
  const { seriesId } = req.params;

  // Verify series exists
  const series = await TVSeries.findById(seriesId);
  if (!series) return next(new AppError('Series not found', 404));

  const data = pickSchemaFields(Episode, req.body, ['series_ref']);
  data.series_ref = seriesId;

  // Check if episode already exists
  const existingEpisode = await Episode.findOne({
    series_ref: seriesId,
    season_number: req.body.season_number,
    episode_number: req.body.episode_number,
  });

  if (existingEpisode) {
    return next(new AppError('This episode already exists', 400));
  }

  const created = await Episode.create(data);
  const newEpisode = await Episode.findById(created._id).select(
    '+stream_links +video_source'
  );

  // Update series stats (optional, but good for consistency)
  // We might want to update number_of_episodes in series

  res.status(201).json({
    success: true,
    data: newEpisode,
  });
});

// --- Get Episodes for a Series ---
export const getSeriesEpisodes = catchAsync(async (req, res, next) => {
  const { seriesId } = req.params;
  const { season } = req.query;

  const query = { series_ref: seriesId };
  if (season) query.season_number = season;

  // Check if user is admin/superadmin
  const isAdmin =
    req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');

  if (!isAdmin) {
    // For public/regular users:
    // 1. Must be active (treat missing/undefined as true)
    // 2. Air date must be in the past or today
    query.is_active = { $ne: false };
    query.air_date = { $lte: new Date() };
  }

  const episodes = await Episode.find(query)
    .select('+stream_links +video_source')
    .sort({
      season_number: 1,
      episode_number: 1,
    })
    .populate({
      path: 'guest_stars.person',
      select: 'name profile_path',
    });

  // Guests: no links. Authenticated: plan-entitled qualities only (C4).
  const data = await Promise.all(
    episodes.map((ep) => applyStreamEntitlement(ep.toObject(), req.user))
  );

  res.status(200).json({
    success: true,
    count: data.length,
    data,
  });
});

// --- Get Single Episode ---
export const getEpisode = catchAsync(async (req, res, next) => {
  const episode = await Episode.findById(req.params.id).select(
    '+stream_links +video_source'
  );
  if (!episode) return next(new AppError('Episode not found', 404));

  const data = await applyStreamEntitlement(episode.toObject(), req.user);
  res.status(200).json({
    success: true,
    data,
  });
});

// --- Update Episode ---
export const updateEpisode = catchAsync(async (req, res, next) => {
  const episode = await Episode.findByIdAndUpdate(req.params.id, pickSchemaFields(Episode, req.body, ['series_ref']), {
    new: true,
    runValidators: true,
  }).select('+stream_links +video_source');

  if (!episode) return next(new AppError('Episode not found', 404));

  res.status(200).json({
    success: true,
    data: episode,
  });
});

// --- Delete Episode ---
export const deleteEpisode = catchAsync(async (req, res, next) => {
  const episode = await Episode.findByIdAndDelete(req.params.id);
  if (!episode) return next(new AppError('Episode not found', 404));

  res.status(204).json({
    success: true,
    data: null,
  });
});
