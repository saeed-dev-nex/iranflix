import User from '../auth/user.model.js';
import Transaction from '../transactions/transaction.model.js';
import { createTransactionRecord } from '../transactions/transaction.controller.js';
import Coupon from '../coupons/coupon.model.js';
import { catchAsync } from '../../common/utils/catchAsync.js';
import AppError from '../../common/utils/AppError.js';
import crypto from 'crypto';

import Plan from './plan.model.js';
import { calculateReferralReward } from '../users/user.service.js';
import {
  isZarinpalConfigured,
  requestZarinpalPayment,
  verifyZarinpalPayment,
} from './zarinpal.service.js';
import logger from '../../common/utils/logger.js';

export const ALLOWED_DURATIONS = [1, 3, 6, 12];

/** Server-side base price (Toman) for a plan + duration. */
export function priceForDuration(plan, duration) {
  let monthlyPrice = plan.price.monthly;
  if (duration === 3 && plan.price.quarterly)
    monthlyPrice = plan.price.quarterly / 3;
  if (duration === 6 && plan.price.semiannual)
    monthlyPrice = plan.price.semiannual / 6;
  if (duration === 12 && plan.price.annual)
    monthlyPrice = plan.price.annual / 12;
  return Math.round(monthlyPrice * duration);
}

/**
 * Resolve a coupon against plan/duration/base amount.
 * Returns { coupon, discount } or null when no code was given.
 * With `strict` an explicitly supplied but invalid code throws
 * (real gateway checkout); without it invalid codes are ignored,
 * preserving the historical mock-payment behaviour.
 */
export async function resolveCoupon(couponCode, planId, duration, baseAmount, { strict = false } = {}) {
  if (typeof couponCode !== 'string' || !couponCode.trim()) return null;
  const invalid = (message) => {
    if (strict) throw new AppError(message, 400);
    return null;
  };

  const coupon = await Coupon.findOne({
    code: couponCode.trim().toUpperCase(),
    isActive: true,
  });
  if (!coupon) return invalid('کد تخفیف نامعتبر یا غیرفعال است');
  if (coupon.targetPlans?.length && !coupon.targetPlans.includes(planId)) {
    return invalid('این کد تخفیف برای این پلن معتبر نیست');
  }
  if (
    coupon.targetDurations?.length &&
    !coupon.targetDurations.includes(Number(duration))
  ) {
    return invalid('این کد تخفیف برای این مدت اشتراک معتبر نیست');
  }
  if (coupon.expiresAt && new Date() > coupon.expiresAt) {
    return invalid('کد تخفیف منقضی شده است');
  }
  if (coupon.maxUses !== -1 && coupon.usedCount >= coupon.maxUses) {
    return invalid('ظرفیت استفاده از این کد تخفیف تکمیل شده است');
  }

  let discount =
    coupon.discountType === 'percent'
      ? Math.floor((baseAmount * coupon.discountValue) / 100)
      : coupon.discountValue;
  if (discount > baseAmount) discount = baseAmount;
  return { coupon, discount };
}

/**
 * Atomically consume one coupon use (maxUses guard in the filter, so
 * concurrent checkouts cannot race past the limit). Returns the
 * updated coupon, or null when the limit was already reached.
 */
export async function consumeCoupon(coupon) {
  return Coupon.findOneAndUpdate(
    {
      _id: coupon._id,
      isActive: true,
      $or: [{ maxUses: -1 }, { $expr: { $lt: ['$usedCount', '$maxUses'] } }],
    },
    { $inc: { usedCount: 1 } },
    { new: true }
  );
}

export async function releaseCoupon(coupon) {
  await Coupon.updateOne(
    { _id: coupon._id, usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } }
  ).catch(() => {});
}

/**
 * Activate/extend the user's subscription for a paid plan, honouring
 * bonus months and same-plan renewal extension. Saves the user.
 * @returns {{bonusMonths: number, endDate: Date}}
 */
