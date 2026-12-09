import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { collectApiOperations } from '../../src/docs/collect.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, authHeader, createUser, login } from '../helpers/auth.js';

const { app, config } = buildTestApp();

const OBJECT_ID = '0123456789abcdef01234567';

/**
 * Every route the app mounts, read off the routers themselves - the same list
 * the API document is built from. Nothing here is written down twice: a route
 * added tomorrow is walked by these tests the moment it is mounted.
 */
const operations = collectApiOperations(app.locals.routeTable);

const sessionRoutes = operations.filter((operation) => operation.note.auth === 'bearer');
const sellerRoutes = operations.filter(
  (operation) => operation.fullPath === '/seller' || operation.fullPath.startsWith('/seller/'),
);

function urlFor(operation) {
  // A path variable only has to look like one: the guard answers before any
  // handler reads it.
  const path = operation.fullPath.replace(/\{[A-Za-z0-9_]+\}/g, OBJECT_ID);
  return `${config.apiPrefix}${path}`;
}

function call(operation, token) {
  const pending = request(app)[operation.method.toLowerCase()](urlFor(operation));

  return token ? pending.set(authHeader(token)) : pending;
}

const tokens = {};

beforeEach(async () => {
  for (const role of ['customer', 'seller', 'admin']) {
    const user = await createUser({ role });
    const { body } = await login(app, { email: user.email, password: PASSWORD }).expect(200);
    tokens[role] = body.data.accessToken;
  }
});

describe('a route that needs a session', () => {
  it('is not a short list, so the walk below has something to walk', () => {
    expect(sessionRoutes.length).toBeGreaterThan(100);
  });

  it('answers 401 to a request with no token, on every one of them', async () => {
    const allowed = [];

    for (const operation of sessionRoutes) {
      const response = await call(operation);

      if (response.status !== 401 || response.body.error?.code !== 'UNAUTHENTICATED') {
        allowed.push(
          `${operation.method} ${operation.fullPath} answered ${response.status} ${response.body.error?.code}`,
        );
      }
    }

    // A route mounted without requireAuth lands here, whichever module it is in.
    expect(allowed).toEqual([]);
  });

  it('never names a role without asking for a session first', () => {
    const unguarded = operations
      .filter(
        (operation) => (operation.note.roles?.length ?? 0) > 0 && operation.note.auth !== 'bearer',
      )
      .map((operation) => `${operation.method} ${operation.fullPath}`);

    // A role check reads req.user; with no session in front of it there is no
    // req.user to read, and the route answers 500 where it should answer 401.
    expect(unguarded).toEqual([]);
  });
});

describe('the seller surface', () => {
  it('is not empty, and every route on it names the seller role', () => {
    expect(sellerRoutes.length).toBeGreaterThan(30);

    const unguarded = sellerRoutes
      .filter((operation) => !(operation.note.roles ?? []).includes('seller'))
      .map((operation) => `${operation.method} ${operation.fullPath}`);

    // A seller route added without requireRole(SELLER) lands here.
    expect(unguarded).toEqual([]);
  });

  it('refuses a customer on every route', async () => {
    const allowed = [];

    for (const operation of sellerRoutes) {
      const response = await call(operation, tokens.customer);

      if (response.status !== 403 || response.body.error?.code !== 'ROLE_FORBIDDEN') {
        allowed.push(
          `${operation.method} ${urlFor(operation)} answered ${response.status} ${response.body.error?.code}`,
        );
      }
    }

    expect(allowed).toEqual([]);
  });

  it('refuses an admin on every route, because an admin is not a seller', async () => {
    const allowed = [];

    for (const operation of sellerRoutes) {
      const response = await call(operation, tokens.admin);

      if (response.status !== 403 || response.body.error?.code !== 'ROLE_FORBIDDEN') {
        allowed.push(
          `${operation.method} ${urlFor(operation)} answered ${response.status} ${response.body.error?.code}`,
        );
      }
    }

    expect(allowed).toEqual([]);
  });

  it('lets a seller past the role gate on every route', async () => {
    const refused = [];

    for (const operation of sellerRoutes) {
      const response = await call(operation, tokens.seller);

      // Past the gate the answer is about the store or the body - a seller who
      // has not been approved yet has no store - and never about the role.
      if (response.status === 401 || response.body.error?.code === 'ROLE_FORBIDDEN') {
        refused.push(
          `${operation.method} ${urlFor(operation)} answered ${response.status} ${response.body.error?.code}`,
        );
      }
    }

    expect(refused).toEqual([]);
  });
});
