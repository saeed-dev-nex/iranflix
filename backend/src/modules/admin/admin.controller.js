import { catchAsync } from '../../common/utils/catchAsync.js';
import Movie from '../movies/models/movie.model.js';
import TVSeries from '../movies/models/tvSeries.model.js';
import Blog from '../blog/blog.model.js';
import Comment from '../comments/comment.model.js';
import User from '../auth/user.model.js';
import {
  getJalaliMonthlyStats,
  getJalaliMonths,
} from '../../common/utils/jalaliStats.js';
import Plan from '../subscription/plan.model.js';
import Coupon from '../coupons/coupon.model.js';
import Transaction from '../transactions/transaction.model.js';
import AppError from '../../common/utils/AppError.js';
import { pickSchemaFields } from '../../common/utils/security.js';

export const getDashboardStats = catchAsync(async (req, res, next) => {
  const role = req.user.role;
  const userId = req.user._id;

  let responseData = {
    meta: {
      role,
      timestamp: new Date().toISOString(),
    },
    data: {},
  };

  const persianMonths = getJalaliMonths();

  if (role === 'superadmin' || role === 'admin') {
    // --- 1. Super Admin Logic ---
    const [
      totalMovies,
      totalSeries,
      totalUsers,
      totalPosts,
      totalComments,
      newMovies,
      newSeries,
      newUsers,
      draftMovies,
      draftSeries,
      newPosts,
      approvedComments,
      pendingComments,
    ] = await Promise.all([
      Movie.countDocuments(),
      TVSeries.countDocuments(),
      User.countDocuments({ role: 'user' }), // Excluding admins
      Blog.countDocuments(),
      Comment.countDocuments(),
      // 'New' = last 30 days
      Movie.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      }),
      TVSeries.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      }),
      User.countDocuments({
        role: 'user',
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      }),
      Movie.countDocuments({ publication_status: 'draft' }),
      TVSeries.countDocuments({ publication_status: 'draft' }),
      Blog.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      }),
      Comment.countDocuments({ status: 'approved' }),
      Comment.countDocuments({ status: 'pending' }),
    ]);

    // Charts
    const userStats = await getJalaliMonthlyStats(User, { role: 'user' });
    const movieStats = await getJalaliMonthlyStats(Movie);
    const seriesStats = await getJalaliMonthlyStats(TVSeries);
    const blogStats = await getJalaliMonthlyStats(Blog);

    // Latest Activities
    const latestUsers = await User.find({ role: 'user' })
      .sort('-createdAt')
      .limit(5)
      .select('username email createdAt status avatar');

    const latestContent = {
      movies: await Movie.find()
        .sort('-createdAt')
        .limit(5)
        .select('title release_date publication_status'),
      series: await TVSeries.find()
        .sort('-createdAt')
        .limit(5)
        .select('name first_air_date publication_status'),
      posts: await Blog.find()
        .sort('-createdAt')
        .limit(5)
        .select('title isPublished createdAt'),
    };

    responseData.data = {
      kpi_cards: [
        {
          id: 'total_movies',
          label: 'کل فیلم‌ها',
          value: totalMovies,
          icon: 'FilmStrip',
        },
        {
          id: 'total_series',
          label: 'کل سریال‌ها',
          value: totalSeries,
          icon: 'Television',
        },
        {
          id: 'total_users',
          label: 'کاربران',
          value: totalUsers,
          icon: 'Users',
        },
        {
          id: 'total_posts',
          label: 'مقالات',
          value: totalPosts,
          icon: 'Newspaper',
        },
        {
          id: 'total_comments',
          label: 'نظرات',
          value: totalComments,
          icon: 'Chat',
        },
        {
          id: 'new_movies',
          label: 'فیلم‌های جدید',
          value: newMovies,
          icon: 'PlusCircle',
          trend: 0,
          trend_direction: 'neutral',
        },
        {
          id: 'new_series',
          label: 'سریال‌های جدید',
          value: newSeries,
          icon: 'PlusCircle',
        },
        {
          id: 'new_users',
          label: 'کاربران جدید',
          value: newUsers,
          icon: 'UserPlus',
        },
        {
          id: 'draft_movies',
          label: 'فیلم‌های پیش‌نویس',
          value: draftMovies,
          icon: 'FileDashed',
          alert: draftMovies > 0,
        },
        {
          id: 'draft_series',
          label: 'سریال‌های پیش‌نویس',
          value: draftSeries,
          icon: 'FileDashed',
          alert: draftSeries > 0,
        },
        {
          id: 'pending_comments',
          label: 'نظرات منتظر تایید',
          value: pendingComments,
          icon: 'WarningCircle',
          alert: pendingComments > 0,
        },
      ],
      charts: {
        main_chart: {
          title: 'روند رشد سایت (امسال)',
          type: 'multi_line',
          categories: persianMonths,
          series: [
            { name: 'کاربران', data: userStats },
            { name: 'فیلم', data: movieStats },
            { name: 'سریال', data: seriesStats },
            { name: 'مقالات', data: blogStats },
          ],
        },
      },
      recent_activity: {
        type: 'table_users',
        title: 'آخرین کاربران ثبت‌نام شده',
        items: latestUsers.map((u) => ({
          id: u._id,
          name: u.username,
          email: u.email,
          joined_at: u.createdAt,
          status: u.status,
        })),
      },
      tabs: {
        movies: latestContent.movies,
        series: latestContent.series,
        posts: latestContent.posts,
      },
      // Mock inbox for admin
      inbox: [
        {
          id: 1,
          from: 'سیستم',
          subject: 'نسخه پشتیبان گرفته شد',
          read: false,
          date: '1 ساعت پیش',
        },
      ],
    };
  } else if (role === 'movie_admin') {
    // --- 2. Movie Admin Logic ---
    const [totalMovies, myMovies, pendingMovies, rejectedMovies] =
      await Promise.all([
        Movie.countDocuments(),
        Movie.countDocuments({ added_by: userId }),
        Movie.countDocuments({ publication_status: 'draft' }),
        // Assuming archived means rejected for now
        Movie.countDocuments({
          publication_status: 'archived',
          added_by: userId,
        }),
      ]);

    const myUploadStats = await getJalaliMonthlyStats(Movie, {
      added_by: userId,
    });
    const myRecentUploads = await Movie.find({ added_by: userId })
      .sort('-createdAt')
      .limit(10)
      .select('title release_date publication_status');

    // Pending movies added by this admin
    const myPending = await Movie.find({
      added_by: userId,
      publication_status: 'draft',
    })
      .limit(5)
      .select('title release_date publication_status');

    responseData.data = {
      kpi_cards: [
        {
          id: 'total_movies',
          label: 'کل فیلم‌ها',
          value: totalMovies,
          icon: 'FilmStrip',
        },
        {
          id: 'my_movies',
          label: 'افزوده شده توسط من',
          value: myMovies,
          icon: 'User',
        },
        {
          id: 'pending',
          label: 'منتظر تایید',
          value: pendingMovies,
          icon: 'Hourglass',
          alert: pendingMovies > 0,
        },
        {
          id: 'rejected',
          label: 'رد شده',
          value: rejectedMovies,
          icon: 'XCircle',
          alert: rejectedMovies > 0,
        },
      ],
      charts: {
        main_chart: {
          title: 'عملکرد من (فیلم)',
          type: 'bar',
          categories: persianMonths,
          series: [{ name: 'فیلم‌های افزوده شده', data: myUploadStats }],
        },
      },
      recent_activity: {
        type: 'table_content_status',
        title: 'آخرین فیلم‌های من',
        items: myRecentUploads.map((m) => ({
          id: m._id,
          title: m.title,
          uploaded_at: m.createdAt,
          status: m.publication_status,
        })),
      },
      inbox: [
        {
          id: 1,
          from: 'مدیر کل',
          subject: 'لطفا اطلاعات فیلم X را اصلاح کنید',
          read: false,
          date: '2 ساعت پیش',
        },
      ],
    };
  } else if (role === 'series_admin') {
    // --- 3. Series Admin Logic ---
    const [totalSeries, mySeries, pendingSeries, rejectedSeries] =
      await Promise.all([
        TVSeries.countDocuments(),
        TVSeries.countDocuments({ added_by: userId }),
        TVSeries.countDocuments({ publication_status: 'draft' }),
        TVSeries.countDocuments({
          publication_status: 'archived',
          added_by: userId,
        }),
      ]);

    const myUploadStats = await getJalaliMonthlyStats(TVSeries, {
      added_by: userId,
    });
    const myRecentUploads = await TVSeries.find({ added_by: userId })
      .sort('-createdAt')
      .limit(10)
      .select('name first_air_date publication_status');

    responseData.data = {
      kpi_cards: [
        {
          id: 'total_series',
          label: 'کل سریال‌ها',
          value: totalSeries,
          icon: 'Television',
        },
        {
          id: 'my_series',
          label: 'افزوده شده توسط من',
          value: mySeries,
          icon: 'User',
        },
        {
          id: 'pending',
          label: 'منتظر تایید',
          value: pendingSeries,
          icon: 'Hourglass',
          alert: pendingSeries > 0,
        },
        {
          id: 'rejected',
          label: 'رد شده',
          value: rejectedSeries,
          icon: 'XCircle',
          alert: rejectedSeries > 0,
        },
      ],
      charts: {
        main_chart: {
          title: 'عملکرد من (سریال)',
          type: 'bar',
          categories: persianMonths,
          series: [{ name: 'سریال‌های افزوده شده', data: myUploadStats }],
        },
      },
      recent_activity: {
        type: 'table_content_status',
        title: 'آخرین سریال‌های من',
        items: myRecentUploads.map((s) => ({
          id: s._id,
          title: s.name,
          uploaded_at: s.createdAt,
          status: s.publication_status,
        })),
      },
      inbox: [],
    };
  } else if (role === 'blog_admin') {
    // --- 4. Blog Admin Logic ---
    const [totalPosts, myPosts, pendingPosts, rejectedPosts] =
      await Promise.all([
        Blog.countDocuments(),
        Blog.countDocuments({ author: userId }),
        Blog.countDocuments({ isPublished: false }),
        Blog.countDocuments({ isArchived: true, author: userId }),
      ]);

    const myUploadStats = await getJalaliMonthlyStats(Blog, { author: userId });
    const myRecentUploads = await Blog.find({ author: userId })
      .sort('-createdAt')
      .limit(10)
      .select('title createdAt isPublished');

    responseData.data = {
      kpi_cards: [
        {
          id: 'total_posts',
          label: 'کل مقالات',
          value: totalPosts,
          icon: 'Newspaper',
        },
        { id: 'my_posts', label: 'نوشته‌های من', value: myPosts, icon: 'User' },
        {
          id: 'pending',
          label: 'پیش‌نویس / منتظر',
          value: pendingPosts,
          icon: 'Hourglass',
          alert: pendingPosts > 0,
        },
        {
          id: 'rejected',
          label: 'آرشیو شده',
          value: rejectedPosts,
          icon: 'XCircle',
          alert: rejectedPosts > 0,
        },
      ],
      charts: {
        main_chart: {
          title: 'عملکرد من (وبلاگ)',
          type: 'bar',
          categories: persianMonths,
          series: [{ name: 'مقالات', data: myUploadStats }],
        },
      },
      recent_activity: {
        type: 'table_content_status',
        title: 'آخرین مقالات من',
        items: myRecentUploads.map((b) => ({
          id: b._id,
          title: b.title,
          uploaded_at: b.createdAt,
          status: b.isPublished ? 'published' : 'draft',
        })),
      },
      inbox: [],
    };
  } else if (role === 'comment_admin') {
    // --- 5. Comment Admin Logic ---
    const [
      totalComments,
      newComments,
      approved,
      pending,
      rejected,
      movieComments,
      seriesComments,
      blogComments,
    ] = await Promise.all([
      Comment.countDocuments(),
      Comment.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
      Comment.countDocuments({ status: 'approved' }),
      Comment.countDocuments({ status: 'pending' }),
      Comment.countDocuments({ status: 'rejected' }),
      Comment.countDocuments({ targetModel: 'Movie' }),
      Comment.countDocuments({ targetModel: 'TVSeries' }),
      Comment.countDocuments({ targetModel: 'Blog' }),
    ]);

    const commentStats = await getJalaliMonthlyStats(Comment);
    const recentComments = await Comment.find({ status: 'pending' })
      .sort('-createdAt')
      .limit(10)
      .populate('user', 'username')
      .select('content status createdAt user');

    responseData.data = {
      kpi_cards: [
        { id: 'total', label: 'کل نظرات', value: totalComments, icon: 'Chat' },
        {
          id: 'new',
          label: 'جدید (۲۴ ساعت)',
          value: newComments,
          icon: 'Star',
        },
        {
          id: 'approved',
          label: 'تایید شده',
          value: approved,
          icon: 'CheckCircle',
        },
        {
          id: 'pending',
          label: 'منتظر بررسی',
          value: pending,
          icon: 'WarningCircle',
          alert: pending > 0,
        },
        { id: 'rejected', label: 'رد شده', value: rejected, icon: 'XCircle' },
        {
          id: 'movie_comments',
          label: 'نظرات فیلم',
          value: movieComments,
          icon: 'FilmStrip',
        },
        {
          id: 'series_comments',
          label: 'نظرات سریال',
          value: seriesComments,
          icon: 'Television',
        },
      ],
      charts: {
        main_chart: {
          title: 'آمار ثبت نظرات',
          type: 'area',
          categories: persianMonths,
          series: [{ name: 'تعداد نظرات', data: commentStats }],
        },
      },
      recent_activity: {
        type: 'table_moderation',
        title: 'صف بررسی نظرات',
        items: recentComments.map((c) => ({
          id: c._id,
          user: c.user?.username || 'ناشناس',
          content: c.content,
          date: c.createdAt,
          status: c.status,
        })),
      },
      inbox: [],
    };
  }

  res.status(200).json({
    status: 'success',
    ...responseData,
  });
});

