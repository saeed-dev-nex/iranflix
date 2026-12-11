import User from '../auth/user.model.js';
import Transaction from '../transactions/transaction.model.js';
import { createTransactionRecord } from '../transactions/transaction.controller.js';
import Coupon from '../coupons/coupon.model.js';
import { catchAsync } from '../../common/utils/catchAsync.js';
import AppError from '../../common/utils/AppError.js';
import crypto from 'crypto';

import Plan from './plan.model.js';
import { calculateReferralReward } from '../users/user.service.js';

export const getPlans = catchAsync(async (req, res) => {
  const plans = await Plan.find({ isActive: true }).sort('price.monthly');

  // Transform to match frontend expectations or send raw if frontend will be updated
  // Sending raw + a formatted 'features' array for convenience
  const formattedPlans = plans.map((p) => {
    const features = [];
    if (p.constraints.quality)
      features.push(`Quality: ${p.constraints.quality}`);
    if (p.constraints.concurrentStreams)
      features.push(`${p.constraints.concurrentStreams} Concurrent Stream(s)`);
    if (p.constraints.maxPlaylists === -1) features.push('Unlimited Playlists');
    else features.push(`${p.constraints.maxPlaylists} Playlist(s)`);

    // Add other constraint text...
    return {
      ...p.toObject(),
      features, // Add generated display features
    };
  });

  res.status(200).json({
    success: true,
    data: formattedPlans,
  });
});

export const getMySubscription = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).select('subscription');

  res.status(200).json({
    success: true,
    data: {
      plan: user.subscription.plan,
      isActive: user.subscription.isActive,
      startDate: user.subscription.startDate,
      endDate: user.subscription.endDate,
      usage: {
        playlistCount: user.subscription.playlistCount,
      },
    },
  });
});

export const getTransactionHistory = catchAsync(async (req, res, next) => {
  const transactions = await Transaction.find({ user: req.user.id }).sort(
    '-createdAt'
  );

  res.status(200).json({
    success: true,
    data: transactions.map((t) => ({
      transactionId: t.transactionId,
      plan: t.plan,
      amount: t.amount,
      status: t.status,
      date: t.createdAt,
      refId: t.refId,
    })),
  });
});

export const validateCoupon = catchAsync(async (req, res, next) => {
  const { code, planId } = req.body;
  const duration = Number(req.body.duration);

  if (
    typeof code !== 'string' ||
    typeof planId !== 'string' ||
    ![1, 3, 6, 12].includes(duration)
  ) {
    return next(
      new AppError('لطفا کد تخفیف، پلن و مدت زمان را ارسال کنید', 400)
    );
  }

  const coupon = await Coupon.findOne({
    code: code.toUpperCase(),
    isActive: true,
  });

  if (!coupon) {
    return next(new AppError('کد تخفیف نامعتبر یا غیرفعال است', 404));
  }

  // Check Expiry
  if (coupon.expiresAt && new Date() > coupon.expiresAt) {
    return next(new AppError('کد تخفیف منقضی شده است', 400));
  }

  // Check Usage Limit
  if (coupon.maxUses !== -1 && coupon.usedCount >= coupon.maxUses) {
    return next(new AppError('سقف استفاده از کد تخفیف پر شده است', 400));
  }

  // Check Plan Targeting
  if (coupon.targetPlans && coupon.targetPlans.length > 0) {
    if (!coupon.targetPlans.includes(planId)) {
      return next(
        new AppError(
          `این کد تخفیف فقط برای پلن‌های ${coupon.targetPlans.join(
            ', '
          )} معتبر است`,
          400
        )
      );
    }
  }

  // Check Duration Targeting
  if (coupon.targetDurations && coupon.targetDurations.length > 0) {
    if (!coupon.targetDurations.includes(Number(duration))) {
      return next(
        new AppError(
          `این کد تخفیف فقط برای اشتراک‌های ${coupon.targetDurations.join(
            ', '
          )} ماهه معتبر است`,
          400
        )
      );
    }
  }

  // Calculate generic discount amount for preview (requires Plan to be precise)
  const plan = await Plan.findOne({ id: planId });
  if (!plan) return next(new AppError('پلن یافت نشد', 404));

  // Determine base price for duration
  let basePrice = 0;
  if (duration === 1) basePrice = plan.price.monthly;
  else if (duration === 3)
    basePrice = plan.price.quarterly || plan.price.monthly * 3;
  else if (duration === 6)
    basePrice = plan.price.semiannual || plan.price.monthly * 6;
  else if (duration === 12)
    basePrice = plan.price.annual || plan.price.monthly * 12;
  else basePrice = plan.price.monthly * duration;

  let discountAmount = 0;
  if (coupon.discountType === 'percent') {
    discountAmount = Math.floor((basePrice * coupon.discountValue) / 100);
  } else {
    discountAmount = coupon.discountValue;
  }

  // Cap discount at basePrice
  if (discountAmount > basePrice) discountAmount = basePrice;

  res.status(200).json({
    status: 'success',
    data: {
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      calculatedDiscount: discountAmount,
      finalPrice: basePrice - discountAmount,
      message: 'کد تخفیف با موفقیت اعمال شد',
    },
  });
});

