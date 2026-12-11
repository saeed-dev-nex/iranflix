import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from '../../config/axios';

export interface CollectionItemContent {
  _id: string;
  title?: string;
  name?: string;
  poster_path?: string;
  release_date?: string;
  first_air_date?: string;
}

export interface CollectionItem {
  contentId: CollectionItemContent | string;
  contentType: string;
  order?: number;
  _id?: string;
}

export interface Collection {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  thumbnail?: string;
  type: 'movie' | 'series';
  items: CollectionItem[];
  background?: {
    type: string;
    value: string;
  };
  is_active: boolean;
  publication_status: string;
  itemCount?: number;
  created_by?: {
    username: string;
    avatar?: string;
  };
}

interface CollectionsState {
  list: Collection[];
  loading: boolean;
  error: string | null;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const initialState: CollectionsState = {
  list: [],
  loading: false,
  error: null,
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
};

interface FetchCollectionsResponse {
  data: Collection[];
  currentPage: string;
  total: number;
  totalPages: number;
}

export const fetchCollections = createAsyncThunk(
  'collections/fetchCollections',
  async ({
    page = 1,
    limit = 20,
    type = '',
    status = '',
  }: {
    page?: number;
    limit?: number;
    type?: string;
    status?: string;
  } = {}) => {
    const response = await axios.get<FetchCollectionsResponse>(
      `/collections?page=${page}&limit=${limit}${type ? `&type=${type}` : ''}${
        status ? `&status=${status}` : ''
      }`
    );
    return response.data;
  }
);

export const deleteCollection = createAsyncThunk(
  'collections/deleteCollection',
  async ({ id, force }: { id: string; force?: boolean }) => {
    await axios.delete(`/collections/${id}${force ? '?force=true' : ''}`);
    return id;
  }
);

export const updateCollectionStatus = createAsyncThunk(
  'collections/updateStatus',
  async ({ id, status }: { id: string; status: string }) => {
    const isActive = status === 'published';
    await axios.put(`/collections/${id}`, {
      publication_status: status,
      is_active: isActive,
    });
    return { id, status, is_active: isActive };
  }
);

const collectionsSlice = createSlice({
  name: 'collections',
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
      .addCase(fetchCollections.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCollections.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload.data;
        state.total = action.payload.total;
        state.totalPages = action.payload.totalPages;
        state.page = parseInt(action.payload.currentPage);
      })
      .addCase(fetchCollections.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch collections';
      })
      .addCase(deleteCollection.fulfilled, (state, action) => {
        state.list = state.list.filter((c) => c._id !== action.payload);
      })
      .addCase(updateCollectionStatus.fulfilled, (state, action) => {
        const collection = state.list.find((c) => c._id === action.payload.id);
        if (collection) {
          collection.publication_status = action.payload.status;
          collection.is_active = action.payload.is_active;
        }
      });
  },
});

export const { setPage, setLimit } = collectionsSlice.actions;

export default collectionsSlice.reducer;
