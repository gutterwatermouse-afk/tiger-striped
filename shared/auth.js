// Accounts and sessions. Passwords are PBKDF2 through Web Crypto, so the same
// code runs on a laptop and in a Worker. Cookies are handled by the adapter.
const encoder = new TextEncoder();
const ITERATIONS = 60_000;
const COOKIE = 'tsf_sid';
const OUT_COOKIE = 'tsf_out';
/* A signed-in browser keeps a short session and renews it quietly while it is
   in use. A lost phone stops working within half a day, not within a week. */
const SESSION_HOURS = 12;
const SESSION_SECONDS = SESSION_HOURS * 60 * 60;
const MAX_SESSION_HOURS = 24;
const MAX_DEVICES_CAP = 10;
const DEFAULT_MAX_DEVICES = 5;
const sessionExpiry = (from = Date.now(), hours = SESSION_HOURS) => new Date(from + hours * 60 * 60 * 1000).toISOString();
const sessionPolicyOf = (db) => {
  const held = db && db.workspace && db.workspace.security && typeof db.workspace.security === 'object' ? db.workspace.security : {};
  const rawHours = Number(held.sessionHours);
  const hours = Number.isFinite(rawHours) && rawHours >= 1 ? Math.min(MAX_SESSION_HOURS, Math.round(rawHours)) : SESSION_HOURS;
  const rawDevices = Number(held.maxDevices);
  const maxDevices = Number.isFinite(rawDevices) && rawDevices >= 1 ? Math.min(MAX_DEVICES_CAP, Math.round(rawDevices)) : DEFAULT_MAX_DEVICES;
  return { hours, maxDevices };
};

const toHex = (buffer) =>
  [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => new Uint8Array(String(hex).match(/.{1,2}/g)?.map((pair) => parseInt(pair, 16)) || []);

export const randomId = (bytes = 24) => toHex(crypto.getRandomValues(new Uint8Array(bytes)));
const newSalt = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

export async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromHex(saltHex), iterations: ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return toHex(bits);
}

const sameString = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

/* A secret that must be read back, not only compared, cannot be hashed. The
   two-factor secret is the one such secret the office keeps, so it is sealed
   with AES-GCM under a key that lives in the office settings, never in the
   office record. A copy of the record alone does not make a code. */
const SEAL_PREFIX = 'enc:v1:';
const decoder = new TextDecoder();

