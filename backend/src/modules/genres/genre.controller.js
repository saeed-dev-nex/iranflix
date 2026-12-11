import Genre from "./genre.model.js";
import AppError from "../../common/utils/AppError.js";
import { pickSchemaFields } from "../../common/utils/security.js";

// @desc    Get all genres
// @route   GET /api/genres
// @access  Public
export const getAllGenres = async (req, res, next) => {
  try {
    let genres = await Genre.find().sort("name");

    // Backfill slugs if missing (Self-healing)
    const updates = [];
    for (const genre of genres) {
      if (!genre.slug && genre.name) {
        genre.slug = genre.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)+/g, "");
        updates.push(genre.save());
      }
    }

    if (updates.length > 0) {
      await Promise.all(updates);
      // Re-fetch to be sure or just use the updated instances
      genres = await Genre.find().sort("name");
    }

    res.status(200).json({
      success: true,
      count: genres.length,
      data: genres,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get genre by slug
// @route   GET /api/genres/slug/:slug
// @access  Public
export const getGenreBySlug = async (req, res, next) => {
  try {
    const genre = await Genre.findOne({ slug: req.params.slug });

    if (!genre) {
      return next(new AppError("Genre not found", 404));
    }

    res.status(200).json({
      success: true,
      data: genre,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a genre
// @route   POST /api/genres
// @access  Admin
export const createGenre = async (req, res, next) => {
  try {
    if (req.body.name && !req.body.slug) {
      req.body.slug = req.body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
    }
    const genre = await Genre.create(pickSchemaFields(Genre, req.body));

    res.status(201).json({
      success: true,
      data: genre,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a genre
// @route   PUT /api/genres/:id
// @access  Admin
export const updateGenre = async (req, res, next) => {
  try {
    if (req.body.name && !req.body.slug) {
      req.body.slug = req.body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
    }

    const genre = await Genre.findByIdAndUpdate(req.params.id, pickSchemaFields(Genre, req.body), {
      new: true,
      runValidators: true,
    });

    if (!genre) {
      return next(new AppError("Genre not found", 404));
    }

    res.status(200).json({
      success: true,
      data: genre,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a genre
// @route   DELETE /api/genres/:id
// @access  Admin
export const deleteGenre = async (req, res, next) => {
  try {
    const genre = await Genre.findByIdAndDelete(req.params.id);

    if (!genre) {
      return next(new AppError("Genre not found", 404));
    }

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (error) {
    next(error);
  }
};