// --- Subscription Plan Management ---

export const getAdminPlans = catchAsync(async (req, res, next) => {
  const plans = await Plan.find().sort('price.monthly');
  res.status(200).json({ status: 'success', data: plans });
});

export const updatePlan = catchAsync(async (req, res, next) => {
  const { id } = req.params; // Plan ID string like 'Gold'
  // Allowlist schema fields; the plan's string id is its identity and
  // cannot be renamed through update. isActive is a schema field, so
  // the active/inactive toggle flows through here.
  const updateData = pickSchemaFields(Plan, req.body, ['id']);

  if ('isActive' in updateData && typeof updateData.isActive !== 'boolean') {
    return next(new AppError('وضعیت فعال بودن پلن نامعتبر است', 400));
  }
  // Free is the system fallback plan (guests/expired subscriptions land
  // on it), so it can never be deactivated.
  if (id === 'Free' && updateData.isActive === false) {
    return next(
      new AppError('پلن رایگان قابل غیرفعال‌سازی نیست', 400)
    );
  }

  const plan = await Plan.findOneAndUpdate({ id }, updateData, {
    new: true,
    runValidators: true,
  });

  if (!plan) return next(new AppError('پلن یافت نشد', 404));

  res.status(200).json({ status: 'success', data: plan });
});

