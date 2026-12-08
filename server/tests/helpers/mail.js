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
