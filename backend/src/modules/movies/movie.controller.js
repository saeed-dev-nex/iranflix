import Movie from './models/movie.model.js';
import tmdbService from './tmdb.service.js';
import Collection from '../collections/collection.model.js';
import imageService from '../../common/services/image.service.js';
import AppError from '../../common/utils/AppError.js';
import slugify from 'slugify';
import Person from './models/person.model.js';
import personService from './person.service.js';
import aiService from '../../common/services/ai.service.js';
import { applyStreamEntitlement } from '../../common/utils/entitlement.js';
import { escapeRegex, pagination, pickSchemaFields, forceDraftForScopedAdmin } from '../../common/utils/security.js';

// Helper for async errors
const catchAsync = (fn) => (req, res, next) => fn(req, res, next).catch(next);

/**
 * @desc    Import a movie from TMDB by ID
 * @route   POST /api/movies/import
 * @access  Admin
 */
export const importMovie = catchAsync(async (req, res, next) => {
  const { tmdbId } = req.body;

  if (!tmdbId) {
    return next(new AppError('لطفا شناسه TMDB را وارد کنید.', 400));
  }

  // 1. Check if movie already exists to avoid duplicate work
  const existingMovie = await Movie.findOne({ tmdb_id: tmdbId });
  if (existingMovie) {
    return next(new AppError('این فیلم قبلا در پایگاه داده ثبت شده است.', 400));
  }

  // 2. Fetch data from TMDB Service (Cleaned & Uploaded)
  const { autoTranslate } = req.body;
  const io = req.app.get('io');

  const movieData = await tmdbService.getMovieData(
    tmdbId,
    autoTranslate,
    (progress) => {
      if (io) io.to('admins').emit('import_progress', { ...progress, type: 'movie' });
    }
  );

  // 3. Add Admin Signature
  movieData.added_by = req.user._id;

  // 4. Save to DB
  const newMovie = await Movie.create(movieData);

  res.status(201).json({
    success: true,
    data: {
      title: newMovie.title,
      slug: newMovie.slug,
      poster: newMovie.poster_path,
    },
  });
});

/**
 * @desc    Search TMDB
 * @route   GET /api/movies/search-tmdb
 */
export const searchTMDB = catchAsync(async (req, res, next) => {
  const { query, type } = req.query; // type: 'movie' or 'series'

  if (!query) {
    return next(new AppError('لطفا عبارت جستجو را وارد کنید', 400));
  }

  const results = await tmdbService.search(query, type || 'movie');

  res.status(200).json({
    success: true,
    count: results.length,
    data: results,
  });
});

/**
 * @desc    Get All Movies (Public)
 * @route   GET /api/movies
 */
