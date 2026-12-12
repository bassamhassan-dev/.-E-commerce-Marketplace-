import http from 'node:http';

/**
 * A mailbox whose server can be made to stop answering.
 *
 * This is what the live SMTP host did: the connection opened and then sat
 * there, and nodemailer's own defaults wait minutes before giving up. Anything
 * that awaited that send inside a request held the response open, so the change
 * had happened and the person was told nothing.
 *
 * The setup emails still go through, so a test can silence only the send it
 * cares about.
 */
export function testMailer() {
  return {
    mode: 'smtp',
    outbox: [],
    silent: false,
    send(message) {
      this.outbox.push({ ...message, sentAt: new Date() });
      if (this.silent) return new Promise(() => {});

      return Promise.resolve({ transport: 'smtp', messageId: `test-${this.outbox.length}` });
    },
    sendLater(message) {
      this.send(message).catch(() => {});
    },
    clearOutbox() {
      this.outbox.length = 0;
    },
  };
}

/**
 * The provider's API, as a stub that records what we actually send.
 *
 * Production sends over HTTPS because the host cannot open an SMTP connection
 * at all; this proves the request we make is the one the provider documents,
 * without any network or any real key.
 */
export function stubProvider(handler) {
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const request = { method: req.method, url: req.url, headers: req.headers, body };
      seen.push(request);

      const answer = handler(request);
      res.writeHead(answer.status, { 'content-type': 'application/json' });
      res.end(answer.body ?? '');
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        url: `http://127.0.0.1:${server.address().port}`,
        seen,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}
