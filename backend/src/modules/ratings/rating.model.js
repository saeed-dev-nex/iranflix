import mongoose from 'mongoose';

const ratingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'contentType',
    },
    contentType: {
      type: String,
      required: true,
      enum: ['Movie', 'tvSeries'], // Matching model names usually used
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
  },
  { timestamps: true }
);

// Prevent duplicate ratings
ratingSchema.index({ user: 1, contentId: 1, contentType: 1 }, { unique: true });

const Rating = mongoose.model('Rating', ratingSchema);

export default Rating;
