import express from "express";
import {
  getAllGenres,
  getGenreBySlug,
  createGenre,
  updateGenre,
  deleteGenre,
} from "./genre.controller.js";
import {
  protect,
  restrictTo,
} from "../../common/middlewares/authMiddleware.js";

const router = express.Router();

router
  .route("/")
  .get(getAllGenres)
  .post(protect, restrictTo("admin", "superadmin"), createGenre);

router.get("/slug/:slug", getGenreBySlug);

router
  .route("/:id")
  .put(protect, restrictTo("admin", "superadmin"), updateGenre)
  .delete(protect, restrictTo("admin", "superadmin"), deleteGenre);

export default router;
