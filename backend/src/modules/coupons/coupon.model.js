import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: String,
    discountType: {
      type: String,
      enum: ['percent', 'fixed'],
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: [0, 'مقدار تخفیف نمی‌تواند منفی باشد'],
      validate: {
        validator: function (v) {
          return this.discountType !== 'percent' || v <= 100;
        },
        message: 'تخفیف درصدی نمی‌تواند بیش از ۱۰۰ باشد',
      },
    }, // e.g., 20 (percent) or 50000 (fixed tomans)

    // Constraints
    maxUses: { type: Number, default: -1, min: -1 }, // -1 = Unlimited
    usedCount: { type: Number, default: 0, min: 0 },
    expiresAt: { type: Date },

    // Targeting
    targetPlans: [{ type: String, ref: 'Plan' }], // E.g., ['Gold', 'Diamond']
    targetDurations: [{ type: Number }], // E.g., [6, 12] (months)

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Coupon', couponSchema);
