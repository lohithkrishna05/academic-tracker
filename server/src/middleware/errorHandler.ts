import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;
  /** Extra machine-readable fields merged into the error response. */
  details?: Record<string, unknown>;

  constructor(message: string, statusCode = 400, details?: Record<string, unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;
  }
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const error = err as AppError & { errors?: unknown };
  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal server error';

  if (env.isDev && statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err instanceof AppError ? err.details : {}),
    ...(env.isDev && statusCode === 500 ? { stack: error.stack } : {}),
  });
}
