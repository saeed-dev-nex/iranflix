/**
 * Backend API base URL configuration.
 *
 * NEXT_PUBLIC_API_BASE_URL is the backend origin WITHOUT the /api suffix
 * (e.g. https://api.example.com). It defaults to http://localhost:5000 for
 * local development only; production deployments must set it.
 *
 * Browser code should normally call the relative `/api/...` paths, which
 * next.config.ts rewrites proxy to `${API_BASE_URL}/api/...` server-side.
 * Server components / route handlers use API_BASE_URL directly.
 */
const rawBase =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  // Back-compat: the old NEXT_PUBLIC_API_URL included the /api suffix.
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, '') ||
  'http://localhost:5000';

export const API_BASE_URL = rawBase.replace(/\/$/, '');

/** Absolute backend API URL, e.g. http://localhost:5000/api */
export const API_URL = `${API_BASE_URL}/api`;

/**
 * Mock checkout is a dev-only escape hatch. It stays hidden/disabled unless
 * explicitly enabled, and the backend independently returns 403 unless it
 * is also running in dev with its own flag.
 */
export const MOCK_PAYMENT_ENABLED =
  process.env.NEXT_PUBLIC_ALLOW_MOCK_PAYMENT === 'true';

/**
 * Real gateway checkout (Zarinpal). The button only appears when this
 * is set; the backend independently requires PAYMENT_GATEWAY=zarinpal
 * plus a merchant id, and defaults to the Zarinpal sandbox.
 */
export const ZARINPAL_PAYMENT_ENABLED =
  process.env.NEXT_PUBLIC_PAYMENT_GATEWAY === 'zarinpal';

export const PAYMENT_GATEWAY_INACTIVE_MESSAGE =
  'درگاه پرداخت هنوز فعال نشده است. خرید اشتراک به‌زودی در دسترس خواهد بود.';
