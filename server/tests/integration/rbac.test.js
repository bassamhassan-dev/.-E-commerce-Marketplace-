import { Router } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { requireAuth, requireRole } from '../../src/modules/auth/auth.middleware.js';
import { requireOwnership } from '../../src/shared/middleware/ownership.js';
import { sendSuccess } from '../../src/shared/utils/response.js';
import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, authHeader, createUser, login } from '../helpers/auth.js';

const stores = {};

function protectedRouter() {
  const router = Router();

  router.get('/any', requireAuth, requireRole('customer', 'seller', 'admin'), (req, res) =>
    sendSuccess(res, { role: req.user.role }),
  );

  router.get('/customer-only', requireAuth, requireRole('customer'), (_req, res) =>
    sendSuccess(res, { ok: true }),
  );

  router.get('/seller-only', requireAuth, requireRole('seller'), (_req, res) =>
    sendSuccess(res, { ok: true }),
  );

  router.get('/admin-only', requireAuth, requireRole('admin'), (_req, res) =>
    sendSuccess(res, { ok: true }),
  );

  router.get(
    '/stores/:id',
    requireAuth,
    requireRole('seller'),
    requireOwnership({ load: (req) => stores[req.params.id] ?? null, resourceName: 'Store' }),
    (req, res) => sendSuccess(res, { id: req.resource.id }),
  );

  return router;
}

const { app, config } = buildTestApp({
  extraRouters: [{ path: '/test/rbac', handler: protectedRouter() }],
});

const accounts = {};

// Accounts are rebuilt for every test: the database is emptied after each one.
beforeEach(async () => {
  for (const role of ['customer', 'seller', 'admin']) {
    const user = await createUser({ role, email: `${role}.${Date.now()}@example.com` });
    const { body } = await login(app, { email: user.email, password: PASSWORD }).expect(200);
    accounts[role] = { user, accessToken: body.data.accessToken };
  }

  stores.first = { id: 'first', owner: accounts.seller.user._id };
  stores.second = { id: 'second', owner: String(accounts.customer.user._id) };
});

describe('requireAuth', () => {
  it('rejects a request with no token', async () => {
    const response = await request(app).get('/test/rbac/any').expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a header that is not a bearer token', async () => {
    const response = await request(app)
      .get('/test/rbac/any')
      .set('Authorization', 'Basic abc')
      .expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a token that was not signed by this server', async () => {
    const response = await request(app)
      .get('/test/rbac/any')
      .set('Authorization', 'Bearer not.a.token')
      .expect(401);

    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects an expired token', async () => {
    const expired = jwt.sign(
      { sub: String(accounts.customer.user._id), role: 'customer', type: 'access' },
      config.auth.accessSecret,
      { expiresIn: '-1s', issuer: 'marketplace-api' },
    );

    const response = await request(app).get('/test/rbac/any').set(authHeader(expired)).expect(401);

    expect(response.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('rejects a token of the wrong type', async () => {
    const wrongType = jwt.sign(
      { sub: String(accounts.customer.user._id), role: 'customer', type: 'refresh' },
      config.auth.accessSecret,
      { expiresIn: '15m', issuer: 'marketplace-api' },
    );

    const response = await request(app)
      .get('/test/rbac/any')
      .set(authHeader(wrongType))
      .expect(401);

    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects the token of an account that no longer exists', async () => {
    const doomed = await createUser({ email: `doomed.${Date.now()}@example.com` });
    const { body } = await login(app, { email: doomed.email }).expect(200);

    await User.deleteOne({ _id: doomed._id });

    const response = await request(app)
      .get('/test/rbac/any')
      .set(authHeader(body.data.accessToken))
      .expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('requireRole: the full role matrix', () => {
  const matrix = [
    ['customer', '/test/rbac/customer-only', 200],
    ['customer', '/test/rbac/seller-only', 403],
    ['customer', '/test/rbac/admin-only', 403],
    ['seller', '/test/rbac/customer-only', 403],
    ['seller', '/test/rbac/seller-only', 200],
    ['seller', '/test/rbac/admin-only', 403],
    ['admin', '/test/rbac/customer-only', 403],
    ['admin', '/test/rbac/seller-only', 403],
    ['admin', '/test/rbac/admin-only', 200],
  ];

  for (const [role, path, expected] of matrix) {
    it(`${role} on ${path} -> ${expected}`, async () => {
      const response = await request(app)
        .get(path)
        .set(authHeader(accounts[role].accessToken))
        .expect(expected);

      if (expected === 403) expect(response.body.error.code).toBe('ROLE_FORBIDDEN');
    });
  }

  it('lets every role through a route that allows all of them', async () => {
    for (const role of ['customer', 'seller', 'admin']) {
      const response = await request(app)
        .get('/test/rbac/any')
        .set(authHeader(accounts[role].accessToken))
        .expect(200);

      expect(response.body.data.role).toBe(role);
    }
  });
});

describe('role plus ownership', () => {
  it('lets a seller read their own store', async () => {
    const response = await request(app)
      .get('/test/rbac/stores/first')
      .set(authHeader(accounts.seller.accessToken))
      .expect(200);

    expect(response.body.data.id).toBe('first');
  });

  it('blocks a seller from another seller store even with the right role', async () => {
    const response = await request(app)
      .get('/test/rbac/stores/second')
      .set(authHeader(accounts.seller.accessToken))
      .expect(403);

    expect(response.body.error.code).toBe('NOT_RESOURCE_OWNER');
  });

  it('blocks an admin on a seller-only route', async () => {
    const response = await request(app)
      .get('/test/rbac/stores/first')
      .set(authHeader(accounts.admin.accessToken))
      .expect(403);

    expect(response.body.error.code).toBe('ROLE_FORBIDDEN');
  });

  it('returns 404 for a store that does not exist', async () => {
    const response = await request(app)
      .get('/test/rbac/stores/ghost')
      .set(authHeader(accounts.seller.accessToken))
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