export async function activateSubscription(user, plan, planId, duration) {
  const startDate = new Date();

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
  await user.save({ validateBeforeSave: false });

  return { bonusMonths, endDate: newEndDate };
}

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
  if (!ALLOWED_DURATIONS.includes(duration)) {
    return next(new AppError('مدت اشتراک نامعتبر است', 400));
  }
  if (typeof planId !== 'string' || !planId) {
    return next(new AppError('شناسه پلن نامعتبر است', 400));
  }
  const user = await User.findById(req.user.id);

  // Deactivated plans are not purchasable, same as the real gateway.
  const plan = await Plan.findOne({ id: planId, isActive: true });
  if (!plan) return next(new AppError('شناسه پلن نامعتبر است', 400));

  // Shared server-side pricing; invalid coupons are ignored here,
  // exactly as before the gateway refactor.
  const baseAmount = priceForDuration(plan, duration);
  const resolved = await resolveCoupon(couponCode, planId, duration, baseAmount);
  const appliedCoupon = resolved?.coupon ?? null;
  const finalAmount = baseAmount - (resolved?.discount ?? 0);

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
    const consumed = await consumeCoupon(appliedCoupon);
    if (!consumed) {
      return next(new AppError('ظرفیت استفاده از این کد تخفیف تکمیل شده است', 400));
    }
  }

  let bonusMonths;
  try {
    ({ bonusMonths } = await activateSubscription(user, plan, planId, duration));
  } catch (err) {
    if (appliedCoupon) await releaseCoupon(appliedCoupon);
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

// ---------------------------------------------------------------------
// Zarinpal gateway checkout (sandbox by default; see docs/PAYMENT_FA.md)
// ---------------------------------------------------------------------

function clientResultUrl(status) {
  const client = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
  // Same landing the mock flow uses; status is informational only —
  // the subscription itself was already settled server-side.
  return `${client}/profile?payment=${status}`;
}

function zarinpalCallbackUrl() {
  const base = (process.env.PAYMENT_CALLBACK_BASE_URL || '').replace(/\/+$/, '');
  if (!base) {
    throw new AppError(
      'درگاه پرداخت پیکربندی نشده است (PAYMENT_CALLBACK_BASE_URL تنظیم نشده).',
      503
    );
  }
  return `${base}/api/subscription/payment/zarinpal/callback`;
}

/**
 * POST /api/subscription/payment/zarinpal/request (auth)
 * Body: { planId, duration, couponCode? } — amount is computed
 * server-side only; any client-sent amount is ignored.
 */
export const zarinpalRequest = catchAsync(async (req, res, next) => {
  if (!isZarinpalConfigured()) {
    return next(
      new AppError(
        'درگاه پرداخت فعال نیست (PAYMENT_GATEWAY=zarinpal و ZARINPAL_MERCHANT_ID را تنظیم کنید).',
        503
      )
    );
  }

  const { planId, couponCode } = req.body || {};
  const duration = Number(req.body?.duration ?? 1);
  if (!ALLOWED_DURATIONS.includes(duration)) {
    return next(new AppError('مدت اشتراک نامعتبر است', 400));
  }
  if (typeof planId !== 'string' || !planId) {
    return next(new AppError('شناسه پلن نامعتبر است', 400));
  }

  const plan = await Plan.findOne({ id: planId, isActive: true });
  if (!plan) return next(new AppError('شناسه پلن نامعتبر است', 400));

  const baseAmount = priceForDuration(plan, duration);
  // Strict: an explicitly entered coupon must be valid, otherwise the
  // user would pay full price without noticing.
  const resolved = await resolveCoupon(couponCode, planId, duration, baseAmount, {
    strict: true,
  });
  const discount = resolved?.discount ?? 0;
  const finalAmount = baseAmount - discount;
  if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
    return next(new AppError('مبلغ قابل پرداخت نامعتبر است', 400));
  }

  const callbackUrl = zarinpalCallbackUrl();

  // Pending transaction first: the callback settles exactly this
  // record, with this stored amount — never a URL-supplied one.
  const transaction = await Transaction.create({
    user: req.user.id,
    transactionId: crypto.randomUUID(),
    plan: planId,
    duration,
    amount: finalAmount,
    finalAmount,
    discountApplied: discount,
    couponCode: resolved?.coupon.code,
    status: 'pending',
    gateway: 'Zarinpal',
    metaData: { sandbox: process.env.ZARINPAL_SANDBOX !== 'false' },
  });

  let authority;
  let paymentUrl;
  try {
    ({ authority, paymentUrl } = await requestZarinpalPayment({
      amountToman: finalAmount,
      callbackUrl,
      description: `اشتراک ${plan.name || planId} — ${duration} ماهه`,
      metadata: { order_id: transaction.transactionId },
    }));
  } catch (err) {
    await Transaction.updateOne(
      { _id: transaction._id, status: 'pending' },
      { status: 'failed' }
    ).catch(() => {});
    throw err;
  }

  await Transaction.updateOne(
    { _id: transaction._id },
    { authority }
  );

  res.status(200).json({
    success: true,
    data: {
      paymentUrl,
      transactionId: transaction.transactionId,
      amount: finalAmount,
    },
  });
});

/**
 * GET /api/subscription/payment/zarinpal/callback?Authority=..&Status=OK|NOK
 * Public (the gateway redirects the browser here without our JWT).
 * Query params only locate the transaction; payment proof is the
 * server-side verify call with the stored amount. Activation is
 * idempotent: only the caller that wins the atomic
 * pending -> success transition extends the subscription, so refresh /
 * duplicate callbacks can never double-extend.
 */
