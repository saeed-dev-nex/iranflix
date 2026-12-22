import User from '../auth/user.model.js';
import ReferralLink from './referralLink.model.js';
import AppError from '../../common/utils/AppError.js';
import bcrypt from 'bcryptjs';
import { deliverOtp } from '../../common/services/otpDelivery.service.js';
import { normalizePhone } from '../../common/utils/phone.js';
import crypto from 'crypto';
import { pagination } from '../../common/utils/security.js';
import { issueOtp, verifyOtpCode } from '../../common/utils/otp.js';
import logger from '../../common/utils/logger.js';

// @desc    Get all users (Admin)
// @route   GET /api/users
// @access  Admin
export const getAllUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = pagination(req.query);
    const total = await User.countDocuments({ role: 'user' });
    const users = await User.find({ role: 'user' })
      .sort('-createdAt')
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      count: users.length,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all admins (SuperAdmin)
// @route   GET /api/users/admins
// @access  SuperAdmin
export const getAllAdmins = async (req, res, next) => {
  try {
    const filter = {
      role: {
        $in: [
          'admin',
          'superadmin',
          'movie_admin',
          'series_admin',
          'blog_admin',
          'comment_admin',
        ],
      },
    };
    const { page, limit, skip } = pagination(req.query);
    const total = await User.countDocuments(filter);
    const admins = await User.find(filter)
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .lean();

    res.status(200).json({
      success: true,
      count: admins.length,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      data: admins,
    });
  } catch (error) {
    logger.error('Error in getAllAdmins:', error);
    next(error);
  }
};

