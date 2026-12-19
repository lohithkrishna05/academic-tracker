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

/** Maps common database errors to client errors instead of a 500 with a stack trace. */
function normalizeError(err: unknown): { statusCode: number; message: string } | null {
  const e = err as { name?: string; code?: number; path?: string; errors?: Record<string, { message?: string }> };
  if (e?.name === 'CastError') {
    return { statusCode: 400, message: `Invalid ${e.path === '_id' ? 'id' : e.path || 'value'}` };
  }
  if (e?.name === 'ValidationError') {
    const first = e.errors ? Object.values(e.errors)[0]?.message : undefined;
    return { statusCode: 400, message: first || 'Invalid data' };
  }
  if (e?.name === 'MulterError') {
    const multerCode = (err as { code?: string }).code;
    return multerCode === 'LIMIT_FILE_SIZE'
      ? { statusCode: 413, message: 'File is too large (max 10 MB)' }
      : { statusCode: 400, message: 'Upload failed: send one file in the "file" field' };
  }
  if (e?.code === 11000) {
    return { statusCode: 409, message: 'That record already exists' };
  }
  return null;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const error = err as AppError & { errors?: unknown };
  const normalized = err instanceof AppError ? null : normalizeError(err);
  const statusCode = normalized?.statusCode || error.statusCode || 500;
  const message = normalized?.message || error.message || 'Internal server error';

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
