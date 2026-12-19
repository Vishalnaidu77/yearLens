import jwt from 'jsonwebtoken';
import { config } from '../config.js';

/**
 * Signs a compact JWT containing only non-sensitive identity claims.
 */
export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user.id || user._id),
      email: user.email,
      name: user.name,
      role: user.role || 'user',
    },
    config.jwtSecret,
    {
      expiresIn: config.jwtExpiresIn,
      algorithm: 'HS256',
    }
  );
}

/**
 * Verifies a JWT bearer token strictly using HS256.
 */
export function verifyAuthToken(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Middleware requiring a valid JWT bearer token.
 */
export function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in.',
      code: 'AUTH_REQUIRED',
    });
  }
  try {
    const payload = verifyAuthToken(token);
    req.user = {
      id: String(payload.sub),
      email: payload.email,
      name: payload.name,
      role: payload.role || 'user',
    };
    return next();
  } catch {
    return res.status(401).json({
      error: 'Invalid or expired session token. Please sign in again.',
      code: 'INVALID_TOKEN',
    });
  }
}

/**
 * Optional auth middleware — populates req.user when a valid Bearer token is present,
 * otherwise lets guest/demo requests proceed cleanly.
 */
export function attachUser(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = verifyAuthToken(token);
    req.user = {
      id: String(payload.sub),
      email: payload.email,
      name: payload.name,
      role: payload.role || 'user',
    };
  } catch {
    req.user = null;
  }
  return next();
}

/**
 * Protects workspaces so only their authenticated owner can access them.
 */
export function assertWorkspaceAccess(ws, req) {
  if (!req.user || !ws.ownerId || String(req.user.id) !== String(ws.ownerId)) {
    const err = new Error('You do not have permission to access this workspace.');
    err.status = 403;
    err.code = 'FORBIDDEN';
    throw err;
  }
}
