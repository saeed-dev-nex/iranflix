import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from '../../config/axios';

interface Series {
  _id: string;
  name: string;
  slug: string;
  poster_path: string;
  vote_average: number;
  first_air_date: string;
  is_active: boolean;
  number_of_seasons: number;
  number_of_episodes: number;
  publication_status?: string;
  added_by?: {
    username: string;
    avatar?: string;
  };
}

interface SeriesState {
  list: Series[];
  loading: boolean;
  error: string | null;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const initialState: SeriesState = {
  list: [],
  loading: false,
  error: null,
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
};

export const fetchSeries = createAsyncThunk(
  'series/fetchSeries',
  async ({
    page = 1,
    limit = 20,
    genre = '',
    status = '',
  }: {
    page?: number;
    limit?: number;
    genre?: string;
    status?: string;
  } = {}) => {
    const response = await axios.get(
      `/series?page=${page}&limit=${limit}&genre=${genre}${
        status ? `&status=${status}` : ''
      }`
    );
    return response.data;
  }
);

export const deleteSeries = createAsyncThunk(
  'series/deleteSeries',
  async (
    { id, force }: { id: string; force?: boolean },
    { rejectWithValue }
  ) => {
    try {
      await axios.delete(`/series/${id}${force ? '?force=true' : ''}`);
      return id;
    } catch (error: any) {
      if (error.response && error.response.data.message) {
        return rejectWithValue(error.response.data.message);
      }
      return rejectWithValue(error.message);
    }
  }
);

export const updateSeriesStatus = createAsyncThunk(
  'series/updateStatus',
  async ({ id, status }: { id: string; status: string }) => {
    const isActive = status === 'published';
    await axios.put(`/series/${id}`, {
      publication_status: status,
      is_active: isActive,
    });
    return { id, status, is_active: isActive };
  }
);

const seriesSlice = createSlice({
  name: 'series',
  initialState,
  reducers: {
    setPage: (state, action) => {
      state.page = action.payload;
    },
    setLimit: (state, action) => {
      state.limit = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSeries.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSeries.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload.data;
        state.total = action.payload.total;
        state.totalPages = action.payload.totalPages;
        state.page = parseInt(action.payload.currentPage);
      })
      .addCase(fetchSeries.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch series';
      })
      .addCase(deleteSeries.fulfilled, (state, action) => {
        state.list = state.list.filter((s) => s._id !== action.payload);
      })
      .addCase(updateSeriesStatus.fulfilled, (state, action) => {
        const series = state.list.find((s) => s._id === action.payload.id);
        if (series) {
          series.publication_status = action.payload.status;
          series.is_active = action.payload.is_active;
        }
      });
  },
});

export const { setPage, setLimit } = seriesSlice.actions;

export default seriesSlice.reducer;