export function createAuth(store, { ownerEmail, ownerName = 'Owner', sessions = null, secretKey = '' }) {
  const owner = String(ownerEmail || 'owner@localhost').toLowerCase();
  const keyMaterial = String(secretKey || '');
  let sealKeyCache = null;
  const sealKey = async () => {
    if (!keyMaterial) return null;
    if (sealKeyCache) return sealKeyCache;
    const bits = await crypto.subtle.digest('SHA-256', encoder.encode(`tsf-secret-v1:${keyMaterial}`));
    sealKeyCache = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt', 'decrypt']);
    return sealKeyCache;
  };
  /* A value with no key set is kept as it is, so an office without a key still
     works. The security page says which of the two this office is. */
  const seal = async (plain) => {
    const text = String(plain || '');
    if (!text) return '';
    const key = await sealKey();
    if (!key) return text;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoder.encode(text));
    return `${SEAL_PREFIX}${toHex(iv)}:${toHex(sealed)}`;
  };
  const open = async (stored) => {
    const text = String(stored || '');
    if (!text) return '';
    /* A value written before this build, or by an office with no key, is read as
       it stands. */
    if (!text.startsWith(SEAL_PREFIX)) return text;
    const key = await sealKey();
    if (!key) return '';
    const [ivHex, bodyHex] = text.slice(SEAL_PREFIX.length).split(':');
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromHex(ivHex) }, key, fromHex(bodyHex));
      return decoder.decode(plain);
    } catch (err) {
      /* A key that changed cannot open an old secret. The person sets the code
         up again; nothing else in the office is affected. */
      return '';
    }
  };

  const person = (user) =>
    user
      ? {
          id: user.id,
          email: user.email,
          name: user.name || user.email,
          role: user.role || 'contractor',
          /* The named screen role, if the owner gave this person one: it decides
             which screens they open, not what they can do. */
          roleName: user.roleName || '',
          status: user.status || 'active',
          company: user.company || '',
          refId: user.refId || null,
          isOwner: user.email === owner,
          mustChange: Boolean(user.mustChange),
          twoFactor: Boolean(user.totpOn && user.totpSecret),
          phone: user.phone || '',
          address: user.address || '',
          city: user.city || '',
        }
      : null;

  const ownerPerson = async () => {
    const db = await store.read();
    const user = db.users[owner] || { id: 'owner', email: owner, name: ownerName, role: 'admin' };
    return person({ ...user, role: 'admin', status: 'hired', name: user.name || ownerName });
  };

  const upsertUser = async (fields) => {
    const email = String(fields.email || '').trim().toLowerCase();
    if (!email) throw new Error('An email address is needed.');
    return store.update(async (db) => {
      const existing = db.users[email] || { id: randomId(8), email, created: new Date().toISOString() };
      const user = {
        ...existing,
        name: fields.name || existing.name || email,
        role: fields.role || existing.role || 'contractor',
        roleName: fields.roleName !== undefined ? fields.roleName : existing.roleName || '',
        company: fields.company ?? existing.company ?? '',
        refId: fields.refId !== undefined ? (fields.refId || null) : (existing.refId || null),
        phone: fields.phone ?? existing.phone ?? '',
        address: fields.address ?? existing.address ?? '',
        city: fields.city ?? existing.city ?? '',
        status: fields.status || existing.status || 'active',
      };
      delete user.removed;
      delete user.removedAt;
      delete user.removedBy;
      delete user.scimDisabled;
      if (fields.password) {
        user.salt = newSalt();
        user.hash = await hashPassword(fields.password, user.salt);
        user.mustChange = false;
      }
      db.users[email] = user;
      return person(user);
    });
  };

  const verifyPassword = async (email, password) => {
    const db = await store.read();
    const user = db.users[String(email || '').trim().toLowerCase()];
    if (!user?.hash || !password || user.removed || user.scimDisabled) return null;
    const attempt = await hashPassword(password, user.salt);
    return sameString(attempt, user.hash) ? person(user) : null;
  };

  /* A sign-in writes one small row when the sign-in table is set up, and the
     record only when it is not. Nothing about the office itself changes.
     The office security rule sets how long the sign-in lasts and how many
     devices one person may hold. A new device past the cap closes that
     person's oldest sign-in. */
  const startSession = async (who, options = {}) => {
    const email = String(who && who.email || '').trim().toLowerCase();
    const policy = sessionPolicyOf(await store.read());
    const maxAge = policy.hours * 60 * 60;
    const now = Date.now();
    const sid = randomId(24);
    const via = options && options.via ? String(options.via).slice(0, 24) : '';
    const row = { email, at: new Date(now).toISOString(), exp: sessionExpiry(now, policy.hours), ...(via ? { via } : {}) };
    const existing = [];
    if (sessions && typeof sessions.listByEmail === 'function') {
      for (const item of await sessions.listByEmail(email)) existing.push({ sid: item.sid, at: item.at, exp: item.exp, where: 'row' });
    }
    const db = await store.read();
    for (const [key, entry] of Object.entries(db.sessions || {})) {
      if (String(entry && entry.email || '').toLowerCase() === email) existing.push({ sid: key, at: entry.at, exp: entry.exp, where: 'record' });
    }
    const drop = [];
    const keep = [];
    for (const item of existing) {
      const end = item.exp ? Date.parse(item.exp) : NaN;
      if (Number.isFinite(end) && end <= now) drop.push(item);
      else keep.push(item);
    }
    keep.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
    while (keep.length >= policy.maxDevices) drop.push(keep.shift());
    if (drop.length) {
      const rowIds = new Set(drop.filter((item) => item.where === 'row').map((item) => item.sid));
      const recordIds = new Set(drop.map((item) => item.sid));
      if (sessions) for (const old of rowIds) await sessions.del(old);
      const dbNow = await store.read();
      const inRecord = [...recordIds].filter((old) => dbNow.sessions && dbNow.sessions[old]);
      if (inRecord.length) {
        await store.update((next) => {
          for (const old of inRecord) delete next.sessions[old];
        });
      }
    }
    if (sessions) await sessions.put(sid, row);
    else await store.update((next) => {
      next.sessions[sid] = row;
    });
    return { sid, maxAge };
  };

  const endSession = async (sid) => {
    if (!sid) return;
    const row = sessions ? await sessions.get(sid) : null;
    if (!row) {
      await store.update((db) => {
        delete db.sessions[sid];
      });
    }
    if (sessions) await sessions.del(sid);
  };

  /* A password reset or a removed account ends every open session, in the table
     and in the old record alike. */
  const removeSessions = async (email) => {
    const key = String(email || '').trim().toLowerCase();
    if (!key) return 0;
    let gone = sessions ? await sessions.delByEmail(key) : 0;
    await store.update((db) => {
      for (const [sid, entry] of Object.entries(db.sessions || {})) {
        if (String(entry?.email || '').toLowerCase() !== key) continue;
        delete db.sessions[sid];
        gone += 1;
      }
    });
    return gone;
  };

  /* Removing a sign-in deletes the account and every open session for it, so
     the person cannot keep using a browser that is already signed in. */
  const deleteUser = async (email, by = '') => {
    const key = String(email || '').trim().toLowerCase();
    if (!key) return null;
    if (key === owner) return null;
    const out = await store.update((db) => {
      const existing = db.users[key] || { id: randomId(8), email: key };
      const hadPassword = Boolean(existing.hash);
      // The record is kept as a tombstone, so signing in later cannot quietly
      // re-create the account. The office can put the address back on the staff
      // list, which lets the first sign-in create it again.
      db.users[key] = {
        id: existing.id || randomId(8),
        email: key,
        name: existing.name || key,
        company: existing.company || '',
        role: 'removed',
        removed: true,
        removedAt: new Date().toISOString(),
        removedBy: String(by || 'office'),
        created: existing.created || new Date().toISOString(),
      };
      let count = 0;
      Object.entries(db.sessions || {}).forEach(([sid, entry]) => {
        if (String(entry?.email || '').toLowerCase() !== key) return;
        delete db.sessions[sid];
        count += 1;
      });
      return { removed: true, hadPassword, sessions: count };
    });
    const moved = sessions ? await sessions.delByEmail(key) : 0;
    return { ...out, sessions: (out.sessions || 0) + moved };
  };

  const clearRemoved = async (email) => {
    const key = String(email || '').trim().toLowerCase();
    if (!key) return false;
    return store.update((db) => {
      if (!db.users[key]?.removed) return false;
      delete db.users[key];
      return true;
    });
  };

  /* The owner's first password comes from the site's own setting, never from the
     page a visitor can read. Once the owner has a password this does nothing, so
     changing the password later is not undone by a restart or a deploy. */
  const ensureOwnerPassword = async (password) => {
    if (!password) return false;
    const db = await store.read();
    if (db.users[owner]?.hash) return false;
    await upsertUser({ email: owner, name: ownerName, password, role: 'admin', status: 'hired' });
    return true;
  };

  /* A request with no session is nobody. The owner used to be assumed whenever the
     cookie was missing, which let any anonymous caller read and rewrite the whole
     company workspace. Sessions are the only way in now. */
  const currentPerson = async (cookies) => {
    const sid = cookies.get(COOKIE);
    if (!sid) return null;
    // The table first, then the record, so a sign-in from before the move still
    // works while it lives out its short session.
    const row = sessions ? await sessions.get(sid) : null;
    const db = await store.read();
    const session = row || db.sessions[sid];
    if (!session?.email) return null;
    /* A session past its end is nobody, even if the browser still holds the
       cookie. Old rows without an end date keep the end date of a sign-in from
       before this build, so nobody is cut off by the change itself. */
    const end = session.exp ? Date.parse(session.exp) : NaN;
    if (Number.isFinite(end) && end < Date.now()) {
      await endSession(sid);
      return null;
    }
    const record = db.users[session.email];
    if (!record || record.removed || record.scimDisabled) return null;
    const found = person(record);
    if (!found) return null;
    return session.via ? { ...found, via: session.via } : found;
  };

  /* Quiet renewal: a browser that is in use keeps its session, without asking
     for the password again. A browser left alone runs out. */
  /* True when the office has switched on required two-factor for staff. */
  const officeNeedsTwoFactor = async () => {
    try {
      const db = await store.read();
      return Boolean(db.workspace && db.workspace.security && db.workspace.security.requireTwoFactor);
    } catch (err) {
      return false;
    }
  };

  const renewSession = async (cookies) => {
    const sid = cookies.get(COOKIE);
    if (!sid) return { ok: false, maxAge: 0 };
    const row = sessions ? await sessions.get(sid) : null;
    const db = await store.read();
    const session = row || db.sessions[sid];
    if (!session?.email) return { ok: false, maxAge: 0 };
    const end = session.exp ? Date.parse(session.exp) : Date.now();
    if (Number.isFinite(end) && end < Date.now()) return { ok: false, maxAge: 0 };
    const policy = sessionPolicyOf(db);
    const next = { email: session.email, at: session.at || new Date().toISOString(), exp: sessionExpiry(Date.now(), policy.hours), ...(session.via ? { via: session.via } : {}) };
    if (sessions) await sessions.put(sid, next);
    else
      await store.update((doc) => {
        doc.sessions[sid] = next;
      });
    return { ok: true, maxAge: policy.hours * 60 * 60 };
  };

  return {
    ownerEmail: owner,
    seal,
    open,
    sealed: Boolean(keyMaterial),
    person,
    ownerPerson,
    upsertUser,
    verifyPassword,
    startSession,
    endSession,
    removeSessions,
    deleteUser,
    clearRemoved,
    ensureOwnerPassword,
    currentPerson,
    officeNeedsTwoFactor,
    sessionCookie: (sid, maxAge = SESSION_SECONDS) => ({
      name: COOKIE,
      value: sid,
      maxAge: Number(maxAge) > 0 ? Number(maxAge) : SESSION_SECONDS,
      httpOnly: true,
    }),
    renewSession,
    clearCookies: () => [
      { name: COOKIE, value: '', maxAge: 0, httpOnly: true },
      { name: OUT_COOKIE, value: '1', maxAge: SESSION_SECONDS, httpOnly: false },
    ],
  };
}

export const cookieReader = (header) => {
  const jar = new Map();
  for (const part of String(header || '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name) jar.set(name, decodeURIComponent(rest.join('=')));
  }
  return jar;
};

export const cookieHeader = ({ name, value, maxAge, httpOnly }) =>
  `${name}=${encodeURIComponent(value)}; Path=/; SameSite=Lax; Max-Age=${maxAge}${httpOnly ? '; HttpOnly' : ''}`;
