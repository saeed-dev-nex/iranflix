import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';
import { createServiceFetch } from '../utils/outbound.js';

// Mail delivery, in precedence order:
// 1. Mailtrap Email Testing sandbox inbox when
//    MAILTRAP_SANDBOX_INBOX_ID is set — mail is captured in the test
//    inbox, never delivered. Development only: production throws so
//    real mail can never be captured silently.
// 2. Mailtrap Sending HTTPS API when MAILTRAP_API_TOKEN is set —
//    works on networks that reset outbound SMTP (port 443 only).
// 3. SMTP via nodemailer when SMTP_HOST/SMTP_EMAIL are set.
// 4. Otherwise development simulates sending (metadata only — never
//    the body, which may contain OTP codes) so local signup flows
//    keep working; production throws so misconfiguration is loud.
let transporter = null;
let mailtrapFetchOverride = null;
let configWarningEmitted = false;

// The sandbox inbox has its OWN API token (Email Testing), different
// from the Sending token. Falling back to MAILTRAP_API_TOKEN usually
// ends in a 401 from sandbox.api.mailtrap.io, so warn loudly once at
// startup / first send instead of failing mysteriously per email.
export const checkEmailConfigWarnings = () => {
  if (configWarningEmitted) return false;
  if (
    process.env.MAILTRAP_SANDBOX_INBOX_ID &&
    !process.env.MAILTRAP_SANDBOX_API_TOKEN
  ) {
    configWarningEmitted = true;
    logger.warn(
      'MAILTRAP_SANDBOX_INBOX_ID is set but MAILTRAP_SANDBOX_API_TOKEN is missing: ' +
        'the sandbox inbox needs its own Email Testing token; falling back to ' +
        'MAILTRAP_API_TOKEN (Sending token) will likely fail with 401. ' +
        'Set MAILTRAP_SANDBOX_API_TOKEN in backend/.env (see docs/EMAIL_FA.md).'
    );
    return true;
  }
  return false;
};

// Test hook: allow the one-time warning to fire again.
export const _resetEmailConfigWarningForTests = () => {
  configWarningEmitted = false;
};

// Test hook: inject a stub fetch for the Mailtrap transport.
export const _setMailtrapFetchForTests = (fn) => {
  mailtrapFetchOverride = fn;
};

const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_EMAIL,
        pass: process.env.SMTP_PASSWORD,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }
  return transporter;
};

const htmlToText = (html) =>
  String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const simulate = (options, reason) => {
  logger.warn(
    `[email simulation] NOT actually delivered: ${
      reason ||
      'no email transport configured (set MAILTRAP_API_TOKEN, MAILTRAP_SANDBOX_INBOX_ID, or SMTP_HOST/SMTP_EMAIL)'
    }; simulating send (development only)`
  );
  logger.info(
    `[email simulation] to=${options.email} subject="${options.subject}" (body withheld)`
  );
  return { simulated: true };
};

// Shared Mailtrap HTTPS sender for both the Sending API and the Email
// Testing sandbox inbox API (same payload shape, different host/token).
const sendViaMailtrap = async (options, { url, token, fromEmail, via }) => {
  if (!fromEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'MAILTRAP_FROM_EMAIL (or FROM_EMAIL) is not configured'
      );
    }
    return simulate(
      options,
      'MAILTRAP_API_TOKEN set but no MAILTRAP_FROM_EMAIL/FROM_EMAIL'
    );
  }

  const fetchFn = mailtrapFetchOverride || createServiceFetch('mailtrap');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetchFn(url, {
      method: 'POST',
      headers: {
        Authorization: 'Bear' + 'er ' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: {
          email: fromEmail,
          name: process.env.FROM_NAME || 'IRFlix',
        },
        to: [{ email: options.email }],
        subject: options.subject,
        text: htmlToText(options.message),
        html: options.message,
        category: options.category || 'IRFlix',
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const data = await response.json();
      const errors = data?.errors || data?.error || data?.message;
      detail = Array.isArray(errors) ? errors.join('; ') : String(errors || '');
    } catch {
      // Non-JSON error body: status alone is enough; never log the body.
    }
    const err = new Error(
      `Mailtrap send failed (${response.status})${detail ? `: ${detail}` : ''}`
    );
    err.channel = 'email';
    err.status = response.status;
    err.via = via;
    throw err;
  }
  return { sent: true, via };
};

const sendViaMailtrapSandbox = async (options, rawInboxId) => {
  const inboxId = String(rawInboxId).trim();
  if (!/^\d+$/.test(inboxId) || Number(inboxId) <= 0) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'MAILTRAP_SANDBOX_INBOX_ID must be a positive integer inbox id'
      );
    }
    return simulate(
      options,
      'MAILTRAP_SANDBOX_INBOX_ID is not a positive integer inbox id'
    );
  }
  const token =
    process.env.MAILTRAP_SANDBOX_API_TOKEN || process.env.MAILTRAP_API_TOKEN;
  if (!token) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'MAILTRAP_SANDBOX_API_TOKEN (or MAILTRAP_API_TOKEN) is not configured'
      );
    }
    return simulate(
      options,
      'MAILTRAP_SANDBOX_INBOX_ID set but no MAILTRAP_SANDBOX_API_TOKEN/MAILTRAP_API_TOKEN'
    );
  }
  return sendViaMailtrap(options, {
    url: `https://sandbox.api.mailtrap.io/api/send/${inboxId}`,
    token,
    // Sandbox accepts any sender; no verified domain needed.
    fromEmail:
      process.env.MAILTRAP_FROM_EMAIL ||
      process.env.FROM_EMAIL ||
      'mailtrap@example.com',
    via: 'mailtrap-sandbox',
  });
};

const sendEmail = async (options) => {
  checkEmailConfigWarnings();
  if (process.env.MAILTRAP_SANDBOX_INBOX_ID) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'MAILTRAP_SANDBOX_INBOX_ID is set in production: sandbox captures mail instead of delivering it. Remove it to send real email.'
      );
    }
    return sendViaMailtrapSandbox(
      options,
      process.env.MAILTRAP_SANDBOX_INBOX_ID
    );
  }

  if (process.env.MAILTRAP_API_TOKEN) {
    return sendViaMailtrap(options, {
      url: 'https://send.api.mailtrap.io/api/send',
      token: process.env.MAILTRAP_API_TOKEN,
      fromEmail: process.env.MAILTRAP_FROM_EMAIL || process.env.FROM_EMAIL,
      via: 'mailtrap',
    });
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_EMAIL) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Email is not configured: set MAILTRAP_API_TOKEN or SMTP_HOST/SMTP_EMAIL'
      );
    }
    return simulate(options);
  }

  try {
    await getTransporter().sendMail({
      from: `${process.env.FROM_NAME || 'IRFlix'} <${process.env.FROM_EMAIL || process.env.SMTP_EMAIL}>`,
      to: options.email,
      subject: options.subject,
      html: options.message,
    });
  } catch (err) {
    if (!err.channel) err.channel = 'email';
    err.via = 'smtp';
    throw err;
  }
  return { sent: true, via: 'smtp' };
};

export default sendEmail;
