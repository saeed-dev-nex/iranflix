import * as SubtitleService from './subtitle.service.js';
import AppError from '../../common/utils/AppError.js';
import logger from '../../common/utils/logger.js';

export const searchSubtitles = async (req, res, next) => {
  try {
    const { query, tmdb_id, season_number, episode_number, language } =
      req.query;
    const results = await SubtitleService.searchSubtitles({
      query,
      tmdb_id,
      season_number,
      episode_number,
      language,
    });
    res.status(200).json({ status: 'success', results });
  } catch (error) {
    next(error);
  }
};

export const uploadSubtitle = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Please upload a file', 400);
    }
    const result = await SubtitleService.uploadSubtitle(req.file);
    res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    next(error);
  }
};

export const autoMatchMovie = async (req, res, next) => {
  try {
    const { movieId } = req.params;
    const { language } = req.body; // option to specify language
    const results = await SubtitleService.autoMatchMovieSubtitles(
      movieId,
      language
    );
    res.status(200).json({ status: 'success', data: results });
  } catch (error) {
    next(error);
  }
};

export const autoMatchSeason = async (req, res, next) => {
  try {
    const { seriesId, seasonNumber } = req.params;
    logger.info(
      `Auto matching for Series: ${seriesId}, Season: ${seasonNumber}`
    );
    const { language } = req.body;

    const results = await SubtitleService.autoMatchSeasonSubtitles(
      seriesId,
      parseInt(seasonNumber),
      language
    );
    res.status(200).json({ status: 'success', data: results });
  } catch (error) {
    next(error);
  }
};

export const bulkUploadSeasonSubtitles = async (req, res, next) => {
  try {
    const { seriesId, seasonNumber } = req.params;
    const files = req.files;
    const { language } = req.body;

    const results = await SubtitleService.bulkUploadSeasonSubtitles(
      seriesId,
      parseInt(seasonNumber),
      files,
      language
    );

    res.status(200).json({ status: 'success', data: results });
  } catch (error) {
    next(error);
  }
};
