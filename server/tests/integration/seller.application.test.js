import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { authHeader, createUser, login, register, uniqueEmail } from '../helpers/auth.js';
import { APPLICATION, registerVerifiedSeller, submitApplication } from '../helpers/seller.js';

const { app, mailer } = buildTestApp();

describe('POST /api/v1/seller/application', () => {
  it('accepts an application from a confirmed seller', async () => {
    const seller = await registerVerifiedSeller(app, mailer);

    const response = await submitApplication(app, seller.accessToken).expect(201);
    const application = response.body.data.application;

    expect(application).toMatchObject({
      status: 'pending',
      storeName: APPLICATION.storeName,
      phone: APPLICATION.phone,
      storeId: null,
    });
    expect(application.storeSlug).toBe('cairo-books');
    expect(application.termsAcceptedAt).toBeTruthy();
    expect(application.seller).toMatchObject({ email: seller.payload.email, emailVerified: true });
  });

  it('refuses an application from a seller who has not confirmed the email', async () => {
    const { response } = await register(app, { role: 'seller' });

    const attempt = await submitApplication(app, response.body.data.accessToken).expect(403);

    expect(attempt.body.error.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('refuses a customer and an admin', async () => {
    const customer = await createUser({ emailVerified: true });
    const customerLogin = await login(app, { email: customer.email }).expect(200);
    await submitApplication(app, customerLogin.body.data.accessToken).expect(403);

    const admin = await createUser({ role: 'admin', emailVerified: true });
    const adminLogin = await login(app, { email: admin.email }).expect(200);
    const adminAttempt = await submitApplication(app, adminLogin.body.data.accessToken).expect(403);

    expect(adminAttempt.body.error.code).toBe('ROLE_FORBIDDEN');
  });

  it('allows one application per account', async () => {
    const seller = await registerVerifiedSeller(app, mailer);
    await submitApplication(app, seller.accessToken).expect(201);

    const second = await submitApplication(app, seller.accessToken).expect(409);

    expect(second.body.error.code).toBe('SELLER_APPLICATION_EXISTS');
  });

  it('validates the application before storing anything', async () => {
    const seller = await registerVerifiedSeller(app, mailer);

    const noTerms = await submitApplication(app, seller.accessToken, { termsAccepted: false });
    expect(noTerms.status).toBe(422);
    expect(noTerms.body.error.details.map((detail) => detail.field)).toContain(
      'body.termsAccepted',
    );

    const badPhone = await submitApplication(app, seller.accessToken, { phone: '12345' });
    expect(badPhone.status).toBe(422);
    expect(badPhone.body.error.details.map((detail) => detail.field)).toContain('body.phone');

    const shortDescription = await submitApplication(app, seller.accessToken, {
      storeDescription: 'كتب',
    });
    expect(shortDescription.status).toBe(422);
  });

  it('makes a usable slug even when the store name is Arabic', async () => {
    const seller = await registerVerifiedSeller(app, mailer);

    const response = await submitApplication(app, seller.accessToken, {
      storeName: 'مكتبة القاهرة',
    }).expect(201);

    expect(response.body.data.application.storeSlug).toMatch(/^store-[a-f0-9]{6}$/);
  });

  it('gives two stores with the same name different slugs', async () => {
    const first = await registerVerifiedSeller(app, mailer, { email: uniqueEmail('first') });
    const second = await registerVerifiedSeller(app, mailer, { email: uniqueEmail('second') });

    const firstResponse = await submitApplication(app, first.accessToken).expect(201);
    const secondResponse = await submitApplication(app, second.accessToken).expect(201);

    expect(firstResponse.body.data.application.storeSlug).not.toBe(
      secondResponse.body.data.application.storeSlug,
    );
  });
});

describe('GET and PATCH /api/v1/seller/application', () => {
  it('shows the application and no store while it is pending', async () => {
    const seller = await registerVerifiedSeller(app, mailer);
    await submitApplication(app, seller.accessToken).expect(201);

    const response = await request(app)
      .get('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .expect(200);

    expect(response.body.data.application.status).toBe('pending');
    expect(response.body.data.store).toBeNull();
  });

  it('returns nulls before the first application', async () => {
    const seller = await registerVerifiedSeller(app, mailer);

    const response = await request(app)
      .get('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .expect(200);

    expect(response.body.data).toEqual({ application: null, store: null });
  });

  it('lets the seller edit a pending application', async () => {
    const seller = await registerVerifiedSeller(app, mailer);
    await submitApplication(app, seller.accessToken).expect(201);

    const response = await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({ storeDescription: 'كتب أطفال ومستلزمات مدرسية، توصيل لكل المحافظات' })
      .expect(200);

    expect(response.body.data.application.status).toBe('pending');
    expect(response.body.data.application.storeDescription).toContain('أطفال');
  });

  it('rejects an empty edit', async () => {
    const seller = await registerVerifiedSeller(app, mailer);
    await submitApplication(app, seller.accessToken).expect(201);

    await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({})
      .expect(422);
  });
});
