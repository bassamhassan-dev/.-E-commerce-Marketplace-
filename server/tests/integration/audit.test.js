import { Router } from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { requireAuth } from '../../src/modules/auth/auth.middleware.js';
import { requireOwnership } from '../../src/shared/middleware/ownership.js';
import { sendSuccess } from '../../src/shared/utils/response.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, authHeader, createUser, login } from '../helpers/auth.js';

const stores = {};

function auditRouter() {
  const router = Router();

  router.get(
    '/stores/:id',
    requireAuth,
    requireOwnership({
      load: (req) => stores[req.params.id] ?? null,
      resourceName: 'Store',
      allowAdmin: true,
      audit: { action: 'store.read', resourceType: 'Store' },
    }),
    (req, res) => sendSuccess(res, { id: String(req.resource.id ?? req.resource._id) }),
  );

  return router;
}

const { app } = buildTestApp({ extraRouters: [{ path: '/test/audit', handler: auditRouter() }] });

const accounts = {};

// The database is emptied after every test, so accounts and stores are rebuilt.
beforeEach(async () => {
  for (const role of ['seller', 'admin']) {
    const user = await createUser({ role, email: `audit.${role}.${Date.now()}@example.com` });
    const response = await login(app, { email: user.email, password: PASSWORD }).expect(200);
    accounts[role] = { user, accessToken: response.body.data.accessToken };
  }

  stores.mine = { id: 'mine', owner: accounts.seller.user._id };
});

describe('admin access is audited', () => {
  it('writes one append-only entry naming the admin and the resource', async () => {
    const response = await request(app)
      .get('/test/audit/stores/mine')
      .set(authHeader(accounts.admin.accessToken))
      .expect(200);

    const entries = await AuditLog.find({});

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      action: 'store.read',
      resourceType: 'Store',
      resourceId: 'mine',
      actorRole: 'admin',
      method: 'GET',
      path: '/test/audit/stores/mine',
      requestId: response.headers['x-request-id'],
    });
    expect(String(entries[0].actor)).toBe(String(accounts.admin.user._id));
  });

  it('writes nothing when the owner reads their own resource', async () => {
    await request(app)
      .get('/test/audit/stores/mine')
      .set(authHeader(accounts.seller.accessToken))
      .expect(200);

    expect(await AuditLog.countDocuments()).toBe(0);
  });

  it('writes nothing when access is refused', async () => {
    await request(app)
      .get('/test/audit/stores/mine')
      .set(authHeader(accounts.seller.accessToken))
      .expect(200);

    await request(app).get('/test/audit/stores/mine').expect(401);

    expect(await AuditLog.countDocuments()).toBe(0);
  });
});

describe('audit entries cannot be changed', () => {
  it('refuses an update', async () => {
    await request(app)
      .get('/test/audit/stores/mine')
      .set(authHeader(accounts.admin.accessToken))
      .expect(200);

    await expect(AuditLog.updateOne({}, { $set: { action: 'tampered' } })).rejects.toThrow(
      /append-only/,
    );
  });

  it('refuses a delete', async () => {
    await request(app)
      .get('/test/audit/stores/mine')
      .set(authHeader(accounts.admin.accessToken))
      .expect(200);

    await expect(AuditLog.deleteMany({})).rejects.toThrow(/append-only/);
  });
});
