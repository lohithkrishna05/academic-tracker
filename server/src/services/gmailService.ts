import MailComposer from 'nodemailer/lib/mail-composer';
import { env } from '../config/env';

/**
 * Sends email through the Gmail API over HTTPS. Unlike SMTP this works on hosts that block
 * mail ports (such as Render's free plan), and because the message really is sent by the
 * Gmail account, Gmail's own DMARC checks pass.
 */

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

let cached: { token: string; expiresAt: number } | null = null;

export function isGmailApiConfigured() {
  return Boolean(env.gmail.clientId && env.gmail.clientSecret && env.gmail.refreshToken);
}

export class GmailApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly detail?: string
  ) {
    super(message);
    this.name = 'GmailApiError';
  }
}

async function getAccessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.gmail.clientId,
      client_secret: env.gmail.clientSecret,
      refresh_token: env.gmail.refreshToken,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!response.ok || !body.access_token) {
    cached = null;
    if (body.error === 'invalid_grant') {
      throw new GmailApiError(
        'Gmail refresh token was rejected (expired or revoked). Run "npm run gmail-auth" again and update GMAIL_REFRESH_TOKEN.',
        response.status,
        body.error_description
      );
    }
    if (body.error === 'invalid_client' || body.error === 'unauthorized_client') {
      throw new GmailApiError(
        'Gmail client ID or secret is wrong. Check GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET.',
        response.status,
        body.error_description
      );
    }
    throw new GmailApiError(
      `Could not get a Gmail access token (${body.error ?? response.status})`,
      response.status,
      body.error_description
    );
  }

  cached = { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return cached.token;
}

export function buildRawMessage(options: {
  from: string;
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    new MailComposer({
      from: options.from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    })
      .compile()
      .build((error, message) => (error ? reject(error) : resolve(message)));
  });
}

export async function sendWithGmailApi(options: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<{ id: string }> {
  const raw = await buildRawMessage({ from: env.emailFrom, ...options });
  const send = async (token: string) =>
    fetch(SEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: raw.toString('base64url') }),
      signal: AbortSignal.timeout(20_000),
    });

  let response = await send(await getAccessToken());
  if (response.status === 401) {
    // The cached token was revoked early: get a fresh one and retry once
    cached = null;
    response = await send(await getAccessToken());
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    let message = `Gmail API refused to send (HTTP ${response.status})`;
    if (response.status === 403 && /has not been used|disabled/i.test(detail)) {
      message = 'The Gmail API is not enabled in your Google Cloud project. Enable it and try again.';
    } else if (response.status === 403 && /insufficient/i.test(detail)) {
      message = 'The Gmail token lacks permission to send. Run "npm run gmail-auth" again.';
    } else if (response.status === 429) {
      message = 'Gmail sending limit reached. Try again later.';
    }
    throw new GmailApiError(message, response.status, detail.slice(0, 500));
  }

  const body = (await response.json()) as { id: string };
  return { id: body.id };
}
