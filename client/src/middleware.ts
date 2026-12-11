import { getToken } from 'next-auth/jwt';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// M2: every route that needs an account is protected here, not only by
// client-side checks (which flash wrong states for guests).
const PROTECTED_PREFIXES = ['/profile', '/library', '/payment', '/requests'];
const GUEST_ONLY_PREFIXES = ['/login', '/register'];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * M1: mirror of safeCallbackUrl in src/app/(auth)/_shared.ts (middleware
 * cannot import from the app route group). Only same-origin relative
 * paths are honoured; anything else falls back to '/'.
 */
function safeCallbackUrl(value: string | null): string {
  if (!value) return '/';
  if (!value.startsWith('/')) return '/';
  if (value.startsWith('//') || value.startsWith('/\\')) return '/';
  if (/^\/\%(2f|5c)/i.test(value)) return '/';
  if (value.includes('\\')) return '/';
  const pathPart = value.split(/[?#]/)[0];
  if (pathPart.includes(':')) return '/';
  if (/[\s\u0000-\u001f\u007f]/.test(value)) return '/';
  if (/%(09|0a|0d)/i.test(value)) return '/';
  if (matchesPrefix(pathPart, GUEST_ONLY_PREFIXES)) return '/';
  return value;
}

export async function middleware(request: NextRequest) {
  // Retrieve the token from the request cookies to check authentication status.
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const { pathname, search } = request.nextUrl;

  // ----------------------------------------------------------------------------
  // 1. Protected Routes (Require Authentication)
  // ----------------------------------------------------------------------------
  // Guests are redirected to the login page; callbackUrl is the relative
  // pathname + query string (never a full URL) so login can send them
  // back to exactly where they were headed.
  if (matchesPrefix(pathname, PROTECTED_PREFIXES)) {
    if (!token) {
      const url = new URL('/login', request.url);
      url.searchParams.set('callbackUrl', `${pathname}${search}`);
      return NextResponse.redirect(url);
    }
  }

  // ----------------------------------------------------------------------------
  // 2. Guest Routes (Require No Authentication)
  // ----------------------------------------------------------------------------
  // Logged-in users hitting /login or /register go to their validated
  // callbackUrl when one was supplied, otherwise home.
  if (matchesPrefix(pathname, GUEST_ONLY_PREFIXES)) {
    if (token) {
      const destination = safeCallbackUrl(
        request.nextUrl.searchParams.get('callbackUrl')
      );
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  // Allow the request to proceed if no conditions are met.
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/profile/:path*',
    '/library/:path*',
    '/payment/:path*',
    '/requests/:path*',
    '/login',
    '/register',
  ],
};
