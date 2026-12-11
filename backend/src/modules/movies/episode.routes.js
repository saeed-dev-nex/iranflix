import express from "express";
import * as episodeController from "./episode.controller.js";
import {
  protect,
  optionalProtect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router({ mergeParams: true }); // Merge params to access seriesId

router
  .route("/")
  .get(optionalProtect, episodeController.getSeriesEpisodes)
  .post(
    protect,
    restrictTo("admin", "superadmin"),
    episodeController.createEpisode
  );

router
  .route("/:id")
  .get(optionalProtect, episodeController.getEpisode)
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
