import { createServiceAxios } from '../../common/utils/outbound.js';
import AppError from '../../common/utils/AppError.js';
import aiService from '../../common/services/ai.service.js';
import logger from '../../common/utils/logger.js';

// Person biography + photo lookup for the admin person form.
// Search TMDB by name (transliterating Persian names via AI first),
// let the admin pick among homonyms, then return a Persian biography
// (AI-translated TMDB bio, or AI-written from verified facts when TMDB
// has none) plus the profile photo. Nothing is saved here; the admin
// reviews the filled form fields before saving.

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';
const PERSIAN_SCRIPT = /[\u0600-\u06FF]/;

const defaultDeps = () => ({
  http: createServiceAxios('tmdb'),
  baseUrl: (process.env.TMDB_BASE_URL || 'https://api.themoviedb.org/3')
    .replace(/\/$/, ''),
  apiKey: process.env.TMDB_API_KEY,
  ai: aiService,
});

function requireTmdb(deps) {
  if (!deps.apiKey) {
    throw new AppError(
      'کلید TMDB تنظیم نشده است (TMDB_API_KEY در backend/.env)',
      503
    );
  }
}

async function tmdbGet(deps, path, params = {}) {
  try {
    const { data } = await deps.http.get(`${deps.baseUrl}${path}`, {
      params: { api_key: deps.apiKey, ...params },
    });
    return data;
  } catch (error) {
    if (error.response?.status === 404) {
      throw new AppError('شخص در TMDB پیدا نشد', 404);
    }
    logger.warn(`TMDB person lookup failed: ${error.message}`);
    throw new AppError(
      'ارتباط با TMDB برقرار نشد؛ اتصال اینترنت یا پروکسی را بررسی کنید',
      502
    );
  }
}

const profileUrl = (path) => (path ? `${TMDB_IMAGE_BASE}${path}` : null);

function mapCandidate(p) {
  return {
    tmdbId: p.id,
    name: p.name || '',
    originalName: p.original_name || p.name || '',
    knownForDepartment: p.known_for_department || '',
    popularity: p.popularity ?? 0,
    profileUrl: profileUrl(p.profile_path),
    knownForTitles: (p.known_for || [])
      .map((k) => k.title || k.name)
      .filter(Boolean)
      .slice(0, 3),
  };
}

/**
 * Search TMDB people by name. Persian queries are transliterated via
 * AI first (TMDB does not match Persian names); the original query is
 * always tried too. Returns at most 10 candidates by popularity.
 */
export async function searchPersons(query, deps = defaultDeps()) {
  const q = (query || '').trim();
  if (q.length < 2 || q.length > 100) {
    throw new AppError('نام جستجو باید بین ۲ تا ۱۰۰ نویسه باشد', 400);
  }
  requireTmdb(deps);

  const queries = [q];
  if (PERSIAN_SCRIPT.test(q)) {
    const latin = await deps.ai.latinName(q).catch(() => null);
    if (latin && latin.toLowerCase() !== q.toLowerCase()) {
      queries.unshift(latin);
    }
  }

  const byId = new Map();
  for (const queryText of queries) {
    const data = await tmdbGet(deps, '/search/person', {
      query: queryText,
      language: 'en-US',
      page: 1,
      include_adult: false,
    });
    for (const p of data.results || []) {
      if (!byId.has(p.id)) byId.set(p.id, mapCandidate(p));
    }
    if (byId.size > 0 && queryText !== q) break; // transliteration hit
  }

  return [...byId.values()]
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 10);
}

/**
 * Fetch one person's details and build the Persian biography.
 * AI failure never fails the request: the English TMDB bio is returned
 * with warning:'ai_failed' (or biography '' + warning when TMDB has
 * no bio and generation failed).
 */
export async function getPersonBio(tmdbId, deps = defaultDeps()) {
  const id = Number(tmdbId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('شناسه شخص نامعتبر است', 400);
  }
  requireTmdb(deps);

  const en = await tmdbGet(deps, `/person/${id}`, { language: 'en-US' });
  // Persian details are a bonus (fa bio is rare); ignore failures.
  const fa = await tmdbGet(deps, `/person/${id}`, { language: 'fa-IR' })
    .catch(() => null);

  const knownForTitles = await tmdbGet(deps, `/person/${id}/combined_credits`, {
    language: 'en-US',
  })
    .then((credits) =>
      [...(credits.cast || []), ...(credits.crew || [])]
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
        .map((c) => c.title || c.name)
        .filter(Boolean)
        .filter((v, i, arr) => arr.indexOf(v) === i)
        .slice(0, 5)
    )
    .catch(() => []);

  const result = {
    tmdbId: en.id,
    name: en.name || '',
    originalName: en.original_name || en.name || '',
    profileUrl: profileUrl(en.profile_path),
    birthday: en.birthday || null,
    deathday: en.deathday || null,
    placeOfBirth: en.place_of_birth || '',
    department: en.known_for_department || '',
    knownForTitles,
    biography: '',
    generated: false,
    warning: null,
  };

  const faBio = (fa?.biography || '').trim();
  const enBio = (en.biography || '').trim();

  if (faBio && PERSIAN_SCRIPT.test(faBio)) {
    result.biography = faBio;
    return result;
  }

  if (enBio) {
    try {
      const translated = await deps.ai.translateToPersian(enBio);
      if (translated && translated.trim() && translated.trim() !== enBio) {
        result.biography = translated.trim();
        return result;
      }
      throw new Error('empty translation');
    } catch (error) {
      logger.warn(`Person bio translation failed: ${error.message}`);
      result.biography = enBio;
      result.warning = 'ai_failed';
      return result;
    }
  }

  // No TMDB biography: AI writes one from verified facts only.
  const generated = await deps.ai
    .generatePersianBiography({
      name: result.originalName,
      department: result.department,
      birthday: result.birthday,
      deathday: result.deathday,
      placeOfBirth: result.placeOfBirth,
      knownForTitles,
    })
    .catch(() => null);
  if (generated) {
    result.biography = generated;
    result.generated = true;
  } else {
    result.warning = 'ai_failed';
  }
  return result;
}
