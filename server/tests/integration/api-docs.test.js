import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { collectApiOperations } from '../../src/docs/collect.js';
import { buildTestApp } from '../helpers/app.js';

const { app } = buildTestApp();

async function fetchDocument() {
  const response = await request(app).get('/api/v1/docs/openapi.json').expect(200);
  return response.body;
}

function operationsOf(document) {
  return Object.entries(document.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, operation]) => ({
      key: `${method.toUpperCase()} ${path}`,
      operation,
    })),
  );
}

describe('the API document', () => {
  it('is served by the API itself, as OpenAPI 3.1', async () => {
    const document = await fetchDocument();

    expect(document.openapi).toBe('3.1.0');
    expect(document.info.title).toBe('Marketplace API');
    expect(document.servers).toEqual([{ url: '/api/v1' }]);
    expect(document.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
    expect(Object.keys(document.paths).length).toBeGreaterThan(100);
  });

  it('documents exactly the routes the app mounts, and nothing else', async () => {
    const document = await fetchDocument();

    const documented = operationsOf(document)
      .map((entry) => entry.key)
      .sort();
    const mounted = collectApiOperations(app.locals.routeTable)
      .map((operation) => `${operation.method} ${operation.fullPath}`)
      .sort();

    expect(documented).toEqual(mounted);
  });

  it('gives every operation a summary, a tag and a success response', async () => {
    const document = await fetchDocument();
    const tagNames = new Set(document.tags.map((tag) => tag.name));

    const problems = [];
    for (const { key, operation } of operationsOf(document)) {
      if (!operation.summary || operation.summary === key) problems.push(`${key}: no summary`);
      if (!operation.tags?.length || !operation.tags.every((tag) => tagNames.has(tag))) {
        problems.push(`${key}: bad tag`);
      }
      if (!operation.responses?.['200'] && !operation.responses?.['201']) {
        problems.push(`${key}: no success response`);
      }
      if (!operation.responses?.['400']) problems.push(`${key}: no validation response`);
    }

    expect(problems).toEqual([]);
  });

  it('marks a route that needs a session as secured, and leaves a public one open', async () => {
    const document = await fetchDocument();

    expect(document.paths['/orders'].get.security).toEqual([{ bearerAuth: [] }]);
    expect(document.paths['/orders'].get.responses['401']).toBeDefined();
    expect(document.paths['/products'].get.security).toBeUndefined();
    expect(document.paths['/products'].get.responses['401']).toBeUndefined();
  });

  it('carries the schema the route actually validates with', async () => {
    const document = await fetchDocument();

    const checkout = document.paths['/orders'].post.requestBody.content['application/json'].schema;

    expect(Object.keys(checkout.properties).sort()).toEqual(
      ['address', 'addressId', 'contactPhone', 'couponCode', 'note'].sort(),
    );
    expect(checkout.required).toContain('contactPhone');
  });

  it('turns the path variables Express writes into OpenAPI ones', async () => {
    const document = await fetchDocument();

    const operation = document.paths['/seller/orders/{id}/transitions'].post;
    const id = operation.parameters.find((parameter) => parameter.name === 'id');

    expect(id).toMatchObject({ in: 'path', required: true });
    expect(id.schema.pattern).toBe('^[a-f0-9]{24}$');
  });

  it('serves Swagger UI over the same document', async () => {
    const page = await request(app).get('/api/v1/docs/').expect(200);

    expect(page.headers['content-type']).toContain('text/html');
    expect(page.text).toContain('swagger-ui');

    // The page is a shell; the document it loads is named in its init script.
    const init = await request(app).get('/api/v1/docs/swagger-ui-init.js').expect(200);
    expect(init.text).toContain('/api/v1/docs/openapi.json');
  });

  it("gives the docs page its own policy, and leaves the API's as narrow as it was", async () => {
    const docs = await request(app).get('/api/v1/docs/').expect(200);
    const api = await request(app).get('/api/v1/products').expect(200);

    expect(docs.headers['content-security-policy']).toContain("default-src 'self'");
    expect(docs.headers['content-security-policy']).toContain("script-src 'self' 'unsafe-inline'");
    expect(api.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('answers 404 for the docs when they are switched off', async () => {
    const { app: quiet } = buildTestApp({ env: { DOCS_ENABLED: 'false' } });

    const response = await request(quiet).get('/api/v1/docs/openapi.json').expect(404);

    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
    await request(quiet).get('/api/v1/docs/').expect(404);
  });
});
