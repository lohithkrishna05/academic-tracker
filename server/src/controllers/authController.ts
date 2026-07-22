import { Response } from 'express';
import { User } from '../models/User';
import { UserSettings } from '../models/UserSettings';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import {
  clearRefreshCookie,
  createRandomToken,
  hashToken,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../services/tokenService';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/emailService';

function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  avatar?: string;
  isEmailVerified: boolean;
  createdAt: Date;
}) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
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

export const register = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { name, email, password } = req.body as {
    name: string;
    email: string;
    password: string;
  };

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('Email already registered', 409);
  }

  const verify = createRandomToken();
  const user = await User.create({
    name,
    email,
    password,
    emailVerificationToken: verify.hashed,
    emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  await UserSettings.create({ user: user._id });
  await sendVerificationEmail(user.email, verify.raw);

  const tokens = await issueTokens(res, String(user._id), false, true);

  res.status(201).json({
    success: true,
    message: 'Registered successfully. Please verify your email.',
    data: {
      user: publicUser(user),
      accessToken: tokens.accessToken,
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
  const { name, avatar } = req.body as { name?: string; avatar?: string };
  const user = await User.findById(req.user!._id);
  if (!user) throw new AppError('User not found', 404);

  if (name !== undefined) user.name = name;
  if (avatar !== undefined) user.avatar = avatar;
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
  const token = (req.query.token || req.body.token) as string | undefined;
  if (!token) throw new AppError('Verification token required', 400);

  const hashed = hashToken(token);
  const user = await User.findOne({
    emailVerificationToken: hashed,
    emailVerificationExpires: { $gt: new Date() },
  }).select('+emailVerificationToken +emailVerificationExpires');

  if (!user) {
    throw new AppError('Verification token is invalid or expired', 400);
  }

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  res.json({ success: true, message: 'Email verified successfully' });
});

export const resendVerification = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.user!._id).select(
    '+emailVerificationToken +emailVerificationExpires'
  );
  if (!user) throw new AppError('User not found', 404);
  if (user.isEmailVerified) {
    throw new AppError('Email already verified', 400);
  }

  const verify = createRandomToken();
  user.emailVerificationToken = verify.hashed;
  user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save({ validateBeforeSave: false });
  await sendVerificationEmail(user.email, verify.raw);

  res.json({ success: true, message: 'Verification email sent' });
});
