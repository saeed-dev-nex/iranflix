import express from "express";
import {
  addComment,
  getComments,
  getAllCommentsAdmin,
  updateStatus,
  replyComment,
  likeComment,
  dislikeComment,
  deleteComment,
} from "./comment.controller.js";
import {
  protect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router();

// Admin routes - Specific routes first to avoid conflict with generic params
router
  .route("/admin/all")
  .get(protect, restrictTo("admin", "superadmin"), getAllCommentsAdmin);

// Public/User routes
router.route("/").post(protect, addComment);
router.route("/:targetModel/:targetId").get(getComments);
router.route("/:id/like").put(protect, likeComment);
router.route("/:id/dislike").put(protect, dislikeComment);

// Admin routes - General
router.use(protect, restrictTo("admin", "superadmin"));

router.route("/:id/status").put(updateStatus);
router.route("/:id/reply").put(replyComment);
router.route("/:id").delete(deleteComment);

export default router;
