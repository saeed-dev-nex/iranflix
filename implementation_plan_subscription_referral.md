---
description: Comprehensive Implementation Plan for Subscription & Referral System
---

# Subscription & Referral System Implementation Plan

This document outlines the architecture, database schema, and core logic for the dynamic subscription and advanced referral system.

## Part 1: Mongoose Schemas (Backend)

### 1. Plan Schema (`Plan`)

Defines the dynamic configuration for subscription tiers.

```javascript
import mongoose from 'mongoose';

const planSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      enum: ['Free', 'Silver', 'Gold', 'Diamond'],
    },
    name: { type: String, required: true },
    description: String,
    price: {
      monthly: { type: Number, required: true },
      quarterly: { type: Number }, // Optional override
      semiannual: { type: Number },
      annual: { type: Number },
    },
    durationConfig: {
      allowedMonths: [{ type: Number, enum: [1, 3, 6, 12] }],
    },
    constraints: {
      quality: {
        type: String,
        enum: ['480p', '720p', '1080p', '4k_hdr'],
        default: '480p',
      },
      concurrentStreams: { type: Number, min: 1, max: 4, default: 1 },
      maxPlaylists: { type: Number, default: 2 }, // -1 for unlimited
      contentAccess: [{ type: String }],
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
```

### 2. User Schema (`User`)

Enhanced to track subscription overrides and referral stats.

```javascript
// ... existing user fields ...
subscription: {
  plan: { type: String, ref: 'Plan', default: 'Free' },
  startDate: { type: Date },
  endDate: { type: Date },
  isActive: { type: Boolean, default: true },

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
  referralCode: { type: String, unique: true, sparse: true },
  totalInvited: { type: Number, default: 0 },

  // Rolling Window Tracking
  windowStart: { type: Date, default: Date.now },
  windowInvites: { type: Number, default: 0 },
  earnedFreeDays: { type: Number, default: 0 }, // Capped at 30 days per window

  // Rule B: Discount Tracking
  discountAvailable: { type: Number, default: 0, max: 50 }, // % Discount
},
```

### 3. Referral Log Schema (`ReferralLog`)

Tracks individual invite status and rewards.

```javascript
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
      enum: ['pending', 'completed'],
      default: 'pending',
    },
    rewardType: { type: String, enum: ['free_days', 'discount', 'none'] },
    rewardValue: Number,
    expiresAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('ReferralLog', referralLogSchema);
```

### 4. Transaction Schema (`Transaction`)

Records financial data and applied discounts.

```javascript
const transactionSchema = new mongoose.Schema(
  {
    // ... basic fields ...
    items: [{ type: Object }], // For flexibility
    discountApplied: { type: Number, default: 0 },
    couponCode: String,
    referralDiscountUsed: { type: Boolean, default: false },
    finalAmount: Number,
    gateway: { type: String, default: 'Mock' },
  },
  { timestamps: true }
);
```

---

## Part 2: Backend Logic & Middleware

### 1. Middleware `checkAccess(feature)`

This middleware dynamically verifies permissions by checking Admin Overrides first, then falling back to the active Plan's constraints.

**Logic Flow:**

1.  Check `req.user.subscription.overrides`. If the feature key exists, validation is performed against the override.
2.  If no override, fetch the `Plan` document using `req.user.subscription.plan`.
3.  Validate against `plan.constraints`.
4.  Throw `403 Forbidden` if validation fails.

### 2. Service `calculateReferralReward(inviterId, inviteeId)`

Implements the complex rolling window logic.

**Logic Flow:**

1.  **Window Check:** Retrieve `inviter`. Check if `windowStart` is > 3 months ago. If yes, reset `windowInvites` and `earnedFreeDays` to 0, update `windowStart` to now.
2.  **Uniqueness:** Ensure `ReferralLog` doesn't already exist as 'completed'.
3.  **Rule A (<= 15 Invites):**
    - If `windowInvites <= 15`:
    - Reward = 1 day (signup) or 3 days (purchase).
    - Check Cap: `earnedFreeDays + Reward <= 30`.
    - Action: Extend `subscription.endDate`.
