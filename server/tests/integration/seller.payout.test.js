import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { SellerProfile } from '../../src/modules/seller/seller-profile.model.js';
import { createFieldEncryptor } from '../../src/shared/crypto/field-encryption.js';
import { buildTestApp } from '../helpers/app.js';
import { PASSWORD, authHeader } from '../helpers/auth.js';
import {
  APPLICATION,
  approvedSeller,
  approveApplication,
  createAdmin,
  registerVerifiedSeller,
  submitApplication,
} from '../helpers/seller.js';

const encryptor = createFieldEncryptor({ key: process.env.PAYOUT_ENCRYPTION_KEY });

// Deliberately different from the phone number in APPLICATION, so a test that
// looks for the account number in a response body cannot match the phone.
const ACCOUNT = '01098765432';

const withPayout = (overrides = {}) => ({
  ...overrides,
  payoutMethod: { type: 'wallet', accountName: 'Cairo Books', accountNumber: ACCOUNT },
});

const apply = (app, accessToken, overrides = {}) =>
  submitApplication(app, accessToken, withPayout(overrides));

async function storedAccount(userId) {
  const profile = await SellerProfile.findOne({ user: userId });

  return profile.payoutMethod.accountNumber;
}

describe('payout account number', () => {
  it('is stored encrypted, never as the number the seller typed', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);

    await apply(app, seller.accessToken).expect(201);

    const stored = await storedAccount(seller.id);

    expect(stored).not.toBe(ACCOUNT);
    expect(stored).not.toContain(ACCOUNT);
    expect(encryptor.isEncrypted(stored)).toBe(true);
    expect(encryptor.decrypt(stored)).toBe(ACCOUNT);
  });

  it('comes back masked to the seller, never in full', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    await apply(app, seller.accessToken).expect(201);

    const response = await request(app)
      .get('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .expect(200);

    const payout = response.body.data.application.payoutMethod;

    expect(payout.accountNumber).toBeNull();
    expect(payout.accountNumberMasked).toBe('••••5432');
    expect(JSON.stringify(response.body)).not.toContain(ACCOUNT);
  });

  it('also masks the number in the create and update responses', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);

    const created = await apply(app, seller.accessToken).expect(201);
    expect(JSON.stringify(created.body)).not.toContain(ACCOUNT);
    expect(created.body.data.application.payoutMethod.accountNumberMasked).toBe('••••5432');

    const updated = await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({
        payoutMethod: { type: 'bank', accountName: 'Cairo Books', accountNumber: '1234567890123' },
      })
      .expect(200);

    expect(updated.body.data.application.payoutMethod.accountNumber).toBeNull();
    expect(updated.body.data.application.payoutMethod.accountNumberMasked).toBe('••••0123');
    expect(JSON.stringify(updated.body)).not.toContain('1234567890123');

    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe('1234567890123');
  });

  it('comes back in full to the admin, on the single application and on the list', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    const created = await apply(app, seller.accessToken).expect(201);
    const admin = await createAdmin(app);

    const single = await request(app)
      .get(`/api/v1/admin/seller-applications/${created.body.data.application.id}`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(single.body.data.application.payoutMethod.accountNumber).toBe(ACCOUNT);
    expect(single.body.data.application.payoutMethod.accountNumberMasked).toBe('••••5432');

    const list = await request(app)
      .get('/api/v1/admin/seller-applications')
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(list.body.data[0].payoutMethod.accountNumber).toBe(ACCOUNT);
  });

  it('is still in full in the approve response, after the application moves on', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    const created = await apply(app, seller.accessToken).expect(201);
    const admin = await createAdmin(app);

    const approved = await request(app)
      .post(`/api/v1/admin/seller-applications/${created.body.data.application.id}/approve`)
      .set(authHeader(admin.accessToken))
      .expect(200);

    expect(approved.body.data.application.payoutMethod.accountNumber).toBe(ACCOUNT);
  });

  it('refuses to save a masked value back as the account number', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    await apply(app, seller.accessToken).expect(201);

    const response = await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({
        payoutMethod: { type: 'wallet', accountName: 'Cairo Books', accountNumber: '••••5432' },
      })
      .expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe(ACCOUNT);
  });

  /* The screen shows the last four digits and says an empty field keeps the
     account, so a save that leaves the number out must keep the one on file
     instead of overwriting it with nothing. */
  it('keeps the number when the settings screen saves without one', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    await apply(app, seller.accessToken).expect(201);

    const updated = await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({ payoutMethod: { type: 'wallet', accountName: 'Cairo Books And More' } })
      .expect(200);

    expect(updated.body.data.application.payoutMethod.accountName).toBe('Cairo Books And More');
    expect(updated.body.data.application.payoutMethod.accountNumber).toBeNull();
    expect(updated.body.data.application.payoutMethod.accountNumberMasked).toBe('••••5432');
    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe(ACCOUNT);
  });

  it('refuses a switch of account type that arrives without a number', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    await apply(app, seller.accessToken).expect(201);

    const response = await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({ payoutMethod: { type: 'bank', accountName: 'Cairo Books' } })
      .expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const profile = await SellerProfile.findOne({ user: seller.id });
    expect(profile.payoutMethod.type).toBe('wallet');
    expect(encryptor.decrypt(profile.payoutMethod.accountNumber)).toBe(ACCOUNT);
  });

  it('still refuses an empty field when nothing is on file to keep', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    await apply(app, seller.accessToken).expect(201);
    await SellerProfile.updateOne(
      { user: seller.id },
      { $unset: { 'payoutMethod.accountNumber': 1 } },
    );

    const response = await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({ payoutMethod: { type: 'wallet', accountName: 'Cairo Books' } })
      .expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('switches the type and the number together in one save', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);
    await apply(app, seller.accessToken).expect(201);

    await request(app)
      .patch('/api/v1/seller/application')
      .set(authHeader(seller.accessToken))
      .send({
        payoutMethod: { type: 'bank', accountName: 'Cairo Books', accountNumber: '1234567890123' },
      })
      .expect(200);

    const profile = await SellerProfile.findOne({ user: seller.id });
    expect(profile.payoutMethod.type).toBe('bank');
    expect(encryptor.decrypt(profile.payoutMethod.accountNumber)).toBe('1234567890123');
  });

  it('keeps the application fixture encrypted on the happy path too', async () => {
    const { app, mailer } = buildTestApp();
    const { seller } = await approvedSeller(app, mailer);

    const stored = await storedAccount(seller.id);

    expect(stored).not.toBe(APPLICATION.payoutMethod.accountNumber);
    expect(encryptor.decrypt(stored)).toBe(APPLICATION.payoutMethod.accountNumber);
  });
});

