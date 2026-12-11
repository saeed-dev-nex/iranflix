import express from "express";
import * as pageLayoutController from "../controllers/pageLayoutController.js";
import {
  protect,
  restrictTo,
} from "../../../common/middlewares/authMiddleware.js";

const router = express.Router();

// Public route to get layout
router.get("/", pageLayoutController.getLayout);

// Protected route to save layout (Super Admin only - using admin middleware for now)
router.post(
  "/",
  protect,
  restrictTo("admin", "superadmin"),
  pageLayoutController.saveLayout
);

export default router;
