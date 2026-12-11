import mongoose from 'mongoose';

const blockSchema = new mongoose.Schema({
  type: {
    type: String, // 'hero_slider', 'movie_row', 'smart_widget', 'banner'
    required: true,
  },
  title: { type: String },
  config: {
    // Flexible config based on type
    algorithm: {
      type: String,
      enum: [
        'ai_hybrid',
        'actor_based',
        'genre_based',
        'continue_watching',
        'trending',
        'new_releases',
      ],
    },
    genre: String,
    actorId: String,
    limit: { type: Number, default: 10 },
  },
  data: { type: mongoose.Schema.Types.Mixed }, // Static data if needed (e.g. specific banner image)
  displayOrder: { type: Number, default: 0 },
});

const homepageSchema = new mongoose.Schema(
  {
    layoutName: { type: String, default: 'default' },
    blocks: [blockSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Homepage = mongoose.model('Homepage', homepageSchema);

export default Homepage;
