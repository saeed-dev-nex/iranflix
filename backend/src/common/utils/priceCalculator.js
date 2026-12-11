/**
 * Calculates the final price for a subscription order.
 * @param {Object} plan - The Plan document
 * @param {Number} duration - Duration in months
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

  let finalAmount = grossTotal;
  let discountAmount = 0;

  // 4. Apply Referral Discount (Rule B)
  // Logic: User accumulates discount % in `referralStats.discountAvailable`
  if (user && user.referralStats && user.referralStats.discountAvailable > 0) {
    const referralDiscount =
      (finalAmount * user.referralStats.discountAvailable) / 100;
    discountAmount += referralDiscount;
    finalAmount -= referralDiscount;
  }

  // 5. Apply Coupon
  if (coupon) {
    let couponDiscount = 0;
    if (coupon.discountType === 'percent') {
      couponDiscount = (finalAmount * coupon.discountValue) / 100;
    } else if (coupon.discountType === 'fixed') {
      couponDiscount = coupon.discountValue;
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
    appliedReferralDiscount: user?.referralStats?.discountAvailable || 0,
  };
};
