import Plan from '../../modules/subscription/plan.model.js';

// Stream entitlement (audit C4/H7): quality gating enforced server-side.
// Public payloads carry no stream links at all; authenticated payloads
// only include qualities at or below the user's plan constraint
// (per-user override wins). Admins see everything.

export const QUALITY_LEVELS = ['480p', '720p', '1080p', '2k', '4k'];

const qualityIndex = (q) => {
  if (q === '4k_hdr') return QUALITY_LEVELS.length - 1; // plan enum top tier
  return QUALITY_LEVELS.indexOf(q);
};

const ADMIN_ROLES = ['admin', 'superadmin', 'movie_admin', 'series_admin'];

/**
 * Resolve the maximum quality a user may stream.
 * Returns null for guests (no links), '4k' for admins.
 */
export const getAllowedQuality = async (user) => {
  if (!user) return null;
  if (ADMIN_ROLES.includes(user.role)) return '4k';

  const override = user.subscription?.overrides?.quality;
  if (override && qualityIndex(override) >= 0) return override;

  const planId = user.subscription?.plan || 'Free';
  const plan =
    (await Plan.findOne({ id: planId }).lean()) ||
    (await Plan.findOne({ id: 'Free' }).lean());
  return plan?.constraints?.quality || '480p';
};

/** Filter stream_links to qualities the user is entitled to. */
export const filterStreamLinks = (links, allowedQuality) => {
  if (!allowedQuality || !Array.isArray(links)) return [];
  const maxIdx = qualityIndex(allowedQuality);
  return links.filter((l) => {
    const idx = qualityIndex(l.quality);
    return idx >= 0 && idx <= maxIdx;
  });
};

/**
 * Attach entitled stream_links (and legacy video_source) to a plain-object
 * movie/episode payload. `doc` must have been fetched with
 * .select('+stream_links +video_source'). Guests get neither field.
 * Legacy video_source has no quality tag: it is only exposed to
 * authenticated users whose plan allows above-480p, or admins.
 */
export const applyStreamEntitlement = async (doc, user) => {
  const allowed = await getAllowedQuality(user);
  const links = filterStreamLinks(doc.stream_links, allowed);
  if (allowed) {
    doc.stream_links = links;
    const isAdmin = user && ADMIN_ROLES.includes(user.role);
    if (!isAdmin && qualityIndex(allowed) <= qualityIndex('480p')) {
      delete doc.video_source;
    }
  } else {
    delete doc.stream_links;
    delete doc.video_source;
  }
  return doc;
};

// Content access_level (Free/Silver/Special/Exclusive) vs plan tier.
const ACCESS_RANK = { Free: 0, Silver: 1, Special: 2, Exclusive: 3 };
const PLAN_RANK = { Free: 0, Silver: 1, Gold: 2, Diamond: 3 };

export const canAccessContent = (user, accessLevel) => {
  if (!accessLevel || accessLevel === 'Free') return true;
  if (!user) return false;
  if (ADMIN_ROLES.includes(user.role)) return true;
  const planRank = PLAN_RANK[user.subscription?.plan || 'Free'] ?? 0;
  return planRank >= (ACCESS_RANK[accessLevel] ?? 0);
};
