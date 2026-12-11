import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from '../../config/axios';

interface CommentTarget {
  _id: string;
  title?: string;
  name?: string;
  poster_path?: string;
  image?: string;
}

interface Comment {
  _id: string;
  content: string;
  user: { username: string; avatar: string };
  targetModel: string;
  targetId: CommentTarget;
  status: 'pending' | 'approved' | 'rejected';
  rating?: number;
  createdAt: string;
}

interface CommentsState {
  list: Comment[];
  loading: boolean;
  error: string | null;
}

const initialState: CommentsState = {
  list: [],
  loading: false,
  error: null,
};

export const fetchComments = createAsyncThunk(
  'comments/fetchComments',
  async () => {
    const response = await axios.get('/comments/admin/all');
    return response.data.data;
  }
);

export const updateCommentStatus = createAsyncThunk(
  'comments/updateStatus',
  async ({ id, status }: { id: string; status: string }) => {
    await axios.put(`/comments/${id}/status`, { status });
    return { id, status };
  }
);

export const deleteComment = createAsyncThunk(
  'comments/deleteComment',
  async (id: string) => {
    await axios.delete(`/comments/${id}`);
    return id;
  }
);

const commentsSlice = createSlice({
  name: 'comments',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchComments.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchComments.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchComments.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch comments';
      })
      .addCase(updateCommentStatus.fulfilled, (state, action) => {
        const index = state.list.findIndex((c) => c._id === action.payload.id);
        if (index !== -1) {
          state.list[index].status = action.payload.status as Comment['status'];
        }
      })
      .addCase(deleteComment.fulfilled, (state, action) => {
        state.list = state.list.filter((c) => c._id !== action.payload);
      });
  },
});

export default commentsSlice.reducer;
