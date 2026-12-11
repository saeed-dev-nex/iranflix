import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from '../../config/axios';

interface Film {
  _id: string;
  title: string;
  slug: string;
  poster_path: string;
  vote_average: number;
  release_date: string;
  is_active: boolean;
  publication_status?: string;
  added_by?: {
    username: string;
    avatar?: string;
  };
}

interface FilmsState {
  list: Film[];
  loading: boolean;
  error: string | null;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const initialState: FilmsState = {
  list: [],
  loading: false,
  error: null,
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
};

export const fetchFilms = createAsyncThunk(
  'films/fetchFilms',
  async ({
    page = 1,
    limit = 20,
    genre = '',
    status = '',
    userId = '',
  }: {
    page?: number;
    limit?: number;
    genre?: string;
    status?: string;
    userId?: string;
  } = {}) => {
    const response = await axios.get(
      `/movies?page=${page}&limit=${limit}&genre=${genre}${
        status ? `&status=${status}` : ''
      }${userId ? `&userId=${userId}` : ''}`
    );
    return response.data;
  }
);

export const deleteFilm = createAsyncThunk(
  'films/deleteFilm',
  async (
    { id, force }: { id: string; force?: boolean },
    { rejectWithValue }
  ) => {
    try {
      await axios.delete(`/movies/${id}${force ? '?force=true' : ''}`);
      return id;
    } catch (error: any) {
      if (error.response && error.response.data.message) {
        return rejectWithValue(error.response.data.message);
      }
      return rejectWithValue(error.message);
    }
  }
);

export const updateFilmStatus = createAsyncThunk(
  'films/updateStatus',
  async ({ id, status }: { id: string; status: string }) => {
    const isActive = status === 'published';
    await axios.put(`/movies/${id}`, {
      publication_status: status,
      is_active: isActive,
    });
    return { id, status, is_active: isActive };
  }
);

const filmsSlice = createSlice({
  name: 'films',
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
      .addCase(fetchFilms.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFilms.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload.data;
        state.total = action.payload.total;
        state.totalPages = action.payload.totalPages;
        state.page = parseInt(action.payload.currentPage);
      })
      .addCase(fetchFilms.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch films';
      })
      .addCase(deleteFilm.fulfilled, (state, action) => {
        state.list = state.list.filter((film) => film._id !== action.payload);
      })
      .addCase(updateFilmStatus.fulfilled, (state, action) => {
        const film = state.list.find((f) => f._id === action.payload.id);
        if (film) {
          film.publication_status = action.payload.status;
          film.is_active = action.payload.is_active;
        }
      });
  },
});

export const { setPage, setLimit } = filmsSlice.actions;

export default filmsSlice.reducer;
