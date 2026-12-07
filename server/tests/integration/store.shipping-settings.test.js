import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Store } from '../../src/modules/seller/store.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { approvedSeller } from '../helpers/seller.js';

const { app, mailer } = buildTestApp();

const RATES = { cairo: 5000, giza: 6000 };

function saveShipping(accessToken, body) {
  return request(app).patch('/api/v1/seller/store/shipping').set(authHeader(accessToken)).send(body);
}

function saveCompanies(accessToken, companies) {
  return request(app)
    .put('/api/v1/seller/store/shipping-companies')
    .set(authHeader(accessToken))
    .send({ companies });
}

/**
 * OPEN-07: the checkout shows the buyer a fee and a wait before they confirm,
 * and both come from the store's own shipping settings. The courier the seller
 * ships with is a setting too, because the seller decides it after the order
 * arrives, not at checkout.
 */
describe('the store shipping settings', () => {
  it('saves the duration and the default courier next to the rates', async () => {
    const { seller } = await approvedSeller(app, mailer);

    await saveCompanies(seller.accessToken, [
      { name: 'Aramex', trackingUrlPattern: 'https://www.aramex.com/track/{tracking}' },
      { name: 'Bosta' },
    ]).expect(200);

    const saved = await saveShipping(seller.accessToken, {
      rates: RATES,
      duration: { minDays: 2, maxDays: 5 },
      defaultCompany: 'Bosta',
    }).expect(200);

    expect(saved.body.data.store.shippingRates).toEqual(RATES);
    expect(saved.body.data.store.shippingDuration).toEqual({ minDays: 2, maxDays: 5 });
    expect(saved.body.data.store.defaultShippingCompany).toBe('Bosta');
  });

  it('keeps the duration when only the rates are sent again', async () => {
    const { seller } = await approvedSeller(app, mailer);

    await saveShipping(seller.accessToken, {
      rates: RATES,
      duration: { minDays: 1, maxDays: 3 },
    }).expect(200);

    const saved = await saveShipping(seller.accessToken, { rates: { cairo: 7000 } }).expect(200);

    expect(saved.body.data.store.shippingDuration).toEqual({ minDays: 1, maxDays: 3 });
    expect(saved.body.data.store.shippingRates).toEqual({ cairo: 7000 });
  });

  it('refuses a duration whose shortest day is after its longest', async () => {
    const { seller } = await approvedSeller(app, mailer);

    const response = await saveShipping(seller.accessToken, {
      rates: RATES,
      duration: { minDays: 6, maxDays: 2 },
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('refuses a default courier the store never registered', async () => {
    const { seller } = await approvedSeller(app, mailer);

    await saveCompanies(seller.accessToken, [{ name: 'Aramex' }]).expect(200);

    const response = await saveShipping(seller.accessToken, {
      rates: RATES,
      defaultCompany: 'A courier that does not exist',
    }).expect(422);

    expect(response.body.error.code).toBe('SHIPPING_COMPANY_UNKNOWN');
  });

  it('clears the default when that courier leaves the list', async () => {
    const { seller, storeId } = await approvedSeller(app, mailer);

    await saveCompanies(seller.accessToken, [{ name: 'Aramex' }, { name: 'Bosta' }]).expect(200);
    await saveShipping(seller.accessToken, { rates: RATES, defaultCompany: 'Bosta' }).expect(200);

    await saveCompanies(seller.accessToken, [{ name: 'Aramex' }]).expect(200);

    const store = await Store.findById(storeId);
    expect(store.defaultShippingCompany ?? null).toBeNull();
  });
});
