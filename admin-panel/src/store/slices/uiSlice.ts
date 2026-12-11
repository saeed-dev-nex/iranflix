import { createSlice } from '@reduxjs/toolkit';
import type { UIState } from '../../types';

const initialState: UIState = {
  mobileOpen: false,
  collapsed: false,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleMobileSidebar: (state) => {
      state.mobileOpen = !state.mobileOpen;
    },
    toggleCollapse: (state) => {
      state.collapsed = !state.collapsed;
    },
    setMobileSidebar: (state, action) => {
      state.mobileOpen = action.payload;
    },
  },
});
export const { toggleMobileSidebar, toggleCollapse, setMobileSidebar } =
  uiSlice.actions;
export default uiSlice.reducer;
