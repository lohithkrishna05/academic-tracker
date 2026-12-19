import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { isGmailApiConfigured, sendWithGmailApi } from './gmailService';

function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

/** Which way email goes out: the Gmail API if configured, else SMTP, else the dev console. */
export function emailProvider(): 'gmail-api' | 'smtp' | 'none' {
  if (isGmailApiConfigured()) return 'gmail-api';
  if (isSmtpConfigured()) return 'smtp';
  return 'none';
}

function createTransport() {
  if (!isSmtpConfigured()) {
    return null;
  }

  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
    // Fail fast instead of hanging the request when the SMTP port is unreachable
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<void> {
  if (isGmailApiConfigured()) {
    await sendWithGmailApi(options);
    return;
  }

  const transport = createTransport();

  if (!transport) {
    console.log('[email:dev-fallback]', {
      to: options.to,
      subject: options.subject,
      text: options.text ?? options.html,
    });
    return;
  }

  await transport.sendMail({
    from: env.emailFrom,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });
}

export async function sendVerificationOtpEmail(email: string, otp: string, expiresMinutes: number) {
  // The dev fallback prints the message, which must never put a live code in production logs.
  if (!env.isDev && emailProvider() === 'none') {
    throw new Error(
      'Email is not configured: set GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_REFRESH_TOKEN (or the SMTP_* settings)'
    );
  }

  await sendEmail({
    to: email,
    subject: 'Your Academic Tracker verification code',
    text: `Your verification code is ${otp}. It expires in ${expiresMinutes} minutes. If you did not create an account, ignore this email.`,
    html: `<p>Welcome to Academic Tracker.</p><p>Your verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>It expires in ${expiresMinutes} minutes. If you did not create an account, ignore this email.</p>`,
  });
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const url = `${env.clientUrl}/reset-password?token=${token}`;
  await sendEmail({
    to: email,
    subject: 'Reset your Academic Tracker password',
    text: `Reset your password: ${url}`,
    html: `<p>Password reset requested.</p><p><a href="${url}">Reset password</a></p><p>Or open: ${url}</p><p>This link expires in 1 hour.</p>`,
  });
}
