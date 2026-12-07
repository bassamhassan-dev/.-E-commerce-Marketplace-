import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { User } from '../../src/modules/user/user.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { customer } from '../helpers/checkout.js';
import { approvedSeller } from '../helpers/seller.js';

/**
 * OPEN-15: the capabilities live on the account, not only on the role.
 *
 * The gate re-reads the account on every request, so a permission granted or
 * taken away here is in force on the next call without a new token.
 */
describe('the permission list on the account', () => {
  it('lets an account hold a capability its role does not give it', async () => {
    const { app } = buildTestApp();
    const buyer = await customer(app);

    await request(app)
      .get('/api/v1/admin/orders')
      .set(authHeader(buyer.accessToken))
      .expect(403);

    await User.updateOne({ _id: buyer.id }, { $set: { permissions: ['admin.orders:read'] } });

    await request(app)
      .get('/api/v1/admin/orders')
      .set(authHeader(buyer.accessToken))
      .expect(200);
  });

  it('takes the capability away again when the list is emptied', async () => {
    const { app } = buildTestApp();
    const buyer = await customer(app);

    await User.updateOne({ _id: buyer.id }, { $set: { permissions: ['admin.orders:read'] } });
    await request(app).get('/api/v1/admin/orders').set(authHeader(buyer.accessToken)).expect(200);

    await User.updateOne({ _id: buyer.id }, { $set: { permissions: [] } });
    await request(app).get('/api/v1/admin/orders').set(authHeader(buyer.accessToken)).expect(403);
  });

  it('lets an admin grant a capability from the panel', async () => {
    const { app, mailer } = buildTestApp();
    const { admin } = await approvedSeller(app, mailer);
    const buyer = await customer(app);

    const granted = await request(app)
      .patch(`/api/v1/admin/users/${buyer.id}/permissions`)
      .set(authHeader(admin.accessToken))
      .send({ permissions: ['admin.orders:read'] })
      .expect(200);

    expect(granted.body.data.user.permissions).toEqual(['admin.orders:read']);

    await request(app)
      .get('/api/v1/admin/orders')
      .set(authHeader(buyer.accessToken))
      .expect(200);
  });

  it('refuses a permission name the catalogue does not have', async () => {
    const { app, mailer } = buildTestApp();
    const { admin } = await approvedSeller(app, mailer);
    const buyer = await customer(app);

    await request(app)
      .patch(`/api/v1/admin/users/${buyer.id}/permissions`)
      .set(authHeader(admin.accessToken))
      .send({ permissions: ['admin.everything:do'] })
      .expect(422);
  });

  it('ignores a permission name that is not in the catalogue', async () => {
    const { app } = buildTestApp();
    const buyer = await customer(app);

    await User.updateOne(
      { _id: buyer.id },
      { $set: { permissions: ['admin.everything:do', 'admin.orders:read'] } },
    );

    // The known name works, the invented one grants nothing.
    await request(app).get('/api/v1/admin/orders').set(authHeader(buyer.accessToken)).expect(200);
    await request(app)
      .get('/api/v1/admin/users')
      .set(authHeader(buyer.accessToken))
      .expect(403);
  });
});
