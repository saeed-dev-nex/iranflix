export interface Episode {
  _id: string;
  series_ref: string;
  season_number: number;
  episode_number: number;
  name: string;
  overview: string;
  air_date?: string;
  still_path?: string;
  video_source?: string;
  stream_links?: {
    quality: '480p' | '720p' | '1080p' | '4k';
    url: string;
    is_default: boolean;
  }[];
  subtitles?: {
    lang: string;
    url: string;
    label: string;
    quality?: '480p' | '720p' | '1080p' | '4k' | 'Unknown';
    is_default: boolean;
  }[];
  runtime?: number;
  vote_average?: number;
  is_active?: boolean;
}

export interface Season {
  _id?: string;
  season_number: number;
  episode_count: number;
  name: string;
  overview: string;
  poster_path: string;
  air_date?: string;
  subtitles?: {
    lang: string;
    url: string;
    label: string;
    quality?: '480p' | '720p' | '1080p' | '4k' | 'Unknown';
    is_default: boolean;
  }[];
}
