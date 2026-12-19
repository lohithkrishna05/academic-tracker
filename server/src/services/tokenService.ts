import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Response } from 'express';
import { env } from '../config/env';
import { Types } from 'mongoose';

export interface TokenPayload {
  userId: string;
  type: 'access' | 'refresh';
}

export function signAccessToken(userId: string | Types.ObjectId): string {
  const payload: TokenPayload = { userId: String(userId), type: 'access' };
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpires,
  } as SignOptions);
}

export function signRefreshToken(
  userId: string | Types.ObjectId,
  rememberMe = false
): string {
  const payload: TokenPayload = { userId: String(userId), type: 'refresh' };
  return jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn: rememberMe ? env.jwtRefreshExpiresRemember : env.jwtRefreshExpires,
  } as SignOptions);
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwtAccessSecret) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwtRefreshSecret) as TokenPayload;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createRandomToken(): { raw: string; hashed: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hashed: hashToken(raw) };
}

export function createOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * Keyed hash: a 6-digit code has only a million values, so a plain digest could be
 * reversed instantly from a leaked database. Binding to the user prevents hash reuse.
 */
export function hashOtp(userId: string | Types.ObjectId, otp: string): string {
  return crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(`email-otp:${String(userId)}:${otp}`)
    .digest('hex');
}

export function otpMatches(userId: string | Types.ObjectId, otp: string, hashed: string): boolean {
  const expected = Buffer.from(hashOtp(userId, otp));
  const actual = Buffer.from(hashed);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

export function setRefreshCookie(res: Response, refreshToken: string, rememberMe: boolean) {
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: !env.isDev,
    sameSite: env.isDev ? 'lax' : 'none',
    maxAge,
    path: '/api/auth',
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: !env.isDev,
    sameSite: env.isDev ? 'lax' : 'none',
    path: '/api/auth',
  });
}
