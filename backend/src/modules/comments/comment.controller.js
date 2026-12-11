import Comment from "./comment.model.js";
import User from "../auth/user.model.js";
import Movie from "../movies/models/movie.model.js";
import Episode from "../movies/models/episode.model.js";
import Blog from "../blog/blog.model.js";
import AppError from "../../common/utils/AppError.js";
import TVSeries from "../movies/models/tvSeries.model.js";
import { pagination, stripHtml } from "../../common/utils/security.js";
import logger from '../../common/utils/logger.js';

// @desc    Add a comment
// @route   POST /api/comments
// @access  Private
export const addComment = async (req, res, next) => {
  try {
    // Validate target
    const { targetModel, targetId } = req.body;
    let target;

    if (targetModel === "Movie") {
      target = await Movie.findById(targetId);
    } else if (targetModel === "TVSeries") {
      target = await TVSeries.findById(targetId);
    } else if (targetModel === "Episode") {
      target = await Episode.findById(targetId);
    } else if (targetModel === "Blog") {
      target = await Blog.findById(targetId);
    } else {
      return next(new AppError("Invalid target model", 400));
    }

    if (!target) {
      return next(new AppError(`${targetModel} not found`, 404));
    }

    // Strict allowlist (audit H5): status, adminReply, likes, dislikes,
    // user are server-controlled and never accepted from the client.
    const { content, replyTo, rating, isSpoiler } = req.body;
    if (typeof content !== "string" || !content.trim()) {
      return next(new AppError("متن نظر الزامی است", 400));
    }
    const data = {
      user: req.user.id,
      content: stripHtml(content).slice(0, 5000),
      targetModel,
      targetId,
      status: "pending",
      isSpoiler: isSpoiler === true,
    };
    if (replyTo) data.replyTo = replyTo;
    if (typeof rating === "number" && rating >= 1 && rating <= 5) {
      data.rating = rating;
    }
    const comment = await Comment.create(data);

    res.status(201).json({
      success: true,
      data: comment,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get comments for a target (Approved only)
// @route   GET /api/comments/:targetModel/:targetId
// @access  Public
export const getComments = async (req, res, next) => {
  try {
    const { targetModel, targetId } = req.params;

    const comments = await Comment.find({
      targetModel,
      targetId,
      status: "approved",
    })
      .populate("user", "username avatar")
      .populate("replyTo", "user content")
      .sort("-createdAt")
      .lean();

    const commentMap = {};
    const rootComments = [];

    // Initialize map
    comments.forEach((comment) => {
      comment.replies = [];
      commentMap[comment._id.toString()] = comment;
    });

    // Build tree
    comments.forEach((comment) => {
      if (comment.replyTo) {
        // Handle populated replyTo
        const parentId = comment.replyTo._id
          ? comment.replyTo._id.toString()
          : comment.replyTo.toString();

        if (commentMap[parentId]) {
          commentMap[parentId].replies.push(comment);
        }
        // If parent is not found (e.g. not approved), we don't show the reply
      } else {
        rootComments.push(comment);
      }
    });

    // Sort replies by date (oldest first)
    rootComments.forEach((comment) => {
      comment.replies.sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
      );
    });

    res.status(200).json({
      success: true,
      count: rootComments.length,
      data: rootComments,
    });
  } catch (error) {
    logger.error("Error in getComments:", error);
    next(error);
  }
};

// @desc    Get all comments (Admin)
// @route   GET /api/comments/admin/all
// @access  Admin
export const getAllCommentsAdmin = async (req, res, next) => {
  try {
    if (
      req.user.role !== "superadmin" &&
      !(req.user.permissions || []).includes("manage_comments")
    ) {
      return next(new AppError("شما اجازه مشاهده همه نظرات را ندارید", 403));
    }

    const { status, targetModel } = req.query;
    const filter = {};
    if (["pending", "approved", "rejected"].includes(status)) {
      filter.status = status;
    }
    if (["Movie", "TVSeries", "Episode", "Blog"].includes(targetModel)) {
      filter.targetModel = targetModel;
    }

    const { page, limit, skip } = pagination(req.query);
    const total = await Comment.countDocuments(filter);
    const comments = await Comment.find(filter)
      .populate("user", "username avatar email")
      .sort("-createdAt")
      .skip(skip)
      .limit(limit)
      .lean();

    const enrichedComments = await Promise.all(
      comments.map(async (comment) => {
        let targetTitle = "نامشخص";
        try {
          if (comment.targetModel === "Movie") {
            const movie = await Movie.findById(comment.targetId).select("title");
            if (movie) targetTitle = movie.title;
          } else if (comment.targetModel === "TVSeries") {
            const series = await TVSeries.findById(comment.targetId).select("name");
            if (series) targetTitle = series.name;
          } else if (comment.targetModel === "Episode") {
            const ep = await Episode.findById(comment.targetId).select(
              "name episode_number season_number"
            );
            if (ep)
              targetTitle = `S${ep.season_number}E${ep.episode_number} - ${ep.name || ""}`;
          } else if (comment.targetModel === "Blog") {
            const post = await Blog.findById(comment.targetId).select("title");
            if (post) targetTitle = post.title;
          }
        } catch (e) {
          // Title enrichment is best-effort.
        }
        return { ...comment, targetTitle };
      })
    );

    res.status(200).json({
      success: true,
      count: enrichedComments.length,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      data: enrichedComments,
    });
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    // Check Permissions
    if (
      req.user.role !== "superadmin" &&
      !req.user.permissions?.includes("manage_comments")
    ) {
      return next(
        new AppError("You do not have permission to manage comments", 403)
      );
    }

    const { status } = req.body;

    if (!["pending", "approved", "rejected"].includes(status)) {
      return next(new AppError("Invalid status", 400));
    }

    const comment = await Comment.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!comment) {
      return next(new AppError("Comment not found", 404));
    }

    res.status(200).json({
      success: true,
      data: comment,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reply to comment (Admin)
// @route   PUT /api/comments/:id/reply
// @access  Admin
export const replyComment = async (req, res, next) => {
  try {
    // Check Permissions
    if (
      req.user.role !== "superadmin" &&
      !req.user.permissions?.includes("manage_comments")
    ) {
      return next(
        new AppError("You do not have permission to reply to comments", 403)
      );
    }

    const { adminReply } = req.body;

    const comment = await Comment.findByIdAndUpdate(
      req.params.id,
      { adminReply },
      { new: true, runValidators: true }
    );

    if (!comment) {
      return next(new AppError("Comment not found", 404));
    }

    res.status(200).json({
      success: true,
      data: comment,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Like/Dislike comment
// @route   PUT /api/comments/:id/like
// @access  Private
export const likeComment = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return next(new AppError("Comment not found", 404));
    }

    // Check if user already liked
    if (comment.likes.includes(req.user.id)) {
      // Unlike
      comment.likes = comment.likes.filter(
        (id) => id.toString() !== req.user.id
      );
    } else {
      // Like
      comment.likes.push(req.user.id);
      // Remove from dislikes if present
      if (comment.dislikes.includes(req.user.id)) {
        comment.dislikes = comment.dislikes.filter(
          (id) => id.toString() !== req.user.id
        );
      }
    }

    await comment.save();

    res.status(200).json({
      success: true,
      data: comment,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Dislike/Undislike comment
// @route   PUT /api/comments/:id/dislike
// @access  Private
export const dislikeComment = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return next(new AppError("Comment not found", 404));
    }

    // Check if user already disliked
    if (comment.dislikes.includes(req.user.id)) {
      // Undislike
      comment.dislikes = comment.dislikes.filter(
        (id) => id.toString() !== req.user.id
      );
    } else {
      // Dislike
      comment.dislikes.push(req.user.id);
      // Remove from likes if present
      if (comment.likes.includes(req.user.id)) {
        comment.likes = comment.likes.filter(
          (id) => id.toString() !== req.user.id
        );
      }
    }

    await comment.save();

    res.status(200).json({
      success: true,
      data: comment,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete comment (Admin)
// @route   DELETE /api/comments/:id
// @access  Admin
export const deleteComment = async (req, res, next) => {
  try {
    // Check Permissions
    if (
      req.user.role !== "superadmin" &&
      !req.user.permissions?.includes("manage_comments")
    ) {
      return next(
        new AppError("You do not have permission to delete comments", 403)
      );
    }

    const comment = await Comment.findByIdAndDelete(req.params.id);

    if (!comment) {
      return next(new AppError("Comment not found", 404));
    }

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (error) {
    next(error);
  }
};
