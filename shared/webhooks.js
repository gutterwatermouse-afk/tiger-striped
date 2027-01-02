// Read-only API keys and webhooks (D2).
//
// A key is shown once and kept only as a SHA-256 hash. A webhook address is set
// by the owner for one of three events: job created, job updated and invoice
// paid. Each delivery is signed with the webhook's secret, and an event is
// queued only when an address is set, so an office with no webhooks pays
// nothing for this on a normal save.
const encoder = new TextEncoder();
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const randomHex = (bytes) => hex(crypto.getRandomValues(new Uint8Array(bytes)));

export const API_RESOURCES = ['customers', 'jobs', 'invoices'];
export const WEBHOOK_EVENTS = [
  { key: 'job.created', label: 'Job created' },
  { key: 'job.updated', label: 'Job updated' },
  { key: 'invoice.paid', label: 'Invoice paid' },
];
export const WEBHOOK_EVENT_KEYS = WEBHOOK_EVENTS.map((one) => one.key);
export const WEBHOOK_MAX_ATTEMPTS = 3;
export const WEBHOOK_KEEP_LOG = 30;
export const WEBHOOK_KEEP_OUTBOX = 100;

export async function sha256Hex(text) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(String(text))));
}

const sameHash = (a, b) => {
  const left = String(a || '');
  const right = String(b || '');
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
};

export const sameKeyHash = (stored, given) => Boolean(stored) && sameHash(stored, given);

/* A key looks like tsk_AK-1A2B3C4D_<48 hex>. The id names the row and the
   secret is checked against its hash. */
export function newApiKey() {
  const id = `AK-${randomHex(4).toUpperCase()}`;
  const secret = randomHex(24);
  return { id, secret, token: `tsk_${id}_${secret}`, prefix: `tsk_${id.slice(0, 8)}…` };
}

export function parseApiKeyToken(raw) {
  const text = String(raw || '').trim();
  const hit = /^tsk_(AK-[A-F0-9]{8})_([a-f0-9]{48})$/.exec(text);
  return hit ? { id: hit[1], secret: hit[2] } : null;
}

export function newWebhookSecret() {
  return `whsec_${randomHex(24)}`;
}

/* Webhook addresses must be https, except localhost for local tests. */
export function cleanWebhookUrl(raw) {
  const text = String(raw == null ? '' : raw).trim();
  if (!text) return '';
  if (text.length > 500) throw new Error('The webhook address is too long.');
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error('Enter a full web address starting with https://');
  }
  if (url.username || url.password) throw new Error('Do not put a user name or password in the webhook address.');
  const host = url.hostname.toLowerCase();
  if (url.protocol === 'https:') return url.toString();
  if (url.protocol === 'http:' && ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) return url.toString();
  throw new Error('Use an https:// address for webhooks. http:// is allowed only for localhost.');
}

export const publicKey = (row) => {
  const held = row && typeof row === 'object' ? row : {};
  return {
    id: String(held.id || ''),
    name: String(held.name || ''),
    prefix: String(held.prefix || ''),
    scopes: Array.isArray(held.scopes) ? held.scopes : ['read'],
    createdAt: String(held.createdAt || ''),
    createdBy: String(held.createdBy || ''),
    lastUsedAt: String(held.lastUsedAt || ''),
    revokedAt: String(held.revokedAt || ''),
  };
};

export function recordFor(workspace, resource) {
  const ws = workspace && typeof workspace === 'object' ? workspace : {};
  if (resource === 'customers') return Array.isArray(ws.customers) ? ws.customers : [];
  if (resource === 'jobs') return Array.isArray(ws.roofing && ws.roofing.workOrders) ? ws.roofing.workOrders : [];
  if (resource === 'invoices') return Array.isArray(ws.invoices) ? ws.invoices : [];
  return [];
}

/* Events from one successful office save. The first save that moves an older
   office into rows is skipped: those jobs already existed. */
export function eventsFromSave({ moved, puts, live } = {}) {
  if (!moved || !Array.isArray(puts) || !puts.length) return [];
  const events = [];
  const oldInvoices = new Map(
    (Array.isArray(live && live.invoices) ? live.invoices : [])
      .filter((one) => one && one.id)
      .map((one) => [String(one.id), one]),
  );
  for (const op of puts) {
    if (!op || !op.data || !op.id) continue;
    if (op.collection === 'workOrders') {
      events.push({
        event: op.before ? 'job.updated' : 'job.created',
        resource: 'job',
        record: op.data,
        id: String(op.id),
      });
    } else if (op.collection === 'invoices' && String(op.data.status || '') === 'paid') {
      const before = oldInvoices.get(String(op.id));
      if (!before || String(before.status || '') !== 'paid') {
        events.push({
          event: 'invoice.paid',
          resource: 'invoice',
          record: op.data,
          id: String(op.id),
        });
      }
    }
  }
  return events.slice(0, 50);
}

