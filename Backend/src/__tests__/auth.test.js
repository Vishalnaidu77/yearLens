import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { WorkspaceStore } from '../store/workspaceStore.js';

/**
 * In-memory Mongoose-compatible User model stub so auth tests run fast and deterministically
 * while executing real bcryptjs hashing and real HS256 JWT signing/verification.
 */
function makeInMemoryUserModel() {
  const byId = new Map();

  function wrap(doc) {
    return {
      ...doc,
      toSafeJSON() {
        return {
          id: doc._id,
          name: doc.name,
          email: doc.email,
          role: doc.role,
          createdAt: doc.createdAt,
          updatedAt: doc.updatedAt,
        };
      },
    };
  }

  return {
    findOne({ email }) {
      const match = [...byId.values()].find((u) => u.email === email) || null;
      const result = match ? wrap(match) : null;
      return {
        async select(fields) {
          if (!result) return null;
          return fields.includes('+passwordHash') ? result : { ...result, passwordHash: undefined };
        },
        then(resolve, reject) {
          return Promise.resolve(result ? { ...result, passwordHash: undefined } : null).then(resolve, reject);
        },
      };
    },
    async findById(id) {
      const match = byId.get(String(id));
      return match ? wrap({ ...match, passwordHash: undefined }) : null;
    },
    async create({ name, email, passwordHash, role = 'user' }) {
      const now = new Date().toISOString();
      const doc = {
        _id: `usr_${randomUUID().slice(0, 8)}`,
        name,
        email,
        passwordHash,
        role,
        createdAt: now,
        updatedAt: now,
      };
      byId.set(doc._id, doc);
      return wrap(doc);
    },
  };
}

describe('JWT authentication & MongoDB user persistence flow', () => {
  it('registers, hashes password, prevents duplicates, logs in, verifies /me, and isolates user workspaces', async () => {
    const UserModel = makeInMemoryUserModel();
    const store = new WorkspaceStore();
    const app = createApp({
      store,
      authOptions: { UserModel, dbReady: () => true },
    });

    // Reject weak password
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Maya', email: 'maya@example.com', password: '123' })
      .expect(400);

    // Register user A
    const regA = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Maya Sharma', email: 'Maya@Example.com', password: 'strongpassword123' })
      .expect(201);

    expect(regA.body.token).toBeTruthy();
    expect(regA.body.user.email).toBe('maya@example.com');
    expect(regA.body.user.passwordHash).toBeUndefined();

    // Prevent duplicate email
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Maya 2', email: 'maya@example.com', password: 'anotherpassword123' })
      .expect(409);
    expect(dup.body.code).toBe('EMAIL_EXISTS');

    // Reject bad password
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'maya@example.com', password: 'wrongpassword' })
      .expect(401);
    expect(badLogin.body.code).toBe('INVALID_CREDENTIALS');

    // Login user A
    const loginA = await request(app)
      .post('/api/auth/login')
      .send({ email: 'maya@example.com', password: 'strongpassword123' })
      .expect(200);
    const tokenA = loginA.body.token;
    expect(tokenA).toBeTruthy();

    // Protected /me
    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer bad.jwt.token').expect(401);
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(meRes.body.user.email).toBe('maya@example.com');

    // Register user B
    const regB = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Arjun', email: 'arjun@example.com', password: 'secondpassword123' })
      .expect(201);
    const tokenB = regB.body.token;

    // User A creates a workspace -> owned by A, blocked for B and guest
    const wsA = await request(app)
      .post('/api/workspaces')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ mode: 'personal', title: 'Maya Private Year' })
      .expect(201);
    expect(wsA.body.ownerId).toBe(regA.body.user.id);

    await request(app).get(`/api/workspaces/${wsA.body.id}`).expect(401);
    await request(app)
      .get(`/api/workspaces/${wsA.body.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(403);
    await request(app)
      .get(`/api/workspaces/${wsA.body.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    // /workspaces/mine lists only current user's workspaces
    const mineA = await request(app)
      .get('/api/workspaces/mine')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(mineA.body.workspaces).toHaveLength(1);
    expect(mineA.body.workspaces[0].id).toBe(wsA.body.id);

    const mineB = await request(app)
      .get('/api/workspaces/mine')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(mineB.body.workspaces).toHaveLength(0);
  });

  it('returns 503 DB_UNAVAILABLE when MongoDB is disconnected', async () => {
    const app = createApp({
      store: new WorkspaceStore(),
      authOptions: { UserModel: makeInMemoryUserModel(), dbReady: () => false },
    });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'maya@example.com', password: 'strongpassword123' })
      .expect(503);
    expect(res.body.code).toBe('DB_UNAVAILABLE');
  });
});
