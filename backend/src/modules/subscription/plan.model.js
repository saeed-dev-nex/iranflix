import mongoose from 'mongoose';

const planSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      enum: ['Free', 'Silver', 'Gold', 'Diamond'],
    }, // Stable ID for code references
    name: { type: String, required: true },
    description: String,
    price: {
      monthly: { type: Number, required: true }, // Base price for 1 month
      quarterly: { type: Number }, // Optional override
      semiannual: { type: Number },
      annual: { type: Number },
    },
    durationConfig: {
      // Available durations for purchase
      allowedMonths: [{ type: Number, enum: [1, 3, 6, 12] }],
    },
    constraints: {
      quality: {
        type: String,
        enum: ['480p', '720p', '1080p', '2k', '4k_hdr'],
        default: '480p',
      },
      concurrentStreams: { type: Number, min: 1, max: 4, default: 1 },
      maxPlaylists: { type: Number, default: 2 }, // -1 for unlimited,
      maxItems: { type: Number, default: -1 }, // -1 for unlimited
      contentAccess: [
        {
          value: { type: String, required: true }, // e.g., "early_access"
          label: { type: String, required: true }, // e.g., "دسترسی زودهنگام"
        },
      ],
      adsEnabled: { type: Boolean, default: true },
      downloadEnabled: { type: Boolean, default: false },
    },
    bonuses: [
      {
        purchaseDuration: Number, // e.g., 12 months
        rewardMonths: Number, // e.g., +3 months free
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Plan', planSchema);