export const mockPayment = catchAsync(async (req, res, next) => {
  // Mock checkout is a dev-only simulation (audit C1): hard-gated off in
  // production and unless explicitly enabled. Real payments must go
  // through a gateway integration, never this endpoint.
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.ALLOW_MOCK_PAYMENT !== 'true'
  ) {
    return next(new AppError('پرداخت آزمایشی غیرفعال است', 403));
  }

  const { planId, simulateFailure, couponCode } = req.body;
  const duration = Number(req.body.duration ?? 1);
  if (![1, 3, 6, 12].includes(duration)) {
    return next(new AppError('مدت اشتراک نامعتبر است', 400));
  }
  if (typeof planId !== 'string' || !planId) {
    return next(new AppError('شناسه پلن نامعتبر است', 400));
  }
  const user = await User.findById(req.user.id);

  // 1. Fetch Plan
  const plan = await Plan.findOne({ id: planId });
  if (!plan) return next(new AppError('شناسه پلن نامعتبر است', 400));

  // 2. Calculate Price (Dynamic)
  // We need the helper function 'calculateOrderPrice' or do it inline
  let monthlyPrice = plan.price.monthly;
  if (duration === 3 && plan.price.quarterly)
    monthlyPrice = plan.price.quarterly / 3;
  if (duration === 6 && plan.price.semiannual)
    monthlyPrice = plan.price.semiannual / 6;
  if (duration === 12 && plan.price.annual)
    monthlyPrice = plan.price.annual / 12;

  let finalAmount = monthlyPrice * duration;

  // Apply Coupon Logic
  let transactionNote = '';
  let appliedCoupon = null;
  if (typeof couponCode === 'string' && couponCode) {
    const coupon = await Coupon.findOne({
      code: couponCode.toUpperCase(),
      isActive: true,
    });
    if (coupon) {
      // Basic validation again to be safe
      const isValidPlan =
        !coupon.targetPlans?.length || coupon.targetPlans.includes(planId);
      const isValidDuration =
        !coupon.targetDurations?.length ||
        coupon.targetDurations.includes(Number(duration));
      const isExpired = coupon.expiresAt && new Date() > coupon.expiresAt;
      const isLimitReached =
        coupon.maxUses !== -1 && coupon.usedCount >= coupon.maxUses;

      if (isValidPlan && isValidDuration && !isExpired && !isLimitReached) {
        let discount = 0;
        if (coupon.discountType === 'percent') {
          discount = Math.floor((finalAmount * coupon.discountValue) / 100);
        } else {
          discount = coupon.discountValue;
        }
        if (discount > finalAmount) discount = finalAmount;

        finalAmount -= discount;
        transactionNote = `Coupon Applied: ${coupon.code}`;
        appliedCoupon = coupon;
      }
    }
  }

  const transactionId = crypto.randomUUID();
  const refId = `REF-${Date.now()}`;

  if (simulateFailure) {
    // Coupon usage is only consumed on success (below).
    await createTransactionRecord({
      user: user._id,
      plan: planId,
      amount: finalAmount,
      duration,
      status: 'failed',
      refId,
      transactionId,
    });
    return next(new AppError('شبیه‌سازی پرداخت شکست خورد', 400));
  }

  if (appliedCoupon) {
    // Atomic consumption with the maxUses guard in the filter, so
    // concurrent checkouts cannot race past the limit. If a later step
    // fails we decrement again (compensating write) — multi-document
    // transactions would need a replica set, which single-node Mongo
    // deployments don't have.
    const consumed = await Coupon.findOneAndUpdate(
      {
        _id: appliedCoupon._id,
        isActive: true,
        $or: [
          { maxUses: -1 },
          { $expr: { $lt: ['$usedCount', '$maxUses'] } },
        ],
      },
      { $inc: { usedCount: 1 } },
      { new: true }
    );
    if (!consumed) {
      return next(new AppError('ظرفیت استفاده از این کد تخفیف تکمیل شده است', 400));
    }
  }

  // 3. Subscription Dates (Handle Bonuses)
  const startDate = new Date();

  // Calculate Bonus Months
  let bonusMonths = 0;
  if (plan.bonuses) {
    const bonus = plan.bonuses.find((b) => b.purchaseDuration === duration);
    if (bonus) bonusMonths = bonus.rewardMonths;
  }

  const totalMonths = duration + bonusMonths;
  const additionalMilliseconds = totalMonths * 30 * 24 * 60 * 60 * 1000;

  let newEndDate = new Date(startDate.getTime() + additionalMilliseconds);

  // Extend if already active on same plan
  if (
    user.subscription.isActive &&
    user.subscription.plan === planId &&
    user.subscription.endDate > new Date()
  ) {
    newEndDate = new Date(
      user.subscription.endDate.getTime() + additionalMilliseconds
    );
  }

  user.subscription.plan = planId;
  user.subscription.startDate = startDate;
  user.subscription.endDate = newEndDate;
  user.subscription.isActive = true;

  try {
    await user.save({ validateBeforeSave: false });
  } catch (err) {
    if (appliedCoupon) {
      await Coupon.updateOne(
        { _id: appliedCoupon._id, usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } }
      ).catch(() => {});
    }
    throw err;
  }

  await createTransactionRecord({
    user: user._id,
    plan: planId,
    amount: finalAmount,
    duration,
    status: 'success',
    refId,
    transactionId,
    metaData: { bonusMonths },
  });

  // No referral reward for mock payments (audit H11): rewards are for
  // real, gateway-confirmed purchases only.

  res.status(200).json({
    success: true,
    message: `اشتراک شما با موفقیت به ${planId} ارتقا یافت`,
    data: user.subscription,
  });
});
