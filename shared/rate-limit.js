// Rate limits for every server door, kept in memory on each running copy.
//
// Public doors are counted by network address: health and public reads have a
// steady budget, sign-in has a higher one so a busy morning still gets in, and
// account doors (signup, reset, applications) and public writes have small ones.
// Signed-in work is counted per account, not per address, so a whole office on
// one network is not held back by one person's work. The same request that goes
// over budget gets 429 with Retry-After and a plain message.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const RULES = {
  signedIn: [{ limit: 600, ms: MINUTE }, { limit: 12000, ms: HOUR }],
  stateWrite: [{ limit: 240, ms: MINUTE }, { limit: 4800, ms: HOUR }],
  officeHeavy: [{ limit: 60, ms: MINUTE }, { limit: 600, ms: HOUR }],
  emailSend: [{ limit: 30, ms: MINUTE }, { limit: 300, ms: HOUR }],
  realtime: [{ limit: 120, ms: MINUTE }, { limit: 2400, ms: HOUR }],
  publicRead: [{ limit: 300, ms: MINUTE }, { limit: 6000, ms: HOUR }],
  health: [{ limit: 600, ms: MINUTE }, { limit: 12000, ms: HOUR }],
  errors: [{ limit: 120, ms: MINUTE }, { limit: 1200, ms: HOUR }],
  signin: [{ limit: 400, ms: MINUTE }, { limit: 4800, ms: HOUR }],
  accountDoor: [{ limit: 30, ms: MINUTE }, { limit: 300, ms: HOUR }],
  booking: [{ limit: 30, ms: MINUTE }, { limit: 300, ms: HOUR }],
  publicWrite: [{ limit: 60, ms: MINUTE }, { limit: 600, ms: HOUR }],
  adsTrack: [{ limit: 180, ms: MINUTE }, { limit: 900, ms: HOUR }],
  webhook: [{ limit: 300, ms: MINUTE }, { limit: 6000, ms: HOUR }],
  apiKey: [{ limit: 300, ms: MINUTE }, { limit: 6000, ms: HOUR }],
  scim: [{ limit: 600, ms: MINUTE }, { limit: 12000, ms: HOUR }],
  publicDefault: [{ limit: 120, ms: MINUTE }, { limit: 1200, ms: HOUR }],
  watch: [{ limit: 60, ms: MINUTE }, { limit: 600, ms: HOUR }],
  special: [{ limit: 300, ms: MINUTE }, { limit: 3000, ms: HOUR }],
  photo: [{ limit: 1200, ms: MINUTE }, { limit: 12000, ms: HOUR }],
};

const BUCKETS = new Map();

/* The caller's network address: the host's own address on the deployed site,
   the socket address on the laptop server, never a header the caller types. */
export const clientIp = (request) => {
  const raw = request.headers.get('cf-connecting-ip') || request.headers.get('x-tsf-client-ip') || '';
  const clean = String(raw || '').trim().replace(/[^A-Za-z0-9:._-]/g, '').slice(0, 64);
  return clean || 'unknown';
};

/* Two windows per door: a one-minute burst window and a longer one-hour window.
   Refused attempts do not spend a slot, so the wait does not grow forever. */
export const doorLimit = ({ cls, key, now = Date.now() }) => {
  const rules = RULES[cls] || RULES.signedIn;
  const id = `${key}|${cls}`;
  let rows = BUCKETS.get(id);
  if (!rows) {
    rows = [];
    BUCKETS.set(id, rows);
  }
  let retryAfter = 0;
  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i];
    const row = rows[i];
    const fresh = !row || now - row.start >= rule.ms;
    if (!fresh && row.count >= rule.limit) {
      retryAfter = Math.max(retryAfter, Math.ceil((row.start + rule.ms - now) / 1000));
    }
  }
  if (retryAfter > 0) return { ok: false, retryAfter: Math.max(1, retryAfter) };
  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i];
    const row = rows[i];
    const fresh = !row || now - row.start >= rule.ms;
    rows[i] = fresh ? { start: now, count: 1 } : { start: row.start, count: Number(row.count) + 1 };
  }
  if (BUCKETS.size > 5000) {
    for (const [name, list] of BUCKETS) {
      const oldest = list.reduce((min, row) => (row && Number(row.start) < min ? Number(row.start) : min), now);
      if (now - oldest > HOUR) BUCKETS.delete(name);
    }
  }
  return { ok: true };
};

/* Doors anyone may knock on without a session. They are always counted by
   address, even when the browser also holds a session cookie. */
