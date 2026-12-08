import nodemailer from 'nodemailer';

/**
 * One mail interface, four transports:
 *  - brevo   : the provider's HTTPS API (production; a host that blocks
 *              outbound SMTP can still make an HTTPS request)
 *  - smtp    : real SMTP (local development, or any env with SMTP_HOST set)
 *  - console : development without either, the message is written to the log
 *  - memory  : tests, messages are kept in `outbox` so tests can read the link
 */
export function createMailer(config, logger) {
  const mode = config.isTest
    ? 'memory'
    : config.mail.brevo
      ? 'brevo'
      : config.mail.smtp
        ? 'smtp'
        : 'console';

  const transporter =
    mode === 'smtp'
      ? nodemailer.createTransport({
          ...config.mail.smtp,
          ...(config.mail.smtp.auth ? {} : { auth: undefined }),
          // A mail server that never answers must not become a request that
          // never answers. Every one of these has a nodemailer default in the
          // minutes, which is longer than the person at the screen will wait
          // and longer than the API's own client timeout, so a blocked SMTP
          // port used to hold the order status change open until the browser
          // gave up on it.
          connectionTimeout: config.mail.smtp.connectionTimeout ?? 10_000,
          greetingTimeout: config.mail.smtp.greetingTimeout ?? 10_000,
          socketTimeout: config.mail.smtp.socketTimeout ?? 20_000,
        })
      : null;

  const outbox = [];

  /** "Dokkan <no-reply@dokkan.app>" as the two fields the API wants. */
  function senderOf(from) {
    const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from ?? '');

    if (match) return { name: match[1] || undefined, email: match[2] };

    return { email: String(from ?? '').trim() };
  }

  /**
   * One message over the provider's API, which is a plain HTTPS POST.
   *
   * The provider's own answer is what says which part of the message it refused
   * (a sender address it will not send for, a bad key, a blocked recipient), so
   * a refusal is thrown with that sentence attached rather than a generic
   * failure: the log then names the reason instead of leaving us to guess.
   */
  async function sendWithBrevo(message) {
    const { apiKey, baseUrl } = config.mail.brevo;

    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/v3/smtp/email`, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: senderOf(message.from ?? config.mail.from),
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
      // The send is off the request's path, but it must still end: an API that
      // never answers would otherwise leave the promise pending forever.
      signal: AbortSignal.timeout(10_000),
    });

    const body = await response.text().catch(() => '');

    if (!response.ok) {
      const error = new Error(
        `the mail provider refused the message (${response.status}): ${body.slice(0, 300)}`,
      );
      error.code = 'MAIL_PROVIDER_REJECTED';
      error.status = response.status;
      error.providerMessage = body.slice(0, 300);
      throw error;
    }

    let messageId = null;
    try {
      messageId = JSON.parse(body)?.messageId ?? null;
    } catch {
      // A provider that answers 201 with no body still sent the message.
    }

    return { transport: 'brevo', messageId };
  }

  async function send({ to, subject, text, html }) {
    const message = { from: config.mail.from, to, subject, text, html };

    if (mode === 'memory') {
      outbox.push({ ...message, sentAt: new Date() });
      return { transport: 'memory', messageId: `memory-${outbox.length}` };
    }

    if (mode === 'console') {
      logger.info({ mail: { to, subject, text } }, 'mail (console transport)');
      return { transport: 'console', messageId: `console-${Date.now()}` };
    }

    if (mode === 'brevo') return sendWithBrevo(message);

    const info = await transporter.sendMail(message);
    return { transport: 'smtp', messageId: info.messageId };
  }

  /**
   * The same message, off the request's path.
   *
   * A mail server that is slow or unreachable must not be part of how long a
   * person waits: the row or the token this message carries is already written,
   * and the only thing left is delivery. A failure is logged with the recipient,
   * the subject and whatever the provider said, and then dropped; it never
   * reaches the person as an error, because nothing they can do at the screen
   * would send it.
   */
  function sendLater(message) {
    send(message).catch((error) => {
      logger.warn(
        {
          err: error,
          to: message?.to,
          subject: message?.subject,
          provider: mode,
          status: error?.status,
          providerMessage: error?.providerMessage,
        },
        'mail send failed after the response',
      );
    });
  }

  return {
    mode,
    outbox,
    send,
    sendLater,
    clearOutbox() {
      outbox.length = 0;
    },
  };
}
