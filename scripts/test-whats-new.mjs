// The office release note opens What's new, and that page lists the recent builds.
// Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const buildsSource = readFileSync(new URL('../src/js/views/whats-new.js', import.meta.url), 'utf8');
const buildIds = [...buildsSource.matchAll(/id:\s*"(tb\d+)"/g)].map((match) => match[1]);
const NEWEST = buildIds[0];
const NOTE = `Build ${NEWEST} is live`;
const OLDEST = buildIds[4];

async function seed(page) {
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key)) || {};
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.alerts = [];
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(900);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  await seed(page);
  await page.locator('[data-action="bell"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const note = page.locator('#modal-root .list-item', { hasText: NOTE });
  assert.equal(await note.count(), 1, 'The release note is not in the bell.');
  await note.click();
  await page.waitForFunction(() => location.hash === '#/whats-new', null, { timeout: 10_000 });
  await page.waitForSelector('#app .wn-build', { timeout: 10_000 });
  console.log('The release note opens What\'s new');

  const heading = (await page.locator('#app h1').innerText()).trim();
  assert.equal(heading.toLowerCase(), "what's new", 'The page heading is missing.');
  const builds = await page.locator('#app .wn-build').count();
  assert.equal(builds, 5, `Expected the last five builds, found ${builds}.`);
  const first = (await page.locator('#app .wn-build').first().innerText()).replace(/\s+/g, ' ');
  assert.ok(first.includes(NEWEST), `The newest build is not first; expected ${NEWEST}.`);
  assert.ok(first.toLowerCase().includes('latest'), 'The newest build is not marked latest.');
  const last = (await page.locator('#app .wn-build').last().innerText()).replace(/\s+/g, ' ');
  assert.ok(last.includes(OLDEST), `The oldest listed build is not ${OLDEST}.`);
  console.log('The last five builds are listed newest first');

  await page.locator('#app a[href="#/today"]').first().click();
  await page.waitForFunction(() => location.hash === '#/today', null, { timeout: 10_000 });
  const nav = page.locator('#app a[href="#/whats-new"]').first();
  assert.equal(await nav.count(), 1, 'What\'s new is not in Help & controls.');
  await nav.click();
  await page.waitForFunction(() => location.hash === '#/whats-new', null, { timeout: 10_000 });
  await page.waitForSelector('#app .wn-build', { timeout: 10_000 });
  console.log('Help & controls opens the same page');

  console.log(`What's new check passed on ${TARGET}`);
} finally {
  await browser.close();
}
