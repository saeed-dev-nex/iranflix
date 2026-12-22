import api from './axios';
import { MOCK_PAYMENT_ENABLED } from './apiBase';
import {
  ApiResponse,
  Movie,
  MovieParams,
  Genre,
  Episode,
  Comment,
  Person,
  Collection,
  PlaylistItem,
  Widget,
} from '@/types';

/**
 * Fetches episodes for a specific series and season.
 * @param seriesId - The ID or Slug of the series.
 * @param seasonNumber - The season number to fetch.
 */
export const getSeriesEpisodes = async (
  seriesId: string,
  seasonNumber: number
) => {
  const { data } = await api.get<ApiResponse<Episode[]>>(
    `/series/${seriesId}/episodes`,
    {
      params: { season: seasonNumber },
    }
  );
  return data;
};

/**
 * Fetches a list of movies or series based on parameters.
 * @param params - Query parameters for filtering (type, genres, sorting, etc.)
 */
export const getMovies = async (params?: MovieParams) => {
  const endpoint = params?.type === 'series' ? '/series' : '/movies';
  const { data } = await api.get<ApiResponse<Movie[]>>(endpoint, { params });
  return data;
};

export const getTrendingMovies = async () => {
  const { data } = await api.get<ApiResponse<Movie[]>>('/movies', {
    params: { sort: '-rating', limit: 10 },
  });
  return data;
};

export const getNewSeries = async () => {
  const { data } = await api.get<ApiResponse<Movie[]>>('/series', {
    params: { sort: '-createdAt', limit: 10 },
  });
  return data;
};

export const getMovieBySlug = async (slug: string, token?: string) => {
  if (!slug || slug === 'undefined') {
    return { success: false, data: null };
  }
  // Backend only includes stream_links for authenticated, plan-allowed
  // requests — forward the session token when we have one.
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const { data } = await api.get<ApiResponse<Movie>>(`/movies/${slug}`, {
    headers,
  });
  return data;
};

export const getSeriesBySlug = async (slug: string, token?: string) => {
  if (!slug || slug === 'undefined') {
    return { success: false, data: null };
  }
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const { data } = await api.get<ApiResponse<Movie>>(`/series/${slug}`, {
    headers,
  });
  return data;
};

export const getGenres = async () => {
  const { data } = await api.get<ApiResponse<Genre[]>>('/genres');
  return data;
};

export const getGenreBySlug = async (slug: string) => {
  const { data } = await api.get<ApiResponse<Genre>>(`/genres/slug/${slug}`);
  return data;
};

export const searchMovies = async (
  query: string,
  type: 'movie' | 'series' = 'movie'
) => {
  const { data } = await api.get<ApiResponse<Movie[]>>('/movies/search-tmdb', {
    params: { query, type },
  });
  return data;
};

/**
 * Fetches comments for a specific content item.
 * @param targetModel - The type of content (Movie, TVSeries, etc.)
 * @param targetId - The ID of the content.
 */
export const getComments = async (
  targetModel: 'Movie' | 'TVSeries' | 'Episode' | 'Blog',
  targetId: string
) => {
  const { data } = await api.get<ApiResponse<Comment[]>>(
    `/comments/${targetModel}/${targetId}`
  );
  return data;
};

export const addComment = async (
  commentData: {
    targetModel: 'Movie' | 'TVSeries' | 'Episode' | 'Blog';
    targetId: string;
    content: string;
    isSpoiler?: boolean;
    rating?: number;
    replyTo?: string;
  },
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const { data } = await api.post<ApiResponse<Comment>>(
    '/comments',
    commentData,
    {
      headers,
    }
  );
  return data;
};

