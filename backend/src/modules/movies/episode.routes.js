import express from "express";
import * as episodeController from "./episode.controller.js";
import {
  protect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router({ mergeParams: true }); // Merge params to access seriesId

router
  .route("/")
  .get(episodeController.getSeriesEpisodes)
  .post(
    protect,
    restrictTo("admin", "superadmin"),
    episodeController.createEpisode
  );

router
  .route("/:id")
  .get(episodeController.getEpisode)
  .put(
    protect,
    restrictTo("admin", "superadmin"),
    episodeController.updateEpisode
  )
  .delete(
    protect,
    restrictTo("admin", "superadmin"),
    episodeController.deleteEpisode
  );

export default router;
