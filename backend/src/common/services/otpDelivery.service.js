import sendEmail from './email.service.js';
import { sendBaleMessage } from './bale.service.js';
import { getOtpTemplate } from '../utils/emailTemplates.js';
import logger from '../utils/logger.js';

// Channel-aware OTP delivery: Bale when the account is linked (the bot
// can only message users who linked first), email otherwise. An
// explicit channel override wins, except 'bale' on an unlinked account
// falls back to email so the code still arrives somewhere.
//
// Callers must load the user with .select('+baleChatId') for the Bale
// channel to be visible here.
//
// Returns { delivered: true, channel: 'bale'|'email', simulated? }.
// On failure throws with err.channel / err.status set and logs a
// structured line (never the code itself).

export const chooseOtpChannel = (user, override) => {
  if (override === 'email') return 'email';
  if (override === 'bale') return user?.baleChatId ? 'bale' : 'email';
  return user?.baleChatId ? 'bale' : 'email';
};

export const baleOtpText = (code, purposeLabel = 'کد تایید') =>
  `🔐 ${purposeLabel} IRFLIX شما:\n\n${code}\n\nاین کد ۱۰ دقیقه معتبر است. اگر شما درخواست نداده‌اید، این پیام را نادیده بگیرید و کد را با کسی به اشتراک نگذارید.`;

export const deliverOtp = async (
  user,
  code,
  { channel, subject = 'کد تایید IRFLIX', purposeLabel } = {},
  deps = {}
) => {
  const chosen = chooseOtpChannel(user, channel);
  const sendBale = deps.sendBaleMessage || sendBaleMessage;
  const sendMail = deps.sendEmail || sendEmail;
  try {
    if (chosen === 'bale') {
      await sendBale(user.baleChatId, baleOtpText(code, purposeLabel));
      return { delivered: true, channel: 'bale' };
    }
    const result = await sendMail({
      email: user.email,
      subject,
      message: getOtpTemplate(code),
    });
    return {
      delivered: true,
      channel: 'email',
      simulated: Boolean(result?.simulated),
    };
  } catch (err) {
    if (!err.channel) err.channel = chosen;
    logger.error('OTP delivery failed', {
      channel: err.channel,
      status: err.status,
      error: err.message,
    });
    throw err;
  }
};

export default deliverOtp;
