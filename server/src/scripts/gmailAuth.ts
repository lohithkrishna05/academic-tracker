/**
 * One-time setup for sending email through the Gmail API.
 *   1. Put GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET (a "Desktop app" OAuth client) in .env
 *   2. Run: npm run gmail-auth
 *   3. Open the printed link, sign in as the sending Gmail account and allow access
 * The refresh token is then saved to .env as GMAIL_REFRESH_TOKEN.
 */
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { env } from '../config/env';

const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const ENV_PATH = path.join(process.cwd(), '.env');

function saveToEnv(key: string, value: string) {
  const line = `${key}=${value}`;
  const current = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  const next = pattern.test(current)
    ? current.replace(pattern, line)
    : `${current.replace(/\s*$/, '')}\n${line}\n`;
  fs.writeFileSync(ENV_PATH, next);
}

if (!env.gmail.clientId || !env.gmail.clientSecret) {
  console.log('Add GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET to server/.env first, then run this again.');
  process.exit(1);
}

const state = crypto.randomBytes(16).toString('hex');
const verifier = crypto.randomBytes(48).toString('base64url');
const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (url.pathname !== '/oauth2callback') {
    res.writeHead(404).end();
    return;
  }
  const finish = (status: number, message: string) => {
    res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<p style="font-family:sans-serif;font-size:18px">${message}</p>`);
  };

  if (url.searchParams.get('state') !== state) return finish(400, 'State mismatch. Run npm run gmail-auth again.');
  if (url.searchParams.get('error')) {
    finish(400, `Access was not granted (${url.searchParams.get('error')}). You can close this tab.`);
    console.log(`\nAccess was not granted: ${url.searchParams.get('error')}`);
    server.close();
    return;
  }

  const redirectUri = `http://127.0.0.1:${(server.address() as { port: number }).port}/oauth2callback`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: url.searchParams.get('code') ?? '',
      client_id: env.gmail.clientId,
      client_secret: env.gmail.clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  });
  const body = (await response.json()) as { refresh_token?: string; error?: string; error_description?: string };

  if (!body.refresh_token) {
    finish(500, 'Google did not return a refresh token. See the terminal.');
    console.log('\nNo refresh token received:', body.error ?? '', body.error_description ?? '');
    console.log('If you approved this app before, remove it at https://myaccount.google.com/permissions and run again.');
    server.close();
    return;
  }

  saveToEnv('GMAIL_REFRESH_TOKEN', body.refresh_token);
  finish(200, 'Done. Gmail is connected; you can close this tab and go back to the terminal.');
  console.log('\nSaved GMAIL_REFRESH_TOKEN to server/.env.');
  console.log('Next: npm run test-email -- your@email.com');
  console.log('For Render, copy the GMAIL_REFRESH_TOKEN line from .env into its Environment settings.');
  server.close();
});

server.listen(0, '127.0.0.1', () => {
  const port = (server.address() as { port: number }).port;
  const params = new URLSearchParams({
    client_id: env.gmail.clientId,
    redirect_uri: `http://127.0.0.1:${port}/oauth2callback`,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  console.log('Open this link in your browser and sign in with the Gmail account that should send the emails:\n');
  console.log(`https://accounts.google.com/o/oauth2/v2/auth?${params}\n`);
  console.log('Waiting for you to approve…');
});
