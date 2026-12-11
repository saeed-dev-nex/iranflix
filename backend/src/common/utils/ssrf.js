import dns from 'dns';
import net from 'net';
import http from 'http';
import https from 'https';
import AppError from './AppError.js';

// SSRF defense (audit C3/H7/H10): only http/https, every resolved address
// must be a public IP, redirects re-validated hop by hop, and the TCP
// connection is pinned to the validated IP (Host header / TLS SNI carry
// the original hostname) so DNS rebinding between check and connect
// cannot swap in a private address.

const isPrivateIPv4 = (ip) => {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
  const [a, b] = parts;
  return (
    a === 0 || // 0.0.0.0/8 "this host"
    a === 10 || // private
    a === 127 || // loopback
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 168) || // private
    (a === 192 && b === 0) || // 192.0.0.0/24 + TEST-NET-1 (192.0.2.0/24)
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51) || // TEST-NET-2
    (a === 203 && b === 0) || // TEST-NET-3
    a >= 224 // multicast / reserved
  );
};

const isPrivateIPv6 = (ip) => {
  const lower = ip.toLowerCase().split('%')[0];
  if (lower === '::1' || lower === '::') return true; // loopback/unspecified
  if (lower.startsWith('fe8') || lower.startsWith('fe9') ||
      lower.startsWith('fea') || lower.startsWith('feb')) return true; // fe80::/10 link-local
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // fc00::/7 unique-local
  if (lower.startsWith('ff')) return true; // multicast
  // IPv4-mapped / compatible forms: ::ffff:a.b.c.d
  const mapped = lower.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);
  return false;
};

export const isPrivateIp = (ip) => {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateIPv4(ip);
  if (family === 6) return isPrivateIPv6(ip);
  return true; // unparseable => treat as unsafe
};

/**
 * Validate a URL for server-side fetching. Returns { url, address, family }
 * with a validated public IP to pin the connection to.
 * Throws AppError(400) for anything unsafe.
 */
export const assertPublicUrl = async (rawUrl) => {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new AppError('Invalid URL format', 400);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError('Only http/https URLs are allowed', 400);
  }
  if (url.username || url.password) {
    throw new AppError('URLs with embedded credentials are not allowed', 400);
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new AppError('URL host is not allowed', 400);
  }

  let addresses;
  if (net.isIP(hostname)) {
    addresses = [{ address: hostname, family: net.isIP(hostname) }];
  } else {
    try {
      addresses = await dns.promises.lookup(hostname, {
        all: true,
        verbatim: true,
      });
    } catch {
      throw new AppError('URL host could not be resolved', 400);
    }
  }
  if (!addresses.length || addresses.some((a) => isPrivateIp(a.address))) {
    throw new AppError('URL resolves to a non-public address', 400);
  }
  return { url, address: addresses[0].address, family: addresses[0].family };
};

/**
 * GET a public URL with SSRF guard + pinned IP. Follows up to maxRedirects
 * redirects, re-validating every hop. Resolves with the http(s) response
 * stream (caller pipes/consumes). Rejects with AppError on unsafe URLs,
 * network errors, or timeout.
 */
export const fetchPublicUrl = async (
  rawUrl,
  { headers = {}, timeoutMs = 30000, maxRedirects = 3 } = {}
) => {
  let current = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const { url, address, family } = await assertPublicUrl(current);
    const isHttps = url.protocol === 'https:';
    const transport = isHttps ? https : http;

    const response = await new Promise((resolve, reject) => {
      const req = transport.request(
        {
          host: address, // pinned validated IP
          family,
          port: url.port || (isHttps ? 443 : 80),
          path: url.pathname + url.search,
          method: 'GET',
          servername: isHttps ? url.hostname : undefined, // TLS SNI + cert check
          headers: {
            'User-Agent': 'IRFLIX/1.0',
            Accept: '*/*',
            ...headers,
            Host: url.host,
          },
          timeout: timeoutMs,
        },
        resolve
      );
      req.on('timeout', () => {
        req.destroy();
        reject(new AppError('Request timeout', 504));
      });
      req.on('error', (err) => {
        if (err instanceof AppError) return reject(err);
        reject(new AppError('Failed to fetch remote URL', 502));
      });
      req.end();
    });

    const status = response.statusCode || 0;
    if (status >= 300 && status < 400 && response.headers.location) {
      response.resume(); // drain
      if (hop === maxRedirects) {
        throw new AppError('Too many redirects', 502);
      }
      current = new URL(response.headers.location, url).toString();
      continue; // re-validate next hop
    }
    return response;
  }
  throw new AppError('Too many redirects', 502);
};
