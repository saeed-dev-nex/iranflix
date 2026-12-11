import type { NextConfig } from 'next';

// Backend origin (no /api suffix). Defaults to localhost for dev only;
// production must set NEXT_PUBLIC_API_BASE_URL. Keep in sync with
// src/lib/apiBase.ts.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, '') ||
  'http://localhost:5000'
).replace(/\/$/, '');

const isProduction = process.env.NODE_ENV === 'production';

// H9: baseline security headers. CSP is report-only for now: HLS players,
// MUI/emotion inline styles and remote posters make an enforcing policy
// risky without a dedicated pass; tighten and enforce in a later batch.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  {
    key: 'Content-Security-Policy-Report-Only',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob: https:",
      "connect-src 'self' https: wss:",
      "font-src 'self' data:",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
  ...(isProduction
    ? [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=31536000; includeSubDomains',
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // isomorphic-dompurify pulls in jsdom (node:worker_threads etc.), which
  // Turbopack cannot bundle; keep it external so Node loads it at runtime.
  serverExternalPackages: ['isomorphic-dompurify'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'image.tmdb.org' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'ui-avatars.com' },
    ],
    // SVG avatars are allowed, but sandboxed so embedded script cannot run.
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  async rewrites() {
    return {
      // NextAuth routes (/api/auth/session, /callback, ...) are handled by
      // Next.js itself; only the custom backend auth endpoints below and
      // feature modules are proxied to the backend.
      beforeFiles: [],
      afterFiles: [
        {
          source: '/api/auth/login',
          destination: `${API_BASE_URL}/api/auth/login`,
        },
        {
          source: '/api/auth/register',
          destination: `${API_BASE_URL}/api/auth/register`,
        },
        {
          source: '/api/auth/request-otp',
          destination: `${API_BASE_URL}/api/auth/request-otp`,
        },
        {
          source: '/api/auth/verify-otp',
          destination: `${API_BASE_URL}/api/auth/verify-otp`,
        },
        {
          source: '/api/auth/google',
          destination: `${API_BASE_URL}/api/auth/google`,
        },
        {
          source: '/api/auth/verify-email',
          destination: `${API_BASE_URL}/api/auth/verify-email`,
        },
        {
          source: '/api/auth/forgot-password',
          destination: `${API_BASE_URL}/api/auth/forgot-password`,
        },
        {
          source: '/api/auth/reset-password/:token',
          destination: `${API_BASE_URL}/api/auth/reset-password/:token`,
        },
        {
          source: '/api/auth/register-admin',
          destination: `${API_BASE_URL}/api/auth/register-admin`,
        },
        {
          source: '/api/auth/invite',
          destination: `${API_BASE_URL}/api/auth/invite`,
        },
        {
          source: '/api/movies/:path*',
          destination: `${API_BASE_URL}/api/movies/:path*`,
        },
        {
          source: '/api/series/:path*',
          destination: `${API_BASE_URL}/api/series/:path*`,
        },
        {
          source: '/api/stream/:path*',
          destination: `${API_BASE_URL}/api/stream/:path*`,
        },
        {
          source: '/api/blog/:path*',
          destination: `${API_BASE_URL}/api/blog/:path*`,
        },
        {
          source: '/api/comments/:path*',
          destination: `${API_BASE_URL}/api/comments/:path*`,
        },
        {
          source: '/api/users/:path*',
          destination: `${API_BASE_URL}/api/users/:path*`,
        },
        {
          source: '/api/chat/:path*',
          destination: `${API_BASE_URL}/api/chat/:path*`,
        },
        {
          source: '/api/requests/:path*',
          destination: `${API_BASE_URL}/api/requests/:path*`,
        },
        {
          source: '/api/genres/:path*',
          destination: `${API_BASE_URL}/api/genres/:path*`,
        },
        {
          source: '/api/persons/:path*',
          destination: `${API_BASE_URL}/api/persons/:path*`,
        },
        {
          source: '/api/settings/:path*',
          destination: `${API_BASE_URL}/api/settings/:path*`,
        },
        {
          source: '/api/upload/:path*',
          destination: `${API_BASE_URL}/api/upload/:path*`,
        },
        {
          source: '/api/page-layout/:path*',
          destination: `${API_BASE_URL}/api/page-layout/:path*`,
        },
        {
          source: '/api/ads/:path*',
          destination: `${API_BASE_URL}/api/ads/:path*`,
        },
        {
          source: '/api/collections/:path*',
          destination: `${API_BASE_URL}/api/collections/:path*`,
        },
        {
          source: '/api/admin/:path*',
          destination: `${API_BASE_URL}/api/admin/:path*`,
        },
        {
          source: '/api/subscription/:path*',
          destination: `${API_BASE_URL}/api/subscription/:path*`,
        },
        {
          source: '/api/playlists/:path*',
          destination: `${API_BASE_URL}/api/playlists/:path*`,
        },
        {
          source: '/api/transactions/:path*',
          destination: `${API_BASE_URL}/api/transactions/:path*`,
        },
        {
          source: '/api/ratings/:path*',
          destination: `${API_BASE_URL}/api/ratings/:path*`,
        },
        {
          source: '/api/onboarding/:path*',
          destination: `${API_BASE_URL}/api/onboarding/:path*`,
        },
        {
          source: '/api/widgets',
          destination: `${API_BASE_URL}/api/widgets`,
        },
        {
          source: '/uploads/:path*',
          destination: `${API_BASE_URL}/uploads/:path*`,
        },
        {
          source: '/stream/:path*',
          destination: `${API_BASE_URL}/api/stream/:path*`,
        },
        {
          source: '/comments/:path*',
          destination: `${API_BASE_URL}/api/comments/:path*`,
        },
        {
          source: '/requests/:path*',
          destination: `${API_BASE_URL}/api/requests/:path*`,
        },
        {
          source: '/page-layout/:path*',
          destination: `${API_BASE_URL}/api/page-layout/:path*`,
        },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;
