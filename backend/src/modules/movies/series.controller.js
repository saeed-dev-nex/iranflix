import TVSeries from './models/tvSeries.model.js';
import tmdbService from './tmdb.service.js';
import Collection from '../collections/collection.model.js';
import AppError from '../../common/utils/AppError.js';
import Person from './models/person.model.js';
import Episode from './models/episode.model.js';
import personService from './person.service.js';
import aiService from '../../common/services/ai.service.js';
import { escapeRegex, pagination, pickSchemaFields, forceDraftForScopedAdmin } from '../../common/utils/security.js';
import logger from '../../common/utils/logger.js';
import { round1 } from '../../common/utils/roundRating.js';

const catchAsync = (fn) => (req, res, next) => fn(req, res, next).catch(next);

export const importSeries = catchAsync(async (req, res, next) => {
  const { tmdbId } = req.body;

  if (!tmdbId) return next(new AppError('Please provide tmdbId', 400));

  // Check if series already exists
  const existingSeries = await TVSeries.findOne({ tmdb_id: tmdbId });
  if (existingSeries) {
    return next(new AppError('Series already exists in database.', 400));
  }

  // Call the heavy service
  const { autoTranslate } = req.body;
  const io = req.app.get('io');

  const series = await tmdbService.getSeriesData(
    tmdbId,
    autoTranslate,
    (progress) => {
      if (io) io.to('admins').emit('import_progress', { ...progress, type: 'series' });
    }
  );

  // Update admin ref
  series.added_by = req.user._id;
  await series.save();

  res.status(201).json({
    success: true,
    data: {
      name: series.name,
      seasons: series.number_of_seasons,
      episodes_stored: await import('./models/episode.model.js').then((m) =>
        m.default.countDocuments({ series_ref: series._id })
      ),
    },
  });
});

