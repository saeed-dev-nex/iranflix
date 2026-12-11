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
