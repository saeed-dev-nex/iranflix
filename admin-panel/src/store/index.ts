import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import uiReducer from './slices/uiSlice';
import filmsReducer from './slices/filmsSlice';
import seriesReducer from './slices/seriesSlice';
import actorsReducer from './slices/actorsSlice';
import blogReducer from './slices/blogSlice';
import commentsReducer from './slices/commentsSlice';
import genresReducer from './slices/genresSlice';
import adsReducer from './slices/adsSlice';
import collectionsReducer from './slices/collectionsSlice';
import importReducer from './slices/importSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    films: filmsReducer,
    series: seriesReducer,
    actors: actorsReducer,
    blog: blogReducer,
    comments: commentsReducer,
    genres: genresReducer,
    ads: adsReducer,
    collections: collectionsReducer,
    import: importReducer,
  },
});

// تعریف تایپ‌ها برای استفاده در هوک‌های کاستوم
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
