// Customer email. Three ways to send, in order: the office's own mailbox over
// SMTP (no API key, just the mailbox password), Resend when its key is set, and a
// local postbox otherwise so every email flow can still be tried without either.
// The SMTP socket comes from the runtime: Cloudflare sockets in the Worker,
// node's own network on the server. Where there is no mailbox, nothing leaves the
// site, and the office is told that plainly.
export function createEmail(store, { apiKey = '', from = 'Tiger Striped <office@tiger-striped.local>', postboxFrom = 'Tiger Striped <office@postbox.local>', smtp = null, deliverSmtp = null } = {}) {
  const smtpReady = Boolean(smtp && smtp.host && deliverSmtp);
  const mode = () => (smtpReady ? 'smtp' : apiKey ? 'resend' : 'postbox');

  const addEvent = async (messageId, type, extra = {}) => {
    if (!messageId) return;
    await store.update((db) => {
      db.events.unshift({ messageId, type, at: new Date().toISOString(), ...extra });
      db.events = db.events.slice(0, 2000);
    });
  };
  const record = async (message, status, extra = {}) => {
    await store.update((db) => {
      db.outbox.unshift({ ...message, status, ...extra });
      db.outbox = db.outbox.slice(0, 500);
    });
  };

  const send = async ({ to, subject, text, attachments }) => {
    const id = `msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
    const message = {
      id,
      to: String(to || ''),
      subject: String(subject || ''),
      text: String(text || ''),
      attachments: (Array.isArray(attachments) ? attachments : []).map((a) => ({
        filename: a.filename || a.name || 'attachment',
        content: a.content || a.base64 || '',
        contentType: a.contentType || a.type || 'application/pdf',
      })),
      createdAt: new Date().toISOString(),
      mode: mode(),
      status: 'queued',
    };

    if (smtpReady) {
      try {
        const sent = await deliverSmtp({ ...message, to: message.to });
        await record(message, 'sent', { providerId: sent?.id || null });
        await addEvent(id, 'email.sent', { providerId: sent?.id || null, provider: 'smtp' });
        return { id, providerId: sent?.id || null };
      } catch (err) {
        const reason = String(err?.message || err) || 'The mail server did not accept the message.';
        await record(message, 'failed', { error: reason });
        await addEvent(id, 'email.failed', { reason, provider: 'smtp' });
        throw new Error(reason);
      }
    }

    if (!apiKey) {
      await record(message, 'captured');
      await addEvent(id, 'email.sent', { simulated: true });
      return { id };
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        attachments: message.attachments.length ? message.attachments : undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      await record(message, 'failed', { error: data?.message || `Resend replied ${res.status}` });
      await addEvent(id, 'email.failed', { reason: data?.message || `http-${res.status}` });
      throw new Error(data?.message || `Resend replied ${res.status}`);
    }
    await record(message, 'sent', { providerId: data?.id || null });
    await addEvent(id, 'email.sent', { providerId: data?.id || null });
    return { id, providerId: data?.id || null };
  };

  // Read-only: it says how mail leaves the site and never sends anything, so the
  // office can look at any time without spending or triggering a message.
  const status = async () => {
    if (smtpReady) {
      return {
        ok: true,
        configured: true,
        provider: 'smtp',
        mode: 'smtp',
        address: smtp.from || smtp.username || '',
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure !== false,
        note: 'Sends from the office mailbox over SMTP. No API key and no signup.',
      };
    }
    if (!apiKey) {
      return {
        ok: true,
        configured: true,
        provider: 'postbox',
        mode: 'postbox',
        address: postboxFrom,
        domain: 'postbox.local',
        domainVerified: true,
        testSender: false,
        smtp: false,
        note: 'Nothing leaves this server. Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) to send real email, or add RESEND_API_KEY.',
      };
    }
    try {
      const res = await fetch('https://api.resend.com/domains', { headers: { authorization: `Bearer ${apiKey}` } });
      const data = await res.json().catch(() => ({}));
      const domains = Array.isArray(data?.data) ? data.data : [];
      const verified = domains.find((d) => String(d.status).toLowerCase() === 'verified');
      // A sending-only key cannot read the domain list, which is normal. That is
      // not a mail error: the test sender still delivers to the account owner.
      const sendingOnly = !res.ok && res.status === 401 && /restricted|permission/i.test(String(data?.message || ''));
      return {
        ok: true,
        configured: true,
        provider: 'resend',
        mode: 'resend',
        address: from,
        domain: verified?.name || domains[0]?.name || '',
        domainVerified: Boolean(verified),
        // Resend's shared test sender only delivers to the account owner's own address.
        testSender: /resend\.dev/i.test(String(from)),
        error: res.ok || sendingOnly ? undefined : data?.message || `Resend replied ${res.status}`,
        note: sendingOnly ? 'The key can send mail. It cannot read the domain list, so the sending domain was not checked.' : undefined,
      };
    } catch (err) {
      return { ok: true, configured: true, provider: 'resend', mode: 'resend', address: from, domain: '', domainVerified: false, error: String(err?.message || err) };
    }
  };

  return { mode, address: from, send, status, addEvent };
}
