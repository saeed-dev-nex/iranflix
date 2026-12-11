import Blog from './blog.model.js';
import AppError from '../../common/utils/AppError.js';
import { escapeRegex, pagination, pickSchemaFields, forceDraftForScopedAdmin } from '../../common/utils/security.js';

const ADMIN_ROLES = ['admin', 'superadmin', 'blog_admin'];
const isBlogAdmin = (req) => req.user && ADMIN_ROLES.includes(req.user.role);
// A post is publicly visible only when published and not archived (H8).
const canSeePost = (req, post) => {
  if (post.isPublished && !post.isArchived) return true;
  if (!isBlogAdmin(req)) return false;
  if (req.user.role === 'superadmin') return true;
  return (
    post.author?.toString() === req.user.id ||
    post.assigned_admin?.toString() === req.user.id
  );
};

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
    const data = pickSchemaFields(Blog, req.body, ['views', 'contentImages']);
    data.author = req.user.id;
    data.contentImages = extractImages(data.content);
    if (/_admin$/.test(req.user.role)) data.isPublished = false;

    const post = await Blog.create(data);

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
// @access  Public (drafts/archived: admins only, scoped to own/assigned)
export const getAllPosts = async (req, res, next) => {
  try {
    // Allowlisted filters only — no operator transform of user input (H8).
    const filter = {};
    const admin = isBlogAdmin(req);

    if (!admin) {
      // Public/regular users: published, non-archived, regardless of query.
      filter.isPublished = true;
      filter.isArchived = { $ne: true };
    } else if (req.query.status === 'archived') {
      filter.isArchived = true;
    } else if (req.query.status === 'draft') {
      filter.isPublished = false;
      filter.isArchived = { $ne: true };
    } else if (req.query.status === 'published') {
      filter.isPublished = true;
      filter.isArchived = { $ne: true };
    } else {
      filter.isArchived = { $ne: true };
    }

    if (typeof req.query.category === 'string') {
      filter.category = req.query.category.slice(0, 100);
    }
    if (typeof req.query.tag === 'string') {
      filter.tags = req.query.tag.slice(0, 100);
    }
    if (req.query.isFeatured === 'true') filter.isFeatured = true;
    if (req.query.isBreaking === 'true') filter.isBreaking = true;
    if (req.query.isSpecial === 'true') filter.isSpecial = true;

    const and = [];
    if (typeof req.query.search === 'string' && req.query.search) {
      const rx = new RegExp(escapeRegex(req.query.search.slice(0, 100)), 'i');
      and.push({ $or: [{ title: rx }, { content: rx }] });
    }
    // Non-superadmin admins are scoped to own/assigned posts; combined
    // with $and so search can never clobber the scope.
    if (admin && req.user.role !== 'superadmin') {
      and.push({
        $or: [{ author: req.user.id }, { assigned_admin: req.user.id }],
      });
    }
    if (and.length) filter.$and = and;

    const SORTS = {
      newest: '-createdAt',
      oldest: 'createdAt',
      views: '-views',
      title: 'title',
    };
    const sortBy = SORTS[req.query.sort] || '-createdAt';
    const { page, limit, skip } = pagination(req.query);

    const total = await Blog.countDocuments(filter);
    const posts = await Blog.find(filter)
      .sort(sortBy)
      .skip(skip)
      .limit(limit)
      .populate({ path: 'author', select: 'username avatar firstName lastName' });

    const paginationResult = {};
    if (skip + posts.length < total) {
      paginationResult.next = { page: page + 1, limit };
    }
    if (page > 1) paginationResult.prev = { page: page - 1, limit };

    res.status(200).json({
      success: true,
      count: posts.length,
      total,
      pagination: paginationResult,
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
      select: 'username avatar firstName lastName',
    });

    if (!post || !canSeePost(req, post)) {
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
      select: 'username avatar firstName lastName',
    });

    if (!post || !canSeePost(req, post)) {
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

    const updates = pickSchemaFields(Blog, req.body, ['views', 'contentImages']);
    if (updates.content) {
      updates.contentImages = extractImages(updates.content);
    }
    if (req.user.role === 'superadmin' && req.body.assigned_admin !== undefined) {
      updates.assigned_admin = req.body.assigned_admin;
    }

    post = await Blog.findByIdAndUpdate(req.params.id, updates, {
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
      ...(isBlogAdmin(req)
        ? []
        : [{ $match: { isPublished: true, isArchived: { $ne: true } } }]),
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
