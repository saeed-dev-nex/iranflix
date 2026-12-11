// CORS allowlist shared by HTTP and Socket.io: configured client/admin
// origins plus their localhost <-> 127.0.0.1 twins (browsers treat them
// as distinct origins, and dev servers may be opened via either). In
// development the default client/admin ports are always allowed.
export const getCorsOrigins = () => {
  const origins = new Set();
  const addWithTwin = (value) => {
    if (!value) return;
    try {
      const url = new URL(value);
      origins.add(url.origin);
      if (url.hostname === 'localhost') {
        url.hostname = '127.0.0.1';
        origins.add(url.origin);
      } else if (url.hostname === '127.0.0.1') {
        url.hostname = 'localhost';
        origins.add(url.origin);
      }
    } catch {
      // Ignore malformed env values instead of crashing at boot.
    }
  };
  addWithTwin(process.env.CLIENT_URL);
  addWithTwin(process.env.ADMIN_URL);
  if (process.env.NODE_ENV !== 'production') {
    for (const port of [3000, 3001]) {
      addWithTwin(`http://localhost:${port}`);
    }
  }
  return [...origins];
};
