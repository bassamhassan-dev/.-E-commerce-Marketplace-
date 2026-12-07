import request from 'supertest';

import {
  authHeader,
  createUser,
  login,
  register,
  uniqueEmail,
  verificationTokenFrom,
} from './auth.js';

export const APPLICATION = Object.freeze({
  storeName: 'Cairo Books',
  storeDescription: 'كتب عربية وإنجليزية، وتوصيل لكل محافظات مصر',
  phone: '01012345678',
  payoutMethod: { type: 'wallet', accountName: 'Cairo Books', accountNumber: '01012345678' },
  termsAccepted: true,
});

/** Registers a seller through the API and confirms the email with the mailed token. */
export async function registerVerifiedSeller(app, mailer, overrides = {}) {
  const { response, payload } = await register(app, { role: 'seller', ...overrides });
  const token = verificationTokenFrom(mailer);

  await request(app).post('/api/v1/auth/verify-email').send({ token }).expect(200);

  return {
    payload,
    id: response.body.data.user.id,
    accessToken: response.body.data.accessToken,
    response,
  };
}

export async function createAdmin(app, overrides = {}) {
  const user = await createUser({
    role: 'admin',
    email: uniqueEmail('admin'),
    emailVerified: true,
    ...overrides,
  });
  const response = await login(app, { email: user.email }).expect(200);

  return { user, accessToken: response.body.data.accessToken };
}

export function submitApplication(app, accessToken, overrides = {}) {
  return request(app)
    .post('/api/v1/seller/application')
    .set(authHeader(accessToken))
    .send({ ...APPLICATION, ...overrides });
}

export function approveApplication(app, accessToken, applicationId) {
  return request(app)
    .post(`/api/v1/admin/seller-applications/${applicationId}/approve`)
    .set(authHeader(accessToken));
}

/** A second (or third) approved seller, for tests that need two stores. */
export async function registerApprovedSeller(app, mailer, admin, { email, storeName } = {}) {
  const seller = await registerVerifiedSeller(app, mailer, { email });
  const application = await submitApplication(app, seller.accessToken, {
    storeName: storeName ?? 'Second Store',
    storeDescription: 'متجر تاني للاختبار، بوصف كافي لتحقق القواعد',
    payoutMethod: {
      type: 'wallet',
      accountName: storeName ?? 'Second',
      accountNumber: '01098765432',
    },
  }).expect(201);

  const approved = await approveApplication(
    app,
    admin.accessToken,
    application.body.data.application.id,
  ).expect(200);

  return {
    seller,
    applicationId: application.body.data.application.id,
    storeId: approved.body.data.store.id,
  };
}

/** The whole happy path: seller applies, admin approves, store exists. */
export async function approvedSeller(app, mailer) {
  const seller = await registerVerifiedSeller(app, mailer);
  const application = await submitApplication(app, seller.accessToken).expect(201);
  const admin = await createAdmin(app);
  const approved = await approveApplication(
    app,
    admin.accessToken,
    application.body.data.application.id,
  ).expect(200);

  return {
    seller,
    admin,
    applicationId: application.body.data.application.id,
    storeId: approved.body.data.store.id,
    store: approved.body.data.store,
  };
}
