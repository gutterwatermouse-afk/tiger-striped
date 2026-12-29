// Server-side advertising tier checks: Stripe checkout start and return verify,
// Stripe webhook signature and activation, e-Transfer activation, and the lock
// that stops a workspace save from changing a tier or adding a payment.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const APP_PORT = 3563;
const STRIPE_PORT = 3562;
const TARGET = `http://127.0.0.1:${APP_PORT}/`;
const STRIPE_BASE = `http://127.0.0.1:${STRIPE_PORT}`;
const OWNER = 'tier-owner@tigermail.ca';
const OWNER_PW = 'TigerStoreTest26!';
const PARTNER = 'tier-partner@tigermail.ca';
const OTHER = 'tier-other@tigermail.ca';
const NOTIER = 'tier-notier@tigermail.ca';
const WEB = 'tier-web@tigermail.ca';
const PW = 'TierTest2026!';
const WEBHOOK_SECRET = 'whsec_test_tier_secret_123';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-tier-'));
const DATA = path.join(DIR, 'state.json');

/* A small fake Stripe API. It records the Checkout Session the app asks for and
   answers the return check with the same session. */
const sessions = new Map();
const stripeRequests = [];
let sessionSeq = 0;
const stripeServer = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  stripeRequests.push({ method: req.method, url: req.url, auth: req.headers.authorization || '', body: raw });
  const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (req.headers.authorization !== 'Bearer sk_test_mock') return send(401, { error: { message: 'Bad Stripe key.' } });
  if (req.method === 'POST' && req.url === '/v1/checkout/sessions') {
    const form = new URLSearchParams(raw);
    sessionSeq += 1;
    const id = `cs_test_${String(sessionSeq).padStart(4, '0')}`;
    const session = {
      id,
      object: 'checkout.session',
      status: 'open',
      payment_status: 'unpaid',
      amount_total: Number(form.get('line_items[0][price_data][unit_amount]') || 0),
      currency: form.get('line_items[0][price_data][currency]') || '',
      created: Math.floor(Date.now() / 1000),
      payment_intent: `pi_test_${sessionSeq}`,
      url: `https://checkout.stripe.test/pay/${id}`,
      metadata: {
        kind: form.get('metadata[kind]') || '',
        contractorId: form.get('metadata[contractorId]') || '',
        advertiserKind: form.get('metadata[advertiserKind]') || '',
        businessName: form.get('metadata[businessName]') || '',
        advertiserEmail: form.get('metadata[advertiserEmail]') || '',
      },
      form: Object.fromEntries(form.entries()),
    };
    sessions.set(id, session);
    return send(200, { id, url: session.url });
  }
  const match = /^\/v1\/checkout\/sessions\/([^/?]+)/.exec(req.url || '');
  if (req.method === 'GET' && match) {
    const session = sessions.get(decodeURIComponent(match[1]));
    if (!session) return send(404, { error: { message: 'No such session.' } });
    return send(200, session);
  }
  return send(404, { error: { message: 'Not found.' } });
});
await new Promise((resolve) => stripeServer.listen(STRIPE_PORT, '127.0.0.1', resolve));

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(APP_PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: OWNER_PW,
    RESEND_API_KEY: '',
    STRIPE_SECRET_KEY: 'sk_test_mock',
    STRIPE_API_BASE: STRIPE_BASE,
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { stripeServer.close(); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 100; i += 1) { try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {} await sleep(200); }

const readDoc = () => (fs.existsSync(DATA) ? JSON.parse(fs.readFileSync(DATA, 'utf8')) : { version: 15, rev: 0, workspace: {} });
const writeDoc = (doc) => { const tmp = `${DATA}.tmp`; fs.writeFileSync(tmp, JSON.stringify(doc)); fs.renameSync(tmp, DATA); };
const login = async (email, password) => {
  const res = await fetch(`${TARGET}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body, cookie: (res.headers.get('set-cookie') || '').split(';')[0] || '' };
};
const getState = async (cookie) => {
  const res = await fetch(`${TARGET}api/state`, { headers: { cookie } });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const putState = async (cookie, baseRev, data) => {
  const res = await fetch(`${TARGET}api/state`, { method: 'PUT', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ baseRev, data }) });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const post = async (route, body, cookie = '') => {
  const res = await fetch(`${TARGET}${String(route).replace(/^\//, '')}`, { method: 'POST', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const accountOf = (state, id) => (state.body.data.roofing.contractors || []).find((c) => c && c.id === id) || null;
const paymentsOf = (state) => state.body.data.tigerStore?.adPayments || [];
const fundsOf = (state) => Number(state.body.data.store?.funds || 0);
const signWebhook = (payload, secret = WEBHOOK_SECRET, timestamp = Math.floor(Date.now() / 1000)) => {
  const sig = crypto.createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  return `t=${timestamp},v1=${sig}`;
};
const postWebhook = async (payload, signature) => {
  const res = await fetch(`${TARGET}api/ads/tier/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': signature }, body: payload });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const markPaid = (id, over = {}) => {
  const session = sessions.get(id);
  assert.ok(session, `Mock Stripe session ${id} is missing.`);
  Object.assign(session, { status: 'complete', payment_status: 'paid', ...over });
  return session;
};

try {
  const now = new Date().toISOString();
  const doc = readDoc();
  doc.version = doc.version || 15;
  doc.rev = Number(doc.rev) || 0;
  doc.workspace = doc.workspace && typeof doc.workspace === 'object' ? doc.workspace : {};
  doc.workspace.roofing = {
    ...(doc.workspace.roofing || {}),
    contractors: [
      { id: 'C-XP', name: 'Tier Partner', company: 'Tier Roofing', email: PARTNER, role: 'contractor', mainPartner: { active: false, trade: 'roofing' } },
      { id: 'C-OTHER', name: 'Other Partner', company: 'Other Roofing', email: OTHER, role: 'contractor', mainPartner: { active: false, trade: 'roofing' } },
      { id: 'C-NOTIER', name: 'No Tier Partner', company: 'No Tier Roofing', email: NOTIER, role: 'contractor', mainPartner: { active: false, trade: 'roofing' } },
      { id: 'C-WEB', name: 'Webhook Partner', company: 'Webhook Roofing', email: WEB, role: 'contractor', mainPartner: { active: false, trade: 'roofing' } },
    ],
  };
  doc.workspace.customers = [];
  doc.workspace.tigerStore = { ads: [], adPayments: [] };
  doc.workspace.store = { funds: 0, city: 'Calgary', owned: [], ledger: [] };
  writeDoc(doc);

  const admin = await login(OWNER, OWNER_PW);
  assert.equal(admin.status, 200, `Owner sign-in failed: ${JSON.stringify(admin)}`);
  for (const [email, name] of [[PARTNER, 'Tier Partner'], [OTHER, 'Other Partner'], [NOTIER, 'No Tier Partner'], [WEB, 'Webhook Partner']]) {
    const made = await post('/api/team/password', { email, password: PW, role: 'contractor', name }, admin.cookie);
    assert.equal(made.status, 200, `Could not set password for ${email}: ${JSON.stringify(made)}`);
  }
  const partner = await login(PARTNER, PW);
  const other = await login(OTHER, PW);
  const notier = await login(NOTIER, PW);
  const web = await login(WEB, PW);
  for (const [label, who] of [['partner', partner], ['other', other], ['notier', notier], ['web', web]]) {
    assert.equal(who.status, 200, `${label} sign-in failed: ${JSON.stringify(who)}`);
  }

  /* Move the big lists into rows first, so the tier endpoints are checked on the
     same storage shape the live office uses. */
  const firstState = await getState(admin.cookie);
  assert.equal(firstState.status, 200);
  const movedSave = await putState(admin.cookie, firstState.body.rev, JSON.parse(JSON.stringify(firstState.body.data)));
  assert.equal(movedSave.status, 200, `Moving the office into rows failed: ${JSON.stringify(movedSave)}`);

  const statusRes = await fetch(`${TARGET}api/ads/tier/status`);
  const status = await statusRes.json();
  assert.ok(statusRes.ok && status.ok && status.stripe.configured === true && status.webhook.configured === true && status.monthly === 2500 && status.gst === 125 && status.total === 2625, `Tier status wrong: ${JSON.stringify(status)}`);
  console.log('TIER_STATUS_OK', JSON.stringify({ stripe: status.stripe.configured, webhook: status.webhook.configured, total: status.total }));

  /* Start a Stripe Checkout Session. */
  const unauthStart = await post('/api/ads/tier/start', { contractorId: 'C-XP', businessName: 'Tier Roofing' });
  assert.equal(unauthStart.status, 401, 'Starting a Stripe tier payment requires a sign-in.');
  const wrongStart = await post('/api/ads/tier/start', { contractorId: 'C-OTHER', businessName: 'Other Roofing' }, partner.cookie);
  assert.equal(wrongStart.status, 403, 'A partner must not start a payment for another account.');
  const started = await post('/api/ads/tier/start', { contractorId: 'C-XP', businessName: 'Tier Roofing' }, partner.cookie);
  assert.ok(started.status === 200 && started.body.ok && /^https:\/\/checkout\.stripe\.test\/pay\/cs_test_/.test(started.body.url || ''), `Stripe checkout did not start: ${JSON.stringify(started)}`);
  const sessionId = started.body.id;
  const stripeSession = sessions.get(sessionId);
  assert.ok(stripeSession && stripeSession.amount_total === 262500 && stripeSession.currency === 'cad' && stripeSession.metadata.kind === 'ad_tier' && stripeSession.metadata.contractorId === 'C-XP' && stripeSession.metadata.advertiserEmail === PARTNER && /adtier=paid&session_id=\{CHECKOUT_SESSION_ID\}/.test(stripeSession.form.success_url || ''), `Stripe Checkout Session fields wrong: ${JSON.stringify(stripeSession)}`);
  console.log('STRIPE_CHECKOUT_START_OK', JSON.stringify({ id: sessionId, amount: stripeSession.amount_total, currency: stripeSession.currency }));

  /* Return check: unpaid and wrong amount are refused; a paid session turns the tier on server-side. */
  const unpaidVerify = await post('/api/ads/tier/verify', { contractorId: 'C-XP', sessionId }, partner.cookie);
  assert.equal(unpaidVerify.status, 402, 'An unpaid Stripe session must not turn on the tier.');
  markPaid(sessionId, { amount_total: 100 });
  const wrongAmountVerify = await post('/api/ads/tier/verify', { contractorId: 'C-XP', sessionId }, partner.cookie);
  assert.equal(wrongAmountVerify.status, 402, 'A Stripe session with the wrong amount must not turn on the tier.');
  markPaid(sessionId, { amount_total: 262500 });
  const verified = await post('/api/ads/tier/verify', { contractorId: 'C-XP', sessionId }, partner.cookie);
  assert.ok(verified.status === 200 && verified.body.ok && verified.body.verified === true && verified.body.session?.paymentId?.startsWith('ADPAY-') && verified.body.session?.expiresAt, `Stripe return check failed: ${JSON.stringify(verified)}`);
  let state = await getState(admin.cookie);
  let xp = accountOf(state, 'C-XP');
  assert.ok(xp && xp.adTier && xp.adTier.active === true && xp.adTier.method === 'card' && xp.adTier.processor === 'stripe' && xp.adTier.stripeSessionId === sessionId && xp.adTier.paymentId === verified.body.session.paymentId && xp.adTier.expiresAt === verified.body.session.expiresAt, `Stripe verify did not turn on the tier on the server: ${JSON.stringify(xp)}`);
  assert.ok(paymentsOf(state).length === 1 && paymentsOf(state)[0].stripeSessionId === sessionId && paymentsOf(state)[0].amount === 2625 && fundsOf(state) === 2625, `Stripe verify did not record one payment and funds: ${JSON.stringify({ pays: paymentsOf(state), funds: fundsOf(state) })}`);
  const verifiedAgain = await post('/api/ads/tier/verify', { contractorId: 'C-XP', sessionId }, partner.cookie);
  assert.ok(verifiedAgain.status === 200 && verifiedAgain.body.alreadyVerified === true, `Repeated verify should be idempotent: ${JSON.stringify(verifiedAgain)}`);
  state = await getState(admin.cookie);
  assert.ok(paymentsOf(state).length === 1 && fundsOf(state) === 2625, 'Repeated verify must not add a second payment.');
  const otherVerify = await post('/api/ads/tier/verify', { contractorId: 'C-OTHER', sessionId }, other.cookie);
  assert.ok(otherVerify.status === 403 || otherVerify.status === 409, `Another login must not use the same Stripe session: ${JSON.stringify(otherVerify)}`);
  state = await getState(admin.cookie);
  assert.ok(!accountOf(state, 'C-OTHER')?.adTier, 'Another account must not get a tier from a reused session.');
  console.log('STRIPE_VERIFY_OK', JSON.stringify({ paymentId: verified.body.session.paymentId, funds: fundsOf(state) }));

  /* Webhook: bad signature and old timestamp are refused; a valid signed event turns on the tier. */
  const webSession = markPaid((await post('/api/ads/tier/start', { contractorId: 'C-OTHER', businessName: 'Other Roofing' }, other.cookie)).body.id);
  const webEvent = JSON.stringify({ id: 'evt_test_1', type: 'checkout.session.completed', data: { object: webSession } });
  const badSig = await postWebhook(webEvent, 't=123,v1=deadbeef');
  assert.equal(badSig.status, 400, 'A webhook with a bad signature must be refused.');
  const oldSig = await postWebhook(webEvent, signWebhook(webEvent, WEBHOOK_SECRET, Math.floor(Date.now() / 1000) - 3600));
  assert.equal(oldSig.status, 400, 'A webhook with an old signature must be refused.');
  state = await getState(admin.cookie);
  assert.ok(!accountOf(state, 'C-OTHER')?.adTier, 'A refused webhook must not turn on a tier.');
  const goodHook = await postWebhook(webEvent, signWebhook(webEvent));
  assert.ok(goodHook.status === 200 && goodHook.body.ok && goodHook.body.verified === true && goodHook.body.alreadyVerified === false, `Valid Stripe webhook failed: ${JSON.stringify(goodHook)}`);
  state = await getState(admin.cookie);
  const otherAcc = accountOf(state, 'C-OTHER');
  assert.ok(otherAcc && otherAcc.adTier && otherAcc.adTier.active === true && otherAcc.adTier.method === 'card' && otherAcc.adTier.stripeSessionId === webSession.id && paymentsOf(state).length === 2 && fundsOf(state) === 5250, `Stripe webhook did not turn on the tier: ${JSON.stringify({ tier: otherAcc?.adTier, pays: paymentsOf(state).length, funds: fundsOf(state) })}`);
  const dupHook = await postWebhook(webEvent, signWebhook(webEvent));
  assert.ok(dupHook.status === 200 && dupHook.body.alreadyVerified === true, `Duplicate webhook should be idempotent: ${JSON.stringify(dupHook)}`);
  state = await getState(admin.cookie);
  assert.ok(paymentsOf(state).length === 2 && fundsOf(state) === 5250, 'Duplicate webhook must not add a payment.');
  const wrongWebSession = markPaid((await post('/api/ads/tier/start', { contractorId: 'C-WEB', businessName: 'Webhook Roofing' }, web.cookie)).body.id, { amount_total: 100 });
  const wrongWebEvent = JSON.stringify({ id: 'evt_test_wrong', type: 'checkout.session.completed', data: { object: wrongWebSession } });
  const wrongHook = await postWebhook(wrongWebEvent, signWebhook(wrongWebEvent));
  assert.ok(wrongHook.status === 200 && wrongHook.body.ignored === true, `Wrong-amount webhook should be ignored: ${JSON.stringify(wrongHook)}`);
  const nonAdEvent = JSON.stringify({ id: 'evt_test_other', type: 'checkout.session.completed', data: { object: { id: 'cs_test_other', status: 'complete', payment_status: 'paid', amount_total: 262500, currency: 'cad', metadata: { kind: 'store_order' } } } });
  const nonAdHook = await postWebhook(nonAdEvent, signWebhook(nonAdEvent));
  assert.ok(nonAdHook.status === 200 && nonAdHook.body.ignored === true, `Non-ad webhook should be ignored: ${JSON.stringify(nonAdHook)}`);
  state = await getState(admin.cookie);
  assert.ok(!accountOf(state, 'C-WEB')?.adTier && paymentsOf(state).length === 2 && fundsOf(state) === 5250, 'Ignored webhooks must not change tiers or payments.');
  console.log('STRIPE_WEBHOOK_OK', JSON.stringify({ verified: goodHook.body.verified, duplicate: dupHook.body.alreadyVerified, ignored: wrongHook.body.ignored }));

  /* Tier lock: a workspace save cannot turn on, extend or remove a tier, add a payment, or make a partner main partner. */
  const notierState = await getState(notier.cookie);
  const notierData = JSON.parse(JSON.stringify(notierState.body.data));
  const notierAcc = (notierData.roofing.contractors || []).find((c) => c.id === 'C-NOTIER');
  notierAcc.adTier = { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: now, expiresAt: '2099-01-01T00:00:00.000Z', periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'FAKE-PAY' };
  notierAcc.mainPartner = { active: true, trade: 'roofing' };
  notierData.tigerStore = notierData.tigerStore || {};
  notierData.tigerStore.adPayments = [...(notierData.tigerStore.adPayments || []), { id: 'FAKE-PAY', contractorId: 'C-NOTIER', amount: 2625, method: 'card' }];
  const notierPut = await putState(notier.cookie, notierState.body.rev, notierData);
  assert.equal(notierPut.status, 200, `Partner save should still succeed: ${JSON.stringify(notierPut)}`);
  state = await getState(admin.cookie);
  const lockedNotier = accountOf(state, 'C-NOTIER');
  assert.ok(!lockedNotier?.adTier && !lockedNotier?.mainPartner?.active && paymentsOf(state).length === 2 && !paymentsOf(state).some((p) => p.id === 'FAKE-PAY'), `Partner save must not change tier, main partner or payments: ${JSON.stringify({ tier: lockedNotier?.adTier, main: lockedNotier?.mainPartner, pays: paymentsOf(state).length })}`);
  const adminState = await getState(admin.cookie);
  const adminData = JSON.parse(JSON.stringify(adminState.body.data));
  const adminXp = (adminData.roofing.contractors || []).find((c) => c.id === 'C-XP');
  adminXp.adTier.expiresAt = '2099-01-01T00:00:00.000Z';
  adminXp.adTier.active = false;
  adminData.tigerStore.adPayments.push({ id: 'FAKE-ADMIN', contractorId: 'C-XP', amount: 999999, method: 'card' });
  const adminPut = await putState(admin.cookie, adminState.body.rev, adminData);
  assert.equal(adminPut.status, 200, `Office save should still succeed: ${JSON.stringify(adminPut)}`);
  state = await getState(admin.cookie);
  const lockedXp = accountOf(state, 'C-XP');
  assert.ok(lockedXp.adTier.active === true && lockedXp.adTier.expiresAt === verified.body.session.expiresAt && paymentsOf(state).length === 2 && !paymentsOf(state).some((p) => p.id === 'FAKE-ADMIN'), `Office workspace save must not change tier or payments: ${JSON.stringify({ tier: lockedXp.adTier, pays: paymentsOf(state).length })}`);
  console.log('TIER_LOCK_OK', JSON.stringify({ partnerTier: Boolean(lockedNotier?.adTier), partnerMain: Boolean(lockedNotier?.mainPartner?.active), officeTierExpiry: lockedXp.adTier.expiresAt }));

  /* e-Transfer: the server records the manual payment and turns on the tier. */
  const unauthEt = await post('/api/ads/tier/etransfer', { contractorId: 'C-NOTIER', businessName: 'No Tier Roofing' });
  assert.equal(unauthEt.status, 401, 'e-Transfer activation requires a sign-in.');
  const wrongEt = await post('/api/ads/tier/etransfer', { contractorId: 'C-XP', businessName: 'Tier Roofing' }, notier.cookie);
  assert.equal(wrongEt.status, 403, 'A partner must not activate another account by e-Transfer.');
  const et = await post('/api/ads/tier/etransfer', { contractorId: 'C-NOTIER', businessName: 'No Tier Roofing' }, notier.cookie);
  assert.ok(et.status === 200 && et.body.ok && et.body.verified === true && et.body.session?.method === 'etransfer' && et.body.session?.paymentId?.startsWith('ADPAY-'), `e-Transfer activation failed: ${JSON.stringify(et)}`);
  state = await getState(admin.cookie);
  const etAcc = accountOf(state, 'C-NOTIER');
  assert.ok(etAcc.adTier.active === true && etAcc.adTier.method === 'etransfer' && etAcc.adTier.paymentId === et.body.session.paymentId && paymentsOf(state).length === 3 && fundsOf(state) === 7875, `e-Transfer did not turn on the tier on the server: ${JSON.stringify({ tier: etAcc?.adTier, pays: paymentsOf(state).length, funds: fundsOf(state) })}`);
  console.log('ETRANSFER_OK', JSON.stringify({ paymentId: et.body.session.paymentId, funds: fundsOf(state) }));

  console.log('AD_TIER_SERVER_OK');
} finally {
  stop();
}
