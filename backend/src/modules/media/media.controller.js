import { catchAsync } from '../../common/utils/catchAsync.js';
import AppError from '../../common/utils/AppError.js';
import { createServiceAxios } from '../../common/utils/outbound.js';

// Poster/backdrop images live on image.tmdb.org, which may be
// unreachable for end users on filtered networks. This endpoint
// fetches them through the backend's outbound route (proxy/relay).
// Strictly allowlisted to image.tmdb.org + image content types, so
// it cannot be abused as an open proxy. Posters are public content.
const ALLOWED_IMAGE_HOSTS = new Set(['image.tmdb.org']);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export const proxyImage = catchAsync(async (req, res, next) => {
  const raw = req.query.url;
  if (!raw || typeof raw !== 'string') {
    return next(new AppError('پارامتر url الزامی است', 400));
  }
  let target;
  try {
    target = new URL(raw);
  } catch {
    return next(new AppError('آدرس تصویر نامعتبر است', 400));
  }
  if (target.protocol !== 'https:' || !ALLOWED_IMAGE_HOSTS.has(target.hostname)) {
    return next(new AppError('این هاست تصویر مجاز نیست', 403));
  }

  const http = createServiceAxios('tmdb');
  const upstream = await http.get(target.toString(), {
    responseType: 'stream',
    maxContentLength: MAX_IMAGE_BYTES,
    validateStatus: (s) => s >= 200 && s < 300,
  });

  const contentType = upstream.headers['content-type'] || '';
  if (!contentType.startsWith('image/')) {
    upstream.data.destroy();
    return next(new AppError('پاسخ بالادستی تصویر نیست', 502));
  }

  res.set({
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=86400, immutable',
    ...(upstream.headers['content-length']
      ? { 'Content-Length': upstream.headers['content-length'] }
      : {}),
  });
  upstream.data.pipe(res);
});