export const getAllSeries = catchAsync(async (req, res, next) => {
  const filter = {};

  if (!req.user || req.user.role === 'user') {
    // Guest / Public / Regular User
    filter.is_active = true;
    filter.publication_status = 'published';
  } else {
    // Admin / Superadmin
    if (req.user.role === 'superadmin') {
      // Superadmin can see all.
    } else {
      // Regular Admin: restrict to own series OR assigned series
      filter.$or = [
        { added_by: req.user._id },
        { assigned_admin: req.user._id },
      ];
    }

    // Filter by status if provided (draft, published, archived)
    if (req.query.status) {
      filter.publication_status = req.query.status;
    }
  }

  if (req.query.genre) {
    filter.genres = req.query.genre;
  }

  // Support both 'genre' and 'genreId' query params
  if (req.query.genreId) {
    filter.genres = req.query.genreId;
  }

  // Year filter
  if (req.query.year) {
    const year = parseInt(req.query.year);
    const startDate = new Date(`${year}-01-01`);
    const endDate = new Date(`${year}-12-31`);
    filter.first_air_date = { $gte: startDate, $lte: endDate };
  }

  if (req.query.search) {
    const rx = escapeRegex(String(req.query.search).slice(0, 100));
    const searchOr = [
      { name: { $regex: rx, $options: 'i' } },
      { original_name: { $regex: rx, $options: 'i' } },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  // Ongoing Filter (Next episode airs within 30 days OR aired in last 7 days)
  if (req.query.is_ongoing === 'true') {
    const now = new Date();
    const thirtyDaysLater = new Date();
    thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
    filter.next_air_date = { $gte: now, $lte: thirtyDaysLater };
  }

  const { page, limit, skip } = pagination(req.query);

  // Sorting
  let sortBy = '-createdAt'; // default: newest
  if (req.query.sortBy) {
    switch (req.query.sortBy) {
      case 'latest':
        sortBy = '-createdAt';
        break;
      case 'oldest':
        sortBy = 'createdAt';
        break;
      case 'release_date':
        sortBy = '-first_air_date';
        break;
      case 'popularity':
        sortBy = '-popularity';
        break;
      case 'vote_average':
        sortBy = '-vote_average';
        break;
      default:
        sortBy = '-createdAt';
    }
  }

  const total = await TVSeries.countDocuments(filter);

  const series = await TVSeries.find(filter)
    .select(
      'name poster_path slug vote_average added_by number_of_seasons number_of_episodes publication_status is_active seasons access_level'
    )
    .populate('added_by', 'username avatar')
    .populate('genres', 'name')
    .skip(skip)
    .limit(limit)
    .sort(sortBy);

  // Self-healing for list view
  await Promise.all(
    series.map(async (s) => {
      if (
        (!s.vote_average || s.vote_average === 0) &&
        s.seasons &&
        s.seasons.length > 0
      ) {
        const validSeasons = s.seasons.filter(
          (season) => season.vote_average > 0
        );
        if (validSeasons.length > 0) {
          const avg =
            validSeasons.reduce((acc, season) => acc + season.vote_average, 0) /
            validSeasons.length;
          s.vote_average = round1(avg);
          await s.save();
        }
      }
    })
  );

  res.status(200).json({
    success: true,
    count: series.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    data: series,
  });
});

export const getSeriesById = catchAsync(async (req, res, next) => {
  const series = await TVSeries.findById(req.params.id)
    .select('+video_source')
    .populate('genres')
    .populate({
      path: 'cast.person',
      select: 'name original_name profile_path',
    })
    .populate({
      path: 'created_by.person',
      select: 'name original_name profile_path',
    })
    .populate({
      path: 'production_companies',
      select: 'name logo_path origin_country',
    });

  if (!series) return next(new AppError('Series not found', 404));

  // Self-healing: Calculate vote_average if missing
  if (
    (!series.vote_average || series.vote_average === 0) &&
    series.seasons &&
    series.seasons.length > 0
  ) {
    const validSeasons = series.seasons.filter((s) => s.vote_average > 0);
    if (validSeasons.length > 0) {
      const avg =
        validSeasons.reduce((acc, s) => acc + s.vote_average, 0) /
        validSeasons.length;
      series.vote_average = round1(avg);
      await series.save();
    }
  }

  res.status(200).json({ success: true, data: series });
});

export const getSeriesBySlug = catchAsync(async (req, res, next) => {
  const { slug } = req.params;
  const isAdmin =
    req.user && ['admin', 'superadmin', 'series_admin'].includes(req.user.role);

  const series = await TVSeries.findOne({
    slug,
    is_active: true,
    ...(isAdmin ? {} : { publication_status: 'published' }),
  })
    .select('+video_source')
    .populate('genres')
    .populate({
      path: 'cast.person',
      select: 'name profile_path',
    })
    .populate({
      path: 'created_by.person',
      select: 'name profile_path',
    })
    .populate({
      path: 'production_companies',
      select: 'name logo_path origin_country',
    });

  if (!series) {
    return next(new AppError('Series not found', 404));
  }

  // Self-healing: Calculate vote_average if missing
  if (
    (!series.vote_average || series.vote_average === 0) &&
    series.seasons &&
    series.seasons.length > 0
  ) {
    const validSeasons = series.seasons.filter((s) => s.vote_average > 0);
    if (validSeasons.length > 0) {
      const avg =
        validSeasons.reduce((acc, s) => acc + s.vote_average, 0) /
        validSeasons.length;
      series.vote_average = round1(avg);
      await series.save();
    }
  }

  const data = series.toObject();
  if (!req.user) delete data.video_source; // guests: no source fields (C4)
  res.status(200).json({
    success: true,
    data,
  });
});

// --- Manual Create Series ---
export const createSeries = catchAsync(async (req, res, next) => {
  const data = forceDraftForScopedAdmin(req, pickSchemaFields(TVSeries, req.body));
  data.added_by = req.user._id;

  if (!data.slug && typeof data.name === 'string') {
    data.slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  }

  if (!data.tmdb_id) delete data.tmdb_id;

  const newSeries = await TVSeries.create(data);

  // 4. Add to Collection if provided
  if (req.body.collectionId) {
    const collection = await Collection.findById(req.body.collectionId);
    if (collection && collection.type === 'series') {
      collection.items.push({
        contentId: newSeries._id,
        contentType: 'TVSeries',
        order: collection.items.length + 1,
      });
      await collection.save();
    }
  }

  res.status(201).json({
    success: true,
    data: newSeries,
  });
});

// --- Update Series ---
export const updateSeries = catchAsync(async (req, res, next) => {
  const seriesToCheck = await TVSeries.findById(req.params.id);

  if (!seriesToCheck) {
    return next(new AppError('Series not found', 404));
  }

  // Check Ownership logic
  const isSuperAdmin = req.user.role === 'superadmin';
  const isCreator =
    seriesToCheck.added_by &&
    seriesToCheck.added_by.toString() === req.user._id.toString();
  const isAssigned =
    seriesToCheck.assigned_admin &&
    seriesToCheck.assigned_admin.toString() === req.user._id.toString();

  if (!isSuperAdmin && !isCreator && !isAssigned) {
    return next(
      new AppError('You do not have permission to edit this series', 403)
    );
  }

  const updates = pickSchemaFields(TVSeries, req.body);
  if (typeof updates.name === 'string' && !updates.slug) {
    updates.slug = updates.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  }
  if (req.user.role === 'superadmin' && req.body.assigned_admin !== undefined) {
    updates.assigned_admin = req.body.assigned_admin;
  }

  const series = await TVSeries.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  // Handle Collection Update (Add only)
  if (req.body.collectionId) {
    const collection = await Collection.findById(req.body.collectionId);
    if (collection && collection.type === 'series') {
      const exists = collection.items.some(
        (item) => item.contentId.toString() === series._id.toString()
      );
      if (!exists) {
        collection.items.push({
          contentId: series._id,
          contentType: 'TVSeries',
          order: collection.items.length + 1,
        });
        await collection.save();
      }
    }
  }

  res.status(200).json({
    success: true,
    data: series,
  });
});

// --- Delete Series ---
export const deleteSeries = catchAsync(async (req, res, next) => {
  const seriesToCheck = await TVSeries.findById(req.params.id);

  if (!seriesToCheck) {
    return next(new AppError('Series not found', 404));
  }

  // Check Permissions
  const isSuperAdmin = req.user.role === 'superadmin';
  const isCreator =
    seriesToCheck.added_by &&
    seriesToCheck.added_by.toString() === req.user._id.toString();
  const isAssigned =
    seriesToCheck.assigned_admin &&
    seriesToCheck.assigned_admin.toString() === req.user._id.toString();
  const hasDeleteAccess = seriesToCheck.admin_access_level === 'full-access';

  const canDelete =
    isSuperAdmin || isCreator || (isAssigned && hasDeleteAccess);

  if (!canDelete) {
    return next(
      new AppError('You do not have permission to delete this series', 403)
    );
  }

  // Force Delete (Permanent)
  if (req.query.force === 'true') {
    await TVSeries.findByIdAndDelete(req.params.id);
    return res.status(204).json({
      success: true,
      data: null,
    });
  }

  // Soft Delete (Archive)
  seriesToCheck.publication_status = 'archived';
  seriesToCheck.is_active = false;
  await seriesToCheck.save();

  res.status(200).json({
    success: true,
    message: 'Series archived',
    data: null,
  });
});

/**
 * @desc    Get available years from series
 * @route   GET /api/series/available-years
 * @access  Public
 */
export const getAvailableYears = catchAsync(async (req, res, next) => {
  const years = await TVSeries.aggregate([
    {
      $match: {
        is_active: true,
        publication_status: 'published',
        first_air_date: { $exists: true, $ne: null },
      },
    },
    {
      $project: {
        year: { $year: '$first_air_date' },
      },
    },
    {
      $group: {
        _id: '$year',
      },
    },
    {
      $sort: { _id: -1 },
    },
  ]);

  const yearsList = years.map((y) => y._id).filter((y) => y != null);

  res.status(200).json({
    success: true,
    count: yearsList.length,
    data: yearsList,
  });
});

/**
 * @desc    Sync Series with TMDB (Update episodes and details)
 * @route   POST /api/series/:id/sync
 * @access  Admin
 */
export const syncSeries = catchAsync(async (req, res, next) => {
  const series = await TVSeries.findById(req.params.id);

  if (!series) {
    return next(new AppError('Series not found', 404));
  }

  if (!series.tmdb_id) {
    return next(
      new AppError('This series does not have a TMDB ID linked.', 400)
    );
  }

  // Reuse the import logic which handles updates via findOneAndUpdate
  const { autoTranslate } = req.body;
  const io = req.app.get('io');

  const updatedSeries = await tmdbService.getSeriesData(
    series.tmdb_id,
    autoTranslate,
    (progress) => {
      if (io)
        io.to('admins').emit('import_progress', {
          ...progress,
          type: 'series',
          title: series.name,
        });
    }
  );

  // Ensure added_by is preserved or updated if needed (usually preserved)
  // updatedSeries is the mongoose document returned from getSeriesData

  res.status(200).json({
    success: true,
    message: 'Series synced successfully',
    data: {
      name: updatedSeries.name,
      seasons: updatedSeries.number_of_seasons,
      episodes_stored: await import('./models/episode.model.js').then((m) =>
        m.default.countDocuments({ series_ref: series._id })
      ),
    },
  });
});

/**
 * @desc    Get Similar Series
 * @route   GET /api/series/:id/similar
 * @access  Public
 */
export const getSimilarSeries = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const series = await TVSeries.findById(id);

  if (!series) {
    return next(new AppError('Series not found', 404));
  }

  const genres = series.genres;

  if (!genres || genres.length === 0) {
    return res.status(200).json({ success: true, data: [] });
  }

  const similarSeries = await TVSeries.aggregate([
    {
      $match: {
        _id: { $ne: series._id },
        is_active: true,
        publication_status: 'published',
        genres: { $in: genres },
      },
    },
    {
      $addFields: {
        sharedGenres: {
          $size: {
            $setIntersection: ['$genres', genres],
          },
        },
      },
    },
    {
      $match: {
        sharedGenres: { $gte: 2 },
      },
    },
    {
      $sort: { sharedGenres: -1, vote_average: -1 },
    },
    {
      $limit: 10,
    },
    {
      $project: {
        name: 1,
        poster_path: 1,
        slug: 1,
        vote_average: 1,
        first_air_date: 1,
        type: 1,
        access_level: 1,
      },
    },
  ]);

  const data = similarSeries.map((s) => ({ ...s, type: 'series' }));

  res.status(200).json({
    success: true,
    data: data,
  });
});

