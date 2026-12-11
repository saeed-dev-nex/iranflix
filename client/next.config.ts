import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'image.tmdb.org' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'ui-avatars.com' },
    ],
    dangerouslyAllowSVG: true,
  },
  /* experimental: {
    turbo: {
      resolveExtensions: [".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"],
    },
  }, */
  async rewrites() {
    return {
      // NextAuth routes must be handled by Next.js, not proxied to backend
      // These run BEFORE checking the filesystem, ensuring API routes work
      beforeFiles: [],

      // All other rewrites (proxy to backend)
      afterFiles: [
        // --- Specific Auth Routes (Proxy to Backend) ---
        // Note: NextAuth handles /api/auth/session, /api/auth/providers, /api/auth/callback, etc.
        // We only proxy our custom auth endpoints to the backend
        {
          source: '/api/auth/login',
          destination: 'http://localhost:5000/api/auth/login',
        },
        {
          source: '/api/auth/register',
          destination: 'http://localhost:5000/api/auth/register',
        },
        {
          source: '/api/auth/request-otp',
          destination: 'http://localhost:5000/api/auth/request-otp',
        },
        {
          source: '/api/auth/verify-otp',
          destination: 'http://localhost:5000/api/auth/verify-otp',
        },
        {
          source: '/api/auth/google',
          destination: 'http://localhost:5000/api/auth/google',
        },
        {
          source: '/api/auth/verify-email',
          destination: 'http://localhost:5000/api/auth/verify-email',
        },
        {
          source: '/api/auth/forgot-password',
          destination: 'http://localhost:5000/api/auth/forgot-password',
        },
        {
          source: '/api/auth/reset-password/:token',
          destination: 'http://localhost:5000/api/auth/reset-password/:token',
        },
        {
          source: '/api/auth/register-admin',
          destination: 'http://localhost:5000/api/auth/register-admin',
        },
        {
          source: '/api/auth/invite',
          destination: 'http://localhost:5000/api/auth/invite',
        },

        // --- Feature Modules (Proxy All) ---
        {
          source: '/api/movies/:path*',
          destination: 'http://localhost:5000/api/movies/:path*',
        },
        {
          source: '/api/series/:path*',
          destination: 'http://localhost:5000/api/series/:path*',
        },
        {
          source: '/api/stream/:path*',
          destination: 'http://localhost:5000/api/stream/:path*',
        },
        {
          source: '/api/blog/:path*',
          destination: 'http://localhost:5000/api/blog/:path*',
        },
        {
          source: '/api/comments/:path*',
          destination: 'http://localhost:5000/api/comments/:path*',
        },
        {
          source: '/api/users/:path*',
          destination: 'http://localhost:5000/api/users/:path*',
        },
        {
          source: '/api/chat/:path*',
          destination: 'http://localhost:5000/api/chat/:path*',
        },
        {
          source: '/api/requests/:path*',
          destination: 'http://localhost:5000/api/requests/:path*',
        },
        {
          source: '/api/genres/:path*',
          destination: 'http://localhost:5000/api/genres/:path*',
        },
        {
          source: '/api/persons/:path*',
          destination: 'http://localhost:5000/api/persons/:path*',
        },
        {
          source: '/api/settings/:path*',
          destination: 'http://localhost:5000/api/settings/:path*',
        },
        {
          source: '/api/upload/:path*',
          destination: 'http://localhost:5000/api/upload/:path*',
        },
        {
          source: '/api/page-layout/:path*',
          destination: 'http://localhost:5000/api/page-layout/:path*',
        },
        {
          source: '/api/ads/:path*',
          destination: 'http://localhost:5000/api/ads/:path*',
        },
        {
          source: '/api/collections/:path*',
          destination: 'http://localhost:5000/api/collections/:path*',
        },
        {
          source: '/api/admin/:path*',
          destination: 'http://localhost:5000/api/admin/:path*',
        },
        {
          source: '/api/subscription/:path*',
          destination: 'http://localhost:5000/api/subscription/:path*',
        },
        {
          source: '/api/playlists/:path*',
          destination: 'http://localhost:5000/api/playlists/:path*',
        },
        {
          source: '/api/transactions/:path*',
          destination: 'http://localhost:5000/api/transactions/:path*',
        },
        {
          source: '/api/ratings/:path*',
          destination: 'http://localhost:5000/api/ratings/:path*',
        },

        {
          source: '/api/onboarding/:path*',
          destination: 'http://localhost:5000/api/onboarding/:path*',
        },
        {
          source: '/api/widgets',
          destination: 'http://localhost:5000/api/widgets',
        },
        {
          source: '/uploads/:path*',
          destination: 'http://localhost:5000/uploads/:path*',
        },

        // Legacy specific mappings just in case (though covered above)
        {
          source: '/stream/:path*',
          destination: 'http://localhost:5000/api/stream/:path*',
        },
        {
          source: '/comments/:path*',
          destination: 'http://localhost:5000/api/comments/:path*',
        },
        {
          source: '/requests/:path*',
          destination: 'http://localhost:5000/api/requests/:path*',
        },
        {
          source: '/page-layout/:path*',
          destination: 'http://localhost:5000/api/page-layout/:path*',
        },
      ],

      // Fallback rewrites (run if no page or afterFiles rewrite matches)
      fallback: [],
    };
  },
};

export default nextConfig;
