import jwt from 'jsonwebtoken';
import User from '../../modules/auth/user.model.js';
import AppError from '../utils/AppError.js';

// Token verification (audit H4): HS256 pinned, tokenVersion revocation,
// banned/pending accounts rejected, query-string tokens accepted ONLY on
// stream routes (video players cannot set headers) — never elsewhere,
// where they would leak into logs/history/referrers.
const verifyToken = async (token) => {
  const decoded = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ['HS256'],
  });
  // +baleChatId so serialization can expose baleLinked (raw id is
  // stripped by the model's transform, never sent to clients).
  const user = await User.findById(decoded.id).select(
    '+tokenVersion +baleChatId'
  );
  if (!user) return null;
  if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) return null;
  if (user.status !== 'active') return null;
  return user;
};

const extractToken = (req, { allowQuery = false } = {}) => {
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return req.headers.authorization.split(' ')[1];
  }
  if (req.cookies?.token) return req.cookies.token;
  if (allowQuery && req.query?.token) return req.query.token;
  return null;
};

const isStreamRoute = (req) =>
  (req.originalUrl || '').split('?')[0].startsWith('/api/stream');

export const protect = async (req, res, next) => {
  const token = extractToken(req, { allowQuery: isStreamRoute(req) });
  if (!token) {
    return next(new AppError('شما وارد نشده‌اید! لطفا ابتدا وارد شوید.', 401));
  }
  try {
    const currentUser = await verifyToken(token);
    if (!currentUser) {
      return next(new AppError('توکن نامعتبر است یا حساب فعال نیست.', 401));
    }

    // Subscription expiry (auto-downgrade)
    if (
      currentUser.subscription &&
      currentUser.subscription.plan !== 'Free' &&
      currentUser.subscription.endDate &&
      new Date(currentUser.subscription.endDate) < new Date()
    ) {
      currentUser.subscription.plan = 'Free';
      currentUser.subscription.isActive = true;
      currentUser.subscription.endDate = undefined;
      await currentUser.save({ validateBeforeSave: false });
    }

    req.user = currentUser;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Token expired. Please log in again.', 401));
    }
    return next(new AppError('توکن نامعتبر', 401));
  }
};

export const optionalProtect = async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const user = await verifyToken(token);
    if (user) req.user = user;
  } catch {
    // Invalid/expired token: proceed as guest.
  }
  next();
};

// Restrict to specific roles (e.g. 'superadmin')
export const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('شما اجازه انجام این عملیات را ندارید', 403));
    }
    next();
  };
};
