// Minimal structured logger (audit L7). One JSON line per event in
// production; readable lines in development. Never log secrets: callers
// pass messages/metadata only, and known secret keys are redacted here.
const SECRET_KEYS = /pass|token|secret|otp|authorization|cookie/i;

const redact = (value) => {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SECRET_KEYS.test(k) ? '[redacted]' : redact(v);
    }
    return out;
  }
  return value;
};

const write = (level, args) => {
  const [first, ...rest] = args;
  const message =
    typeof first === 'string' ? first : JSON.stringify(redact(first));
  const meta = rest.map((a) =>
    a instanceof Error ? { error: a.message } : redact(a)
  );
  if (process.env.NODE_ENV === 'production') {
    const line = { ts: new Date().toISOString(), level, message };
    if (meta.length) line.meta = meta;
    (level === 'error' ? console.error : console.log)(JSON.stringify(line));
  } else {
    (level === 'error' ? console.error : console.log)(
      `[${level}] ${message}`,
      ...meta
    );
  }
};

const logger = {
  info: (...args) => write('info', args),
  warn: (...args) => write('warn', args),
  error: (...args) => write('error', args),
};

export default logger;
