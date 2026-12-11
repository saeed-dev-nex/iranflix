import Plan from '../../modules/subscription/plan.model.js';
import AppError from '../utils/AppError.js';
import { catchAsync } from '../utils/catchAsync.js';

/**
 * Check if the user has access to a specific feature based on their plan or overrides.
 * @param {Object} requirement - { key: string, value: string|number|boolean }
 * Example: checkAccess({ key: 'maxPlaylists', value: 5 }) or checkAccess({ key: 'quality', value: '1080p' })
 */
export const checkAccess = (requirement) => catchAsync(async (req, res, next) => {
  const user = req.user;

  // 1. Check for Super Admin or specific overrides first
  if (user.subscription && user.subscription.overrides && user.subscription.overrides[requirement.key] !== undefined) {
    if (checkCondition(user.subscription.overrides[requirement.key], requirement.value, requirement.key)) {
      return next();
    }
  }

  // 2. Fetch Plan
  const currentPlan = await Plan.findOne({ id: user.subscription.plan });
  if (!currentPlan) {
    return next(new AppError('Plan not found for user', 400));
  }

  // 3. Check Plan Constraints
  const limit = currentPlan.constraints[requirement.key];
  if (limit === undefined) {
    // If constraint not defined in plan, deny access or default allow? Assuming strict denial if feature is gated.
    // For now, let's assume if it's not in plan constraints, it's not allowed unless it's a bool default false? 
    // Actually, safer to deny or assume default values.
    // Let's assume strict check.
    return next(new AppError(`Access denied: Feature ${requirement.key} not included in your plan`, 403));
  }

  if (checkCondition(limit, requirement.value, requirement.key)) {
    return next();
  }

  return next(new AppError('Upgrade your plan to access this feature', 403));
});

function checkCondition(limit, required, key) {
  // Boolean Check
  if (typeof limit === 'boolean') {
    return limit === true; // required value usually implied as 'true' for boolean flags
  }

  // Numeric Check (e.g. maxPlaylists)
  if (typeof limit === 'number') {
    // If limit is -1, it means unlimited
    if (limit === -1) return true;
    return limit >= required;
  }

  // Enum/String Check (Quality)
  if (key === 'quality') {
    const levels = ['480p', '720p', '1080p', '4k_hdr'];
    const limitIdx = levels.indexOf(limit);
    const reqIdx = levels.indexOf(required);
    return limitIdx >= reqIdx;
  }

  // Array Check (Content Access)
  if (Array.isArray(limit)) {
    return limit.includes(required);
  }

  return limit === required;
}
