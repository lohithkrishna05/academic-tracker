import { Response } from 'express';
import { Types } from 'mongoose';
import { User } from '../models/User';
import { UserSettings } from '../models/UserSettings';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import {
  clearRefreshCookie,
  createOtp,
  createRandomToken,
  hashOtp,
  hashToken,
  otpMatches,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../services/tokenService';
import { sendPasswordResetEmail, sendVerificationOtpEmail } from '../services/emailService';

const OTP_EXPIRES_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  avatar?: string;
  year?: number;
  branch?: string;
  rollNumber?: string;
  isEmailVerified: boolean;
  createdAt: Date;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    year: user.year,
    branch: user.branch,
    rollNumber: user.rollNumber,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
  };
}

async function issueTokens(
  res: Response,
  userId: string,
  rememberMe: boolean,
  storeRefresh: boolean
) {
  const accessToken = signAccessToken(userId);
  const refreshToken = signRefreshToken(userId, rememberMe);

  if (storeRefresh) {
    await User.findByIdAndUpdate(userId, { $addToSet: { refreshTokens: hashToken(refreshToken) } });
  }

  setRefreshCookie(res, refreshToken, rememberMe);

  return { accessToken, refreshToken };
}

/**
 * Stores a fresh OTP hash and emails the code. The cooldown is claimed in a single
 * update so parallel requests cannot send several emails.
 * Returns 'cooldown' if a code was sent too recently, 'failed' if delivery failed.
 */
async function issueOtp(
  userId: Types.ObjectId,
  email: string
): Promise<'sent' | 'cooldown' | 'failed'> {
  const otp = createOtp();
  const hashed = hashOtp(userId, otp);
  const now = Date.now();

  const claimed = await User.updateOne(
    {
      _id: userId,
      isEmailVerified: { $ne: true },
      emailVerificationSentAt: { $not: { $gt: new Date(now - OTP_RESEND_COOLDOWN_MS) } },
    },
    {
      $set: {
        emailVerificationToken: hashed,
        emailVerificationExpires: new Date(now + OTP_EXPIRES_MS),
        emailVerificationSentAt: new Date(now),
        emailVerificationAttempts: 0,
      },
    }
  );
  if (claimed.modifiedCount === 0) return 'cooldown';

  try {
    await sendVerificationOtpEmail(email, otp, OTP_EXPIRES_MS / 60_000);
    return 'sent';
  } catch (error) {
    console.error('Failed to send verification email:', (error as Error).message);
    // Nothing was delivered, so let the user retry without waiting
    await User.updateOne(
      { _id: userId, emailVerificationToken: hashed },
      { $unset: { emailVerificationSentAt: 1 } }
    );
    return 'failed';
  }
}

export const register = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { name, email, password, year, branch, rollNumber } = req.body as {
    name: string;
    email: string;
    password: string;
    year: number;
    branch: string;
    rollNumber: string;
  };

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('Email already registered', 409);
  }

  const user = await User.create({ name, email, password, year, branch, rollNumber });

  await UserSettings.create({ user: user._id });
  // The account exists either way: a delivery failure is recoverable through resend
  const emailSent = (await issueOtp(user._id as Types.ObjectId, user.email)) === 'sent';

  res.status(201).json({
    success: true,
    message: emailSent
      ? 'Account created. We sent a 6-digit code to your email.'
      : 'Account created, but the verification email could not be sent. Please use Resend OTP.',
    data: {
      user: publicUser(user),
      emailSent,
      retryAfter: emailSent ? OTP_RESEND_COOLDOWN_MS / 1000 : 0,
    },
  });
});

export const login = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { email, password, rememberMe = false } = req.body as {
    email: string;
    password: string;
    rememberMe?: boolean;
  };

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password +refreshTokens');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isEmailVerified) {
    throw new AppError('Please verify your email before logging in.', 403, {
      code: 'EMAIL_NOT_VERIFIED',
    });
  }

  const tokens = await issueTokens(res, String(user._id), Boolean(rememberMe), true);

  res.json({
    success: true,
    message: 'Logged in successfully',
    data: {
      user: publicUser(user),
      accessToken: tokens.accessToken,
    },
  });
});

export const logout = asyncHandler(async (req: AuthRequest, res: Response) => {
  const refreshToken = req.cookies?.refreshToken as string | undefined;
  if (refreshToken && req.user) {
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { refreshTokens: hashToken(refreshToken) },
    });
  }

  clearRefreshCookie(res);
  res.json({ success: true, message: 'Logged out successfully' });
});

export const refresh = asyncHandler(async (req: AuthRequest, res: Response) => {
  const refreshToken = (req.cookies?.refreshToken || req.body?.refreshToken) as string | undefined;
  if (!refreshToken) {
    throw new AppError('Refresh token missing', 401);
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    clearRefreshCookie(res);
    throw new AppError('Invalid refresh token', 401);
  }

  if (decoded.type !== 'refresh') {
    throw new AppError('Invalid token type', 401);
  }

  const hashed = hashToken(refreshToken);
  const user = await User.findById(decoded.userId).select('+refreshTokens');
  if (!user || !user.refreshTokens.includes(hashed)) {
    clearRefreshCookie(res);
    throw new AppError('Session expired. Please log in again.', 401);
  }

  // Sessions issued before verification was enforced must not bypass it
  if (!user.isEmailVerified) {
    clearRefreshCookie(res);
    throw new AppError('Please verify your email before logging in.', 401);
  }

  // Rotate refresh token
  user.refreshTokens = user.refreshTokens.filter((t) => t !== hashed);
  const accessToken = signAccessToken(user._id);
  const newRefresh = signRefreshToken(user._id, false);
  user.refreshTokens.push(hashToken(newRefresh));
  await user.save();

  setRefreshCookie(res, newRefresh, false);

  res.json({
    success: true,
    data: { accessToken },
  });
});

