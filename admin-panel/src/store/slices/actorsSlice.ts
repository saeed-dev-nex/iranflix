import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from '../../config/axios';

interface Actor {
  _id: string;
  name: string;
  original_name?: string;
  profile_path: string;
  popularity: number;
}

interface ActorsState {
  list: Actor[];
  loading: boolean;
  error: string | null;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  translationProcess: {
    active: boolean;
    progress: number;
    current: number;
    total: number;
  };
}

const initialState: ActorsState = {
  list: [],
  loading: false,
  error: null,
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  translationProcess: {
    active: false,
    progress: 0,
    current: 0,
    total: 0,
  },
};

export const fetchActors = createAsyncThunk(
  'actors/fetchActors',
  async ({
    page = 1,
    limit = 20,
    search = '',
    department = '',
  }: {
    page?: number;
    limit?: number;
    search?: string;
    department?: string;
  } = {}) => {
    const response = await axios.get(
      `/persons?page=${page}&limit=${limit}&search=${search}&department=${department}`
    );
    return response.data;
  }
);

export const deleteActor = createAsyncThunk(
  'actors/deleteActor',
  async (id: string) => {
    await axios.delete(`/persons/${id}`);
    return id;
  }
);

const actorsSlice = createSlice({
  name: 'actors',
  initialState,
  reducers: {
    setPage: (state, action) => {
      state.page = action.payload;
    },
    setLimit: (state, action) => {
      state.limit = action.payload;
    },
    setTranslationStatus: (state, action) => {
      state.translationProcess.active = action.payload;
      if (!action.payload) {
        state.translationProcess = {
          active: false,
          progress: 0,
          current: 0,
          total: 0,
        };
      }
    },
    setTranslationProgress: (
      state,
      action: { payload: { current: number; total: number } }
    ) => {
      const { current, total } = action.payload;
      state.translationProcess.current = current;
      state.translationProcess.total = total;
      state.translationProcess.progress = Math.round((current / total) * 100);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchActors.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchActors.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload.data;
        state.total = action.payload.count;
        state.totalPages = action.payload.totalPages;
        state.page = parseInt(action.payload.currentPage);
      })
      .addCase(fetchActors.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch actors';
      })
      .addCase(deleteActor.fulfilled, (state, action) => {
        state.list = state.list.filter((a) => a._id !== action.payload);
        state.total -= 1; // Decrement total count
      });
  },
});

export const {
  setPage,
  setLimit,
  setTranslationStatus,
  setTranslationProgress,
} = actorsSlice.actions;

export default actorsSlice.reducer;
