import { rateLimit } from 'express-rate-limit';

/**
 * Rate limiter protecting AI endpoints from accidental loops or abuse.
 */
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    error: 'Too many AI requests. Please wait a moment and try again.',
    code: 'RATE_LIMITED',
  },
});

/**
 * Stricter rate limiter protecting auth endpoints against brute-force attempts.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    error: 'Too many authentication attempts. Please wait a few minutes and try again.',
    code: 'AUTH_RATE_LIMITED',
  },
});
