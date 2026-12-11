import { createServiceAxios } from '../../common/utils/outbound.js';

const http = createServiceAxios('opensubtitles');
import fs from 'fs';
import path from 'path';
import Movie from '../movies/models/movie.model.js';
import Episode from '../movies/models/episode.model.js';
import TVSeries from '../movies/models/tvSeries.model.js';
import AppError from '../../common/utils/AppError.js';
import crypto from 'crypto';
import logger from '../../common/utils/logger.js';

const OPENSUBTITLES_API_URL = 'https://api.opensubtitles.com/api/v1';

/**
 * Service to handle subtitle operations
 */

export const uploadSubtitle = async (file) => {
  const uploadDir = path.join(process.cwd(), 'uploads/subtitles');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  // Extension allowlist + random filename (audit H10): the stored file
  // is served from /uploads, so an attacker-chosen .html/.svg must
  // never survive.
  const ext = path.extname(file.originalname).toLowerCase();
  if (!['.srt', '.vtt', '.ass'].includes(ext)) {
    fs.unlinkSync(file.path);
    throw new AppError('Only .srt, .vtt or .ass subtitle files are allowed', 400);
  }
  const filename = `sub_${crypto.randomBytes(16).toString('hex')}${ext}`;
  const targetPath = path.join(uploadDir, filename);

  fs.renameSync(file.path, targetPath);

  return {
    filename,
    url: `/uploads/subtitles/${filename}`,
  };
};

export const searchSubtitles = async ({
  query,
  tmdb_id,
  season_number,
  episode_number,
  language = 'fa',
}) => {
  const API_KEY = process.env.OPENSUBTITLES_API_KEY;
  const USER_AGENT = process.env.OPENSUBTITLES_USER_AGENT || 'irflix v1.0';

  if (!API_KEY) {
    throw new AppError('OpenSubtitles API Key is missing. Check .env', 500);
  }

  try {
    const params = {
      languages: language,
    };

    if (tmdb_id) params.tmdb_id = tmdb_id;
    if (query) params.query = query;
    if (season_number) params.season_number = season_number;
    if (episode_number) params.episode_number = episode_number;

    const response = await http.get(`${OPENSUBTITLES_API_URL}/subtitles`, {
      params,
      headers: {
        'Api-Key': API_KEY,
        'User-Agent': USER_AGENT,
      },
    });

    return response.data.data;
  } catch (error) {
    logger.error(
      'OpenSubtitles Search Error:',
      error?.response?.data || error.message
    );
    // Don't throw 500 immediately, maybe return empty list if 404
    if (error?.response?.status === 404) return [];
    throw new AppError('Failed to search subtitles', 500);
  }
};

