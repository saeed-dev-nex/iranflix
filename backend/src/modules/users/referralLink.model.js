import mongoose from 'mongoose';

const referralLinkSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    referrer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'used', 'expired'],
      default: 'active',
    },
    usedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    expiresAt: { type: Date }, // Optional: if links have time expiry
  },
  { timestamps: true }
);

const ReferralLink = mongoose.model('ReferralLink', referralLinkSchema);

export default ReferralLink;
