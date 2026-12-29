// A QA session switch writes one audit row, naming both the session left and
// the session entered. Clicking the current session is not a switch.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .brand', { timeout: 20_000 });
  await page.waitForTimeout(700);
}

async function seed(page) {
  await page.evaluate(async ({ key }) => {
    const state = JSON.parse(localStorage.getItem(key));
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.qaSession = 'owner';
    state.ownerEmail = 'qa.owner@example.com';
    state.ownerName = 'QA Owner';
    state.customerSession = null;
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'qa.owner@example.com' };
    state.profile = { ...(state.profile || {}), name: 'QA Owner', email: 'qa.owner@example.com', company: 'Tiger Striped QA' };
    state.audit = [];
    state.auditSeq = 1042;
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
}

const stateNow = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEY);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await waitForApp(page);
  await seed(page);
  await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });

  assert.equal(await page.locator('[data-action="qa-session-customer"]').count(), 1, 'The Customer QA switch is missing.');
  await page.locator('[data-action="qa-session-customer"]').click();
  await page.waitForTimeout(800);
  let state = await stateNow(page);
  assert.equal(state.role, 'customer', `The switch did not enter the customer session (${state.role}).`);
  assert.equal(state.audit.length, 1, `A switch should leave one audit row, got ${state.audit.length}.`);
  assert.equal(state.audit[0].action, 'QA session switched', `The audit action is wrong: ${state.audit[0].action}`);
  assert.match(state.audit[0].subject, /Owner\s*→\s*Customer/, `The row does not name both ends: ${state.audit[0].subject}`);
  assert.match(state.audit[0].outcome, /Local QA only/, 'The local-only outcome is missing.');
  assert.match(state.audit[0].actor, /QA Owner/, `The actor should be the session left behind, got ${state.audit[0].actor}.`);

  await page.locator('[data-action="qa-session-owner"]').click();
  await page.waitForTimeout(800);
  state = await stateNow(page);
  assert.equal(state.role, 'admin', `The switch back did not enter the owner session (${state.role}).`);
  assert.equal(state.audit.length, 2, `Two switches should leave two rows, got ${state.audit.length}.`);
  assert.equal(state.audit[0].action, 'QA session switched', `The return action is wrong: ${state.audit[0].action}`);
  assert.match(state.audit[0].subject, /Customer\s*→\s*Owner/, `The return row does not name both ends: ${state.audit[0].subject}`);
  assert.ok(state.audit.every((a) => a.action !== 'QA session opened'), 'A separate "session opened" row was written.');

  // Clicking the session already on screen is not a move and writes nothing.
  await page.locator('[data-action="qa-session-owner"]').click();
  await page.waitForTimeout(500);
  state = await stateNow(page);
  assert.equal(state.audit.length, 2, `Clicking the active session wrote another row (${state.audit.length}).`);

  // Undo returns to the customer session and leaves one row naming both ends.
  await page.locator('[data-action="qa-session-undo"]').click();
  await page.waitForTimeout(800);
  state = await stateNow(page);
  assert.equal(state.role, 'customer', `Undo did not return to the customer session (${state.role}).`);
  assert.equal(state.audit.length, 3, `Undo should leave one new audit row, got ${state.audit.length}.`);
  assert.equal(state.audit[0].action, 'QA session undone', `The undo action is wrong: ${state.audit[0].action}`);
  assert.match(state.audit[0].subject, /Owner\s*→\s*Customer/, `The undo row does not name both ends: ${state.audit[0].subject}`);
  assert.match(state.audit[0].outcome, /Local QA only/, 'The undo outcome is missing.');
  assert.match(state.audit[0].actor, /QA Owner/, `The undo actor should be the session left behind, got ${state.audit[0].actor}.`);

  // Redo goes back to the owner session and leaves its own row.
  await page.locator('[data-action="qa-session-redo"]').click();
  await page.waitForTimeout(800);
  state = await stateNow(page);
  assert.equal(state.role, 'admin', `Redo did not return to the owner session (${state.role}).`);
  assert.equal(state.audit.length, 4, `Redo should leave one new audit row, got ${state.audit.length}.`);
  assert.equal(state.audit[0].action, 'QA session redone', `The redo action is wrong: ${state.audit[0].action}`);
  assert.match(state.audit[0].subject, /Customer\s*→\s*Owner/, `The redo row does not name both ends: ${state.audit[0].subject}`);
  assert.match(state.audit[0].actor, /QA Customer/, `The redo actor should be the session left behind, got ${state.audit[0].actor}.`);

  await page.evaluate(() => { location.hash = '#/audit'; });
  await page.waitForSelector('.audit-row', { timeout: 15_000 });
  const firstRow = await page.locator('.audit-row').first().innerText();
  assert.match(firstRow, /QA session redone/, `The audit page did not show the redo: ${firstRow}`);
  assert.match(firstRow, /Customer\s*→\s*Owner/, `The audit page did not show the redo move: ${firstRow}`);

  console.log(state.audit.map((a) => `${a.actor}: ${a.subject}`).join(' | '));
  console.log('QA session audit check passed');
} finally {
  await browser.close();
}
