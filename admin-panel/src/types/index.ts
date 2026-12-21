export interface UIState {
  mobileOpen: boolean;
  collapsed: boolean;
}

export interface Film {
  id: string;
  titleFa: string;
  titleEn: string;
  year: string;
  genres: string[];
  poster: string;
  rating: number;
  status: "published" | "draft" | "archived"; // منتشر شده، پیش‌نویس، آرشیو
  views: number;
  seasons?: number;
  episodes?: number;
  addedBy: {
    name: string;
    avatar: string;
  };
}

export interface FilmsState {
  list: Film[];
  loading: boolean;
  error: string | null;
}

export * from "./series";

export interface PlanContentAccess {
  value: string;
  label: string;
}

export interface PlanBonus {
  purchaseDuration: number;
  rewardMonths: number;
}

export interface SubscriptionPlan {
  _id: string;
  id: string;
  name: string;
  description?: string;
  price: {
    monthly: number;
    quarterly?: number;
    semiannual?: number;
    annual?: number;
  };
  constraints: {
    quality: string;
    concurrentStreams: number;
    maxPlaylists?: number;
    maxItems?: number;
    contentAccess?: (string | PlanContentAccess)[];
    adsEnabled?: boolean;
    downloadEnabled?: boolean;
  };
  bonuses?: PlanBonus[];
  isActive?: boolean;
}

export interface Coupon {
  _id: string;
  code: string;
  description?: string;
  discountType: string;
  discountValue: number;
  targetPlans?: string[];
  targetDurations?: number[];
  usedCount: number;
  maxUses: number;
  expiresAt?: string;
  isActive: boolean;
}

export interface FinancialTransaction {
  _id: string;
  refId?: string;
  user?: { username?: string } | null;
  amount: number;
  plan?: string;
  status: string;
  createdAt: string;
}

export interface FinancialStats {
  totalRevenue: number;
  revenueChart?: { month: string; count: number }[];
  recentTransactions?: FinancialTransaction[];
}
