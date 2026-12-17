import mongoose from 'mongoose';
import { round1 } from '../../../common/utils/roundRating.js';

const episodeSchema = new mongoose.Schema(
  {
    // --- Link to Parent ---
    series_ref: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TVSeries',
      required: true,
      index: true,
    },

    // --- Identifiers ---
    tmdb_id: { type: Number, unique: true, sparse: true },
    season_number: { type: Number, required: true },
    episode_number: { type: Number, required: true },

    // --- Info ---
    name: String,
    overview: String,
    air_date: Date,
    runtime: Number,
    vote_average: { type: Number, set: round1 },
    vote_count: Number,

    // --- Media ---
    still_path: String, // عکس صحنه (Thumbnail)
    video_source: { type: String, select: false }, // audit C4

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
        quality: {
          type: String,
          enum: ['480p', '720p', '1080p', '4k', 'Unknown'],
          default: 'Unknown',
        },
        is_default: { type: Boolean, default: false },
      },
    ],

    is_active: { type: Boolean, default: true }, // قابلیت فعال/غیرفعال کردن دستی

    // --- Episode Specific Relations ---
    guest_stars: [
      {
        person: { type: mongoose.Schema.Types.ObjectId, ref: 'Person' },
        character: String,
        order: Number,
      },
    ],

    crew: [
      {
        person: { type: mongoose.Schema.Types.ObjectId, ref: 'Person' },
        job: String,
        department: String,
      },
    ],
  },
  { timestamps: true }
);

// ایندکس ترکیبی برای سرعت بالا در پیدا کردن قسمت خاص
episodeSchema.index(
  { series_ref: 1, season_number: 1, episode_number: 1 },
  { unique: true }
);

const Episode = mongoose.model('Episode', episodeSchema);
export default Episode;
