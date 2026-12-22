import logger from '../utils/logger.js';
import { createServiceFetch } from '../utils/outbound.js';

/**
 * AI features via a failover chain of free providers.
 *
 * No single free tier is limitless: each has rate caps and some
 * geo-block certain networks (e.g. Gemini answers 400 "User location
 * is not supported" for some VPN exit IPs). So requests walk a chain
 * of providers and transparently move to the next one on any failure
 * (auth/geo block, quota, 5xx, network), with an in-memory circuit
 * breaker cooling a failed provider down instead of hammering it:
 *   401/403/geo-400/404 -> 30 min, 429 -> Retry-After or 10 min
 *   (capped at 6 h), 5xx/network/other -> 2 min.
 *
 * Providers (enabled only when configured; order overridable with
 * AI_PROVIDER_ORDER, default "ollama,groq,cloudflare,openrouter,gemini"):
 *   ollama     OLLAMA_BASE_URL (+ OLLAMA_MODEL, default qwen3:8b).
 *              Local/self-hosted, truly unlimited, no key, direct fetch
 *              (never routed through the outbound proxy/relay).
 *   groq       GROQ_API_KEY (+ GROQ_MODEL, default qwen/qwen3.8-27b).
 *              Free tier roughly 30 RPM / 1000 RPD / 200k tokens/day.
 *   cloudflare CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN
 *              (+ CLOUDFLARE_AI_MODEL, default llama-3.3-70b fp8 fast).
 *              Free tier 10k neurons/day.
 *   openrouter OPENROUTER_API_KEY (+ OPENROUTER_MODEL, default
 *              google/gemma-4-31b-it:free pinned for consistent Persian quality).
 *   gemini     GEMINI_API_KEY (+ GEMINI_MODEL, default
 *              gemini-flash-lite-latest). Free tier ~15 RPM / 500 RPD.
 *
 * Remote providers go through createServiceFetch(<name>) so the
 * outbound proxy/relay routing applies per provider
 * (<NAME>_PROXY_URL / <NAME>_RELAY_URL). API keys travel in headers,
 * never in URLs, and are never logged.
 *
 * Every method degrades gracefully: when no provider is configured or
 * all fail/cool down, callers get the original text / null / the
 * original ranking order instead of an exception.
 */
const REQUEST_TIMEOUT_MS = 30000;
const DEFAULT_ORDER = ['ollama', 'groq', 'cloudflare', 'openrouter', 'gemini'];
const COOLDOWN_AUTH_MS = 30 * 60 * 1000;
const COOLDOWN_RATE_MS = 10 * 60 * 1000;
const COOLDOWN_RATE_MAX_MS = 6 * 60 * 60 * 1000;
const COOLDOWN_TRANSIENT_MS = 2 * 60 * 1000;

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_DEFAULT_MODEL = 'gemini-flash-lite-latest';

/** Remove Qwen-style <think>...</think> reasoning blocks. */
export function stripThinkBlocks(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

/**
 * Parse a JSON string starting at text[start] (the opening quote),
 * tolerating truncation: when the string is unterminated, returns what
 * was accumulated up to the end, dropping a trailing partial escape.
 * Returns { value, next, terminated } or null when start is not a quote.
 */
function parseJsonStringLoose(text, start) {
  if (text[start] !== '"') return null;
  let value = '';
  let i = start + 1;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') return { value, next: i + 1, terminated: true };
    if (ch === '\\') {
      const esc = text[i + 1];
      if (esc === undefined) break; // trailing partial escape: drop it
      const simple = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
      if (esc in simple) {
        value += simple[esc];
        i += 2;
        continue;
      }
      if (esc === 'u') {
        const hex = text.slice(i + 2, i + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) break; // partial \u escape
        value += String.fromCharCode(parseInt(hex, 16));
        i += 6;
        continue;
      }
      // Unknown escape: keep the escaped char as-is.
      value += esc;
      i += 2;
      continue;
    }
    value += ch;
    i += 1;
  }
  return { value, next: i, terminated: false };
}

/** Index just past `"key"\s*:` in text, or -1. */
function jsonFieldValueStart(text, key) {
  const match = new RegExp(`"${key}"\\s*:`).exec(text);
  if (!match) return -1;
  let i = match.index + match[0].length;
  while (i < text.length && /\s/.test(text[i])) i += 1;
  return i;
}

/**
 * Salvage a string field from (possibly truncated) model JSON, e.g.
 * {"persian_text": "…cut off mid-string. Returns null when absent.
 */
export function salvageJsonStringField(text, key) {
  if (typeof text !== 'string') return null;
  const start = jsonFieldValueStart(text, key);
  if (start < 0) return null;
  const parsed = parseJsonStringLoose(text, start);
  return parsed ? parsed.value : null;
}

/**
 * Salvage a string-array field from (possibly truncated) model JSON.
 * Only complete (terminated) strings are kept, so a cut-off last id is
 * dropped rather than returned half-written. Null when none salvaged.
 */
export function salvageJsonStringArrayField(text, key) {
  if (typeof text !== 'string') return null;
  let i = jsonFieldValueStart(text, key);
  if (i < 0 || text[i] !== '[') return null;
  i += 1;
  const values = [];
  while (i < text.length) {
    while (i < text.length && /[\s,]/.test(text[i])) i += 1;
    if (text[i] === ']') break;
    const parsed = parseJsonStringLoose(text, i);
    if (!parsed || !parsed.terminated) break;
    values.push(parsed.value);
    i = parsed.next;
  }
  return values.length ? values : null;
}


/**
 * Count characters that must never appear in Persian output: Latin
 * letters and CJK scripts (Han, Hiragana, Katakana, Hangul). Weak free
 * models leak all of these into translations ("Nomi واتز", stray
 * Chinese characters), so output is validated against this.
 */
