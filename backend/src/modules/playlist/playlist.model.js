import mongoose from 'mongoose';

const playlistItemSchema = new mongoose.Schema(
  {
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      refPath: 'items.contentType',
    },
    contentType: {
      type: String,
      required: true,
      enum: ['Movie', 'TVSeries'],
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const playlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    items: [playlistItemSchema],
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Optimize query for counting
playlistSchema.index({ user: 1 });

const Playlist = mongoose.model('Playlist', playlistSchema);

export default Playlist;
