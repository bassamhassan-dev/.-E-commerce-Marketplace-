import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { collectApiOperations } from '../../src/docs/collect.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, authHeader, createUser, login } from '../helpers/auth.js';

const { app, config } = buildTestApp();

/** Every route the app mounts under /admin, read off the routers themselves. */
const adminOperations = collectApiOperations(app.locals.routeTable).filter(
  (operation) => operation.fullPath === '/admin' || operation.fullPath.startsWith('/admin/'),
);

const OBJECT_ID = '0123456789abcdef01234567';

function urlFor(operation) {
  // The document writes paths relative to its server url, which is the prefix.
  const path = operation.fullPath.replace(/\{[A-Za-z0-9_]+\}/g, OBJECT_ID);
  return `${config.apiPrefix}${path}`;
}

function call(operation, token) {
  const client = request(app);
  const url = urlFor(operation);
  const method = operation.method.toLowerCase();
  const pending = client[method](url);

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

describe('the admin surface', () => {
  it('is not empty, and every route on it names the permission it needs', () => {
    expect(adminOperations.length).toBeGreaterThan(40);

    const unguarded = adminOperations
      .filter((operation) => (operation.note.permissions?.length ?? 0) === 0)
      .map((operation) => `${operation.method} ${operation.fullPath}`);

    expect(unguarded).toEqual([]);
  });

  it('refuses a request with no session on every route', async () => {
    const allowed = [];

    for (const operation of adminOperations) {
      const response = await call(operation);
      if (response.status !== 401) {
        allowed.push(`${operation.method} ${urlFor(operation)} answered ${response.status}`);
      }
    }

    expect(allowed).toEqual([]);
  });

  it('refuses a customer on every route', async () => {
    const allowed = [];

    for (const operation of adminOperations) {
      const response = await call(operation, tokens.customer);
      if (response.status !== 403 || response.body.error?.code !== 'ROLE_FORBIDDEN') {
        allowed.push(
          `${operation.method} ${urlFor(operation)} answered ${response.status} ${response.body.error?.code}`,
        );
      }
    }

    expect(allowed).toEqual([]);
  });

  it('refuses a seller on every route', async () => {
    const allowed = [];

    for (const operation of adminOperations) {
      const response = await call(operation, tokens.seller);
      if (response.status !== 403 || response.body.error?.code !== 'ROLE_FORBIDDEN') {
        allowed.push(
          `${operation.method} ${urlFor(operation)} answered ${response.status} ${response.body.error?.code}`,
        );
      }
    }

    expect(allowed).toEqual([]);
  });

  it('lets an admin through the same guard', async () => {
    await request(app).get('/api/v1/admin/users').set(authHeader(tokens.admin)).expect(200);

    await request(app).get('/api/v1/admin/orders').set(authHeader(tokens.admin)).expect(200);
  });
});
