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
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=Academic Tracker <noreply@yourdomain.com>
```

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
