/**
 * Checks the SMTP settings in .env and, if you give an address, sends one test email.
 *   npm run test-email                 -> only checks the login
 *   npm run test-email -- you@mail.com -> checks the login and sends a test email
 */
import nodemailer from 'nodemailer';
import { env } from '../config/env';

const to = process.argv[2];

function explain(error: { code?: string; responseCode?: number; response?: string; message: string }) {
  const text = `${error.response ?? ''} ${error.message}`.toLowerCase();
  if (error.responseCode === 525 || text.includes('unauthorized ip')) {
    return 'Brevo is blocking the IP address you are sending from. In Brevo: your name (top right) > Settings > Security > Authorized IPs. Add this IP, or turn off blocking of unknown IPs for SMTP keys.';
  }
  if (error.code === 'EAUTH' || error.responseCode === 535) {
    return 'Login rejected. SMTP_USER must be the Brevo SMTP login (ends in @smtp-brevo.com) and SMTP_PASS an SMTP key (starts with xsmtpsib-), both from Brevo > SMTP & API > SMTP tab.';
  }
  if (['ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET', 'ESOCKET'].includes(error.code ?? '') || text.includes('timeout')) {
    return 'Could not connect. Your network may block this port: try SMTP_PORT=587 or 2525 (also try another network, e.g. a phone hotspot).';
  }
  if (error.code === 'EDNS' || text.includes('getaddrinfo')) {
    return 'Could not find the mail server. Check SMTP_HOST=smtp-relay.brevo.com and your internet connection.';
  }
  if (text.includes('sender') || text.includes('not valid') || text.includes('unauthorized')) {
    return 'Brevo refused the sender. Add and verify the SMTP_FROM address in Brevo > Senders, Domains & Dedicated IPs > Senders.';
  }
  if (text.includes('not activated') || text.includes('suspended') || text.includes('account')) {
    return 'Brevo has not activated sending on this account yet. Check the banner in the Brevo dashboard or contact Brevo support.';
  }
  return 'See the message from Brevo above.';
}

async function testGmailApi() {
  const { sendWithGmailApi } = await import('../services/gmailService');
  console.log('Sending with: Gmail API');
  console.log(`From: ${env.emailFrom}\n`);
  if (!to) {
    console.log('Give an address to send a test email: npm run test-email -- your@email.com');
    return;
  }
  try {
    const { id } = await sendWithGmailApi({
      to,
      subject: 'Academic Tracker test email',
      text: 'If you can read this, email sending works. Your verification code would arrive like this.',
      html: '<p>If you can read this, email sending works. Your verification code would arrive like this.</p>',
    });
    console.log(`OK: Gmail sent the email (message id ${id}).`);
    console.log("Check the inbox and spam folder. It also appears in the sending account's Sent folder.");
  } catch (e) {
    const error = e as { message: string; detail?: string };
    console.log(`FAILED: ${error.message}`);
    if (error.detail) console.log(`Details from Google: ${error.detail}`);
    process.exit(1);
  }
}

(async () => {
  const { emailProvider } = await import('../services/emailService');
  if (emailProvider() === 'gmail-api') {
    await testGmailApi();
    return;
  }
  console.log('Sending with: SMTP');
  console.log(`Host: ${env.smtp.host || '(missing)'}  Port: ${env.smtp.port}`);
  console.log(`User: ${env.smtp.user ? env.smtp.user.replace(/^(.{4}).*(@.*)$/, '$1…$2') : '(missing)'}`);
  console.log(`Key:  ${env.smtp.pass ? `${env.smtp.pass.slice(0, 9)}… (${env.smtp.pass.length} chars)` : '(missing)'}`);
  console.log(`From: ${env.emailFrom}\n`);

  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    console.log('FAIL: SMTP_HOST, SMTP_USER and SMTP_PASS must all be set in server/.env');
    process.exit(1);
  }

  const transport = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
  });

  try {
    await transport.verify();
    console.log('Step 1 OK: connected and logged in to Brevo.');
  } catch (e) {
    const error = e as { code?: string; responseCode?: number; response?: string; message: string };
    console.log(`Step 1 FAILED: ${error.response ?? error.message}`);
    console.log(`What it means: ${explain(error)}`);
    process.exit(1);
  }

  if (!to) {
    console.log('\nTo also send a test email: npm run test-email -- your@email.com');
    return;
  }

  try {
    const info = await transport.sendMail({
      from: env.emailFrom,
      to,
      subject: 'Academic Tracker test email',
      text: 'If you can read this, email sending works. Your verification code would arrive like this.',
    });
    console.log(`Step 2 OK: Brevo accepted the email (${info.response}).`);
    console.log('Check the inbox AND spam folder. If it never arrives, open Brevo > Transactional > Logs to see what happened to it.');
  } catch (e) {
    const error = e as { code?: string; responseCode?: number; response?: string; message: string };
    console.log(`Step 2 FAILED: ${error.response ?? error.message}`);
    console.log(`What it means: ${explain(error)}`);
    process.exit(1);
  }
})();
