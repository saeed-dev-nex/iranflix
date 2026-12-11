import express from "express";
import * as settingsController from "./settings.controller.js";
import {
  protect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router();

// Public (or maybe protected? usually public for frontend to load)
router.get("/", settingsController.getSettings);

// Protected (Admin)
router.put(
  "/",
  protect,
  restrictTo("admin", "superadmin"),
  settingsController.updateSettings
);

export default router;
