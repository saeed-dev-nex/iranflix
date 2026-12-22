import crypto from 'crypto';
import logger from '../utils/logger.js';
import { createServiceFetch } from '../utils/outbound.js';
import { normalizePhone } from '../utils/phone.js';
import { issueOtp } from '../utils/otp.js';

// Bale (بله) bot integration: OTP delivery + account linking.
//
// A Bale bot cannot message a user first, so linking is user-initiated:
// the site issues a short-lived link token, the user opens
// https://ble.ir/<bot>?start=<token>, the bot receives "/start <token>"
// and binds that chat to the account. After binding, the bot asks the
// user to share their contact (request_contact) to verify the phone
// number; only then can the phone number be used for OTP login.
//
// Updates arrive either by long-polling getUpdates (default, works
// behind NAT / on localhost) or via POST /api/bale/webhook.
// The bot token lives in the API URL path, so it must never be logged:
// every error leaving this module is scrubbed of the token first.

export const BALE_LINK_TOKEN_TTL_MINUTES = 15;

let baleFetchOverride = null;
// Test hook: inject a stub fetch for the Bale API transport.
export const _setBaleFetchForTests = (fn) => {
  baleFetchOverride = fn;
};

export const isBaleConfigured = () => Boolean(process.env.BALE_BOT_TOKEN);

/** Linking additionally needs the bot username to build the deep link. */
export const isBaleLinkConfigured = () =>
  Boolean(
    process.env.BALE_BOT_TOKEN &&
      (process.env.BALE_BOT_USERNAME || '').replace(/^@/, '')
  );

/** Persian OTP message sent in Bale (shared by otpDelivery + this file). */
export const baleOtpText = (code, purposeLabel = 'کد تایید') =>
  `🔐 ${purposeLabel} IRFLIX شما:\n\n${code}\n\nاین کد ۱۰ دقیقه معتبر است. اگر شما درخواست نداده‌اید، این پیام را نادیده بگیرید و کد را با کسی به اشتراک نگذارید.`;

