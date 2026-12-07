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
  published: { id: 'published', owner: OTHER_ID },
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

  // A public resource: its existence is already visible in the catalog, so the
  // route opts out of hiding it and answers 403 instead of 404.
  router.get(
    '/catalog/:id',
    requireOwnership({
      load: (req) => stores[req.params.id] ?? null,
      resourceName: 'Product',
      revealExistence: true,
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

  it('hides a resource that belongs to someone else behind NOT_FOUND', () => {
    expect(() =>
      assertOwnership({ user: { id: OTHER_ID }, resource: { owner: OWNER_ID } }),
    ).toThrowError(expect.objectContaining({ code: 'NOT_FOUND', status: 404 }));
  });

  it('reveals it with NOT_RESOURCE_OWNER only when the route opts out', () => {
    expect(() =>
      assertOwnership({
        user: { id: OTHER_ID },
        resource: { owner: OWNER_ID },
        revealExistence: true,
      }),
    ).toThrowError(expect.objectContaining({ code: 'NOT_RESOURCE_OWNER', status: 403 }));
  });

  it('gives an admin the same NOT_FOUND: there is no bypass at this level', () => {
    expect(() =>
      assertOwnership({ user: { id: OTHER_ID, role: 'admin' }, resource: { owner: OWNER_ID } }),
    ).toThrowError(expect.objectContaining({ code: 'NOT_FOUND' }));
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

  it('hides another seller resource: 404, same as a resource that does not exist', async () => {
    const other = await request(app)
      .get('/test/stores/theirs')
      .set('x-test-user', OWNER_ID)
      .expect(404);

    const missing = await request(app)
      .get('/test/stores/does-not-exist')
      .set('x-test-user', OWNER_ID)
      .expect(404);

    expect(other.body.error).toEqual(missing.body.error);
  });

  it('answers 403 on a route that opts out of hiding existence', async () => {
    const response = await request(app)
      .get('/test/catalog/published')
      .set('x-test-user', OWNER_ID)
      .expect(403);

    expect(response.body.error.code).toBe('NOT_RESOURCE_OWNER');
  });

  it('refuses to build an admin bypass that cannot be audited', () => {
    expect(() =>
      requireOwnership({
        load: () => null,
        resourceName: 'Store',
        allowAdmin: true,
      }),
    ).toThrowError(/audit/i);
  });

  it('treats an admin without an opted-in route like anyone else', async () => {
    await request(app)
      .get('/test/stores/theirs')
      .set('x-test-user', 'someone-else')
      .set('x-test-role', 'admin')
      .expect(404);
  });
});
