/**
 * Free OTP email dispatcher using Nodemailer.
 * Uses SMTP_* env vars (e.g. Gmail App Password or Brevo free tier) when set;
 * otherwise returns `{ delivered: false, previewOtp }` in non-production for seamless testing.
 */
const nodemailer = require('nodemailer');

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

async function sendOtpEmail({ to, fullName, otp }) {
  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[SafeGuard OTP Fallback] Email: ${to} | Code: ${otp}`);
    }
    return {
      delivered: false,
      previewOtp: process.env.NODE_ENV === 'production' ? undefined : otp,
    };
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: 'SafeGuard Password Reset Verification Code',
    text: `Hello ${fullName || 'SafeGuard User'},\n\nYour 6-digit password reset code is: ${otp}\n\nThis code expires in 10 minutes. If you did not request this, ignore this email.\n\n— SafeGuard Security`,
  });

  return { delivered: true };
}

module.exports = { isSmtpConfigured, sendOtpEmail };
