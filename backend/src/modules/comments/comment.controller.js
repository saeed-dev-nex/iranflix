import Comment from "./comment.model.js";
import User from "../auth/user.model.js";
import Movie from "../movies/models/movie.model.js";
import Episode from "../movies/models/episode.model.js";
import Blog from "../blog/blog.model.js";
import AppError from "../../common/utils/AppError.js";

// @desc    Add a comment
// @route   POST /api/comments
// @access  Private
export const addComment = async (req, res, next) => {
  try {
    req.body.user = req.user.id;

    // Validate target
    const { targetModel, targetId } = req.body;
    let target;

    if (targetModel === "Movie") {
      target = await Movie.findById(targetId);
    } else if (targetModel === "TVSeries") {
      // Import dynamically to avoid circular dependency if any, or just import at top
      const TVSeries = (await import("../movies/models/tvSeries.model.js"))
        .default;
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

    const comment = await Comment.create(req.body);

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
    console.error("Error in getComments:", error);
    next(error);
  }
};

// @desc    Get all comments (Admin)
// @route   GET /api/comments/admin/all
// @access  Admin
export const getAllCommentsAdmin = async (req, res, next) => {
  try {
    console.log("getAllCommentsAdmin: Request received");
    console.log("getAllCommentsAdmin: User role:", req.user?.role);
    console.log(
      "getAllCommentsAdmin: User permissions:",
      req.user?.permissions
    );

    // Check Permissions
    if (
      req.user.role !== "superadmin" &&
      (!req.user.permissions ||
        !req.user.permissions.includes("manage_comments"))
    ) {
      console.log("getAllCommentsAdmin: Permission denied");
      return next(
        new AppError("You do not have permission to view all comments", 403)
      );
    }

    console.log("getAllCommentsAdmin: Fetching comments...");
    const comments = await Comment.find()
      .populate("user", "username avatar")
      .populate({
        path: "replyTo",
        select: "user content",
        populate: {
          path: "user",
          select: "username avatar",
        },
      })
      .populate({
        path: "targetId",
        select: "title name poster_path image",
      })
      .sort("-createdAt");

    console.log(`getAllCommentsAdmin: Found ${comments.length} comments`);

    res.status(200).json({
      success: true,
      count: comments.length,
      data: comments,
    });
  } catch (error) {
    console.error("Error in getAllCommentsAdmin:", error);
    next(error);
  }
};
// @desc    Update comment status
// @route   PUT /api/comments/:id/status
// @access  Admin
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
