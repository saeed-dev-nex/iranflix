export type SubscriptionPlan = 'Free' | 'Silver' | 'Gold' | 'Diamond';
export type AccessLevel = 'Free' | 'Silver' | 'Special' | 'Exclusive';

const planLevels: Record<string, number> = {
  Free: 0,
  Silver: 1,
  Gold: 2, // Maps to Special
  Diamond: 3, // Maps to Exclusive
};

const contentLevels: Record<string, number> = {
  Free: 0,
  Silver: 1,
  Special: 2,
  Exclusive: 3,
};

export const canAccessContent = (
  userPlan: string = 'Free',
  contentAccessLevel: string = 'Free'
): boolean => {
  // Normalize input (case-insensitive if needed, but assuming strict for now)
  // Fix: User plan might be lowercase 'free' from some sources? Assuming Title Case based on types.

  const userLevel = planLevels[userPlan] ?? 0;
  const targetLevel = contentLevels[contentAccessLevel] ?? 0;

  return userLevel >= targetLevel;
};

export const getAccessConfig = (level: string) => {
  switch (level) {
    case 'Free':
      return { label: 'رایگان', color: 'bg-[#1f1f1f]' };
    case 'Silver':
      return { label: 'نقره‌ای', color: 'bg-slate-500' };
    case 'Special':
      return { label: 'ویژه', color: 'bg-amber-500' };
    case 'Exclusive':
      return { label: 'اختصاصی', color: 'bg-fuchsia-600' };
    default:
      return { label: 'رایگان', color: 'bg-[#1f1f1f]' };
  }
};

// Keep for backward compatibility if needed, or redirect
export const getAccessBadgeColor = (level: string) =>
  getAccessConfig(level).color;
