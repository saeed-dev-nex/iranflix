import User from '../auth/user.model.js';
import ReferralLog from './referralLog.model.js';

/**
 * Calculate and apply referral rewards based on rolling window rules.
 * @param {string} inviterId - ID of the user who invited
 * @param {string} inviteeId - ID of the user who accepted
 * @param {string} action - 'signup' or 'purchase'
 */
export const calculateReferralReward = async (
  inviterId,
  inviteeId,
  action = 'signup'
) => {
  // Self-referral guard (audit H11): same account, or same email
  // (alt account registered with the inviter's address).
  if (String(inviterId) === String(inviteeId)) return null;
  const inviter = await User.findById(inviterId);
  if (!inviter) throw new Error('Inviter not found');
  const invitee = await User.findById(inviteeId).select('email');
  if (invitee && invitee.email === inviter.email) return null;

  // 1. Check Window & Reset if Expired
  const now = new Date();
  const threeMonthsAgo = new Date();
  threeMonthsAgo.setMonth(now.getMonth() - 3);

  if (inviter.referralStats.windowStart < threeMonthsAgo) {
    inviter.referralStats.windowStart = now;
    inviter.referralStats.windowInvites = 0;
    inviter.referralStats.earnedFreeDays = 0;
    // We reset the cycle
  }

  // 2. Log/Record the Invite
  let log = await ReferralLog.findOne({
    inviter: inviterId,
    invitee: inviteeId,
  });
  if (!log) {
    log = await ReferralLog.create({
      inviter: inviterId,
      invitee: inviteeId,
      status: 'pending',
      rewards: { signup: false, purchase: false },
    });
  }

  // Cap Check (Max 10 referrals per cycle)
  if (inviter.referralStats.windowInvites >= 10 && action === 'signup') {
    // Cap reached, do not process new signups for rewards
    return inviter.referralStats;
  }

  // 3. Process Rewards
  let addDays = 0;

  if (action === 'signup' && !log.rewards.signup) {
    // Verify Status
    log.status = 'registered';
    log.rewards.signup = true;

    // Increment Count
    inviter.referralStats.windowInvites += 1;
    inviter.referralStats.totalInvited += 1;

    // Add to list (Bi-directional linking)
    if (!inviter.referralStats.invitedUsers.includes(inviteeId)) {
      inviter.referralStats.invitedUsers.push(inviteeId);
    }

    // Reward: 1 Day
    addDays = 1;
  } else if (action === 'purchase' && !log.rewards.purchase) {
    // Status Update
    log.status = 'purchased';
    log.rewards.purchase = true;

    // Reward: 2 Days
    addDays = 2;
  }

  // Enforce the 30 earned-free-days cap per rolling window (H11).
  // Signup and purchase rewards both draw from the same cap.
  const remainingCap = Math.max(
    0,
    30 - (inviter.referralStats.earnedFreeDays || 0)
  );
  addDays = Math.min(addDays, remainingCap);

  // Apply Days logic
  if (addDays > 0) {
    const isPlanActive =
      inviter.subscription.isActive &&
      inviter.subscription.endDate > new Date();
    let endDate = isPlanActive ? inviter.subscription.endDate : new Date();

    // If Plan is Free, Upgrade to Silver
    // If Plan is Silver/Gold/Diamond, Extend
    // Requirement: "grant... 1 Day of Silver Subscription"
    if (inviter.subscription.plan === 'Free' || !isPlanActive) {
      inviter.subscription.plan = 'Silver';
      inviter.subscription.isActive = true;
      // If switching from Free, start from NOW
      if (!isPlanActive) endDate = new Date();
    }

    const newEndDate = new Date(endDate);
    newEndDate.setDate(newEndDate.getDate() + addDays);

    inviter.subscription.endDate = newEndDate;
    inviter.subscription.isActive = true;

    inviter.referralStats.earnedFreeDays += addDays;
  }

  await log.save();
  await inviter.save();
  return inviter.referralStats;
};
