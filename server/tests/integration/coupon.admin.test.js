import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Coupon } from '../../src/modules/coupon/coupon.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, register } from '../helpers/auth.js';
import { createAdmin } from '../helpers/seller.js';

const HOUR = 60 * 60 * 1000;

const create = (app, token, overrides = {}) =>
  request(app)
    .post('/api/v1/admin/coupons')
    .set(authHeader(token))
    .send({
      code: 'SAVE10',
      type: 'percentage',
      value: 10,
      minOrderTotal: 0,
      startsAt: new Date(Date.now() - HOUR).toISOString(),
      expiresAt: new Date(Date.now() + 24 * HOUR).toISOString(),
      ...overrides,
    });

const patch = (app, token, id, body) =>
  request(app).patch(`/api/v1/admin/coupons/${id}`).set(authHeader(token)).send(body);

const setActive = (app, token, id, body) =>
  request(app).post(`/api/v1/admin/coupons/${id}/active`).set(authHeader(token)).send(body);

async function setup() {
  const { app } = buildTestApp();
  const admin = await createAdmin(app);
  const created = await create(app, admin.accessToken).expect(201);

  return { app, admin, id: created.body.data.coupon.id };
}

describe('coupon editing', () => {
  it('changes the value of a coupon and keeps the rest', async () => {
    const { app, admin, id } = await setup();

    await patch(app, admin.accessToken, id, { value: 25 }).expect(200);

    const row = await Coupon.findById(id);
    expect(row.value).toBe(25);
    expect(row.code).toBe('SAVE10');
  });

  it('refuses an edit that breaks the coupon\'s own rules', async () => {
    const { app, admin, id } = await setup();

    const percent = await patch(app, admin.accessToken, id, { value: 150 }).expect(422);
    expect(percent.body.error.code).toBe('COUPON_RULES');

    const window = await patch(app, admin.accessToken, id, {
      expiresAt: new Date(Date.now() - 48 * HOUR).toISOString(),
    }).expect(422);
    expect(window.body.error.code).toBe('COUPON_RULES');

    const fixed = await patch(app, admin.accessToken, id, { type: 'fixed', value: 5000 }).expect(422);
    expect(fixed.body.error.code).toBe('COUPON_RULES');

    expect((await Coupon.findById(id)).value).toBe(10);
  });

  it('will not rename a coupon onto another one\'s code, in any case', async () => {
    const { app, admin, id } = await setup();
    await create(app, admin.accessToken, { code: 'OTHER' }).expect(201);

    const response = await patch(app, admin.accessToken, id, { code: 'other' }).expect(409);
    expect(response.body.error.code).toBe('COUPON_CODE_TAKEN');

    await patch(app, admin.accessToken, id, { code: 'save10' }).expect(200);
  });

  it('refuses an empty edit, a bad id, and a coupon that does not exist', async () => {
    const { app, admin, id } = await setup();

    await patch(app, admin.accessToken, id, {}).expect(422);
    await patch(app, admin.accessToken, 'nope', { value: 5 }).expect(422);
    const missing = await patch(app, admin.accessToken, '0'.repeat(24), { value: 5 }).expect(404);
    expect(missing.body.error.code).toBe('COUPON_NOT_FOUND');
  });

  it('switches a coupon off and on, and the list can be filtered by it', async () => {
    const { app, admin, id } = await setup();

    await setActive(app, admin.accessToken, id, { active: false }).expect(200);
    expect((await Coupon.findById(id)).active).toBe(false);

    const off = await request(app)
      .get('/api/v1/admin/coupons?active=false')
      .set(authHeader(admin.accessToken))
      .expect(200);
    expect(off.body.data.coupons).toHaveLength(1);

    const on = await request(app)
      .get('/api/v1/admin/coupons?active=true')
      .set(authHeader(admin.accessToken))
      .expect(200);
    expect(on.body.data.coupons).toHaveLength(0);

    await setActive(app, admin.accessToken, id, { active: true }).expect(200);
    await setActive(app, admin.accessToken, id, { active: 'yes' }).expect(422);
    await setActive(app, admin.accessToken, '0'.repeat(24), { active: true }).expect(404);
  });

  it('is shut to a buyer and a visitor', async () => {
    const { app, id } = await setup();
    const { response } = await register(app);
    const buyer = response.body.data.accessToken;

    await patch(app, buyer, id, { value: 99 }).expect(403);
    await setActive(app, buyer, id, { active: false }).expect(403);
    await request(app).patch(`/api/v1/admin/coupons/${id}`).send({ value: 99 }).expect(401);
    expect((await Coupon.findById(id)).value).toBe(10);
  });
});
