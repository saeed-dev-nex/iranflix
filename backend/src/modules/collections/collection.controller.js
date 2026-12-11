import Collection from './collection.model.js';
import Movie from '../movies/models/movie.model.js';
import TVSeries from '../movies/models/tvSeries.model.js';
import AppError from '../../common/utils/AppError.js';
import slugify from 'slugify';
import { pickSchemaFields } from '../../common/utils/security.js';

/**
 * Helper: Check if user has permission to manage collection of given type
 */
const canManageCollectionType = (user, collectionType) => {
  if (user.role === 'superadmin') return true;

  // Check permissions array for specific permissions
  if (collectionType === 'movie') {
    return (
      user.permissions?.includes('manage_movies') ||
      user.permissions?.includes('*')
    );
  }

  if (collectionType === 'series') {
    return (
      user.permissions?.includes('manage_series') ||
      user.permissions?.includes('*')
    );
  }

  return false;
};

/**
 * @desc    Create new collection
 * @route   POST /api/collections
 * @access  Private (Admin with appropriate permissions)
 */
export const createCollection = async (req, res, next) => {
  try {
    const {
      name,
      description,
      thumbnail,
      type,
      items,
      background,
      filterSettings,
    } = req.body;

    // Check permissions
    if (!canManageCollectionType(req.user, type)) {
      return next(
        new AppError(
          `You do not have permission to create ${type} collections`,
          403
        )
      );
    }

    // Generate slug
    const slug = slugify(name, { lower: true, strict: true });

    // Check if slug already exists
    const existingCollection = await Collection.findOne({ slug });
    if (existingCollection) {
      return next(
        new AppError('Collection with this name already exists', 400)
      );
    }

    // Validate items exist
    if (items && items.length > 0) {
      const Model = type === 'movie' ? Movie : TVSeries;
      const contentIds = items.map((item) => item.contentId);
      const existingContent = await Model.find({ _id: { $in: contentIds } });

      if (existingContent.length !== contentIds.length) {
        return next(new AppError('Some content items do not exist', 400));
      }

      // Set contentType for all items
      items.forEach((item) => {
        item.contentType = type === 'movie' ? 'Movie' : 'TVSeries';
      });
    }

    const collection = await Collection.create({
      name,
      slug,
      description,
      thumbnail,
      type,
      items: items || [],
      background,
      filterSettings,
      created_by: req.user._id,
    });

    res.status(201).json({
      status: 'success',
      data: collection,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all collections (Admin)
 * @route   GET /api/collections
 * @access  Private (Admin)
 */
export const getAllCollections = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, status } = req.query;

    const query = {};

    // Filter by type based on user permissions
    if (req.user.role !== 'superadmin') {
      const canManageMovies = canManageCollectionType(req.user, 'movie');
      const canManageSeries = canManageCollectionType(req.user, 'series');

      if (canManageMovies && !canManageSeries) {
        query.type = 'movie';
      } else if (canManageSeries && !canManageMovies) {
        query.type = 'series';
      } else if (!canManageMovies && !canManageSeries) {
        return next(
          new AppError('You do not have permission to view collections', 403)
        );
      }
    }

    // Additional filters
    if (type) query.type = type;
    if (status) query.publication_status = status;

    const skip = (page - 1) * limit;

    const collections = await Collection.find(query)
      .populate('created_by', 'username avatar')
      .populate({
        path: 'items.contentId',
        select: 'title name poster_path release_date first_air_date',
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Collection.countDocuments(query);

    res.status(200).json({
      status: 'success',
      data: collections,
      total,
      currentPage: parseInt(page),
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get published collections (Public)
 * @route   GET /api/collections/published
 * @access  Public
 */
export const getPublishedCollections = async (req, res, next) => {
  try {
    const { type } = req.query;

    const query = {
      publication_status: 'published',
      is_active: true,
    };

    if (type) query.type = type;

    const collections = await Collection.find(query)
      .select('name slug description type background items priority showRank')
      .populate({
        path: 'items.contentId',
        select:
          'title name slug poster_path vote_average release_date first_air_date',
      })
      .sort({ priority: -1, createdAt: -1 });

    res.status(200).json({
      status: 'success',
      data: collections,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get collection by slug
 * @route   GET /api/collections/:slug
 * @access  Public
 */
export const getCollectionBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;

    const collection = await Collection.findOne({ slug })
      .populate('created_by', 'username avatar')
      .populate({
        path: 'items.contentId',
        select:
          'title name slug poster_path backdrop_path vote_average release_date first_air_date genres runtime number_of_episodes',
        populate: {
          path: 'genres',
          select: 'name',
        },
      });

    if (!collection) {
      return next(new AppError('Collection not found', 404));
    }

    // If not published, only allow creator or admin to view
    if (collection.publication_status !== 'published') {
      if (
        !req.user ||
        (req.user._id.toString() !== collection.created_by._id.toString() &&
          req.user.role !== 'superadmin' &&
          !canManageCollectionType(req.user, collection.type))
      ) {
        return next(new AppError('Collection not found', 404));
      }
    }

    res.status(200).json({
      status: 'success',
      data: collection,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get collection by ID (Admin)
 * @route   GET /api/collections/id/:id
 * @access  Private (Admin)
 */
export const getCollectionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const collection = await Collection.findById(id).populate({
      path: 'items.contentId',
      select: 'title name poster_path',
    });

    if (!collection) {
      return next(new AppError('Collection not found', 404));
    }

    // Check permissions
    if (!canManageCollectionType(req.user, collection.type)) {
      return next(
        new AppError('You do not have permission to view this collection', 403)
      );
    }

    res.status(200).json({
      status: 'success',
      data: collection,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update collection
 * @route   PUT /api/collections/:id
 * @access  Private (Admin)
 */
export const updateCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = pickSchemaFields(Collection, req.body, ['created_by', 'slug']);

    const collection = await Collection.findById(id);

    if (!collection) {
      return next(new AppError('Collection not found', 404));
    }

    // Check permissions
    if (!canManageCollectionType(req.user, collection.type)) {
      return next(
        new AppError(
          'You do not have permission to update this collection',
          403
        )
      );
    }

    // If name is being updated, regenerate slug
    if (updates.name && updates.name !== collection.name) {
      updates.slug = slugify(updates.name, { lower: true, strict: true });

      // Check if new slug already exists
      const existingCollection = await Collection.findOne({
        slug: updates.slug,
        _id: { $ne: id },
      });

      if (existingCollection) {
        return next(
          new AppError('Collection with this name already exists', 400)
        );
      }
    }

    // Validate items if being updated
    if (updates.items && updates.items.length > 0) {
      const Model = collection.type === 'movie' ? Movie : TVSeries;
      const contentIds = updates.items.map((item) => item.contentId);
      const existingContent = await Model.find({ _id: { $in: contentIds } });

      if (existingContent.length !== contentIds.length) {
        return next(new AppError('Some content items do not exist', 400));
      }

      // Set contentType for all items
      updates.items.forEach((item) => {
        item.contentType = collection.type === 'movie' ? 'Movie' : 'TVSeries';
      });
    }

    const updatedCollection = await Collection.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    }).populate('created_by', 'username avatar');

    res.status(200).json({
      status: 'success',
      data: updatedCollection,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete collection
 * @route   DELETE /api/collections/:id
 * @access  Private (Admin)
 */
export const deleteCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { force } = req.query;

    const collection = await Collection.findById(id);

    if (!collection) {
      return next(new AppError('Collection not found', 404));
    }

    // Check permissions
    if (!canManageCollectionType(req.user, collection.type)) {
      return next(
        new AppError(
          'You do not have permission to delete this collection',
          403
        )
      );
    }

    if (force === 'true') {
      // Hard delete
      await Collection.findByIdAndDelete(id);
    } else {
      // Soft delete
      collection.publication_status = 'archived';
      collection.is_active = false;
      await collection.save();
    }

    res.status(200).json({
      status: 'success',
      message: 'Collection deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reorder collection items
 * @route   PATCH /api/collections/:id/reorder
 * @access  Private (Admin)
 */
export const reorderItems = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { items } = req.body; // Array of { contentId, order }

    const collection = await Collection.findById(id);

    if (!collection) {
      return next(new AppError('Collection not found', 404));
    }

    // Check permissions
    if (!canManageCollectionType(req.user, collection.type)) {
      return next(
        new AppError(
          'You do not have permission to update this collection',
          403
        )
      );
    }

    // Update order
    collection.items = items.map((item) => ({
      contentId: item.contentId,
      contentType: collection.type === 'movie' ? 'Movie' : 'TVSeries',
      order: item.order,
    }));

    await collection.save();

    res.status(200).json({
      status: 'success',
      data: collection,
    });
  } catch (error) {
    next(error);
  }
};
