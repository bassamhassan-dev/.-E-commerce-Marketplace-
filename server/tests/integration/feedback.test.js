import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Feedback } from '../../src/modules/feedback/feedback.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, register } from '../helpers/auth.js';

function send(app, body, accessToken) {
  const call = request(app).post('/api/v1/feedback');
  if (accessToken) call.set(authHeader(accessToken));

  return call.send(body);
}

describe('site feedback', () => {
  it('takes a message from a visitor who leaves an address', async () => {
    const { app } = buildTestApp();

    const response = await send(app, {
      type: 'suggestion',
      message: 'نفسي يبقى فيه فلتر بالسعر في صفحة القسم.',
      email: 'visitor@example.com',
      page: '/',
    }).expect(201);

    expect(response.body.data.received).toBe(true);

    const row = await Feedback.findById(response.body.data.id);
    expect(row.user).toBeUndefined();
    expect(row.email).toBe('visitor@example.com');
    expect(row.status).toBe('new');
  });

  it('refuses a visitor message with no address to answer', async () => {
    const { app } = buildTestApp();

    const response = await send(app, {
      type: 'bug',
      message: 'صفحة المنتج بتفتح فاضية على الموبايل.',
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details[0].field).toBe('email');
  });

  it('ties a signed-in message to the account, not to the typed address', async () => {
    const { app } = buildTestApp();
    const { response } = await register(app, { name: 'Bassam Hassan' });

    const created = await send(
      app,
      {
        type: 'complaint',
        message: 'الطلب اتأخر يومين عن الميعاد المكتوب.',
        email: 'someone-else@example.com',
      },
      response.body.data.accessToken,
    ).expect(201);

    const row = await Feedback.findById(created.body.data.id);
    expect(String(row.user)).toBe(response.body.data.user.id);
    expect(row.email).toBe(response.body.data.user.email);
    expect(row.name).toBe('Bassam Hassan');
  });

  it('refuses a message too short to be anything', async () => {
    const { app } = buildTestApp();

    const response = await send(app, {
      message: 'سيء',
      email: 'visitor@example.com',
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
