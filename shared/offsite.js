// Off-site backup: one encrypted copy of the office record each day in a
// second S3-compatible store outside this host. Copies are locked with a
// passphrase before they leave (PBKDF2-SHA256 + AES-256-GCM). The last 30
// daily copies are kept. The store is chosen by the owner; the server holds
// the keys and the passphrase, never the office record.
import { assemble, hasRows } from './rows.js';

export const OFFSITE_KEEP = 30;
export const OFFSITE_FORMAT = 'tsf-offsite-v1';
export const OFFSITE_PREFIX_DEFAULT = 'tiger-striped/backups';
export const OFFSITE_ENV_KEYS = [
  'OFFSITE_BACKUP_ENDPOINT',
  'OFFSITE_BACKUP_REGION',
  'OFFSITE_BACKUP_BUCKET',
  'OFFSITE_BACKUP_KEY_ID',
  'OFFSITE_BACKUP_APP_KEY',
  'OFFSITE_BACKUP_PASSPHRASE',
];
const PBKDF2_ITERATIONS = 100000;
const AAD = 'tsf-offsite-v1';
const SAFE_DAILY = /^d-\d{8}\.enc$/;
const enc = new TextEncoder();
const dec = new TextDecoder();

const clean = (value, max = 300) => String(value == null ? '' : value).trim().slice(0, max);
const dayStamp = (date) => date.toISOString().slice(0, 10).replace(/-/g, '');
const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

const bytesToBase64 = (bytes) => {
  const data = new Uint8Array(bytes);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < data.length; i += chunk) binary += String.fromCharCode(...data.subarray(i, i + chunk));
  return btoa(binary);
};

const base64ToBytes = (text) => {
  const raw = atob(String(text || '').replace(/\s+/g, ''));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
};

const rfc3986 = (value) => encodeURIComponent(String(value)).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

export function offsiteConfig(env = {}) {
  const rawEndpoint = clean(env.OFFSITE_BACKUP_ENDPOINT, 500).replace(/\/+$/, '');
  const region = clean(env.OFFSITE_BACKUP_REGION || 'us-east-1', 80) || 'us-east-1';
  const bucket = clean(env.OFFSITE_BACKUP_BUCKET, 200);
  const keyId = clean(env.OFFSITE_BACKUP_KEY_ID, 200);
  const appKey = clean(env.OFFSITE_BACKUP_APP_KEY, 300);
  const passphrase = String(env.OFFSITE_BACKUP_PASSPHRASE || '');
  const prefix = clean(env.OFFSITE_BACKUP_PREFIX || OFFSITE_PREFIX_DEFAULT, 200).replace(/^\/+|\/+$/g, '') || OFFSITE_PREFIX_DEFAULT;
  const missing = [];
  if (!rawEndpoint) missing.push('OFFSITE_BACKUP_ENDPOINT');
  if (!bucket) missing.push('OFFSITE_BACKUP_BUCKET');
  if (!keyId) missing.push('OFFSITE_BACKUP_KEY_ID');
  if (!appKey) missing.push('OFFSITE_BACKUP_APP_KEY');
  if (!passphrase) missing.push('OFFSITE_BACKUP_PASSPHRASE');
  let endpoint = rawEndpoint;
  if (rawEndpoint) {
    try {
      const parsed = new URL(rawEndpoint);
      const local = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(parsed.hostname);
      if (parsed.username || parsed.password) {
        missing.push('OFFSITE_BACKUP_ENDPOINT (must not hold a sign-in or key)');
      } else if (parsed.search || parsed.hash) {
        missing.push('OFFSITE_BACKUP_ENDPOINT (use the plain service address)');
      } else if (!(parsed.protocol === 'https:' || (parsed.protocol === 'http:' && local))) {
        missing.push('OFFSITE_BACKUP_ENDPOINT (must be https, or http on a local test address)');
      }
    } catch {
      missing.push('OFFSITE_BACKUP_ENDPOINT (not a full web address)');
    }
  }
  if (passphrase && passphrase.length < 12) missing.push('OFFSITE_BACKUP_PASSPHRASE (use at least 12 characters)');
  return {
    configured: missing.length === 0,
    missing,
    endpoint,
    region,
    bucket,
    keyId,
    appKey,
    passphrase,
    prefix,
  };
}

/* ---------- Encryption ---------- */

async function deriveBackupKey(passphrase, salt, usage) {
  const base = await crypto.subtle.importKey('raw', enc.encode(String(passphrase)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}

export async function encryptBackup(plainText, passphrase, meta = {}) {
  const secret = String(passphrase || '');
  if (secret.length < 1) throw new Error('The off-site passphrase is not set.');
  const plain = enc.encode(String(plainText == null ? '' : plainText));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(secret, salt, 'encrypt');
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(AAD) }, key, plain);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', plain));
  return {
    format: OFFSITE_FORMAT,
    createdAt: new Date().toISOString(),
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-256-GCM',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(cipher),
    plainBytes: plain.length,
    plainSha256: toHex(digest),
    meta: {
      backupKey: clean(meta.backupKey, 40),
    },
  };
}

