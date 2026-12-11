import mongoose from 'mongoose';

// Sub-schema for collection items
const collectionItemSchema = new mongoose.Schema(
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
    order: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

// Sub-schema for background settings
const backgroundSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['image', 'color', 'gradient'],
      default: 'color',
    },
    value: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

// Sub-schema for filter settings
const filterSettingsSchema = new mongoose.Schema(
  {
    enableGenreFilter: { type: Boolean, default: true },
    enableYearFilter: { type: Boolean, default: true },
    enableRatingFilter: { type: Boolean, default: true },
    enableSortOptions: { type: Boolean, default: true },
  },
  { _id: false }
);

// Main Collection Schema
const collectionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    tmdb_id: {
      type: Number,
      unique: true,
      sparse: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
    },
    thumbnail: {
      type: String, // URL to image
    },
    type: {
      type: String,
      required: true,
      enum: ['movie', 'series'],
      index: true,
    },
    items: [collectionItemSchema],
    background: {
      type: backgroundSchema,
      default: {
        type: 'color',
        value: '#1a1a1a',
      },
    },
    filterSettings: {
      type: filterSettingsSchema,
      default: {},
    },
    is_active: {
      type: Boolean,
      default: false,
    },
    showRank: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: Number,
      default: 0,
    },
    publication_status: {
      type: String,
      enum: ['published', 'draft', 'archived'],
      default: 'draft',
      index: true,
    },
    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: item count
collectionSchema.virtual('itemCount').get(function () {
  return this.items.length;
});

// Index for better query performance
collectionSchema.index({ type: 1, publication_status: 1 });
collectionSchema.index({ slug: 1 });

const Collection = mongoose.model('Collection', collectionSchema);
export default Collection;
