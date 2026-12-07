import { Router } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import {
  assertOwnership,
  isOwner,
  requireOwnership,
} from '../../src/shared/middleware/ownership.js';
import { sendSuccess } from '../../src/shared/utils/response.js';
import { buildTestApp } from '../helpers/app.js';

const OWNER_ID = '64b7f3f0a1b2c3d4e5f60718';
const OTHER_ID = '64b7f3f0a1b2c3d4e5f60719';

const stores = {
  mine: { id: 'mine', owner: OWNER_ID },
  theirs: { id: 'theirs', owner: { _id: OTHER_ID } },
};

function ownershipRouter() {
  const router = Router();

  router.use((req, _res, next) => {
    req.user = { id: req.get('x-test-user'), role: req.get('x-test-role') ?? 'seller' };
    next();
  });

  router.get(
    '/stores/:id',
    requireOwnership({ load: (req) => stores[req.params.id] ?? null, resourceName: 'Store' }),
    (req, res) => sendSuccess(res, { id: req.resource.id }),
  );

  router.get(
    '/admin-stores/:id',
    requireOwnership({
      load: (req) => stores[req.params.id] ?? null,
      resourceName: 'Store',
      allowAdmin: true,
    }),
    (req, res) => sendSuccess(res, { id: req.resource.id }),
  );

  return router;
}

describe('isOwner', () => {
  it('matches a string id against an ObjectId-shaped owner', () => {
    expect(isOwner({ owner: OWNER_ID }, OWNER_ID)).toBe(true);
    expect(isOwner({ owner: { _id: OWNER_ID } }, OWNER_ID)).toBe(true);
  });

  it('rejects a different owner, a missing owner and a missing user', () => {
    expect(isOwner({ owner: OTHER_ID }, OWNER_ID)).toBe(false);
    expect(isOwner({}, OWNER_ID)).toBe(false);
    expect(isOwner({ owner: OWNER_ID }, null)).toBe(false);
    expect(isOwner(null, OWNER_ID)).toBe(false);
  });

  it('reads a nested owner field', () => {
    expect(isOwner({ store: { owner: OWNER_ID } }, OWNER_ID, 'store.owner')).toBe(true);
    expect(isOwner({ store: { owner: OTHER_ID } }, OWNER_ID, 'store.owner')).toBe(false);
  });
});

describe('assertOwnership', () => {
  it('returns the resource for its owner', () => {
    const store = { owner: OWNER_ID };
    expect(assertOwnership({ user: { id: OWNER_ID }, resource: store })).toBe(store);
  });

  it('throws NOT_RESOURCE_OWNER for anyone else', () => {
    expect(() =>
      assertOwnership({ user: { id: OTHER_ID }, resource: { owner: OWNER_ID } }),
    ).toThrowError(expect.objectContaining({ code: 'NOT_RESOURCE_OWNER', status: 403 }));
  });

  it('lets an admin through only when allowAdmin is set', () => {
    const store = { owner: OWNER_ID };

    expect(() =>
      assertOwnership({ user: { id: OTHER_ID, role: 'admin' }, resource: store }),
    ).toThrowError(expect.objectContaining({ code: 'NOT_RESOURCE_OWNER' }));

    expect(
      assertOwnership({ user: { id: OTHER_ID, role: 'admin' }, resource: store, allowAdmin: true }),
    ).toBe(store);
  });
});

describe('requireOwnership middleware', () => {
  const { app } = buildTestApp({ extraRouters: [{ path: '/test', handler: ownershipRouter() }] });

  it('lets the owner through and attaches the resource', async () => {
    const response = await request(app)
      .get('/test/stores/mine')
      .set('x-test-user', OWNER_ID)
      .expect(200);

    expect(response.body.data).toEqual({ id: 'mine' });
  });

  it('blocks another seller with NOT_RESOURCE_OWNER', async () => {
    const response = await request(app)
      .get('/test/stores/theirs')
      .set('x-test-user', OWNER_ID)
      .expect(403);

    expect(response.body.error.code).toBe('NOT_RESOURCE_OWNER');
  });

  it('returns NOT_FOUND when the resource does not exist', async () => {
    const response = await request(app)
      .get('/test/stores/missing')
      .set('x-test-user', OWNER_ID)
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('blocks an admin on a route that does not allow admins', async () => {
    const response = await request(app)
      .get('/test/stores/theirs')
      .set('x-test-user', 'someone-else')
      .set('x-test-role', 'admin')
      .expect(403);

    expect(response.body.error.code).toBe('NOT_RESOURCE_OWNER');
  });

  it('lets an admin through where the route allows it', async () => {
    await request(app)
      .get('/test/admin-stores/theirs')
      .set('x-test-user', 'someone-else')
      .set('x-test-role', 'admin')
      .expect(200);
  });
});
