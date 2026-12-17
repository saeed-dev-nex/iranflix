import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    transactionId: {
      type: String,
      unique: true,
      required: true,
    },
    plan: {
      type: String,
      required: true,
      enum: ['Free', 'Silver', 'Gold', 'Diamond'],
    },
    duration: {
      type: Number, // in months
      default: 1,
    },
    amount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['success', 'failed', 'pending'],
      default: 'pending',
    },
    refId: {
      type: String,
    },
    // Gateway payment token (Zarinpal authority). Sparse+unique: mock
    // transactions have none, gateway ones must never collide — the
    // callback locates the transaction by this value.
    authority: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    gateway: {
      type: String,
      default: 'Mock',
    },
    metaData: {
      type: Object, // For any extra data
    },
    discountApplied: { type: Number, default: 0 }, // Amount discounted
    couponCode: String,
    referralDiscountUsed: { type: Boolean, default: false },
    finalAmount: Number, // After all discounts
  },
  { timestamps: true }
);

const Transaction = mongoose.model('Transaction', transactionSchema);

transactionSchema.index({ user: 1, createdAt: -1 });

export default Transaction;