export const publicDoorClass = (first, second, third, method) => {
  if (first === 'health') return 'health';
  if (first === 'v1' && method === 'GET') return 'apiKey';
  if ((first === 'dpa' || first === 'location' || first === 'vendors' || first === 'vendors.txt' || first === 'dependencies' || first === 'dependencies.txt' || first === 'pci' || first === 'pci.txt' || first === 'gdpr' || first === 'gdpr.txt' || first === 'policies' || first === 'policies.txt' || first === 'encryption' || first === 'encryption.txt' || first === 'trust' || first === 'trust.txt' || first === 'questionnaire' || first === 'questionnaire.txt' || first === 'questionnaire.csv') && method === 'GET') return 'publicRead';
  if (first === 'audit' && (second === 'retention' || second === 'retention.txt') && method === 'GET') return 'publicRead';
  if (first === 'status' && method === 'GET') return 'publicRead';
  if (first === 'public') return 'publicRead';
  if (first === 'share') {
    if (method === 'GET') return 'publicRead';
    if (method === 'POST' && second && third === 'paid') return 'publicWrite';
    return null;
  }
  if (first === 'sms' && second === 'status' && method === 'GET') return 'publicRead';
  if (first === 'payments' && second === 'config') return 'publicRead';
  if (first === 'store' && second === 'payments' && third === 'status' && method === 'GET') return 'publicRead';
  if (first === 'sso') {
    if (second === 'status' && method === 'GET') return 'publicRead';
    if ((second === 'start' || second === 'callback') && method === 'GET') return 'publicWrite';
    return null;
  }
  if (first === 'scim' && second === 'v2') return 'scim';
  if (first === 'errors' && method === 'POST') return 'errors';
  if (first === 'watch' && second === 'report' && method === 'POST') return 'watch';
  if (first === 'booking' && !second && method === 'POST') return 'booking';
  if (first === 'quote-accept' && method === 'POST') return 'publicWrite';
  if (first === 'quote-pick' && method === 'POST') return 'publicWrite';
  if (first === 'email' && second === 'webhook' && method === 'POST') return 'webhook';
  if (first === 'ads' && second === 'track' && method === 'POST') return 'adsTrack';
  if (first === 'ads' && second === 'tier') return method === 'GET' ? 'publicRead' : (method === 'POST' ? 'publicWrite' : null);
  if (first === 'login' && method === 'POST') return 'signin';
  if (first === 'staff' && second === 'login' && method === 'POST') return 'signin';
  if (first === 'auth' && second === 'code' && method === 'POST') return 'accountDoor';
  if (first === 'signup' && method === 'POST') return 'accountDoor';
  if (first === 'owner' && second === 'setup' && method === 'POST') return 'accountDoor';
  if (first === 'password' && second === 'reset' && method === 'POST') return 'accountDoor';
  if (first === 'apply' && method === 'POST') return 'accountDoor';
  return null;
};

/* Doors that need a signed-in person. The account is already known when this is
   called; otherwise the caller is counted by address under publicDefault. */
export const officeDoorClass = (first, second, method) => {
  if (first === 'state' && method === 'PUT') return 'stateWrite';
  if (first === 'realtime') return 'realtime';
  if (first === 'email' && !second && method === 'POST') return 'emailSend';
  if ((first === 'team' && method === 'POST')
    || first === 'backups'
    || first === 'bulk-import'
    || first === 'export'
    || (first === 'erase' && method === 'POST')
    || (first === 'retention' && method === 'POST')
    || (first === 'audit' && (second === 'export' || second === 'freeze' || second === 'opened'))
    || (first === 'incident' && method === 'POST')
    || (first === 'status' && method === 'POST')
    || ((first === 'api-keys' || first === 'webhooks' || first === 'approvals' || first === 'pci' || first === 'gdpr' || first === 'policies') && method === 'POST')) return 'officeHeavy';
  return 'signedIn';
};

/* Routes answered outside the main office handler (edge location, photos, AI
   helpers and the Jobber link) get the same kind of gate, counted by address. */
const SPECIAL_AI = new Set([
  '/api/store-ai', '/api/reno', '/api/reno-action', '/api/atlas', '/api/reno-sweep',
  '/api/reno-insights', '/api/reno-sat', '/api/reno-status', '/api/reno-choices',
  '/api/reno-video', '/api/receipt', '/api/measure-roof',
]);

export const specialDoorLimit = (request, pathname, now = Date.now()) => {
  const photo = pathname.startsWith('/api/photo/');
  const special = pathname === '/api/edge'
    || photo
    || SPECIAL_AI.has(pathname)
    || pathname === '/api/jobber'
    || pathname.startsWith('/api/jobber/');
  if (!special) return { ok: true };
  return doorLimit({ cls: photo ? 'photo' : 'special', key: `ip:${clientIp(request)}`, now });
};
