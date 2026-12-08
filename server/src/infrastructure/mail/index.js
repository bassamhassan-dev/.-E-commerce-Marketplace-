import nodemailer from 'nodemailer';

/**
 * One mail interface, three transports:
 *  - smtp    : real SMTP (production, or any env with SMTP_HOST set)
 *  - console : development without SMTP, the message is written to the log
 *  - memory  : tests, messages are kept in `outbox` so tests can read the link
 */
export function createMailer(config, logger) {
  const mode = config.isTest ? 'memory' : config.mail.smtp ? 'smtp' : 'console';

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

    const info = await transporter.sendMail(message);
    return { transport: 'smtp', messageId: info.messageId };
  }

  return {
    mode,
    outbox,
    send,
    clearOutbox() {
      outbox.length = 0;
    },
  };
}
