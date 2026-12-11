import jwt from 'jsonwebtoken';
import User from '../../modules/auth/user.model.js';
import AppError from '../utils/AppError.js';

export const protect = async (req, res, next) => {
  let token;

  // 1. Get token from header, cookie, or query parameter (for video streaming)
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  } else if (req.query && req.query.token) {
    // Support token in query parameter for video streaming
    token = req.query.token;
  }

  if (!token) {
    return next(new AppError('شما وارد نشده‌اید! لطفا ابتدا وارد شوید.', 401));
  }

  // 2. Verification token
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Check if user still exists
    const currentUser = await User.findById(decoded.id);
    if (!currentUser) {
      return next(
        new AppError('کاربر مربوط به این توکن دیگر وجود ندارد.', 401)
      );
    }

    // 4. Check Subscription Expiry (Auto-Downgrade)
    if (
      currentUser.subscription &&
      currentUser.subscription.plan !== 'Free' &&
      currentUser.subscription.endDate &&
      new Date(currentUser.subscription.endDate) < new Date()
    ) {
      console.log(
        `Subscription expired for user ${currentUser._id}. Downgrading to Free.`
      );
      currentUser.subscription.plan = 'Free';
      currentUser.subscription.isActive = true; // Free is always active
      currentUser.subscription.endDate = undefined; // Clear end date
      // Note: We don't necessarily clear startDate or history here, keep it simple.

      await currentUser.save({ validateBeforeSave: false });
    }

    // 5. Grant Access
    req.user = currentUser;
    next();
  } catch (err) {
    console.error('Auth Middleware Error:', err.message);
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token expired. Please log in again.', 401));
    }
    return next(new AppError('توکن نامعتبر', 401));
  }
};

export const optionalProtect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const currentUser = await User.findById(decoded.id);
    if (currentUser) {
      req.user = currentUser;
    }
    next();
  } catch (err) {
    // If token is invalid, just proceed as guest
    next();
  }
};

// Restrict to specific roles (e.g. 'superadmin')
export const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('شما اجازه انجام این عملیات را ندارید', 403));
    }
    next();
  };
};
