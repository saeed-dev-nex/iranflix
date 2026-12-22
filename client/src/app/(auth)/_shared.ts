'use client';

/**
 * Shared helpers for the auth pages (login / register / OTP flows).
 * Kept inside the (auth) route group so every form validates the same way.
 */

/**
 * M1: only same-origin relative paths may be used as a post-login
 * destination. Anything else (absolute URL, protocol-relative `//host`,
 * backslash tricks, encoded slash/backslash right after the leading `/`,
 * whitespace/control characters, or a bounce back to /login|/register)
 * falls back to '/'.
 */
export function safeCallbackUrl(value: string | null | undefined): string {
  if (!value) return '/';
  if (!value.startsWith('/')) return '/';
  if (value.startsWith('//') || value.startsWith('/\\')) return '/';
  if (/^\/\%(2f|5c)/i.test(value)) return '/';
  if (value.includes('\\')) return '/';
  // No scheme anywhere (e.g. "/redirect?to=https://…" is fine as a query
  // value, but a scheme before any '?'/'#' means it is not a plain path).
  const pathPart = value.split(/[?#]/)[0];
  if (pathPart.includes(':')) return '/';
  // Whitespace / control characters (raw or percent-encoded) can be
  // normalised by browsers into a different destination.
  if (/[\s\u0000-\u001f\u007f]/.test(value)) return '/';
  if (/%(09|0a|0d)/i.test(value)) return '/';
  if (
    pathPart === '/login' ||
    pathPart.startsWith('/login/') ||
    pathPart === '/register' ||
    pathPart.startsWith('/register/')
  ) {
    return '/';
  }
  return value;
}

const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function isValidReferralCode(
  value: string | null | undefined
): value is string {
  return typeof value === 'string' && REFERRAL_CODE_PATTERN.test(value);
}

/**
 * M15: single referral-cookie mechanism for login + register. The raw
 * `ref` query param is validated before it ever reaches document.cookie,
 * so it cannot inject extra cookie attributes or values.
 */
export function captureReferralCode(ref: string | null | undefined): void {
  if (!isValidReferralCode(ref)) return;
  const secure =
    typeof window !== 'undefined' && window.location.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie =
    `referral_code=${encodeURIComponent(ref)}` +
    `; path=/; max-age=86400; SameSite=Lax${secure}`;
}

/**
 * Referral code to submit with registration: a valid `ref` param wins,
 * otherwise the (re-validated) cookie captured earlier.
 */
export function getReferralCode(
  refParam: string | null | undefined
): string | undefined {
  if (isValidReferralCode(refParam)) return refParam;
  if (typeof document === 'undefined') return undefined;
  const entry = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('referral_code='));
  if (!entry) return undefined;
  try {
    const value = decodeURIComponent(entry.slice('referral_code='.length));
    return isValidReferralCode(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/** Convert Persian/Arabic digits to Latin so numeric inputs validate. */
export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/** Iranian mobile in local format: 09xxxxxxxxx (11 digits). */
export function isValidIranianMobile(value: string): boolean {
  return /^09\d{9}$/.test(normalizeDigits(value).replace(/[\s-]/g, ''));
}

export const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,29}$/;

export const MIN_PASSWORD_LENGTH = 8;

export function passwordStrength(password: string): {
  score: number;
  label: string;
} {
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const label =
    score <= 1 ? 'ضعیف' : score <= 3 ? 'متوسط' : 'قوی';
  return { score, label };
}

/**
 * Prefer the backend's (Persian) message; replace generic English
 * transport/auth errors with a Persian fallback so forms never show
 * raw English strings.
 */
export function faErrorMessage(err: unknown, fallback: string): string {
  const candidate =
    (err as { response?: { data?: { message?: unknown } } } | null)?.response
      ?.data?.message ??
    (err as { message?: unknown } | null)?.message;
  if (typeof candidate === 'string' && /[\u0600-\u06ff]/.test(candidate)) {
    return candidate;
  }
  return fallback;
}
