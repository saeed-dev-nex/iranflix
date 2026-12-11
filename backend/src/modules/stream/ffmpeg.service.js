import ffmpeg from 'fluent-ffmpeg';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import AppError from '../../common/utils/AppError.js';
import { assertPublicUrl } from '../../common/utils/ssrf.js';
import logger from '../../common/utils/logger.js';

// Ingest hardening (audit M6): one transcode at a time in-process, hard
// timeout, http(s)-only public input URLs, traversal-proof output names.
const MAX_CONCURRENT_INGEST = 1;
const INGEST_TIMEOUT_MS = 30 * 60 * 1000;
let activeIngests = 0;
const ingestQueue = [];
const acquireIngestSlot = () =>
  new Promise((resolve) => {
    const tryAcquire = () => {
      if (activeIngests < MAX_CONCURRENT_INGEST) {
        activeIngests += 1;
        resolve();
      } else {
        ingestQueue.push(tryAcquire);
      }
    };
    tryAcquire();
  });
const releaseIngestSlot = () => {
  activeIngests -= 1;
  const next = ingestQueue.shift();
  if (next) next();
};

export const sanitizeIngestName = (name) => {
  const clean = String(name || '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 100);
  if (!clean) throw new AppError('نام فیلم برای پردازش نامعتبر است', 400);
  return clean;
};

const assertIngestUrl = async (url) => {
  // assertPublicUrl enforces http/https + public-IP DNS resolution.
  await assertPublicUrl(url);
};

// Ensure ffmpeg is available in path or set path manually if needed
// ffmpeg.setFfmpegPath('/path/to/ffmpeg');

const probe = promisify(ffmpeg.ffprobe);

/**
 * 1. Probe the remote file
 */
export const probeFile = async (url) => {
  await assertIngestUrl(url);
  try {
    const data = await probe(url);
    const audioStreams = data.streams.filter((s) => s.codec_type === 'audio');
    const subtitleStreams = data.streams.filter(
      (s) => s.codec_type === 'subtitle'
    );
    const videoStream = data.streams.find((s) => s.codec_type === 'video');

    return {
      duration: data.format.duration,
      video: videoStream,
      audio: audioStreams.map((s, i) => ({
        index: s.index,
        language: s.tags?.language || 'und',
        codec: s.codec_name,
        channels: s.channels,
      })),
      subtitles: subtitleStreams.map((s, i) => ({
        index: s.index,
        language: s.tags?.language || 'und',
        codec: s.codec_name,
      })),
    };
  } catch (error) {
    logger.error('Probe error', error);
    throw new AppError('Failed to probe video file', 500);
  }
};

/**
 * 2. Transcode to HLS with Multi-Audio
 */
export const transcodeToHLS = (inputUrl, outputDir, fileName) => {
  return new Promise((resolve, reject) => {
    // Ensure output dir exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const command = ffmpeg(inputUrl)
      .outputOptions([
        '-c:v copy', // Copy video stream (no re-encoding for speed if compatible)
        // If re-encoding is needed for compatibility: '-c:v libx264', '-crf 23', '-preset veryfast'
        '-hls_time 10', // Segment duration
        '-hls_list_size 0', // All segments in playlist
        '-hls_segment_filename',
        path.join(outputDir, `${fileName}_%03d.ts`),

        // Audio Mapping (Map all audio streams)
        // We will map all input audio streams to output
        '-map 0:v:0', // Map first video stream
        '-map 0:a', // Map all audio streams

        // HLS Specifics for Multi-Audio
        // This is complex in standard HLS.
        // Simple HLS puts everything in TS files.
        // For distinct selectable tracks in players, we usually need master playlist with Variant Streams.
        // Fluent-ffmpeg simple HLS output might mux all audios into one TS which browsers might just play first or mix.
        // For true multi-track, we need detailed mapping or map each audio to a separate group.

        // "Elementary" implementation: Just encode all tracks as AAC.
        // Smart players like Video.js might detect them if they are in the TS container properly tagged.
        '-c:a aac',
        '-b:a 128k',

        // Subtitles (Hard to mux soft subs into HLS TS reliably for web).
        // We extract them separately.
      ])
      .output(path.join(outputDir, `${fileName}.m3u8`))
      .on('start', (cmd) => {
        logger.info('FFmpeg started');
      })
      .on('progress', () => {})
      .on('end', () => {
        logger.info('Transcoding finished');
        resolve(path.join(outputDir, `${fileName}.m3u8`));
      })
      .on('error', (err) => {
        logger.error('Transcoding error', err);
        reject(err);
      });

    const timer = setTimeout(() => {
      command.kill('SIGKILL');
      reject(new AppError('پردازش ویدیو بیش از حد طول کشید', 504));
    }, INGEST_TIMEOUT_MS);
    command.on('end', () => clearTimeout(timer));
    command.on('error', () => clearTimeout(timer));

    command.run();
  });
};

/**
 * 3. Extract Subtitles to WebVTT
 */
export const extractSubtitles = async (inputUrl, outputDir, fileName) => {
  // Probing to find subtitle streams first is recommended
  // For this simple implementation we assume we extract all
  // But ffmpeg extraction requires one command per output file usually

  // We'll use the probe data to iterate
  const info = await probeFile(inputUrl);
  const results = [];

  // Ensure output dir exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  for (const sub of info.subtitles) {
    const lang = sub.language;
    const index = sub.index;
    const outName = `${fileName}_sub_${index}_${String(lang).replace(/[^a-zA-Z0-9-]/g, '')}.vtt`;
    const outPath = path.join(outputDir, outName);

    await new Promise((resolve, reject) => {
      ffmpeg(inputUrl)
        .outputOptions([
          `-map 0:${index}`,
          '-c:s webvtt', // Convert to WebVTT
        ])
        .output(outPath)
        .on('end', resolve)
        .on('error', reject)
        .run();
    });

    results.push({
      lang,
      path: outPath, // Path relative or absolute as needed
      label: lang,
    });
  }

  return results;
};

/**
 * Master function to process movie
 */
export const processMovie = async (inputUrl, movieName) => {
  const safeName = sanitizeIngestName(movieName);
  await assertIngestUrl(inputUrl);
  const moviesRoot = path.join(process.cwd(), 'uploads', 'movies');
  const publicDir = path.join(moviesRoot, safeName);
  if (!publicDir.startsWith(moviesRoot + path.sep)) {
    throw new AppError('مسیر خروجی نامعتبر است', 400);
  }

  logger.info(`Starting ingest processing for ${safeName}`);
  await acquireIngestSlot();
  try {
    // 1. Transcode Video + Audio
    const playlistPath = await transcodeToHLS(inputUrl, publicDir, 'master');

    // 2. Extract Subtitles
    const subtitles = await extractSubtitles(inputUrl, publicDir, 'master');

    return {
      playlistUrl: `/uploads/movies/${safeName}/master.m3u8`,
      subtitles: subtitles.map((s) => ({
        ...s,
        url: `/uploads/movies/${safeName}/${path.basename(s.path)}`,
      })),
    };
  } catch (error) {
    logger.error('Ingest processing failed', error);
    throw error;
  } finally {
    releaseIngestSlot();
  }
};