// --- Coupon Management ---

export const createCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.create(pickSchemaFields(Coupon, req.body, ['usedCount']));
  res.status(201).json({ status: 'success', data: coupon });
});

export const getCoupons = catchAsync(async (req, res, next) => {
  const { code, isActive } = req.query;
  const filter = {};
  if (code) filter.code = code;
  if (isActive === 'true') filter.isActive = true;
  if (isActive === 'false') filter.isActive = false;

  const coupons = await Coupon.find(filter).sort('-createdAt');
  res.status(200).json({ status: 'success', data: coupons });
});

export const deleteCoupon = catchAsync(async (req, res, next) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) return next(new AppError('کد تخفیف یافت نشد', 404));
  res.status(204).json({ status: 'success', data: null });
});

// --- Financial Management ---

export const getFinancialStats = catchAsync(async (req, res, next) => {
  // Aggregate Revenue (Success status only)
  const totalRevenue = await Transaction.aggregate([
    { $match: { status: 'success' } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);

  const recentTransactions = await Transaction.find()
    .sort('-createdAt')
    .limit(20)
    .populate('user', 'username email');

  // Monthly Revenue Chart Data (Last 6 Months)
  // Simplified for now, can use getJalaliMonthlyStats if adapted for Transactions
  const revenueChart = await getJalaliMonthlyStats(Transaction, {
    status: 'success',
  }); // Assuming this util works on createdAt count, might need adjustment for $sum amount

  res.status(200).json({
    status: 'success',
    data: {
      totalRevenue: totalRevenue[0]?.total || 0,
      recentTransactions,
      revenueChart,
    },
  });
});

// --- AI Translation Endpoint ---
export const translateText = catchAsync(async (req, res, next) => {
  const { text } = req.body;

  if (typeof text !== 'string' || !text.trim()) {
    return next(new AppError('متن برای ترجمه الزامی است', 400));
  }
  if (text.length > 5000) {
    return next(new AppError('متن برای ترجمه بیش از حد طولانی است (حداکثر ۵۰۰۰ نویسه)', 400));
  }

  // Directly use generic AI service
  const translated = await import('../../common/services/ai.service.js').then(
    (m) => m.default.translateToPersian(text)
  );

  res.status(200).json({
    success: true,
    data: { translatedText: translated },
  });
});

// --- Outbound diagnostics (superadmin) ---
// Reachability of external services through the configured outbound
// route (direct/proxy/relay). Never returns keys or tokens.
export const outboundTest = catchAsync(async (req, res) => {
  const { createServiceAxios, getOutboundConfig, maskUrl } = await import(
    '../../common/utils/outbound.js'
  );

  const checks = [
    {
      service: 'tmdb',
      url: 'https://api.themoviedb.org/3/configuration',
      headers: process.env.TMDB_API_KEY
        ? { Authorization: `Bearer ${process.env.TMDB_API_KEY}` }
        : {},
      note: process.env.TMDB_API_KEY ? undefined : 'TMDB_API_KEY not set (401 expected)',
    },
    {
      service: 'groq',
      url: 'https://api.groq.com/openai/v1/models',
      headers: process.env.GROQ_API_KEY
        ? { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }
        : {},
      note: process.env.GROQ_API_KEY ? undefined : 'GROQ_API_KEY not set (401 expected)',
    },
    {
      service: 'cloudflare',
      url: `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID || 'unset'}/ai/v1/models`,
      headers: process.env.CLOUDFLARE_API_TOKEN
        ? { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` }
        : {},
      note:
        process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
          ? undefined
          : 'CLOUDFLARE_ACCOUNT_ID/API_TOKEN not set (error status expected)',
    },
    {
      service: 'openrouter',
      url: process.env.OPENROUTER_API_KEY
        ? 'https://openrouter.ai/api/v1/auth/key'
        : 'https://openrouter.ai/api/v1/models',
      headers: process.env.OPENROUTER_API_KEY
        ? { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` }
        : {},
      note: process.env.OPENROUTER_API_KEY ? undefined : 'OPENROUTER_API_KEY not set (public models list; reachability still proven)',
    },
    {
      service: 'gemini',
      url: 'https://generativelanguage.googleapis.com/v1beta/models',
      headers: process.env.GEMINI_API_KEY
        ? { 'x-goog-api-key': process.env.GEMINI_API_KEY }
        : {},
      note: process.env.GEMINI_API_KEY ? undefined : 'GEMINI_API_KEY not set (error status expected; reachability still proven)',
    },
    {
      service: 'opensubtitles',
      url: 'https://api.opensubtitles.com/api/v1/infos/formats',
      headers: process.env.OPENSUBTITLES_API_KEY
        ? {
            'Api-Key': process.env.OPENSUBTITLES_API_KEY,
            'User-Agent': process.env.OPENSUBTITLES_USER_AGENT || 'irflix v1.0',
          }
        : {},
      note: process.env.OPENSUBTITLES_API_KEY
        ? undefined
        : 'OPENSUBTITLES_API_KEY not set (401 expected)',
    },
    {
      service: 'google',
      url: 'https://oauth2.googleapis.com/tokeninfo?id_token=diagnostics',
      headers: {},
      note: '400 expected (dummy token); proves reachability',
    },
    {
      service: 'zarinpal',
      url:
        process.env.ZARINPAL_SANDBOX === 'false'
          ? 'https://payment.zarinpal.com/'
          : 'https://sandbox.zarinpal.com/',
      headers: {},
      note: process.env.ZARINPAL_MERCHANT_ID
        ? undefined
        : 'ZARINPAL_MERCHANT_ID not set (reachability only)',
    },
    {
      service: 'mailtrap',
      url: 'https://send.api.mailtrap.io/',
      headers: {},
      note: process.env.MAILTRAP_API_TOKEN
        ? 'reachability only (no email sent)'
        : 'MAILTRAP_API_TOKEN not set (reachability only)',
    },
  ];

  const results = {};
  await Promise.all(
    checks.map(async (check) => {
      const config = getOutboundConfig(check.service);
      const started = Date.now();
      const entry = {
        mode: config.mode,
        via:
          config.mode === 'relay'
            ? maskUrl(config.relayUrl)
            : config.mode === 'proxy'
              ? maskUrl(config.proxyUrl)
              : 'direct',
        note: check.note,
      };
      try {
        const http = createServiceAxios(check.service, { timeout: 15000 });
        const response = await http.get(check.url, {
          headers: check.headers,
          validateStatus: () => true,
        });
        entry.ok = response.status < 500;
        entry.status = response.status;
      } catch (error) {
        entry.ok = false;
        entry.error = error.message;
      }
      entry.latencyMs = Date.now() - started;
      results[check.service] = entry;
    })
  );

  res.status(200).json({ success: true, data: results });
});

// --- Person biography + photo search (TMDB + AI) ---
// Admin picks among homonym candidates, then reviews the filled
// biography/photo in the person form before saving. Nothing is
// persisted by these endpoints.
export const searchPersons = catchAsync(async (req, res) => {
  const { searchPersons: search } = await import('./personSearch.service.js');
  const candidates = await search(req.query.q);
  res.status(200).json({ success: true, data: { candidates } });
});

export const getPersonBio = catchAsync(async (req, res) => {
  const { getPersonBio: fetchBio } = await import('./personSearch.service.js');
  const person = await fetchBio(req.body?.tmdbId);
  res.status(200).json({ success: true, data: person });
});
