import { NextFunction, Request, Response } from 'express';
import { User, IUser } from '../models/User';
import { AppError } from './errorHandler';
import { verifyAccessToken } from '../services/tokenService';
import { asyncHandler } from '../utils/asyncHandler';

export interface AuthRequest extends Request {
  user?: IUser;
}

export const protect = asyncHandler(async (req: AuthRequest, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

  if (!token) {
    throw new AppError('Not authorized. Please log in.', 401);
  }

  try {
    const decoded = verifyAccessToken(token);
    if (decoded.type !== 'access') {
      throw new AppError('Invalid token type', 401);
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      throw new AppError('User no longer exists', 401);
    }

    req.user = user;
    next();
  } catch {
    throw new AppError('Not authorized. Please log in again.', 401);
  }
});
