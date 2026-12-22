import crypto from 'crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from './user.model.js';
import ReferralLink from '../users/referralLink.model.js';
import AppError from '../../common/utils/AppError.js';
import sendEmail from '../../common/services/email.service.js';
import { getInvitationTemplate } from '../../common/utils/emailTemplates.js';
import { calculateReferralReward } from '../users/user.service.js';
import { issueOtp, verifyOtpCode } from '../../common/utils/otp.js';
import { normalizePhone } from '../../common/utils/phone.js';
import { deliverOtp } from '../../common/services/otpDelivery.service.js';
import {
  isBaleLinkConfigured,
  issueBaleLinkToken,
} from '../../common/services/bale.service.js';
import logger from '../../common/utils/logger.js';
import { createServiceFetch } from '../../common/utils/outbound.js';

// JWTs carry the user's tokenVersion (`tv`) so password change/reset and
// bans revoke outstanding tokens (audit H4). HS256 is pinned on verify.
export const signToken = (user) =>
  jwt.sign({ id: user._id, tv: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
    algorithm: 'HS256',
  });

const assertString = (value, field) => {
  if (typeof value !== 'string' || !value) {
    throw new AppError(`لطفا ${field} را وارد کنید`, 400);
  }
};

// bcrypt silently truncates past 72 bytes; reject instead of letting
// two different long passwords collide (audit M8).
export const assertPasswordPolicy = (password) => {
  assertString(password, 'رمز عبور');
  if (password.length < 8) {
    throw new AppError('رمز عبور باید حداقل ۸ کاراکتر باشد', 400);
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError('رمز عبور بیش از حد طولانی است', 400);
  }
};

const normalizeEmail = (email) => {
  assertString(email, 'ایمیل');
  return email.trim().toLowerCase();
};

const GENERIC_OTP_MESSAGE =
  'اگر حسابی با این ایمیل وجود داشته باشد، کد تایید ارسال شد.';
const GENERIC_OTP_PHONE_MESSAGE =
  'اگر حسابی با این شماره موبایل وجود داشته باشد، کد تایید ارسال شد.';
const GENERIC_RESEND_MESSAGE =
  'اگر حسابی در انتظار تایید با این مشخصات وجود داشته باشد، کد تایید ارسال شد.';
const GENERIC_RESET_MESSAGE =
  'اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی ارسال شد.';

class AuthService {
  async login(email, password) {
    email = normalizeEmail(email);
    assertString(password, 'رمز عبور');

    const user = await User.findOne({ email }).select('+password +tokenVersion');
    // Always run a compare to avoid user-enumeration timing differences.
    const isMatch = user
      ? await user.matchPassword(password)
      : await User.prototype.matchPassword.call(
          { password: '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv' },
          password
        ).catch(() => false);

    if (!user || !isMatch) {
      throw new AppError('ایمیل یا رمز عبور اشتباه است', 401);
    }
    if (user.status !== 'active') {
      throw new AppError('حساب کاربری شما فعال نیست یا در انتظار تایید است.', 403);
    }
    return { user, token: signToken(user) };
  }

  async inviteAdmin(inviterId, { email, permissions, specificRole = 'admin' }) {
    email = normalizeEmail(email);
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new AppError('کاربری با این ایمیل قبلا ثبت نام کرده است', 400);
    }
    const allowedRoles = ['admin', 'movie_admin', 'series_admin', 'blog_admin', 'comment_admin'];
    if (!allowedRoles.includes(specificRole)) {
      throw new AppError('نقش نامعتبر است', 400);
    }
    const ALLOWED_PERMISSIONS = [
      'manage_movies', 'manage_series', 'manage_blog', 'manage_comments',
      'manage_users', 'manage_genres', 'manage_persons', 'manage_ads',
      'manage_collections', 'manage_requests', 'view_dashboard',
    ];
    const cleanPermissions = Array.isArray(permissions)
      ? permissions.filter((p) => ALLOWED_PERMISSIONS.includes(p))
      : [];

    const inviteToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(inviteToken).digest('hex');
    const password = crypto.randomBytes(16).toString('hex');