/**
 * @desc    Translate all Cast & CreatedBy names/bios for a Series
 * @route   POST /api/series/:id/translate-people
 * @access  Admin
 */
export const translatePeople = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const series = await TVSeries.findById(id);

  if (!series) {
    return next(new AppError('فایل سریال یافت نشد', 404));
  }

  // 1. Collect all person IDs
  const personIds = new Set();

  if (series.cast && series.cast.length > 0) {
    series.cast.forEach((c) => {
      if (c.person) personIds.add(c.person.toString());
    });
  }

  if (series.created_by && series.created_by.length > 0) {
    series.created_by.forEach((c) => {
      if (c.person) personIds.add(c.person.toString());
    });
  }

  if (series['crew'] && Array.isArray(series['crew'])) {
    series['crew'].forEach((c) => {
      if (c.person) personIds.add(c.person.toString());
    });
  }

  // 1.5 Collect people from Episodes (Guest Stars & Crew)
  const episodes = await Episode.find({ series_ref: series._id }).select(
    'guest_stars crew'
  );

  if (episodes && episodes.length > 0) {
    episodes.forEach((ep) => {
      // Guest Stars
      if (ep.guest_stars && ep.guest_stars.length > 0) {
        ep.guest_stars.forEach((gs) => {
          if (gs.person) personIds.add(gs.person.toString());
        });
      }
      // Crew (if any)
      if (ep.crew && ep.crew.length > 0) {
        ep.crew.forEach((c) => {
          if (c.person) personIds.add(c.person.toString());
        });
      }
    });
  }

  const idsToProcess = Array.from(personIds);

  // Start Background Job
  personService.bulkTranslatePeople(idsToProcess, series.name);

  res.status(202).json({
    success: true,
    message: `فرآیند ترجمه هوشمند برای ${idsToProcess.length} نفر (شامل بازیگران، سازندگان و مهمان‌های تمام قسمت‌ها) در پس‌زمینه آغاز شد. لطفا چند دقیقه صبر کنید.`,
  });
});

