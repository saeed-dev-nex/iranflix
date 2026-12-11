import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from './user.model.js';
import ReferralLink from '../users/referralLink.model.js';
import AppError from '../../common/utils/AppError.js';
import sendEmail from '../../common/services/email.service.js';
import {
  getInvitationTemplate,
  getOtpTemplate,
} from '../../common/utils/emailTemplates.js';
import { calculateReferralReward } from '../users/user.service.js';

// Helper: Generate JWT Token
const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });
};

class AuthService {
  /**
   * Login User/Admin
   */
  async login(email, password) {
    // 1. Check if email and password exist
    console.log('Login attempt:', { email, password }); // DEBUG
    if (!email || !password) {
      throw new AppError('لطفا ایمیل و رمز عبور را وارد کنید', 400);
    }

    // 2. Check if user exists & select password
    const user = await User.findOne({ email }).select('+password');
    console.log('User found:', user ? 'Yes' : 'No'); // DEBUG
    if (user) {
      const isMatch = await user.matchPassword(password);
      console.log('Password match:', isMatch); // DEBUG
    }

    if (!user || !(await user.matchPassword(password))) {
      throw new AppError('ایمیل یا رمز عبور اشتباه است', 401);
    }

    // 3. Check if user is active
    if (user.status !== 'active') {
      throw new AppError(
        'حساب کاربری شما فعال نیست یا در انتظار تایید است.',
        403
      );
    }

    // 4. Send Token
    const token = signToken(user._id);

    // Remove password from output
    user.password = undefined;
    return { user, token };
  }

  /**
   * Invite New Admin (Super Admin Only)
   * Creates a "Pending" user and sends email.
   */
  async inviteAdmin(inviterId, { email, permissions, specificRole = 'admin' }) {
    // 1. Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new AppError('کاربری با این ایمیل قبلا ثبت نام کرده است', 400);
    }

    // 2. Generate Random Invite Token
    const inviteToken = crypto.randomBytes(32).toString('hex');
    // Hash it for DB storage (Security best practice)
    const hashedToken = crypto
      .createHash('sha256')
      .update(inviteToken)
      .digest('hex');

    // 3. Create "Shell" User (Pending Status)
    // We set a temporary random password that implies they MUST register/reset it
    const tempPassword = crypto.randomBytes(10).toString('hex');

    const newUser = await User.create({
      username: `admin_pending_${Date.now()}`, // Temporary username
      email,
      password: tempPassword,
      role: specificRole,
      permissions: permissions || [], // Assign granular permissions here
      status: 'pending',
      invitedBy: inviterId,
      verificationToken: hashedToken,
      verificationTokenExpire: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    });

    // 4. Send Email
    const inviteUrl = `${process.env.ADMIN_URL}/register-admin?token=${inviteToken}`;

    const message = getInvitationTemplate(inviteUrl, specificRole);

    try {
      await sendEmail({
        email: newUser.email,
        subject: 'دعوت‌نامه همکاری در Irflix',
        message,
      });
    } catch (err) {
      // If email fails, delete user to allow retry
      await User.findByIdAndDelete(newUser._id);
      throw new AppError(
        'ارسال ایمیل با خطا مواجه شد. لطفا دوباره تلاش کنید.',
        500
      );
    }

