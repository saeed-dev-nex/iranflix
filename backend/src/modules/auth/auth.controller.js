import authService from './auth.service.js';

// Helper to catch async errors without try-catch blocks everywhere
const catchAsync = (fn) => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};

// Cookie lifetime mirrors JWT_EXPIRE so cookie and token expire together.
const jwtExpiryMs = () => {
  const v = process.env.JWT_EXPIRE || '7d';
  const m = String(v).match(/^(\d+)([smhd])$/);
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2]];
  return Number(m[1]) * mult;
};

// Helper to send token in cookie
const sendTokenResponse = (user, token, res) => {
  const options = {
    expires: new Date(Date.now() + jwtExpiryMs()),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  };

  res.status(200).cookie('token', token, options).json({
    success: true,
    token,
    data: user,
  });
};

export const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;
  const { user, token } = await authService.login(email, password);
  sendTokenResponse(user, token, res);
});

// Super Admin sends this
export const inviteAdmin = catchAsync(async (req, res, next) => {
  // req.user is set by the auth middleware (we will add it later)
  const inviterId = req.user._id;

  // Body: { email: "ali@test.com", permissions: ["create:movie"] }
  const result = await authService.inviteAdmin(inviterId, req.body);

  res.status(200).json({
    success: true,
    message: result.message,
  });
});

// New Admin uses this
export const registerAdmin = catchAsync(async (req, res, next) => {
  const { token } = req.query; // Token from URL
  const { username, password } = req.body;

  const { user, token: jwtToken } = await authService.registerAdmin(token, {
    username,
    password,
  });

  sendTokenResponse(user, jwtToken, res);
});

export const register = catchAsync(async (req, res, next) => {
  const { username, email, password, referralCode } = req.body;
  const result = await authService.register({
    username,
    email,
    password,
    referralCode,
  });

  res.status(200).json({
    success: true,
    message: result.message,
    emailDelivered: result.emailDelivered,
    otpDelivered: result.otpDelivered,
    channel: result.channel,
    baleConfigured: result.baleConfigured,
    baleDeepLink: result.baleDeepLink,
    baleLinkExpiresInMinutes: result.baleLinkExpiresInMinutes,
  });
});

export const verifyEmail = catchAsync(async (req, res, next) => {
  const { email, otp } = req.body;
  const { user, token } = await authService.verifyEmail(email, otp);
  sendTokenResponse(user, token, res);
});

export const requestOtp = catchAsync(async (req, res, next) => {
  const { email, phoneNumber, channel } = req.body || {};
  const result = await authService.requestOtp({ email, phoneNumber, channel });

  res.status(200).json({
    success: true,
    message: result.message,
  });
});

export const verifyOtp = catchAsync(async (req, res, next) => {
  const { email, phoneNumber, otp } = req.body || {};
  const { user, token } = await authService.verifyOtp({
    email,
    phoneNumber,
    otp,
  });
  sendTokenResponse(user, token, res);
});

export const resendVerification = catchAsync(async (req, res, next) => {
  const { email, phoneNumber } = req.body || {};
  const result = await authService.resendVerification({ email, phoneNumber });
  res.status(200).json({
    success: true,
    message: result.message,
  });
});

// Public flag: is the Bale bot configured (verification page button)?
export const baleConfig = catchAsync(async (req, res, next) => {
  res.status(200).json({ success: true, data: authService.baleConfig() });
});

// Pending account linking from the verification page: email + password
// proof required (never email alone), rate-limited at the route.
export const createPendingBaleLinkToken = catchAsync(async (req, res, next) => {
  const { email, password } = req.body || {};
  const data = await authService.createPendingBaleLinkToken({
    email,
    password,
  });
  res.status(200).json({ success: true, data });
});

// Bale linking for active accounts from the profile (protect session).
export const createBaleLinkToken = catchAsync(async (req, res, next) => {
  const data = await authService.createBaleLinkToken(req.user._id);
  res.status(200).json({ success: true, data });
});

export const unlinkBale = catchAsync(async (req, res, next) => {
  const result = await authService.unlinkBale(req.user._id);
  res.status(200).json({ success: true, message: result.message });
});

export const forgotPassword = catchAsync(async (req, res, next) => {
  const { email } = req.body;
  const result = await authService.forgotPassword(email);

  res.status(200).json({
    success: true,
    message: result.message,
  });
});

export const resetPassword = catchAsync(async (req, res, next) => {
  const { token } = req.params;
  const { password } = req.body;
  const { user, token: jwtToken } = await authService.resetPassword(
    token,
    password
  );
  sendTokenResponse(user, jwtToken, res);
});

export const googleLogin = catchAsync(async (req, res, next) => {
  const { idToken, referralCode } = req.body;
  const { user, token } = await authService.googleLogin(idToken, referralCode);
  sendTokenResponse(user, token, res);
});

export const getMe = catchAsync(async (req, res, next) => {
  // req.user is populated by protect middleware
  const user = req.user;
  res.status(200).json({
    success: true,
    data: user,
  });
});

export const setupStatus = catchAsync(async (req, res, next) => {
  const data = await authService.getSetupStatus();
  res.status(200).json({ success: true, data });
});

export const setupSuperadmin = catchAsync(async (req, res, next) => {
  const { username, email, password } = req.body || {};
  const { user, token } = await authService.setupSuperadmin({
    username,
    email,
    password,
  });
  sendTokenResponse(user, token, res);
});
