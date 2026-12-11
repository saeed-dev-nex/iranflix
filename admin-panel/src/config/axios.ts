import axios from "axios";
import { clearAuthStorage } from "../utils/auth";

// H4: API origin is configurable per deployment instead of hardcoded
// localhost. VITE_API_BASE_URL is the backend origin
// (e.g. https://api.example.com); a trailing /api is tolerated.
const API_ORIGIN = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"
).replace(/\/$/, "");
const API_URL = API_ORIGIN.endsWith("/api") ? API_ORIGIN : `${API_ORIGIN}/api`;

/** Socket origin: explicit env, else the API origin without the /api suffix. */
export const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL || API_ORIGIN.replace(/\/api$/, "")
).replace(/\/$/, "");

const instance = axios.create({
  baseURL: API_URL,
});

instance.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem("token");
      if (token && token !== "undefined") {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      /* storage unavailable */
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

instance.interceptors.response.use(
  (response) => response,
  (error) => {
    // Session expired/revoked: clear auth and go to login. Skip when already
    // on /login so a failed login attempt shows its error instead of
    // reloading the page.
    if (error.response?.status === 401 && window.location.pathname !== "/login") {
      clearAuthStorage();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default instance;
