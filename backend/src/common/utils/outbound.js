import axios from 'axios';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';
import logger from './logger.js';

/**
 * Outbound routing for external services (TMDB, the AI providers
 * Groq/Cloudflare/OpenRouter/Gemini, OpenSubtitles, Google) that may
 * be unreachable from the deployment network.
 *
 * Two modes, both opt-in via env; with nothing set every request goes
 * direct exactly as before:
 *
 * 1. Proxy mode — route through an existing proxy endpoint (e.g. a VPN
 *    client's local proxy, or a proxy server you run abroad):
 *      OUTBOUND_PROXY_URL=http://127.0.0.1:10809
 *      OUTBOUND_PROXY_URL=socks5://127.0.0.1:1080
 *    Per-service override: TMDB_PROXY_URL / GROQ_PROXY_URL /
 *    CLOUDFLARE_PROXY_URL / OPENROUTER_PROXY_URL / GEMINI_PROXY_URL /
 *    OPENSUBTITLES_PROXY_URL / GOOGLE_PROXY_URL.
 *
 * 2. Relay mode — route through the self-hosted allowlist relay in
 *    tools/service-relay (deploy it on a VPS outside the filtered
 *    network; it only forwards to known service hosts and requires a
 *    shared token, so it is not an open proxy):
 *      SERVICE_RELAY_URL=https://relay.example.com
 *      SERVICE_RELAY_TOKEN=<long random secret>
 *    Per-service override: TMDB_RELAY_URL etc. (token stays global).
 *
 * Precedence per service (first match wins):
 *   <SERVICE>_PROXY_URL > <SERVICE>_RELAY_URL > SERVICE_RELAY_URL
 *   > OUTBOUND_PROXY_URL > direct
 * Rationale: an explicit per-service setting is the most specific
 * intent; the relay is the recommended global mode, so it beats the
 * global proxy when both are configured.
 */

const SERVICE_ENV_PREFIX = {
  tmdb: 'TMDB',
  groq: 'GROQ',
  cloudflare: 'CLOUDFLARE',
  openrouter: 'OPENROUTER',
  gemini: 'GEMINI',
  opensubtitles: 'OPENSUBTITLES',
  google: 'GOOGLE',
  zarinpal: 'ZARINPAL',
  mailtrap: 'MAILTRAP',
  bale: 'BALE',
};

export const DEFAULT_TIMEOUT_MS = 30000;

/** Mask credentials in a URL for safe logging: scheme://host:port only. */
export function maskUrl(raw) {
  if (!raw) return raw;
  try {
    const u = new URL(raw);
    return `${u.protocol}//${u.hostname}${u.port ? `:${u.port}` : ''}`;
  } catch {
    return '<invalid-url>';
  }
}

/**
 * Resolve outbound config for a service.
 * @returns {{mode:'direct'}|{mode:'proxy',proxyUrl:string}|{mode:'relay',relayUrl:string,relayToken:string}}
 */
export function getOutboundConfig(service) {
  const prefix = SERVICE_ENV_PREFIX[service];
  if (!prefix) throw new Error(`Unknown outbound service: ${service}`);

  const serviceProxy = process.env[`${prefix}_PROXY_URL`];
  if (serviceProxy) return { mode: 'proxy', proxyUrl: serviceProxy };

  const relayUrl =
    process.env[`${prefix}_RELAY_URL`] || process.env.SERVICE_RELAY_URL;
  if (relayUrl) {
    const relayToken = process.env.SERVICE_RELAY_TOKEN;
    if (!relayToken) {
      logger.warn(
        `Outbound relay URL is set for ${service} but SERVICE_RELAY_TOKEN is missing; falling back.`
      );
    } else {
      return { mode: 'relay', relayUrl: relayUrl.replace(/\/+$/, ''), relayToken };
    }
  }

  const globalProxy = process.env.OUTBOUND_PROXY_URL;
  if (globalProxy) return { mode: 'proxy', proxyUrl: globalProxy };

  return { mode: 'direct' };
}

function agentForProxy(proxyUrl) {
  const protocol = new URL(proxyUrl).protocol;
  if (protocol === 'socks5:' || protocol === 'socks5h:' || protocol === 'socks:') {
    return new SocksProxyAgent(proxyUrl);
  }
  if (protocol === 'http:' || protocol === 'https:') {
    return new HttpsProxyAgent(proxyUrl);
  }
  throw new Error(`Unsupported outbound proxy protocol: ${protocol}`);
}

/**
 * Axios instance for a service, routed per getOutboundConfig.
 * Relay mode rewrites absolute URLs to `${relay}/proxy?url=<encoded>`
 * and attaches the relay token header; params/headers/body pass through
 * (axios appends params to the rewritten URL, the relay merges them
 * into the target query string).
 */
export function createServiceAxios(service, defaults = {}) {
  const config = getOutboundConfig(service);
  const instance = axios.create({
    timeout: DEFAULT_TIMEOUT_MS,
    ...defaults,
  });

  if (config.mode === 'proxy') {
    const agent = agentForProxy(config.proxyUrl);
    instance.defaults.httpAgent = agent;
    instance.defaults.httpsAgent = agent;
    instance.defaults.proxy = false; // agent handles it; avoid double-proxying
  } else if (config.mode === 'relay') {
    instance.interceptors.request.use((req) => {
      const target = new URL(req.url, req.baseURL || undefined);
      if (req.params && Object.keys(req.params).length) {
        for (const [k, v] of Object.entries(req.params)) {
          if (v !== undefined && v !== null) target.searchParams.set(k, String(v));
        }
        req.params = undefined;
      }
      req.baseURL = undefined;
      req.url = `${config.relayUrl}/proxy?url=${encodeURIComponent(target.toString())}`;
      req.headers = req.headers || {};
      req.headers['x-relay-token'] = config.relayToken;
      return req;
    });
  }

  // Distinguish transport (proxy/relay) failure from upstream failure.
  instance.interceptors.response.use(
    (res) => res,
    (error) => {
      if (config.mode !== 'direct' && !error.response) {
        const via =
          config.mode === 'relay'
            ? `relay ${maskUrl(config.relayUrl)}`
            : `proxy ${maskUrl(config.proxyUrl)}`;
        error.message = `Outbound ${via} unreachable for ${service}: ${error.message}`;
        error.outboundMode = config.mode;
      }
      return Promise.reject(error);
    }
  );

  instance.outboundMode = config.mode;
  return instance;
}

/**
 * fetch()-compatible wrapper routed per getOutboundConfig, for plain
 * fetch call sites (AI providers, Google tokeninfo). Returns a real
 * Response.
 */
export function createServiceFetch(service) {
  const http = createServiceAxios(service);
  return async (url, init = {}) => {
    const headers = {};
    if (init.headers) {
      const h = new Headers(init.headers);
      h.forEach((v, k) => {
        headers[k] = v;
      });
    }
    try {
      const res = await http.request({
        url: String(url),
        method: init.method || 'GET',
        headers,
        data: init.body,
        responseType: 'arraybuffer',
        validateStatus: () => true,
        signal: init.signal,
      });
      const responseHeaders = new Headers();
      for (const [k, v] of Object.entries(res.headers || {})) {
        if (v !== undefined) responseHeaders.set(k, Array.isArray(v) ? v.join(', ') : String(v));
      }
      return new Response(res.data?.byteLength ? res.data : null, {
        status: res.status,
        statusText: res.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      // fetch contract: network failures reject with TypeError.
      throw new TypeError(error.message);
    }
  };
}
