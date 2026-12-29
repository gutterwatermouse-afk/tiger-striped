// The release note reaches the office bell once per build, not the customer or
// partner portals, and reloading does not post it twice. Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';
import { readFileSync } from 'node:fs';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const buildsSource = readFileSync(new URL('../src/js/views/whats-new.js', import.meta.url), 'utf8');
const NEWEST = (buildsSource.match(/id:\s*"(tb\d+)"/) || [])[1];
const TITLE = `Build ${NEWEST} is live`;

async function seed(page, role) {
  await page.evaluate(async ({ key, role }) => {
    const state = JSON.parse(localStorage.getItem(key)) || {};
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = role;
    state.alerts = [];
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    if (role === 'contractor') {
      state.staffSession = 'partner@example.com';
      state.auth.email = 'partner@example.com';
    }
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, role });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(900);
}

async function alerts(page) {
  return page.evaluate((key) => {
    try {
      return JSON.parse(localStorage.getItem(key))?.alerts || [];
    } catch (err) {
      return [];
    }
  }, KEY);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  await seed(page, 'admin');
  let list = await alerts(page);
  assert.equal(list.filter((a) => a.title === TITLE).length, 1, 'The office did not get exactly one release note.');
  const note = list.find((a) => a.title === TITLE);
  assert.equal(note.read, false, 'The release note arrived already read.');
  assert.ok(note.roles?.includes('admin') && note.roles?.includes('sales'), 'The note is not addressed to the office roles.');

  await page.locator('[data-action="bell"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const shown = await page.evaluate((title) => {
    const rows = [...document.querySelectorAll('#modal-root .list-item')];
    return rows.some((r) => r.textContent.includes(title));
  }, TITLE);
  assert.equal(shown, true, 'The release note is not in the bell list.');
  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForTimeout(400);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(800);
  list = await alerts(page);
  assert.equal(list.filter((a) => a.title === TITLE).length, 1, 'Reloading posted the release note twice.');
  console.log('The office gets one unread release note in the bell');

  await seed(page, 'sales');
  list = await alerts(page);
  assert.equal(list.filter((a) => a.title === TITLE).length, 1, 'A sales associate did not get the release note.');
  console.log('A sales associate sees it too');

  await seed(page, 'contractor');
  list = await alerts(page);
  assert.equal(list.filter((a) => a.title === TITLE).length, 0, 'A partner should not receive the office release note.');
  console.log('A partner portal stays clear of the office note');

  console.log(`Release note check passed on ${TARGET}`);
} finally {
  await browser.close();
}