export async function enqueueWebhooks({ store, events, at, rev } = {}) {
  if (!Array.isArray(events) || !events.length) return 0;
  let queued = 0;
  await store.update((next) => {
    const hooks = next.webhooks && typeof next.webhooks === 'object' ? next.webhooks : {};
    const outbox = Array.isArray(next.webhookOutbox) ? next.webhookOutbox : [];
    for (const one of events) {
      const hook = hooks[one.event];
      if (!hook || !hook.url || !hook.secret) continue;
      const id = `WH-${randomHex(4).toUpperCase()}`;
      const body = JSON.stringify({
        id,
        event: one.event,
        at,
        rev: Number(rev) || 0,
        [one.resource]: one.record,
      });
      outbox.push({
        id,
        event: one.event,
        url: hook.url,
        secret: hook.secret,
        body,
        at,
        attempts: 0,
        nextAt: Date.now(),
        status: 'pending',
      });
      queued += 1;
    }
    if (outbox.length > WEBHOOK_KEEP_OUTBOX) outbox.splice(0, outbox.length - WEBHOOK_KEEP_OUTBOX);
    next.webhookOutbox = outbox;
  });
  return queued;
}

export async function signWebhook(secret, timestamp, body) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${body}`));
  return `sha256=${hex(signature)}`;
}

const BACKOFF_MS = [30_000, 120_000, 300_000];
const SEND_TIMEOUT_MS = 5_000;

/* Send due webhook deliveries. A delivery that fails waits and is tried again
   (three tries in all) the next time a save happens or the owner opens the
   screen. Entries are marked sending first so two flushes do not send twice. */
export async function flushWebhooks({ store, auth, now = Date.now(), fetchImpl = fetch, limit = 5 } = {}) {
  const db = await store.read();
  const held = Array.isArray(db.webhookOutbox) ? db.webhookOutbox : [];
  const due = held
    .filter((one) => one && one.url && Number(one.nextAt || 0) <= now
      && (one.status !== 'sending' || now - Number(one.sendingAt || 0) > 60_000))
    .slice(0, limit);
  if (!due.length) return { sent: 0, failed: 0 };
  const picked = new Set(due.map((one) => String(one.id)));
  await store.update((next) => {
    next.webhookOutbox = (Array.isArray(next.webhookOutbox) ? next.webhookOutbox : []).map((one) =>
      one && picked.has(String(one.id)) ? { ...one, status: 'sending', sendingAt: now } : one,
    );
  });
  const done = [];
  for (const one of due) {
    let ok = false;
    let status = 0;
    let error = '';
    try {
      const secret = auth && typeof auth.open === 'function' ? await auth.open(one.secret) : String(one.secret || '');
      if (!secret) throw new Error('The webhook secret could not be read.');
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = await signWebhook(secret, timestamp, one.body);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
      let response;
      try {
        response = await fetchImpl(one.url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'user-agent': 'TigerStriped-Webhooks/1',
            'x-tiger-event': String(one.event || ''),
            'x-tiger-delivery': String(one.id || ''),
            'x-tiger-timestamp': String(timestamp),
            'x-tiger-signature': signature,
          },
          body: one.body,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      status = Number(response && response.status) || 0;
      ok = status >= 200 && status < 300;
      if (!ok) error = `The receiver answered ${status}.`;
    } catch (err) {
      ok = false;
      error = err && err.name === 'AbortError'
        ? 'The receiver did not answer in 5 seconds.'
        : String((err && err.message) || err || 'The webhook could not be sent.');
    }
    done.push({ entry: one, ok, status, error });
  }
  const finishedAt = new Date().toISOString();
  await store.update((next) => {
    const current = Array.isArray(next.webhookOutbox) ? next.webhookOutbox : [];
    const byId = new Map(current.map((one) => [String(one.id), one]));
    const log = Array.isArray(next.webhookLog) ? next.webhookLog : [];
    for (const result of done) {
      const id = String(result.entry.id || '');
      const found = byId.get(id) || result.entry;
      const attempts = (Number(found.attempts) || 0) + 1;
      const willRetry = !result.ok && attempts < WEBHOOK_MAX_ATTEMPTS;
      if (result.ok || !willRetry) {
        byId.delete(id);
      } else {
        byId.set(id, {
          ...found,
          attempts,
          status: 'pending',
          sendingAt: 0,
          nextAt: Date.now() + (BACKOFF_MS[attempts - 1] || BACKOFF_MS[BACKOFF_MS.length - 1]),
          lastError: result.error,
        });
      }
      log.unshift({
        id,
        event: String(found.event || ''),
        at: String(found.at || ''),
        url: String(found.url || ''),
        ok: result.ok,
        status: result.status,
        error: result.error,
        attempt: attempts,
        maxAttempts: WEBHOOK_MAX_ATTEMPTS,
        willRetry,
        doneAt: finishedAt,
      });
    }
    next.webhookOutbox = [...byId.values()];
    next.webhookLog = log.slice(0, WEBHOOK_KEEP_LOG);
  });
  return {
    sent: done.filter((one) => one.ok).length,
    failed: done.filter((one) => !one.ok).length,
  };
}
