import { createServiceAxios } from '../../common/utils/outbound.js';
import AppError from '../../common/utils/AppError.js';
import imageService from '../../common/services/image.service.js';
import aiService from '../../common/services/ai.service.js';

// Import Normalized Models
import Person from './models/person.model.js';
import Genre from '../genres/genre.model.js';
import Company from './models/Company.model.js';

// series models
import TVSeries from './models/tvSeries.model.js';
import Episode from './models/episode.model.js';
import slugify from 'slugify';
import logger from '../../common/utils/logger.js';
import { round1 } from '../../common/utils/roundRating.js';

class TmdbService {
  constructor() {
    this.baseUrl = process.env.TMDB_BASE_URL;
    this.http = createServiceAxios('tmdb');
    this.apiKey = process.env.TMDB_API_KEY;

    // ⭐️ تنظیمات زبان‌ها
    this.langEn = 'en-US'; // برای بازیگران و اطلاعات فنی
    this.langFa = 'fa-IR'; // برای عنوان و خلاصه داستان فیلم

    // Cloudinary Folders
    this.FOLDERS = {
      MOVIES_POSTER: 'irflix/movies/posters',
      MOVIES_BACKDROP: 'irflix/movies/backdrops',
      PEOPLE: 'irflix/people',
      COMPANIES: 'irflix/companies',
      SERIES_POSTER: 'irflix/series/posters',
      SERIES_BACKDROP: 'irflix/series/backdrops',
    };
  }

  /**
   * دریافت جزئیات شخص (بیوگرافی)
   * ⭐️ همیشه انگلیسی درخواست می‌دهیم (طبق خواسته شما)
   */
  async _fetchPersonDetails(personId) {
    try {
      const response = await this.http.get(`${this.baseUrl}/person/${personId}`, {
        params: {
          api_key: this.apiKey,
          language: this.langEn, // Force English
        },
      });
      return response.data;
    } catch (error) {
      logger.warn(`⚠️ Could not fetch details for person ID ${personId}`);
      return null;
    }
  }

  /**
   * درخواست عمومی به TMDB
   */
  async _fetchFromTMDB(endpoint, params = {}) {
    try {
      const response = await this.http.get(`${this.baseUrl}${endpoint}`, {
        params: {
          api_key: this.apiKey,
          ...params,
        },
      });
      return response.data;
    } catch (error) {
      if (error.response && error.response.status === 404) {
        throw new AppError('Resource not found on TMDB', 404);
      }
      throw new AppError(`TMDB API Error: ${error.message}`, 500);
    }
  }

  /**
   * Search TMDB for Movies or Series
   */
  async search(query, type = 'movie') {
    const endpoint = type === 'movie' ? '/search/movie' : '/search/tv';
    const response = await this._fetchFromTMDB(endpoint, {
      query,
      language: this.langFa, // Search in Farsi first
      page: 1,
    });

    // If no results in Farsi, try English
    if (response.results.length === 0) {
      const responseEn = await this._fetchFromTMDB(endpoint, {
        query,
        language: this.langEn,
        page: 1,
      });
      return responseEn.results;
    }

    return response.results;
  }

  // --- Helpers (Genre, Company, Slug) ---

