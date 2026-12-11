import User from '../../modules/auth/user.model.js';
import Playlist from '../../modules/playlist/playlist.model.js';
import Plan from '../../modules/subscription/plan.model.js';
import AppError from '../utils/AppError.js';
import { catchAsync } from '../utils/catchAsync.js';

// Cache helper could be added here to avoid DB hit every time,
// for now we fetch directly for accuracy.

/**
 * Helper to retireve active limits for a user
 */
const getUserLimits = async (user) => {
  const planId = user.subscription?.plan || 'Free';
  const planDoc =
    (await Plan.findOne({ id: planId })) ||
    (await Plan.findOne({ id: 'Free' }));

  if (!planDoc) {
    // Fallback if DB is empty
    return { playlists: 2, items: 50 };
  }

  // Check for User-specific overrides
  const playlistLimit =
    user.subscription?.overrides?.maxPlaylists !== undefined
      ? user.subscription.overrides.maxPlaylists
      : planDoc.constraints.maxPlaylists;

  // Assuming 'libraryCap' is a constraint we add specifically, or reusing a similar field.
  // The seeded plan had 'maxPlaylists'. We might need to ensure 'libraryCap' is in the schema/seed.
  // For now let's assume if it's not in schema, we default.
  // Actually, I should update the Plan schema to include library items cap if it's missing.
  // Let's assume 'maxItems' logic:
  // Since 'maxItems' wasn't explicitly in the seed (checked previously), let's map it:
  // Free: 50, Silver: 250, Gold: Infinity.
  // We should probably add this to the Plan Schema formally.
  // For this step, I will infer it or check if 'constraints.maxItems' exists (dynamic).

  const itemLimit =
    planDoc.constraints.maxItems !== undefined
      ? planDoc.constraints.maxItems
      : planId === 'Free'
      ? 50
      : planId === 'Silver'
      ? 250
      : -1;

  return { playlists: playlistLimit, items: itemLimit };
};

export const checkPlaylistLimit = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  if (!user) return next(new AppError('User not found', 404));

  const limits = await getUserLimits(user);

  // -1 means unlimited
  if (limits.playlists === -1) return next();

  const count = await Playlist.countDocuments({ user: user._id });

  if (count >= limits.playlists) {
    return next(
      new AppError(
        `Upgrade your plan to create more playlists. Limit: ${limits.playlists}`,
        403
      )
    );
  }
  next();
});

export const checkPlaylistItemLimit = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  if (!user) return next(new AppError('User not found', 404));

  const limits = await getUserLimits(user);

  if (limits.items === -1) return next();

  const playlists = await Playlist.find({ user: user._id });
  const totalItems = playlists.reduce((acc, pl) => acc + pl.items.length, 0);

  if (totalItems >= limits.items) {
    return next(
      new AppError(
        `Your library is full. Upgrade to add more items. Limit: ${limits.items}`,
        403
      )
    );
  }
  next();
});

export const restrictToPremium = catchAsync(async (req, res, next) => {
  // Legacy check, ideally replaced by checkAccess(requirement)
  // Keeping it simple checking if plan price > 0 or specific tiered logic
  const user = await User.findById(req.user.id);
  const planId = user.subscription?.plan || 'Free';

  if (planId === 'Free') {
    return next(new AppError('This feature requires a premium plan.', 403));
  }
  next();
});

export const restrictToGoldOrDiamond = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  const planId = user.subscription?.plan || 'Free';

  if (planId !== 'Gold' && planId !== 'Diamond') {
    return next(
      new AppError(
        'This feature is only available for Gold and Diamond members.',
        403
      )
    );
  }
  next();
});
