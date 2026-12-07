import request from 'supertest';
import { hashPassword } from '../../src/shared/utils/password.js';
import { User } from '../../src/modules/user/user.model.js';

export const PASSWORD = 'Passw0rd123';

let counter = 0;

export function uniqueEmail(prefix = 'user') {
  counter += 1;
  return `${prefix}.${Date.now()}.${counter}@example.com`;
}

export async function createUser({
  name = 'Test User',
  email = uniqueEmail(),
  role = 'customer',
  password = PASSWORD,
  emailVerified = false,
} = {}) {
  return User.create({
    name,
    email,
    role,
    passwordHash: await hashPassword(password, 4),
    ...(emailVerified ? { emailVerifiedAt: new Date() } : {}),
  });
}

export async function register(app, overrides = {}) {
  const payload = {
    name: 'Test User',
    email: uniqueEmail(),
    password: PASSWORD,
    ...overrides,
  };

  const response = await request(app).post('/api/v1/auth/register').send(payload);

  return { response, payload };
}

/** Returns the supertest request itself, so a test can chain `.expect()`. */
export function login(app, { email, password = PASSWORD }) {
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

export function authHeader(accessToken) {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Pulls the refresh cookie out of a response so a test can replay or drop it. */
export function refreshCookieFrom(response) {
  const cookies = response.headers['set-cookie'] ?? [];
  const cookie = cookies.find((value) => value.startsWith('refresh_token='));
  if (!cookie) return null;
  return cookie.split(';')[0];
}

/** The token out of the last confirmation email. */
export function verificationTokenFrom(mailer) {
  const mail = [...mailer.outbox].reverse().find((message) => message.subject.includes('تأكيد'));
  const match = mail?.text.match(/token=([A-Za-z0-9_-]+)/);
  return match?.[1];
}

export function refreshTokenValue(cookie) {
  return cookie?.slice('refresh_token='.length);
}
