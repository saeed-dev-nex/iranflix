import crypto from 'crypto';
import AppError from './AppError.js';

// OTP handling (audit H1): crypto-random codes, HMAC-SHA256 at rest,
// per-purpose storage, attempt cap, resend cooldown.
// Purposes are fully separated: a login code can never be used for
// email verification or password change, and vice versa.
export const OTP_PURPOSES = ['verification', 'login', 'passwordChange'];

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

const hmacKey = () => process.env.OTP_SECRET || process.env.JWT_SECRET;

export const hashOtp = (code, purpose) =>
  crypto
    .createHmac('sha256', hmacKey())
    .update(`${purpose}:${code}`)
    .digest('hex');

export const generateOtpCode = () =>
  crypto.randomInt(100000, 1000000).toString();

/**
 * Issue a new OTP for a purpose. Returns the plaintext code (to email),
 * or null when still inside the resend cooldown (caller should respond
 * generically either way). Caller must save the user document.
 */
export const issueOtp = (user, purpose) => {
  if (!user.otpCodes) user.otpCodes = {};
  const existing = user.otpCodes[purpose];
  if (
    existing?.lastSentAt &&
    Date.now() - new Date(existing.lastSentAt).getTime() <
      OTP_RESEND_COOLDOWN_MS &&
    existing.expiresAt &&
    new Date(existing.expiresAt).getTime() > Date.now()
  ) {
    return null; // cooldown: previous code remains valid
  }
  const code = generateOtpCode();
  user.otpCodes[purpose] = {
    hash: hashOtp(code, purpose),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
    attempts: 0,
    lastSentAt: new Date(),
  };
  user.markModified('otpCodes');
  return code;
};

/**
 * Verify an OTP for a purpose. Increments the attempt counter on failure
 * and invalidates the code after OTP_MAX_ATTEMPTS wrong tries.
 * Caller must save the user document afterwards (success or failure).
 * Throws AppError(400) on any failure — deliberately indistinguishable.
 */
export const verifyOtpCode = (user, purpose, code) => {
  const entry = user.otpCodes?.[purpose];
  const fail = () => {
    throw new AppError('کد تایید نامعتبر یا منقضی شده است', 400);
  };
  if (!entry?.hash || !entry.expiresAt) fail();
  if (new Date(entry.expiresAt).getTime() < Date.now()) {
    user.otpCodes[purpose] = undefined;
    user.markModified('otpCodes');
    fail();
  }
  const candidate = Buffer.from(hashOtp(String(code ?? ''), purpose), 'hex');
  const stored = Buffer.from(entry.hash, 'hex');
  const match =
    candidate.length === stored.length &&
    crypto.timingSafeEqual(candidate, stored);
  if (!match) {
    entry.attempts = (entry.attempts || 0) + 1;
    if (entry.attempts >= OTP_MAX_ATTEMPTS) {
      user.otpCodes[purpose] = undefined;
    }
    user.markModified('otpCodes');
    fail();
  }
  // Success: single-use.
  user.otpCodes[purpose] = undefined;
  user.markModified('otpCodes');
};
