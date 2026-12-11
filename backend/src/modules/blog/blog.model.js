import mongoose from 'mongoose';

const blogSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide a title for the blog post'],
      trim: true,
      maxlength: [100, 'Title cannot be more than 100 characters'],
    },
    slug: {
      type: String,
      unique: true,
      index: true,
    },
    content: {
      type: String,
      required: [true, 'Please provide content for the blog post'],
    },
    image: {
      type: String,
      default: 'default-blog.jpg',
    },
    contentImages: [String],
    author: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Blog post must have an author'],
    },

    // Granular Permissions
    assigned_admin: { type: mongoose.Schema.ObjectId, ref: 'User' },
    admin_access_level: {
      type: String,
      enum: ['edit-only', 'full-access'],
      default: 'full-access',
    },
    tags: [String],
    excerpt: {
      type: String,
      trim: true,
      maxlength: [300, 'Excerpt cannot be more than 300 characters'],
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isBreaking: {
      type: Boolean,
      default: false,
    },
    isSpecial: {
      type: Boolean,
      default: false,
    },
    type: {
      type: String,
      enum: ['standard', 'video'],
      default: 'standard',
    },
    videoUrl: {
      type: String,
    },
    duration: {
      type: String,
    },
    category: {
      type: String,
      required: [true, 'Please specify a category'],
      trim: true,
    },
    views: {
      type: Number,
      default: 0,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    linkedContent: {
      kind: {
        type: String,
        enum: ['Movie', 'TVSeries'],
      },
      item: {
        type: mongoose.Schema.ObjectId,
        refPath: 'linkedContent.kind',
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Middleware to create slug from title before saving
blogSchema.pre('save', function (next) {
  if (!this.isModified('title')) return next();

  // Simple slugify for Persian/English support
  this.slug = this.title
    .toLowerCase()
    .replace(/\s+/g, '-') // Replace spaces with -
    .replace(/[^\w\u0600-\u06FF\-]+/g, '') // Remove all non-word chars (allowing Persian)
    .replace(/\-\-+/g, '-') // Replace multiple - with single -
    .replace(/^-+/, '') // Trim - from start of text
    .replace(/-+$/, ''); // Trim - from end of text

  next();
});

const Blog = mongoose.model('Blog', blogSchema);

export default Blog;
