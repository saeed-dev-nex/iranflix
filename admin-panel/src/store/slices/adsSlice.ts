import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "../../config/axios";

interface Ad {
  _id: string;
  title: string;
  image: string;
  link: string;
  isActive: boolean;
  position: number;
  createdAt: string;
}

interface AdsState {
  list: Ad[];
  loading: boolean;
  error: string | null;
}

const initialState: AdsState = {
  list: [],
  loading: false,
  error: null,
};

export const fetchAds = createAsyncThunk("ads/fetchAds", async () => {
  const response = await axios.get("/ads");
  return response.data.data;
});

export const createAd = createAsyncThunk("ads/createAd", async (adData: any) => {
  const response = await axios.post("/ads", adData);
  return response.data.data;
});

export const updateAd = createAsyncThunk(
  "ads/updateAd",
  async ({ id, data }: { id: string; data: any }) => {
    const response = await axios.put(`/ads/${id}`, data);
    return response.data.data;
  }
);

export const deleteAd = createAsyncThunk("ads/deleteAd", async (id: string) => {
  await axios.delete(`/ads/${id}`);
  return id;
});

const adsSlice = createSlice({
  name: "ads",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      // Fetch
      .addCase(fetchAds.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAds.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload;
      })
      .addCase(fetchAds.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || "Failed to fetch ads";
      })
      // Create
      .addCase(createAd.fulfilled, (state, action) => {
        state.list.unshift(action.payload);
      })
      // Update
      .addCase(updateAd.fulfilled, (state, action) => {
        const index = state.list.findIndex((ad) => ad._id === action.payload._id);
        if (index !== -1) {
          state.list[index] = action.payload;
        }
      })
      // Delete
      .addCase(deleteAd.fulfilled, (state, action) => {
        state.list = state.list.filter((ad) => ad._id !== action.payload);
      });
  },
});

export default adsSlice.reducer;
