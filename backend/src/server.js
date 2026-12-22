import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { getCorsOrigins } from './common/utils/corsOrigins.js';
import helmet from 'helmet';
import morgan from 'morgan';
import http from 'http';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Note the .js extension is mandatory for local imports in Node ESM
import connectDB from './common/config/db.js';
import AppError from './common/utils/AppError.js';
import authRoutes from './modules/auth/auth.routes.js';
import baleRoutes from './modules/bale/bale.routes.js';
import { startBalePolling } from './common/services/bale.service.js';
import { checkEmailConfigWarnings } from './common/services/email.service.js';
import movieRoutes from './modules/movies/movie.routes.js';
import seriesRoutes from './modules/movies/series.routes.js';
import streamRoutes from './modules/stream/stream.routes.js';
import blogRoutes from './modules/blog/blog.routes.js';
import commentRoutes from './modules/comments/comment.routes.js';
import userRoutes from './modules/users/user.routes.js';
import chatRoutes from './modules/chat/chat.routes.js';
import requestRoutes from './modules/requests/request.routes.js';
import genreRoutes from './modules/genres/genre.routes.js';
import personRoutes from './modules/movies/person.routes.js';
import settingsRoutes from './modules/settings/settings.routes.js';
import uploadRoutes from './modules/upload/upload.routes.js';
import pageLayoutRoutes from './modules/pageLayout/routes/pageLayoutRoutes.js';
import adsRoutes from './modules/ads/ads.routes.js';
import collectionRoutes from './modules/collections/collection.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import mediaRoutes from './modules/media/media.routes.js';
import subscriptionRoutes from './modules/subscription/subscription.routes.js';
import playlistRoutes from './modules/playlist/playlist.routes.js';
import transactionRoutes from './modules/transactions/transaction.routes.js';
import { initSocket } from './common/services/socket.service.js';
import { sanitizeInputs } from './common/utils/security.js';
import { globalLimiter } from './common/middlewares/rateLimit.js';
import widgetRoutes from './modules/widgets/widget.routes.js';
import onboardingRoutes from './modules/onboarding/onboarding.routes.js';
import subtitleRoutes from './modules/subtitles/subtitle.routes.js';
import ratingRoutes from './modules/ratings/rating.routes.js';
import logger from './common/utils/logger.js';
import mongoose from 'mongoose';

// Load env vars
dotenv.config();

const app = express();
// Only trust X-Forwarded-For behind a known reverse proxy; otherwise
// rate-limit keys could be spoofed per request.
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
const httpServer = http.createServer(app);

// Initialize Socket.io
const io = initSocket(httpServer);
app.set('io', io);

// Middlewares
// Configure Helmet with cross-origin policy for video streaming
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow cross-origin video loading
    crossOriginEmbedderPolicy: false, // Disable for video embedding
  })
);
app.use(
  cors({
    origin: getCorsOrigins(),
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
// Strip $-operator / dotted keys from all user input (NoSQL injection).
app.use(sanitizeInputs);
app.use('/api', globalLimiter);

// Static Files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Routes Mounting
app.get('/', (req, res) => {
  res.send('IRFLIX Modular API Running with ES Modules 🚀');
});

// Health probe (audit M3): liveness + DB readiness, no internals.
app.get('/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    status: dbReady ? 'ok' : 'degraded',
    db: dbReady ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
  });
});

// app Routes
app.use('/api/auth', authRoutes);
app.use('/api/bale', baleRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/series', seriesRoutes);
app.use('/api/widgets', widgetRoutes); // NEW: Page Composer
app.use('/api/onboarding', onboardingRoutes); // NEW: Onboarding
app.use('/api/stream', streamRoutes);
app.use('/api/blog', blogRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/genres', genreRoutes);
app.use('/api/persons', personRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/page-layout', pageLayoutRoutes);
app.use('/api/ads', adsRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/playlists', playlistRoutes);
app.use('/api/transactions', transactionRoutes);

app.use('/api/subtitles', subtitleRoutes);
app.use('/api/ratings', ratingRoutes);

// Handle Undefined Routes
app.all(/(.*)/, (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Global Error Handler
app.use((err, req, res, next) => {
  // Multer upload errors are client errors, not 500s.
  if (err && err.name === 'MulterError') {
    err.statusCode = 400;
    err.message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'حجم فایل بیش از حد مجاز است'
        : 'خطا در آپلود فایل';
    err.isOperational = true;
  }
  if (err && /Only .* are allowed/.test(err.message || '')) {
    err.statusCode = 400;
    err.isOperational = true;
  }

  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  const isProd = process.env.NODE_ENV === 'production';
  if (err.statusCode >= 500) {
    logger.error('Server error', err);
  }
  res.status(err.statusCode).json({
    success: false,
    status: err.status,
    // Never leak internals (DB errors, paths) in production 500s.
    message:
      isProd && err.statusCode >= 500 && !err.isOperational
        ? 'خطای داخلی سرور'
        : err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
});

const PORT = process.env.PORT || 5000;

// Await DB before accepting traffic; shut down gracefully on signals.
const start = async () => {
  checkEmailConfigWarnings();
  await connectDB();
  // Bale bot updates via long polling unless BALE_POLLING=false
  // (webhook mode) or no bot token is configured. Never fatal.
  try {
    startBalePolling();
  } catch (err) {
    logger.error('Bale polling failed to start', {
      channel: 'bale',
      error: err.message,
    });
  }
  httpServer.listen(PORT, () => {
    logger.info(
      `Server running on port ${PORT} in ${process.env.NODE_ENV} mode`
    );
  });
};

let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down gracefully`);
  httpServer.close(async () => {
    try {
      await mongoose.connection.close();
    } finally {
      process.exit(0);
    }
  });
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();