export function countForeignScriptChars(text) {
  if (typeof text !== 'string') return { latin: 0, cjk: 0, total: 0 };
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  const cjk = (
    text.match(/[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]/g) || []
  ).length;
  return { latin, cjk, total: latin + cjk };
}

/**
 * Extract the offending foreign tokens (Latin words, CJK runs) from dirty
 * output, deduplicated, so the repair prompt can name each one explicitly:
 * weak models ignore a generic "Persian only" instruction but respond to
 * an explicit list of words that must be transliterated, not dropped.
 */
export function extractForeignTokens(text) {
  if (typeof text !== 'string') return [];
  const tokens =
    text.match(
      /[A-Za-z]+(?:[.'’&-][A-Za-z0-9]+)*|[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]+/g
    ) || [];
  return [...new Set(tokens)].slice(0, 40);
}

/** Convert Latin / Arabic-Indic digits to Persian digits. */
export function toPersianDigits(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
    .replace(/[\u0660-\u0669]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d.charCodeAt(0) - 0x0660]);
}


/**
 * Heuristic: is this input a person's name rather than a sentence?
 * The admin translate endpoint sends everything through
 * translateToPersian, and weak free models echo a short Latin name
 * back unchanged instead of transliterating it. Name-like input is
 * routed to the dedicated transliteration path instead.
 */
export function isNameLikeInput(text) {
  if (typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 60) return false;
  if (/[.!?\u061f]/.test(trimmed)) return false;
  if (trimmed.split(/\s+/).length > 5) return false;
  const letters = trimmed.match(/\p{L}/gu) || [];
  if (!letters.length) return false;
  const latin = trimmed.match(/\p{Script=Latin}/gu) || [];
  return latin.length / letters.length > 0.5;
}

const TRANSLATION_CHUNK_CHARS = 1200;

/**
 * Split long input into translation chunks (paragraphs first, then
 * sentences, then words) so a weak model never has to swallow a whole
 * biography at once - long single calls are where segments silently
 * vanish from the output.
 */
export function splitTextChunks(text, maxChars = TRANSLATION_CHUNK_CHARS) {
  const trimmed = (text || '').trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [trimmed];

  const units = [];
  for (const paragraph of trimmed.split(/\n\s*\n/)) {
    const para = paragraph.trim();
    if (!para) continue;
    if (para.length <= maxChars) {
      units.push(para);
      continue;
    }
    const sentences = para.match(/[^.!?\u061f]+[.!?\u061f]+["')\]]*\s*|[^.!?\u061f]+$/g) || [para];
    for (const sentence of sentences) {
      const sent = sentence.trim();
      if (!sent) continue;
      if (sent.length <= maxChars) {
        units.push(sent);
        continue;
      }
      let rest = sent;
      while (rest.length > maxChars) {
        let cut = rest.lastIndexOf(' ', maxChars);
        if (cut < maxChars * 0.5) cut = maxChars;
        units.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) units.push(rest);
    }
  }

  // Pack small units together up to the chunk budget.
  const chunks = [];
  let current = '';
  for (const unit of units) {
    if (!current) {
      current = unit;
    } else if (current.length + 2 + unit.length <= maxChars) {
      current += `\n\n${unit}`;
    } else {
      chunks.push(current);
      current = unit;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/** 4-digit years mentioned in a source chunk. */
export function extractYears(text) {
  return [...new Set((text || '').match(/\b(?:18|19|20)\d{2}\b/g) || [])];
}

/**
 * Completeness check for one translated chunk: Persian output must be
 * at least ~40% of the source length and keep every year (in Persian
 * digits). Weak models drop names, titles and whole clauses; a chunk
 * that fails this is retried instead of silently accepted.
 */
export function checkChunkCompleteness(source, output) {
  const src = (source || '').trim();
  const out = (output || '').trim();
  const years = extractYears(src);
  const missingYears = years.filter((y) => !out.includes(toPersianDigits(y)));
  const lengthRatio = src.length ? out.length / src.length : 1;
  return {
    ok: out.length > 0 && lengthRatio >= 0.4 && missingYears.length === 0,
    lengthRatio,
    missingYears,
    yearsPresent: years.length - missingYears.length,
  };
}

const NAME_EXPLANATION_MARKERS = [
  'به معنای',
  'یعنی',
  'عبارت است از',
  'نام و نام خانوادگی',
  'پسوند',
  'ریشه',
  '->',
  '\u2192',
];

/**
 * A valid transliterated name is a single short line of Persian script
 * with no explanation/etymology rambling. Weak models sometimes answer
 * a name request with a paragraph about what the name means.
 */
export function isValidPersianName(value, input) {
  if (typeof value !== 'string') return false;
  const name = value.trim();
  if (!name || /\n/.test(name)) return false;
  if (name.length > Math.max(40, (input || '').trim().length * 3)) return false;
  if (!/[\u0600-\u06ff]/.test(name)) return false;
  if (countForeignScriptChars(name).total > 0) return false;
  if (NAME_EXPLANATION_MARKERS.some((m) => name.includes(m))) return false;
  // Multiple sentences = explanation, not a name (initials like
  // "جی. کی." have no space+word after the final period pattern twice).
  const sentenceEnds = name.match(/[.!\u061f](?=\s|$)/g) || [];
  if (sentenceEnds.length >= 2 && name.split(/\s+/).length > 4) return false;
  return true;
}

/**
 * Salvage a plausible name from a rambling answer: the first short
 * Persian segment that itself looks like a name. Null when none does.
 */
export function extractPlausiblePersianName(value, input) {
  if (typeof value !== 'string') return null;
  const segments = value
    .split(/->|\u2192|\n|[.!\u061f]\s+/)
    .map((seg) => seg.replace(/^[\s"«»'']+|[\s"«»'':،؛-]+$/g, '').trim())
    .filter(Boolean);
  for (const segment of segments) {
    if (segment.split(/\s+/).length > 6) continue;
    if (isValidPersianName(segment, input)) return segment;
  }
  return null;
}

/**
 * Best-effort cleanup when even the repair pass leaves foreign script
 * behind: drop Latin/CJK characters and tidy the spacing/punctuation
 * they leave, so users never see mixed-script text.
 */
export function stripForeignScript(text) {
  if (typeof text !== 'string') return text;
  return text
    .replace(/[A-Za-z\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]+/g, ' ')
    .replace(/\s+([،؛؟.!:»])/g, '$1')
    .replace(/([«(])\s+/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s،؛:.-]+|[\s،؛:-]+$/g, '')
    .trim();
}

/** Parse a Retry-After header (seconds or HTTP-date) into ms, or null. */
function parseRetryAfterMs(headers) {
  const raw = headers?.get?.('retry-after');
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const date = Date.parse(raw);
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  return null;
}

class ProviderError extends Error {
  constructor(provider, message, { status, retryAfterMs } = {}) {
    super(message);
    this.provider = provider;
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

/** How long to cool a provider down after this failure. */
function cooldownMsFor(error) {
  const status = error?.status;
  if (status === 429) {
    if (error.retryAfterMs != null) {
      return Math.min(Math.max(error.retryAfterMs, 1000), COOLDOWN_RATE_MAX_MS);
    }
    return COOLDOWN_RATE_MS;
  }
  if (status === 401 || status === 403 || status === 404) {
    return COOLDOWN_AUTH_MS;
  }
  if (
    status === 400 &&
    /location|region|country|geo|not supported for the api/i.test(error.message)
  ) {
    return COOLDOWN_AUTH_MS;
  }
  return COOLDOWN_TRANSIENT_MS;
}

export class AIService {
  /**
   * @param {object} [options]
   * @param {object} [options.env] env override (defaults to process.env)
   * @param {string} [options.apiKey] legacy: Gemini API key
   * @param {string} [options.model] legacy: Gemini model
   * @param {Function} [options.fetchImpl] injectable service fetch (tests)
   * @param {Function} [options.directFetchImpl] injectable direct fetch (tests, Ollama)
   * @param {Function} [options.now] clock override (tests)
   */
  constructor(options = {}) {
    const env = options.env ?? process.env;
    this.env = env;
    this.fetchImpl = options.fetchImpl || null;
    this.directFetchImpl = options.directFetchImpl || null;
    this.now = options.now || (() => Date.now());
    this.serviceFetchCache = new Map();
    this.cooldownUntil = new Map();

    const geminiKey = options.apiKey ?? env.GEMINI_API_KEY;
    const geminiModel = (
      options.model ??
      env.GEMINI_MODEL ??
      GEMINI_DEFAULT_MODEL
    )
      .toString()
      .trim()
      .replace(/^models\//, '');
    // Kept for backward compatibility with the Gemini-only version.
    this.apiKey = geminiKey;
    this.modelName = geminiModel || GEMINI_DEFAULT_MODEL;

    const definitions = {
      ollama: this.#ollamaDefinition(env),
      groq: env.GROQ_API_KEY
        ? {
            name: 'groq',
            kind: 'openai',
            url: 'https://api.groq.com/openai/v1/chat/completions',
            model: (env.GROQ_MODEL || 'qwen/qwen3.8-27b').trim(),
            headers: { Authorization: `Bearer ${env.GROQ_API_KEY}` },
          }
        : null,
      cloudflare:
        env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN
          ? {
              name: 'cloudflare',
              kind: 'openai',
              url:
                'https://api.cloudflare.com/client/v4/accounts/' +
                `${encodeURIComponent(env.CLOUDFLARE_ACCOUNT_ID)}/ai/v1/chat/completions`,
              model: (
                env.CLOUDFLARE_AI_MODEL ||
                '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
              ).trim(),
              headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` },
            }
          : null,
      openrouter: env.OPENROUTER_API_KEY
        ? {
            name: 'openrouter',
            kind: 'openai',
            url: 'https://openrouter.ai/api/v1/chat/completions',
            model: (env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free').trim(),
            headers: {
              Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
              'HTTP-Referer': env.CLIENT_URL || 'http://localhost:3000',
              'X-Title': 'IRFLIX',
            },
          }
        : null,
      gemini: geminiKey
        ? { name: 'gemini', kind: 'gemini', model: this.modelName }
        : null,
    };

    const requested = (env.AI_PROVIDER_ORDER || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const order = requested.length ? requested : DEFAULT_ORDER;
    const seen = new Set();
    this.providers = [];
    for (const name of order) {
      if (seen.has(name)) continue;
      seen.add(name);
      if (definitions[name]) this.providers.push(definitions[name]);
      else if (!DEFAULT_ORDER.includes(name)) {
        // Never echo the unknown value: a mis-pasted API token in this
        // variable would otherwise land in the logs verbatim.
        logger.warn(
          'AI_PROVIDER_ORDER: unknown provider name ignored ' +
            `(expected a comma-separated subset of: ${DEFAULT_ORDER.join(',')}).`
        );
      }
    }

    // A malformed AI_PROVIDER_ORDER (e.g. a token pasted into it) must not
    // silently disable every configured provider: fall back to the
    // default order over whatever is actually configured.
    const requestedKnown = requested.some((name) =>
      DEFAULT_ORDER.includes(name)
    );
    if (this.providers.length === 0 && requested.length && !requestedKnown) {
      const fallback = DEFAULT_ORDER.filter((name) => definitions[name]);
      if (fallback.length) {
        logger.warn(
          'AI_PROVIDER_ORDER matched no configured provider; ' +
            'falling back to the default provider order.'
        );
        this.providers = fallback.map((name) => definitions[name]);
      }
    }

    if (this.providers.length === 0) {
      logger.warn(
        '⚠️ No AI provider configured. AI features will not work. ' +
          'Set at least one of GROQ_API_KEY / CLOUDFLARE_ACCOUNT_ID+' +
          'CLOUDFLARE_API_TOKEN / OPENROUTER_API_KEY / GEMINI_API_KEY, ' +
          'or OLLAMA_BASE_URL for a local model (see docs/AI_FA.md).'
      );
    } else {
      logger.info(
        'AI providers enabled (failover order): ' +
          this.providers.map((p) => p.name).join(' → ')
      );
    }
  }

  #ollamaDefinition(env) {
    const base = (env.OLLAMA_BASE_URL || '').trim().replace(/\/+$/, '');
    if (!base) return null;
    try {
      new URL(base);
    } catch {
      logger.warn('OLLAMA_BASE_URL is not a valid URL; Ollama provider disabled.');
      return null;
    }
    return {
      name: 'ollama',
      kind: 'openai',
      url: `${base}/v1/chat/completions`,
      model: (env.OLLAMA_MODEL || 'qwen3:8b').trim(),
      headers: {},
      direct: true, // local: never through outbound proxy/relay
    };
  }

  get hasProviders() {
    return this.providers.length > 0;
  }

  /** Names of configured providers, in failover order. */
  get enabledProviders() {
    return this.providers.map((p) => p.name);
  }

  #fetchFor(provider) {
    if (provider.direct) {
      return this.directFetchImpl || this.fetchImpl || globalThis.fetch;
    }
    if (this.fetchImpl) return this.fetchImpl;
    if (!this.serviceFetchCache.has(provider.name)) {
      this.serviceFetchCache.set(
        provider.name,
        createServiceFetch(provider.name)
      );
    }
    return this.serviceFetchCache.get(provider.name);
  }

  /** OpenAI-compatible chat completion (ollama/groq/cloudflare/openrouter). */
  async #callOpenAI(
    provider,
    { system, user, temperature, json },
    { useJsonMode = true, useExtras = true } = {}
  ) {
    const messages = [];
    if (system) messages.push({ role: 'system', content: system });
    messages.push({ role: 'user', content: user });
    // Generous output budget: reasoning models burn tokens thinking
    // before answering, and a tight/default cap truncates the JSON.
    const body = { model: provider.model, messages, temperature };
    if (useExtras) body.max_tokens = 4096;
    if (json && useJsonMode) body.response_format = { type: 'json_object' };
    if (provider.name === 'openrouter' && useExtras) {
      // Keep reasoning short and out of the reply so it cannot eat the
      // output budget or pollute the JSON.
      body.reasoning = { effort: 'low', exclude: true };
    }

    let response;
    try {
      response = await this.#fetchFor(provider)(provider.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...provider.headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new ProviderError(
        provider.name,
        `${provider.name} request failed: ${error.message}`
      );
    }

    const raw = await response.text();
    let data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch {
      data = null;
    }

    if (!response.ok) {
      const detail =
        data?.error?.message ||
        (typeof data?.error === 'string' ? data.error : null) ||
        raw?.slice(0, 200) ||
        response.statusText;
      // Some providers/models reject response_format or the extra
      // fields; retry once without whichever was rejected.
      if (response.status === 400 && useExtras && /reasoning|max_tokens/i.test(detail || '')) {
        return this.#callOpenAI(
          provider,
          { system, user, temperature, json },
          { useJsonMode, useExtras: false }
        );
      }
      if (
        json &&
        useJsonMode &&
        response.status === 400 &&
        /response_format|json/i.test(detail || '')
      ) {
        return this.#callOpenAI(
          provider,
          { system, user, temperature, json },
          { useJsonMode: false, useExtras }
        );
      }
      throw new ProviderError(
        provider.name,
        `${provider.name} API ${response.status}: ${detail}`,
        {
          status: response.status,
          retryAfterMs: parseRetryAfterMs(response.headers),
        }
      );
    }

    if (data?.choices?.[0]?.finish_reason === 'length') {
      // Truncated output (often reasoning tokens ate the budget):
      // fail over instead of returning half a JSON document.
      throw new ProviderError(
        provider.name,
        `${provider.name} output truncated (finish_reason=length)`
      );
    }
    const content = data?.choices?.[0]?.message?.content;
    const text = typeof content === 'string' ? content : '';
    if (!text.trim()) {
      throw new ProviderError(
        provider.name,
        `${provider.name} returned no content`
      );
    }
    return text;
  }

  /** Gemini generateContent (key in header, never in URL). */
  async #callGemini(provider, { system, user, temperature, json }) {
    const body = {
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature,
        maxOutputTokens: 4096,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    };
    if (system) {
      body.systemInstruction = { parts: [{ text: system }] };
    }

    let response;
    try {
      response = await this.#fetchFor(provider)(
        `${GEMINI_API_BASE}/models/${encodeURIComponent(provider.model)}:generateContent`,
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
    } catch (error) {
      throw new ProviderError(
        provider.name,
        `gemini request failed: ${error.message}`
      );
    }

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
      throw new ProviderError(
        provider.name,
        `Gemini API ${response.status}: ${detail}`,
        {
          status: response.status,
          retryAfterMs: parseRetryAfterMs(response.headers),
        }
      );
    }

    if (data?.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
      throw new ProviderError(
        provider.name,
        'Gemini output truncated (finishReason=MAX_TOKENS)'
      );
    }
    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((part) => part?.text || '')
      .join('');
    if (!text) {
      const reason = data?.promptFeedback?.blockReason;
      throw new ProviderError(
        provider.name,
        reason
          ? `Gemini returned no content (blocked: ${reason})`
          : 'Gemini returned no content'
      );
    }
    return text;
  }

  /**
   * Walk the provider chain until one answers. Failed providers cool
   * down (circuit breaker) and are skipped until their cooldown ends.
   * Throws the last error when every provider fails or is cooling down.
   */
  async #generate(args, { exclude = [] } = {}) {
    let lastError = null;
    let attempted = 0;
    for (const provider of this.providers) {
      if (exclude.includes(provider.name)) continue;
      const until = this.cooldownUntil.get(provider.name) || 0;
      if (until > this.now()) continue;
      attempted += 1;
      try {
        const text =
          provider.kind === 'gemini'
            ? await this.#callGemini(provider, args)
            : await this.#callOpenAI(provider, args);
        return { text: stripThinkBlocks(text), provider: provider.name };
      } catch (error) {
        lastError = error;
        const cooldown = cooldownMsFor(error);
        this.cooldownUntil.set(provider.name, this.now() + cooldown);
        logger.warn(
          `AI provider ${provider.name} failed (${error.message}); ` +
            `cooling down ${Math.round(cooldown / 1000)}s, trying next provider.`
        );
      }
    }
    if (!lastError) {
      lastError = new Error(
        attempted === 0
          ? 'All AI providers are cooling down after recent failures'
          : 'No AI provider available'
      );
    }
    throw lastError;
  }

  /**
   * Providers to skip for a repair/retry of output produced by
   * `providerName`: the same weak model tends to repeat its mistake,
   * so a different model should fix it. Empty when it is the only
   * configured provider.
   */
  #excludeProducer(providerName) {
    if (!providerName || this.providers.length < 2) return [];
    return [providerName];
  }

  #logError(context, error) {
    logger.error(`${context} Error (all AI providers failed):`, error.message);
  }

  /** Parse model JSON, tolerating ```json fences. Throws on failure. */
  #parseJson(text) {
    const cleaned = text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    return JSON.parse(cleaned);
  }

  /**
   * Extract a string field from model JSON. Strict parse first, then
   * salvage from truncated JSON. Returns null when unrecoverable;
   * callers fall back to the original text instead of leaking raw,
   * broken JSON to users.
   */
  #parseJsonStringField(text, key, context) {
    try {
      const json = this.#parseJson(text);
      return typeof json?.[key] === 'string' ? json[key] : null;
    } catch (e) {
      const salvaged = salvageJsonStringField(text, key);
      logger.warn(
        `JSON parse failed in ${context} (${e.message}); ` +
          (salvaged ? 'salvaged truncated field.' : 'no salvageable field.')
      );
      return salvaged;
    }
  }

  /** Same as #parseJsonStringField, for a string-array field. */
  #parseJsonArrayField(text, key, context) {
    try {
      const json = this.#parseJson(text);
      return Array.isArray(json?.[key]) ? json[key] : null;
    } catch (e) {
      const salvaged = salvageJsonStringArrayField(text, key);
      logger.warn(
        `JSON parse failed in ${context} (${e.message}); ` +
          (salvaged ? 'salvaged truncated array.' : 'no salvageable array.')
      );
      return salvaged;
    }
  }


  /**
   * Validate that model output is Persian-script only. Weak free models
   * leak Latin fragments and even CJK characters into translations, so
   * when foreign script is detected we make up to two repair generation
   * calls naming the offending tokens explicitly, each time skipping
   * the provider that produced the dirty text (a different model fixes
   * what the first one kept repeating). If foreign tokens still remain,
   * a transliteration-only call maps each token to Persian and the
   * forms are substituted in place - segments are never silently
   * deleted. Stripping foreign characters is the absolute last resort.
   * Logs counts only, never the content.
   */
  async #ensurePersianScript(value, key, context, fallback, sourceProvider = null) {
    const cleaned = toPersianDigits(value).trim();
    const counts = countForeignScriptChars(cleaned);
    if (counts.total === 0) return cleaned;

    logger.warn(
      `AI ${context} output contained foreign script ` +
        `(latin=${counts.latin}, cjk=${counts.cjk}); requesting repair.`
    );

    let candidate = cleaned;
    let candidateCounts = counts;
    let candidateProvider = sourceProvider;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const tokens = extractForeignTokens(candidate);
      const tokenList = tokens.map((t) => `"${t}"`).join(', ');
      const strict =
        attempt === 2
          ? `
            6. FINAL ATTEMPT - ZERO TOLERANCE: A previous rewrite still contained foreign script. Scan your answer character by character before returning it. If ANY Latin or CJK character remains, rewrite that word in Persian letters. Returning even one foreign character is a failure.`
          : '';
      try {
        const { text: repairedText, provider: repairProvider } =
          await this.#generate(
            {
              system: `
            Role: You are a Persian (Farsi) editor for a movie database.
            Task: Rewrite the given text so it is written ENTIRELY in Persian script, preserving its full meaning and every detail.

            Strict Directives:
            1. PERSIAN SCRIPT ONLY: Inside the JSON value there must be ZERO Latin letters and ZERO characters from any other script (no Chinese/Japanese/Korean, no Cyrillic). Only Persian letters, Persian digits (۰۱۲۳۴۵۶۷۸۹), spaces and punctuation are allowed.
            2. THESE EXACT FOREIGN WORDS MUST BE TRANSLITERATED: ${tokenList}. Each one is a name or title that MUST appear in your rewrite written phonetically in Persian letters. None of them may remain in foreign script, and none may be deleted or omitted - preserve every name and its meaning. Examples: "Naomi" -> "نائومی", "Watts" -> "واتس", "Mulholland" -> "مالهالند", "Paris" -> "پاریس". Never leave a name half in Latin and half in Persian.
            3. FLUENT PERSIAN: Use natural Persian word order and grammar; fix awkward or literal phrasing while rewriting.
            4. COMPLETE: Keep the entire text. Do not summarize, shorten, omit or add facts.
            5. OUTPUT FORMAT: strict JSON object with a single key "${key}". No explanations, no markdown.${strict}
            `,
              user: `Rewrite this text entirely in Persian script, transliterating these foreign words into Persian letters without dropping any of them: ${tokenList}\n\n"${candidate}"`,
              temperature: 0.1,
              json: true,
            },
            { exclude: this.#excludeProducer(candidateProvider) }
          );
        const repaired = this.#parseJsonStringField(
          repairedText,
          key,
          `${context} repair ${attempt}`
        );
        if (!repaired?.trim()) break;
        const repairedCleaned = toPersianDigits(repaired).trim();
        const repairedCounts = countForeignScriptChars(repairedCleaned);
        logger.warn(
          `AI ${context} repair ${attempt} finished ` +
            `(latin=${repairedCounts.latin}, cjk=${repairedCounts.cjk}).`
        );
        if (repairedCounts.total === 0) return repairedCleaned;
        if (repairedCounts.total <= candidateCounts.total) {
          candidate = repairedCleaned;
          candidateCounts = repairedCounts;
          candidateProvider = repairProvider;
        }
      } catch (error) {
        logger.warn(
          `AI ${context} repair ${attempt} failed: ${error.message}`
        );
        break;
      }
    }

    // No silent deletion: map each remaining foreign token to its
    // Persian transliteration and substitute in place.
    const substituted = await this.#substituteForeignTokens(
      candidate,
      context,
      candidateProvider
    );
    if (substituted && countForeignScriptChars(substituted).total === 0) {
      return substituted;
    }
    if (
      substituted &&
      countForeignScriptChars(substituted).total < candidateCounts.total
    ) {
      candidate = substituted;
    }

    const stripped = stripForeignScript(candidate);
    // Only return the stripped text if real Persian survived; otherwise
    // the caller's original fallback is better than an empty fragment.
    return /[\u0600-\u06ff]/.test(stripped) ? stripped : fallback;
  }

  /**
   * Transliteration-only call: ask a (different) provider for a JSON
   * map of each foreign token to its Persian form, then substitute.
   * Returns the substituted text, or null when unusable.
   */
  async #substituteForeignTokens(candidate, context, candidateProvider) {
    const tokens = extractForeignTokens(candidate);
    if (!tokens.length) return null;
    try {
      const { text } = await this.#generate(
        {
          system: `
            Role: You are a Persian (Farsi) transliteration tool.
            Task: For each foreign word or title in the list, write how it is pronounced using ONLY Persian letters.

            Strict Directives:
            1. Transliterate EVERY listed item; do not skip, merge or delete any.
            2. Values must contain ONLY Persian letters, spaces and Persian digits. Zero Latin or other-script characters.
            3. OUTPUT FORMAT: strict JSON object mapping each exact input item to its Persian form. No explanations, no markdown.
            Example: {"Naomi Watts": "نائومی واتس", "Mulholland Drive": "جاده مالهالند"}
            `,
          user: `Transliterate each of these into Persian script only: ${JSON.stringify(tokens)}`,
          temperature: 0.1,
          json: true,
        },
        { exclude: this.#excludeProducer(candidateProvider) }
      );
      let map = null;
      try {
        const parsed = this.#parseJson(text);
        map = parsed?.transliterations || parsed;
      } catch {
        map = null;
      }
      if (!map || typeof map !== 'object') return null;

      let result = candidate;
      let replaced = 0;
      // Longest first so "TheDailyBugle.net" wins over its fragments.
      for (const token of [...tokens].sort((a, b) => b.length - a.length)) {
        const persian = map[token];
        if (
          typeof persian !== 'string' ||
          !persian.trim() ||
          countForeignScriptChars(persian).total > 0 ||
          !/[\u0600-\u06ff]/.test(persian)
        ) {
          continue;
        }
        const next = result.split(token).join(persian.trim());
        if (next !== result) replaced += 1;
        result = next;
      }
      if (!replaced) return null;
      logger.warn(
        `AI ${context}: substituted Persian transliteration for ` +
          `${replaced}/${tokens.length} foreign token(s) instead of deleting them.`
      );
      return toPersianDigits(result).trim();
    } catch (error) {
      logger.warn(
        `AI ${context} token transliteration failed: ${error.message}`
      );
      return null;
    }
  }

  /**
   * Translate text to Persian. Long input is chunked (paragraphs, then
   * sentences) and each chunk is completeness-checked, so segments a
   * weak model cannot handle are retried instead of silently deleted.
   * @param {string} text - Text to translate
   * @returns {Promise<string>} - Translated text
   */
  async translateToPersian(text) {
    if (!this.hasProviders) return text;
    if (!text || text.trim().length === 0) return '';
    // A bare name sent through the translation prompt gets echoed back
    // in Latin by weak models; transliteration has its own prompt.
    if (isNameLikeInput(text)) return this.generatePersianName(text.trim());

    try {
      const chunks = splitTextChunks(text);
      const translated = [];
      for (const chunk of chunks) {
        translated.push(await this.#translateChunk(chunk));
      }
      return translated.join('\n\n');
    } catch (error) {
      this.#logError('AI Translation', error);
      // Fallback to original text on error
      return text;
    }
  }

  /** Translate one chunk, retrying once when it comes back incomplete. */
  async #translateChunk(chunk) {
    let best = null;
    let exclude = [];
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      let generated;
      try {
        generated = await this.#generate(
          {
            system: `
            Role: You are a professional Persian (Farsi) translator for a movie database.
            Task: Translate the following English biography/synopsis into fluent, natural, engaging Persian, as written for a Persian streaming platform (VOD).

            Strict Directives:
            1. PERSIAN SCRIPT ONLY: Inside the JSON value there must be ZERO Latin letters and ZERO characters from any other script (no Chinese/Japanese/Korean, no Cyrillic). Only Persian letters, Persian digits (۰۱۲۳۴۵۶۷۸۹), spaces and punctuation are allowed. Before answering, re-read your translation and rewrite any word that is not in Persian script.
            2. TRANSLITERATE EVERY PROPER NOUN: Every person name, film/series title, place name and organization must be written phonetically in Persian letters, using its standard Persian spelling when one exists. Examples: "Naomi Watts" -> "نائومی واتس", "Alejandro González Iñárritu" -> "آلخاندرو گونزالز اینیاریتو", "Mulholland Drive" -> "جاده مالهالند", "The Impossible" -> "غیرممکن", "Paris" -> "پاریس". Never leave a title or name in English, and never mix scripts inside one name.
            3. NATURAL PERSIAN: Translate the meaning with natural Persian word order and grammar, not word-by-word. Avoid awkward literal phrasing; the result must read as if originally written in Persian.
            4. COMPLETE TRANSLATION: Translate the ENTIRE input, sentence by sentence. Never summarize, shorten, omit or truncate any part - every name, title, date and clause in the source must appear in the translation.
            5. NO ADDED FACTS: Do not add biographical details, explanations or opinions that are not in the source text. No web search, no external tools.
            6. NUMBERS AND DATES: Write all numbers and dates with Persian digits (for example ۱۹۶۸, ۲۱).
            7. OUTPUT FORMAT: strict JSON object with a single key "persian_text". No explanations, no markdown.

            Example Output: {"persian_text": "نائومی واتس (زادهٔ ۲۸ سپتامبر ۱۹۶۸) بازیگر بریتانیایی است که برای بازی در فیلم «جاده مالهالند» به شهرت جهانی رسید."}
            `,
            user: `Translate this text completely into Persian script only:\n\n"${chunk}"`,
            temperature: 0.2,
            json: true,
          },
          { exclude }
        );
      } catch (error) {
        if (best) break;
        if (attempt === 2) throw error;
        exclude = [];
        continue;
      }

      const persian = this.#parseJsonStringField(
        generated.text,
        'persian_text',
        'translation'
      );
      const cleaned = persian?.trim()
        ? await this.#ensurePersianScript(
            persian,
            'persian_text',
            'translation',
            chunk,
            generated.provider
          )
        : '';
      const check = checkChunkCompleteness(chunk, cleaned);
      const candidate = { text: cleaned, check };
      if (
        !best ||
        (check.ok && !best.check.ok) ||
        check.yearsPresent > best.check.yearsPresent ||
        (check.yearsPresent === best.check.yearsPresent &&
          check.lengthRatio > best.check.lengthRatio)
      ) {
        best = candidate;
      }
      if (check.ok) return cleaned;
      logger.warn(
        `AI translation chunk incomplete (length ratio ` +
          `${check.lengthRatio.toFixed(2)}, missing years ` +
          `${check.missingYears.length}); ` +
          (attempt === 1 ? 'retrying chunk.' : 'keeping best attempt.')
      );
      // A different model may complete what this one dropped.
      exclude = this.#excludeProducer(generated.provider);
    }
    return best?.text?.trim() ? best.text : chunk;
  }

  /**
   * Generate Persian Name for Actor
   * @param {string} name - English name
   * @returns {Promise<string>} - Persian name
   */
  async generatePersianName(name) {
    if (!this.hasProviders) return name;
    if (!name) return '';

    const first = await this.#generatePersianNameAttempt(name, false);
    if (isValidPersianName(first, name)) return first.trim();
    if (first === null) return name; // every provider failed; do not hammer them

    // The model echoed the Latin spelling, or answered with explanation
    // rambling about the name's meaning instead of the name itself:
    // retry once with a strict phonetic-spelling prompt.
    logger.warn(
      'AI name generation was not a clean Persian name; ' +
        'retrying with strict phonetic spelling prompt.'
    );
    const second = await this.#generatePersianNameAttempt(name, true);
    if (isValidPersianName(second, name)) return second.trim();

    // Last resort: salvage a plausible name segment from either
    // rambling answer rather than returning the whole explanation.
    const salvaged =
      extractPlausiblePersianName(second, name) ||
      extractPlausiblePersianName(first, name);
    if (salvaged) return salvaged;
    return name;
  }

  /**
   * One transliteration attempt. Returns the Persian-script result
   * (possibly the original name when repair/strip could not clean it),
   * or null when generation itself failed on every provider.
   */
  async #generatePersianNameAttempt(name, phoneticRetry) {
    try {
      const maxChars = Math.max(40, name.trim().length * 3);
      const system = phoneticRetry
        ? `
            Role: You are a Persian (Farsi) phonetic spelling tool.
            Task: Say the input name out loud in your head, sound by sound, then write ONLY those sounds using Persian letters.

            Strict Directives:
            1. PERSIAN SCRIPT ONLY: Inside the JSON value there must be ZERO Latin letters and ZERO characters from any other script. Only Persian letters and spaces are allowed.
            2. NEVER copy the Latin spelling, and NEVER return the input unchanged. Convert every sound: for example the sounds "nah-OH-mee WAHTS" are written "نائومی واتس".
            3. Write the FULL name, every part, in Persian letters, on ONE line, at most ${maxChars} characters.
            4. ONLY THE NAME: No explanation, no meaning, no etymology, no biography, no sentences about the name. If you write anything besides the name itself, the answer is rejected.
            5. OUTPUT FORMAT: strict JSON object with a single key "persian_name".
            `
        : `
            Role: You are a strict Persian (Farsi) transliteration tool for a movie database.
            Task: Write the FULL input name phonetically in Persian letters, using its standard Persian spelling when one exists.

            Strict Directives:
            1. PERSIAN SCRIPT ONLY: Inside the JSON value there must be ZERO Latin letters and ZERO characters from any other script. Only Persian letters and spaces are allowed. Never mix scripts inside one name: every part of the name, first and last, must be in Persian letters.
            2. NEVER return the input unchanged and NEVER copy its Latin spelling. Even when a name looks untranslatable, spell its pronunciation with Persian letters.
            3. PHONETIC ACCURACY: Transliterate based on the name's actual pronunciation in its original language, including accented letters (é, í, ñ, ü) by their sound.
            4. NO BIO/FACTS: Do not provide any information about the person.
            5. NO EXPLANATIONS: Do not say "Translation: " or "Here is...". Return purely the Persian name on one line - no meaning, no etymology, no sentences about the name.
            6. OUTPUT FORMAT: strict JSON object with a single key "persian_name".

            Example Input: "Naomi Watts"
            Example Output: {"persian_name": "نائومی واتس"}
            Example Input: "Daniel Gillies"
            Example Output: {"persian_name": "دنیل گیلیز"}
            Example Input: "Alejandro González Iñárritu"
            Example Output: {"persian_name": "آلخاندرو گونزالز اینیاریتو"}
            Example Input: "Timothée Chalamet"
            Example Output: {"persian_name": "تیموتی شالامه"}
            Example Input: "Saoirse Ronan"
            Example Output: {"persian_name": "سیرشا رونان"}
            `;
      const user = phoneticRetry
        ? `Pronounce this name sound by sound and write only those sounds in Persian letters: "${name}"`
        : `Transliterate this full name into Persian script only: "${name}"`;
      const generated = await this.#generate({
        system,
        user,
        temperature: 0.1,
        json: true,
      });

      const persian = this.#parseJsonStringField(
        generated.text,
        'persian_name',
        'name generation'
      );
      if (!persian?.trim()) return name;
      return this.#ensurePersianScript(
        persian,
        'persian_name',
        'name generation',
        name,
        generated.provider
      );
    } catch (error) {
      this.#logError('AI Name Generation', error);
      return null;
    }
  }

  /**
   * Transliterate a Persian-script person name to its Latin spelling
   * (for searching TMDB, which does not match Persian names).
   * Returns null when no provider is configured or generation fails.
   */
  async latinName(persianName) {
    if (!this.hasProviders || !persianName?.trim()) return null;
    try {
      const { text } = await this.#generate({
        system:
          'You transliterate Persian names of film/TV people to their ' +
          'standard English (Latin) spelling. Output ONLY the Latin name, ' +
          'one line, no explanation. Examples: جی کی سیمونز -> J.K. Simmons; ' +
          'نائومی واتس -> Naomi Watts; اصغر فرهادی -> Asghar Farhadi.',
        user: persianName.trim(),
        temperature: 0.1,
        json: false,
      });
      const cleaned = text.trim().split('\n')[0].trim();
      // Must be Latin-script and name-sized, else treat as failure.
      if (!cleaned || cleaned.length > 80 || /[^\x00-\x7F]/.test(cleaned)) {
        return null;
      }
      return cleaned;
    } catch (error) {
      this.#logError('AI Latin Name', error);
      return null;
    }
  }

  /**
   * Write a short Persian biography from verified facts only (used when
   * TMDB has no biography). The prompt forbids invented facts; caller
   * marks the result as AI-generated for admin review.
   * Returns null when no provider/failure.
   */
  async generatePersianBiography(facts) {
    if (!this.hasProviders || !facts?.name) return null;
    const lines = [
      `Name: ${facts.name}`,
      facts.department && `Known for department: ${facts.department}`,
      facts.birthday && `Birthday: ${facts.birthday}`,
      facts.deathday && `Deathday: ${facts.deathday}`,
      facts.placeOfBirth && `Place of birth: ${facts.placeOfBirth}`,
      facts.knownForTitles?.length &&
        `Known for: ${facts.knownForTitles.join(', ')}`,
    ].filter(Boolean);
    try {
      const { text } = await this.#generate({
        system:
          'You write short Persian biographies of film/TV people for a ' +
          'Persian movie site. Use ONLY the facts given; never invent ' +
          'dates, awards, family details or works that are not listed. ' +
          'Write 2-4 natural Persian sentences, Persian script only, ' +
          'transliterate proper nouns to Persian, Persian digits for ' +
          'years. Output only the biography text.',
        user: lines.join('\n'),
        temperature: 0.3,
        json: false,
      });
      const cleaned = text.trim();
      return cleaned || null;
    } catch (error) {
      this.#logError('AI Biography Generation', error);
      return null;
    }
  }

  /**
   * Generate a Semantic User Persona based on preferences
   */
  async generateUserPersona(preferences, watchHistory = []) {
    if (!this.hasProviders) return null;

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
      const { text } = await this.#generate({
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
    // No provider: keep the caller's original (DB-score) order.
    if (!this.hasProviders) return candidates.slice(0, 10).map((c) => c._id);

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
      const { text } = await this.#generate({
        system: 'You are an expert movie recommender. Output strictly JSON.',
        user: prompt,
        temperature: 0.1,
        json: true,
      });

      const rankedIds = this.#parseJsonArrayField(text, 'ranked_ids', 'ranking');
      if (!rankedIds) throw new Error('AI ranking returned unparseable JSON');
      return rankedIds;
    } catch (error) {
      this.#logError('AI Ranking', error);
      return candidates.slice(0, 10).map((c) => c._id); // Fallback: original order
    }
  }
}

export default new AIService();
