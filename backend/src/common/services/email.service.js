import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';

// Mail delivery. Without SMTP configured, development simulates sending
// (metadata only — never the body, which may contain OTP codes) so local
// signup flows keep working; production throws so misconfiguration is loud.
let transporter = null;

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

const sendEmail = async (options) => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_EMAIL) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP is not configured');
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
};

export default sendEmail;