export const getMovies = catchAsync(async (req, res, next) => {
  // Basic Pagination
  const { page, limit, skip } = pagination(req.query);

  // Build Filter
  const filter = {};

  if (!req.user || req.user.role === 'user') {
    // Guest / Public / Regular User
    filter.is_active = true;
    filter.publication_status = 'published';
  } else {
    // Admin / Superadmin
    if (req.user.role === 'superadmin') {
      // Superadmin can see all. Optional filter by added_by
      if (req.query.added_by) {
        filter.added_by = req.query.added_by;
      }
    } else {
      // Regular Admin: restrict to own movies OR assigned movies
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
    filter.release_date = { $gte: startDate, $lte: endDate };
  }

  if (req.query.search) {
    const rx = escapeRegex(String(req.query.search).slice(0, 100));
    const searchOr = [
      { title: { $regex: rx, $options: 'i' } },
      { original_title: { $regex: rx, $options: 'i' } },
    ];
    // Combine with (never overwrite) the admin ownership scope.
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  // User-User Recommendation Filter (Admin)
  if (
    req.query.userId &&
    req.user &&
    (req.user.role === 'admin' || req.user.role === 'superadmin')
  ) {
    const recs = await import(
      '../../common/services/recommendation.service.js'
    ).then((m) => m.default.getRecommendationsForUser(req.query.userId, 100));
    const recIds = recs.map((m) => m._id);
    filter._id = { $in: recIds };
  }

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
        sortBy = '-release_date';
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

  const total = await Movie.countDocuments(filter);

  const movies = await Movie.find(filter)
    .select(
      'title poster_path backdrop_path slug vote_average release_date type added_by publication_status is_active access_level quality'
    )
    .populate('added_by', 'username avatar') // Populate Admin Info
    .populate('genres', 'name')
    .skip(skip)
    .limit(limit)
    .sort(sortBy);

  res.status(200).json({
    success: true,
    count: movies.length,
    total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
    data: movies,
  });
});

/**
 * @desc    Get Single Movie by Slug
 * @route   GET /api/movies/:slug
 */
export const getMovieBySlug = catchAsync(async (req, res, next) => {
  const { slug } = req.params;
  const isAdmin =
    req.user && ['admin', 'superadmin', 'movie_admin'].includes(req.user.role);

  const movie = await Movie.findOne({
    slug,
    is_active: true,
    ...(isAdmin ? {} : { publication_status: 'published' }),
  })
    .select('+stream_links +video_source')
    .populate('genres') // نام ژانرها را می‌آورد
    .populate({
      path: 'cast.person',
      select: 'name profile_path',
    })
    .populate({
      path: 'crew.person',
      select: 'name profile_path',
    })
    .populate({
      path: 'production_companies',
      select: 'name logo_path origin_country',
    });

  if (!movie) {
    return next(new AppError('فیلم یافت نشد', 404));
  }

  // Guests: no stream links. Authenticated: plan-entitled qualities only.
  const data = await applyStreamEntitlement(movie.toObject(), req.user);
  res.status(200).json({
    success: true,
    data,
  });
});

/**
 * @desc    Get Single Movie by ID (Admin)
 * @route   GET /api/movies/id/:id
 */
export const getMovieById = catchAsync(async (req, res, next) => {
  const movie = await Movie.findById(req.params.id).select(
    '+stream_links +video_source'
  );

  if (!movie) {
    return next(new AppError('فیلم یافت نشد', 404));
  }

  res.status(200).json({
    success: true,
    data: movie,
  });
});

// --- Manual Create Movie ---
export const createMovie = catchAsync(async (req, res, next) => {
  // Allowlisted fields only; ownership set server-side (audit M9).
  const data = forceDraftForScopedAdmin(req, pickSchemaFields(Movie, req.body));
  data.added_by = req.user._id;

  if (!data.slug && typeof data.title === 'string') {
    data.slug = data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
  }

  if (!data.tmdb_id) delete data.tmdb_id;

  const newMovie = await Movie.create(data);

  // 4. Add to Collection if provided
  if (req.body.collectionId) {
    const collection = await Collection.findById(req.body.collectionId);
    if (collection && collection.type === 'movie') {
      collection.items.push({
        contentId: newMovie._id,
        contentType: 'Movie',
        order: collection.items.length + 1,
      });
      await collection.save();
    }
  }

  res.status(201).json({
    success: true,
    data: newMovie,
  });
});

// --- Update Movie ---
export const updateMovie = catchAsync(async (req, res, next) => {
  const movieToCheck = await Movie.findById(req.params.id);

  if (!movieToCheck) {
    return next(new AppError('فیلم یافت نشد', 404));
  }

  // Check Ownership logic
  // 1. Super Admin always allowed
  // 2. Creator (added_by) always allowed
  // 3. Assigned Admin allowed
  const isSuperAdmin = req.user.role === 'superadmin';
  const isCreator =
    movieToCheck.added_by &&
    movieToCheck.added_by.toString() === req.user._id.toString();
  const isAssigned =
    movieToCheck.assigned_admin &&
    movieToCheck.assigned_admin.toString() === req.user._id.toString();

  if (!isSuperAdmin && !isCreator && !isAssigned) {
    return next(new AppError('شما اجازه ویرایش این فیلم را ندارید', 403));
  }

  // ... rest of function ...

  // Allowlisted update; ownership/assignment fields are protected.
  const updates = pickSchemaFields(Movie, req.body);
  if (req.user.role === 'superadmin' && req.body.assigned_admin !== undefined) {
    updates.assigned_admin = req.body.assigned_admin;
  }

  const movie = await Movie.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  }).select('+stream_links +video_source');

  // Handle Collection Update (Add only)
  if (req.body.collectionId) {
    const collection = await Collection.findById(req.body.collectionId);
    if (collection && collection.type === 'movie') {
      const exists = collection.items.some(
        (item) => item.contentId.toString() === movie._id.toString()
      );
      if (!exists) {
        collection.items.push({
          contentId: movie._id,
          contentType: 'Movie',
          order: collection.items.length + 1,
        });
        await collection.save();
      }
    }
  }

  res.status(200).json({
    success: true,
    data: movie,
  });
});

