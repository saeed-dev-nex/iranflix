import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, select: false }, // Password is optional for Google/OTP users

    googleId: { type: String, unique: true, sparse: true },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },

    // RBAC
    role: {
      type: String,
      enum: [
        'user',
        'admin',
        'superadmin',
        'movie_admin',
        'series_admin',
        'blog_admin',
        'comment_admin',
      ],
      default: 'user',
    },

    // Granular Permissions
    permissions: [{ type: String }],

    // Invitation & Status
    status: {
      type: String,
      enum: ['active', 'pending', 'banned'],
      default: 'active',
    },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    avatar: { type: String },
    firstName: { type: String },
    lastName: { type: String },
    phoneNumber: { type: String },

    passwordHistory: [{ type: String, select: false }],
    otp: { type: String, select: false },
    otpExpires: { type: Date, select: false },

    verificationToken: String,
    verificationTokenExpire: Date,

    resetPasswordToken: String,
    resetPasswordExpire: Date,

    subscription: {
      plan: { type: String, ref: 'Plan', default: 'Free' }, // Reference Plan ID by string ID
      startDate: { type: Date },
      endDate: { type: Date },
      isActive: { type: Boolean, default: true }, // Free is always active
      playlistCount: { type: Number, default: 0 },
      playlistItemCount: { type: Number, default: 0 }, // Total items across all playlists

      // Custom Overrides (Super Admin can bypass Plan limits)
      overrides: {
        maxPlaylists: Number,
        quality: String,
        concurrentStreams: Number,
        contentAccess: [{ type: String }],
        adsEnabled: Boolean,
      },
    },

    referralStats: {
      referralCode: { type: String, unique: true, sparse: true }, // Generated on demand
      totalInvited: { type: Number, default: 0 },

      // Rolling Window Tracking
      windowStart: { type: Date, default: Date.now }, // Start of the current 3-month window
      windowInvites: { type: Number, default: 0 }, // Invites in current window
      earnedFreeDays: { type: Number, default: 0 }, // Capped at 30 days per window

      // Rule B: Discount Tracking
      discountAvailable: { type: Number, default: 0, max: 50 }, // Accumulated discount %

      // List of invited users (Bi-directional linking)
      invitedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    },

    favorites: [
      {
        contentId: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
          refPath: 'favorites.contentType',
        },
        contentType: {
          type: String,
          enum: ['Movie', 'TVSeries'],
          required: true,
        },
        addedAt: { type: Date, default: Date.now },
      },
    ],

    // --- Onboarding & Preferences ---
    isOnboarded: { type: Boolean, default: false },
    preferences: {
      genres: [{ type: String }], // Legacy: combined genres (for backward compatibility)
      filmGenres: [{ type: String }], // e.g., ["Action", "Thriller"] - for movies
      seriesGenres: [{ type: String }], // e.g., ["Drama", "Crime"] - for series
      likedActors: [{ type: String }], // Names or IDs
      likedContent: [
        {
          type: mongoose.Schema.Types.ObjectId,
          refPath: 'favorites.contentType',
        },
      ], // Initial selection
    },

    transactionHistory: [
      {
        transactionId: { type: String },
        plan: { type: String },
        amount: { type: Number },
        status: { type: String, enum: ['success', 'failed'] },
        date: { type: Date, default: Date.now },
        refId: { type: String },
      },
    ],

    watchHistory: [
      {
        contentId: {
          type: mongoose.Schema.Types.ObjectId,
          required: true,
          refPath: 'watchHistory.contentType',
        },
        contentType: {
          type: String,
          enum: ['Movie', 'TVSeries', 'Episode'],
          required: true,
        },
        lastWatchedAt: { type: Date, default: Date.now },
        progress: { type: Number, default: 0 }, // in seconds
        duration: { type: Number, default: 0 }, // in seconds
      },
    ],
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;