  async _processGenres(genresData) {
    if (!genresData) return [];
    const genreIds = [];
    for (const g of genresData) {
      // ژانرها را انگلیسی ذخیره می‌کنیم (یا اگر فارسی می‌خواهید langFa استفاده کنید)
      const slug = slugify(g.name, { lower: true, strict: true });
      const genre = await Genre.findOneAndUpdate(
        { tmdb_id: g.id },
        { tmdb_id: g.id, name: g.name, slug: slug },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      genreIds.push(genre._id);
    }
    return genreIds;
  }

  async _processCompanies(companiesData) {
    if (!companiesData) return [];
    const validCompanies = companiesData;

    const companyIds = await Promise.all(
      validCompanies.map(async (c) => {
        let logoUrl = c.logo_path;
        const exists = await Company.findOne({ tmdb_id: c.id });
        if (!exists) {
          logoUrl = await imageService.uploadFromUrl(
            c.logo_path,
            this.FOLDERS.COMPANIES
          );
        } else if (exists.logo_path) {
          logoUrl = exists.logo_path;
        }
        const company = await Company.findOneAndUpdate(
          { tmdb_id: c.id },
          {
            tmdb_id: c.id,
            name: c.name,
            logo_path: logoUrl,
            origin_country: c.origin_country,
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        return company._id;
      })
    );
    return companyIds;
  }

  _generateSlug(title) {
    return slugify(title, { lower: true, strict: true });
  }

  // --- Process People (Updated logic) ---
  async _processPeople(peopleData, type = 'cast', autoTranslate = false) {
    if (!peopleData) return [];
    const limit = type === 'cast' ? 50 : 5;
    const selectedPeople = peopleData.slice(0, limit);

    const processedRefs = [];
    const chunkSize = 5; // Process 5 items at a time to prevent rate limiting

    for (let i = 0; i < selectedPeople.length; i += chunkSize) {
      const chunk = selectedPeople.slice(i, i + chunkSize);

      const chunkResults = await Promise.all(
        chunk.map(async (p) => {
          let person = await Person.findOne({ tmdb_id: p.id });

          if (!person) {
            // دریافت بیوگرافی به انگلیسی
            const fullDetails = await this._fetchPersonDetails(p.id);
            const personData = fullDetails || p;

            const profileUrl = await imageService.uploadFromUrl(
              personData.profile_path,
              this.FOLDERS.PEOPLE
            );

            person = await Person.findOneAndUpdate(
              { tmdb_id: personData.id },
              {
                tmdb_id: personData.id,
                name: personData.name,
                original_name: personData.original_name,
                profile_path: profileUrl,
                known_for_department: personData.known_for_department,
                popularity: personData.popularity,
                gender: personData.gender,
                biography: personData.biography || '',
                birthday: personData.birthday || null,
                deathday: personData.deathday || null,
                place_of_birth: personData.place_of_birth || '',
              },
              { upsert: true, new: true, setDefaultsOnInsert: true }
            );

            // AI Translation for Person
            if (autoTranslate) {
              const updates = {};
              // Translate Bio if english
              if (person.biography && /^[A-Za-z]/.test(person.biography)) {
                updates.biography = await aiService.translateToPersian(
                  person.biography
                );
              }
              // Generate Persian Name if mostly english
              if (person.name && /^[A-Za-z]/.test(person.name)) {
                updates.name = await aiService.generatePersianName(person.name);
              }

              if (Object.keys(updates).length > 0) {
                person = await Person.findByIdAndUpdate(person._id, updates, {
                  new: true,
                });
              }
            }
          }

          if (type === 'cast') {
            return {
              person: person._id,
              character: p.character,
              order: p.order,
            };
          } else {
            return { person: person._id, job: p.job, department: p.department };
          }
        })
      );

      processedRefs.push(...chunkResults);
    }

    return processedRefs;
  }

  /**
   * ⭐️ متد اصلی با استراتژی دو زبانه
   */
  async getMovieData(tmdbId, autoTranslate = false, onProgress = null) {
    if (onProgress)
      onProgress({
        percentage: 5,
        message: 'در حال دریافت اطلاعات از TMDB...',
      });
    logger.info(`🎬 Fetching data for TMDB ID: ${tmdbId} (Dual Language)...`);

    // 1. ارسال دو درخواست موازی
    const farsiRequest = this._fetchFromTMDB(`/movie/${tmdbId}`, {
      language: this.langFa,
    });

    const englishRequest = this._fetchFromTMDB(`/movie/${tmdbId}`, {
      language: this.langEn,
      append_to_response: 'credits,videos,images,keywords',
    });

    const [rawFa, rawEn] = await Promise.all([farsiRequest, englishRequest]);

    if (onProgress)
      onProgress({ percentage: 30, message: 'در حال آپلود تصاویر...' });
    logger.info('☁️ Uploading assets...');
    const [posterUrl, backdropUrl] = await Promise.all([
      imageService.uploadFromUrl(rawEn.poster_path, this.FOLDERS.MOVIES_POSTER),
      imageService.uploadFromUrl(
        rawEn.backdrop_path,
        this.FOLDERS.MOVIES_BACKDROP
      ),
    ]);

    const trailer = rawEn.videos?.results?.find(
      (vid) => vid.site === 'YouTube' && vid.type === 'Trailer'
    );
    const trailerUrl = trailer
      ? `https://www.youtube.com/watch?v=${trailer.key}`
      : null;

    if (onProgress)
      onProgress({
        percentage: 50,
        message: 'در حال پردازش روابط (بازیگران و ...)...',
      });
    logger.info('🔄 Processing relationships...');
    const [genreIds, castRefs, crewRefs, companyIds] = await Promise.all([
      this._processGenres(rawEn.genres),
      this._processPeople(rawEn.credits.cast, 'cast', autoTranslate),
      this._processPeople(rawEn.credits.crew, 'crew', autoTranslate),
      this._processCompanies(rawEn.production_companies),
    ]);

    if (onProgress)
      onProgress({ percentage: 80, message: 'در حال نهایی‌سازی و ترجمه...' });

    // ... rest of the logic ...
    const finalTitle =
      rawFa.title && rawFa.title.trim() !== '' ? rawFa.title : rawEn.title;
    const finalOverview =
      rawFa.overview && rawFa.overview.trim() !== ''
        ? rawFa.overview
        : rawEn.overview;
    const finalTagline =
      rawFa.tagline && rawFa.tagline.trim() !== ''
        ? rawFa.tagline
        : rawEn.tagline;

    if (autoTranslate) {
      if (!rawFa.overview || rawFa.overview.trim() === '') {
        const translatedOverview = await aiService.translateToPersian(
          rawEn.overview
        );
        if (translatedOverview)
          Object.assign(rawFa, { overview: translatedOverview });
      }
    }

    const aiOverview =
      autoTranslate && (!rawFa.overview || rawFa.overview.trim() === '')
        ? await aiService.translateToPersian(rawEn.overview)
        : rawFa.overview || rawEn.overview;

    const aiTitle =
      autoTranslate && (!rawFa.title || rawFa.title.trim() === '')
        ? await aiService.translateToPersian(rawEn.title)
        : rawFa.title || rawEn.title;

    const realFinalTitle = rawFa.title || aiTitle;
    const realFinalOverview = rawFa.overview || aiOverview;

    if (onProgress)
      onProgress({ percentage: 95, message: 'ذخیره در دیتابیس...' });

    return {
      tmdb_id: rawEn.id,
      imdb_id: rawEn.imdb_id,
      slug: this._generateSlug(rawEn.title),
      title: realFinalTitle,
      overview: realFinalOverview,
      tagline: finalTagline,
      original_title: rawEn.original_title,
      status: rawEn.status,
      release_date: rawEn.release_date,
      runtime: rawEn.runtime,
      adult: rawEn.adult,
      homepage: rawEn.homepage,
      vote_average: round1(rawEn.vote_average),
      vote_count: rawEn.vote_count,
      popularity: rawEn.popularity,
      budget: rawEn.budget,
      revenue: rawEn.revenue,
      poster_path: posterUrl,
      backdrop_path: backdropUrl,
      video_source: trailerUrl,
      genres: genreIds,
      cast: castRefs,
      crew: crewRefs,
      production_companies: companyIds,
      production_countries: rawEn.production_countries || [],
      spoken_languages: rawEn.spoken_languages || [],
      belongs_to_collection: rawEn.belongs_to_collection,
      is_active: true,
    };
  }

  // ... (keeping _fetchSeasonDetails and _processSeasonEpisodes as is) ...

  async _fetchSeasonDetails(seriesId, seasonNumber) {
    return this._fetchFromTMDB(`/tv/${seriesId}/season/${seasonNumber}`, {
      language: this.langEn,
    });
  }

  async _processSeasonEpisodes(seriesDbId, seasonData) {
    if (!seasonData.episodes) return;
    await Promise.all(
      seasonData.episodes.map(async (ep) => {
        const stillUrl = await imageService.uploadFromUrl(
          ep.still_path,
          this.FOLDERS.SERIES_BACKDROP
        );
        const guestStarsRef = await this._processPeople(ep.guest_stars, 'cast');
        await Episode.findOneAndUpdate(
          { tmdb_id: ep.id },
          {
            series_ref: seriesDbId,
            tmdb_id: ep.id,
            season_number: ep.season_number,
            episode_number: ep.episode_number,
            name: ep.name,
            overview: ep.overview,
            air_date: ep.air_date,
            runtime: ep.runtime,
            vote_average: round1(ep.vote_average),
            vote_count: ep.vote_count,
            still_path: stillUrl,
            guest_stars: guestStarsRef,
          },
          { upsert: true, new: true }
        );
      })
    );
  }

  async getSeriesData(tmdbId, autoTranslate = false, onProgress = null) {
    if (onProgress)
      onProgress({
        percentage: 5,
        message: 'در حال دریافت اطلاعات پایه سریال...',
      });
    logger.info(`📺 Fetching TV Series ID: ${tmdbId} (Dual Language)...`);

    const [rawFa, rawEn] = await Promise.all([
      this._fetchFromTMDB(`/tv/${tmdbId}`, { language: this.langFa }),
      this._fetchFromTMDB(`/tv/${tmdbId}`, {
        language: this.langEn,
        append_to_response: 'credits,images,keywords,videos',
      }),
    ]);

    if (onProgress)
      onProgress({ percentage: 15, message: 'در حال آپلود تصاویر...' });
    logger.info('☁️ Uploading Series Assets...');
    const [posterUrl, backdropUrl] = await Promise.all([
      imageService.uploadFromUrl(rawEn.poster_path, this.FOLDERS.SERIES_POSTER),
      imageService.uploadFromUrl(
        rawEn.backdrop_path,
        this.FOLDERS.SERIES_BACKDROP
      ),
    ]);

    const trailer = rawEn.videos?.results?.find(
      (vid) => vid.site === 'YouTube' && vid.type === 'Trailer'
    );
    const trailerUrl = trailer
      ? `https://www.youtube.com/watch?v=${trailer.key}`
      : null;

    if (onProgress)
      onProgress({ percentage: 25, message: 'پردازش بازیگران و عوامل...' });
    // 3. Process relationships
    const [genreIds, castRefs, companyIds] = await Promise.all([
      this._processGenres(rawEn.genres),
      this._processPeople(rawEn.credits.cast, 'cast', autoTranslate),
      this._processCompanies(rawEn.production_companies),
    ]);

    const createdByRefs = await this._processPeople(
      rawEn.created_by,
      'crew',
      autoTranslate
    );

    const finalName =
      rawFa.name && rawFa.name.trim() !== '' ? rawFa.name : rawEn.name;
    const finalOverview =
      rawFa.overview && rawFa.overview.trim() !== ''
        ? rawFa.overview
        : rawEn.overview;

    const aiOverview =
      autoTranslate && (!rawFa.overview || rawFa.overview.trim() === '')
        ? await aiService.translateToPersian(rawEn.overview)
        : finalOverview;

    const aiName =
      autoTranslate && (!rawFa.name || rawFa.name.trim() === '')
        ? await aiService.translateToPersian(rawEn.name)
        : finalName;

    const seasonsSummary = await Promise.all(
      rawEn.seasons
        .filter((s) => s.season_number !== 0)
        .map(async (s) => {
          const sPoster = await imageService.uploadFromUrl(
            s.poster_path,
            this.FOLDERS.SERIES_POSTER
          );
          return {
            season_number: s.season_number,
            episode_count: s.episode_count,
            air_date: s.air_date,
            name: s.name,
            overview: s.overview,
            poster_path: sPoster,
            vote_average: round1(s.vote_average),
          };
        })
    );

    const validSeasons = seasonsSummary.filter((s) => s.vote_average > 0);
    const calculatedVoteAverage = round1(
      validSeasons.length > 0
        ? validSeasons.reduce((acc, s) => acc + s.vote_average, 0) /
          validSeasons.length
        : rawEn.vote_average
    );

    const series = await TVSeries.findOneAndUpdate(
      { tmdb_id: rawEn.id },
      {
        tmdb_id: rawEn.id,
        slug: this._generateSlug(rawEn.name),
        name: aiName,
        original_name: rawEn.original_name,
        overview: aiOverview,
        status: rawEn.status,
        first_air_date: rawEn.first_air_date,
        last_air_date: rawEn.last_air_date,
        next_air_date: rawEn.next_episode_to_air
          ? rawEn.next_episode_to_air.air_date
          : null,
        number_of_episodes: rawEn.number_of_episodes,
        number_of_seasons: rawEn.number_of_seasons,
        vote_average: calculatedVoteAverage,
        poster_path: posterUrl,
        backdrop_path: backdropUrl,
        video_source: trailerUrl,
        genres: genreIds,
        production_companies: companyIds,
        production_countries: rawEn.production_countries || [],
        spoken_languages: rawEn.spoken_languages || [],
        cast: castRefs,
        created_by: createdByRefs,
        seasons: seasonsSummary,
        is_active: true,
      },
      { upsert: true, new: true }
    );

    if (onProgress)
      onProgress({
        percentage: 35,
        message: `دریافت اپیزودهای ${rawEn.number_of_seasons} فصل...`,
      });
    logger.info(
      `📥 Fetching Episodes for ${rawEn.number_of_seasons} Seasons...`
    );

    let processedSeasons = 0;
    const totalSeasons = rawEn.seasons.length;

    for (const season of rawEn.seasons) {
      if (season.season_number === 0) continue;

      if (onProgress) {
        const p = 35 + Math.round((processedSeasons / totalSeasons) * 60);
        onProgress({
          percentage: p,
          message: `دریافت فصل ${season.season_number}...`,
        });
      }
      logger.info(`   > Processing Season ${season.season_number}...`);
      const seasonDetails = await this._fetchSeasonDetails(
        tmdbId,
        season.season_number
      );
      await this._processSeasonEpisodes(series._id, seasonDetails);
      processedSeasons++;
    }

    if (onProgress) onProgress({ percentage: 100, message: 'تکمیل شد!' });

    return series;
  }
}

export default new TmdbService();
