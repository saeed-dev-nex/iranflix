import mongoose from 'mongoose';

const DailyRecommendationCacheSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    contentType: {
      type: String,
      enum: ['movie', 'series'],
      required: true,
    },
    date: {
      type: String, // Format: 'YYYY-MM-DD'
      required: true,
    },
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'contentModel',
      required: true,
    },
    contentModel: {
      type: String,
      enum: ['Movie', 'TVSeries'],
      required: true,
    },
    // Store the full recommendation data for quick access
    recommendationData: {
      title: String,
      name: String,
      poster_path: String,
      backdrop_path: String,
      vote_average: Number,
      slug: String,
      overview: String,
      release_date: Date,
      first_air_date: Date,
      genres: [{ type: mongoose.Schema.Types.Mixed }],
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for efficient lookups
DailyRecommendationCacheSchema.index(
  { userId: 1, contentType: 1, date: 1 },
  { unique: true }
);

// TTL index to auto-delete old recommendations after 7 days
DailyRecommendationCacheSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 604800 }
);

export default mongoose.model(
  'DailyRecommendationCache',
  DailyRecommendationCacheSchema
);