const scrubToken = (text) => {
  const token = process.env.BALE_BOT_TOKEN;
  let out = String(text ?? '');
  if (token) out = out.split(token).join('<redacted>');
  // Belt and braces: mask any /bot<something>/ path segment.
  return out.replace(/\/bot[^/\s"']+/g, '/bot<redacted>');
};

const notConfiguredError = () => {
  const err = new Error(
    'Bale bot is not configured: set BALE_BOT_TOKEN (and BALE_BOT_USERNAME) in backend/.env'
  );
  err.code = 'BALE_NOT_CONFIGURED';
  err.channel = 'bale';
  return err;
};

/**
 * Low-level Bale Bot API call. Returns the parsed `result`.
 * Throws a sanitized Error (err.channel='bale', err.status when known).
 */
export const baleApiCall = async (method, payload = {}, deps = {}) => {
  const token = process.env.BALE_BOT_TOKEN;
  if (!token) throw notConfiguredError();
  const fetchFn = deps.fetchFn || baleFetchOverride || createServiceFetch('bale');
  let response;
  try {
    response = await fetchFn(`https://tapi.bale.ai/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: deps.signal,
    });
  } catch (err) {
    const wrapped = new Error(
      `Bale API ${method} request failed: ${scrubToken(err.message)}`
    );
    wrapped.channel = 'bale';
    throw wrapped;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) {
    const err = new Error(
      `Bale API ${method} failed (${response.status})${
        data.description ? `: ${scrubToken(data.description)}` : ''
      }`
    );
    err.channel = 'bale';
    err.status = response.status;
    throw err;
  }
  return data.result;
};

export const sendBaleMessage = (chatId, text, extra = {}, deps = {}) =>
  baleApiCall(
    'sendMessage',
    { chat_id: chatId, text, ...extra },
    deps
  );

// --- Link tokens -----------------------------------------------------
// Random, single-use, 15-minute tokens; only an HMAC hash is stored.

export const hashBaleLinkToken = (token) => {
  const key = process.env.OTP_SECRET || process.env.JWT_SECRET;
  return key
    ? crypto.createHmac('sha256', key).update(`bale-link:${token}`).digest('hex')
    : crypto.createHash('sha256').update(`bale-link:${token}`).digest('hex');
};

/**
 * Issue a link token on a user document (caller saves). Returns the
 * plaintext token + deep link; the document only keeps the hash.
 */
export const issueBaleLinkToken = (user, now = Date.now()) => {
  const username = (process.env.BALE_BOT_USERNAME || '').replace(/^@/, '');
  if (!process.env.BALE_BOT_TOKEN || !username) throw notConfiguredError();
  // base64url: only [A-Za-z0-9_-], safe as a Bale /start parameter.
  const token = crypto.randomBytes(24).toString('base64url');
  user.baleLinkTokenHash = hashBaleLinkToken(token);
  user.baleLinkTokenExpire = new Date(
    now + BALE_LINK_TOKEN_TTL_MINUTES * 60 * 1000
  );
  return {
    token,
    deepLink: `https://ble.ir/${username}?start=${token}`,
    expiresInMinutes: BALE_LINK_TOKEN_TTL_MINUTES,
  };
};

/** Pure check used by the update handler (and tests). */
export const isBaleLinkTokenValid = (user, token, now = Date.now()) => {
  if (!user?.baleLinkTokenHash || !user?.baleLinkTokenExpire || !token) {
    return false;
  }
  if (new Date(user.baleLinkTokenExpire).getTime() < now) return false;
  const candidate = Buffer.from(hashBaleLinkToken(String(token)), 'hex');
  const stored = Buffer.from(user.baleLinkTokenHash, 'hex');
  return (
    candidate.length === stored.length &&
    crypto.timingSafeEqual(candidate, stored)
  );
};

// --- Update handling (shared by polling and webhook) -----------------

const MSG = {
  welcome:
    'سلام! برای اتصال حساب بله به IRFLIX، از داخل سایت روی «اتصال به بله» بزنید و با همان لینک وارد ربات شوید.',
  invalidToken:
    'این لینک اتصال نامعتبر یا منقضی شده است. لطفا از داخل سایت یک لینک اتصال تازه بگیرید و دوباره تلاش کنید.',
  chatBoundElsewhere:
    'این حساب بله قبلا به یک حساب کاربری دیگر در IRFLIX متصل شده است و نمی‌تواند به حساب دیگری وصل شود. ابتدا از حساب قبلی، اتصال بله را قطع کنید.',
  linked:
    'حساب بله شما با موفقیت به IRFLIX متصل شد. ✅\nبرای تایید شماره موبایل و فعال شدن ورود با کد پیامکی بله، لطفا با دکمه زیر شماره‌تان را به اشتراک بگذارید:',
  sharePhoneButton: '📱 اشتراک‌گذاری شماره موبایل',
  notLinked:
    'این حساب بله هنوز به هیچ حسابی در IRFLIX متصل نیست. ابتدا از داخل سایت روی «اتصال به بله» بزنید.',
  phoneMismatch:
    'شماره به اشتراک گذاشته‌شده با شماره ثبت‌شده در حساب شما یکسان نیست و تایید نشد. اگر شماره‌تان عوض شده، اول آن را در پروفایل سایت اصلاح کنید و بعد دوباره تلاش کنید.',
  phoneInvalid:
    'شماره موبایل معتبری دریافت نشد. لطفا با دکمه اشتراک‌گذاری شماره دوباره تلاش کنید.',
  notOwnContact:
    'لطفا فقط شماره موبایل خودتان را با دکمه اشتراک‌گذاری ارسال کنید.',
  phoneVerified:
    'شماره موبایل شما تایید شد. ✅ از این پس کدهای تایید IRFLIX در همین گفتگو برایتان ارسال می‌شوند.',
  linkedPending:
    'حساب بله شما با موفقیت به IRFLIX متصل شد. ✅\nبرای تایید شماره موبایل و دریافت کد فعال‌سازی حساب در همین گفتگو، لطفا با دکمه زیر شماره‌تان را به اشتراک بگذارید:',
  verificationCooldown:
    'شماره موبایل شما تایید شد. ✅\nیک کد فعال‌سازی به‌تازگی برای حساب شما صادر شده و هنوز معتبر است. اگر آن را دریافت نکرده‌اید، کمی صبر کنید و در صفحه تایید سایت روی «ارسال مجدد کد» بزنید تا کد تازه در همین گفتگو ارسال شود.',
};

const contactKeyboard = {
  reply_markup: {
    keyboard: [[{ text: MSG.sharePhoneButton, request_contact: true }]],
    one_time_keyboard: true,
    resize_keyboard: true,
  },
};
const removeKeyboard = { reply_markup: { remove_keyboard: true } };

const loadUserModel = async () =>
  (await import('../../modules/auth/user.model.js')).default;

/**
 * Handle one Bale update. deps may inject { User, send } for tests.
 * Never throws for malformed updates; replies in Persian where useful.
 */
export const handleBaleUpdate = async (update, deps = {}) => {
  const message = update?.message;
  const chatId = message?.chat?.id;
  if (!message || chatId === undefined || chatId === null) return;
  const send =
    deps.send || ((text, extra) => sendBaleMessage(chatId, text, extra));
  const User = deps.User || (await loadUserModel());
  const chatIdStr = String(chatId);

  // Contact share: verify / set the phone number of the linked account.
  if (message.contact) {
    const user = await User.findOne({ baleChatId: chatIdStr }).select(
      '+baleChatId +otpCodes'
    );
    if (!user) return send(MSG.notLinked);
    const contact = message.contact;
    // The shared contact must be the sender's own number, not a
    // forwarded contact card of somebody else.
    const senderId = message.from?.id;
    if (
      contact.user_id !== undefined &&
      senderId !== undefined &&
      String(contact.user_id) !== String(senderId)
    ) {
      return send(MSG.notOwnContact, contactKeyboard);
    }
    const phone = normalizePhone(contact.phone_number);
    if (!phone) return send(MSG.phoneInvalid, contactKeyboard);
    if (user.phoneNumber && normalizePhone(user.phoneNumber) !== phone) {
      return send(MSG.phoneMismatch, removeKeyboard);
    }
    user.phoneNumber = phone;
    user.phoneVerified = true;
    // Pending account (linked from the verification page QR modal):
    // immediately send a fresh verification code in Bale so the user
    // can activate without email. The 60s OTP cooldown still applies;
    // when it does, the previous code stays valid and resend from the
    // site will deliver here now that the account is linked.
    if (user.status === 'pending') {
      const issue = deps.issueOtp || issueOtp;
      const code = issue(user, 'verification');
      await user.save({ validateBeforeSave: false });
      if (!code) return send(MSG.verificationCooldown, removeKeyboard);
      return send(
        `${MSG.phoneVerified}\n\n${baleOtpText(code, 'کد فعال‌سازی حساب')}\n\nاین کد را در صفحه تایید سایت وارد کنید تا حساب شما فعال شود.`,
        removeKeyboard
      );
    }
    await user.save({ validateBeforeSave: false });
    return send(MSG.phoneVerified, removeKeyboard);
  }

  const text = typeof message.text === 'string' ? message.text.trim() : '';
  const startMatch = text.match(/^\/start(?:@\S+)?(?:\s+(\S+))?$/);
  if (startMatch) {
    const token = startMatch[1];
    if (!token) return send(MSG.welcome);
    const user = await User.findOne({
      baleLinkTokenHash: hashBaleLinkToken(token),
    }).select('+baleLinkTokenHash +baleLinkTokenExpire +baleChatId');
    if (!user || !isBaleLinkTokenValid(user, token)) {
      return send(MSG.invalidToken);
    }
    const boundElsewhere = await User.findOne({
      baleChatId: chatIdStr,
      _id: { $ne: user._id },
    }).select('+baleChatId');
    if (boundElsewhere) return send(MSG.chatBoundElsewhere);
    user.baleChatId = chatIdStr;
    user.baleLinkedAt = new Date();
    // Single-use: the token dies the moment it binds.
    user.baleLinkTokenHash = undefined;
    user.baleLinkTokenExpire = undefined;
    try {
      await user.save({ validateBeforeSave: false });
    } catch (err) {
      // Unique-index race: another account grabbed this chat first.
      if (err && err.code === 11000) return send(MSG.chatBoundElsewhere);
      throw err;
    }
    return send(
      user.status === 'pending' ? MSG.linkedPending : MSG.linked,
      contactKeyboard
    );
  }
  // Any other message: gentle pointer, no state change.
  return send(MSG.welcome);
};

// --- Long polling ------------------------------------------------------

let polling = null;

/**
 * Start the getUpdates long-polling loop. No-op (returns null) when no
 * bot token is set or BALE_POLLING=false (webhook mode). Never crashes
 * the process: errors back off exponentially up to 60s.
 * Returns a stop function.
 */
export const startBalePolling = (deps = {}) => {
  if (polling) return polling.stop;
  if (!process.env.BALE_BOT_TOKEN) return null;
  if (String(process.env.BALE_POLLING || '').toLowerCase() === 'false') {
    return null;
  }
  const handle = deps.handleUpdate || handleBaleUpdate;
  let stopped = false;
  let offset = 0;
  let backoffMs = 1000;

  const loop = async () => {
    logger.info('Bale bot polling started (getUpdates)');
    while (!stopped) {
      try {
        const updates = await baleApiCall(
          'getUpdates',
          { offset, timeout: 20, allowed_updates: ['message'] },
          deps
        );
        backoffMs = 1000;
        for (const update of Array.isArray(updates) ? updates : []) {
          if (typeof update.update_id === 'number') {
            offset = Math.max(offset, update.update_id + 1);
          }
          try {
            await handle(update, deps);
          } catch (err) {
            logger.error('Bale update handling failed', {
              channel: 'bale',
              error: scrubToken(err.message),
            });
          }
        }
      } catch (err) {
        if (stopped) break;
        logger.warn('Bale polling error; backing off', {
          channel: 'bale',
          status: err.status,
          backoffMs,
          error: scrubToken(err.message),
        });
        await new Promise((r) => setTimeout(r, backoffMs));
        backoffMs = Math.min(backoffMs * 2, 60000);
      }
    }
  };
  loop().catch((err) =>
    logger.error('Bale polling loop exited', {
      channel: 'bale',
      error: scrubToken(err.message),
    })
  );

  const stop = () => {
    stopped = true;
    polling = null;
  };
  polling = { stop };
  return stop;
};

export default sendBaleMessage;
