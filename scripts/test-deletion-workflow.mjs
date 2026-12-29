// Account deletion, end to end: a person asks from Privacy & account, the office
// sees the request in the inbox, closes the account (login, roster row and open
// sessions removed, decision recorded), and a different request is declined with
// a reason the person reads. Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .brand', { timeout: 20_000 });
  await page.waitForTimeout(800);
}

async function open(page, hash) {
  await page.evaluate((next) => {
    location.hash = next;
  }, hash);
  await page.waitForFunction((next) => location.hash === next, hash, { timeout: 10_000 });
  await page.waitForTimeout(600);
}

async function seed(page, mutate) {
  await page.evaluate(async ({ key, source }) => {
    const state = JSON.parse(localStorage.getItem(key));
    // eslint-disable-next-line no-new-func
    const apply = new Function('state', source);
    apply(state);
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, source: mutate });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
}

const browser = await firefox.launch({
  executablePath: firefox.executablePath(),
  headless: true,
});

try {
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await waitForApp(page);

  // ---- 1. The person asks -------------------------------------------------
  await seed(page, `
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'sales';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'desk@example.com' };
    delete state.auth.sessionId;
    state.staffAccounts = [{ id: 'st-desk', name: 'Dana Whitfield', email: 'desk@example.com', role: 'sales' }];
    state.sessions = [{ id: 'S-DESK', device: 'iPhone · Safari', at: new Date().toISOString(), seen: new Date().toISOString(), email: 'desk@example.com', role: 'sales' }];
    state.sessionRevoked = [];
    state.cases = [];
  `);

  await open(page, '#/privacy');
  await page.click('[data-action="privacy-delete"]');
  await page.waitForSelector('#privacy-delete-word', { timeout: 10_000 });
  await page.fill('#privacy-delete-note', 'Please remove my phone number and my sign-in.');
  await page.fill('#privacy-delete-word', 'DELETE');
  await page.click('#modal-root .modal button[type="submit"]');
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  const requested = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    const c = (state.cases || [])[0] || {};
    return {
      id: c.id,
      status: c.status,
      deletion: c.deletion || {},
      title: (document.querySelector('.card h3') ? document.body.innerText : ''),
      stillWorking: Boolean(state.auth.onboarded) && !state.auth.signedOut,
    };
  }, KEY);
  assert.ok(requested.id, 'No privacy case was opened.');
  assert.equal(requested.deletion.status, 'requested', 'The case does not say the request is waiting.');
  assert.equal(requested.deletion.email, 'desk@example.com', 'The request is not tied to the account email.');
  assert.equal(requested.stillWorking, true, 'The account stopped working before a decision.');

  await open(page, '#/privacy');
  const askedView = await page.evaluate(() => ({
    waiting: /With the office/.test(document.body.innerText),
    caseId: /case/i.test(document.body.innerText),
    canAskAgain: Boolean(document.querySelector('[data-action="privacy-delete"]')),
  }));
  assert.equal(askedView.waiting, true, 'The privacy page does not say the request is with the office.');
  assert.equal(askedView.canAskAgain, false, 'A second request can be sent while the first is open.');

  // ---- 2. The office closes the account -----------------------------------
  await seed(page, `
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.staffAccounts = [{ id: 'st-desk', name: 'Dana Whitfield', email: 'desk@example.com', role: 'sales' }];
    state.sessions = [{ id: 'S-DESK', device: 'iPhone · Safari', at: new Date().toISOString(), seen: new Date().toISOString(), email: 'desk@example.com', role: 'sales' }];
  `);

  await open(page, '#/inbox');
  await page.waitForSelector('[data-action="deletion-approve"]', { timeout: 15_000 });
  const queued = await page.textContent('.fb-row .fb-copy');
  assert.match(String(queued), /desk@example\.com/, 'The office cannot see who asked.');
  assert.match(String(queued), /remove my phone number/, 'The note they wrote is not shown with the request.');

  await page.click('[data-action="deletion-approve"]');
  await page.waitForSelector('#deletion-word', { timeout: 10_000 });
  await page.fill('#deletion-word', 'DELETE');
  await page.click('#modal-root .modal button[type="submit"]');
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  const closed = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    const c = (state.cases || [])[0] || {};
    return {
      deletion: c.deletion || {},
      caseStatus: c.status,
      lastMessage: (c.messages || []).slice(-1)[0]?.body || '',
      staff: (state.staffAccounts || []).map((a) => a.email),
      sessions: (state.sessions || []).map((x) => x.id),
      revoked: state.sessionRevoked || [],
      audit: (state.audit || []).map((a) => a.action),
      queueGone: !document.querySelector('[data-action="deletion-approve"]'),
    };
  }, KEY);
  assert.equal(closed.deletion.status, 'approved', 'The decision is not recorded on the case.');
  assert.equal(closed.caseStatus, 'Resolved', 'The case was left open after the decision.');
  assert.match(closed.lastMessage, /was closed at the request/, 'The case carries no closing message.');
  assert.ok(!closed.staff.includes('desk@example.com'), 'The account is still on the roster.');
  assert.ok(!closed.sessions.includes('S-DESK'), 'The open session was left in the list.');
  assert.ok(closed.revoked.includes('S-DESK'), 'The open session was not revoked.');
  assert.ok(closed.audit.includes('Account deleted'), 'No audit entry for the deletion.');
  assert.equal(closed.queueGone, true, 'The request is still waiting after the decision.');

  // ---- 3. A different request is declined with a reason --------------------
  await seed(page, `
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.cases = [{
      id: 'CASE-KEEP', kind: 'Privacy', topic: 'Account deletion request', status: 'Open', priority: 'High',
      openedAt: new Date().toISOString(), expected: '2026-12-10', sla: '2 business days', owner: 'Privacy',
      messages: [{ from: 'customer', at: new Date().toISOString(), body: 'Please delete my account.' }],
      records: ['Case intake record'],
      deletion: { email: 'sam@example.com', name: 'Sam Cardinal', role: 'customer', at: new Date().toISOString(), status: 'requested', note: 'Please delete my account.' },
    }];
  `);
  await open(page, '#/inbox');
  await page.waitForSelector('[data-action="deletion-decline"]', { timeout: 15_000 });
  await page.click('[data-action="deletion-decline"]');
  await page.waitForSelector('#deletion-reason', { timeout: 10_000 });
  await page.fill('#deletion-reason', 'Unpaid invoice $1,240 on job WO-1042 has to stay on the books.');
  await page.click('#modal-root .modal button[type="submit"]');
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  const kept = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    const c = (state.cases || [])[0] || {};
    const alert = (state.alerts || [])[0] || {};
    return { deletion: c.deletion || {}, caseStatus: c.status, alert };
  }, KEY);
  assert.equal(kept.deletion.status, 'declined', 'The decline is not recorded on the case.');
  assert.equal(kept.caseStatus, 'Resolved', 'The declined case was left open.');
  assert.match(String(kept.deletion.reason), /Unpaid invoice/, 'The reason is not kept on the request.');
  assert.equal(kept.alert.customerEmail, 'sam@example.com', 'The person was not told about the decision.');
  assert.match(String(kept.alert.body), /Unpaid invoice/, 'The notice does not carry the reason.');

  console.log(`deletion: case ${requested.id} requested, approved and purged, second request declined`);
  console.log('account deletion workflow check passed');
} finally {
  await browser.close();
}
