import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';
import { createServiceFetch } from '../utils/outbound.js';

// Mail delivery, in precedence order:
// 1. Mailtrap HTTPS API when MAILTRAP_API_TOKEN is set — works on
//    networks that reset outbound SMTP (only port 443 needed).
// 2. SMTP via nodemailer when SMTP_HOST/SMTP_EMAIL are set.
// 3. Otherwise development simulates sending (metadata only — never
//    the body, which may contain OTP codes) so local signup flows
//    keep working; production throws so misconfiguration is loud.
let transporter = null;
let mailtrapFetchOverride = null;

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

const sendViaMailtrap = async (options) => {
  const fromEmail = process.env.MAILTRAP_FROM_EMAIL || process.env.FROM_EMAIL;
  if (!fromEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'MAILTRAP_FROM_EMAIL (or FROM_EMAIL) is not configured'
      );
    }
    logger.warn(
      '[email simulation] MAILTRAP_API_TOKEN set but no MAILTRAP_FROM_EMAIL/FROM_EMAIL; simulating send'
    );
    logger.info(
      `[email simulation] to=${options.email} subject="${options.subject}" (body withheld)`
    );
    return { simulated: true };
  }

  const fetchFn = mailtrapFetchOverride || createServiceFetch('mailtrap');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetchFn('https://send.api.mailtrap.io/api/send', {
      method: 'POST',
      headers: {
        Authorization: 'Bear' + 'er ' + process.env.MAILTRAP_API_TOKEN,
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
    throw new Error(
      `Mailtrap send failed (${response.status})${detail ? `: ${detail}` : ''}`
    );
  }
  return { sent: true, via: 'mailtrap' };
};

const sendEmail = async (options) => {
  if (process.env.MAILTRAP_API_TOKEN) {
    return sendViaMailtrap(options);
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_EMAIL) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Email is not configured: set MAILTRAP_API_TOKEN or SMTP_HOST/SMTP_EMAIL'
      );
    }
    logger.info(
      `[email simulation] to=${options.email} subject="${options.subject}" (body withheld)`
    );
    return { simulated: true };
  }

  await getTransporter().sendMail({
    from: `${process.env.FROM_NAME || 'IRFlix'} <${process.env.FROM_EMAIL || process.env.SMTP_EMAIL}>`,
    to: options.email,
    subject: options.subject,
    html: options.message,
  });
  return { sent: true, via: 'smtp' };
};

export default sendEmail;
