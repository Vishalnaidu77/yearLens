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
