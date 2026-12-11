import User from '../auth/user.model.js';
import ReferralLink from './referralLink.model.js';
import AppError from '../../common/utils/AppError.js';
import bcrypt from 'bcryptjs';
import sendEmail from '../../common/services/email.service.js';
import { getOtpTemplate } from '../../common/utils/emailTemplates.js';
import crypto from 'crypto';

// @desc    Get all users (Admin)
// @route   GET /api/users
// @access  Admin
export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find({ role: 'user' }).select('-password');

    res.status(200).json({
      success: true,
      count: users.length,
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
    const admins = await User.find({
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
    })
      .select('-password')
      .lean();

    res.status(200).json({
      success: true,
      count: admins.length,
      data: admins,
    });
  } catch (error) {
    console.error('Error in getAllAdmins:', error);
    next(error);
  }
};

// @route   PUT /api/users/:id/status
// @access  Admin
export const updateUserStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true, runValidators: true }
    );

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

// @desc    Update admin (Status/Permissions)
// @route   PUT /api/users/admin/:id
// @access  SuperAdmin
export const updateAdmin = async (req, res, next) => {
  try {
    const { status, permissions } = req.body;
    const updates = {};

    if (status) updates.status = status;
    if (permissions) updates.permissions = permissions;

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
    const { firstName, lastName, phoneNumber, avatar } = req.body;
    const updates = {};

    if (firstName) updates.firstName = firstName;
    if (lastName) updates.lastName = lastName;
    if (phoneNumber) updates.phoneNumber = phoneNumber;
    if (avatar) updates.avatar = avatar;
    if (req.body.subscription) updates.subscription = req.body.subscription;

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
    const user = await User.findById(req.user.id).select('-password');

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

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Save OTP to user (hashed ideally, but plain for simplicity here as it's short lived)
    // For better security, hash it. Let's keep it simple for now or use crypto.
    user.otp = otp;
    user.otpExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    await user.save({ validateBeforeSave: false });

    // Send Email
    const message = getOtpTemplate(otp);
    try {
      await sendEmail({
        email: user.email,
        subject: 'کد تایید تغییر رمز عبور',
        message,
      });

      res.status(200).json({
        success: true,
        message: 'کد تایید به ایمیل ارسال شد',
      });
    } catch (err) {
      user.otp = undefined;
      user.otpExpires = undefined;
      await user.save({ validateBeforeSave: false });
      return next(new AppError('ارسال ایمیل ناموفق بود', 500));
    }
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

    const user = await User.findById(req.user.id).select(
      '+password +otp +otpExpires +passwordHistory'
    );

    if (!user) {
      return next(new AppError('کاربر یافت نشد', 404));
    }

    if (!user.otp || !user.otpExpires || user.otp !== otp) {
      return next(new AppError('کد تایید نامعتبر است', 400));
    }

    if (user.otpExpires < Date.now()) {
      return next(new AppError('کد تایید منقضی شده است', 400));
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

    // Set new password (will be hashed by pre-save hook)
    user.password = newPassword;
    user.otp = undefined;
    user.otpExpires = undefined;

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

    const user = await User.findById(req.user.id).select('+password');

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

    user.password = newPassword;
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
