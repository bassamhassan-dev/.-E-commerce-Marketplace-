import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';

describe('GET /health', () => {
  it('reports the process and the database as healthy', async () => {
    const { app } = buildTestApp();

    const response = await request(app).get('/health').expect(200);

    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.database).toEqual({
      connected: true,
      replicaSet: 'rs0',
      transactions: true,
    });
    expect(response.body.data.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('says so when the deployment cannot run transactions', async () => {
    const { app } = buildTestApp({ supportsTransactions: false });

    const response = await request(app).get('/health').expect(200);

    expect(response.body.data.database.transactions).toBe(false);
    expect(response.body.data.database.replicaSet).toBeNull();
  });
});
