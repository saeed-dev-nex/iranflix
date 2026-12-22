import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Never serialize credential material, even if a query selected it (H9).
function stripSensitive(doc, ret) {
  delete ret.password;
  delete ret.passwordHistory;
  delete ret.otpCodes;
  delete ret.otp;
  delete ret.otpExpires;
  delete ret.verificationToken;
  delete ret.verificationTokenExpire;
  delete ret.resetPasswordToken;
  delete ret.resetPasswordExpire;
  delete ret.tokenVersion;
  // Bale: expose only the linked boolean, never the raw chat id or
  // link-token material.
  ret.baleLinked = Boolean(doc.baleChatId ?? ret.baleChatId);
  delete ret.baleChatId;
  delete ret.baleLinkTokenHash;
  delete ret.baleLinkTokenExpire;
  return ret;
}

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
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
    // Normalized +98... when set via profile/Bale (see utils/phone.js).
    phoneNumber: { type: String },
    // True only after the number was proven via Bale contact share.
    phoneVerified: { type: Boolean, default: false },

    // Bale (بله) bot link: chat id is unique per account and never
    // serialized (stripSensitive exposes baleLinked instead).
    baleChatId: { type: String, unique: true, sparse: true, select: false },
    baleLinkedAt: { type: Date },
    // Link-token HMAC hash + expiry (single-use, 15 min).
    baleLinkTokenHash: { type: String, select: false },
    baleLinkTokenExpire: { type: Date, select: false },

    passwordHistory: [{ type: String, select: false }],

    // Session revocation counter (audit H4): bumped on password
    // change/reset and ban; JWTs carry it as `tv` and are rejected
    // when it no longer matches.
    tokenVersion: { type: Number, default: 0, select: false },

    // Per-purpose OTP state (audit H1): HMAC hashes only, never plaintext.
    // verification / login / passwordChange are fully separated.
    otpCodes: {
      type: {
        verification: {
          hash: String,
          expiresAt: Date,
          attempts: { type: Number, default: 0 },
          lastSentAt: Date,
        },
        login: {
          hash: String,
          expiresAt: Date,
          attempts: { type: Number, default: 0 },
          lastSentAt: Date,
        },
        passwordChange: {
          hash: String,
          expiresAt: Date,
          attempts: { type: Number, default: 0 },
          lastSentAt: Date,
        },
      },
      select: false,
      default: undefined,
    },

    verificationToken: { type: String, select: false },
    verificationTokenExpire: { type: Date, select: false },

    resetPasswordToken: { type: String, select: false },
    resetPasswordExpire: { type: Date, select: false },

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
  {
    timestamps: true,
    toJSON: { transform: stripSensitive },
    toObject: { transform: stripSensitive },
  }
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
