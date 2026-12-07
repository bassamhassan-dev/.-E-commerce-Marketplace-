import { Router } from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { AppError } from '../../src/shared/errors/app-error.js';
import { ERROR_DEFINITIONS } from '../../src/shared/errors/error-codes.js';
import { asyncHandler } from '../../src/shared/utils/async-handler.js';
import { sendSuccess } from '../../src/shared/utils/response.js';
import { buildTestApp } from '../helpers/app.js';

function failureRouter() {
  const router = Router();

  router.get('/app-error', () => {
    throw new AppError('NOT_FOUND', 'Store not found');
  });

  router.get('/zod', () => {
    z.object({ email: z.string().email(), age: z.number() }).parse({ email: 'not-an-email' });
  });

  router.get('/mongoose-validation', () => {
    const error = new mongoose.Error.ValidationError();
    error.addError(
      'email',
      new mongoose.Error.ValidatorError({ path: 'email', message: 'Email is required' }),
    );
    throw error;
  });

  router.get('/duplicate-key', () => {
    const error = new Error('E11000 duplicate key');
    error.code = 11000;
    error.keyValue = { email: 'someone@example.com' };
    throw error;
  });

  router.get('/expired-token', () => {
    const error = new Error('jwt expired');
    error.name = 'TokenExpiredError';
    throw error;
  });

  router.get('/bad-json', () => {
    const error = new SyntaxError('Unexpected token } in JSON');
    error.body = '{bad}';
    throw error;
  });

  router.get('/boom', () => {
    throw new Error('connection string contains a secret');
  });

  router.get(
    '/async-boom',
    asyncHandler(async () => {
      throw new AppError('FORBIDDEN', 'Nope');
    }),
  );

  router.get('/success', (_req, res) => sendSuccess(res, { ok: true }));

  return router;
}

function appWithFailures(env = {}) {
  const { app } = buildTestApp({
    env,
    extraRouters: [{ path: '/test', handler: failureRouter() }],
  });
  return app;
}

describe('error handling', () => {
  const app = appWithFailures();

  it('sends an AppError with its code, message and status', async () => {
    const response = await request(app).get('/test/app-error').expect(404);

    expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Store not found' });
    expect(response.body.requestId).toBe(response.headers['x-request-id']);
  });

  it('turns a ZodError into VALIDATION_ERROR with per-field details', async () => {
    const response = await request(app).get('/test/zod').expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        { field: 'email', message: expect.stringMatching(/email/i) },
        { field: 'age', message: expect.any(String) },
      ]),
    );
  });

  it('turns a Mongoose ValidationError into VALIDATION_ERROR', async () => {
    const response = await request(app).get('/test/mongoose-validation').expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([{ field: 'email', message: 'Email is required' }]);
  });

  it('turns a duplicate key error into DUPLICATE_KEY', async () => {
    const response = await request(app).get('/test/duplicate-key').expect(409);

    expect(response.body.error.code).toBe('DUPLICATE_KEY');
    expect(response.body.error.details).toEqual([{ field: 'email', message: 'already taken' }]);
  });

  it('turns an expired JWT into TOKEN_EXPIRED', async () => {
    const response = await request(app).get('/test/expired-token').expect(401);

    expect(response.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('turns a broken JSON body into VALIDATION_ERROR', async () => {
    const response = await request(app).get('/test/bad-json').expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { field: 'body', message: 'Body is not valid JSON' },
    ]);
  });

  it('hides the details of an unexpected error in development', async () => {
    const response = await request(app).get('/test/boom').expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(response.body.error.message).toBe('Something went wrong');
    expect(JSON.stringify(response.body)).not.toContain('secret');
  });

  it('hides the details of an unexpected error in production too', async () => {
    const productionApp = appWithFailures({
      NODE_ENV: 'production',
      SMTP_HOST: 'smtp.test.local',
      MAIL_FROM: 'no-reply@test.local',
    });

    const response = await request(productionApp).get('/test/boom').expect(500);

    expect(response.body.error).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Something went wrong',
    });
  });

  it('catches errors thrown inside an async handler', async () => {
    const response = await request(app).get('/test/async-boom').expect(403);

    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('returns ROUTE_NOT_FOUND for an unknown route', async () => {
    const response = await request(app).get('/api/v1/nope').expect(404);

    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('wraps successful responses in { data }', async () => {
    const response = await request(app).get('/test/success').expect(200);

    expect(response.body).toEqual({ data: { ok: true } });
  });

  it('gives every error code a status between 400 and 599', () => {
    for (const [code, definition] of Object.entries(ERROR_DEFINITIONS)) {
      expect(definition.status, code).toBeGreaterThanOrEqual(400);
      expect(definition.status, code).toBeLessThan(600);
      expect(definition.message, code).toBeTruthy();
    }
  });
});
