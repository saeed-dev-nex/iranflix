import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "../../config/axios";

interface Genre {
  _id: string;
  name: string;
  image?: string;
}

interface GenresState {
  list: Genre[];
  loading: boolean;
  error: string | null;
}

const initialState: GenresState = {
  list: [],
  loading: false,
  error: null,
};

export const fetchGenres = createAsyncThunk("genres/fetchGenres", async () => {
  const response = await axios.get("/genres");
  return response.data.data;
});

export const deleteGenre = createAsyncThunk(
  "genres/deleteGenre",
  async (id: string) => {
    await axios.delete(`/genres/${id}`);
    return id;
  }
);

const genresSlice = createSlice({
  name: "genres",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchGenres.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchGenres.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchGenres.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch genres";
      })
      .addCase(deleteGenre.fulfilled, (state, action) => {
        state.list = state.list.filter((genre) => genre._id !== action.payload);
      });
  },
});

export default genresSlice.reducer;
