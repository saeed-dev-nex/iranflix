export interface Genre {
  _id: string;
  name: string;
  slug: string;
  image?: string;
}

export interface Cast {
  _id: string;
  person: {
    _id: string;
    name: string;
    profile_path?: string;
  };
  character: string;
  order?: number;
}

export interface Movie {
  _id: string;
  title: string;
  name?: string;
  original_title?: string;
  first_air_date?: string;
  overview: string;
  poster_path: string;
  backdrop_path?: string;
  vote_average: number;
  release_date: string;
  runtime?: number; // in minutes
  genres: Genre[] | string[];
  slug: string;
  type: 'movie' | 'series';
  quality?: string;
  imdbId?: string;
  tmdbId?: string;
  createdAt?: string;
  cast?: Cast[];
  crew?: {
    person: {
      _id: string;
      name: string;
      profile_path?: string;
    };
    job: string;
    department: string;
  }[];
  production_companies?: {
    _id: string;
    name: string;
    logo_path?: string;
    origin_country?: string;
  }[];
  production_countries?: {
    iso_3166_1: string;
    name: string;
  }[];
  spoken_languages?: {
    iso_639_1: string;
    english_name: string;
    name: string;
  }[];
  video_source?: string;
  stream_links?: {
    quality: '480p' | '720p' | '1080p' | '2k' | '4k';
    url: string;
    is_default?: boolean;
  }[];
  access_level?: 'Free' | 'Silver' | 'Special' | 'Exclusive';
  user_rating_average?: number;
  user_rating_count?: number;
  subtitles?: {
    lang: string;
    url: string;
    label: string;
    is_default?: boolean;
  }[];
}

export interface Series extends Movie {
  seasons?: {
    season_number: number;
    episode_count: number;
    air_date: string;
    name: string;
    overview: string;
    poster_path: string;
    vote_average?: number;
  }[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  created_by?: {
    person: {
      _id: string;
      name: string;
      profile_path?: string;
    };
    credit_id: string;
  }[];
}

export interface ApiResponse<T> {
  success: boolean;
  count?: number;
  pagination?: {
    page: number;
    limit: number;
    totalPages: number;
    total: number;
  };
  data: T;
}

export interface MovieParams {
  page?: number;
  limit?: number;
  sort?: string;
  sortBy?: string;
  genre?: string;
  genreId?: string;
  year?: string;
  search?: string;
  type?: 'movie' | 'series';
}

export interface Episode {
  _id: string;
  series_ref: string;
  season_number: number;
  episode_number: number;
  name: string;
  overview: string;
  air_date: string;
  runtime: number;
  vote_average: number;
  still_path: string;
  video_source?: string;
  stream_links?: {
    quality: '480p' | '720p' | '1080p' | '2k' | '4k';
    url: string;
    is_default?: boolean;
  }[];
  subtitles?: {
    lang: string;
    url: string;
    label: string;
    is_default?: boolean;
  }[];
}

export interface Plan {
  id: string;
  name: string;
  price: number;
  features: string[];
}

export interface PlaylistItem {
  contentId: Movie | Series;
  contentType: 'Movie' | 'TVSeries';
  addedAt: string;
}

export interface Playlist {
  _id: string;
  name: string;
  isPublic: boolean;
  items: PlaylistItem[];
  createdAt: string;
}

export interface Subscription {
  plan: string;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  usage?: {
    playlistCount: number;
  };
}

export interface Transaction {
  transactionId: string;
  plan: string;
  amount: number;
  status: 'success' | 'failed';
  date?: string;
  createdAt?: string;
  refId: string;
}

export interface Comment {
  _id: string;
  user: {
    _id: string;
    username: string;
    avatar?: string;
  };
  content: string;
  createdAt: string;
  isSpoiler: boolean;
  rating?: number;
  replies?: Comment[];
  likes?: string[];
  dislikes?: string[];
}

export interface Person {
  _id: string;
  name: string;
  profile_path?: string;
  known_for_department?: string;
  biography?: string;
  birthday?: string;
  place_of_birth?: string;
  popularity?: number;
  credits?: {
    movies: Movie[];
    series: Movie[];
  };
}

export interface Collection {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  items: {
    contentId: Movie;
    contentType: 'Movie' | 'TVSeries';
    order?: number;
  }[];
  showRank?: boolean;
  background?: {
    type: string;
    value: string;
  };
}

export interface Widget {
  id?: string;
  _id?: string;
  type: string;
  title?: string;
  data?: unknown;
  settings?: Record<string, unknown>;
}
