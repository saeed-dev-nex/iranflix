import logger from '../utils/logger.js';
import { createServiceFetch } from '../utils/outbound.js';

/**
 * AI features via Google Gemini (free AI Studio tier).
 *
 * Model defaults to the `gemini-flash-lite-latest` alias, which tracks
 * the current Flash-Lite model; override with GEMINI_MODEL. The free
 * tier is rate-limited (roughly 15 RPM / 500 RPD for Flash-Lite), so
 * every method degrades gracefully: on any failure (no key, quota,
 * region block, network) callers get the original text / null / the
 * original ranking order instead of an exception.
 *
 * Requests go through createServiceFetch('gemini') so the outbound
 * proxy/relay routing (OUTBOUND_PROXY_URL / SERVICE_RELAY_URL /
 * GEMINI_PROXY_URL / GEMINI_RELAY_URL) applies. The API key travels in
 * the `x-goog-api-key` header, never in the URL, and is never logged.
 */
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-flash-lite-latest';
const REQUEST_TIMEOUT_MS = 30000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class AIService {
  /**
   * @param {object} [options]
   * @param {string} [options.apiKey] defaults to GEMINI_API_KEY env
   * @param {string} [options.model] defaults to GEMINI_MODEL env
   * @param {Function} [options.fetchImpl] injectable fetch (tests)
   * @param {number} [options.retryDelayMs] backoff before the single retry
   */
  constructor(options = {}) {
    this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
    const model = (options.model ?? process.env.GEMINI_MODEL ?? DEFAULT_MODEL)
      .toString()
      .trim()
      .replace(/^models\//, '');
    this.modelName = model || DEFAULT_MODEL;
    this.fetchImpl = options.fetchImpl || null;
    this.retryDelayMs = options.retryDelayMs ?? 2000;

    if (!this.apiKey) {
      logger.warn(
        '⚠️ GEMINI_API_KEY is not set. AI features will not work. ' +
          'Get a free key at https://aistudio.google.com/apikey'
      );
    }
  }

  get fetch() {
    if (!this.fetchImpl) {
      this.fetchImpl = createServiceFetch('gemini');
    }
    return this.fetchImpl;
  }

  /**
   * Single generateContent call. Returns the model's text output.
   * Throws an Error with `.status` set on HTTP failure.
   */
  async #generateOnce({ system, user, temperature, json }) {
    const body = {
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    };
    if (system) {
      body.systemInstruction = { parts: [{ text: system }] };
    }

    const response = await this.fetch(
      `${GEMINI_API_BASE}/models/${encodeURIComponent(this.modelName)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );

    const raw = await response.text();
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const detail =
        data?.error?.message || raw?.slice(0, 200) || response.statusText;
      const error = new Error(`Gemini API ${response.status}: ${detail}`);
      error.status = response.status;
      throw error;
    }

    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((part) => part?.text || '')
      .join('');
    if (!text) {
      const reason = data?.promptFeedback?.blockReason;
      throw new Error(
        reason
          ? `Gemini returned no content (blocked: ${reason})`
          : 'Gemini returned no content'
      );
    }
    return text;
  }

  /** generateContent with one retry on transient 429/503 (free-tier quota). */
  async #generate(args) {
    try {
      return await this.#generateOnce(args);
    } catch (error) {
      if (error?.status === 429 || error?.status === 503) {
        await sleep(this.retryDelayMs);
        return this.#generateOnce(args);
      }
      throw error;
    }
  }

  #logError(context, error) {
    if (error?.status === 403) {
      logger.error(
        `❌ ${context} Restricted (403): Access denied by Gemini. ` +
          'If you are in a restricted region (e.g. Iran), enable a VPN or ' +
          'configure the outbound proxy/relay (see docs/PROXY_SIMPLE_FA.md); ' +
          'also check the API key restrictions in AI Studio.'
      );
    } else {
      logger.error(`${context} Error (Gemini):`, error.message);
    }
  }

  /**
   * Translate text to Persian
   * @param {string} text - Text to translate
   * @returns {Promise<string>} - Translated text
   */
  async translateToPersian(text) {
    if (!this.apiKey) return text;
    if (!text || text.trim().length === 0) return '';

    try {
      const translatedText = await this.#generate({
        system: `
            Role: You are a professional translator for a movie database.
            Task: Translate the following English biography/synopsis into fluent, engaging Persian (Farsi).

            Strict Directives:
            1. NO WEB SEARCH: Do NOT use external tools or search the internet. Translate ONLY the text provided below.
            2. NO FACTS ADDITION: Do not add extra biographical details that are not in the source text.
            3. TONE: Professional, suitable for a streaming platform (VOD).
            4. PROPER NOUNS: Transliterate names phonetically (e.g. "Paris" -> "پاریس").
            5. OUTPUT FORMAT: strict JSON object with a single key "persian_text".

            Example Output: {"persian_text": "خلاصه داستان..."}
            `,
        user: `Translate this text:\n\n"${text}"`,
        temperature: 0.3,
        json: true,
      });

      try {
        const json = JSON.parse(translatedText);
        return typeof json.persian_text === 'string' && json.persian_text.trim()
          ? json.persian_text.trim()
          : text;
      } catch (e) {
        logger.warn('JSON Parse error in translation:', e);
        return translatedText ? translatedText.trim() : text;
      }
    } catch (error) {
      this.#logError('AI Translation', error);
      // Fallback to original text on error
      return text;
    }
  }

  /**
   * Generate Persian Name for Actor
   * @param {string} name - English name
   * @returns {Promise<string>} - Persian name
   */
  async generatePersianName(name) {
    if (!this.apiKey) return name;
    if (!name) return '';

    try {
      const translatedText = await this.#generate({
        system: `
            Role: You are a strict transliteration tool.
            Task: Output ONLY the Persian (Farsi) transliteration of the input name.

            Rules:
            1. NO BIO/FACTS: Do not provide any information about the person.
            2. NO EXPLANATIONS: Do not say "Translation: " or "Here is...".
            3. NO EXTRA TEXT: Return purely the Persian characters for the name.
            4. PHONETIC ACCURACY: Transliterate based on pronunciation (e.g. "James" -> "جیمز").
            5. OUTPUT FORMAT: JSON with key "persian_name".

            Example Input: "Daniel Gillies"
            Example Output: {"persian_name": "دنیل گیلیز"}
            `,
        user: `Transliterate this name: "${name}"`,
        temperature: 0.3,
        json: true,
      });

      try {
        const json = JSON.parse(translatedText);
        return typeof json.persian_name === 'string' && json.persian_name.trim()
          ? json.persian_name.trim()
          : name;
      } catch (e) {
        logger.warn('JSON Parse error in name generation:', e);
        return translatedText ? translatedText.trim() : name;
      }
    } catch (error) {
      this.#logError('AI Name Generation', error);
      return name;
    }
  }

  /**
   * Generate a Semantic User Persona based on preferences
   */
  async generateUserPersona(preferences, watchHistory = []) {
    if (!this.apiKey) return null;

    const genres = preferences?.genres || [];
    const actors = preferences?.likedActors || [];
    const watchedTitles = watchHistory
      .map((w) => w.contentId?.title || w.contentId?.name || w.title || '')
      .filter(Boolean);

    const prompt = `
      Analyze this user's taste profile:
      - Favorite Genres: ${genres.join(', ')}
      - Liked Actors: ${actors.join(', ')}
      - Recently Watched (Titles): ${watchedTitles.join(', ')}

      Task: Create a concise "User Persona" description (max 2 sentences) describing their specific taste in movies (mood, themes, style).
      Example Output: "The user enjoys dark, psychological thrillers with complex female leads and stylized violence, often featuring Leonardo DiCaprio."
    `;

    try {
      const text = await this.#generate({
        user: prompt,
        temperature: 0.7,
        json: false,
      });
      return text.trim() || null;
    } catch (error) {
      this.#logError('AI Persona Generation', error);
      return null;
    }
  }

  /**
   * Rank candidate movies based on User Persona
   * @param {string} persona - The user persona description
   * @param {Array} candidates - Array of movie objects { _id, title, overview, genres }
   * @returns {Promise<Array>} - Ordered list of Movie IDs
   */
  async rankContent(persona, candidates) {
    if (!candidates || candidates.length === 0) return [];
    // No key: keep the caller's original (DB-score) order.
    if (!this.apiKey) return candidates.slice(0, 10).map((c) => c._id);

    // Limit candidates to save tokens (e.g., send simplified objects)
    const simplifiedCandidates = candidates.map((m, idx) => ({
      id: m._id,
      index: idx,
      title: m.title,
      genres: m.genres,
      overview: m.overview ? m.overview.substring(0, 100) : '',
    }));

    const prompt = `
      User Persona: "${persona}"

      Task: Rank the following movie candidates from Best Match to Least Match for this user.
      Return a JSON object with a key "ranked_ids" containing an array of the movie IDs in order.

      Candidates:
      ${JSON.stringify(simplifiedCandidates)}
    `;

    try {
      const text = await this.#generate({
        system: 'You are an expert movie recommender. Output strictly JSON.',
        user: prompt,
        temperature: 0.1,
        json: true,
      });

      const json = JSON.parse(text);
      return Array.isArray(json.ranked_ids) ? json.ranked_ids : [];
    } catch (error) {
      this.#logError('AI Ranking', error);
      return candidates.slice(0, 10).map((c) => c._id); // Fallback: original order
    }
  }
}

export default new AIService();
