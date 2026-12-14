import mongoose from 'mongoose';
import { round1 } from '../../../common/utils/roundRating.js';

// --- Sub-Schemas (Helper Structures) ---

const ProductionCountrySchema = new mongoose.Schema(
  {
    iso_3166_1: String,
    name: String,
  },
  { _id: false }
);

const SpokenLanguageSchema = new mongoose.Schema(
  {
    english_name: String,
    iso_639_1: String,
    name: String,
  },
  { _id: false }
);

const seasonSummarySchema = new mongoose.Schema(
  {
    season_number: Number,
    episode_count: Number,
    air_date: Date,
    name: String,
    overview: String,
    poster_path: String, // Cloudinary URL
    vote_average: { type: Number, set: round1 },
  },
  { _id: true }
); // فصل‌ها می‌توانند ID داشته باشند

const tvSeriesSchema = new mongoose.Schema(
  {
    // --- Identifiers ---
    tmdb_id: { type: Number, unique: true, sparse: true },
    slug: { type: String, unique: true },

    // --- Info (Hybrid Fa/En) ---
    name: { type: String, required: true, index: true }, // Title in Persian if avail
    original_name: String,
    overview: String,
    tagline: String,
    status: String, // Returning Series, Ended, etc.

    // --- Dates & Stats ---
    first_air_date: Date,
    last_air_date: Date,
    next_air_date: Date, // تاریخ پخش قسمت بعدی
    number_of_episodes: Number,
    number_of_seasons: Number,
    vote_average: { type: Number, set: round1 },
    vote_count: Number,

    // IRFLIX Internal Rating
    user_rating_average: { type: Number, default: 0 },
    user_rating_count: { type: Number, default: 0 },

    popularity: Number,

    // --- Media ---
    poster_path: String,
    backdrop_path: String,
    video_source: { type: String, select: false }, // Trailer URL; hidden from public payloads (C4)

    // --- Nested Info ---
    seasons: [seasonSummarySchema], // آرایه خلاصه فصل‌ها

    // --- Relationships ---
    genres: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Genre' }],
    production_companies: [
      { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    ],
    production_countries: [ProductionCountrySchema],
    spoken_languages: [SpokenLanguageSchema],

    // سازندگان سریال (Creators)
    created_by: [
      {
        person: { type: mongoose.Schema.Types.ObjectId, ref: 'Person' },
        credit_id: String,
      },
    ],

    // بازیگران اصلی (Series Regulars)
    cast: [
      {
        person: { type: mongoose.Schema.Types.ObjectId, ref: 'Person' },
        character: String,
        order: Number,
      },
    ],

    // --- System ---
    is_active: { type: Boolean, default: false },
    publication_status: {
      type: String,
      enum: ['published', 'draft', 'archived'],
      default: 'draft',
    },
    added_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // Granular Permissions
    assigned_admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    admin_access_level: {
      type: String,
      enum: ['edit-only', 'full-access'],
      default: 'full-access',
    },

    // Content Access (User Subscription Tier)
    access_level: {
      type: String,
      enum: ['Free', 'Silver', 'Special', 'Exclusive'],
      default: 'Free',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: Type
tvSeriesSchema.virtual('type').get(function () {
  return 'series';
});

const TVSeries = mongoose.model('TVSeries', tvSeriesSchema);
export default TVSeries;
