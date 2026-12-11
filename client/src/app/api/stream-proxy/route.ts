import { NextRequest, NextResponse } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { API_BASE_URL } from '@/lib/apiBase';

/**
 * Same-origin stream proxy (H2).
 *
 * The video element cannot attach an Authorization header, and putting the
 * backend access token in the stream URL leaks it into logs/history/Referer.
 * Instead the player requests /api/stream-proxy?url=<base64url> and this
 * handler reads the backend token from the NextAuth session cookie
 * server-side and forwards it as a Bearer header to the backend stream
 * proxy. The token never appears in any browser-visible URL.
 *
 * Range requests are forwarded so seeking keeps working.
 */
export async function GET(request: NextRequest) {
  const encodedUrl = request.nextUrl.searchParams.get('url');
  if (!encodedUrl) {
    return NextResponse.json(
      { success: false, message: 'Missing url parameter' },
      { status: 400 }
    );
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const accessToken = (token as { accessToken?: string } | null)
    ?.accessToken;
  if (!accessToken) {
    return NextResponse.json(
      { success: false, message: 'برای پخش آنلاین لطفا وارد شوید.' },
      { status: 401 }
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  const range = request.headers.get('range');
  if (range) headers.Range = range;

  let upstream: Response;
  try {
    upstream = await fetch(
      `${API_BASE_URL}/api/stream/proxy?url=${encodeURIComponent(encodedUrl)}`,
      { headers, cache: 'no-store' }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: 'خطا در اتصال به سرور پخش.' },
      { status: 502 }
    );
  }

  const responseHeaders = new Headers();
  for (const name of [
    'content-type',
    'content-length',
    'content-range',
    'accept-ranges',
    'cache-control',
  ]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}