/**
 * @desc    Import stream links from JSON for all episodes
 * @route   POST /api/series/:id/import-stream-links
 * @access  Admin
 *
 * JSON Format:
 * {
 *   "season1": {
 *     "episode1": { "480": "url", "720": "url", "1080": "url" },
 *     "episode2": { ... }
 *   },
 *   "season2": { ... }
 * }
 */
export const importStreamLinks = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { streamLinksData } = req.body;

  if (!streamLinksData) {
    return next(
      new AppError('لطفاً داده‌های JSON لینک‌های استریم را ارسال کنید', 400)
    );
  }

  // Verify series exists
  const series = await TVSeries.findById(id);
  if (!series) {
    return next(new AppError('سریال یافت نشد', 404));
  }

  // Quality mapping from JSON keys to database enum values
  const qualityMap = {
    480: '480p',
    '480p': '480p',
    720: '720p',
    '720p': '720p',
    1080: '1080p',
    '1080p': '1080p',
    '2k': '2k',
    '4k': '4k',
  };

  let updatedCount = 0;
  let notFoundEpisodes = [];
  let errors = [];

  // Process each season
  for (const [seasonKey, episodes] of Object.entries(streamLinksData)) {
    // Extract season number from key (e.g., "season1" -> 1)
    const seasonMatch = seasonKey.match(/season(\d+)/i);
    if (!seasonMatch) {
      errors.push(`فرمت نام فصل نامعتبر: ${seasonKey}`);
      continue;
    }
    const seasonNumber = parseInt(seasonMatch[1], 10);

    // Process each episode in this season
    for (const [episodeKey, qualities] of Object.entries(episodes)) {
      // Extract episode number from key (e.g., "episode1" -> 1)
      const episodeMatch = episodeKey.match(/episode(\d+)/i);
      if (!episodeMatch) {
        errors.push(`فرمت نام قسمت نامعتبر: ${episodeKey} در ${seasonKey}`);
        continue;
      }
      const episodeNumber = parseInt(episodeMatch[1], 10);

      // Build stream_links array from qualities object
      const streamLinks = [];
      let isFirstLink = true;
      for (const [quality, url] of Object.entries(qualities)) {
        const mappedQuality = qualityMap[quality.toLowerCase()];
        if (!mappedQuality) {
          errors.push(
            `کیفیت نامعتبر: ${quality} در فصل ${seasonNumber} قسمت ${episodeNumber}`
          );
          continue;
        }
        streamLinks.push({
          quality: mappedQuality,
          url: url,
          is_default: isFirstLink, // First link is default
        });
        isFirstLink = false;
      }

      // Find and update the episode
      const episode = await Episode.findOneAndUpdate(
        {
          series_ref: id,
          season_number: seasonNumber,
          episode_number: episodeNumber,
        },
        { $set: { stream_links: streamLinks } },
        { new: true }
      );

      if (episode) {
        updatedCount++;
      } else {
        notFoundEpisodes.push(`فصل ${seasonNumber} قسمت ${episodeNumber}`);
      }
    }
  }

  // Prepare response message
  let message = `${updatedCount} قسمت با موفقیت به‌روزرسانی شد.`;
  if (notFoundEpisodes.length > 0) {
    message += ` ${notFoundEpisodes.length} قسمت در دیتابیس یافت نشد.`;
  }

  res.status(200).json({
    success: true,
    message,
    data: {
      updatedCount,
      notFoundEpisodes,
      errors,
    },
  });
});