export async function decryptBackup(envelope, passphrase) {
  let box = envelope;
  if (typeof box === 'string') {
    try { box = JSON.parse(box); } catch { throw new Error('The off-site copy is not a readable backup file.'); }
  }
  if (!box || typeof box !== 'object') throw new Error('The off-site copy is not a readable backup file.');
  if (box.format !== OFFSITE_FORMAT) throw new Error('The off-site copy has an unknown format.');
  if (box.kdf !== 'PBKDF2-SHA256' || box.cipher !== 'AES-256-GCM') throw new Error('The off-site copy uses an unknown lock.');
  if (box.iterations !== PBKDF2_ITERATIONS) throw new Error('The off-site copy has an unexpected lock strength.');
  const secret = String(passphrase || '');
  if (!secret) throw new Error('The off-site passphrase is empty.');
  let salt;
  let iv;
  let cipher;
  try {
    salt = base64ToBytes(box.salt);
    iv = base64ToBytes(box.iv);
    cipher = base64ToBytes(box.ciphertext);
  } catch {
    throw new Error('The off-site copy is damaged.');
  }
  if (salt.length !== 16 || iv.length !== 12) throw new Error('The off-site copy is damaged.');
  try {
    const key = await deriveBackupKey(secret, salt, 'decrypt');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(AAD) }, key, cipher);
    const text = dec.decode(plain);
    if (box.plainSha256) {
      const digest = toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', plain)));
      if (digest !== String(box.plainSha256)) throw new Error('checksum');
    }
    return text;
  } catch (err) {
    if (String(err && err.message) === 'checksum') throw new Error('The off-site copy did not pass its checksum.');
    throw new Error('The off-site copy could not be unlocked with this passphrase.');
  }
}

/* ---------- S3-compatible store (AWS SigV4) ---------- */

const hmacSha256 = async (keyBytes, text) => {
  const raw = typeof keyBytes === 'string' ? enc.encode(keyBytes) : keyBytes;
  const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
};

const sha256Hex = async (data) => {
  const bytes = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data);
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
};

const xmlDecode = (value) => String(value || '')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&amp;/g, '&');

export function createS3Client(config, fetchImpl = globalThis.fetch) {
  const endpoint = new URL(config.endpoint);
  const baseSegments = endpoint.pathname.split('/').filter(Boolean);
  const prefix = String(config.prefix || OFFSITE_PREFIX_DEFAULT).replace(/^\/+|\/+$/g, '');
  const fullKey = (key) => `${prefix}/${key}`;

  const request = async (method, key = '', query = {}, body = null, contentType = '') => {
    const parts = [...baseSegments, rfc3986(config.bucket)];
    if (key) parts.push(...String(key).split('/').map(rfc3986));
    const canonicalPath = `/${parts.join('/')}`;
    const params = Object.entries(query || {})
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([k, value]) => [rfc3986(k), rfc3986(value)])
      .sort(([ak, av], [bk, bv]) => (ak === bk ? (av < bv ? -1 : av > bv ? 1 : 0) : (ak < bk ? -1 : 1)));
    const canonicalQuery = params.map(([k, v]) => `${k}=${v}`).join('&');
    const payload = body == null ? '' : String(body);
    const payloadHash = await sha256Hex(payload);
    const amzDate = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const dateStamp = amzDate.slice(0, 8);
    const headers = {
      host: endpoint.host,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    };
    if (contentType) headers['content-type'] = contentType;
    const names = Object.keys(headers).sort();
    const canonicalHeaders = names.map((name) => `${name}:${String(headers[name]).trim().replace(/\s+/g, ' ')}\n`).join('');
    const signedHeaders = names.join(';');
    const canonicalRequest = [method, canonicalPath, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const scope = `${dateStamp}/${config.region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256Hex(canonicalRequest)].join('\n');
    const kDate = await hmacSha256('AWS4' + config.appKey, dateStamp);
    const kRegion = await hmacSha256(kDate, config.region);
    const kService = await hmacSha256(kRegion, 's3');
    const kSigning = await hmacSha256(kService, 'aws4_request');
    const signature = toHex(await hmacSha256(kSigning, stringToSign));
    headers.authorization = `AWS4-HMAC-SHA256 Credential=${config.keyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    const url = `${endpoint.origin}${canonicalPath}${canonicalQuery ? `?${canonicalQuery}` : ''}`;
    try {
      return await fetchImpl(url, {
        method,
        headers,
        body: body == null ? undefined : payload,
      });
    } catch {
      throw new Error('The off-site store could not be reached.');
    }
  };

  const errorFor = async (res) => {
    let code = '';
    try {
      const text = await res.text();
      code = (text.match(/<Code>([^<]+)<\/Code>/) || [])[1] || '';
    } catch { /* nothing to add */ }
    return `The off-site store answered ${res.status}${code ? ` (${clean(code, 40)})` : ''}.`;
  };

  return {
    prefix,
    async put(key, text) {
      const res = await request('PUT', fullKey(key), {}, text, 'application/json; charset=utf-8');
      if (!res.ok) throw new Error(await errorFor(res));
      return { key, bytes: enc.encode(String(text)).length };
    },
    async get(key) {
      const res = await request('GET', fullKey(key));
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(await errorFor(res));
      return res.text();
    },
    async remove(key) {
      const res = await request('DELETE', fullKey(key));
      if (res.status === 404) return;
      if (!res.ok) throw new Error(await errorFor(res));
    },
    async list() {
      const found = [];
      let token = '';
      for (let page = 0; page < 20; page += 1) {
        const query = { 'list-type': '2', prefix: `${prefix}/` };
        if (token) query['continuation-token'] = token;
        const res = await request('GET', '', query);
        if (!res.ok) throw new Error(await errorFor(res));
        const xml = await res.text();
        for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
          const block = match[1];
          const rawKey = xmlDecode((block.match(/<Key>([\s\S]*?)<\/Key>/) || [])[1] || '');
          if (!rawKey.startsWith(`${prefix}/`)) continue;
          found.push({
            key: rawKey.slice(prefix.length + 1),
            size: Number((block.match(/<Size>([\s\S]*?)<\/Size>/) || [])[1]) || 0,
            lastModified: xmlDecode((block.match(/<LastModified>([\s\S]*?)<\/LastModified>/) || [])[1] || ''),
          });
        }
        const truncated = /<IsTruncated>\s*true\s*<\/IsTruncated>/i.test(xml);
        token = xmlDecode((xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/) || [])[1] || '');
        if (!truncated || !token) break;
      }
      return found;
    },
  };
}

