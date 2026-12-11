import Rating from './rating.model.js';
import Movie from '../movies/models/movie.model.js';
// We need to import Series model dynamically or standardly if path is known
// import Series from '../movies/models/tvSeries.model.js';

const getModel = async (type) => {
  if (type === 'Movie') return Movie;
  if (type === 'tvSeries') {
    const m = await import('../movies/models/tvSeries.model.js');
    return m.default;
  }
  return null;
};

export const submitRating = async (req, res) => {
  try {
    const userId = req.user._id;
    const { contentId, contentType, rating } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res
        .status(400)
        .json({ message: 'Rating must be between 1 and 5' });
    }

    // Upsert rating
    const existing = await Rating.findOne({
      user: userId,
      contentId,
      contentType,
    });

    if (existing) {
      existing.rating = rating;
      await existing.save();
    } else {
      await Rating.create({ user: userId, contentId, contentType, rating });
    }

    // Recalculate Average
    const stats = await Rating.aggregate([
      {
        $match: {
          contentId: new mongoose.Types.ObjectId(contentId),
          contentType,
        },
      },
      {
        $group: {
          _id: '$contentId',
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    const newAvg = stats.length > 0 ? stats[0].avgRating : rating; // Should be 1-5 scale
    // Note: TMDB uses 1-10. Our rating is 1-5.
    // If we want consistency with TMDB (which is often 1-10), we might want to multiply by 2?
    // User request: "score ranges from 1 to 5".
    // If `vote_average` in Movie model is used for sorting which currently mixes TMDB (1-10) and user,
    // we might have a scale issue.
    // However, usually local rating overrides or contributes.
    // Let's stick to 1-5 as requested, but if existing movies have eg 8.5,
    // a 5 star rating (5.0) will drag it down if we just average them blindly if we were mixing.
    // But here we are recalculating based on OUR local ratings table.
    // If we want to keep TMDB score as base, we might need complex logic.
    // For now, let's assume we update the `vote_average` field with this new 1-5 value
    // OR we map 1-5 to 2-10 for storage if we want compatibility with TMDB 10-scale sort.
    // Given user explicitly asked for 1 to 5, let's store 1-5.

    // WAIT: If we update `vote_average` to e.g. 4.5, and previous was 8.2 (from TMDB),
    // it will look like the quality dropped significantly if the UI expects 1-10.
    // The prompt says "score should range from 1 to 5".
    // I will write 1-5 to DB.
    // *Self-correction*: If the frontend displays stars (5), it expects 0-5 or 0-10/2.
    // I will store as is.

    const count = stats.length > 0 ? stats[0].count : 1;

    const Model = await getModel(contentType);
    if (Model) {
      await Model.findByIdAndUpdate(contentId, {
        user_rating_average: newAvg, // Storing 1-5
        user_rating_count: count,
      });
    }

    res.json({ success: true, rating, avg: newAvg, count });
  } catch (error) {
    logger.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

export const getUserRating = async (req, res) => {
  try {
    const userId = req.user._id;
    const { contentId, contentType } = req.query;

    const ratingDoc = await Rating.findOne({
      user: userId,
      contentId,
      contentType,
    });

    res.json({ success: true, rating: ratingDoc ? ratingDoc.rating : 0 });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

import mongoose from 'mongoose';
import logger from '../../common/utils/logger.js';
