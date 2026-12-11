import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { clearAuthStorage, isAdminRole, isTokenExpired } from '../../utils/auth';

export interface User {
  _id: string;
  username: string;
  email: string;
  role: string;
  avatar?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  permissions?: string[];
}

interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
}

const getToken = () => {
  const token = localStorage.getItem('token');
  return token === 'undefined' ? null : token;
};

const getUser = () => {
  const userStr = localStorage.getItem('user');
  if (!userStr || userStr === 'undefined') return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
};

// Expired token or non-admin role counts as logged out on load (H1/M9):
// previously any stored token string opened the panel.
const storedToken = getToken();
const storedUser = getUser();
const sessionValid =
  !!storedToken && !isTokenExpired(storedToken) && isAdminRole(storedUser?.role);
if (!sessionValid && (storedToken || storedUser)) {
  clearAuthStorage();
}

const initialState: AuthState = {
  token: sessionValid ? storedToken : null,
  user: sessionValid ? storedUser : null,
  isAuthenticated: sessionValid,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginSuccess: (
      state,
      action: PayloadAction<{ token: string; user: User }>
    ) => {
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.isAuthenticated = true;
      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('user', JSON.stringify(action.payload.user));
    },
    updateUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
      localStorage.setItem('user', JSON.stringify(action.payload));
    },
    logout: (state) => {
      state.token = null;
      state.user = null;
      state.isAuthenticated = false;
      clearAuthStorage();
    },
  },
});

export const { loginSuccess, logout, updateUser } = authSlice.actions;
export default authSlice.reducer;
