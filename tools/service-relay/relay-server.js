#!/usr/bin/env node
/**
 * IRFLIX service relay — zero-dependency allowlist forwarding proxy.
 *
 * Deploy on a VPS outside the filtered network so the IRFLIX backend
 * can reach TMDB / AI providers (Groq, Cloudflare, OpenRouter,
 * Gemini) / OpenSubtitles / Google through it.
 * This is NOT an open proxy:
 *   - every request must carry `x-relay-token` matching RELAY_TOKEN
 *     (constant-time comparison),
 *   - target host must be on the allowlist below,
 *   - https targets only.
 *
 * Usage:
 *   RELAY_TOKEN=<long random secret> RELAY_PORT=8787 node relay-server.js
 *
 * Request shape (sent by backend/src/common/utils/outbound.js):
 *   GET /proxy?url=<url-encoded absolute https URL>
 *   Header: x-relay-token: <secret>
 * Extra query params on /proxy are merged into the target query string.
 *
 * Put it behind an HTTPS reverse proxy (Caddy/nginx) in production so
 * the token and API keys inside forwarded headers stay encrypted.
 */
import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';

const PORT = Number(process.env.RELAY_PORT || 8787);
const TOKEN = process.env.RELAY_TOKEN;
const TIMEOUT_MS = Number(process.env.RELAY_TIMEOUT_MS || 30000);
const MAX_BODY_BYTES = Number(process.env.RELAY_MAX_BODY_BYTES || 10 * 1024 * 1024);

const ALLOWED_HOSTS = new Set([
  'api.themoviedb.org',
  'image.tmdb.org',
  'generativelanguage.googleapis.com',
  'api.groq.com',
  'openrouter.ai',
  'api.cloudflare.com',
  'api.opensubtitles.com',
  'dl.opensubtitles.org',
  'oauth2.googleapis.com',
  'sandbox.zarinpal.com',
  'payment.zarinpal.com',
  'send.api.mailtrap.io',
  'sandbox.api.mailtrap.io',
  'tapi.bale.ai',
]);

if (!TOKEN || TOKEN.length < 16) {
  console.error('RELAY_TOKEN env is required (min 16 chars). Refusing to start.');
  process.exit(1);
}

function tokenOk(provided) {
  if (!provided || typeof provided !== 'string') return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'content-type': 'application/json',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url, 'http://relay.local');

  if (reqUrl.pathname === '/health') {
    return sendJson(res, 200, { ok: true });
  }
  if (reqUrl.pathname !== '/proxy') {
    return sendJson(res, 404, { error: 'not found' });
  }
  if (!tokenOk(req.headers['x-relay-token'])) {
    return sendJson(res, 401, { error: 'invalid relay token' });
  }

  const rawTarget = reqUrl.searchParams.get('url');
  if (!rawTarget) return sendJson(res, 400, { error: 'missing url parameter' });

  let target;
  try {
    target = new URL(rawTarget);
  } catch {
    return sendJson(res, 400, { error: 'invalid target url' });
  }
  if (target.protocol !== 'https:') {
    return sendJson(res, 403, { error: 'only https targets are allowed' });
  }
  if (!ALLOWED_HOSTS.has(target.hostname)) {
    return sendJson(res, 403, { error: `host not allowed: ${target.hostname}` });
  }
  // Merge extra /proxy query params into the target query string.
  for (const [k, v] of reqUrl.searchParams) {
    if (k !== 'url') target.searchParams.set(k, v);
  }

  const headers = { ...req.headers };
  delete headers.host;
  delete headers.connection;
  delete headers['x-relay-token'];
  delete headers['content-length'];

  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      sendJson(res, 413, { error: 'request body too large' });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const upstream = https.request(
      target,
      { method: req.method, headers, timeout: TIMEOUT_MS },
      (upRes) => {
        const outHeaders = { ...upRes.headers };
        delete outHeaders.connection;
        delete outHeaders['transfer-encoding'];
        res.writeHead(upRes.statusCode || 502, outHeaders);
        upRes.pipe(res);
      }
    );
    upstream.on('timeout', () => {
      upstream.destroy(new Error('upstream timeout'));
    });
    upstream.on('error', (err) => {
      if (!res.headersSent) {
        sendJson(res, 502, { error: `upstream request failed: ${err.message}` });
      } else {
        res.destroy();
      }
    });
    if (body.length) upstream.write(body);
    upstream.end();
  });
});

server.listen(PORT, () => {
  console.log(`service-relay listening on :${PORT} (allowlist: ${[...ALLOWED_HOSTS].join(', ')})`);
});
