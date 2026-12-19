# Academic Tracker

Personal Academic & Placement Management System — React + Express + MongoDB.

## Structure

```
tracker/
├── client/     # React 19 + Vite + Tailwind
├── server/     # Node.js + Express + MongoDB
├── DEPLOY.md
└── README.md
```

## Prerequisites

- Node.js 20+
- MongoDB Atlas **or** local memory DB (`USE_MEMORY_DB=true`)

## Setup

### Server

```bash
cd server
cp .env.example .env
npm install
npm run dev
```

API: `http://localhost:5000` · Health: `GET /api/health`

### Client

```bash
cd client
cp .env.example .env
npm install
npm run dev
```
n
App: `http://localhost:5173`

### Seed demo data

```bash
cd server
npm run seed
```

Login: `demo@academictracker.app` / `password123`

## Features (MVP)

- Auth (JWT + refresh, email OTP verification, reset password, profile). Without SMTP in development, the OTP is printed in the server console
- Signup collects year, branch and roll number (editable in Profile)
- Semesters & courses, plus a **timetable assistant**: upload a timetable image/PDF/CSV, review the
  subjects it finds, and they are added to the semester and its attendance timetable
  (needs `GEMINI_API_KEY` in `server/.env`)
- Friends: search classmates by name, roll number or exact email; send, accept, decline and remove
  connections. Friends see name, year, branch and roll number only
- Branch Prep: prep subjects suggested for your branch, fully editable
- Assignments & exams
- **Smart Attendance** (timetable versions, today prompts, insights, calendar)
- Placement pipeline
- Dashboard + calendar + analytics + global search
- In-app + email notifications (cron)
- Dark / light theme + mobile nav

## Smart Attendance quick test

1. Create a semester and courses
2. Open **Timetable** on the semester → add weekly rows → create v1
3. Open **Attendance** → mark today’s classes (conducted / attended)
4. Open a course → **Attendance** tab for % , risk, calendar, trend, extra class

## Deploy

See [DEPLOY.md](./DEPLOY.md) for Vercel + Render + Atlas.

## Phase status

| Phase | Status |
|-------|--------|
| 0 Scaffold | Done |
| 1 Auth + shell + theme | Done |
| 2 Semesters & Courses | Done |
| 3 Assignments + Smart Attendance | Done |
| 4 Dashboard | Done |
| 5 Calendar + Exams | Done |
| 6 Placement | Done |
| 7 Core Subjects | Done |
| 8 Notifications | Done |
| 9 Analytics + Search | Done |
| 10 Polish + seed + deploy docs | Done |
