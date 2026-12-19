# Deployment Guide

## Stack

| Layer | Platform |
|-------|----------|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| Files | Local uploads on Render disk (or Cloudinary later) |

## 1. MongoDB Atlas

1. Create a free cluster
2. Add a database user
3. Allow network access (or `0.0.0.0/0` for Render)
4. Copy the connection string into `MONGODB_URI`

## 2. Backend (Render)

1. New **Web Service** from this repo
2. Root directory: `server`
3. Build: `npm install && npm run build`
4. Start: `npm start`
5. Environment variables:

```
NODE_ENV=production
PORT=10000
CLIENT_URL=https://YOUR-VERCEL-APP.vercel.app
MONGODB_URI=mongodb+srv://...
USE_MEMORY_DB=false
JWT_ACCESS_SECRET=<long-random>
JWT_REFRESH_SECRET=<long-random>
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d
JWT_REFRESH_EXPIRES_REMEMBER=30d
SMTP_HOST=<smtp host>
SMTP_PORT=587
SMTP_USER=<smtp username>
SMTP_PASS=<smtp password or app password>
SMTP_FROM=Academic Tracker <your-verified-sender@example.com>
GEMINI_API_KEY=<key from https://aistudio.google.com/apikey>
# Optional; defaults to Google's current Flash model
# GEMINI_MODEL=gemini-flash-latest
```

   **GEMINI_API_KEY** powers the timetable assistant (Semesters page and each semester's
   Timetable page). Without it the rest of the app works and the assistant shows a setup note.

   **Email (recommended: Gmail API).** Sending through Brevo from a Gmail address is rejected by
   Gmail (DMARC), and Render's free plan blocks SMTP ports. The Gmail API sends over HTTPS instead:

```
EMAIL_FROM=Academic Tracker <your-gmail@gmail.com>
GMAIL_CLIENT_ID=<Desktop app OAuth client ID>
GMAIL_CLIENT_SECRET=<its secret>
GMAIL_REFRESH_TOKEN=<from "npm run gmail-auth">
```

   When these three GMAIL_* values are set they are used instead of the SMTP_* settings.
   Setup: in Google Cloud create a project, enable the Gmail API, set up the OAuth consent screen
   (External, add the scope gmail.send) and **publish it** (in "Testing" status refresh tokens expire
   after 7 days), then create an OAuth client of type *Desktop app*. Put its ID and secret in
   server/.env and run `npm run gmail-auth` once. Test with `npm run test-email -- you@example.com`.

   **Email is required in production.** Users must enter an emailed 6-digit code before they can
   log in, including existing accounts that never verified their email.

   - Render **free** web services block outbound ports 25, 465 and 587, so Gmail SMTP does not
     work there. Use a paid instance, or a provider that accepts SMTP on another port such as 2525.
   - Gmail (local or paid Render): `smtp.gmail.com`, port `587`, and a Google **App Password**
     as `SMTP_PASS`.

6. Note the public API URL (e.g. `https://academic-tracker-api.onrender.com`)

## 3. Frontend (Vercel)

1. Import the repo
2. Root directory: `client`
3. Framework: Vite
4. Build: `npm run build`
5. Output: `dist`
6. Env:

```
VITE_API_URL=https://YOUR-RENDER-API.onrender.com/api
```

## 4. CORS / cookies

- `CLIENT_URL` on the server must match the Vercel origin exactly
- Refresh cookies use `sameSite: none` + `secure` in production

## 5. Seed (optional)

Against Atlas (with `USE_MEMORY_DB=false`):

```bash
cd server
npm run seed
```

Demo login: `demo@academictracker.app` / `password123`

## 6. Cron notes

Render free tiers may sleep. Reminder + attendance prompt jobs run in-process via `node-cron` while the service is awake.
