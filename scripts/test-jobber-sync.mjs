// Jobber sync check: public pricing page, OAuth with PKCE, sealed tokens,
// two-way customer sync with pagination, conflicts, sending work orders as
// Jobber jobs, read sync for jobs/quotes/invoices, signed webhook auto-sync,
// token refresh and disconnect. A mock Jobber server stands in for the real
// Jobber API, so this checks our side of the connection, not live Jobber.
import http from 'node:http';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firefox } from 'playwright';

const APP_PORT = 3128;
const MOCK_PORT = 3199;
const APP = `http://127.0.0.1:${APP_PORT}`;
const MOCK = `http://127.0.0.1:${MOCK_PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-jobber-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'JobberTest2026!';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const seen = { authorize: null, token: [], graphql: [], creates: [], edits: [], jobCreates: [], appDisconnect: false };
let remoteClients = [
  {
    id: 'JG-1', name: 'Jane Remote', firstName: 'Jane', lastName: 'Remote', companyName: '', isCompany: false, isArchived: false,
    emails: [{ address: 'jane@remote.test', description: 'MAIN', primary: true }],
    phones: [{ number: '403-555-0101', description: 'MAIN', primary: true }],
    billingAddress: { street1: '12 Remote Rd', street2: '', city: 'Calgary', province: 'AB', postalCode: 'T2P1A1', country: 'CA' },
    clientProperties: { nodes: [{ id: 'PROP-1', address: { street1: '12 Remote Rd', street2: '', city: 'Calgary', province: 'AB', postalCode: 'T2P1A1', country: 'CA' } }] },
  },
  {
    id: 'JG-2', name: 'Bob Jobber', firstName: 'Bob', lastName: 'Jobber', companyName: '', isCompany: false, isArchived: false,
    emails: [{ address: 'bob@local.test', description: 'MAIN', primary: true }],
    phones: [{ number: '403-222-2222', description: 'MAIN', primary: true }],
    billingAddress: { street1: '2 Main St', street2: '', city: 'Calgary', province: 'AB', postalCode: 'T2P 2B2', country: 'CA' },
    clientProperties: { nodes: [{ id: 'PROP-2', address: { street1: '2 Main St', street2: '', city: 'Calgary', province: 'AB', postalCode: 'T2P 2B2', country: 'CA' } }] },
  },
  {
    id: 'JG-3', name: 'Alice Same', firstName: 'Alice', lastName: 'Same', companyName: '', isCompany: false, isArchived: false,
    emails: [{ address: 'alice@local.test', description: 'MAIN', primary: true }],
    phones: [{ number: '403-111-1111', description: 'MAIN', primary: true }],
    billingAddress: { street1: '1 Main St', street2: '', city: 'Calgary', province: 'AB', postalCode: 'T2P 1A1', country: 'CA' },
    clientProperties: { nodes: [{ id: 'PROP-3', address: { street1: '1 Main St', street2: '', city: 'Calgary', province: 'AB', postalCode: 'T2P 1A1', country: 'CA' } }] },
  },
];
let remoteJobs = [
  {
    id: 'JGJOB-1', title: 'Shingle replacement — Jobber job', jobNumber: 'J-1001', jobStatus: 'ACTIVE', total: 15000, invoicedTotal: 5000,
    startAt: '2026-12-23T15:00:00Z', endAt: '2026-12-23T23:00:00Z', completedAt: null,
    createdAt: '2026-12-20T12:00:00Z', updatedAt: '2026-12-21T12:00:00Z',
    client: { id: 'JG-3', name: 'Alice Same' },
    property: { id: 'PROP-3', address: { street1: '1 Main St', city: 'Calgary', province: 'AB', postalCode: 'T2P 1A1' } },
  },
];
const remoteQuotes = [
  {
    id: 'JGQUOTE-1', quoteNumber: 'Q-1001', title: 'Cedar roof quote', quoteStatus: 'AWAITING_RESPONSE', amounts: { total: 18000 },
    sentAt: '2026-12-19T12:00:00Z', transitionedAt: null, createdAt: '2026-12-18T12:00:00Z', updatedAt: '2026-12-19T12:00:00Z',
    client: { id: 'JG-1', name: 'Jane Remote' },
    property: { id: 'PROP-1', address: { street1: '12 Remote Rd', city: 'Calgary', province: 'AB', postalCode: 'T2P1A1' } },
  },
];
const remoteInvoices = [
  {
    id: 'JGINV-1', invoiceNumber: 'INV-1001', subject: 'Deposit invoice', invoiceStatus: 'AWAITING_PAYMENT', amounts: { total: 7500, invoiceBalance: 2500 },
    issuedDate: '2026-12-20', dueDate: '2027-01-05', createdAt: '2026-12-20T12:00:00Z', updatedAt: '2026-12-21T12:00:00Z',
    client: { id: 'JG-3', name: 'Alice Same' }, jobs: { nodes: [{ id: 'JGJOB-1' }] },
  },
];

const mock = http.createServer(async (req, res) => {
  const url = new URL(req.url, MOCK);
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const send = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (url.pathname === '/api/oauth/authorize') {
    seen.authorize = Object.fromEntries(url.searchParams);
    const target = new URL(seen.authorize.redirect_uri);
    target.searchParams.set('code', 'mock-code-1');
    target.searchParams.set('state', seen.authorize.state);
    res.writeHead(302, { location: target.toString() });
    res.end();
    return;
  }
  if (url.pathname === '/api/oauth/token') {
    const form = Object.fromEntries(new URLSearchParams(raw));
    seen.token.push(form);
    if (form.grant_type === 'authorization_code') {
      return send(200, { access_token: 'mock-access-1', refresh_token: 'mock-refresh-1', expires_in: 3600, token_type: 'Bearer' });
    }
    if (form.grant_type === 'refresh_token') {
      return send(200, { access_token: 'mock-access-2', refresh_token: 'mock-refresh-2', expires_in: 3600, token_type: 'Bearer' });
    }
    return send(400, { error: 'unsupported_grant_type' });
  }
  if (url.pathname === '/api/graphql') {
    const auth = String(req.headers.authorization || '');
    const version = String(req.headers['x-jobber-graphql-version'] || '');
    const body = JSON.parse(raw || '{}');
    seen.graphql.push({ auth, version, query: body.query, variables: body.variables });
    if (!/^Bearer mock-access-/.test(auth)) return send(401, { errors: [{ message: 'Not authorized' }] });
    if (String(body.query).includes('query JobberAccount')) {
      return send(200, { data: { account: { id: 'ACC-1', name: 'Mock Roofing Inc.' } } });
    }
    if (String(body.query).includes('query TigerClients')) {
      const after = body.variables && body.variables.after;
      if (!after) {
        const page = remoteClients.slice(0, 2);
        return send(200, {
          data: {
            clients: {
              nodes: page,
              pageInfo: { hasNextPage: remoteClients.length > 2, endCursor: remoteClients.length > 2 ? 'CUR-2' : null },
              totalCount: remoteClients.length,
            },
          },
        });
      }
      return send(200, {
        data: {
          clients: {
            nodes: remoteClients.slice(2),
            pageInfo: { hasNextPage: false, endCursor: null },
            totalCount: remoteClients.length,
          },
        },
      });
    }
    if (String(body.query).includes('query TigerJobs')) {
      return send(200, { data: { jobs: { nodes: remoteJobs, pageInfo: { hasNextPage: false, endCursor: null }, totalCount: remoteJobs.length } } });
    }
    if (String(body.query).includes('query TigerQuotes')) {
      return send(200, { data: { quotes: { nodes: remoteQuotes, pageInfo: { hasNextPage: false, endCursor: null }, totalCount: remoteQuotes.length } } });
    }
    if (String(body.query).includes('query TigerInvoices')) {
      return send(200, { data: { invoices: { nodes: remoteInvoices, pageInfo: { hasNextPage: false, endCursor: null }, totalCount: remoteInvoices.length } } });
    }
    if (String(body.query).includes('query TigerClientProperty')) {
      const client = remoteClients.find((c) => c.id === body.variables.id);
      return send(200, { data: { client: client ? { id: client.id, clientProperties: client.clientProperties } : null } });
    }
    if (String(body.query).includes('clientCreate')) {
      seen.creates.push(body.variables.input);
      const input = body.variables.input;
      const propAddr = input.properties && input.properties[0] && input.properties[0].address;
      const propId = `PROP-NEW-${seen.creates.length}`;
      return send(200, {
        data: {
          clientCreate: {
            client: {
              id: `JG-NEW-${seen.creates.length}`,
              name: [input.firstName, input.lastName].filter(Boolean).join(' '),
              firstName: input.firstName,
              lastName: input.lastName || '',
              companyName: input.companyName || '',
              emails: input.emails || [],
              phones: input.phones || [],
              clientProperties: { nodes: propAddr ? [{ id: propId, address: propAddr }] : [] },
            },
            userErrors: [],
          },
        },
      });
    }
    if (String(body.query).includes('clientEdit')) {
      seen.edits.push({ clientId: body.variables.clientId, input: body.variables.input });
      const input = body.variables.input;
      const existing = remoteClients.find((c) => c.id === body.variables.clientId);
      const props = existing && existing.clientProperties
        ? existing.clientProperties
        : input.billingAddress
          ? { nodes: [{ id: `PROP-${body.variables.clientId}`, address: input.billingAddress }] }
          : { nodes: [] };
      return send(200, {
        data: {
          clientEdit: {
            client: {
              id: body.variables.clientId,
              name: [input.firstName, input.lastName].filter(Boolean).join(' '),
              firstName: input.firstName,
              lastName: input.lastName || '',
              companyName: input.companyName || (existing && existing.companyName) || '',
              emails: input.emailsToAdd || (existing && existing.emails) || [],
              phones: input.phonesToAdd || (existing && existing.phones) || [],
              clientProperties: props,
            },
            userErrors: [],
          },
        },
      });
    }
    if (String(body.query).includes('appDisconnect')) {
      seen.appDisconnect = true;
      return send(200, { data: { appDisconnect: { app: { name: 'Tiger Striped', author: 'Tiger Striped' }, userErrors: [] } } });
    }
    if (String(body.query).includes('jobCreate')) {
      const input = body.variables.input;
      seen.jobCreates.push(input);
      const client = remoteClients.find((c) => c.clientProperties && c.clientProperties.nodes.some((n) => n.id === input.propertyId));
      const propNode = client && client.clientProperties.nodes.find((n) => n.id === input.propertyId);
      const number = 1010 + seen.jobCreates.length;
      const newJob = {
        id: `JGJOB-NEW-${seen.jobCreates.length}`,
        title: input.title,
        jobNumber: `J-${number}`,
        jobStatus: 'UPCOMING',
        total: input.lineItems && input.lineItems[0] ? input.lineItems[0].unitPrice : 0,
        invoicedTotal: 0,
        startAt: null,
        endAt: null,
        completedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        client: { id: client ? client.id : '', name: client ? client.name : '' },
        property: { id: input.propertyId, address: propNode ? propNode.address : null },
      };
      remoteJobs = [newJob, ...remoteJobs];
      return send(200, {
        data: {
          jobCreate: {
            job: { id: newJob.id, jobNumber: newJob.jobNumber, jobStatus: newJob.jobStatus, title: newJob.title },
            userErrors: [],
          },
        },
      });
    }
    return send(400, { errors: [{ message: 'Unknown query' }] });
  }
  send(404, { error: 'not found' });
});
await new Promise((resolve) => mock.listen(MOCK_PORT, '127.0.0.1', resolve));

const server = spawn(process.execPath, ['server/index.mjs'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: String(APP_PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    RESEND_API_KEY: '',
    JOBBER_CLIENT_ID: 'test-client',
    JOBBER_CLIENT_SECRET: 'test-secret',
    JOBBER_API_BASE: MOCK,
    TSF_SECRET_KEY: 'test-secret-key',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (c) => { serverLog += String(c); });
server.stderr.on('data', (c) => { serverLog += String(c); });

async function waitApp() {
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(`${APP}/api/health`)).ok) return; } catch { /* waiting */ }
    await sleep(250);
  }
  throw new Error('Server did not start: ' + serverLog.slice(-500));
}

async function apiLogin() {
  const res = await fetch(`${APP}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: PASSWORD }) });
  assert.equal(res.status, 200);
  return (res.headers.getSetCookie?.() || [])[0].split(';')[0];
}
async function apiCall(cookie, method, route, body) {
  const res = await fetch(`${APP}${route}`, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function waitState(cookie, test, timeout = 15000) {
  const end = Date.now() + timeout;
  let last = null;
  while (Date.now() < end) {
    last = await apiCall(cookie, 'GET', '/api/state');
    if (last.status === 200 && test(last.data.data || {})) return last.data;
    await sleep(300);
  }
  throw new Error('The workspace did not show the expected change: ' + JSON.stringify(last?.data?.data?.customers || []).slice(0, 800));
}
async function waitStatus(cookie, test, timeout = 15000) {
  const end = Date.now() + timeout;
  let last = null;
  while (Date.now() < end) {
    last = await apiCall(cookie, 'GET', '/api/jobber/status');
    if (last.status === 200 && test(last.data || {})) return last.data;
    await sleep(300);
  }
  throw new Error('Jobber status did not show the expected change: ' + JSON.stringify(last?.data || {}).slice(0, 800));
}
async function waitForText(page, pattern, timeout = 60000) {
  await page.waitForFunction((source) => new RegExp(source, 'i').test(document.querySelector('#app')?.innerText || ''), pattern.source, { timeout });
}
async function runSync(page, expectPattern) {
  await page.locator('[data-action="jobber-sync-open"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  const modalText = await page.locator('#modal-root .modal').innerText();
  assert.ok(/Sync customers and jobs with Jobber\?/i.test(modalText), 'Sync confirmation must open: ' + modalText.slice(0, 200));
  assert.ok(/read view of Jobber jobs, quotes and invoices/i.test(modalText), 'Confirmation must state the scope.');
  await page.locator('#modal-root form[data-action="jobber-sync-run"]').evaluate((form) => form.requestSubmit());
  await waitForText(page, expectPattern);
  await page.waitForTimeout(400);
}

let browser;
try {
  await waitApp();
  const cookie = await apiLogin();
  const st = await apiCall(cookie, 'GET', '/api/state');
  const seeded = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: st.data.rev,
    data: {
      ownerEmail: OWNER,
      customers: [
        { id: 'C-1', name: 'Alice Same', email: 'alice@local.test', phone: '403-111-1111', address: '1 Main St', city: 'Calgary', postal: 'T2P 1A1' },
        { id: 'C-2', name: 'Bob Local', email: 'bob@local.test', phone: '403-222-2222', address: '2 Main St', city: 'Calgary', postal: 'T2P 2B2' },
        { id: 'C-3', name: 'Cara LocalOnly', email: 'cara@local.test', phone: '403-333-3333', address: '3 Main St', city: 'Calgary', postal: 'T2P 3C3' },
      ],
      roofing: {
        workOrders: [
          {
            id: 'WO-TEST-1',
            title: 'Shingle replacement — Test',
            customer: 'Alice Same',
            customerEmail: 'alice@local.test',
            address: '1 Main St',
            city: 'Calgary',
            postal: 'T2P 1A1',
            estimate: 15000,
            status: 'awarded',
            createdAt: new Date().toISOString(),
          },
        ],
      },
    },
  });
  assert.equal(seeded.status, 200, JSON.stringify(seeded.data));

  const unauth = await apiCall('', 'GET', '/api/jobber/status');
  assert.equal(unauth.status, 401, 'Unauthenticated Jobber status must be refused.');

  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 950 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // Public pricing page, signed out, with no company cookie.
  await page.goto(`${APP}/#/pricing`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell, #app .site-head', { timeout: 20000 });
  await page.waitForTimeout(600);
  const pricingText = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Solo/.test(pricingText) && /\$400\.00/.test(pricingText), 'Pricing page must show Solo at $400.00: ' + pricingText.slice(0, 300));
  assert.ok(/Crew/.test(pricingText) && /\$800\.00/.test(pricingText), 'Pricing page must show Crew at $800.00');
  assert.ok(/multi-crew/i.test(pricingText) && /\$2,500(?:\.00)?/.test(pricingText), 'Pricing page must show Multi-crew at $2,500.00');
  assert.ok(/\$4,000\.00/.test(pricingText), 'Annual Solo price must show $4,000.00');
  assert.ok(/GST/.test(pricingText) && /5%/.test(pricingText), 'Pricing page must explain 5% GST');
  if (process.env.JOBBER_SHOTS) await page.screenshot({ path: process.env.JOBBER_SHOTS + '-pricing.png', fullPage: true });
  console.log('Public pricing page shows plans, monthly, annual and GST');

  // Sign in as owner/admin.
  await page.goto(`${APP}/#/signin`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 15000 });
  await page.locator('[data-action="signin-role"][data-id="admin"]').click();
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(({ key, email }) => {
    try {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      return String(state.auth?.email || '').toLowerCase() === email && state.auth?.signedOut === false;
    } catch (err) {
      return false;
    }
  }, { key: 'tsf-viking-demo-v1', email: OWNER.toLowerCase() }, { timeout: 15000 });
  await page.waitForTimeout(700);

  await page.goto(`${APP}/#/jobber`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app h1', { timeout: 15000 });
  await waitForText(page, /Connect Jobber/);
  console.log('Jobber page opens with server setup and a Connect Jobber button');

  await page.waitForTimeout(1000);
  await page.locator('#app a[href="/api/jobber/connect"]').click();
  await waitForText(page, /Connected to Mock Roofing Inc\./);
  assert.ok(seen.authorize, 'Authorize endpoint was not called.');
  assert.equal(seen.authorize.response_type, 'code');
  assert.equal(seen.authorize.client_id, 'test-client');
  assert.equal(seen.authorize.code_challenge_method, 'S256');
  assert.ok(seen.authorize.code_challenge && seen.authorize.state);
  assert.equal(seen.authorize.redirect_uri, `${APP}/api/jobber/callback`);
  const tokenForm = seen.token.find((f) => f.grant_type === 'authorization_code');
  assert.ok(tokenForm && tokenForm.code === 'mock-code-1' && tokenForm.code_verifier, 'PKCE verifier was not sent.');
  console.log('Connect Jobber completes OAuth with PKCE and stores the account');

  const store = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  assert.ok(store.jobber?.connection?.accessToken?.sealed, 'Access token must be sealed.');
  assert.ok(!JSON.stringify(store.jobber.connection).includes('mock-access-1'), 'Raw access token must not be stored.');
  const status = await apiCall(cookie, 'GET', '/api/jobber/status');
  assert.equal(status.data.connected, true);
  assert.equal(status.data.encrypted, true);
  assert.equal(status.data.webhookUrl, `${APP}/api/jobber/webhook`);
  assert.ok(!JSON.stringify(status.data).includes('mock-access'), 'Status must not return tokens.');
  if (process.env.JOBBER_SHOTS) await page.screenshot({ path: process.env.JOBBER_SHOTS + '-jobber.png', fullPage: true });
  console.log('Tokens are encrypted at rest and not returned to the browser');

  // Make the stored access token look expired so the sync must refresh it first.
  store.jobber.connection.expiresAt = Date.now() - 1000;
  fs.writeFileSync(DATA, JSON.stringify(store));
  await sleep(150);

  const syncGraphqlStart = seen.graphql.length;
  await runSync(page, /Read 3 clients, added 1, updated 0, sent 1, 1 conflict open · jobs read 1, quotes read 1, invoices read 1 · jobs sent 1/);
  const refreshForm = seen.token.find((f) => f.grant_type === 'refresh_token');
  assert.ok(refreshForm && refreshForm.refresh_token === 'mock-refresh-1', 'Expired access token must refresh.');
  const afterRefresh = seen.graphql.slice(syncGraphqlStart);
  assert.ok(afterRefresh.length > 0 && afterRefresh.every((g) => g.auth === 'Bearer mock-access-2'), 'Refreshed token must be used: ' + JSON.stringify(afterRefresh.map((g) => g.auth)));
  const clientCalls = seen.graphql.filter((g) => String(g.query).includes('query TigerClients'));
  assert.ok(clientCalls.length >= 2, 'Clients must be read across pages.');
  assert.ok(clientCalls.some((g) => g.variables && g.variables.after === 'CUR-2'), 'Clients must send the page cursor.');
  const pageText = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Bob Local/.test(pageText) && /Bob Jobber/.test(pageText), 'Conflicting name must be listed with both values.');
  assert.ok(/Use Tiger/.test(pageText) && /Use Jobber/.test(pageText), 'Conflict must offer both resolutions.');
  assert.ok(/Jobs, quotes and invoices from Jobber/i.test(pageText), 'Jobber record view must be shown.');
  assert.ok(/J-1001/.test(pageText) && /Q-1001/.test(pageText) && /INV-1001/.test(pageText), 'Jobs, quotes and invoices must appear.');
  assert.ok(/Linked to WO-TEST-1/i.test(pageText), 'A pushed work order must link to its Jobber job.');
  if (process.env.JOBBER_SHOTS) await page.screenshot({ path: process.env.JOBBER_SHOTS + '-after-sync.png', fullPage: true });
  assert.ok(seen.graphql.every((g) => g.version === '2026-09-25'), 'Jobber API version header must be sent.');
  const createdNames = seen.creates.map((c) => `${c.firstName} ${c.lastName || ''}`.trim());
  assert.ok(createdNames.includes('Cara LocalOnly'), 'Local-only customer must be pushed to Jobber: ' + createdNames.join(','));
  assert.equal(seen.jobCreates.length, 1, 'One new work order must be sent as a Jobber job.');
  assert.equal(seen.jobCreates[0].propertyId, 'PROP-3', 'The Jobber job must use the linked client property.');
  assert.deepEqual(seen.jobCreates[0].scheduling, { createVisits: false, notifyTeam: false }, 'The job needs the Jobber scheduling fields.');
  assert.equal(seen.jobCreates[0].invoicing.invoicingType, 'FIXED_PRICE');
  assert.ok(seen.jobCreates[0].lineItems[0].unitPrice > 0, 'The Jobber job line item needs a price.');
  // Jane was new remote, Alice matched, Bob conflicted, Cara pushed.
  const stateAfter = await waitState(cookie, (data) => {
    const jb = (data.roofing || {}).jobber || {};
    const wo = ((data.roofing || {}).workOrders || []).find((w) => w.id === 'WO-TEST-1');
    return (data.customers || []).some((c) => c.email === 'jane@remote.test')
      && (data.customers || []).some((c) => c.name === 'Cara LocalOnly' && /^JG-NEW-/.test(c.jobberId || ''))
      && Array.isArray(jb.jobs) && jb.jobs.some((j) => j.id === 'JGJOB-1')
      && Array.isArray(jb.quotes) && jb.quotes.length === 1
      && Array.isArray(jb.invoices) && jb.invoices.length === 1
      && wo && /^JGJOB-NEW-/.test(wo.jobberJobId || '');
  });
  const locals = stateAfter.data.customers;
  const jane = locals.find((c) => c.email === 'jane@remote.test');
  assert.ok(jane && jane.jobberId === 'JG-1' && jane.source === 'Jobber', 'Jane must be linked to JG-1.');
  const cara = locals.find((c) => c.name === 'Cara LocalOnly');
  assert.ok(cara && /^JG-NEW-/.test(cara.jobberId || ''), 'Cara must get a Jobber id after push.');
  const bob = locals.find((c) => c.email === 'bob@local.test');
  assert.equal(bob.name, 'Bob Local', 'A conflicted value must not be overwritten.');
  const jbAfter = stateAfter.data.roofing.jobber;
  const jobberJob = jbAfter.jobs.find((j) => j.id === 'JGJOB-1');
  assert.equal(jobberJob.localCustomerId, 'C-1', 'The Jobber job must link to the matching local customer.');
  assert.equal(jbAfter.quotes[0].localCustomerId, jane.id, 'The quote must link to the new Jane customer file.');
  assert.equal(jbAfter.quotes[0].total, 18000);
  assert.equal(jbAfter.invoices[0].balance, 2500);
  assert.equal(jbAfter.invoices[0].localCustomerId, 'C-1', 'The invoice must link to the matching local customer.');
  assert.equal(jbAfter.invoices[0].localWorkOrderId, '', 'An invoice for an older Jobber job has no local work order link.');
  const pushedWo = stateAfter.data.roofing.workOrders.find((w) => w.id === 'WO-TEST-1');
  assert.ok(/^JGJOB-NEW-/.test(pushedWo.jobberJobId || ''), 'The work order must store its Jobber job id.');
  assert.equal(seen.jobCreates[0].lineItems[0].unitPrice, Math.round(Number(pushedWo.estimate) * 100) / 100, 'The Jobber job price must match the work order estimate.');
  console.log('Sync paginates clients, adds and sends customers, sends one work order as a Jobber job, reads jobs/quotes/invoices and logs a conflict');

  // Resolve the Bob conflict with Jobber; local name changes and conflict clears.
  await page.locator('[data-action="jobber-use-jobber"]').first().click();
  await waitForText(page, /No conflicts/);
  const stateResolved = await waitState(cookie, (data) => (data.customers || []).some((c) => c.email === 'bob@local.test' && c.name === 'Bob Jobber'));
  const bob2 = stateResolved.data.customers.find((c) => c.email === 'bob@local.test');
  assert.equal(bob2.name, 'Bob Jobber', 'Use Jobber must update the local name.');
  console.log('Conflict resolution Use Jobber updates the local customer');

  // A Jobber-only change flows in on the next sync. The mock now has two jobs.
  remoteClients = remoteClients.map((c) => c.id === 'JG-1' ? { ...c, name: 'Jane Remote Again', firstName: 'Jane', lastName: 'Remote Again' } : c);
  await sleep(500);
  await runSync(page, /Read 3 clients, added 0, updated 1, sent 0, 0 conflicts open · jobs read 2, quotes read 1, invoices read 1 · jobs sent 0/);
  const stateRemote = await waitState(cookie, (data) => (data.customers || []).some((c) => c.email === 'jane@remote.test' && c.name === 'Jane Remote Again'));
  const jane2 = stateRemote.data.customers.find((c) => c.email === 'jane@remote.test');
  assert.equal(jane2.name, 'Jane Remote Again', 'A Jobber-only name change must update locally.');
  console.log('A Jobber-only change updates the local customer');

  // Both sides change the same field on Alice, then Use Tiger pushes the local value.
  remoteClients = remoteClients.map((c) => c.id === 'JG-3' ? { ...c, name: 'Alice Jobber New', firstName: 'Alice', lastName: 'Jobber New' } : c);
  const nowState = await apiCall(cookie, 'GET', '/api/state');
  const changedCustomers = nowState.data.data.customers.map((c) => c.email === 'alice@local.test' ? { ...c, name: 'Alice Tiger New' } : c);
  const partial = await apiCall(cookie, 'PUT', '/api/state', { baseRev: nowState.data.rev, partial: true, data: { customers: changedCustomers } });
  assert.equal(partial.status, 200, JSON.stringify(partial.data));
  await sleep(600);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app h1', { timeout: 15000 });
  await page.waitForTimeout(900);
  await runSync(page, /Read 3 clients, added 0, updated 0, sent 0, 1 conflict open · jobs read 2, quotes read 1, invoices read 1 · jobs sent 0/);
  await page.locator('[data-action="jobber-use-tiger"]').first().click();
  await waitForText(page, /No conflicts/);
  await page.waitForTimeout(500);
  const edit = seen.edits.find((e) => e.clientId === 'JG-3');
  assert.ok(edit, 'Use Tiger must send an edit to Jobber: ' + JSON.stringify(seen.edits.map((e) => e.clientId)));
  assert.equal(edit.input.firstName + ' ' + edit.input.lastName, 'Alice Tiger New');
  await waitState(cookie, (data) => (data.customers || []).some((c) => c.email === 'alice@local.test' && c.name === 'Alice Tiger New') && !((data.roofing || {}).jobber?.conflicts || []).length);
  const stateTiger = await apiCall(cookie, 'GET', '/api/state');
  const alice = stateTiger.data.data.customers.find((c) => c.email === 'alice@local.test');
  assert.equal(alice.name, 'Alice Tiger New', 'Use Tiger must keep the local value.');
  assert.equal(stateTiger.data.data.roofing.jobber.links['C-1'].propertyId, 'PROP-3', 'The client link must keep its Jobber property id.');
  console.log('Conflict resolution Use Tiger keeps the local value and sends it to Jobber');

  // Webhooks: bad signature refused, valid notice queued once, duplicate ignored.
  const hookRaw = JSON.stringify({ data: { webHookEvent: { topic: 'JOB_UPDATE', appId: 'test-client', accountId: 'ACC-1', itemId: 'JGJOB-1', occurredAt: '2026-12-22T12:00:00.000Z' } } });
  const signHook = (text) => createHmac('sha256', 'test-secret').update(text).digest('base64');
  const postHook = (text, sig) => fetch(`${APP}/api/jobber/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-jobber-hmac-sha256': sig },
    body: text,
  });
  const badHook = await postHook(hookRaw, 'not-a-real-signature');
  assert.equal(badHook.status, 401, 'A webhook with a bad signature must be refused.');
  const goodHook = await postHook(hookRaw, signHook(hookRaw));
  assert.equal(goodHook.status, 200, 'A signed webhook must be accepted.');
  const dupHook = await postHook(hookRaw, signHook(hookRaw));
  assert.equal(dupHook.status, 200, 'A duplicate webhook must answer 200.');
  const hookStatus = await apiCall(cookie, 'GET', '/api/jobber/status');
  assert.equal(hookStatus.data.pendingEvents, 1, 'A duplicate notice must be counted once.');
  assert.ok(hookStatus.data.lastWebhookAt, 'The last webhook time must be stored.');
  console.log('Signed webhook is verified, deduplicated and queued');

  // Opening the Jobber page collects the queued notice and runs a sync.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app h1', { timeout: 15000 });
  const autoStatus = await waitStatus(cookie, (s) => s.pendingEvents === 0);
  assert.ok(autoStatus.lastSyncAt, 'The webhook must trigger a logged sync.');
  assert.equal(autoStatus.lastResult.jobsRead, 2, 'The triggered sync must read the Jobber jobs.');
  assert.equal(autoStatus.lastResult.jobsSent, 0, 'No work order must be sent twice.');
  assert.equal(seen.jobCreates.length, 1, 'A second sync must not create a duplicate Jobber job.');
  console.log('A queued webhook starts one sync when the Jobber page opens');

  // Disconnect removes the connection and tokens.
  await page.waitForTimeout(500);
  await page.locator('[data-action="jobber-disconnect"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10000 });
  await page.locator('#modal-root form[data-action="jobber-disconnect-confirm"]').evaluate((form) => form.requestSubmit());
  await waitForText(page, /Connect Jobber/);
  const finalStatus = await apiCall(cookie, 'GET', '/api/jobber/status');
  assert.equal(finalStatus.data.connected, false);
  const store2 = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  assert.equal(store2.jobber.connection, null);
  assert.equal(seen.appDisconnect, true, 'Disconnect should tell Jobber to disconnect the app.');
  console.log('Disconnect tells Jobber and removes the stored connection');

  assert.deepEqual(pageErrors, [], 'Page errors: ' + pageErrors.join(' | '));
  console.log('Jobber sync check passed (mock Jobber server)');
} finally {
  try { if (browser) await browser.close(); } catch { /* already closed */ }
  try { server.kill('SIGTERM'); } catch { /* already stopped */ }
  try { mock.close(); } catch { /* already closed */ }
  await sleep(250);
  fs.rmSync(DIR, { recursive: true, force: true });
}