export const me = asyncHandler(async (req: AuthRequest, res: Response) => {
  res.json({
    success: true,
    data: { user: publicUser(req.user!) },
  });
});

export const updateProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { name, avatar, year, branch, rollNumber } = req.body as {
    name?: string;
    avatar?: string;
    year?: number;
    branch?: string;
    rollNumber?: string;
  };
  const user = await User.findById(req.user!._id);
  if (!user) throw new AppError('User not found', 404);

  if (name !== undefined) user.name = name;
  if (avatar !== undefined) user.avatar = avatar;
  if (year !== undefined) user.year = year;
  if (branch !== undefined) user.branch = branch;
  if (rollNumber !== undefined) user.rollNumber = rollNumber;
  await user.save();

  res.json({
    success: true,
    message: 'Profile updated',
    data: { user: publicUser(user) },
  });
});

export const changePassword = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };

  const user = await User.findById(req.user!._id).select('+password +refreshTokens');
  if (!user || !(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect', 400);
  }

  user.password = newPassword;
  user.refreshTokens = [];
  await user.save();
  clearRefreshCookie(res);

  res.json({ success: true, message: 'Password changed. Please log in again.' });
});

export const forgotPassword = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { email } = req.body as { email: string };
  const user = await User.findOne({ email: email.toLowerCase() });

  // Always return success to avoid email enumeration
  if (user) {
    const reset = createRandomToken();
    user.resetPasswordToken = reset.hashed;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    await sendPasswordResetEmail(user.email, reset.raw);
  }

  res.json({
    success: true,
    message: 'If that email exists, a reset link has been sent.',
  });
});

export const resetPassword = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { token, password } = req.body as { token: string; password: string };
  const hashed = hashToken(token);

  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires +refreshTokens');

  if (!user) {
    throw new AppError('Reset token is invalid or expired', 400);
  }

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  user.refreshTokens = [];
  await user.save();
  clearRefreshCookie(res);

  res.json({ success: true, message: 'Password reset successful. You can log in now.' });
});

export const verifyEmail = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { email, otp } = req.body as { email: string; otp: string };
  const pending = { email: email.toLowerCase(), isEmailVerified: { $ne: true } };

  // Count the attempt before comparing so parallel guesses cannot exceed the limit
  const user = await User.findOneAndUpdate(
    {
      ...pending,
      emailVerificationToken: { $exists: true },
      emailVerificationExpires: { $gt: new Date() },
      emailVerificationAttempts: { $lt: OTP_MAX_ATTEMPTS },
    },
    { $inc: { emailVerificationAttempts: 1 } },
    { returnDocument: 'after' }
  ).select('+emailVerificationToken +emailVerificationAttempts');

  if (!user) {
    const blocked = await User.findOne(pending).select(
      '+emailVerificationExpires +emailVerificationAttempts'
    );
    if (!blocked) throw new AppError('Invalid verification code', 400);

    const live = blocked.emailVerificationExpires && blocked.emailVerificationExpires > new Date();
    throw new AppError(
      live && (blocked.emailVerificationAttempts ?? 0) >= OTP_MAX_ATTEMPTS
        ? 'Too many incorrect attempts. Please request a new code.'
        : 'This code has expired. Please request a new one.',
      400
    );
  }

  if (!otpMatches(user._id as Types.ObjectId, otp, user.emailVerificationToken!)) {
    const left = OTP_MAX_ATTEMPTS - (user.emailVerificationAttempts ?? 0);
    throw new AppError(
      left > 0
        ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} remaining.`
        : 'Too many incorrect attempts. Please request a new code.',
      400
    );
  }

  await User.updateOne(
    { _id: user._id },
    {
      $set: { isEmailVerified: true },
      $unset: {
        emailVerificationToken: 1,
        emailVerificationExpires: 1,
        emailVerificationSentAt: 1,
        emailVerificationAttempts: 1,
      },
    }
  );

  res.json({ success: true, message: 'Email verified successfully. You can log in now.' });
});

export const resendVerification = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { email } = req.body as { email: string };
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+emailVerificationSentAt'
  );

  // Unknown and already verified emails get the same response as a successful send
  if (user && !user.isEmailVerified) {
    const result = await issueOtp(user._id as Types.ObjectId, user.email);

    if (result === 'cooldown') {
      const sentAt = user.emailVerificationSentAt?.getTime() ?? Date.now();
      const retryAfter = Math.max(
        1,
        Math.ceil((sentAt + OTP_RESEND_COOLDOWN_MS - Date.now()) / 1000)
      );
      throw new AppError(`Please wait ${retryAfter}s before requesting another code.`, 429, {
        retryAfter,
      });
    }
    if (result === 'failed') {
      throw new AppError('Could not send the verification email. Please try again later.', 502);
    }
  }

  res.json({
    success: true,
    message: 'If that account needs verification, a new code has been sent.',
    data: { retryAfter: OTP_RESEND_COOLDOWN_MS / 1000 },
  });
});
