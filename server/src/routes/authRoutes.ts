import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  me,
  refresh,
  register,
  resendVerification,
  resetPassword,
  updateProfile,
  verifyEmail,
} from '../controllers/authController';
import { protect } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// Keyed by account rather than IP: runs after validation, so the email is normalized
const otpLimiter = (max: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => String(req.body.email).toLowerCase(),
    message: { success: false, message: 'Too many requests. Please try again in a few minutes.' },
  });

const otpEmailRule = body('email')
  .isString()
  .bail()
  .isEmail()
  .withMessage('Valid email is required')
  .normalizeEmail();

const passwordRule = body('password')
  .isLength({ min: 8 })
  .withMessage('Password must be at least 8 characters');

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 80 }),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    passwordRule,
  ],
  validate,
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
    body('rememberMe').optional().isBoolean(),
  ],
  validate,
  login
);

router.post('/logout', protect, logout);
router.post('/refresh', refresh);
router.get('/me', protect, me);

router.patch(
  '/profile',
  protect,
  [
    body('name').optional().trim().notEmpty().isLength({ max: 80 }),
    body('avatar').optional().isString(),
  ],
  validate,
  updateProfile
);

router.post(
  '/change-password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 8 })
      .withMessage('New password must be at least 8 characters'),
  ],
  validate,
  changePassword
);

router.post(
  '/forgot-password',
  [body('email').isEmail().withMessage('Valid email is required').normalizeEmail()],
  validate,
  forgotPassword
);

router.post(
  '/reset-password',
  [
    body('token').notEmpty().withMessage('Reset token is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  validate,
  resetPassword
);

router.post(
  '/verify-email',
  [
    otpEmailRule,
    body('otp')
      .isString()
      .bail()
      .matches(/^[0-9]{6}$/)
      .withMessage('Enter the 6-digit code'),
  ],
  validate,
  otpLimiter(30),
  verifyEmail
);
router.post('/resend-verification', [otpEmailRule], validate, otpLimiter(10), resendVerification);

export default router;
