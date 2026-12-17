import mongoose from 'mongoose';
import { round1 } from '../../../common/utils/roundRating.js';

// --- 1. Sub-Schemas (Helper Structures) ---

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

// --- 2. Main Movie Schema ---

const movieSchema = new mongoose.Schema(
  {
    // --- TMDB Core Fields ---
    tmdb_id: { type: Number, unique: true, sparse: true },
    imdb_id: { type: String },

    title: { type: String, required: true, index: true },
    original_title: { type: String },
    original_language: { type: String },

    overview: { type: String },
    tagline: { type: String },
    status: { type: String }, // Released, Rumored...

    // Media
    poster_path: { type: String }, // Cloudinary URL
    backdrop_path: { type: String }, // Cloudinary URL
    homepage: { type: String },

    // Numbers & Dates
    budget: { type: Number },
    revenue: { type: Number },
    runtime: { type: Number }, // Minutes
    release_date: { type: Date },
    vote_average: { type: Number, default: 0, set: round1 },
    vote_count: { type: Number, default: 0 },

    // IRFLIX Internal Rating
    user_rating_average: { type: Number, default: 0 },
    user_rating_count: { type: Number, default: 0 },

    popularity: { type: Number },
    adult: { type: Boolean, default: false },
    video: { type: Boolean, default: false },

    // Nested Objects
    genres: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Genre' }],
    production_companies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
      },
    ],
    production_countries: [ProductionCountrySchema],
    spoken_languages: [SpokenLanguageSchema],

    cast: [
      {
        person: { type: mongoose.Schema.Types.ObjectId, ref: 'Person' },
        character: String,
        order: Number,
      },
    ],

    // ارتباط با عوامل (Crew)
    crew: [
      {
        person: { type: mongoose.Schema.Types.ObjectId, ref: 'Person' },
        job: String,
        department: String,
      },
    ],

    // --- IRFLIX System Fields ---
    slug: { type: String, unique: true }, // seo-friendly-url
    // select:false (audit C4): stream URLs never ship in public payloads;
    // entitled detail endpoints opt in with .select('+stream_links ...')
    // and filter by plan quality.
    video_source: { type: String, select: false },

    // Multi-quality Stream Links
    stream_links: {
      type: [
        {
        quality: {
          type: String,
          enum: ['480p', '720p', '1080p', '2k', '4k'],
          required: true,
        },
        url: { type: String, required: true },
        is_dubbed: { type: Boolean, default: false },
          is_default: { type: Boolean, default: false },
        },
      ],
      select: false,
    },

    subtitles: [
      {
        lang: String,
        url: String,
        label: String,
        is_default: { type: Boolean, default: false },
      },
    ],

    is_active: { type: Boolean, default: false }, // Soft delete / Hide
    publication_status: {
      type: String,
      enum: ['published', 'draft', 'archived'],
      default: 'draft',
    },

    // Audit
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

// Virtual: Full URL for stream (if needed later)
movieSchema.virtual('streamUrl').get(function () {
  return `/api/stream/${this.id}`;
});

// Virtual: Type
movieSchema.virtual('type').get(function () {
  return 'movie';
});

const Movie = mongoose.model('Movie', movieSchema);
export default Movie;
