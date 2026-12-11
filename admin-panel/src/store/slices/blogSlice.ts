import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from '../../config/axios';

interface BlogPost {
  _id: string;
  title: string;
  slug: string;
  category: string;
  views: number;
  status: string;
  isPublished: boolean;
  isArchived: boolean;
  author: {
    username: string;
    firstName?: string;
    lastName?: string;
    name?: string;
  };
  createdAt: string;
  image?: string;
  content?: string;
  tags?: string[];
}

interface Pagination {
  page: number;
  limit: number;
  totalPages: number;
  total: number;
}

interface BlogState {
  list: BlogPost[];
  pagination: Pagination;
  loading: boolean;
  error: string | null;
}

const initialState: BlogState = {
  list: [],
  pagination: {
    page: 1,
    limit: 20,
    totalPages: 1,
    total: 0,
  },
  loading: false,
  error: null,
};

export const fetchPosts = createAsyncThunk(
  'blog/fetchPosts',
  async (
    params: {
      page?: number;
      limit?: number;
      status?: string;
      category?: string;
      search?: string;
    } = {}
  ) => {
    const response = await axios.get('/blog', { params });
    return response.data;
  }
);

export const deletePost = createAsyncThunk(
  'blog/deletePost',
  async (
    { id, force }: { id: string; force?: boolean },
    { rejectWithValue }
  ) => {
    try {
      await axios.delete(`/blog/${id}`, { params: { force } });
      return id;
    } catch (error: any) {
      if (error.response && error.response.data.message) {
        return rejectWithValue(error.response.data.message);
      }
      return rejectWithValue(error.message);
    }
  }
);

export const restorePost = createAsyncThunk(
  'blog/restorePost',
  async (id: string) => {
    const response = await axios.put(`/blog/${id}`, { isArchived: false });
    return response.data.data;
  }
);

const blogSlice = createSlice({
  name: 'blog',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchPosts.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchPosts.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload.data;
        const limit = action.meta.arg.limit || 20;
        state.pagination = {
          page: action.meta.arg.page || 1,
          limit: limit,
          total: action.payload.total,
          totalPages: Math.ceil(action.payload.total / limit),
        };
      })
      .addCase(fetchPosts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch posts';
      })
      .addCase(deletePost.fulfilled, (state, action) => {
        state.list = state.list.filter((p) => p._id !== action.payload);
      })
      .addCase(restorePost.fulfilled, (state, action) => {
        state.list = state.list.filter((p) => p._id !== action.payload._id); // Remove from archived list
      });
  },
});

export default blogSlice.reducer;
