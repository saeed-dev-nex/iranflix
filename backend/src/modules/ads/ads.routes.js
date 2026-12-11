import express from "express";
import {
  getAllAds,
  createAd,
  updateAd,
  deleteAd,
} from "./ads.controller.js";
import {
  protect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router();

router
  .route("/")
  .get(getAllAds)
  .post(protect, restrictTo("admin", "superadmin"), createAd);

router
  .route("/:id")
  .put(protect, restrictTo("admin", "superadmin"), updateAd)
  .delete(protect, restrictTo("admin", "superadmin"), deleteAd);

export default router;
