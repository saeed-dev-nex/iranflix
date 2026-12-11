import Blog from './blog.model.js';
import AppError from '../../common/utils/AppError.js';

// Helper to extract image URLs from HTML content
const extractImages = (content) => {
  if (!content) return [];
  const imgRegex = /<img[^>]+src="([^">]+)"/g;
  const images = [];
  let match;
  while ((match = imgRegex.exec(content)) !== null) {
    images.push(match[1]);
  }
  return images;
};

// @desc    Create a new blog post
// @route   POST /api/blog
// @access  Admin
export const createPost = async (req, res, next) => {
  try {
    // Add author to body
    req.body.author = req.user.id;

    // Extract images from content
    req.body.contentImages = extractImages(req.body.content);

    const post = await Blog.create(req.body);

    res.status(201).json({
      success: true,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all blog posts
// @route   GET /api/blog
// @access  Public
export const getAllPosts = async (req, res, next) => {
  try {
    let query;

    // Copy req.query
    const reqQuery = { ...req.query };

    // Fields to exclude
    const removeFields = [
      'select',
      'sort',
      'page',
      'limit',
      'search',
      'status',
    ];
    removeFields.forEach((param) => delete reqQuery[param]);

    // Create query string
    let queryStr = JSON.stringify(reqQuery);

    // Create operators ($gt, $gte, etc)
    queryStr = queryStr.replace(
      /\b(gt|gte|lt|lte|in)\b/g,
      (match) => `$${match}`
    );

    let filter = JSON.parse(queryStr);

    // Handle Status
    if (req.query.status === 'archived') {
      filter.isArchived = true;
    } else if (req.query.status === 'draft') {
      filter.isPublished = false;
      filter.isArchived = { $ne: true };
    } else if (req.query.status === 'published') {
      filter.isPublished = true;
      filter.isArchived = { $ne: true };
    } else {
      // Default: show non-archived posts
      filter.isArchived = { $ne: true };
    }

    // Search functionality
    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search, 'i');
      filter.$or = [{ title: searchRegex }, { content: searchRegex }];
    }

    // If user is logged in (Admin) and not SuperAdmin, restrict to own posts
    if (
      req.user &&
      (req.user.role === 'admin' || req.user.role === 'superadmin')
    ) {
      if (req.user.role !== 'superadmin') {
        filter.$or = [{ author: req.user.id }, { assigned_admin: req.user.id }];
      }
    }

    query = Blog.find(filter);

    // Select Fields
    if (req.query.select) {
      const fields = req.query.select.split(',').join(' ');
      query = query.select(fields);
    }

    // Sort
    if (req.query.sort) {
      const sortBy = req.query.sort.split(',').join(' ');
      query = query.sort(sortBy);
    } else {
      query = query.sort('-createdAt');
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20; // Default limit 20
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;

    // Count total documents matching the filter
    const total = await Blog.countDocuments(filter);

    query = query.skip(startIndex).limit(limit);

    // Executing query
    const posts = await query.populate({
      path: 'author',
      select: 'name email avatar firstName lastName',
    });

    // Pagination result
    const pagination = {};

    if (endIndex < total) {
      pagination.next = {
        page: page + 1,
        limit,
      };
    }

    if (startIndex > 0) {
      pagination.prev = {
        page: page - 1,
        limit,
      };
    }

    res.status(200).json({
      success: true,
      count: posts.length,
      total,
      pagination,
      data: posts,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single blog post by ID
// @route   GET /api/blog/:id
// @access  Public/Admin
export const getPostById = async (req, res, next) => {
  try {
    // Check if valid ObjectId
    if (!req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
      return next(); // Pass to next route (slug)
    }

    const post = await Blog.findById(req.params.id).populate({
      path: 'author',
      select: 'name email avatar firstName lastName',
    });

    if (!post) {
      return next(
        new AppError(`Post not found with id of ${req.params.id}`, 404)
      );
    }

    res.status(200).json({
      success: true,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single blog post by Slug
// @route   GET /api/blog/:slug
// @access  Public
export const getPostBySlug = async (req, res, next) => {
  try {
    const post = await Blog.findOne({ slug: req.params.slug }).populate({
      path: 'author',
      select: 'name email avatar firstName lastName',
    });

    if (!post) {
      return next(
        new AppError(`Post not found with slug of ${req.params.slug}`, 404)
      );
    }

    // Increment views
    post.views += 1;
    await post.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update blog post
// @route   PUT /api/blog/:id
// @access  Admin
// @desc    Update blog post
// @route   PUT /api/blog/:id
// @access  Admin
export const updatePost = async (req, res, next) => {
  try {
    let post = await Blog.findById(req.params.id);

    if (!post) {
      return next(
        new AppError(`Post not found with id of ${req.params.id}`, 404)
      );
    }

    // Check Ownership logic
    const isSuperAdmin = req.user.role === 'superadmin';
    const isAuthor = post.author.toString() === req.user.id;
    const isAssigned =
      post.assigned_admin && post.assigned_admin.toString() === req.user.id;

    if (!isSuperAdmin && !isAuthor && !isAssigned) {
      return next(
        new AppError('You do not have permission to edit this post', 403)
      );
    }

    // Extract images from content if content is being updated
    if (req.body.content) {
      req.body.contentImages = extractImages(req.body.content);
    }

    // Protect author field
    delete req.body.author;

    post = await Blog.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get blog categories with counts
// @route   GET /api/blog/categories
// @access  Public
export const getBlogCategories = async (req, res, next) => {
  try {
    const categories = await Blog.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          name: '$_id',
          count: 1,
        },
      },
      {
        $sort: { count: -1 },
      },
    ]);

    res.status(200).json({
      success: true,
      data: categories,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete blog post
// @route   DELETE /api/blog/:id
// @access  Admin
export const deletePost = async (req, res, next) => {
  try {
    const post = await Blog.findById(req.params.id);

    if (!post) {
      return next(
        new AppError(`Post not found with id of ${req.params.id}`, 404)
      );
    }

    // Check Permissions
    const isSuperAdmin = req.user.role === 'superadmin';
    const isAuthor = post.author.toString() === req.user.id;
    const isAssigned =
      post.assigned_admin && post.assigned_admin.toString() === req.user.id;
    const hasDeleteAccess = post.admin_access_level === 'full-access';

    const canDelete =
      isSuperAdmin || isAuthor || (isAssigned && hasDeleteAccess);

    if (!canDelete) {
      return next(
        new AppError('You do not have permission to delete this post', 403)
      );
    }

    if (req.query.force === 'true') {
      await post.deleteOne();
    } else {
      post.isArchived = true;
      await post.save({ validateBeforeSave: false });
    }

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (error) {
    next(error);
  }
};
