export type SubscriptionPlan = 'Free' | 'Silver' | 'Gold' | 'Diamond';
export type AccessLevel = 'Free' | 'Silver' | 'Special' | 'Exclusive';

// Keys are lower-cased: lookups normalise case (and surrounding space) so
// casing drift between backend payloads cannot change the outcome.
const planLevels: Record<string, number> = {
  free: 0,
  silver: 1,
  gold: 2, // Maps to Special
  diamond: 3, // Maps to Exclusive
};

const contentLevels: Record<string, number> = {
  free: 0,
  silver: 1,
  special: 2,
  exclusive: 3,
};

const ADMIN_ROLES = new Set(['admin', 'superadmin', 'super-admin']);

function normalize(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * M14: fail closed. An unknown user plan is treated as Free, but an
 * unknown content access level is treated as maximally restricted —
 * a new/renamed tier must never silently make paid content free.
 * Only an admin role (when the caller supplies one) may open content
 * whose level is not recognised.
 */
export const canAccessContent = (
  userPlan: string = 'Free',
  contentAccessLevel: string = 'Free',
  userRole?: string | null
): boolean => {
  const userLevel = planLevels[normalize(userPlan)] ?? 0;
  const targetLevel = contentLevels[normalize(contentAccessLevel)];

  if (targetLevel === undefined) {
    return ADMIN_ROLES.has(normalize(userRole));
  }

  return userLevel >= targetLevel;
};

export const getAccessConfig = (level: string) => {
  switch (normalize(level)) {
    case 'free':
      return { label: 'رایگان', color: 'bg-[#1f1f1f]' };
    case 'silver':
      return { label: 'نقره‌ای', color: 'bg-slate-500' };
    case 'special':
      return { label: 'ویژه', color: 'bg-amber-500' };
    case 'exclusive':
      return { label: 'اختصاصی', color: 'bg-fuchsia-600' };
    default:
      // Unknown level: present as restricted, never as free (M14).
      return { label: 'محدود', color: 'bg-red-700' };
  }
};

// Keep for backward compatibility if needed, or redirect
export const getAccessBadgeColor = (level: string) =>
  getAccessConfig(level).color;