export const zarinpalCallback = catchAsync(async (req, res) => {
  const authority = typeof req.query.Authority === 'string' ? req.query.Authority : '';
  const status = typeof req.query.Status === 'string' ? req.query.Status : '';

  if (!authority || authority.length > 100) {
    return res.redirect(clientResultUrl('failed'));
  }

  const transaction = await Transaction.findOne({
    authority,
    gateway: 'Zarinpal',
  });
  if (!transaction) {
    logger.warn('Zarinpal callback for unknown authority');
    return res.redirect(clientResultUrl('failed'));
  }

  // Already settled (refresh / duplicate callback): report the stored
  // outcome without touching the subscription again.
  if (transaction.status === 'success') {
    return res.redirect(clientResultUrl('success'));
  }
  if (transaction.status === 'failed') {
    return res.redirect(clientResultUrl('failed'));
  }

  if (status !== 'OK') {
    // User cancelled at the gateway: fail the transaction, change
    // nothing else (no subscription, no coupon consumption).
    await Transaction.updateOne(
      { _id: transaction._id, status: 'pending' },
      { status: 'failed' }
    );
    return res.redirect(clientResultUrl('cancelled'));
  }

  let verification;
  try {
    verification = await verifyZarinpalPayment({
      amountToman: transaction.amount,
      authority,
    });
  } catch (err) {
    // Transport failure: leave pending so the callback can be retried;
    // the money state at the gateway is unknown, not failed.
    logger.error('Zarinpal verify transport failure', {
      transactionId: transaction.transactionId,
      error: err.message,
    });
    return res.redirect(clientResultUrl('pending'));
  }

  if (verification.code !== 100 && verification.code !== 101) {
    await Transaction.updateOne(
      { _id: transaction._id, status: 'pending' },
      { status: 'failed' }
    );
    logger.warn('Zarinpal verify rejected', {
      transactionId: transaction.transactionId,
      code: verification.code,
    });
    return res.redirect(clientResultUrl('failed'));
  }

  // Claim the settlement atomically. Only the winner activates.
  const claimed = await Transaction.findOneAndUpdate(
    { _id: transaction._id, status: 'pending' },
    { status: 'success', refId: verification.refId || undefined },
    { new: true }
  );
  if (!claimed) {
    // A concurrent callback already settled it.
    return res.redirect(clientResultUrl('success'));
  }

  try {
    const [user, plan] = await Promise.all([
      User.findById(transaction.user),
      Plan.findOne({ id: transaction.plan }),
    ]);
    if (!user || !plan) {
      throw new Error('user or plan missing at settlement');
    }

    // Coupon is consumed only now, after successful verify. If its
    // limit was exhausted meanwhile the user still paid the agreed
    // discounted amount, so activation proceeds and we just log it.
    if (transaction.couponCode) {
      const coupon = await Coupon.findOne({ code: transaction.couponCode });
      if (coupon) {
        const consumed = await consumeCoupon(coupon);
        if (!consumed) {
          logger.warn('Coupon limit reached before settlement; activating anyway', {
            transactionId: transaction.transactionId,
            couponCode: transaction.couponCode,
          });
        }
      }
    }

    const { bonusMonths } = await activateSubscription(
      user,
      plan,
      transaction.plan,
      transaction.duration
    );
    await Transaction.updateOne(
      { _id: transaction._id },
      { metaData: { ...(transaction.metaData || {}), bonusMonths } }
    ).catch(() => {});

    // Real, gateway-confirmed purchase: referral reward applies
    // (audit H11). Best-effort — never fail a settled payment for it.
    if (user.invitedBy) {
      await calculateReferralReward(user.invitedBy, user._id, 'purchase').catch(
        (err) =>
          logger.warn('Referral purchase reward failed', { error: err.message })
      );
    }
  } catch (err) {
    // Paid and verified but activation failed: revert to pending so a
    // callback retry (verify then returns 101) can settle it, and log
    // loudly for manual follow-up.
    logger.error('Zarinpal settlement activation failed; reverted to pending', {
      transactionId: transaction.transactionId,
      error: err.message,
    });
    await Transaction.updateOne(
      { _id: transaction._id, status: 'success' },
      { status: 'pending' }
    ).catch(() => {});
    return res.redirect(clientResultUrl('pending'));
  }

  logger.info('Zarinpal payment settled', {
    transactionId: transaction.transactionId,
    plan: transaction.plan,
    duration: transaction.duration,
  });
  return res.redirect(clientResultUrl('success'));
});