/* The payout destination has its own write, because an approved application can
   no longer be edited and the account the money lands in has to stay current
   for as long as the shop sells. */
describe('PATCH /seller/payout', () => {
  const change = (app, accessToken, body) =>
    request(app).patch('/api/v1/seller/payout').set(authHeader(accessToken)).send(body);

  async function approved(app, mailer) {
    const seller = await registerVerifiedSeller(app, mailer);
    const created = await apply(app, seller.accessToken).expect(201);
    const admin = await createAdmin(app);

    await approveApplication(app, admin.accessToken, created.body.data.application.id).expect(200);

    return seller;
  }

  it('refuses a wrong password and leaves the account on file alone', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await approved(app, mailer);
    mailer.clearOutbox();

    const response = await change(app, seller.accessToken, {
      type: 'bank',
      accountName: 'Cairo Books',
      accountNumber: '1234567890123',
      password: 'WrongPass123',
    }).expect(400);

    expect(response.body.error.code).toBe('PASSWORD_MISMATCH');
    expect(JSON.stringify(response.body)).not.toContain('1234567890123');
    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe(ACCOUNT);
    expect(mailer.outbox).toHaveLength(0);
    expect(await AuditLog.countDocuments({ action: 'seller.payout.change' })).toBe(0);
  });

  it('asks for a password at all', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await approved(app, mailer);

    const response = await change(app, seller.accessToken, {
      type: 'wallet',
      accountName: 'Cairo Books',
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe(ACCOUNT);
  });

  it('keeps the number when the field is left empty and the type is unchanged', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await approved(app, mailer);
    mailer.clearOutbox();

    const response = await change(app, seller.accessToken, {
      type: 'wallet',
      accountName: 'Cairo Books And More',
      password: PASSWORD,
    }).expect(200);

    const payout = response.body.data.application.payoutMethod;

    expect(payout.accountName).toBe('Cairo Books And More');
    expect(payout.accountNumber).toBeNull();
    expect(payout.accountNumberMasked).toBe('••••5432');
    expect(JSON.stringify(response.body)).not.toContain(ACCOUNT);
    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe(ACCOUNT);
    expect(response.body.data.application.status).toBe('approved');
  });

  it('refuses a type change that carries no new number', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await approved(app, mailer);

    const response = await change(app, seller.accessToken, {
      type: 'bank',
      accountName: 'Cairo Books',
      password: PASSWORD,
    }).expect(422);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe(ACCOUNT);
    expect((await SellerProfile.findOne({ user: seller.id })).payoutMethod.type).toBe('wallet');
  });

  it('moves the number when a new one comes with the change', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await approved(app, mailer);

    const response = await change(app, seller.accessToken, {
      type: 'bank',
      accountName: 'Cairo Books',
      accountNumber: '1234567890123',
      password: PASSWORD,
    }).expect(200);

    expect(response.body.data.application.payoutMethod.accountNumberMasked).toBe('••••0123');
    expect(JSON.stringify(response.body)).not.toContain('1234567890123');
    expect(encryptor.decrypt(await storedAccount(seller.id))).toBe('1234567890123');
  });

  it('records who moved the money, from what to what, in the masked form', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await approved(app, mailer);

    await change(app, seller.accessToken, {
      type: 'bank',
      accountName: 'Cairo Books',
      accountNumber: '1234567890123',
      password: PASSWORD,
    }).expect(200);

    const entry = await AuditLog.findOne({ action: 'seller.payout.change' });

    expect(String(entry.actor)).toBe(String(seller.id));
    expect(entry.actorRole).toBe('seller');
    expect(entry.metadata).toEqual({ type: 'bank', from: '••••5432', to: '••••0123' });
    expect(JSON.stringify(entry.metadata)).not.toContain(ACCOUNT);
  });

  it('tells the seller by email that the payout account changed', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await approved(app, mailer);
    mailer.clearOutbox();

    await change(app, seller.accessToken, {
      type: 'bank',
      accountName: 'Cairo Books',
      accountNumber: '1234567890123',
      password: PASSWORD,
    }).expect(200);

    const mail = mailer.outbox.at(-1);

    expect(mail.to).toBe(seller.payload.email);
    expect(mail.text).toContain('••••0123');
    expect(mail.text).not.toContain('1234567890123');
  });

  it('answers 404 for a seller who has not applied', async () => {
    const { app, mailer } = buildTestApp();
    const seller = await registerVerifiedSeller(app, mailer);

    const response = await change(app, seller.accessToken, {
      type: 'wallet',
      accountName: 'Cairo Books',
      accountNumber: ACCOUNT,
      password: PASSWORD,
    }).expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
