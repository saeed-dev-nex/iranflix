import fs from 'fs';
import path from 'path';
import https from 'https';
import http from 'http';
import Movie from '../movies/models/movie.model.js'; //
import Episode from '../movies/models/episode.model.js'; //
import AppError from '../../common/utils/AppError.js'; //
import { processMovie } from './ffmpeg.service.js';

// Helper برای بررسی وجود فایل
const checkFileExists = async (filePath) => {
  try {
    await fs.promises.access(filePath, fs.constants.F_OK);
    return true;
  } catch (e) {
    return false;
  }
};

// Get MIME type based on file extension
const getMimeType = (url) => {
  const ext = url.split('.').pop()?.toLowerCase()?.split('?')[0] || '';
  const mimeTypes = {
    mp4: 'video/mp4',
    mkv: 'video/mp4', // Transmux to mp4 for browser compatibility
    webm: 'video/webm',
    avi: 'video/x-msvideo',
    mov: 'video/quicktime',
    m3u8: 'application/x-mpegURL',
    ts: 'video/mp2t',
  };
  return mimeTypes[ext] || 'video/mp4';
};

export const streamVideo = async (req, res, next) => {
  const { type, id } = req.params; // type: 'movie' or 'episode'

  let videoSource;

  // 1. یافتن منبع ویدیو بر اساس نوع درخواست
  try {
    if (type === 'movie') {
      const movie = await Movie.findById(id);
      if (!movie) return next(new AppError('Movie not found', 404));
      videoSource = movie.video_source;
    } else if (type === 'episode') {
      const episode = await Episode.findById(id);
      if (!episode) return next(new AppError('Episode not found', 404));
      videoSource = episode.video_source;
    } else {
      return next(new AppError('Invalid stream type', 400));
    }

    // 2. بررسی وجود لینک فایل
    if (!videoSource) {
      return next(
        new AppError('No video source available for this title.', 404)
      );
    }

    // نکته: در محیط واقعی پروداکشن، اینجا ممکن است لینک S3 باشد.
    // اما طبق معماری درخواستی شما برای Node.js Streams، ما فرض می‌کنیم فایل لوکال است.
    // مثال مسیر: 'uploads/movies/inception.mp4'
    const videoPath = path.resolve(videoSource);

    // 3. بررسی وجود فیزیکی فایل
    const exists = await checkFileExists(videoPath);
    if (!exists) {
      console.error(`❌ Video file missing at: ${videoPath}`);
      return next(new AppError('Video file missing on server.', 404));
    }

    // 4. دریافت سایز فایل
    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;

    // 5. منطق اصلی Range Request (Status 206)
    if (range) {
      // فرمت هدر Range معمولا به صورت "bytes=0-" است
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      // محاسبه اندازه چانک (معمولا مرورگرها 1MB یا بیشتر درخواست می‌کنند)
      const chunksize = end - start + 1;
      const file = fs.createReadStream(videoPath, { start, end });

      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'video/mp4',
      };

      res.writeHead(206, head); // 206 = Partial Content
      file.pipe(res);
    } else {
      // اگر هدر Range نباشد، کل فایل را دانلود می‌کند (برای دانلود منیجرها)
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
      };
      res.writeHead(200, head);
      fs.createReadStream(videoPath).pipe(res);
    }
  } catch (error) {
    next(new AppError(`Stream Error: ${error.message}`, 500));
  }
};

/**
 * Proxy stream external video URL (supports MKV, MP4, etc.)
 * This endpoint fetches the external video and streams it to the client
 * with proper headers to enable browser playback
 */