export const translateSeasonsEpisodes = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const series = await TVSeries.findById(id);

  if (!series) {
    return next(new AppError('Series not found', 404));
  }

  // Fetch all episodes
  const episodes = await Episode.find({ series_ref: series._id });

  // Items to process: Seasons + Episodes
  const queue = [];

  // Add Seasons
  if (series.seasons && series.seasons.length > 0) {
    series.seasons.forEach((season, index) => {
      queue.push({ type: 'season', index, data: season });
    });
  }

  // Add Episodes
  if (episodes && episodes.length > 0) {
    episodes.forEach((episode) => {
      queue.push({ type: 'episode', id: episode._id, data: episode });
    });
  }

  if (queue.length === 0) {
    return res.status(200).json({ message: 'Nothing to translate' });
  }

  // Send immediate 202 Accepted
  res.status(202).json({
    success: true,
    message: `ترجمه هوشمند ${queue.length} آیتم (فصل و قسمت) آغاز شد.`,
  });

  // Start background processing
  const io = req.app.get('io');
  logger.info('Socket IO instance:', !!io); // Debug log
  logger.info('Queue length:', queue.length); // Debug log

  const total = queue.length;
  let processed = 0;

  // Background Async IIFE
  (async () => {
    for (const item of queue) {
      try {
        // Enforce Rate Limit: 3s delay (20 req/min)
        await new Promise((resolve) => setTimeout(resolve, 3000));

        const currentName = item.data.name || '';
        const currentOverview = item.data.overview || '';

        let translatedName = currentName;
        let translatedOverview = currentOverview;

        const hasLatinName = /[a-zA-Z]/.test(currentName);
        const hasLatinOverview = /[a-zA-Z]/.test(currentOverview);

        if (hasLatinName) {
          if (/^Season \d+$/i.test(currentName)) {
            translatedName = currentName.replace(/Season/i, 'فصل');
          } else {
            translatedName = await aiService.translateToPersian(currentName);
          }
        }

        if (hasLatinOverview) {
          translatedOverview = await aiService.translateToPersian(
            currentOverview
          );
        }

        if (
          translatedName !== currentName ||
          translatedOverview !== currentOverview
        ) {
          if (item.type === 'season') {
            const freshSeries = await TVSeries.findById(id);
            if (freshSeries && freshSeries.seasons[item.index]) {
              freshSeries.seasons[item.index].name = translatedName;
              freshSeries.seasons[item.index].overview = translatedOverview;
              await freshSeries.save();
            }
          } else if (item.type === 'episode') {
            await Episode.findByIdAndUpdate(item.id, {
              name: translatedName,
              overview: translatedOverview,
            });
          }
        }

        processed++;
        const percentage = Math.round((processed / total) * 100);

        if (io) {
          io.to('admins').emit('import_progress', {
            percentage,
            message: `ترجمه (${processed}/${total}): ${
              item.type === 'season' ? 'فصل' : 'قسمت'
            }`,
            type: 'series',
            title: series.name,
          });
        }
      } catch (err) {
        logger.error(`Error translating item ${item.type}:`, err);
      }
    }

    if (io) {
      io.to('admins').emit('import_progress', {
        percentage: 100,
        message: 'ترجمه تمام موارد انجام شد.',
        type: 'series',
        title: series.name,
      });
    }
  })();
});