4.  **Rule B (> 15 Invites):**
    - If `windowInvites > 15` AND `(windowInvites - 15) % 5 === 0`:
    - Action: `referralStats.discountAvailable += 10` (Cap at 50%).

---

## Part 3: Frontend Implementation Strategy

### Next.js 16 (Client)

1.  **Fetching**: The Pricing Page (`/pricing`) must fetch plans from `GET /api/subscription/plans`.
2.  **Rendering**: Do not hardcode features. Map over the `features` array returned by the API.
3.  **Dynamic Pricing**: When a user changes the duration (e.g., to 12 months), the frontend calls a helper (or API) to calculate the price, showing the crossed-out original price if a discount applies.
4.  **Bonuses**: Use the `plan.durationConfig` and `bonuses` fields to display badges like "3 Months Free!" next to the 12-month option.

### React 19 (Admin)

1.  **Plan Builder**: Use a **Formik** or **React Hook Form** based form.
2.  **Dynamic Constraints**: Use a field array to allow the Super Admin to add new configuration keys (e.g., adding a key `offline_downloads` with type `boolean`).
3.  **UI Components**: Use MUI `TextField`, `Select`, and `Switch` for editing constraints.
4.  **Live Validations**: Ensure that `maxPlaylists` accepts `-1` for unlimited.

---

## Part 4: Code Examples

### `calculateOrderPrice` Function

This function manages the complex interaction between base price, duration multipliers, rolling discounts, and coupons.

```javascript
/**
 * Calculates the final price for a subscription order.
 * @param {Object} plan - The Plan document from DB
 * @param {Number} duration - Duration in months (1, 3, 6, 12)
 * @param {Object} user - The User document (for referral discounts)
 * @param {Object} coupon - (Optional) Coupon document
 */
export const calculateOrderPrice = (plan, duration, user, coupon = null) => {
  // 1. Determine Base Monthly Price (use overrides if defined in Plan)
  let monthlyPrice = plan.price.monthly;
  if (duration === 3 && plan.price.quarterly)
    monthlyPrice = plan.price.quarterly / 3;
  if (duration === 6 && plan.price.semiannual)
    monthlyPrice = plan.price.semiannual / 6;
  if (duration === 12 && plan.price.annual)
    monthlyPrice = plan.price.annual / 12;

  // 2. Calculate Gross Total
  let grossTotal = monthlyPrice * duration;

  // 3. Apply Duration Multiplier?
  // Note: If explicit quarterly/annual prices were used above,
  // we don't apply an arbitrary percentage unless specified differently.
  // Assuming the 'price' object in Plan handles the bulk discount logic implicitly
  // by having lower effective monthly rates.

  let finalAmount = grossTotal;
  let discountAmount = 0;

  // 4. Apply Referral Discount (Rule B)
  // Logic: User accumulates discount % in `referralStats.discountAvailable`
  // This is a one-time use per purchase usually, or persistent?
  // Requirement says "10% discount on their *next purchase*". Implies one-time consumption.
  if (user.referralStats.discountAvailable > 0) {
    const referralDiscount =
      (finalAmount * user.referralStats.discountAvailable) / 100;
    discountAmount += referralDiscount;
    finalAmount -= referralDiscount;
  }

  // 5. Apply Coupon
  if (coupon) {
    let couponDiscount = 0;
    if (coupon.type === 'percent') {
      couponDiscount = (finalAmount * coupon.value) / 100;
    } else if (coupon.type === 'fixed') {
      couponDiscount = coupon.value;
    }
    discountAmount += couponDiscount;
    finalAmount -= couponDiscount;
  }

  // Ensure no negative value
  finalAmount = Math.max(0, Math.floor(finalAmount));
  discountAmount = grossTotal - finalAmount;

  return {
    finalAmount,
    discountAmount,
    originalPrice: grossTotal,
    appliedReferralDiscount: user.referralStats.discountAvailable, // To be reset after successful payment
  };
};
```