/* ---------- Status, copy, schedule and restore ---------- */

const redact = (text, config) => {
  let out = String(text || 'Copy failed.');
  for (const secret of [config.passphrase, config.appKey, config.keyId]) {
    if (secret) out = out.split(secret).join('[hidden]');
  }
  return out.slice(0, 240);
};

export function offsiteStatusPublic(env = {}, meta = null) {
  const config = offsiteConfig(env);
  const info = meta && typeof meta === 'object' ? meta : null;
  let store = '';
  let bucket = '';
  if (config.configured) {
    try { store = info && info.store ? String(info.store) : new URL(config.endpoint).host; } catch { store = ''; }
    bucket = config.bucket;
  }
  return {
    configured: config.configured,
    missing: config.missing,
    store,
    bucket,
    rule: 'One encrypted copy each day; the last 30 daily copies are kept.',
    last: info ? {
      ok: Boolean(info.ok),
      tryAt: String(info.tryAt || ''),
      lastAt: String(info.at || ''),
      lastKey: String(info.key || ''),
      backupKey: String(info.backupKey || ''),
      bytes: Number(info.bytes) || 0,
      plainBytes: Number(info.plainBytes) || 0,
      kept: Number(info.kept) || 0,
      verified: Boolean(info.verified),
      error: String(info.error || ''),
    } : null,
    lastRestore: info && info.lastRestore && info.lastRestore.at ? {
      at: String(info.lastRestore.at),
      key: String(info.lastRestore.key || ''),
    } : null,
  };
}

export function offsiteDue(meta, now = new Date()) {
  const day = dayStamp(now);
  if (meta && meta.ok && meta.day === day) return false;
  const lastTry = Date.parse(String((meta && meta.tryAt) || ''));
  if (Number.isFinite(lastTry) && now.getTime() - lastTry < 60 * 60 * 1000) return false;
  return true;
}