    const newUser = await User.create({
      username: `admin_pending_${Date.now()}`,
      email,
      password,
      role: specificRole,
      permissions: cleanPermissions,
      status: 'pending',
      invitedBy: inviterId,
      verificationToken: hashedToken,
      verificationTokenExpire: Date.now() + 24 * 60 * 60 * 1000,
    });

    const inviteUrl = `${process.env.ADMIN_URL}/register-admin?token=${inviteToken}`;
    try {
      await sendEmail({
        email: newUser.email,
        subject: 'دعوت‌نامه همکاری در Irflix',
        message: getInvitationTemplate(inviteUrl, specificRole),
      });
    } catch (err) {
      await User.findByIdAndDelete(newUser._id);
      throw new AppError('ارسال ایمیل با خطا مواجه شد. لطفا دوباره تلاش کنید.', 500);
    }
    return { message: 'دعوت‌نامه با موفقیت ارسال شد' };
  }

  async registerAdmin(token, { username, password }) {
    assertString(token, 'توکن');
    assertString(username, 'نام کاربری');
    assertPasswordPolicy(password);
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      verificationToken: hashedToken,
      verificationTokenExpire: { $gt: Date.now() },
    }).select('+tokenVersion');
    if (!user) {
      throw new AppError('توکن نامعتبر یا منقضی شده است', 400);
    }
    user.username = username;
    user.password = password;
    user.status = 'active';
    user.verificationToken = undefined;
    user.verificationTokenExpire = undefined;
    user.avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=random`;
    await user.save();
    return { user, token: signToken(user) };
  }

  async register({ username, email, password, referralCode }) {
    assertString(username, 'نام کاربری');
    email = normalizeEmail(email);
    assertPasswordPolicy(password);

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      throw new AppError('ایمیل یا نام کاربری تکراری است', 400);
    }

    let invitedBy = undefined;
    let referralLinkDoc = null;
    if (referralCode && typeof referralCode === 'string') {
      const link = await ReferralLink.findOne({ code: referralCode, status: 'active' });
      if (link) {
        const referrer = await User.findById(link.referrer);
        // Self-referral guard (H11): same account or same email.
        if (referrer && referrer.email !== email) {
          invitedBy = referrer._id;
          referralLinkDoc = link;
        }
      }
    }

    const user = await User.create({
      username,
      email,
      password,
      role: 'user',
      status: 'pending',
      authProvider: 'local',
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=random`,
      invitedBy,
    });

    const code = issueOtp(user, 'verification');
    // Issue a Bale link token right away so the verification page can
    // show a QR/deep-link modal («تأیید از طریق بله») while the account
    // is still pending: the user just proved control of the credentials
    // they registered with, and the token is single-use + 15 minutes.
    // Only when the bot is configured; never fail registration over it.
    let baleLink = null;
    if (isBaleLinkConfigured()) {
      try {
        baleLink = issueBaleLinkToken(user);
      } catch (err) {
        logger.warn('Bale link token issue at register failed', {
          error: err.message,
        });
      }
    }
    await user.save({ validateBeforeSave: false });

    // Graceful without SMTP (fix 15): the pending account is kept either
    // way; the user can request a fresh code once mail works instead of
    // losing the registration to a 500. The first code goes by email;
    // once the user links Bale from the verification page and shares
    // their contact, the bot sends a fresh verification code there.
    let otpDelivered = true;
    let channel = 'email';
    try {
      const result = await deliverOtp(user, code, {
        subject: 'کد فعال‌سازی حساب کاربری',
        purposeLabel: 'کد فعال‌سازی حساب',
      });
      channel = result.channel;
    } catch (err) {
      otpDelivered = false;
      channel = err.channel || channel;
      logger.error('Activation OTP delivery failed', {
        channel,
        status: err.status,
        error: err.message,
      });
    }
    const emailDelivered = otpDelivered && channel === 'email';

    if (referralLinkDoc) {
      referralLinkDoc.status = 'used';
      referralLinkDoc.usedBy = user._id;
      await referralLinkDoc.save();
    }

    return {
      emailDelivered,
      otpDelivered,
      channel,
      baleConfigured: isBaleLinkConfigured(),
      baleDeepLink: baleLink?.deepLink ?? null,
      baleLinkExpiresInMinutes: baleLink?.expiresInMinutes ?? null,
      message: otpDelivered
        ? channel === 'bale'
          ? 'ثبت‌نام با موفقیت انجام شد. لطفا کد تایید ارسال شده در بله را بررسی کنید.'
          : 'ثبت‌نام با موفقیت انجام شد. لطفا کد تایید ارسال شده به ایمیل را بررسی کنید.'
        : 'ثبت‌نام انجام شد اما ارسال کد فعال‌سازی ناموفق بود. لطفا بعدا درخواست ارسال مجدد کد دهید.',
    };
  }

  async verifyEmail(email, otp) {
    email = normalizeEmail(email);
    const user = await User.findOne({ email }).select('+otpCodes +tokenVersion');
    if (!user) throw new AppError('کد تایید نامعتبر یا منقضی شده است', 400);
    if (user.status === 'active') {
      throw new AppError('حساب کاربری قبلا فعال شده است', 400);
    }
    if (user.status === 'banned') {
      throw new AppError('حساب کاربری شما مسدود شده است.', 403);
    }
    try {
      verifyOtpCode(user, 'verification', otp);
    } finally {
      await user.save({ validateBeforeSave: false });
    }
    user.status = 'active';
    await user.save({ validateBeforeSave: false });

    if (user.invitedBy) {
      try {
        await calculateReferralReward(user.invitedBy, user._id, 'signup');
      } catch (err) {
        logger.error('Referral Reward Error:', err.message);
      }
    }
    return { user, token: signToken(user) };
  }

  async forgotPassword(email) {
    email = normalizeEmail(email);
    const user = await User.findOne({ email });
    // Anti-enumeration (H2): identical response whether or not the
    // account exists; mail errors are swallowed for the same reason.
    if (user && user.status !== 'banned') {
      const resetToken = crypto.randomBytes(32).toString('hex');
      user.resetPasswordToken = crypto
        .createHash('sha256')
        .update(resetToken)
        .digest('hex');
      user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
      await user.save({ validateBeforeSave: false });

      const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/reset-password/${resetToken}`;
      try {
        await sendEmail({
          email: user.email,
          subject: 'بازنشانی رمز عبور',
          message: `<h1>بازنشانی رمز عبور</h1><p>برای بازنشانی رمز عبور خود روی لینک زیر کلیک کنید:</p><a href="${resetUrl}" clicktracking=off>${resetUrl}</a>`,
        });
      } catch (err) {
        logger.error('Reset email failed:', err.message);
      }
    }
    return { message: GENERIC_RESET_MESSAGE };
  }

  async resetPassword(token, password) {
    assertString(token, 'توکن');
    assertPasswordPolicy(password);
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    }).select('+password +passwordHistory +tokenVersion');
    if (!user) {
      throw new AppError('توکن نامعتبر یا منقضی شده است', 400);
    }
    // Reject reuse of current/recent passwords, same as OTP flow (M8).
    const bcrypt = (await import('bcryptjs')).default;
    for (const hash of [user.password, ...(user.passwordHistory || [])]) {
      if (hash && (await bcrypt.compare(password, hash))) {
        throw new AppError('رمز عبور جدید نمی‌تواند با رمزهای قبلی یکسان باشد', 400);
      }
    }
    if (user.password) {
      user.passwordHistory = [...(user.passwordHistory || []), user.password].slice(-5);
    }
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1; // revoke old sessions
    await user.save();
    return { user, token: signToken(user) };
  }

  // Accepts { email } or { phoneNumber }, optional channel override
  // ('email' | 'bale'). Phone login requires an active account with a
  // Bale link and a verified phone (proven via contact share).
  // Anti-enumeration + cooldown: always the same generic response,
  // including for malformed identifiers.
  async requestOtp(input = {}) {
    const { email, phoneNumber, channel } =
      typeof input === 'string' ? { email: input } : input || {};
    const byPhone = !email && Boolean(phoneNumber);
    let user = null;
    if (byPhone) {
      const phone = normalizePhone(phoneNumber);
      if (phone) {
        user = await User.findOne({ phoneNumber: phone }).select(
          '+otpCodes +baleChatId'
        );
        if (
          user &&
          (user.status !== 'active' || !user.baleChatId || !user.phoneVerified)
        ) {
          user = null;
        }
      }
    } else if (typeof email === 'string' && email.trim()) {
      user = await User.findOne({
        email: email.trim().toLowerCase(),
      }).select('+otpCodes +baleChatId');
      if (user && user.status !== 'active') user = null;
    }
    if (user) {
      const code = issueOtp(user, 'login');
      await user.save({ validateBeforeSave: false });
      if (code) {
        try {
          await deliverOtp(user, code, {
            channel: ['email', 'bale'].includes(channel) ? channel : undefined,
            subject: 'کد ورود به Irflix',
            purposeLabel: 'کد ورود',
          });
        } catch (err) {
          logger.error('Login OTP delivery failed', {
            channel: err.channel,
            status: err.status,
            error: err.message,
          });
        }
      }
    }
    return {
      message: byPhone ? GENERIC_OTP_PHONE_MESSAGE : GENERIC_OTP_MESSAGE,
    };
  }

  // Accepts { email, otp } or { phoneNumber, otp } (legacy positional
  // email/otp also supported).
  async verifyOtp(input, maybeOtp) {
    const { email, phoneNumber, otp } =
      typeof input === 'string'
        ? { email: input, otp: maybeOtp }
        : input || {};
    let user = null;
    if (!email && phoneNumber) {
      const phone = normalizePhone(phoneNumber);
      if (phone) {
        user = await User.findOne({ phoneNumber: phone }).select(
          '+otpCodes +tokenVersion +baleChatId'
        );
        // Phone login is only for Bale-linked, phone-verified accounts;
        // anything else is indistinguishable from a wrong code.
        if (user && (!user.baleChatId || !user.phoneVerified)) user = null;
      }
    } else if (typeof email === 'string' && email.trim()) {
      user = await User.findOne({
        email: email.trim().toLowerCase(),
      }).select('+otpCodes +tokenVersion +baleChatId');
    }
    if (!user) throw new AppError('کد تایید نامعتبر یا منقضی شده است', 400);
    if (user.status === 'banned') {
      throw new AppError('حساب کاربری شما مسدود شده است.', 403);
    }
    if (user.status !== 'active') {
      throw new AppError('حساب کاربری شما فعال نیست. ابتدا ایمیل خود را تایید کنید.', 403);
    }
    try {
      verifyOtpCode(user, 'login', otp);
    } finally {
      await user.save({ validateBeforeSave: false });
    }
    return { user, token: signToken(user) };
  }

  // Resend the email-verification code to a pending account, by email
  // or phone. Always generic (anti-enumeration); the OTP cooldown
  // decides whether a fresh code is actually issued.
  async resendVerification(input = {}) {
    const { email, phoneNumber } = input || {};
    let user = null;
    if (!email && phoneNumber) {
      const phone = normalizePhone(phoneNumber);
      if (phone) {
        user = await User.findOne({ phoneNumber: phone }).select(
          '+otpCodes +baleChatId'
        );
        if (user && (!user.baleChatId || !user.phoneVerified)) user = null;
      }
    } else if (typeof email === 'string' && email.trim()) {
      user = await User.findOne({
        email: email.trim().toLowerCase(),
      }).select('+otpCodes +baleChatId');
    }
    if (user && user.status === 'pending') {
      const code = issueOtp(user, 'verification');
      await user.save({ validateBeforeSave: false });
      if (code) {
        try {
          await deliverOtp(user, code, {
            subject: 'کد فعال‌سازی حساب کاربری',
            purposeLabel: 'کد فعال‌سازی حساب',
          });
        } catch (err) {
          logger.error('Resend verification OTP delivery failed', {
            channel: err.channel,
            status: err.status,
            error: err.message,
          });
        }
      }
    }
    return { message: GENERIC_RESEND_MESSAGE };
  }

  // Public, secret-free flag so the verification page knows whether to
  // show the «تأیید از طریق بله» button at all.
  baleConfig() {
    return { configured: isBaleLinkConfigured() };
  }

  // Bale linking for a pending account from the verification page.
  // protect() rejects pending users, so instead the caller must prove
  // the account password (rate-limited at the route). Issuing a link
  // token by email alone would let an attacker bind their own Bale to
  // someone else's pending account, so credentials are mandatory.
  async createPendingBaleLinkToken({ email, password } = {}) {
    email = normalizeEmail(email);
    assertString(password, 'رمز عبور');
    const user = await User.findOne({ email }).select(
      '+password +baleChatId +baleLinkTokenHash +baleLinkTokenExpire'
    );
    // Always run a compare to avoid user-enumeration timing differences.
    const isMatch = user
      ? await user.matchPassword(password)
      : await User.prototype.matchPassword.call(
          { password: '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv' },
          password
        ).catch(() => false);
    if (!user || !isMatch) {
      throw new AppError('ایمیل یا رمز عبور اشتباه است', 401);
    }
    if (user.status === 'banned') {
      throw new AppError('حساب کاربری شما مسدود شده است.', 403);
    }
    if (user.baleChatId) {
      return { alreadyLinked: true, deepLink: null, expiresInMinutes: null };
    }
    let issued;
    try {
      issued = issueBaleLinkToken(user);
    } catch (err) {
      if (err.code === 'BALE_NOT_CONFIGURED') {
        throw new AppError(
          'ربات بله پیکربندی نشده است. لطفا بعدا تلاش کنید.',
          503
        );
      }
      throw err;
    }
    await user.save({ validateBeforeSave: false });
    return {
      alreadyLinked: false,
      deepLink: issued.deepLink,
      expiresInMinutes: issued.expiresInMinutes,
    };
  }

  // Bale linking for active accounts (profile page, protect() session).
  // Pending accounts use the register response / pending-link-token
  // flow above instead.
  async createBaleLinkToken(userId) {
    const user = await User.findById(userId).select(
      '+baleLinkTokenHash +baleLinkTokenExpire +baleChatId'
    );
    if (!user) throw new AppError('کاربر یافت نشد', 404);
    let issued;
    try {
      issued = issueBaleLinkToken(user);
    } catch (err) {
      if (err.code === 'BALE_NOT_CONFIGURED') {
        throw new AppError(
          'ربات بله پیکربندی نشده است. لطفا بعدا تلاش کنید.',
          503
        );
      }
      throw err;
    }
    await user.save({ validateBeforeSave: false });
    return {
      deepLink: issued.deepLink,
      expiresInMinutes: issued.expiresInMinutes,
    };
  }

  async unlinkBale(userId) {
    const user = await User.findById(userId).select(
      '+baleChatId +baleLinkTokenHash +baleLinkTokenExpire'
    );
    if (!user) throw new AppError('کاربر یافت نشد', 404);
    user.baleChatId = undefined;
    user.baleLinkedAt = undefined;
    user.baleLinkTokenHash = undefined;
    user.baleLinkTokenExpire = undefined;
    // phoneVerified stays: the number was proven; re-linking the same
    // Bale account re-confirms it via contact share.
    await user.save({ validateBeforeSave: false });
    return { message: 'اتصال حساب بله قطع شد.' };
  }

  async googleLogin(idToken, referralCode) {
    assertString(idToken, 'توکن گوگل');
    if (!process.env.GOOGLE_CLIENT_ID) {
      throw new AppError('ورود با گوگل پیکربندی نشده است.', 503);
    }
    const response = await createServiceFetch('google')(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.error) {
      throw new AppError('توکن گوگل نامعتبر است', 401);
    }
    // Audience + verified-email checks (audit H3).
    if (payload.aud !== process.env.GOOGLE_CLIENT_ID) {
      throw new AppError('توکن گوگل نامعتبر است', 401);
    }
    if (payload.email_verified !== true && payload.email_verified !== 'true') {
      throw new AppError('ایمیل گوگل شما تایید نشده است.', 401);
    }

    const email = normalizeEmail(payload.email);
    const googleId = payload.sub;
    let user = await User.findOne({ email }).select('+tokenVersion');

    if (user) {
      if (user.googleId && user.googleId !== googleId) {
        throw new AppError('این ایمیل به حساب گوگل دیگری متصل است.', 409);
      }
      if (user.status === 'banned') {
        throw new AppError('حساب کاربری شما مسدود شده است.', 403);
      }
      if (!user.googleId) {
        // Email ownership is proven by Google (verified above): link.
        user.googleId = googleId;
        if (user.status === 'pending') user.status = 'active';
        await user.save({ validateBeforeSave: false });
      }
    } else {
      let username = email.split('@')[0];
      if (await User.findOne({ username })) {
        username += crypto.randomInt(1000, 10000);
      }

      let invitedBy = undefined;
      let referralLinkDoc = null;
      if (referralCode && typeof referralCode === 'string') {
        const link = await ReferralLink.findOne({ code: referralCode, status: 'active' });
        if (link) {
          const referrer = await User.findById(link.referrer);
          if (referrer && referrer.email !== email) {
            invitedBy = referrer._id;
            referralLinkDoc = link;
          }
        }
      }

      user = await User.create({
        username,
        email,
        googleId,
        authProvider: 'google',
        role: 'user',
        status: 'active',
        avatar: payload.picture,
        firstName: payload.name,
        invitedBy,
      });
      user = await User.findById(user._id).select('+tokenVersion');

      if (invitedBy) {
        try {
          await calculateReferralReward(invitedBy, user._id, 'signup');
        } catch (err) {
          logger.error('Referral Reward Error (Google):', err.message);
        }
      }
      if (referralLinkDoc) {
        referralLinkDoc.status = 'used';
        referralLinkDoc.usedBy = user._id;
        await referralLinkDoc.save();
      }
    }
    return { user, token: signToken(user) };
  }
  // First-run setup wizard: true only while no superadmin exists.
  async getSetupStatus() {
    const count = await User.countDocuments({ role: 'superadmin' });
    return { needsSetup: count === 0 };
  }

  async setupSuperadmin({ username, email, password }) {
    // Once a superadmin exists this route must be indistinguishable
    // from a nonexistent one.
    const notFound = () => new AppError('مسیر مورد نظر یافت نشد', 404);
    if ((await User.countDocuments({ role: 'superadmin' })) > 0) {
      throw notFound();
    }

    assertString(username, 'نام کاربری');
    username = username.trim();
    if (!/^[A-Za-z0-9_.-]{3,30}$/.test(username)) {
      throw new AppError(
        'نام کاربری باید ۳ تا ۳۰ کاراکتر و شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد',
        400
      );
    }
    email = normalizeEmail(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError('ایمیل وارد شده معتبر نیست', 400);
    }
    assertPasswordPolicy(password);

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      throw new AppError('ایمیل یا نام کاربری تکراری است', 409);
    }

    // Atomic claim: exactly one concurrent request can insert the lock.
    const locks = mongoose.connection.db.collection('setup_locks');
    try {
      await locks.insertOne({ _id: 'superadmin-setup', createdAt: new Date() });
    } catch (err) {
      if (err && err.code === 11000) throw notFound();
      throw err;
    }

    try {
      // Re-check inside the lock (a superadmin may have been seeded
      // between the first check and the claim).
      if ((await User.countDocuments({ role: 'superadmin' })) > 0) {
        throw notFound();
      }
      const created = await User.create({
        username,
        email,
        password,
        role: 'superadmin',
        status: 'active',
        authProvider: 'local',
        avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=random`,
      });
      const user = await User.findById(created._id).select('+tokenVersion');
      logger.info('First-run superadmin created via setup wizard');
      return { user, token: signToken(user) };
    } catch (err) {
      // Release the claim so a failed attempt does not brick setup,
      // unless a superadmin now exists (then keep it locked forever).
      const count = await User.countDocuments({ role: 'superadmin' }).catch(() => 1);
      if (count === 0) {
        await locks.deleteOne({ _id: 'superadmin-setup' }).catch(() => {});
      }
      throw err;
    }
  }
}

export default new AuthService();
