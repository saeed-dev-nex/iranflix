import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Movie from '../movies/models/movie.model.js';
import Episode from '../movies/models/episode.model.js';
import AppError from '../../common/utils/AppError.js';
import { processMovie } from './ffmpeg.service.js';
import { fetchPublicUrl } from '../../common/utils/ssrf.js';
import {
  canAccessContent,
  getAllowedQuality,
} from '../../common/utils/entitlement.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Local streams are confined to the uploads root (audit H7): a stored
// video_source can never resolve to .env or other server files.
const UPLOADS_ROOT = path.resolve(__dirname, '../../../uploads');

const getMimeType = (url) => {
  const ext = url.split('.').pop()?.toLowerCase()?.split('?')[0] || '';
  const mimeTypes = {
    mp4: 'video/mp4',
    mkv: 'video/mp4',
    webm: 'video/webm',
    avi: 'video/x-msvideo',
    mov: 'video/quicktime',
    m3u8: 'application/vnd.apple.mpegurl',
    ts: 'video/mp2t',
  };
  return mimeTypes[ext] || 'video/mp4';
};

// CORS for proxied streams: reflect only our own frontends, never '*'.
const streamCorsHeaders = (req) => {
  const origin = req.headers.origin;
  const allowed = [process.env.CLIENT_URL, process.env.ADMIN_URL].filter(Boolean);
  const headers = {
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range, Authorization',
    'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    Vary: 'Origin',
  };
  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
};

export const streamVideo = async (req, res, next) => {
  const { type, id } = req.params;
  try {
    let doc;
    if (type === 'movie') {
      doc = await Movie.findById(id).select('+video_source +stream_links');
    } else if (type === 'episode') {
      doc = await Episode.findById(id).select('+video_source +stream_links');
    } else {
      return next(new AppError('Invalid stream type', 400));
    }
    if (!doc) return next(new AppError('Content not found', 404));

    // Entitlement (audit H7): content access level vs plan tier.
    if (!canAccessContent(req.user, doc.access_level)) {
      return next(new AppError('اشتراک شما به این محتوا دسترسی ندارد.', 403));
    }

    const videoSource = doc.video_source;
    if (!videoSource) {
      return next(new AppError('No video source available for this title.', 404));
    }

    // Remote legacy source: stream through the SSRF-guarded fetcher.
    if (/^https?:\/\//i.test(videoSource)) {
      return proxyRemote(req, res, next, videoSource);
    }

    // Local file: confine to uploads root.
    const relative = videoSource.replace(/^\/?uploads\//, '');
    const videoPath = path.resolve(UPLOADS_ROOT, relative);
    if (
      videoPath !== UPLOADS_ROOT &&
      !videoPath.startsWith(UPLOADS_ROOT + path.sep)
    ) {
      return next(new AppError('Invalid video source', 400));
    }

    let stat;
    try {
      stat = await fs.promises.stat(videoPath);
    } catch {
      return next(new AppError('Video file missing on server.', 404));
    }
    if (!stat.isFile()) {
      return next(new AppError('Video file missing on server.', 404));
    }
    const fileSize = stat.size;
    const contentType = getMimeType(videoPath);
    const range = req.headers.range;

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match || (match[1] === '' && match[2] === '')) {
        res.set('Content-Range', `bytes */${fileSize}`);
        return next(new AppError('Invalid range', 416));
      }
      let start;
      let end;
      if (match[1] === '') {
        // Suffix range: last N bytes.
        const suffix = parseInt(match[2], 10);
        if (!suffix || suffix <= 0) {
          res.set('Content-Range', `bytes */${fileSize}`);
          return next(new AppError('Invalid range', 416));
        }
        start = Math.max(0, fileSize - suffix);
        end = fileSize - 1;
      } else {
        start = parseInt(match[1], 10);
        end = match[2] === '' ? fileSize - 1 : parseInt(match[2], 10);
      }
      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start > end ||
        start >= fileSize
      ) {
        res.set('Content-Range', `bytes */${fileSize}`);
        return next(new AppError('Range not satisfiable', 416));
      }
      end = Math.min(end, fileSize - 1);

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
        ...streamCorsHeaders(req),
      });
      fs.createReadStream(videoPath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        ...streamCorsHeaders(req),
      });
      fs.createReadStream(videoPath).pipe(res);
    }
  } catch (error) {
    if (error instanceof AppError) return next(error);
    next(new AppError('Stream error', 500));
  }
};

/**
 * Shared remote-streaming path with SSRF defense (audit C3): public IPs
 * only, redirects re-validated server-side (max 3), pinned connections,
 * no wildcard CORS, no token reflected into redirect URLs.
 */
const proxyRemote = async (req, res, next, videoUrl) => {
  let externalRes;
  try {
    externalRes = await fetchPublicUrl(videoUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        ...(req.headers.range ? { Range: req.headers.range } : {}),
      },
      timeoutMs: 30000,
      maxRedirects: 3,
    });
  } catch (err) {
    return next(err instanceof AppError ? err : new AppError('Failed to fetch video', 502));
  }

  if ((externalRes.statusCode || 0) >= 400) {
    externalRes.resume();
    return res
      .status(externalRes.statusCode)
      .send(`External server error: ${externalRes.statusCode}`);
  }

  const headers = {
    'Content-Type': 'video/mp4',
    'Accept-Ranges': externalRes.headers['accept-ranges'] || 'bytes',
    'Cache-Control': 'private, max-age=3600',
    ...streamCorsHeaders(req),
  };
  if (externalRes.headers['content-length']) {
    headers['Content-Length'] = externalRes.headers['content-length'];
  }
  if (externalRes.headers['content-range']) {
    headers['Content-Range'] = externalRes.headers['content-range'];
  }

  res.writeHead(externalRes.statusCode === 206 ? 206 : 200, headers);
  externalRes.pipe(res);
  externalRes.on('error', () => res.destroy());
  req.on('close', () => externalRes.destroy());
};

/**
 * Proxy stream external video URL. Authenticated; SSRF-guarded.
 * Usage: /api/stream/proxy?url=base64EncodedUrl
 */
export const proxyStream = async (req, res, next) => {
  const { url: encodedUrl } = req.query;
  if (!encodedUrl || typeof encodedUrl !== 'string') {
    return next(new AppError('URL parameter is required', 400));
  }
  let videoUrl;
  try {
    videoUrl = Buffer.from(encodedUrl, 'base64').toString('utf-8');
  } catch {
    return next(new AppError('Invalid URL encoding', 400));
  }
  // Entitlement floor: a resolved plan quality must exist (active user
  // is already enforced by protect); quality-specific gating happens
  // where links are issued (detail payloads).
  const allowed = await getAllowedQuality(req.user);
  if (!allowed) return next(new AppError('دسترسی مجاز نیست.', 403));
  return proxyRemote(req, res, next, videoUrl);
};

export const ingestMovie = async (req, res, next) => {
  try {
    const { url, movieName } = req.body;
    if (!url || !movieName) {
      return next(new AppError('URL and Movie Name are required', 400));
    }
    const result = await processMovie(url, movieName);
    res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    next(new AppError(`Ingestion failed: ${error.message}`, 500));
  }
};