// @route   PUT /api/users/:id/status
// @access  Admin
export const updateUserStatus = async (req, res, next) => {
  try {
    // Accept { status } and legacy { isActive: boolean } from older panels.
    let { status } = req.body;
    if (!status && typeof req.body.isActive === 'boolean') {
      status = req.body.isActive ? 'active' : 'banned';
    }
    if (!['active', 'pending', 'banned'].includes(status)) {
      return next(new AppError('وضعیت نامعتبر است', 400));
    }

    const target = await User.findById(req.params.id);
    if (!target) {
      return next(new AppError('کاربر یافت نشد', 404));
    }
    if (target.role === 'superadmin' && req.user.role !== 'superadmin') {
      return next(new AppError('شما اجازه انجام این عملیات را ندارید', 403));
    }

    const updates = { status };
    if (status === 'banned') {
      // Revoke outstanding sessions immediately.
      updates.$inc = { tokenVersion: 1 };
    }
    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update admin (Status/Permissions)
// @route   PUT /api/users/admin/:id
// @access  SuperAdmin
export const updateAdmin = async (req, res, next) => {
  try {
    const { status, permissions } = req.body;
    const updates = {};

    if (status) {
      if (!['active', 'pending', 'banned'].includes(status)) {
        return next(new AppError('وضعیت نامعتبر است', 400));
      }
      updates.status = status;
      if (status === 'banned') updates.$inc = { tokenVersion: 1 };
    }
    if (permissions) {
      if (!Array.isArray(permissions)) {
        return next(new AppError('مجوزها نامعتبر است', 400));
      }
      updates.permissions = permissions.filter((x) => typeof x === 'string');
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete admin
// @route   DELETE /api/users/admin/:id
// @access  SuperAdmin
export const deleteAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }

    if (user.role === 'superadmin') {
      return next(new AppError('امکان حذف سوپر ادمین وجود ندارد', 403));
    }

    // Revoke outstanding JWTs before deletion (audit M11): even if the
    // delete races a request, the token is already dead.
    user.status = 'banned';
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save({ validateBeforeSave: false });
    await user.deleteOne();

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Record or update watch history item
 * @route   POST /api/users/watch-history
 * @access  Private
 */
export const recordWatchHistory = async (req, res, next) => {
  try {
    const { contentId, contentType, progress, duration } = req.body;

    if (!contentId || !contentType) {
      return next(new AppError('contentId and contentType are required', 400));
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    // Check if item already exists in history
    const historyIndex = user.watchHistory.findIndex(
      (item) => item.contentId.toString() === contentId
    );

    if (historyIndex > -1) {
      // Update existing item
      user.watchHistory[historyIndex].progress = progress || 0;
      user.watchHistory[historyIndex].duration = duration || 0;
      user.watchHistory[historyIndex].lastWatchedAt = Date.now();
    } else {
      // Add new item
      user.watchHistory.unshift({
        contentId,
        contentType,
        progress: progress || 0,
        duration: duration || 0,
        lastWatchedAt: Date.now(),
      });
    }

    // Sort by lastWatchedAt desc and Limit history to last 50 items
    user.watchHistory.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
    if (user.watchHistory.length > 50) {
      user.watchHistory = user.watchHistory.slice(0, 50);
    }

    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      message: 'Watch history updated',
    });
  } catch (error) {
    next(error);
  }
};

export const getUserHistory = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id || req.user.id).populate(
      'watchHistory.contentId',
      'title name poster_path slug'
    );

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    res.status(200).json({
      success: true,
      data: user.watchHistory || [],
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update own profile
// @route   PUT /api/users/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
  try {
    // Strict allowlist (audit C2): subscription, role, status,
    // referralStats, permissions etc. are never user-writable.
    const { firstName, lastName, phoneNumber, avatar } = req.body;
    const updates = {};

    for (const [key, value] of Object.entries({
      firstName,
      lastName,
    })) {
      if (typeof value === 'string') updates[key] = value.slice(0, 100);
    }
    if (typeof phoneNumber === 'string') {
      const normalized = phoneNumber.trim()
        ? normalizePhone(phoneNumber)
        : null;
      if (phoneNumber.trim() && !normalized) {
        return next(new AppError('شماره موبایل معتبر نیست', 400));
      }
      updates.phoneNumber = normalized || undefined;
      // A changed number is unverified until proven via Bale contact
      // share again; keeping the same number keeps its verified state.
      if (normalized !== normalizePhone(req.user.phoneNumber)) {
        updates.phoneVerified = false;
      }
    }
    if (typeof avatar === 'string' && /^https?:\/\//.test(avatar)) {
      updates.avatar = avatar.slice(0, 500);
    }

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get own profile (with preferences)
// @route   GET /api/users/profile
// @access  Private
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user preferences (genres and actors)
// @route   PUT /api/users/preferences
// @access  Private
export const updatePreferences = async (req, res, next) => {
  try {
    const { filmGenres, seriesGenres, likedActors } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }

    // Update preferences while preserving other fields
    if (!user.preferences) {
      user.preferences = {};
    }

    if (filmGenres !== undefined) {
      user.preferences.filmGenres = filmGenres;
    }
    if (seriesGenres !== undefined) {
      user.preferences.seriesGenres = seriesGenres;
    }
    if (likedActors !== undefined) {
      user.preferences.likedActors = likedActors;
    }

    // Update legacy genres field for backward compatibility
    const allGenres = [
      ...(user.preferences.filmGenres || []),
      ...(user.preferences.seriesGenres || []),
    ];
    user.preferences.genres = [...new Set(allGenres)];

    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      message: 'ترجیحات با موفقیت بروزرسانی شد',
      data: user.preferences,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Request password change OTP
// @route   POST /api/users/profile/password-otp
// @access  Private
export const requestPasswordChange = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }

    const fullUser = await User.findById(req.user.id).select(
      '+otpCodes +baleChatId'
    );
    const code = issueOtp(fullUser, 'passwordChange');
    await fullUser.save({ validateBeforeSave: false });

    let channel = fullUser.baleChatId ? 'bale' : 'email';
    if (code) {
      try {
        const result = await deliverOtp(fullUser, code, {
          subject: 'کد تایید تغییر رمز عبور',
          purposeLabel: 'کد تایید تغییر رمز عبور',
        });
        channel = result.channel;
      } catch (err) {
        logger.error('Password-change OTP delivery failed', {
          channel: err.channel,
          status: err.status,
          error: err.message,
        });
        return next(new AppError('ارسال کد تایید ناموفق بود', 500));
      }
    }
    // Same response during cooldown (previous code still valid).
    res.status(200).json({
      success: true,
      channel,
      message:
        channel === 'bale'
          ? 'کد تایید در بله ارسال شد'
          : 'کد تایید به ایمیل ارسال شد',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password with OTP
// @route   POST /api/users/profile/change-password
// @access  Private
export const changePassword = async (req, res, next) => {
  try {
    const { otp, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      return next(new AppError('رمز عبور و تایید آن مطابقت ندارند', 400));
    }

    if (
      typeof newPassword !== 'string' ||
      newPassword.length < 8 ||
      Buffer.byteLength(newPassword, 'utf8') > 72
    ) {
      return next(new AppError('رمز عبور باید حداقل ۸ کاراکتر باشد', 400));
    }

    const user = await User.findById(req.user.id).select(
      '+password +otpCodes +passwordHistory +tokenVersion'
    );

    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }
    if (!user.password) {
      return next(
        new AppError('شما رمز عبوری ندارید (ورود با گوگل).', 400)
      );
    }

    try {
      verifyOtpCode(user, 'passwordChange', otp);
    } catch (err) {
      await user.save({ validateBeforeSave: false });
      return next(err);
    }

    // Check password history
    // We need to compare newPassword with all previous passwords
    // user.passwordHistory contains hashed passwords
    if (user.passwordHistory && user.passwordHistory.length > 0) {
      for (const oldPassHash of user.passwordHistory) {
        const isMatch = await bcrypt.compare(newPassword, oldPassHash);
        if (isMatch) {
          return next(
            new AppError('نمی‌توانید از رمز عبور قبلی استفاده کنید', 400)
          );
        }
      }
    }

    // Also check against current password
    const isCurrentMatch = await bcrypt.compare(newPassword, user.password);
    if (isCurrentMatch) {
      return next(
        new AppError('نمی‌توانید از رمز عبور فعلی استفاده کنید', 400)
      );
    }

    // Add current password to history
    // user.password is already hashed
    if (!user.passwordHistory) user.passwordHistory = [];
    user.passwordHistory.push(user.password);

    // Keep history limited to last 5, for example
    if (user.passwordHistory.length > 5) {
      user.passwordHistory.shift(); // Remove oldest
    }

    // Set new password (will be hashed by pre-save hook) and revoke
    // all outstanding sessions, including the current one.
    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'رمز عبور با موفقیت تغییر کرد',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update password (Logged in user)
// @route   PUT /api/users/profile/password
// @access  Private
export const updateMyPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      return next(new AppError('رمز عبور و تایید آن مطابقت ندارند', 400));
    }

    if (
      typeof newPassword !== 'string' ||
      newPassword.length < 8 ||
      Buffer.byteLength(newPassword, 'utf8') > 72
    ) {
      return next(new AppError('رمز عبور باید حداقل ۸ و حداکثر ۷۲ بایت باشد', 400));
    }
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return next(new AppError('رمز عبور فعلی الزامی است', 400));
    }

    const user = await User.findById(req.user.id).select(
      '+password +passwordHistory +tokenVersion'
    );

    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }

    // For Google users setting password for first time, currentPassword might be empty/skipped?
    // Enforcing current password check for security.
    if (!user.password) {
      // If they don't have a password (google only), maybe allow setting it if currentPassword is provided as null?
      // Let's stick to standard flow: must provide current. If google user wants to set password, they should use forgot password or a specific "set password" flow.
      // For this task, assuming standard edit password flow.
      return next(
        new AppError(
          'شما رمز عبوری ندارید (ورود با گوگل). لطفاً از طریق فراموشی رمز عبور اقدام کنید.',
          400
        )
      );
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return next(new AppError('رمز عبور فعلی اشتباه است.', 401));
    }

    for (const hash of [user.password, ...(user.passwordHistory || [])]) {
      if (hash && (await bcrypt.compare(newPassword, hash))) {
        return next(
          new AppError('رمز عبور جدید نمی‌تواند با رمزهای قبلی یکسان باشد', 400)
        );
      }
    }
    user.passwordHistory = [...(user.passwordHistory || []), user.password].slice(-5);

    user.password = newPassword;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1; // revoke old sessions
    await user.save();

    res.status(200).json({
      success: true,
      message: 'رمز عبور با موفقیت تغییر کرد.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add to favorites
// @route   PUT /api/users/favorites
// @access  Private
export const addFavorite = async (req, res, next) => {
  try {
    const { contentId, contentType } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return next(new AppError('کاربر یافت نشد', 404));

    // Check if exists
    const exists = user.favorites.some(
      (f) => f.contentId.toString() === contentId
    );
    if (exists) {
      return res.status(200).json({
        success: true,
        message: 'این آیتم قبلا به علاقه‌مندی‌ها اضافه شده است',
        data: user.favorites,
      });
    }

    if (user.favorites.length >= 500) {
      return next(new AppError('ظرفیت علاقه‌مندی‌ها تکمیل است', 400));
    }
    user.favorites.push({ contentId, contentType });
    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      data: user.favorites,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove from favorites
// @route   DELETE /api/users/favorites/:contentId
// @access  Private
export const removeFavorite = async (req, res, next) => {
  try {
    const { contentId } = req.params;

    const user = await User.findById(req.user.id);
    if (!user) return next(new AppError('کاربر یافت نشد', 404));

    user.favorites = user.favorites.filter(
      (f) => f.contentId.toString() !== contentId
    );
    await user.save({ validateBeforeSave: false });

    res.status(200).json({
      success: true,
      data: user.favorites,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get favorites
// @route   GET /api/users/favorites
// @access  Private
export const getFavorites = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).populate(
      'favorites.contentId'
    );

    if (!user) return next(new AppError('کاربر یافت نشد', 404));

    const validFavorites = user.favorites.filter((f) => f.contentId);

    res.status(200).json({
      success: true,
      count: validFavorites.length,
      data: validFavorites,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate a single-use referral link
// @route   POST /api/users/referral/generate
// @access  Private
export const generateReferralLink = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return next(new AppError('کاربر یافت نشد', 404));

    // Check Quarterly Cap
    // Reset window logic is typically centralized in calculateReferralReward,
    // but we should also check validity here.
    // Ideally user.service should expose a 'checkWindow' method,
    // but for now I'll duplicate the quick check or trust the last update.
    // Let's do a quick sync check to be safe.
    const now = new Date();
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(now.getMonth() - 3);

    if (user.referralStats.windowStart < threeMonthsAgo) {
      user.referralStats.windowStart = now;
      user.referralStats.windowInvites = 0;
      await user.save({ validateBeforeSave: false });
    }

    if (user.referralStats.windowInvites >= 10) {
      return next(
        new AppError('سقف دعوت‌های این فصل (۱۰ نفر) پر شده است.', 400)
      );
    }

    // Generate Token
    const code = crypto.randomBytes(8).toString('hex');

    const link = await ReferralLink.create({
      code,
      referrer: user._id,
      status: 'active',
    });

    res.status(201).json({
      success: true,
      data: {
        code: link.code,
        url: `${
          process.env.CLIENT_URL || 'http://localhost:3000'
        }/register?ref=${link.code}`,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get referral stats
// @route   GET /api/users/referral/stats
// @access  Private
export const getReferralStats = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return next(new AppError('کاربر یافت نشد', 404));

    // Sync Window Logic
    const now = new Date();
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(now.getMonth() - 3);

    if (user.referralStats.windowStart < threeMonthsAgo) {
      user.referralStats.windowStart = now;
      user.referralStats.windowInvites = 0;
      await user.save({ validateBeforeSave: false });
    }

    res.status(200).json({
      success: true,
      data: user.referralStats,
    });
  } catch (error) {
    next(error);
  }
};