export const likeComment = async (commentId: string, token: string) => {
  const { data } = await api.put<ApiResponse<unknown>>(
    `/comments/${commentId}/like`,
    {},
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return data;
};

export const dislikeComment = async (commentId: string, token: string) => {
  const { data } = await api.put<ApiResponse<unknown>>(
    `/comments/${commentId}/dislike`,
    {},
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return data;
};
export const getPageLayout = async () => {
  const { data } = await api.get<ApiResponse<Widget[]>>('/page-layout');
  return data;
};

export const getAvailableYears = async (type: 'movie' | 'series' = 'movie') => {
  const endpoint =
    type === 'series' ? '/series/available-years' : '/movies/available-years';
  const { data } = await api.get<ApiResponse<number[]>>(endpoint);
  return data;
};

export const getPersons = async (
  page: number = 1,
  limit: number = 20,
  search?: string
) => {
  const { data } = await api.get<ApiResponse<Person[]>>('/persons', {
    params: { page, limit, search },
  });
  return data;
};

export const getPerson = async (id: string) => {
  const { data } = await api.get<ApiResponse<Person>>(`/persons/${id}`);
  return data;
};

export const getCollections = async () => {
  const { data } = await api.get<ApiResponse<Collection[]>>(
    '/collections/published'
  );
  return data;
};

export const getCollectionBySlug = async (slug: string) => {
  const { data } = await api.get<ApiResponse<Collection>>(
    `/collections/${slug}`
  );
  return data;
};

export const getSimilarContent = async (
  id: string,
  type: 'movie' | 'series'
) => {
  const endpoint =
    type === 'series' ? `/series/${id}/similar` : `/movies/${id}/similar`;
  const { data } = await api.get<ApiResponse<Movie[]>>(endpoint);
  return data;
};

// --- Subscription API ---

/**
 * Retrieves all available subscription plans.
 */
export const getSubscriptionPlans = async () => {
  const { data } = await api.get<ApiResponse<import('@/types').Plan[]>>(
    '/subscription/plans'
  );
  return data;
};

export const getMySubscription = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<import('@/types').Subscription>>(
    '/subscription/me',
    { headers }
  );
  return data;
};

export const getTransactionHistory = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<import('@/types').Transaction[]>>(
    '/transactions/my',
    { headers }
  );
  return data;
};

export const mockPayment = async (
  paymentData: {
    planId: string;
    simulateFailure?: boolean;
    duration?: number;
    couponCode?: string;
  },
  token?: string
) => {
  // C2: mock checkout is dev-only and opt-in; never call it otherwise.
  if (!MOCK_PAYMENT_ENABLED) {
    throw new Error('درگاه پرداخت هنوز فعال نشده است.');
  }
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<ApiResponse<unknown>>(
    '/subscription/payment/mock',
    paymentData,
    { headers }
  );
  return data;
};

export const zarinpalPaymentRequest = async (
  paymentData: {
    planId: string;
    duration?: number;
    couponCode?: string;
  },
  token?: string
) => {
  // Amount is computed server-side; we only send plan/duration/coupon
  // and then redirect the browser to the gateway StartPay URL.
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<
    ApiResponse<{ paymentUrl: string; transactionId: string; amount: number }>
  >('/subscription/payment/zarinpal/request', paymentData, { headers });
  return data;
};

export const validateCoupon = async (
  code: string,
  planId: string,
  duration: number,
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<
    ApiResponse<{ valid: boolean; calculatedDiscount: number }> & {
      status?: string;
    }
  >(
    '/subscription/coupons/validate',
    { code, planId, duration },
    { headers }
  );
  return data;
};

// --- Playlist API ---

/**
 * Retrieves the current user's playlists.
 * @param token - Optional auth token (for server-side usage).
 */
export const getMyPlaylists = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<import('@/types').Playlist[]>>(
    '/playlists',
    { headers }
  );
  return data;
};

export const createPlaylist = async (
  name: string,
  isPublic: boolean = false,
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<ApiResponse<import('@/types').Playlist>>(
    '/playlists',
    { name, isPublic },
    { headers }
  );
  return data;
};

export const deletePlaylist = async (id: string, token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  await api.delete(`/playlists/${id}`, { headers });
};

export const getPlaylist = async (id: string, token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<import('@/types').Playlist>>(
    `/playlists/${id}`,
    { headers }
  );
  return data;
};