    return { message: 'دعوت‌نامه با موفقیت ارسال شد' };
  }

  /**
   * Accept Invite & Register
   * Updates the pending user to active.
   */
  async registerAdmin(token, { username, password }) {
    // 1. Hash the raw token to compare with DB
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    // 2. Find user with that token and check expiry
    const user = await User.findOne({
      verificationToken: hashedToken,
      verificationTokenExpire: { $gt: Date.now() },
    });

    if (!user) {
      throw new AppError('توکن نامعتبر یا منقضی شده است', 400);
    }

    // 3. Update User Details
    user.username = username;
    user.password = password; // Will be hashed by pre-save hook
    user.status = 'active';
    user.verificationToken = undefined;
    user.verificationTokenExpire = undefined;
    user.avatar = `https://ui-avatars.com/api/?name=${username}&background=random`; // Default avatar

    await user.save();

    // 4. Generate Token immediately so they are logged in
    const jwtToken = signToken(user._id);

    user.password = undefined;
    return { user, token: jwtToken };
  }
  /**
   * Register User (Public)
   */

  async register({ username, email, password, referralCode }) {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      throw new AppError('ایمیل یا نام کاربری تکراری است', 400);
    }

    let invitedBy = undefined;
    let referralLinkDoc = null;

    if (referralCode) {
      // Check One-Time Link
      const link = await ReferralLink.findOne({
        code: referralCode,
        status: 'active',
      });
      if (link) {
        // Also ensure referrer exists
        const referrer = await User.findById(link.referrer);
        if (referrer) {
          invitedBy = referrer._id;
          referralLinkDoc = link;
        }
      }
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = Date.now() + 10 * 60 * 1000; // 10 mins

    const user = await User.create({
      username,
      email,
      password,
      role: 'user',
      status: 'pending',
      authProvider: 'local',
      avatar: `https://ui-avatars.com/api/?name=${username}&background=random`,
      otp,
      otpExpires,
      invitedBy,
    });

    // ... email sending
    const message = getOtpTemplate(otp);
    try {
      await sendEmail({
        email: user.email,
        subject: 'کد فعال‌سازی حساب کاربری',
        message,
      });
    } catch (err) {
      await User.findByIdAndDelete(user._id);
      throw new AppError(
        'ارسال ایمیل با خطا مواجه شد. لطفا دوباره تلاش کنید.',
        500
      );
    }

    // Mark Referral Link Used
    if (referralLinkDoc) {
      referralLinkDoc.status = 'used';
      referralLinkDoc.usedBy = user._id;
      await referralLinkDoc.save();
    }

    return {
      message:
        'ثبت‌نام با موفقیت انجام شد. لطفا کد تایید ارسال شده به ایمیل را بررسی کنید.',
    };
  }

  async verifyEmail(email, otp) {
    const user = await User.findOne({ email }).select('+otp +otpExpires');
    if (!user) {
      throw new AppError('کاربر یافت نشد', 404);
    }

    if (user.status === 'active') {
      throw new AppError('حساب کاربری قبلا فعال شده است', 400);
    }

    if (user.otp !== otp || user.otpExpires < Date.now()) {
      throw new AppError('کد تایید نامعتبر یا منقضی شده است', 400);
    }

    user.status = 'active';
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save({ validateBeforeSave: false });

    // Handle Referral Reward (Rule A: Signup)
    if (user.invitedBy) {
      try {
        await calculateReferralReward(user.invitedBy, user._id, 'signup');
      } catch (err) {
        console.error('Referral Reward Error:', err.message);
      }
    }

    const token = signToken(user._id);
    return { user, token };
  }

  async forgotPassword(email) {
    const user = await User.findOne({ email });
    if (!user) {
      throw new AppError('کاربر یافت نشد', 404);
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 mins
    await user.save({ validateBeforeSave: false });

    // Create reset URL (Client side URL)
    const resetUrl = `${
      process.env.CLIENT_URL || 'http://localhost:3000'
    }/reset-password/${resetToken}`;

    const message = `
      <h1>بازنشانی رمز عبور</h1>
      <p>برای بازنشانی رمز عبور خود روی لینک زیر کلیک کنید:</p>
      <a href="${resetUrl}" clicktracking=off>${resetUrl}</a>
    `;

    try {
      await sendEmail({
        email: user.email,
        subject: 'بازنشانی رمز عبور',
        message,
      });
    } catch (err) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      throw new AppError('ارسال ایمیل با خطا مواجه شد', 500);
    }

    return { message: 'لینک بازیابی رمز عبور به ایمیل شما ارسال شد' };
  }

  async resetPassword(token, password) {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      throw new AppError('توکن نامعتبر یا منقضی شده است', 400);
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    const jwtToken = signToken(user._id);
    return { user, token: jwtToken };
  }

  /**
   * Request OTP for Login
   */
  async requestOtp(email) {
    const user = await User.findOne({ email });
    if (!user) {
      throw new AppError('کاربر یافت نشد', 404);
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.otp = otp;
    user.otpExpires = Date.now() + 10 * 60 * 1000; // 10 mins
    await user.save({ validateBeforeSave: false });

    const message = getOtpTemplate(otp);
    try {
      await sendEmail({
        email: user.email,
        subject: 'کد ورود به Irflix',
        message,
      });
    } catch (err) {
      user.otp = undefined;
      user.otpExpires = undefined;
      await user.save({ validateBeforeSave: false });
      throw new AppError('ارسال ایمیل با خطا مواجه شد', 500);
    }

    return { message: 'کد تایید به ایمیل ارسال شد' };
  }

  /**
   * Verify OTP and Login
   */
  async verifyOtp(email, otp) {
    const user = await User.findOne({ email }).select('+otp +otpExpires');
    console.log('Verify OTP:', {
      email,
      otp,
      userOtp: user?.otp,
      userExpires: user?.otpExpires,
      now: Date.now(),
      isExpired: user?.otpExpires < Date.now(),
    });

    if (!user || user.otp !== otp || user.otpExpires < Date.now()) {
      throw new AppError('کد تایید نامعتبر یا منقضی شده است', 400);
    }

    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id);
    return { user, token };
  }

  /**
   * Google Login
   */
  async googleLogin(idToken, referralCode) {
    const response = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`
    );
    const payload = await response.json();

    if (payload.error) {
      throw new AppError('توکن گوگل نامعتبر است', 401);
    }

    const { email, sub: googleId, name, picture } = payload;

    let user = await User.findOne({ email });

    if (user) {
      if (!user.googleId) {
        user.googleId = googleId;
        await user.save({ validateBeforeSave: false });
      }
    } else {
      let username = email.split('@')[0];
      const existingUsername = await User.findOne({ username });
      if (existingUsername) {
        username += Math.floor(Math.random() * 1000);
      }

      // Referral Logic for Google Sign-up
      let invitedBy = undefined;
      let referralLinkDoc = null;

      if (referralCode) {
        const link = await ReferralLink.findOne({
          code: referralCode,
          status: 'active',
        });
        if (link) {
          const referrer = await User.findById(link.referrer);
          if (referrer) {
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
        avatar: picture,
        firstName: name,
        invitedBy,
      });

      // Handle Referral Reward (Rule A: Signup) - Since Google users are auto-verified
      if (invitedBy) {
        try {
          await calculateReferralReward(invitedBy, user._id, 'signup');
        } catch (err) {
          console.error('Referral Reward Error (Google):', err.message);
        }
      }

      // Mark Referral Link Used
      if (referralLinkDoc) {
        referralLinkDoc.status = 'used';
        referralLinkDoc.usedBy = user._id;
        await referralLinkDoc.save();
      }
    }

    const token = signToken(user._id);
    return { user, token };
  }
}

export default new AuthService();
