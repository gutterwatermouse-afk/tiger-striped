// Jobber connection: OAuth 2.0 with PKCE, encrypted token storage and the
// server-side proxy for sync. Tokens never reach the browser. Clients and
// service addresses move both ways; new Tiger work orders become Jobber jobs;
// Jobber jobs, quotes and invoices are read for the mirror; signed webhooks
// wake the sync.
import { cookieReader, cookieHeader, randomId } from './auth.js';

const JOBBER_API_VERSION = '2026-09-25';
const STATE_COOKIE = 'tsf_jobber_state';
const VERIFIER_COOKIE = 'tsf_jobber_verifier';
const STATE_MAX_AGE = 600;
const CLIENT_PAGE = 100;
const LIST_PAGE = 100;
const MAX_PAGES = 10;

const json = (status, body, cookies = []) => {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const cookie of cookies) headers.append('set-cookie', cookieHeader(cookie));
  headers.append('vary', 'Cookie');
  return new Response(JSON.stringify(body), { status, headers });
};

const redirect = (location, cookies = []) => {
  const headers = new Headers({ location, 'cache-control': 'no-store' });
  for (const cookie of cookies) headers.append('set-cookie', cookieHeader(cookie));
  return new Response(null, { status: 302, headers });
};

const clean = (value, max = 200) => String(value == null ? '' : value).trim().slice(0, max);
const enc = new TextEncoder();
const dec = new TextDecoder();
const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => new Uint8Array(String(hex).match(/.{1,2}/g)?.map((p) => parseInt(p, 16)) || []);
const b64url = (bytes) => Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256 = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text)));
const hmacBase64 = async (text, secret) => {
  const key = await crypto.subtle.importKey('raw', enc.encode(String(secret || '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(String(text || '')));
  return Buffer.from(new Uint8Array(sig)).toString('base64');
};
const sameText = (a, b) => {
  const left = String(a || '');
  const right = String(b || '');
  if (!left || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
};
const statusWord = (value) => clean(String(value || '').toLowerCase().replace(/_/g, ' '), 40);

const configOf = (env = {}) => {
  const base = clean(env.JOBBER_API_BASE || 'https://api.getjobber.com', 500).replace(/\/+$/, '');
  const clientId = clean(env.JOBBER_CLIENT_ID, 200);
  const clientSecret = clean(env.JOBBER_CLIENT_SECRET, 300);
  return {
    clientId,
    clientSecret,
    base,
    authorizeUrl: clean(env.JOBBER_AUTHORIZE_URL || `${base}/api/oauth/authorize`, 500),
    tokenUrl: clean(env.JOBBER_TOKEN_URL || `${base}/api/oauth/token`, 500),
    graphqlUrl: clean(env.JOBBER_GRAPHQL_URL || `${base}/api/graphql`, 500),
    version: clean(env.JOBBER_API_VERSION || JOBBER_API_VERSION, 40),
    configured: Boolean(clientId && clientSecret),
    secretKey: String(env.TSF_SECRET_KEY || ''),
  };
};

/* Tokens are sealed with AES-GCM when TSF_SECRET_KEY is set. Without a key
   they are still never sent to the browser, but the status page says so. */
const seal = async (plain, keyText) => {
  const text = String(plain || '');
  if (!text) return { sealed: false, value: '' };
  if (!keyText) return { sealed: false, value: text };
  const bits = await crypto.subtle.digest('SHA-256', enc.encode(`tsf-jobber-v1:${keyText}`));
  const key = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
  return { sealed: true, value: `enc:v1:${toHex(iv)}:${toHex(body)}` };
};

const open = async (stored, keyText) => {
  const record = stored && typeof stored === 'object' ? stored : { sealed: false, value: String(stored || '') };
  const text = String(record.value || '');
  if (!text) return '';
  if (!record.sealed) return text;
  if (!keyText) return '';
  try {
    const [ivHex, bodyHex] = text.replace(/^enc:v1:/, '').split(':');
    const bits = await crypto.subtle.digest('SHA-256', enc.encode(`tsf-jobber-v1:${keyText}`));
    const key = await crypto.subtle.importKey('raw', bits, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromHex(ivHex) }, key, fromHex(bodyHex));
    return dec.decode(plain);
  } catch (err) {
    return '';
  }
};

const pushLog = async (store, line) => {
  try {
    await store.update(async (db) => {
      db.jobber = db.jobber && typeof db.jobber === 'object' ? db.jobber : {};
      const log = Array.isArray(db.jobber.log) ? db.jobber.log : [];
      db.jobber.log = [{ at: new Date().toISOString(), ...line }, ...log].slice(0, 25);
    });
  } catch (err) {
    /* A log line must never break a sync answer. */
  }
};

const readJobber = (db) => (db && db.jobber && typeof db.jobber === 'object' ? db.jobber : {});
const connectionOf = (db) => {
  const conn = readJobber(db).connection;
  return conn && typeof conn === 'object' && conn.accessToken ? conn : null;
};

async function exchangeToken({ cfg, form }) {
  const res = await fetch(cfg.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams(form).toString(),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    const detail = body.error_description || body.error || `Jobber answered ${res.status}.`;
    throw new Error(String(detail).slice(0, 200));
  }
  return body;
}

async function graphqlCall({ cfg, token, query, variables = {} }) {
  const res = await fetch(cfg.graphqlUrl, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'x-jobber-graphql-version': cfg.version,
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) return { unauthorized: true };
  if (!res.ok) throw new Error(`Jobber answered ${res.status}.`);
  if (Array.isArray(body.errors) && body.errors.length) {
    throw new Error(clean(body.errors[0] && body.errors[0].message || 'Jobber refused the request.', 220));
  }
  return { data: body.data || {} };
}

async function accessTokenFor({ store, cfg, forceRefresh = false }) {
  const db = await store.read();
  const conn = connectionOf(db);
  if (!conn) return { ok: false, status: 409, error: 'Connect a Jobber account first.' };
  const expiresAt = Number(conn.expiresAt) || 0;
  if (!forceRefresh && expiresAt > Date.now() + 120_000) {
    const token = await open(conn.accessToken, cfg.secretKey);
    if (token) return { ok: true, token, conn };
  }
  const refresh = await open(conn.refreshToken, cfg.secretKey);
  if (!refresh) {
    return { ok: false, status: 401, error: 'Jobber needs you to connect the account again.' };
  }
  let body;
  try {
    body = await exchangeToken({
      cfg,
      form: { client_id: cfg.clientId, client_secret: cfg.clientSecret, grant_type: 'refresh_token', refresh_token: refresh },
    });
  } catch (err) {
    await pushLog(store, { level: 'error', event: 'refresh', message: clean(err.message, 200) });
    return { ok: false, status: 401, error: 'Jobber could not refresh the connection. Connect the account again.' };
  }
  const next = {
    ...conn,
    accessToken: await seal(body.access_token, cfg.secretKey),
    refreshToken: await seal(body.refresh_token || refresh, cfg.secretKey),
    expiresAt: Date.now() + (Number(body.expires_in) || 3600) * 1000,
    refreshedAt: new Date().toISOString(),
  };
  await store.update(async (db2) => {
    db2.jobber = db2.jobber && typeof db2.jobber === 'object' ? db2.jobber : {};
    db2.jobber.connection = next;
  });
  return { ok: true, token: body.access_token, conn: next };
}

async function jobberGraphql({ store, cfg, query, variables = {} }) {
  let token = await accessTokenFor({ store, cfg });
  if (!token.ok) return token;
  let res = await graphqlCall({ cfg, token: token.token, query, variables });
  if (res.unauthorized) {
    token = await accessTokenFor({ store, cfg, forceRefresh: true });
    if (!token.ok) return token;
    res = await graphqlCall({ cfg, token: token.token, query, variables });
    if (res.unauthorized) return { ok: false, status: 401, error: 'Jobber rejected the connection. Connect the account again.' };
  }
  return { ok: true, data: res.data };
}

const pickPrimary = (list) => {
  const rows = Array.isArray(list) ? list : [];
  return rows.find((x) => x && x.primary) || rows[0] || null;
};

const addressOf = (addr) => {
  const a = addr && typeof addr === 'object' ? addr : {};
  const street = [a.street1 || a.street || '', a.street2 || ''].filter(Boolean).join(' ').trim();
  return {
    address: clean(street, 180),
    city: clean(a.city, 80),
    province: clean(a.province, 40),
    postalCode: clean(a.postalCode, 20),
    country: clean(a.country || '', 40),
  };
};

const remoteClientOf = (row) => {
  const r = row && typeof row === 'object' ? row : {};
  const email = pickPrimary(r.emails);
  const phone = pickPrimary(r.phones);
  const property = (r.clientProperties && Array.isArray(r.clientProperties.nodes) ? r.clientProperties.nodes[0] : null) || null;
  const addr = addressOf(property ? property.address : r.billingAddress);
  const name = clean(r.name || [r.firstName, r.lastName].filter(Boolean).join(' ') || r.companyName || 'Jobber client', 180);
  return {
    remoteId: String(r.id || ''),
    name,
    company: clean(r.companyName || '', 160),
    email: clean(email && email.address || r.email || '', 180),
    phone: clean(phone && phone.number || r.phone || '', 60),
    ...addr,
    propertyId: property ? String(property.id || '') : '',
  };
};

const remoteJobOf = (row) => {
  const r = row && typeof row === 'object' ? row : {};
  const prop = r.property && typeof r.property === 'object' ? r.property : {};
  const client = r.client && typeof r.client === 'object' ? r.client : {};
  const addr = addressOf(prop.address);
  return {
    id: String(r.id || ''),
    number: clean(r.jobNumber, 40),
    title: clean(r.title, 180),
    status: statusWord(r.jobStatus),
    total: Number(r.total) || 0,
    invoicedTotal: Number(r.invoicedTotal) || 0,
    startAt: clean(r.startAt, 40),
    endAt: clean(r.endAt, 40),
    completedAt: clean(r.completedAt, 40),
    createdAt: clean(r.createdAt, 40),
    updatedAt: clean(r.updatedAt, 40),
    clientRemoteId: String(client.id || ''),
    clientName: clean(client.name, 160),
    propertyId: String(prop.id || ''),
    ...addr,
  };
};

const remoteQuoteOf = (row) => {
  const r = row && typeof row === 'object' ? row : {};
  const prop = r.property && typeof r.property === 'object' ? r.property : {};
  const client = r.client && typeof r.client === 'object' ? r.client : {};
  const addr = addressOf(prop.address);
  const amounts = r.amounts && typeof r.amounts === 'object' ? r.amounts : {};
  return {
    id: String(r.id || ''),
    number: clean(r.quoteNumber, 40),
    title: clean(r.title, 180),
    status: statusWord(r.quoteStatus),
    total: Number(amounts.total) || 0,
    sentAt: clean(r.sentAt, 40),
    transitionedAt: clean(r.transitionedAt, 40),
    createdAt: clean(r.createdAt, 40),
    updatedAt: clean(r.updatedAt, 40),
    clientRemoteId: String(client.id || ''),
    clientName: clean(client.name, 160),
    propertyId: String(prop.id || ''),
    ...addr,
  };
};

const remoteInvoiceOf = (row) => {
  const r = row && typeof row === 'object' ? row : {};
  const client = r.client && typeof r.client === 'object' ? r.client : {};
  const amounts = r.amounts && typeof r.amounts === 'object' ? r.amounts : {};
  const jobs = r.jobs && Array.isArray(r.jobs.nodes) ? r.jobs.nodes : [];
  return {
    id: String(r.id || ''),
    number: clean(r.invoiceNumber, 40),
    subject: clean(r.subject, 180),
    status: statusWord(r.invoiceStatus),
    total: Number(amounts.total) || 0,
    balance: Number(amounts.invoiceBalance != null ? amounts.invoiceBalance : amounts.balance) || 0,
    issuedDate: clean(r.issuedDate, 40),
    dueDate: clean(r.dueDate, 40),
    createdAt: clean(r.createdAt, 40),
    updatedAt: clean(r.updatedAt, 40),
    clientRemoteId: String(client.id || ''),
    clientName: clean(client.name, 160),
    jobIds: jobs.map((j) => String(j && j.id || '')).filter(Boolean),
  };
};

const personOf = async (request, auth) => {
  try {
    return await auth.currentPerson(cookieReader(request.headers.get('cookie')));
  } catch (err) {
    return null;
  }
};

export async function handleJobber({ request, url, env = {}, auth, store, appOrigin = '' }) {
  const method = String(request.method || 'GET').toUpperCase();
  const tail = url.pathname.replace(/^\/api\/jobber\/?/, '').replace(/\/+$/, '');
  const cfg = configOf(env);
  const origin = clean(appOrigin || url.origin, 300).replace(/\/+$/, '');
  const redirectUri = `${origin}/api/jobber/callback`;

  if (tail === 'callback' && method === 'GET') {
    const cookies = cookieReader(request.headers.get('cookie'));
    const state = clean(url.searchParams.get('state'), 200);
    const code = clean(url.searchParams.get('code'), 500);
    const oauthError = clean(url.searchParams.get('error_description') || url.searchParams.get('error') || '', 200);
    const clear = [
      { name: STATE_COOKIE, value: '', maxAge: 0, httpOnly: true },
      { name: VERIFIER_COOKIE, value: '', maxAge: 0, httpOnly: true },
    ];
    const fail = (message) => redirect(`${origin}/#/jobber?jobber=error&message=${encodeURIComponent(message)}`, clear);
    if (oauthError) return fail(oauthError);
    if (!cfg.configured) return fail('Jobber is not set up on this server yet.');
    if (!state || state !== String(cookies.get(STATE_COOKIE) || '')) return fail('The Jobber sign-in expired. Try Connect again.');
    const verifier = String(cookies.get(VERIFIER_COOKIE) || '');
    if (!code || !verifier) return fail('Jobber did not send a code. Try Connect again.');
    let tokens;
    try {
      tokens = await exchangeToken({
        cfg,
        form: {
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
          code_verifier: verifier,
        },
      });
    } catch (err) {
      await pushLog(store, { level: 'error', event: 'connect', message: clean(err.message, 200) });
      return fail(`Jobber refused the connection: ${err.message}`);
    }
    let accountId = '';
    let accountName = 'Jobber account';
    try {
      const res = await graphqlCall({
        cfg,
        token: tokens.access_token,
        query: 'query JobberAccount { account { id name } }',
      });
      const account = res.data && res.data.account ? res.data.account : {};
      accountId = clean(account.id, 200);
      accountName = clean(account.name, 160) || accountName;
    } catch (err) {
      /* The token is still good; the account name can be filled in on the next sync. */
    }
    const now = new Date().toISOString();
    const connection = {
      accessToken: await seal(tokens.access_token, cfg.secretKey),
      refreshToken: await seal(tokens.refresh_token || '', cfg.secretKey),
      expiresAt: Date.now() + (Number(tokens.expires_in) || 3600) * 1000,
      accountId,
      accountName,
      connectedAt: now,
      connectedBy: '',
    };
    await store.update(async (db) => {
      db.jobber = db.jobber && typeof db.jobber === 'object' ? db.jobber : {};
      db.jobber.connection = connection;
      db.jobber.lastSyncAt = '';
      db.jobber.lastResult = null;
      db.jobber.webhookEvents = [];
      db.jobber.lastWebhookAt = '';
    });
    await pushLog(store, { level: 'ok', event: 'connect', message: `Connected ${accountName}` });
    return redirect(`${origin}/#/jobber?jobber=connected`, clear);
  }

  /* Jobber posts change notices to this address. Jobber signs the raw body
     with the app client secret. No account cookie is sent, so the signature is
     the proof. A valid notice is queued; the Jobber screen collects it. */
  if (tail === 'webhook' && method === 'POST') {
    if (!cfg.clientSecret) return json(503, { ok: false, error: 'Jobber webhook secret is not set on this server.' });
    const raw = await request.text().catch(() => '');
    if (raw.length > 100_000) return json(413, { ok: false, error: 'That webhook body is too large.' });
    const given = String(request.headers.get('x-jobber-hmac-sha256') || '').trim();
    const expected = await hmacBase64(raw, cfg.clientSecret);
    if (!sameText(given, expected)) return json(401, { ok: false, error: 'That webhook signature is not valid.' });
    let payload = {};
    try { payload = raw ? JSON.parse(raw) : {}; } catch (err) { return json(400, { ok: false, error: 'That webhook body is not valid.' }); }
    const event = payload && payload.data && payload.data.webHookEvent ? payload.data.webHookEvent : payload;
    const topic = clean(event && event.topic || '', 80).toUpperCase();
    const itemId = clean(event && event.itemId || '', 240);
    const occurredAt = clean(event && event.occurredAt || '', 60);
    const accountId = clean(event && event.accountId || '', 200);
    const dbIn = await store.read();
    const jbIn = readJobber(dbIn);
    const connIn = connectionOf(dbIn);
    if (!topic) return json(200, { ok: true, ignored: 'No event topic.' });
    if (connIn && connIn.accountId && accountId && String(connIn.accountId) !== accountId) {
      return json(200, { ok: true, ignored: 'Another Jobber account.' });
    }
    if (topic === 'APP_DISCONNECT') {
      await store.update(async (db) => {
        db.jobber = db.jobber && typeof db.jobber === 'object' ? db.jobber : {};
        db.jobber.connection = null;
        db.jobber.lastSyncAt = '';
        db.jobber.lastResult = null;
        db.jobber.webhookEvents = [];
      });
      await pushLog(store, { level: 'warn', event: 'webhook', message: 'Jobber app disconnected by the account owner' });
      return json(200, { ok: true, disconnected: true });
    }
    const key = `${topic}|${itemId}|${occurredAt}`;
    const now = new Date().toISOString();
    await store.update(async (db) => {
      db.jobber = db.jobber && typeof db.jobber === 'object' ? db.jobber : {};
      const seen = Array.isArray(db.jobber.webhookSeen) ? db.jobber.webhookSeen : [];
      if (seen.includes(key)) return;
      db.jobber.webhookSeen = [key, ...seen].slice(0, 200);
      const events = Array.isArray(db.jobber.webhookEvents) ? db.jobber.webhookEvents : [];
      db.jobber.webhookEvents = [{ topic, itemId, occurredAt, accountId, at: now }, ...events].slice(0, 100);
      db.jobber.lastWebhookAt = now;
    });
    await pushLog(store, { level: 'info', event: 'webhook', message: `Jobber notice: ${topic}${itemId ? ` ${itemId}` : ''}` });
    return json(200, { ok: true });
  }

  const who = await personOf(request, auth);
  if (!who) return json(401, { ok: false, error: 'Sign in as an administrator to use Jobber.' });
  if (who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can connect or sync Jobber.' });
  try {
    const db = await store.read();
    if (db.workspace && db.workspace.security && db.workspace.security.requireTwoFactor && !who.twoFactor) {
      return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up before using Jobber.' });
    }
  } catch (err) {
    /* a missing security block means two-factor is not required */
  }

  if (tail === 'status' && method === 'GET') {
    const db = await store.read();
    const jb = readJobber(db);
    const conn = connectionOf(db);
    const lastSyncAt = String(jb.lastSyncAt || '');
    const events = Array.isArray(jb.webhookEvents) ? jb.webhookEvents : [];
    const pendingEvents = events.filter((e) => e && (!lastSyncAt || String(e.at || '') > lastSyncAt)).length;
    return json(200, {
      ok: true,
      configured: cfg.configured,
      connected: Boolean(conn),
      accountName: conn ? String(conn.accountName || 'Jobber account') : '',
      accountId: conn ? String(conn.accountId || '') : '',
      connectedAt: conn ? String(conn.connectedAt || '') : '',
      lastSyncAt,
      lastResult: jb.lastResult || null,
      log: Array.isArray(jb.log) ? jb.log.slice(0, 20) : [],
      apiVersion: cfg.version,
      redirectUri,
      webhookUrl: `${origin}/api/jobber/webhook`,
      lastWebhookAt: String(jb.lastWebhookAt || ''),
      pendingEvents,
      encrypted: Boolean(cfg.secretKey) && Boolean(conn && conn.accessToken && conn.accessToken.sealed),
      missing: cfg.configured ? [] : ['JOBBER_CLIENT_ID', 'JOBBER_CLIENT_SECRET'],
      scope: 'clients,jobs,quotes,invoices',
    });
  }

  if (tail === 'connect' && method === 'GET') {
    if (!cfg.configured) {
      return json(503, {
        ok: false,
        error: 'Jobber is not set up on this server yet. Add JOBBER_CLIENT_ID and JOBBER_CLIENT_SECRET, then try again.',
        redirectUri,
      });
    }
    const state = randomId(24);
    const verifier = randomId(48);
    const challenge = b64url(await sha256(verifier));
    const target = new URL(cfg.authorizeUrl);
    target.searchParams.set('response_type', 'code');
    target.searchParams.set('client_id', cfg.clientId);
    target.searchParams.set('redirect_uri', redirectUri);
    target.searchParams.set('state', state);
    target.searchParams.set('code_challenge', challenge);
    target.searchParams.set('code_challenge_method', 'S256');
    return redirect(target.toString(), [
      { name: STATE_COOKIE, value: state, maxAge: STATE_MAX_AGE, httpOnly: true },
      { name: VERIFIER_COOKIE, value: verifier, maxAge: STATE_MAX_AGE, httpOnly: true },
    ]);
  }

  if (tail === 'disconnect' && method === 'POST') {
    /* Tell Jobber the app is disconnected too. A failed call must not stop
       the local disconnect: the stored tokens are removed either way. */
    if (cfg.configured) {
      try {
        await jobberGraphql({
          store,
          cfg,
          query: 'mutation TigerDisconnect { appDisconnect { app { name author } userErrors { message } } }',
        });
      } catch (err) {
        /* best effort */
      }
    }
    await store.update(async (db) => {
      db.jobber = db.jobber && typeof db.jobber === 'object' ? db.jobber : {};
      db.jobber.connection = null;
      db.jobber.lastSyncAt = '';
      db.jobber.lastResult = null;
      db.jobber.webhookEvents = [];
    });
    await pushLog(store, { level: 'info', event: 'disconnect', message: 'Jobber disconnected' });
    return json(200, { ok: true, connected: false });
  }

  if (tail === 'pull' && method === 'POST') {
    if (!cfg.configured) return json(503, { ok: false, error: 'Jobber is not set up on this server yet.' });
    const clientQuery = `query TigerClients($first: Int!, $after: String) {
      clients(first: $first, after: $after) {
        nodes {
          id
          name
          firstName
          lastName
          companyName
          isCompany
          isArchived
          emails { address description primary }
          phones { number description primary }
          billingAddress { street1 street2 city province postalCode country }
          clientProperties(first: 10) { nodes { id address { street1 street2 city province postalCode country } } }
        }
        pageInfo { hasNextPage endCursor }
        totalCount
      }
    }`;
    const rows = [];
    const seenIds = new Set();
    let after = null;
    let pages = 0;
    let clientHasMore = false;
    let totalCount = 0;
    while (pages < MAX_PAGES) {
      let res;
      try {
        res = await jobberGraphql({ store, cfg, query: clientQuery, variables: { first: CLIENT_PAGE, after } });
      } catch (err) {
        await pushLog(store, { level: 'error', event: 'pull', message: clean(err.message, 200) });
        return json(502, { ok: false, error: `Jobber could not be read: ${clean(err.message, 200)}` });
      }
      if (!res.ok) {
        await pushLog(store, { level: 'error', event: 'pull', message: clean(res.error, 200) });
        return json(res.status || 502, { ok: false, error: res.error || 'Jobber could not be read.' });
      }
      const node = res.data && res.data.clients ? res.data.clients : {};
      const pageRows = (Array.isArray(node.nodes) ? node.nodes : [])
        .filter((c) => c && !c.isArchived)
        .map(remoteClientOf)
        .filter((c) => c.remoteId && !/^Jobber client$/i.test(c.name));
      for (const row of pageRows) {
        if (seenIds.has(row.remoteId)) continue;
        seenIds.add(row.remoteId);
        rows.push(row);
      }
      totalCount = Number(node.totalCount) || totalCount;
      pages += 1;
      const info = node.pageInfo || {};
      if (!info.hasNextPage || !info.endCursor) break;
      after = String(info.endCursor);
      clientHasMore = pages >= MAX_PAGES;
    }
    const listSpecs = [
      {
        kind: 'jobs',
        map: remoteJobOf,
        query: `query TigerJobs($first: Int!, $after: String) {
          jobs(first: $first, after: $after) {
            nodes {
              id
              title
              jobNumber
              jobStatus
              total
              invoicedTotal
              startAt
              endAt
              completedAt
              createdAt
              updatedAt
              client { id name }
              property { id address { street1 street2 city province postalCode } }
            }
            pageInfo { hasNextPage endCursor }
          }
        }`,
      },
      {
        kind: 'quotes',
        map: remoteQuoteOf,
        query: `query TigerQuotes($first: Int!, $after: String) {
          quotes(first: $first, after: $after) {
            nodes {
              id
              quoteNumber
              title
              quoteStatus
              amounts { total }
              sentAt
              transitionedAt
              createdAt
              updatedAt
              client { id name }
              property { id address { street1 city province postalCode } }
            }
            pageInfo { hasNextPage endCursor }
          }
        }`,
      },
      {
        kind: 'invoices',
        map: remoteInvoiceOf,
        query: `query TigerInvoices($first: Int!, $after: String) {
          invoices(first: $first, after: $after) {
            nodes {
              id
              invoiceNumber
              subject
              invoiceStatus
              amounts { total invoiceBalance }
              issuedDate
              dueDate
              createdAt
              updatedAt
              client { id name }
              jobs(first: 10) { nodes { id } }
            }
            pageInfo { hasNextPage endCursor }
          }
        }`,
      },
    ];
    const lists = {};
    const warnings = [];
    if (clientHasMore) warnings.push({ kind: 'clients', error: `Only the first ${rows.length} of ${totalCount || rows.length} clients were read. The list is larger than one sync reads.` });
    for (const spec of listSpecs) {
      const collected = [];
      const seenListIds = new Set();
      let cursor = null;
      let listTotal = 0;
      let failure = '';
      let more = false;
      for (let page = 0; page < MAX_PAGES; page += 1) {
        let out;
        try {
          out = await jobberGraphql({ store, cfg, query: spec.query, variables: { first: LIST_PAGE, after: cursor } });
        } catch (err) {
          failure = clean(err.message, 220);
          break;
        }
        if (!out.ok) {
          failure = clean(out.error || 'Jobber refused the request.', 220);
          break;
        }
        const node = out.data && out.data[spec.kind] ? out.data[spec.kind] : {};
        const pageRows = (Array.isArray(node.nodes) ? node.nodes : []).map(spec.map).filter((r) => r.id);
        for (const row of pageRows) {
          if (seenListIds.has(row.id)) continue;
          seenListIds.add(row.id);
          collected.push(row);
        }
        listTotal = Number(node.totalCount) || listTotal;
        const info = node.pageInfo || {};
        if (!info.hasNextPage || !info.endCursor) { more = false; break; }
        cursor = String(info.endCursor);
        more = page + 1 >= MAX_PAGES;
      }
      lists[spec.kind] = collected;
      if (failure) {
        warnings.push({ kind: spec.kind, error: failure });
      } else if (more) {
        warnings.push({ kind: spec.kind, error: listTotal ? `Only the first ${collected.length} of ${listTotal} ${spec.kind} were read. The list is larger than one sync reads.` : `Only the first ${collected.length} ${spec.kind} were read. The list is larger than one sync reads.` });
      }
    }
    const readAt = new Date().toISOString();
    return json(200, {
      ok: true,
      clients: rows,
      jobs: lists.jobs || [],
      quotes: lists.quotes || [],
      invoices: lists.invoices || [],
      totalCount: totalCount || rows.length,
      hasMore: Boolean(clientHasMore),
      warnings,
      note: clientHasMore ? `The first ${rows.length} of ${totalCount || rows.length} Jobber clients were read. The list is larger than one sync reads.` : `${rows.length} Jobber client${rows.length === 1 ? '' : 's'} read.`,
      readAt,
    });
  }

  if (tail === 'push' && method === 'POST') {
    if (!cfg.configured) return json(503, { ok: false, error: 'Jobber is not set up on this server yet.' });
    const raw = await request.text().catch(() => '');
    if (raw.length > 1_000_000) return json(413, { ok: false, error: 'That sync batch is too large.' });
    let payload = {};
    try { payload = raw ? JSON.parse(raw) : {}; } catch (err) { return json(400, { ok: false, error: 'That sync batch is not valid.' }); }
    const rows = (Array.isArray(payload && payload.clients) ? payload.clients : []).slice(0, CLIENT_PAGE);
    if (!rows.length) return json(200, { ok: true, clients: [], pushed: 0 });
    const clientFields = 'id name firstName lastName companyName emails { address primary } phones { number primary } clientProperties(first: 10) { nodes { id address { street1 street2 city province postalCode } } }';
    const createMutation = `mutation TigerClientCreate($input: ClientCreateInput!) {
      clientCreate(input: $input) {
        client { ${clientFields} }
        userErrors { message path }
      }
    }`;
    const editMutation = `mutation TigerClientEdit($clientId: EncodedId!, $input: ClientEditInput!) {
      clientEdit(clientId: $clientId, input: $input) {
        client { ${clientFields} }
        userErrors { message path }
      }
    }`;
    const results = [];
    let pushed = 0;
    for (const row of rows) {
      const localId = clean(row && row.localId, 120);
      const remoteId = clean(row && row.remoteId, 240);
      const name = clean(row && row.name, 180);
      if (!localId || !name) {
        results.push({ localId, remoteId, ok: false, error: 'The customer needs a name.' });
        continue;
      }
      const parts = name.split(/\s+/);
      const firstName = parts.shift() || name;
      const lastName = parts.join(' ');
      const email = clean(row.email, 180);
      const phone = clean(row.phone, 60);
      const address = clean(row.address, 180);
      const city = clean(row.city, 80);
      const province = clean(row.province, 40) || (city ? 'AB' : '');
      const postalCode = clean(row.postalCode, 20);
      const property = address || city ? [{ address: { street1: address || city, city, province, postalCode, country: 'CA' } }] : [];
      try {
        let res;
        if (remoteId) {
          const input = { firstName, lastName, ...(lastName ? {} : { lastName: '' }) };
          if (clean(row.company, 160)) input.companyName = clean(row.company, 160);
          const remoteEmail = clean(row.remoteEmail, 180).toLowerCase();
          const remotePhone = clean(row.remotePhone, 60).replace(/\D/g, '');
          if (email && email.toLowerCase() !== remoteEmail) input.emailsToAdd = [{ description: 'MAIN', primary: true, address: email }];
          if (phone && phone.replace(/\D/g, '') !== remotePhone) input.phonesToAdd = [{ number: phone, primary: true }];
          if (address || city) input.billingAddress = { street1: address || city, street2: '', city, province, postalCode, country: 'CA' };
          res = await jobberGraphql({ store, cfg, query: editMutation, variables: { clientId: remoteId, input } });
        } else {
          const input = { firstName, lastName };
          if (clean(row.company, 160)) input.companyName = clean(row.company, 160);
          if (email) input.emails = [{ description: 'MAIN', primary: true, address: email }];
          if (phone) input.phones = [{ number: phone, primary: true }];
          if (property.length) input.properties = property;
          res = await jobberGraphql({ store, cfg, query: createMutation, variables: { input } });
        }
        if (!res.ok) {
          results.push({ localId, remoteId, ok: false, error: res.error || 'Jobber refused the client.' });
          continue;
        }
        const field = remoteId ? res.data && res.data.clientEdit : res.data && res.data.clientCreate;
        const errors = field && Array.isArray(field.userErrors) ? field.userErrors : [];
        if (errors.length) {
          results.push({ localId, remoteId, ok: false, error: clean(errors[0] && errors[0].message || 'Jobber refused the client.', 200) });
          continue;
        }
        const client = field && field.client ? field.client : null;
        if (!client || !client.id) {
          results.push({ localId, remoteId, ok: false, error: 'Jobber returned no client record.' });
          continue;
        }
        pushed += 1;
        const knownPropertyId = clean(row && row.propertyId, 240);
        const remote = remoteClientOf({
          ...client,
          name,
          emails: client.emails && client.emails.length ? client.emails : email ? [{ address: email, primary: true }] : [],
          phones: client.phones && client.phones.length ? client.phones : phone ? [{ number: phone, primary: true }] : [],
          billingAddress: { street1: address, city, province, postalCode, country: 'CA' },
          clientProperties: client.clientProperties || (knownPropertyId ? { nodes: [{ id: knownPropertyId, address: { street1: address, city, province, postalCode } }] } : undefined),
        });
        results.push({
          localId,
          remoteId: String(client.id),
          ok: true,
          remote,
        });
      } catch (err) {
        results.push({ localId, remoteId, ok: false, error: clean(err.message, 200) });
      }
    }
    return json(200, { ok: true, clients: results, pushed, pushedAt: new Date().toISOString() });
  }

  if (tail === 'push-jobs' && method === 'POST') {
    if (!cfg.configured) return json(503, { ok: false, error: 'Jobber is not set up on this server yet.' });
    const raw = await request.text().catch(() => '');
    if (raw.length > 1_000_000) return json(413, { ok: false, error: 'That job batch is too large.' });
    let payload = {};
    try { payload = raw ? JSON.parse(raw) : {}; } catch (err) { return json(400, { ok: false, error: 'That job batch is not valid.' }); }
    const rows = (Array.isArray(payload && payload.jobs) ? payload.jobs : []).slice(0, 50);
    if (!rows.length) return json(200, { ok: true, jobs: [], pushed: 0 });
    const propertyQuery = `query TigerClientProperty($id: EncodedId!) {
      client(id: $id) {
        id
        clientProperties(first: 10) { nodes { id address { street1 street2 city province postalCode } } }
      }
    }`;
    const createJobMutation = `mutation TigerJobCreate($input: JobCreateAttributes!) {
      jobCreate(input: $input) {
        job { id jobNumber jobStatus title }
        userErrors { message path }
      }
    }`;
    const results = [];
    let pushed = 0;
    for (const row of rows) {
      const localId = clean(row && row.localId, 120);
      const clientRemoteId = clean(row && row.clientRemoteId, 240);
      const title = clean(row && (row.title || row.address) || '', 120);
      if (!localId || !title || !clientRemoteId) {
        results.push({ localId, ok: false, error: 'The work order needs a title and a linked Jobber customer.' });
        continue;
      }
      try {
        let propertyId = clean(row && row.propertyId, 240);
        if (!propertyId) {
          const propRes = await jobberGraphql({ store, cfg, query: propertyQuery, variables: { id: clientRemoteId } });
          if (!propRes.ok) {
            results.push({ localId, remoteId: '', ok: false, error: propRes.error || 'Jobber refused the client lookup.' });
            continue;
          }
          const nodes = propRes.data && propRes.data.client && propRes.data.client.clientProperties && Array.isArray(propRes.data.client.clientProperties.nodes) ? propRes.data.client.clientProperties.nodes : [];
          const street = clean(row && row.address, 180).toLowerCase();
          const match = nodes.find((n) => n && n.id && street && addressOf(n.address).address.toLowerCase() === street) || nodes.find((n) => n && n.id);
          propertyId = match ? String(match.id) : '';
        }
        if (!propertyId) {
          results.push({ localId, remoteId: '', ok: false, error: 'This client has no service address in Jobber yet. Add one in Jobber, then sync again.' });
          continue;
        }
        const amount = Math.round((Number(row && row.estimate) || 0) * 100) / 100;
        const notes = clean(row && row.instructions, 500);
        const input = {
          propertyId,
          title,
          scheduling: { createVisits: false, notifyTeam: false },
          invoicing: { invoicingType: 'FIXED_PRICE', invoicingSchedule: 'ON_COMPLETION' },
          lineItems: [{
            name: title,
            description: `Tiger Striped work order ${localId}`,
            quantity: 1,
            unitPrice: amount,
            saveToProductsAndServices: false,
          }],
        };
        if (notes) input.instructions = notes;
        const res = await jobberGraphql({ store, cfg, query: createJobMutation, variables: { input } });
        if (!res.ok) {
          results.push({ localId, remoteId: '', ok: false, error: res.error || 'Jobber refused the job.' });
          continue;
        }
        const field = res.data && res.data.jobCreate ? res.data.jobCreate : {};
        const errors = Array.isArray(field.userErrors) ? field.userErrors : [];
        if (errors.length) {
          results.push({ localId, remoteId: '', ok: false, error: clean(errors[0] && errors[0].message || 'Jobber refused the job.', 200) });
          continue;
        }
        const job = field.job || null;
        if (!job || !job.id) {
          results.push({ localId, remoteId: '', ok: false, error: 'Jobber returned no job record.' });
          continue;
        }
        pushed += 1;
        results.push({
          localId,
          remoteId: String(job.id),
          number: clean(job.jobNumber, 40),
          status: statusWord(job.jobStatus),
          title: clean(job.title, 180) || title,
          total: amount,
          ok: true,
        });
      } catch (err) {
        results.push({ localId, ok: false, error: clean(err.message, 200) });
      }
    }
    return json(200, { ok: true, jobs: results, pushed, pushedAt: new Date().toISOString() });
  }

  if (tail === 'log' && method === 'POST') {
    const raw = await request.text().catch(() => '');
    if (raw.length > 20_000) return json(413, { ok: false, error: 'That log entry is too large.' });
    let payload = {};
    try { payload = raw ? JSON.parse(raw) : {}; } catch (err) { return json(400, { ok: false, error: 'That log entry is not valid.' }); }
    const level = ['ok', 'info', 'warn', 'error'].includes(String(payload.level)) ? String(payload.level) : 'info';
    const line = { level, event: clean(payload.event || 'sync', 60), message: clean(payload.message, 300) };
    await store.update(async (db) => {
      db.jobber = db.jobber && typeof db.jobber === 'object' ? db.jobber : {};
      if (payload.result && typeof payload.result === 'object') {
        const result = {
          pulled: Math.max(0, Number(payload.result.pulled) || 0),
          created: Math.max(0, Number(payload.result.created) || 0),
          updated: Math.max(0, Number(payload.result.updated) || 0),
          pushed: Math.max(0, Number(payload.result.pushed) || 0),
          conflicts: Math.max(0, Number(payload.result.conflicts) || 0),
          errors: Math.max(0, Number(payload.result.errors) || 0),
          jobsRead: Math.max(0, Number(payload.result.jobsRead) || 0),
          quotesRead: Math.max(0, Number(payload.result.quotesRead) || 0),
          invoicesRead: Math.max(0, Number(payload.result.invoicesRead) || 0),
          jobsSent: Math.max(0, Number(payload.result.jobsSent) || 0),
        };
        db.jobber.lastSyncAt = new Date().toISOString();
        db.jobber.lastResult = result;
      }
      const log = Array.isArray(db.jobber.log) ? db.jobber.log : [];
      db.jobber.log = [{ at: new Date().toISOString(), ...line }, ...log].slice(0, 25);
    });
    return json(200, { ok: true });
  }

  return json(404, { ok: false, error: 'That Jobber action was not found.' });
}