// --- Delete Movie ---
export const deleteMovie = catchAsync(async (req, res, next) => {
  const movieToCheck = await Movie.findById(req.params.id);

  if (!movieToCheck) {
    return next(new AppError('فیلم یافت نشد', 404));
  }

  // Check Permissions
  const isSuperAdmin = req.user.role === 'superadmin';
  const isCreator =
    movieToCheck.added_by &&
    movieToCheck.added_by.toString() === req.user._id.toString();
  const isAssigned =
    movieToCheck.assigned_admin &&
    movieToCheck.assigned_admin.toString() === req.user._id.toString();
  const hasDeleteAccess = movieToCheck.admin_access_level === 'full-access';

  // Logic:
  // - Super Admin: OK
  // - Creator: OK
  // - Assigned Admin: ONLY if full-access

  const canDelete =
    isSuperAdmin || isCreator || (isAssigned && hasDeleteAccess);

  if (!canDelete) {
    return next(new AppError('شما اجازه حذف این فیلم را ندارید', 403));
  }

  // Force Delete (Permanent)
  if (req.query.force === 'true') {
    await Movie.findByIdAndDelete(req.params.id);
    return res.status(204).json({
      success: true,
      data: null,
    });
  }

  // Soft Delete (Archive)
  movieToCheck.publication_status = 'archived';
  movieToCheck.is_active = false;
  await movieToCheck.save();

  res.status(200).json({
    success: true,
    message: 'فیلم بایگانی شد',
    data: null,
  });
});

/**
 * @desc    Get available years from movies
 * @route   GET /api/movies/available-years
 * @access  Public
 */
export const getAvailableYears = catchAsync(async (req, res, next) => {
  const years = await Movie.aggregate([
    {
      $match: {
        is_active: true,
        publication_status: 'published',
        release_date: { $exists: true, $ne: null },
      },
    },
    {
      $project: {
        year: { $year: '$release_date' },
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
 * @desc    Get Similar Movies
 * @route   GET /api/movies/:id/similar
 * @access  Public
 */
export const getSimilarMovies = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const movie = await Movie.findById(id);

  if (!movie) {
    return next(new AppError('فیلم یافت نشد', 404));
  }

  const genres = movie.genres;

  if (!genres || genres.length === 0) {
    return res.status(200).json({ success: true, data: [] });
  }

  const similarMovies = await Movie.aggregate([
    {
      $match: {
        _id: { $ne: movie._id },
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
        title: 1,
        poster_path: 1,
        slug: 1,
        vote_average: 1,
        release_date: 1,
        type: 1,
        access_level: 1,
        quality: 1,
      },
    },
  ]);

  res.status(200).json({
    success: true,
    data: similarMovies,
  });
});

/**
 * @desc    Translate all Cast & Crew names/bios for a Movie
 * @route   POST /api/movies/:id/translate-people
 * @access  Admin
 */
export const translatePeople = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const movie = await Movie.findById(id);

  if (!movie) {
    return next(new AppError('فیلم یافت نشد', 404));
  }

  // 1. Collect all person IDs
  const personIds = new Set();

  if (movie.cast && movie.cast.length > 0) {
    movie.cast.forEach((c) => {
      if (c.person) personIds.add(c.person.toString());
    });
  }

  if (movie.crew && movie.crew.length > 0) {
    movie.crew.forEach((c) => {
      if (c.person) personIds.add(c.person.toString());
    });
  }

  const idsToProcess = Array.from(personIds);

  // Start Background Job
  personService.bulkTranslatePeople(idsToProcess, movie.title);

  res.status(202).json({
    success: true,
    message: `فرآیند ترجمه هوشمند برای ${idsToProcess.length} نفر در پس‌زمینه آغاز شد. لطفا چند دقیقه صبر کنید.`,
  });
});