export const proxyStream = async (req, res, next) => {
  try {
    // Get the URL from query parameter (base64 encoded)
    const { url: encodedUrl } = req.query;

    if (!encodedUrl) {
      return next(new AppError('URL parameter is required', 400));
    }

    // Decode the URL
    let videoUrl;
    try {
      videoUrl = Buffer.from(encodedUrl, 'base64').toString('utf-8');
    } catch (decodeError) {
      return next(new AppError('Invalid URL encoding', 400));
    }

    console.log('=== Proxy Stream Request ===');
    console.log('Encoded URL:', encodedUrl);
    console.log('Decoded URL:', videoUrl);
    console.log('Token present:', !!req.query.token);

    // Validate URL
    if (!videoUrl.startsWith('http://') && !videoUrl.startsWith('https://')) {
      return next(new AppError('Invalid URL format', 400));
    }

    // Parse the URL properly
    const parsedUrl = new URL(videoUrl);
    const isHttps = parsedUrl.protocol === 'https:';
    const protocol = isHttps ? https : http;

    // Get the range header from client request for seeking support
    const range = req.headers.range;

    // Setup request options
    const requestOptions = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: '*/*',
        'Accept-Language': 'en-US,en;q=0.9',
        Connection: 'keep-alive',
        Host: parsedUrl.hostname,
        Referer: `${parsedUrl.protocol}//${parsedUrl.hostname}/`,
      },
      timeout: 120000, // Increase to 2 minutes for slow servers
    };

    // Forward range header if present
    if (range) {
      requestOptions.headers['Range'] = range;
    }

    console.log('Request options:', {
      hostname: requestOptions.hostname,
      path: requestOptions.path,
      range: range || 'none',
    });

    // Make the request to the external URL
    const externalReq = protocol.request(requestOptions, (externalRes) => {
      console.log('External response status:', externalRes.statusCode);
      console.log('External response headers:', externalRes.headers);

      // Handle redirects
      if (
        externalRes.statusCode >= 300 &&
        externalRes.statusCode < 400 &&
        externalRes.headers.location
      ) {
        console.log('Following redirect to:', externalRes.headers.location);
        // For redirects, encode the new URL and redirect client to our proxy
        const newEncodedUrl = Buffer.from(
          externalRes.headers.location
        ).toString('base64');
        const token = req.query.token || '';
        const redirectUrl = `/api/stream/proxy?url=${encodeURIComponent(
          newEncodedUrl
        )}&token=${encodeURIComponent(token)}`;
        return res.redirect(302, redirectUrl);
      }

      // Check for errors
      if (externalRes.statusCode >= 400) {
        console.error(
          'External server returned error:',
          externalRes.statusCode,
          'for URL:',
          videoUrl
        );
        // Return proper error status instead of JSON to avoid confusing video player
        return res
          .status(externalRes.statusCode)
          .send(`External server error: ${externalRes.statusCode}`);
      }

      // Get content type - always use video/mp4 for browser compatibility
      const contentLength = externalRes.headers['content-length'] || undefined;
      const contentRange = externalRes.headers['content-range'];
      const acceptRanges = externalRes.headers['accept-ranges'] || 'bytes';

      // Set response headers
      const responseHeaders = {
        'Content-Type': 'video/mp4', // Always use video/mp4 for browser compatibility
        'Accept-Ranges': acceptRanges,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Range, Authorization',
        'Access-Control-Expose-Headers':
          'Content-Range, Content-Length, Accept-Ranges',
        'Cross-Origin-Resource-Policy': 'cross-origin', // Allow cross-origin video loading
        'Cross-Origin-Embedder-Policy': 'unsafe-none', // Allow embedding
        'Cache-Control': 'public, max-age=3600',
      };

      if (contentLength) {
        responseHeaders['Content-Length'] = contentLength;
      }

      if (contentRange) {
        responseHeaders['Content-Range'] = contentRange;
      }

      // Determine status code
      const statusCode = externalRes.statusCode === 206 ? 206 : 200;

      res.writeHead(statusCode, responseHeaders);

      // Pipe the external response to client
      externalRes.pipe(res);

      // Handle errors during streaming
      externalRes.on('error', (err) => {
        console.error('External stream error:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Stream error' });
        }
      });
    });

    // Handle request errors
    externalReq.on('error', (err) => {
      console.error('Proxy request error:', err);
      if (!res.headersSent) {
        next(new AppError(`Failed to fetch video: ${err.message}`, 500));
      }
    });

    externalReq.on('timeout', () => {
      console.error('Proxy request timeout');
      externalReq.destroy();
      if (!res.headersSent) {
        next(new AppError('Request timeout', 504));
      }
    });

    // Handle client disconnect
    req.on('close', () => {
      externalReq.destroy();
    });

    externalReq.end();
  } catch (error) {
    console.error('Proxy stream error:', error);
    next(new AppError(`Proxy stream error: ${error.message}`, 500));
  }
};

export const ingestMovie = async (req, res, next) => {
  try {
    const { url, movieName } = req.body;
    if (!url || !movieName) {
      return next(new AppError('URL and Movie Name are required', 400));
    }

    // Process in background (don't await if long running)
    // For now we await to show result, or we can return "Processing started"
    const result = await processMovie(url, movieName);

    res.status(200).json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    next(new AppError(`Ingestion failed: ${error.message}`, 500));
  }
};
