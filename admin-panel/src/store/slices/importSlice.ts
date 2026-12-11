import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface ImportState {
  active: boolean;
  type: 'movie' | 'series' | null;
  percentage: number;
  message: string;
  title?: string;
}

const initialState: ImportState = {
  active: false,
  type: null,
  percentage: 0,
  message: '',
  title: '',
};

const importSlice = createSlice({
  name: 'import',
  initialState,
  reducers: {
    setImportStatus: (state, action: PayloadAction<boolean>) => {
      state.active = action.payload;
      if (!action.payload) {
        state.percentage = 0;
        state.message = '';
        state.type = null;
        state.title = '';
      }
    },
    updateImportProgress: (
      state,
      action: PayloadAction<{
        percentage: number;
        message: string;
        type?: 'movie' | 'series';
        title?: string;
      }>
    ) => {
      state.active = true;
      state.percentage = action.payload.percentage;
      state.message = action.payload.message;
      if (action.payload.type) state.type = action.payload.type;
      if (action.payload.title) state.title = action.payload.title;
    },
  },
});

export const { setImportStatus, updateImportProgress } = importSlice.actions;
export default importSlice.reducer;
