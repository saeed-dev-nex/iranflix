import rateLimit from 'express-rate-limit';

// Rate limiting (audit H2). Login limiter counts only failed attempts
// (skipSuccessfulRequests), so legitimate users are not locked out while
// credential stuffing / OTP brute force is throttled hard.
const jsonHandler = (req, res) => {
  res.status(429).json({
    success: false,
    status: 'fail',
    message: 'تعداد درخواست‌ها بیش از حد مجاز است. لطفا کمی بعد دوباره تلاش کنید.',
  });
};

const base = {
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonHandler,
};

/** Broad API ceiling. */
export const globalLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 600,
});

/** Login: 10 failed attempts per 15 minutes per IP. */
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
});

/** Register / OTP / forgot / reset / google: 20 per 15 minutes per IP. */
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 20,
});

/** Payment request creation (gateway checkout starts). */
export const paymentLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 20,
});

/** Coupon validation probing. */
export const couponLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
});

/** Admin AI/TMDB lookups (person bio search): paid-quota protection. */
export const aiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 60,
});
