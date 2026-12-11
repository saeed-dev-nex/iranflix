import mongoose from 'mongoose';

const referralLogSchema = new mongoose.Schema(
  {
    inviter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    invitee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['pending', 'registered', 'purchased'],
      default: 'pending',
    },
    rewards: {
      signup: { type: Boolean, default: false },
      purchase: { type: Boolean, default: false },
    },
    rewardType: { type: String, enum: ['free_days', 'discount', 'mixed'] },
    rewardValue: Number, // Total value accumulated or just metadata
  },
  { timestamps: true }
);

export default mongoose.model('ReferralLog', referralLogSchema);
