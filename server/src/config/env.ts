import dotenv from 'dotenv';

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 5000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  clientUrl: required('CLIENT_URL', 'http://localhost:5173'),
  mongodbUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/academic-tracker'),
  useMemoryDb: process.env.USE_MEMORY_DB === 'true',
  jwtAccessSecret: required('JWT_ACCESS_SECRET', 'dev-access-secret-change-in-production-32'),
  jwtRefreshSecret: required('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-in-production-32'),
  jwtAccessExpires: process.env.JWT_ACCESS_EXPIRES ?? '15m',
  jwtRefreshExpires: process.env.JWT_REFRESH_EXPIRES ?? '7d',
  jwtRefreshExpiresRemember: process.env.JWT_REFRESH_EXPIRES_REMEMBER ?? '30d',
  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.SMTP_FROM ?? 'Academic Tracker <noreply@academictracker.app>',
  },
  // Gmail API sending (preferred when all three are set); see "npm run gmail-auth"
  gmail: {
    clientId: process.env.GMAIL_CLIENT_ID ?? '',
    clientSecret: process.env.GMAIL_CLIENT_SECRET ?? '',
    refreshToken: process.env.GMAIL_REFRESH_TOKEN ?? '',
  },
  /** The From header for every email. EMAIL_FROM wins; SMTP_FROM is kept for older setups. */
  emailFrom:
    process.env.EMAIL_FROM ??
    process.env.SMTP_FROM ??
    'Academic Tracker <noreply@academictracker.app>',
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? '',
    // The "latest" alias follows Google's current Flash model, so it keeps working
    // when older model versions are retired. Pin a version here if you prefer.
    model: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
  },
  isDev: (process.env.NODE_ENV ?? 'development') !== 'production',
};
