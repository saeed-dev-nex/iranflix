import Groq from 'groq-sdk';
import logger from '../utils/logger.js';
import { createServiceFetch } from '../utils/outbound.js';

class AIService {
  constructor() {
    this.apiKey = process.env.GROQ_API_KEY;
    this.baseURL = process.env.GROQ_BASE_URL; // Support custom base URL for proxies
    // The API key is sent to this host: refuse plaintext/non-URL values
    // so a misconfiguration can't leak it over http (audit M10).
    if (this.baseURL) {
      try {
        if (new URL(this.baseURL).protocol !== 'https:') throw new Error();
      } catch {
        logger.warn('GROQ_BASE_URL must be an https URL; ignoring it.');
        this.baseURL = undefined;
      }
    }
    this.modelName = 'llama-3.1-8b-instant';

    if (!this.apiKey) {
      logger.warn('⚠️ GROQ_API_KEY is not set. AI features will not work.');
    } else {
      const config = { apiKey: this.apiKey, fetch: createServiceFetch('groq') };
      if (this.baseURL) {
        config.baseURL = this.baseURL;
      }
      this.groq = new Groq(config);
    }
  }

  /**
   * Translate text to Persian
   * @param {string} text - Text to translate
   * @returns {Promise<string>} - Translated text
   */
  async translateToPersian(text) {
    if (!this.apiKey || !this.groq) return text;
    if (!text || text.trim().length === 0) return '';

    try {
      const completion = await this.groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `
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
          },
          {
            role: 'user',
            content: `Translate this text:\n\n"${text}"`,
          },
        ],
        model: this.modelName,
        temperature: 0.3,
        response_format: { type: 'json_object' },
      });

      const translatedText = completion.choices[0]?.message?.content;

      try {
        const json = JSON.parse(translatedText);
        return json.persian_text ? json.persian_text.trim() : text;
      } catch (e) {
        logger.warn('JSON Parse error in translation:', e);
        return translatedText ? translatedText.trim() : text;
      }
    } catch (error) {
      if (error?.status === 403 || error?.message?.includes('403')) {
        logger.error(
          '❌ AI Translation Restricted (403): Access denied by Groq. If you are in a restricted region (e.g. Iran), please enable a VPN or use a proxy.'
        );
      } else {
        logger.error('AI Translation Error (Groq):', error.message);
      }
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
    if (!this.apiKey || !this.groq) return name;
    if (!name) return '';

    try {
      const completion = await this.groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `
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
          },
          {
            role: 'user',
            content: `Transliterate this name: "${name}"`,
          },
        ],
        model: this.modelName,
        temperature: 0.3,
        response_format: { type: 'json_object' },
      });

      const translatedText = completion.choices[0]?.message?.content;

      try {
        const json = JSON.parse(translatedText);
        return json.persian_name ? json.persian_name.trim() : name;
      } catch (e) {
        logger.warn('JSON Parse error in name generation:', e);
        return translatedText ? translatedText.trim() : name;
      }
    } catch (error) {
      if (error?.status === 403 || error?.message?.includes('403')) {
        logger.error(
          '❌ AI Name Gen Restricted (403): Access denied. VPN required.'
        );
      } else {
        logger.error('AI Name Generation Error (Groq):', error.message);
      }
      return name;
    }
  }
  /**
   * Generate a Semantic User Persona based on preferences
   */
  async generateUserPersona(preferences, watchHistory = []) {
    if (!this.apiKey || !this.groq) return null;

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
      const completion = await this.groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: this.modelName,
        temperature: 0.7,
      });
      return completion.choices[0]?.message?.content?.trim();
    } catch (error) {
      logger.error('AI Persona Gen Error:', error.message);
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
    if (!this.apiKey || !this.groq || candidates.length === 0) return [];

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
      const completion = await this.groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content:
              'You are an expert movie recommender. Output strictly JSON.',
          },
          { role: 'user', content: prompt },
        ],
        model: this.modelName,
        temperature: 0.1,
        response_format: { type: 'json_object' },
      });

      const json = JSON.parse(completion.choices[0]?.message?.content);
      return json.ranked_ids || [];
    } catch (error) {
      logger.error('AI Ranking Error:', error.message);
      return candidates.slice(0, 10).map((c) => c._id); // Fallback: original order
    }
  }
}

export default new AIService();
