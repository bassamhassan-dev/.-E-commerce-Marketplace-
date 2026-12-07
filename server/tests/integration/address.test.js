import { describe, expect, it } from 'vitest';
import request from 'supertest';

import { Address } from '../../src/modules/address/address.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { createAddress, customer } from '../helpers/checkout.js';

async function setup() {
  const { app } = buildTestApp();

  return { app, buyer: await customer(app) };
}

describe('addresses', () => {
  it('makes the first address the default', async () => {
    const { app, buyer } = await setup();

    const created = await createAddress(app, buyer.accessToken).expect(201);

    expect(created.body.data.address.isDefault).toBe(true);
    expect(created.body.data.address.governorate).toBe('cairo');
  });

  it('stores one phone form however it was typed', async () => {
    const { app, buyer } = await setup();

    const created = await createAddress(app, buyer.accessToken, {
      phone: '+20 101 234 5678',
    }).expect(201);

    expect(created.body.data.address.phone).toBe('01012345678');
  });

  it('moves the default when another address is chosen', async () => {
    const { app, buyer } = await setup();

    await createAddress(app, buyer.accessToken).expect(201);
    const second = await createAddress(app, buyer.accessToken, {
      label: 'Work',
      street: 'Corniche Road 40',
    }).expect(201);

    expect(second.body.data.address.isDefault).toBe(false);

    const chosen = await request(app)
      .post(`/api/v1/addresses/${second.body.data.address.id}/default`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(chosen.body.data.address.isDefault).toBe(true);

    const list = await request(app)
      .get('/api/v1/addresses')
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(list.body.data.addresses.filter((address) => address.isDefault)).toHaveLength(1);
    expect(list.body.data.addresses[0].id).toBe(second.body.data.address.id);
  });

  it('refuses a governorate that is not on the list', async () => {
    const { app, buyer } = await setup();

    const response = await createAddress(app, buyer.accessToken, {
      governorate: 'cairo-ish',
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('hides another customer address behind a 404', async () => {
    const { app, buyer } = await setup();
    const other = await customer(app);

    const created = await createAddress(app, buyer.accessToken).expect(201);

    const response = await request(app)
      .patch(`/api/v1/addresses/${created.body.data.address.id}`)
      .set(authHeader(other.accessToken))
      .send({ street: 'Somewhere else 1' })
      .expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('promotes another address when the default one is deleted', async () => {
    const { app, buyer } = await setup();

    const first = await createAddress(app, buyer.accessToken).expect(201);
    const second = await createAddress(app, buyer.accessToken, { label: 'Work' }).expect(201);

    await request(app)
      .delete(`/api/v1/addresses/${first.body.data.address.id}`)
      .set(authHeader(buyer.accessToken))
      .expect(200);

    const list = await request(app)
      .get('/api/v1/addresses')
      .set(authHeader(buyer.accessToken))
      .expect(200);

    expect(list.body.data.addresses).toHaveLength(1);
    expect(list.body.data.addresses[0].id).toBe(second.body.data.address.id);
    expect(list.body.data.addresses[0].isDefault).toBe(true);
  });

  it('caps how many addresses one account can save', async () => {
    const { app, buyer } = await setup();

    await Address.insertMany(
      Array.from({ length: 15 }, (_, index) => ({
        customer: buyer.id,
        recipientName: 'Bassam Hassan',
        phone: '01012345678',
        governorate: 'cairo',
        city: 'Cairo',
        street: `Street ${index}`,
      })),
    );

    const response = await createAddress(app, buyer.accessToken).expect(409);

    expect(response.body.error.code).toBe('ADDRESS_LIMIT_REACHED');
  });
});
