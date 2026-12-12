import { afterEach, describe, expect, it } from 'vitest';

import { loadConfig } from '../../src/infrastructure/config/index.js';
import { createMailer } from '../../src/infrastructure/mail/index.js';
import { stubProvider } from '../helpers/mail.js';

function logger() {
  const warnings = [];

  return {
    warnings,
    info() {},
    debug() {},
    error() {},
    fatal() {},
    trace() {},
    warn(payload, message) {
      warnings.push({ payload, message });
    },
  };
}

function mailerFor(baseUrl, log = logger()) {
  const env = { ...process.env };
  delete env.SMTP_HOST;

  const config = loadConfig({
    ...env,
    NODE_ENV: 'development',
    BREVO_API_KEY: 'test-key',
    BREVO_API_URL: baseUrl,
    MAIL_FROM: 'Dokkan <no-reply@dokkan.example>',
  });

  return { mailer: createMailer(config, log), log };
}

let open = null;

afterEach(async () => {
  if (open) await open.close();
  open = null;
});

const message = {
  to: 'buyer@example.com',
  subject: 'طلبك وصل',
  text: 'طلبك وصل',
  html: '<p>طلبك وصل</p>',
};

describe('the mail provider transport', () => {
  it('sends the request the provider documents, over HTTP', async () => {
    open = await stubProvider(() => ({ status: 201, body: '{"messageId":"<abc@brevo>"}' }));
    const { mailer } = mailerFor(open.url);

    expect(mailer.mode).toBe('brevo');

    const answer = await mailer.send(message);

    expect(open.seen).toHaveLength(1);
    const request = open.seen[0];
    expect(request.method).toBe('POST');
    expect(request.url).toBe('/v3/smtp/email');
    expect(request.headers['api-key']).toBe('test-key');
    expect(request.headers['content-type']).toContain('application/json');

    const body = JSON.parse(request.body);
    expect(body).toEqual({
      sender: { name: 'Dokkan', email: 'no-reply@dokkan.example' },
      to: [{ email: 'buyer@example.com' }],
      subject: 'طلبك وصل',
      htmlContent: '<p>طلبك وصل</p>',
      textContent: 'طلبك وصل',
    });

    expect(answer).toEqual({ transport: 'brevo', messageId: '<abc@brevo>' });
  });

  it('throws the provider sentence when it refuses the message', async () => {
    const refusal = JSON.stringify({
      code: 'invalid_parameter',
      message: 'Sender email is not valid',
    });

    open = await stubProvider(() => ({ status: 400, body: refusal }));
    const { mailer } = mailerFor(open.url);

    const error = await mailer.send(message).catch((problem) => problem);

    expect(error.code).toBe('MAIL_PROVIDER_REJECTED');
    expect(error.status).toBe(400);
    expect(error.providerMessage).toBe(refusal);
    expect(error.message).toContain('Sender email is not valid');
  });

  it('logs a refusal with the provider message instead of throwing at the caller', async () => {
    const refusal = JSON.stringify({ code: 'unauthorized', message: 'Key not found' });

    open = await stubProvider(() => ({ status: 401, body: refusal }));
    const { mailer, log } = mailerFor(open.url);

    expect(() => mailer.sendLater(message)).not.toThrow();
    // The send is not awaited by its caller, so give it a tick to finish.
    await new Promise((done) => setTimeout(done, 150));

    expect(log.warnings).toHaveLength(1);
    expect(log.warnings[0].message).toBe('mail send failed after the response');
    expect(log.warnings[0].payload).toMatchObject({
      to: 'buyer@example.com',
      provider: 'brevo',
      status: 401,
      providerMessage: refusal,
    });
  });

  it('falls back to SMTP when no key is set, so local development is unchanged', () => {
    const env = { ...process.env };
    delete env.BREVO_API_KEY;

    const config = loadConfig({
      ...env,
      NODE_ENV: 'development',
      SMTP_HOST: 'localhost',
      SMTP_PORT: '1025',
    });

    expect(createMailer(config, logger()).mode).toBe('smtp');
  });
});
