// Shared input-hardening helpers (audit H8 / operator-injection defense).

/**
 * Recursively strip Mongo operator keys ($...) and dotted keys from
 * user-supplied objects (query/body/params). Returns a cleaned copy for
 * plain objects/arrays; primitives pass through unchanged.
 */
export const stripOperatorKeys = (value) => {
  if (Array.isArray(value)) return value.map(stripOperatorKeys);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) continue;
      out[key] = stripOperatorKeys(val);
    }
    return out;
  }
  return value;
};

/** Express middleware: sanitize req.query / req.body / req.params in place. */
const sanitizeInPlace = (obj) => {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else {
      obj[key] = stripOperatorKeys(obj[key]);
    }
  }
};

export const sanitizeInputs = (req, res, next) => {
  // Express 5: req.query is getter-only, so mutate in place.
  sanitizeInPlace(req.query);
  sanitizeInPlace(req.body);
  sanitizeInPlace(req.params);
  next();
};

/** Escape a user string for safe use inside a RegExp (ReDoS / injection). */
export const escapeRegex = (str) =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Pick only allowlisted keys from an object (mass-assignment defense). */
export const pick = (obj, keys) => {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const key of keys) {
    if (obj[key] !== undefined) out[key] = obj[key];
  }
  return out;
};

/** Bounded pagination params: page >= 1, 1 <= limit <= maxLimit. */
export const pagination = (query = {}, defaultLimit = 20, maxLimit = 100) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(
    maxLimit,
    Math.max(1, parseInt(query.limit, 10) || defaultLimit)
  );
  return { page, limit, skip: (page - 1) * limit };
};

/** Fields a client may never set directly on admin create/update (M9). */
export const PROTECTED_FIELDS = [
  '_id', '__v', 'createdAt', 'updatedAt',
  'added_by', 'assigned_admin', 'author',
];

/**
 * Allowlist = the model's own schema paths minus protected fields.
 * Unknown keys (collectionId, forged status fields, ...) are dropped;
 * ownership fields are set server-side by controllers.
 */
export const pickSchemaFields = (Model, body, extraExclude = []) => {
  const exclude = new Set([...PROTECTED_FIELDS, ...extraExclude]);
  const allowed = Object.keys(Model.schema.paths).filter(
    (k) => !exclude.has(k) && !k.includes('.')
  );
  return pick(body, allowed);
};

/** Scoped sub-admins create drafts; publishing is admin/superadmin (M9). */
export const forceDraftForScopedAdmin = (req, data) => {
  if (req.user && /_admin$/.test(req.user.role) && 'publication_status' in data) {
    data.publication_status = 'draft';
  }
  return data;
};

/** Strip HTML tags from user text (comments etc.) — defense in depth. */
export const stripHtml = (str) =>
  typeof str === 'string' ? str.replace(/<[^>]*>/g, '').trim() : str;
