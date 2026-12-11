// src/main.tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import { BrowserRouter } from "react-router-dom";

// ایمپورت‌های مربوط به استایل و تم
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { CacheProvider } from "@emotion/react";
import theme from "./theme/theme.ts";
import { cacheRtl } from "./theme/rtlCache.ts";
import { Provider } from "react-redux";
import { store } from "./store/";
import { SocketProvider } from "./context/SocketContext";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {/* 1. تنظیم RTL Cache */}
    <CacheProvider value={cacheRtl}>
      {/* 2. اعمال تم سفارشی */}
      <ThemeProvider theme={theme}>
        {/* 3. ریست کردن CSS مرورگر و اعمال رنگ پس‌زمینه */}
        <CssBaseline />
        <Provider store={store}>
          {/* 4. فعال‌سازی مسیریابی */}
          <BrowserRouter>
            <SocketProvider>
              <App />
            </SocketProvider>
          </BrowserRouter>
        </Provider>
      </ThemeProvider>
    </CacheProvider>
  </React.StrictMode>
);
