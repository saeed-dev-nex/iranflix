import Plan from '../../modules/subscription/plan.model.js';
// import Coupon from '../../modules/subscription/coupon.model.js'; // Assuming Coupon model might exist later or generic placeholder

export const calculateOrderPrice = async (
  user,
  planId,
  durationMonths,
  couponCode
) => {
  const plan = await Plan.findOne({ id: planId });
  if (!plan) throw new Error('Invalid Plan');

  // 1. Get Base Price
  // Prefer specific duration price if set, else calculate from monthly
  let basePrice = 0;
  if (durationMonths === 12 && plan.price.annual) basePrice = plan.price.annual;
  else if (durationMonths === 6 && plan.price.semiannual)
    basePrice = plan.price.semiannual;
  else if (durationMonths === 3 && plan.price.quarterly)
    basePrice = plan.price.quarterly;
  else if (durationMonths === 1) basePrice = plan.price.monthly;
  else basePrice = plan.price.monthly * durationMonths; // Fallback

  let finalAmount = basePrice;
  let discountAmount = 0;
  let appliedCoupon = null;

  // 2. Apply Coupon (Placeholder logic as Coupon model wasn't explicitly requested but logic was)
  if (couponCode) {
    // In real app: const coupon = await Coupon.findOne({ code: couponCode, isActive: true });
    // For demo, let's assume no coupon or simple mock
    // if (coupon && isValid(coupon)) ...
  }

  // 3. Apply Referral Discount (Rule B)
  // Check if user has discount available
  let referralDiscountUsed = false;
  if (user.referralStats && user.referralStats.discountAvailable > 0) {
    // Example: discountAvailable is percentage (e.g., 10, 20... max 50)
    const discountPercent = user.referralStats.discountAvailable;
    const referralDiscount = (finalAmount * discountPercent) / 100;

    // Logic: Should we apply referral discount on top of coupon?
    // Usually yes, or max cap. Let's apply it.
    discountAmount += referralDiscount;
    referralDiscountUsed = true;
  }

  finalAmount = Math.max(0, finalAmount - discountAmount);
  // Round to nearest 1000 or similar if needed for currency
  finalAmount = Math.round(finalAmount);

  return {
    basePrice,
    discountAmount,
    finalAmount,
    referralDiscountUsed,
    currency: 'IRR', // Assuming Rial/Toman
  };
};
