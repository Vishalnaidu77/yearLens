import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { isDatabaseConnected } from '../db/connect.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { User } from '../models/User.js';
import { LoginSchema, RegisterSchema } from '../schemas/auth.js';

const BCRYPT_ROUNDS = 10;

function formatUser(userDoc) {
  if (typeof userDoc?.toSafeJSON === 'function') {
    return userDoc.toSafeJSON();
  }
  return {
    id: String(userDoc._id || userDoc.id),
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role || 'user',
    createdAt: userDoc.createdAt,
    updatedAt: userDoc.updatedAt,
  };
}

/**
 * Creates the JWT + MongoDB authentication router.
 * Accepts optional UserModel & dbReady overrides for deterministic unit/integration testing.
 */
export function createAuthRouter({ UserModel = User, dbReady = isDatabaseConnected } = {}) {
  const router = Router();

  function ensureDb(_req, res, next) {
    if (!dbReady()) {
      return res.status(503).json({
        error: 'Database is not connected. Verify MONGO_URI in Backend/.env and server logs.',
        code: 'DB_UNAVAILABLE',
      });
    }
    return next();
  }

  // Register a new user and persist in MongoDB
  router.post('/register', authRateLimiter, ensureDb, async (req, res) => {
    const { name, email, password } = RegisterSchema.parse(req.body || {});

    const existingQuery = UserModel.findOne({ email });
    const existing =
      typeof existingQuery?.select === 'function'
        ? await existingQuery.select('_id')
        : await existingQuery;
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
        code: 'EMAIL_EXISTS',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    let userDoc;
    try {
      userDoc = await UserModel.create({ name, email, passwordHash, role: 'user' });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({
          error: 'An account with this email already exists.',
          code: 'EMAIL_EXISTS',
        });
      }
      throw err;
    }

    const user = formatUser(userDoc);
    const token = signAuthToken(user);
    return res.status(201).json({ token, user });
  });

  // Authenticate existing user and return a signed JWT
  router.post('/login', authRateLimiter, ensureDb, async (req, res) => {
    const { email, password } = LoginSchema.parse(req.body || {});

    const query = UserModel.findOne({ email });
    const userDoc = typeof query?.select === 'function' ? await query.select('+passwordHash') : await query;

    if (!userDoc || !userDoc.passwordHash) {
      return res.status(401).json({
        error: 'Invalid email or password.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const ok = await bcrypt.compare(password, userDoc.passwordHash);
    if (!ok) {
      return res.status(401).json({
        error: 'Invalid email or password.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const user = formatUser(userDoc);
    const token = signAuthToken(user);
    return res.json({ token, user });
  });

  // Return currently authenticated user profile from MongoDB
  router.get('/me', requireAuth, ensureDb, async (req, res) => {
    const userDoc = await UserModel.findById(req.user.id);
    if (!userDoc) {
      return res.status(401).json({
        error: 'Account no longer exists. Please sign in again.',
        code: 'USER_NOT_FOUND',
      });
    }
    return res.json({ user: formatUser(userDoc) });
  });

  // Stateless JWT logout acknowledgement (client clears token)
  router.post('/logout', (_req, res) => {
    res.json({ ok: true });
  });

  return router;
}
