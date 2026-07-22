import nodemailer from 'nodemailer';
import { env } from '../config/env';

function createTransport() {
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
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
  });
}

export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<void> {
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
    from: env.smtp.from,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });
}

export async function sendVerificationEmail(email: string, token: string) {
  const url = `${env.clientUrl}/verify-email?token=${token}`;
  await sendEmail({
    to: email,
    subject: 'Verify your Academic Tracker email',
    text: `Verify your email: ${url}`,
    html: `<p>Welcome to Academic Tracker.</p><p><a href="${url}">Verify your email</a></p><p>Or open: ${url}</p>`,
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