export const addItemToPlaylist = async (
  playlistId: string,
  contentId: string,
  contentType: 'Movie' | 'TVSeries',
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<ApiResponse<unknown>>(
    `/playlists/${playlistId}/items`,
    { contentId, contentType },
    { headers }
  );
  return data;
};

export const removeItemFromPlaylist = async (
  playlistId: string,
  contentId: string,
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.delete<ApiResponse<unknown>>(
    `/playlists/${playlistId}/items`,
    {
      data: { contentId },
      headers,
    }
  );
  return data;
};

// --- Requests API ---

/**
 * Submits a new content request (e.g. user requesting a movie).
 */
export const createRequest = async (
  requestData: Record<string, unknown>,
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<ApiResponse<unknown>>(
    '/requests',
    requestData,
    {
      headers,
    }
  );
  return data;
};

export const getMyRequests = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<any[]>>('/requests/my', {
    headers,
  });
  return data;
};

// --- User Profile API ---

/**
 * Updates the current user's profile information.
 */
export const updateProfile = async (
  profileData: Record<string, unknown>,
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.put<ApiResponse<unknown>>(
    '/users/profile',
    profileData,
    { headers }
  );
  return data;
};

export const updatePassword = async (
  passwordData: Record<string, unknown>,
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.put<ApiResponse<unknown>>(
    '/users/profile/password',
    passwordData,
    { headers }
  );
  return data;
};

// --- Favorites API ---

/**
 * Adds an item to the user's favorites.
 */
export const addToFavorites = async (
  contentId: string,
  contentType: 'Movie' | 'TVSeries',
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.put<ApiResponse<unknown>>(
    '/users/favorites',
    { contentId, contentType },
    { headers }
  );
  return data;
};

export const removeFromFavorites = async (
  contentId: string,
  token?: string
) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  await api.delete(`/users/favorites/${contentId}`, { headers });
};

export const recordWatchHistory = async (
  contentId: string,
  contentType: 'Movie' | 'TVSeries' | 'Episode',
  progress: number,
  duration: number,
  token: string
) => {
  const { data } = await api.post<ApiResponse<unknown>>(
    '/users/watch-history',
    { contentId, contentType, progress, duration },
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  return data;
};

export const getMyFavorites = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<PlaylistItem[]>>('/users/favorites', {
    headers,
  });
  return data;
};

export const generateReferralLink = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<ApiResponse<{ code: string; url: string }>>(
    '/users/referral/generate',
    {},
    { headers }
  );
  return data;
};

export const getReferralStats = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<unknown>>(
    '/users/referral/stats',
    {
      headers,
    }
  );
  return data;
};

// --- Bale OTP link API ---

export interface BaleLinkStatus {
  baleLinked?: boolean;
  phoneVerified?: boolean;
  phoneNumber?: string | null;
}

/** Current user, including Bale link / phone verification status. */
export const getMe = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<BaleLinkStatus>>('/auth/me', {
    headers,
  });
  return data;
};

/** One-time deep link into the Bale bot to link this account. */
export const createBaleLinkToken = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.post<
    ApiResponse<{ deepLink: string; expiresInMinutes: number }>
  >('/auth/bale/link-token', {}, { headers });
  return data;
};

/** Is the Bale bot configured on the backend (show the verify button)? */
export const getBaleConfig = async () => {
  const { data } = await api.get<ApiResponse<{ configured: boolean }>>(
    '/auth/bale/config'
  );
  return data;
};

/**
 * Deep link for a pending account from the verification page.
 * Requires the account password — never issued by email alone.
 */
export const createPendingBaleLinkToken = async (
  email: string,
  password: string
) => {
  const { data } = await api.post<
    ApiResponse<{
      alreadyLinked: boolean;
      deepLink: string | null;
      expiresInMinutes: number | null;
    }>
  >('/auth/bale/pending-link-token', { email, password });
  return data;
};

export const unlinkBale = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.delete<ApiResponse<unknown>>('/auth/bale/link', {
    headers,
  });
  return data;
};

export const getWidgets = async (token?: string) => {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const { data } = await api.get<ApiResponse<Widget[]>>('/widgets', {
    headers,
  });
  return data;
};
