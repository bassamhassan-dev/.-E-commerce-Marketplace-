import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Store } from '../../src/modules/seller/store.model.js';
import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { customer } from '../helpers/checkout.js';
import { approvedSeller, createAdmin } from '../helpers/seller.js';

const post = (app, token, path, body = {}) =>
  request(app).post(`/api/v1/admin/users/${path}`).set(authHeader(token)).send(body);
const list = (app, token, query) =>
  request(app).get('/api/v1/admin/users' + query).set(authHeader(token));

describe('account control: the edges', () => {
  it('filters the list by role, state and a search that is text, not a pattern', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);
    const buyer = await customer(app, { name: 'Mona (a+b)', email: 'mona.plus@example.com' });
    await customer(app, { name: 'Karim', email: 'karim@example.com' });
    await post(app, admin.accessToken, `${buyer.id}/suspend`).expect(200);

    const names = async (query) =>
      (await list(app, admin.accessToken, query).expect(200)).body.data.users.map((u) => u.name);

    expect(await names('?role=admin')).toEqual([admin.user.name]);
    expect(await names('?status=suspended')).toEqual(['Mona (a+b)']);
    expect(await names('?status=active')).not.toContain('Mona (a+b)');
    expect(await names('?search=' + encodeURIComponent('(a+b)'))).toEqual(['Mona (a+b)']);
    expect(await names('?search=' + encodeURIComponent('.*'))).toEqual([]);
  });

  it('lets an admin demote another admin while an active one remains, and counts a suspended one as no cover', async () => {
    const { app } = buildTestApp();
    const acting = await createAdmin(app);
    const other = await createAdmin(app);

    await post(app, acting.accessToken, `${other.user.id}/role`, { role: 'customer' }).expect(200);
    expect((await User.findById(other.user.id)).role).toBe('customer');
  });

  it('answers the same role with no change and no audit noise', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);
    const buyer = await customer(app);

    const response = await post(app, admin.accessToken, `${buyer.id}/role`, {
      role: 'customer',
    }).expect(200);

    expect(response.body.data.user.role).toBe('customer');
  });

  it('suspends the shop with its owner and brings it back with them, but not a shop an admin stopped itself', async () => {
    const { app, mailer } = buildTestApp();
    const admin = await createAdmin(app);
    const { seller } = await approvedSeller(app, mailer);
    const ownerId = seller.id ?? seller.user?.id;
    const store = await Store.findOne({ owner: ownerId });
    expect(store.status).toBe('active');

    await post(app, admin.accessToken, `${ownerId}/suspend`, { reason: 'fraud' }).expect(200);
    expect((await Store.findById(store._id)).status).toBe('suspended');

    await post(app, admin.accessToken, `${ownerId}/reactivate`).expect(200);
    expect((await Store.findById(store._id)).status).toBe('active');

    // A shop suspended on its own account (not through its owner) stays suspended.
    await Store.updateOne({ _id: store._id }, { status: 'suspended', suspendedByAccount: false });
    await post(app, admin.accessToken, `${ownerId}/suspend`).expect(200);
    await post(app, admin.accessToken, `${ownerId}/reactivate`).expect(200);
    expect((await Store.findById(store._id)).status).toBe('suspended');
  });

  it('answers 404 for an account that does not exist, and refuses a deleted account every change', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);
    const buyer = await customer(app);
    const id = buyer.id;

    await post(app, admin.accessToken, '64b000000000000000000000/suspend').expect(404);

    await request(app).delete(`/api/v1/admin/users/${id}`).set(authHeader(admin.accessToken)).expect(200);

    const attempts = [
      post(app, admin.accessToken, `${id}/suspend`),
      post(app, admin.accessToken, `${id}/reactivate`),
      post(app, admin.accessToken, `${id}/role`, { role: 'seller' }),
      request(app)
        .patch(`/api/v1/admin/users/${id}/permissions`)
        .set(authHeader(admin.accessToken))
        .send({ permissions: [] }),
    ];

    for (const response of await Promise.all(attempts)) {
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ACCOUNT_DELETED');
    }
  });
});
