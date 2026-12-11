import axios from 'axios';
import { API_URL } from './apiBase';

// Browser: relative /api (proxied by next.config rewrites to the backend).
// Server: absolute backend URL from NEXT_PUBLIC_API_BASE_URL.
const baseURL = typeof window === 'undefined' ? API_URL : '/api';

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

export default api;
