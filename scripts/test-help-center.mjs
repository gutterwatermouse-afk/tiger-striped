// In-app help and training (F5) and support tiers (F3).
//
//   source scripts/browser-env.sh
//   node scripts/test-help-center.mjs
//
// A pass means: the admin opens #/help and sees 16 guides in 4 role groups,
// marks one guide as read and the tick saves and survives reload, Print is on
// the page, the phone fits with 0 px sideways scroll, Support shows three tiers
// with response times and a Help link, onboarding training steps open #/help,
// sales sees no dead admin links on onboarding and no admin-only guide, a crew
// login sees only its own guides, and a signed-out visitor sees no guides.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3275;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-help-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'HelpCentreTest2026!';
const SALES = 'sales.help@example.com';
const SALES_PW = 'SalesHelp2026!';
const PARTNER = 'partner.help@example.com';
const PARTNER_PW = 'PartnerHelp2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);
let ready = false;
for (let i = 0; i < 80 && !ready; i += 1) {
  try { ready = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!ready) await sleep(250);
}
assert.ok(ready, 'local server did not start');

const errors = [];
async function signIn(context, email, password) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20000 });
  await page.fill('#si-email', email);
  await page.fill('#si-password', password);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash && location.hash !== '#/signin', null, { timeout: 30000 });
  await sleep(900);
  return page;
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  /* Owner / admin path. */
  const ownerContext = await browser.newContext();
  const page = await signIn(ownerContext, OWNER, OWNER_PW);
  const salesMade = await ownerContext.request.post(`${LOCAL}api/team/password`, { data: { email: SALES, name: 'Sales Help', password: SALES_PW, role: 'sales' } });
  assert.equal(salesMade.status(), 200, `sales account answered ${salesMade.status()}: ${await salesMade.text()}`);
  const partnerMade = await ownerContext.request.post(`${LOCAL}api/team/password`, { data: { email: PARTNER, name: 'Partner Help', password: PARTNER_PW, role: 'contractor' } });
  assert.equal(partnerMade.status(), 200, `partner account answered ${partnerMade.status()}: ${await partnerMade.text()}`);

  await page.goto(`${LOCAL}#/help`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('[data-help-guide]', { timeout: 20000 });
  assert.equal(await page.locator('[data-help-guide]').count(), 16, 'admin should see 16 guides');
  assert.equal(await page.locator('[data-help-group]').count(), 4, 'admin should see 4 role groups');
  let text = await page.locator('#app').innerText();
  for (const heading of ['OFFICE TEAM', 'CREW', 'PARTNERS', 'CUSTOMERS', 'HELP & TRAINING']) {
    assert.ok(text.includes(heading), `missing ${heading}`);
  }
  assert.ok(/0 of 5 of your guides read/i.test(text), `admin progress badge missing: ${text.slice(0, 400)}`);
  assert.equal(await page.locator('[data-action="help-print"]').count(), 1, 'print button missing');
  assert.equal(await page.locator('[data-help-guide="office-admin-setup"]').count(), 1, 'admin-only setup guide missing');
  const adminGuideText = await page.locator('[data-help-guide="office-admin-setup"]').textContent();
  assert.ok(/Backblaze B2/i.test(adminGuideText) && /OFFSITE-BACKUP\.md/i.test(adminGuideText), 'admin guide should name the off-site B2 setup steps');
  assert.ok(await page.locator('[data-help-guide="office-admin-setup"] a[href="#/data-tools"]').count(), 'admin guide should link to Import & bulk edit');

  await page.locator('[data-help-guide="office-first-day"] summary').click();
  await page.locator('[data-help-guide="office-first-day"] button[data-action="help-read"]').click();
  await page.waitForFunction(() => /1 of 5 of your guides read/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 10000 });
  assert.ok(await page.locator('[data-help-guide="office-first-day"]').innerText().then((t) => /Read/i.test(t)), 'guide should show Read');
  await sleep(1200);
  const stateBody = await (await ownerContext.request.get(`${LOCAL}api/state`)).json();
  assert.equal(stateBody.data?.help?.read?.['office-first-day'], true, 'read tick was not saved on the office record');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-help-guide]', { timeout: 20000 });
  text = await page.locator('#app').innerText();
  assert.ok(/1 of 5 of your guides read/i.test(text), 'read tick did not survive reload');
  console.log('admin sees 16 guides in 4 groups, marks one read, saves and reloads');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overflow <= 1, `help page phone scrolls ${overflow}px sideways`);
  await page.screenshot({ path: '/tmp/tsf-help-phone.png' });

  await page.goto(`${LOCAL}#/support`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#support-tiers [data-support-tier]', { timeout: 20000 });
  assert.equal(await page.locator('#support-tiers [data-support-tier]').count(), 3, 'support should show 3 tiers');
  const supportText = await page.locator('#support-tiers').innerText();
  const supportLower = supportText.toLowerCase();
  for (const term of ['standard', 'priority', 'enterprise', '$149 cad', '$399 cad', '1 business day', '4 business hours', '2 business hours', 'no tier includes a 24-hour telephone line']) {
    assert.ok(supportLower.includes(term), `support tiers missing ${term}`);
  }
  assert.ok(await page.locator('a[href="#/help"]').count() >= 1, 'support page should link to Help & training');
  assert.equal(await page.locator('[data-action="support-tier-edit"]').count(), 3, 'admin should see an edit button on each default tier');
  assert.equal(await page.locator('[data-action="support-tier-delete-open"]').count(), 3, 'admin should see a delete button on each support tier');
  assert.ok(await page.locator('#support-b2').count(), 'Support should show the B2 backup status card');
  await page.waitForFunction(() => /Not connected/i.test(document.querySelector('#support-b2')?.innerText || ''), null, { timeout: 10000 });
  const b2Text = await page.locator('#support-b2').innerText();
  assert.ok(/Backblaze B2/i.test(b2Text) && /OFFSITE_BACKUP_ENDPOINT|OFFSITE_BACKUP_PASSPHRASE/i.test(b2Text), 'B2 status card should show the missing server setting names: ' + b2Text);
  assert.equal(await page.locator('#support-request form[data-action="support-request-submit"]').count(), 1, 'support request form missing');
  const supportOverflow = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(supportOverflow <= 1, `support page phone scrolls ${supportOverflow}px sideways`);
  console.log('Support shows three tiers with response times, a Help link and the request form');

  // Edit a tier as admin; it saves on the office record and survives reload.
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.locator('[data-action="support-tier-edit"][data-id="priority"]').click();
  await page.waitForSelector('#modal-root #st-price', { timeout: 8000 });
  await page.fill('#st-price', '$179 CAD per company / month');
  await page.fill('#st-points', 'Everything in Standard\nOne 60-minute remote onboarding session\nEdited support point');
  await page.locator('#modal-root form[data-modal-form] button[type="submit"]').click();
  await page.waitForFunction(() => /\$179 CAD per company \/ month/i.test(document.querySelector('#support-tiers')?.innerText || ''), null, { timeout: 10000 });
  let stateBodyAfter = null;
  for (let i = 0; i < 15 && !stateBodyAfter; i += 1) {
    await sleep(300);
    const body = await (await ownerContext.request.get(`${LOCAL}api/state`)).json();
    if (Array.isArray(body.data?.supportTiers) && body.data.supportTiers.some((t) => t.id === 'priority' && t.price === '$179 CAD per company / month')) stateBodyAfter = body;
  }
  assert.ok(stateBodyAfter, 'edited support tier did not save on the office record');
  assert.ok(Array.isArray(stateBodyAfter.data.audit) && stateBodyAfter.data.audit.some((a) => a.action === 'Support tier updated' && a.subject === 'Priority'), 'edited tier should write an audit line');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#support-tiers [data-support-tier]', { timeout: 20000 });
  assert.ok(/\$179 CAD per company \/ month/i.test(await page.locator('#support-tiers').innerText()), 'edited tier did not survive reload');
  assert.ok(/Edited support point/i.test(await page.locator('#support-tiers').innerText()), 'edited tier points did not survive reload');
  console.log('admin edits a support tier and the change saves and survives reload');

  // Admin adds a temporary tier, deletes it and checks the audit line.
  await page.locator('[data-action="support-tier-new"]').click();
  await page.waitForSelector('#modal-root #st-name', { timeout: 8000 });
  await page.fill('#st-name', 'Temporary tier');
  await page.fill('#st-price', '$99 CAD per company / month');
  await page.fill('#st-response', 'First reply within one day');
  await page.fill('#st-points', 'Temporary point');
  await page.locator('#modal-root form[data-modal-form] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#support-tiers [data-support-tier]').length === 4, null, { timeout: 10000 });
  const tempTier = page.locator('[data-support-tier]').filter({ hasText: 'Temporary tier' });
  assert.equal(await tempTier.count(), 1, 'new temporary tier did not appear');
  await tempTier.locator('[data-action="support-tier-delete-open"]').click();
  await page.waitForSelector('#modal-root #st-del-id', { state: 'attached', timeout: 8000 });
  await page.locator('#modal-root form[data-modal-form] button[type="submit"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#support-tiers [data-support-tier]').length === 3, null, { timeout: 10000 });
  let deletedState = null;
  for (let i = 0; i < 20 && !deletedState; i += 1) {
    await sleep(300);
    const body = await (await ownerContext.request.get(`${LOCAL}api/state`)).json();
    const tiersNow = Array.isArray(body.data?.supportTiers) ? body.data.supportTiers : [];
    if (!tiersNow.some((t) => t.name === 'Temporary tier') && Array.isArray(body.data?.audit) && body.data.audit.some((a) => a.action === 'Support tier deleted' && a.subject === 'Temporary tier')) deletedState = body;
  }
  assert.ok(deletedState, 'deleted tier and audit line did not save on the office record');
  assert.ok(deletedState.data.supportTiers.some((t) => t.id === 'priority' && t.price === '$179 CAD per company / month'), 'deleting a tier should keep the other edited tiers');
  console.log('admin adds and deletes a support tier and the delete saves with an audit line');

  // Admin sends a support request from the form.
  await page.selectOption('#sr-topic', 'Billing or subscription');
  await page.selectOption('#sr-priority', 'Normal');
  await page.fill('#sr-details', 'Admin support request test details for billing.');
  await page.locator('#support-request form[data-action="support-request-submit"] button[type="submit"]').click();
  await page.waitForSelector('[data-support-request]', { timeout: 10000 });
  const firstRequestText = await page.locator('#support-request').innerText();
  assert.ok(/SR-\d{4}/.test(firstRequestText) && /Admin support request test details for billing/i.test(firstRequestText), 'admin support request did not appear: ' + firstRequestText.slice(0, 400));
  let officeRequests = null;
  for (let i = 0; i < 15 && !officeRequests; i += 1) {
    await sleep(300);
    const body = await (await ownerContext.request.get(`${LOCAL}api/state`)).json();
    if (Array.isArray(body.data?.supportRequests) && body.data.supportRequests.some((r) => r.details.includes('Admin support request test details'))) officeRequests = body;
  }
  assert.ok(officeRequests, 'support request did not save on the office record');
  assert.ok(officeRequests.data.supportRequests.some((r) => r.id.startsWith('SR-') && r.status === 'Open' && r.priority === 'Normal' && r.topic === 'Billing or subscription'), 'support request fields not saved');
  assert.ok(Array.isArray(officeRequests.data.audit) && officeRequests.data.audit.some((a) => a.action === 'Support request sent'), 'support request should write an audit line');
  console.log('admin sends a support request and it saves with reference, audit line and list entry');

  // Admin resolves the request, checks the office record and audit line, then reopens it.
  await page.locator('[data-support-request] [data-action="support-request-resolve"]').first().click();
  await page.waitForFunction(() => /Resolved/i.test(document.querySelector('[data-support-request]')?.innerText || ''), null, { timeout: 10000 });
  let resolvedState = null;
  for (let i = 0; i < 15 && !resolvedState; i += 1) {
    await sleep(300);
    const body = await (await ownerContext.request.get(`${LOCAL}api/state`)).json();
    if ((body.data?.supportRequests || []).some((r) => r.status === 'Resolved' && r.resolvedAt)) resolvedState = body;
  }
  assert.ok(resolvedState, 'resolved support request did not save on the office record');
  assert.ok(resolvedState.data.supportRequests.some((r) => r.status === 'Resolved' && String(r.resolvedBy || '').length > 0), 'resolved request should keep resolver name');
  assert.ok(Array.isArray(resolvedState.data.audit) && resolvedState.data.audit.some((a) => a.action === 'Support request resolved'), 'resolve should write an audit line');
  assert.ok(await page.locator('[data-support-request] [data-action="support-request-resolve"]').first().innerText().then((t) => /Reopen/i.test(t)), 'resolved request should show a Reopen control');
  await page.locator('[data-support-request] [data-action="support-request-resolve"]').first().click();
  await page.waitForFunction(() => /Open/i.test(document.querySelector('[data-support-request]')?.innerText || ''), null, { timeout: 10000 });
  await page.waitForTimeout(700);
  const reopenedState = await (await ownerContext.request.get(`${LOCAL}api/state`)).json();
  assert.ok((reopenedState.data?.supportRequests || []).some((r) => r.status === 'Open' && !r.resolvedAt), 'reopened request should be Open again');
  assert.ok(Array.isArray(reopenedState.data.audit) && reopenedState.data.audit.some((a) => a.action === 'Support request reopened'), 'reopen should write an audit line');
  console.log('admin resolves and reopens a support request with status, resolver and audit lines');

  // B2 status read failure shows a clear error and Refresh instead of staying on Reading.
  await page.route('**/api/backups/offsite', (route) => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#support-tiers [data-support-tier]', { timeout: 20000 });
  await page.waitForFunction(() => /Could not read/i.test(document.querySelector('#support-b2')?.innerText || ''), null, { timeout: 10000 });
  const b2ErrorText = await page.locator('#support-b2').innerText();
  assert.ok(/Could not read/i.test(b2ErrorText) && /Refresh/i.test(b2ErrorText), 'B2 card should show a clear read error with Refresh: ' + b2ErrorText);
  await page.unroute('**/api/backups/offsite');
  console.log('B2 status card shows a clear error and Refresh when the status cannot be read');

  await page.goto(`${LOCAL}#/onboarding`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('[data-onboarding-step="train_office"]', { timeout: 20000 });
  assert.equal(await page.locator('[data-onboarding-step="train_office"] a[href="#/help"]').count(), 1, 'train office should link to help');
  assert.equal(await page.locator('[data-onboarding-step="train_crew"] a[href="#/help"]').count(), 1, 'train crew should link to help');

  /* Sales path: no admin-only links, no admin-only guide. */
  const salesContext = await browser.newContext();
  const salesPage = await signIn(salesContext, SALES, SALES_PW);
  await salesPage.goto(`${LOCAL}#/onboarding`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await salesPage.waitForSelector('[data-onboarding-step="roles"]', { timeout: 20000 });
  for (const href of ['#/roles', '#/team', '#/access-review']) {
    assert.equal(await salesPage.locator(`[data-onboarding-step] a[href="${href}"]`).count(), 0, `sales onboarding still links to ${href}`);
  }
  const salesOnboarding = await salesPage.locator('#app').innerText();
  assert.ok(/Only an administrator can change this/i.test(salesOnboarding), 'sales onboarding should say admin-only on locked steps');
  await salesPage.goto(`${LOCAL}#/help`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await salesPage.waitForSelector('[data-help-guide]', { timeout: 20000 });
  assert.equal(await salesPage.locator('[data-help-guide]').count(), 15, 'sales should see 15 guides (no admin-only guide)');
  assert.equal(await salesPage.locator('[data-help-guide="office-admin-setup"]').count(), 0, 'sales should not see the admin-only guide');
  await salesPage.goto(`${LOCAL}#/support`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await salesPage.waitForSelector('#support-tiers [data-support-tier]', { timeout: 20000 });
  assert.ok(/\$179 CAD per company \/ month/i.test(await salesPage.locator('#support-tiers').innerText()), 'sales should see the edited support tier');
  assert.equal(await salesPage.locator('[data-action="support-tier-edit"]').count(), 0, 'sales should not see tier edit buttons');
  assert.equal(await salesPage.locator('[data-action="support-tier-new"]').count(), 0, 'sales should not see an add tier button');
  assert.equal(await salesPage.locator('[data-action="support-tier-delete-open"]').count(), 0, 'sales should not see tier delete buttons');
  assert.ok(await salesPage.locator('[data-action="support-request-resolve"]').count() >= 1, 'sales should see support request resolve controls');
  assert.ok(/Only an administrator can see the B2 off-site backup status/i.test(await salesPage.locator('#support-b2').innerText()), 'sales should see the owner-only B2 status note');
  const salesSupportText = await salesPage.locator('#support-request').innerText();
  assert.ok(/Admin support request test details for billing/i.test(salesSupportText), 'sales should see office support requests: ' + salesSupportText.slice(-400));
  await salesContext.close();
  console.log('sales onboarding has no dead admin links, sales sees 15 guides, edited tiers and office support requests without edit controls');

  /* Partner path: only partner guides. */
  const partnerContext = await browser.newContext();
  const partnerPage = await signIn(partnerContext, PARTNER, PARTNER_PW);
  await partnerPage.goto(`${LOCAL}#/help`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await partnerPage.waitForSelector('[data-help-guide]', { timeout: 20000 });
  assert.equal(await partnerPage.locator('[data-help-guide]').count(), 3, 'partner should see 3 guides');
  assert.equal(await partnerPage.locator('[data-help-guide]:not([data-help-role="partner"])').count(), 0, 'partner should see only partner guides');
  assert.equal(await partnerPage.locator('[data-help-group]').count(), 1, 'partner should see one role group');
  await partnerPage.setViewportSize({ width: 390, height: 844 });
  await partnerPage.waitForTimeout(400);
  assert.ok(await partnerPage.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth)) <= 1, 'partner help phone scrolls sideways');
  await partnerPage.goto(`${LOCAL}#/support`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await partnerPage.waitForSelector('#support-tiers [data-support-tier]', { timeout: 20000 });
  assert.ok(/\$179 CAD per company \/ month/i.test(await partnerPage.locator('#support-tiers').innerText()), 'partner should see the edited support tier');
  assert.equal(await partnerPage.locator('[data-action="support-tier-edit"]').count(), 0, 'partner should not see tier edit buttons');
  assert.equal(await partnerPage.locator('[data-action="support-tier-delete-open"]').count(), 0, 'partner should not see tier delete buttons');
  assert.equal(await partnerPage.locator('[data-action="support-request-resolve"]').count(), 0, 'partner should not see support request resolve controls');
  const partnerBefore = await partnerPage.locator('#support-request').innerText();
  assert.ok(!/Admin support request test details for billing/i.test(partnerBefore), 'partner should not see the admin support request');
  await partnerPage.selectOption('#sr-topic', 'Work order or job');
  await partnerPage.selectOption('#sr-priority', 'High — a job or payment is at risk');
  await partnerPage.fill('#sr-details', 'Partner support request test details for a job.');
  await partnerPage.locator('#support-request form[data-action="support-request-submit"] button[type="submit"]').evaluate((b) => b.click());
  await partnerPage.waitForSelector('[data-support-request]', { timeout: 10000 });
  const partnerRequestText = await partnerPage.locator('#support-request').innerText();
  assert.ok(/Partner support request test details for a job/i.test(partnerRequestText), 'partner support request did not appear: ' + partnerRequestText.slice(-400));
  assert.ok(!/Admin support request test details for billing/i.test(partnerRequestText), 'partner request list should show only the partner request');
  const partnerState = await (await partnerContext.request.get(`${LOCAL}api/state`)).json();
  assert.equal(partnerState.data?.supportRequests?.length, 1, 'partner workspace should carry only the partner support request');
  assert.ok(partnerState.data.supportRequests[0].details.includes('Partner support request test details'), 'partner workspace request is not the partner request');
  assert.ok(Array.isArray(partnerState.data.supportTiers) && partnerState.data.supportTiers.some((t) => t.id === 'priority' && t.price === '$179 CAD per company / month'), 'partner workspace should carry the edited support tiers');
  const ownerAfter = await (await ownerContext.request.get(`${LOCAL}api/state`)).json();
  assert.ok(Array.isArray(ownerAfter.data?.supportRequests) && ownerAfter.data.supportRequests.length === 2, 'owner should see both support requests');
  assert.ok(ownerAfter.data.supportRequests.some((r) => r.priority === 'High' && r.topic === 'Work order or job'), 'owner should see the partner high priority request');
  await partnerContext.close();
  console.log('partner sees edited tiers, sees only own requests, sends a high priority request and fits the phone');

  /* Signed-out visitor. */
  const guestContext = await browser.newContext();
  const guestPage = await guestContext.newPage();
  guestPage.on('pageerror', (e) => errors.push(String(e.message)));
  await guestPage.goto(`${LOCAL}#/help`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await guestPage.waitForTimeout(1200);
  assert.equal(await guestPage.locator('[data-help-guide]').count(), 0, 'signed-out visitor saw help guides');
  await guestContext.close();

  await ownerContext.close();
  assert.deepEqual(errors, [], `page errors: ${errors.join('; ')}`);
  console.log('Help & training, editable support tiers and support request checks passed.');
} finally {
  await browser.close();
  stop();
  await sleep(200);
}