export const downloadSubtitle = async (fileId, fileName, folderPath) => {
  const API_KEY = process.env.OPENSUBTITLES_API_KEY;
  const USER_AGENT = process.env.OPENSUBTITLES_USER_AGENT || 'irflix v1.0';

  if (!API_KEY) {
    throw new AppError('OpenSubtitles API Key is missing', 500);
  }

  try {
    // 1. Get Download Link
    const linkResponse = await http.post(
      `${OPENSUBTITLES_API_URL}/download`,
      {
        file_id: fileId,
      },
      {
        headers: {
          'Api-Key': API_KEY,
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
      }
    );

    const downloadUrl = linkResponse.data.link;
    if (!downloadUrl) throw new Error('No download URL returned');

    // 2. Download the file content
    const fileResponse = await http.get(downloadUrl, {
      responseType: 'arraybuffer',
    });

    // 3. Ensure directory exists
    // Fix: Remove 'public' to match server serving path
    const fullFolderPath = path.join(process.cwd(), folderPath);
    if (!fs.existsSync(fullFolderPath)) {
      fs.mkdirSync(fullFolderPath, { recursive: true });
    }

    const finalFileName = `${fileName}_${fileId}.srt`;
    const filePath = path.join(fullFolderPath, finalFileName);

    fs.writeFileSync(filePath, fileResponse.data);

    return {
      filename: finalFileName,
      path: `/${folderPath}/${finalFileName}`.replace(/\\/g, '/'),
      original_url: downloadUrl,
    };
  } catch (error) {
    logger.error(
      'Subtitle Download Error:',
      error?.response?.data || error.message
    );
    throw new AppError('Failed to download subtitle', 500);
  }
};

export const autoMatchMovieSubtitles = async (movieId, language = 'fa') => {
  const movie = await Movie.findById(movieId);
  if (!movie) throw new AppError('Movie not found', 404);

  let searchParams = { language };
  if (movie.tmdb_id) {
    searchParams.tmdb_id = movie.tmdb_id;
  } else {
    searchParams.query = movie.original_title || movie.title;
  }

  const subtitles = await searchSubtitles(searchParams);

  // Take top 3 best matching
  const bestMatches = subtitles.slice(0, 3);
  const savedSubtitles = [];

  for (const sub of bestMatches) {
    const fileId = sub.attributes.files[0].file_id;
    // const fileName = sub.attributes.files[0].file_name;

    // Download
    const saved = await downloadSubtitle(
      fileId,
      `movie_${movie._id}`,
      'uploads/subtitles'
    );

    // Verify it's actually the requested language (OpenSubtitles sometimes returns others if nothing found)
    const subLang = sub.attributes.language.toLowerCase();
    if (
      language === 'fa' &&
      subLang !== 'fa' &&
      subLang !== 'per' &&
      subLang !== 'persian'
    ) {
      logger.info(`Skipping non-persian result: ${subLang}`);
      continue;
    }

    savedSubtitles.push({
      lang: language,
      url: saved.path,
      label: `${sub.attributes.language.toUpperCase()} (Auto)`,
      is_default: savedSubtitles.length === 0,
    });
  }

  // Append to existing
  if (savedSubtitles.length > 0) {
    movie.subtitles = [...(movie.subtitles || []), ...savedSubtitles];
    await movie.save();
  }

  return savedSubtitles;
};

export const autoMatchSeasonSubtitles = async (
  seriesId,
  seasonNumber,
  language = 'fa'
) => {
  // Check Series
  const series = await TVSeries.findById(seriesId);
  if (!series) throw new AppError('Series not found', 404);

  // Find all episodes
  const episodes = await Episode.find({
    series_ref: seriesId,
    season_number: seasonNumber,
  });

  if (!episodes.length)
    throw new AppError('No episodes found for this season', 404);

  const results = [];

  for (const episode of episodes) {
    try {
      const searchParams = {
        language,
        season_number: seasonNumber,
        episode_number: episode.episode_number,
      };

      // Prefer Series TMDB ID + S/E
      if (series.tmdb_id) {
        searchParams.tmdb_id = series.tmdb_id;
      } else if (episode.tmdb_id) {
        searchParams.tmdb_id = episode.tmdb_id;
      } else {
        searchParams.query = series.original_name || series.name;
      }

      // Search
      const subtitles = await searchSubtitles(searchParams);

      if (subtitles.length > 0) {
        // Pick Best Match (Download only 1 to save API quota and storage for bulk)
        const bestMatch = subtitles[0];
        const subLang = bestMatch.attributes.language.toLowerCase();

        if (
          language === 'fa' &&
          subLang !== 'fa' &&
          subLang !== 'per' &&
          subLang !== 'persian'
        ) {
          logger.info(
            `Skipping non-persian result for ep ${episode.episode_number}: ${subLang}`
          );
          results.push({
            episode: episode.episode_number,
            status: 'not_found',
          });
          continue;
        }

        const fileId = bestMatch.attributes.files[0].file_id;

        const saved = await downloadSubtitle(
          fileId,
          `ep_${episode._id}`,
          'uploads/subtitles'
        );

        // Update Episode
        episode.subtitles = [
          ...(episode.subtitles || []),
          {
            lang: language,
            url: saved.path,
            label: `${bestMatch.attributes.language.toUpperCase()} (Auto)`,
            is_default: !episode.subtitles || episode.subtitles.length === 0,
          },
        ];
        await episode.save();

        results.push({
          episode: episode.episode_number,
          status: 'success',
          subtitle: saved.path,
        });
      } else {
        results.push({ episode: episode.episode_number, status: 'not_found' });
      }
    } catch (e) {
      logger.error(`Failed for Ep ${episode.episode_number}`, e);
      results.push({
        episode: episode.episode_number,
        status: 'error',
        error: e.message,
      });
    }
  }

  return results;
};

export const bulkUploadSeasonSubtitles = async (
  seriesId,
  seasonNumber,
  files,
  language = 'fa'
) => {
  const series = await TVSeries.findById(seriesId);
  if (!series) throw new AppError('Series not found', 404);

  const episodes = await Episode.find({
    series_ref: seriesId,
    season_number: seasonNumber,
  });

  const results = [];
  const uploadDir = path.join(process.cwd(), 'uploads/subtitles');

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  for (const file of files) {
    try {
      const originalName = file.originalname;
      const ext = path.extname(originalName).toLowerCase();

      if (!['.srt', '.vtt', '.ass'].includes(ext)) {
        results.push({
          filename: originalName,
          status: 'skipped',
          reason: 'Invalid extension',
        });
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
        continue;
      }

      // Parse Episode Number: S01E05
      let episodeNum = null;
      const sxeMatch = originalName.match(/[sS](\d+)[eE](\d+)/);
      if (sxeMatch && parseInt(sxeMatch[1]) === seasonNumber) {
        episodeNum = parseInt(sxeMatch[2]);
      } else {
        // Try 1x05
        const xMatch = originalName.match(/(\d+)x(\d+)/);
        if (xMatch && parseInt(xMatch[1]) === seasonNumber) {
          episodeNum = parseInt(xMatch[2]);
        }
      }

      // Parse Quality
      let quality = 'Unknown';
      if (originalName.match(/480p/i)) quality = '480p';
      else if (originalName.match(/720p/i)) quality = '720p';
      else if (originalName.match(/1080p/i)) quality = '1080p';
      else if (originalName.match(/4k|2160p/i)) quality = '4k';

      if (episodeNum !== null) {
        const episode = episodes.find((e) => e.episode_number === episodeNum);
        if (episode) {
          const newFilename = `ep_${
            episode._id
          }_${Date.now()}_${quality}${ext}`;
          const newPath = path.join(uploadDir, newFilename);

          fs.renameSync(file.path, newPath);

          const subtitleEntry = {
            lang: language,
            url: `/uploads/subtitles/${newFilename}`,
            label:
              quality !== 'Unknown'
                ? `${language.toUpperCase()} (${quality})`
                : language.toUpperCase(),
            quality: quality,
            is_default: !episode.subtitles || episode.subtitles.length === 0,
          };

          episode.subtitles = [...(episode.subtitles || []), subtitleEntry];
          await episode.save();

          results.push({
            filename: originalName,
            status: 'success',
            episode: episodeNum,
            quality,
          });
        } else {
          results.push({
            filename: originalName,
            status: 'skipped',
            reason: `Episode ${episodeNum} not found in DB`,
          });
          if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
        }
      } else {
        results.push({
          filename: originalName,
          status: 'skipped',
          reason: 'Could not detect episode number or season mismatch',
        });
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      }
    } catch (err) {
      logger.error(err);
      results.push({
        filename: file.originalname,
        status: 'error',
        error: err.message,
      });
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    }
  }
  return results;
};
