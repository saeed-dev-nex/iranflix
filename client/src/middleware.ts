import { getToken } from 'next-auth/jwt';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  // Retrieve the token from the request cookies to check authentication status.
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const { pathname } = request.nextUrl;

  // ----------------------------------------------------------------------------
  // 1. Protected Routes (Require Authentication)
  // ----------------------------------------------------------------------------
  // If the user attempts to access a protected route (e.g., /profile) without
  // being logged in, they are redirected to the login page with a callback URL.
  if (pathname.startsWith('/profile')) {
    if (!token) {
      const url = new URL('/login', request.url);
      url.searchParams.set('callbackUrl', encodeURI(request.url));
      return NextResponse.redirect(url);
    }
  }

  // ----------------------------------------------------------------------------
  // 2. Guest Routes (Require No Authentication)
  // ----------------------------------------------------------------------------
  // If a logged-in user attempts to access guest-only routes (e.g., /login, /register),
  // they are redirected to the home page to prevent redundant actions.
  if (pathname.startsWith('/login') || pathname.startsWith('/register')) {
    if (token) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // Allow the request to proceed if no conditions are met.
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/profile/:path*',
    '/login',
    '/register',
  ],
};
