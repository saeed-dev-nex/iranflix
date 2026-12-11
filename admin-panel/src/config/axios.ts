import axios from "axios";

const API_URL = "http://localhost:5000/api"; // Hardcoded for now, should be env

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
    } catch (error) {
      console.warn("LocalStorage access denied:", error);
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
    if (error.response?.status === 401) {
      try {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      } catch (e) {
        console.warn("LocalStorage access denied:", e);
      }
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default instance;