export async function copyOffsiteNow({ env = {}, store, rows = null, backups, now = new Date(), fetchImpl = globalThis.fetch } = {}) {
  const config = offsiteConfig(env);
  if (!config.configured) {
    const error = `Off-site backup is not connected yet. Add the server settings: ${config.missing.join(', ')}.`;
    return { ok: false, configured: false, error, offsite: offsiteStatusPublic(env, null) };
  }
  let host = '';
  try { host = new URL(config.endpoint).host; } catch { host = ''; }
  let record = null;
  try {
    const db = await store.read();
    const tables = rows && typeof rows.readAll === 'function' ? await rows.readAll().catch(() => null) : null;
    const moved = hasRows(tables);
    const source = moved ? { ...db, workspace: assemble(db.workspace, tables) } : { ...db };
    delete source.partnerBooks;
    const copy = await backups.snapshot(source, { force: true });
    if (!copy || !copy.key) throw new Error('A fresh local backup could not be taken.');
    const doc = await backups.read(copy.key);
    if (!doc || !doc.workspace || typeof doc.workspace !== 'object') throw new Error('The fresh backup could not be read back.');
    const plainText = JSON.stringify(doc);
    const envelope = await encryptBackup(plainText, config.passphrase, { backupKey: copy.key });
    const body = JSON.stringify(envelope);
    const client = createS3Client(config, fetchImpl);
    const key = `d-${dayStamp(now)}.enc`;
    await client.put(key, body);
    /* Read the copy back and unlock it before calling it done. A store that
       accepted the upload but cannot return a readable copy is not a backup. */
    const readBack = await client.get(key);
    if (!readBack) throw new Error('The off-site copy could not be read back.');
    let unlocked;
    try { unlocked = await decryptBackup(readBack, config.passphrase); } catch {
      throw new Error('The off-site copy did not unlock when read back.');
    }
    if (unlocked !== plainText) throw new Error('The off-site copy read back did not match the office backup.');

    const listed = await client.list();
    const daily = listed.filter((row) => SAFE_DAILY.test(String(row.key || ''))).map((row) => String(row.key)).sort();
    const remove = daily.slice(0, Math.max(0, daily.length - OFFSITE_KEEP));
    for (const oldKey of remove) {
      if (oldKey === key) continue;
      await client.remove(oldKey);
    }
    const kept = Math.min(OFFSITE_KEEP, Math.max(1, daily.length - remove.length));
    const plainBytes = enc.encode(plainText).length;
    record = {
      ok: true,
      at: now.toISOString(),
      tryAt: now.toISOString(),
      day: dayStamp(now),
      key,
      backupKey: copy.key,
      bytes: enc.encode(body).length,
      plainBytes,
      kept,
      limit: OFFSITE_KEEP,
      verified: true,
      store: host,
      bucket: config.bucket,
      error: '',
    };
    await store.update((next) => {
      next.offsiteBackup = { ...(next.offsiteBackup || {}), ...record };
    });
    return { ok: true, configured: true, offsite: offsiteStatusPublic(env, record) };
  } catch (err) {
    const error = redact(err && err.message ? err.message : err, config);
    const prior = await store.read().catch(() => ({}));
    const recordNow = {
      ...(prior && prior.offsiteBackup && typeof prior.offsiteBackup === 'object' ? prior.offsiteBackup : {}),
      ok: false,
      tryAt: now.toISOString(),
      store: host,
      bucket: config.bucket,
      error,
    };
    await store.update((next) => {
      next.offsiteBackup = recordNow;
    }).catch(() => null);
    return { ok: false, configured: true, error, offsite: offsiteStatusPublic(env, recordNow) };
  }
}

export async function runScheduledOffsiteBackup({ env = {}, store, rows = null, backups, now = new Date(), fetchImpl = globalThis.fetch } = {}) {
  const config = offsiteConfig(env);
  if (!config.configured) return { skipped: true, configured: false, ok: true };
  const db = await store.read();
  if (!offsiteDue(db && db.offsiteBackup, now)) return { skipped: true, configured: true, ok: true };
  return copyOffsiteNow({ env, store, rows, backups, now, fetchImpl });
}

export async function downloadLatestOffsiteBackup({ env = {}, fetchImpl = globalThis.fetch } = {}) {
  const config = offsiteConfig(env);
  if (!config.configured) throw new Error('Off-site backup is not connected yet.');
  const client = createS3Client(config, fetchImpl);
  const listed = (await client.list())
    .filter((row) => SAFE_DAILY.test(String(row.key || '')))
    .sort((a, b) => String(b.key).localeCompare(String(a.key)));
  if (!listed.length) throw new Error('No off-site backup copy was found in the store.');
  const key = String(listed[0].key);
  const text = await client.get(key);
  if (!text) throw new Error('The newest off-site copy could not be read.');
  let envelope;
  try { envelope = JSON.parse(text); } catch { throw new Error('The newest off-site copy is damaged.'); }
  let plain;
  try { plain = await decryptBackup(envelope, config.passphrase); } catch (err) {
    const why = String(err && err.message || '');
    if (/passphrase/i.test(why)) throw new Error('The newest off-site copy could not be unlocked with the passphrase on this server.');
    throw new Error(why || 'The newest off-site copy is damaged.');
  }
  let doc;
  try { doc = JSON.parse(plain); } catch { throw new Error('The newest off-site copy is not a usable office backup.'); }
  if (!doc || !doc.workspace || typeof doc.workspace !== 'object') throw new Error('The newest off-site copy is not a usable office backup.');
  return { key, doc, backupKey: clean(envelope && envelope.meta && envelope.meta.backupKey, 40), bytes: enc.encode(plain).length };
}
