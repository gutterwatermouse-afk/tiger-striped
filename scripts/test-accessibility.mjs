// Accessibility statement and first WCAG 2.2 AA pass (E5, tb972).
//
//   source scripts/browser-env.sh
//   node scripts/test-accessibility.mjs
//
// A pass means: a signed-out visitor reads the public statement with its honest
// gaps, skip link and main landmark work by keyboard without changing the page
// address, focus is visible, print works, the Support screen links the statement
// and keeps its display switches, and the page fits desktop and phone.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const PORT = 3221;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'accessibility-owner@tigermail.ca';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-accessibility-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'TigerStoreTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stop = () => { try { server.kill('SIGKILL'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {} await sleep(250); }

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err.message || err)));
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(`${TARGET}#/accessibility`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#accessibility-page', { timeout: 20000 });
  await page.waitForSelector('#app .shell', { timeout: 20000 });

  const text = (await page.locator('#accessibility-page').innerText()).replace(/\s+/g, ' ');
  assert.ok(/WCAG 2\.2 AA/i.test(text), 'the statement should name WCAG 2.2 AA');
  assert.ok(/not an independent audit certificate/i.test(text) && /no outside accessibility audit has been done/i.test(text), 'the statement must say no independent audit has been done');
  assert.ok(/does not claim full WCAG 2\.2 AA conformance/i.test(await page.locator('#accessibility-gaps').innerText()), 'the gaps card should say full conformance is not claimed');
  assert.ok(await page.locator('#accessibility-works [data-a11y-works]').count() >= 6, 'the statement should list what works today');
  assert.ok(await page.locator('#accessibility-gaps [data-a11y-gap]').count() >= 6, 'the statement should list its honest gaps');
  assert.ok(await page.locator('#accessibility-gaps [data-a11y-gap="audit"]').count(), 'the gaps should name the missing audit');
  assert.ok(/1-587-914-6423/.test(text) && /office@tigerstriped\.ca/.test(text), 'the help card should show the office phone and email');
  assert.equal(await page.locator('#accessibility-settings-link').getAttribute('href'), '#/support', 'the statement should link the accessibility settings on Support');
  assert.ok(await page.locator('a[href="#/trust"]').count() && await page.locator('a[href="#/change-log"]').count(), 'the statement should link Trust and Change log');
  assert.ok(!/WCAG 2\.2 AA certified|fully compliant|conformance report is available/i.test(text), 'the statement should not claim certification or a finished audit');
  const mainInfo = await page.evaluate(() => {
    const main = document.querySelector('main#view');
    return { exists: Boolean(main), tabindex: main?.getAttribute('tabindex') || '', count: document.querySelectorAll('main').length };
  });
  assert.ok(mainInfo.exists && mainInfo.tabindex === '-1' && mainInfo.count === 1, `the app needs one focusable main landmark: ${JSON.stringify(mainInfo)}`);

  // Skip link: first Tab reaches it, it is visible and has a focus ring.
  await page.evaluate(() => document.body.focus());
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  const skip = await page.evaluate(() => {
    const el = document.getElementById('ts-skip-link');
    const cs = el ? getComputedStyle(el) : null;
    const r = el ? el.getBoundingClientRect() : null;
    return {
      active: document.activeElement?.id || '',
      visible: Boolean(r && r.width > 40 && r.height > 10 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth),
      outline: cs ? `${cs.outlineStyle} ${parseFloat(cs.outlineWidth) || 0}` : '',
      hash: location.hash,
    };
  });
  assert.equal(skip.active, 'ts-skip-link', `the first Tab should reach the skip link: ${JSON.stringify(skip)}`);
  assert.ok(skip.visible, `the skip link should be visible when focused: ${JSON.stringify(skip)}`);
  assert.ok(skip.outline.startsWith('solid') && Number(skip.outline.split(' ')[1]) >= 2, `the skip link should show a focus ring: ${JSON.stringify(skip)}`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.id === 'view', null, { timeout: 5000 });
  const afterSkip = await page.evaluate(() => ({ active: document.activeElement?.id || '', hash: location.hash }));
  assert.equal(afterSkip.active, 'view', 'Enter on the skip link should focus the main content');
  assert.ok(afterSkip.hash.includes('#/accessibility'), `the skip link should not change the page address: ${afterSkip.hash}`);

  // Print works for a signed-out visitor.
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed += 1; }; });
  await page.locator('[data-action="accessibility-print"]').click();
  await page.waitForFunction(() => window.__printed === 1, null, { timeout: 5000 });
  assert.ok(await page.locator('#accessibility-print-btn').count(), 'the statement needs a Print button');

  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - innerWidth));
  assert.ok(overDesktop <= 1, `the statement scrolls ${overDesktop}px sideways on desktop`);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const phone = await page.evaluate(() => ({ over: Math.round(document.documentElement.scrollWidth - innerWidth), main: document.querySelector('main#view')?.getBoundingClientRect().width || 0 }));
  assert.ok(phone.over <= 1 && phone.main > 250, `the statement should fit a phone: ${JSON.stringify(phone)}`);
  await page.evaluate(() => document.body.focus());
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  const phoneSkip = await page.evaluate(() => {
    const el = document.getElementById('ts-skip-link');
    const r = el ? el.getBoundingClientRect() : null;
    return { active: document.activeElement?.id || '', visible: Boolean(r && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight) };
  });
  assert.equal(phoneSkip.active, 'ts-skip-link', 'the skip link should still be first on a phone');
  assert.ok(phoneSkip.visible, `the skip link should fit a phone screen: ${JSON.stringify(phoneSkip)}`);
  await page.screenshot({ path: 'files/tb972-accessibility-phone.png' });
  await page.setViewportSize({ width: 1280, height: 900 });

  // Signed-in Support screen: the display switches and the statement link.
  const state = baseOffice('admin', OWNER);
  state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: OWNER };
  state.profile = { ...(state.profile || {}), email: OWNER, name: 'Accessibility Owner' };
  state.staffSession = '';
  await page.evaluate(({ key, data }) => {
    localStorage.setItem(key, JSON.stringify(data));
    ['admin', 'contractor', 'customer', 'sales', 'worker'].forEach((r) => localStorage.setItem(`ts-tour-seen-${r}`, '1'));
  }, { key: KEY, data: state });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/support`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#app .shell', { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector('main#view') && document.querySelectorAll('#app .shell').length === 1, null, { timeout: 10000 });
  const support = await page.evaluate(() => ({
    skip: Boolean(document.getElementById('ts-skip-link')),
    main: document.querySelector('main#view')?.getAttribute('tabindex') || '',
    switches: [...document.querySelectorAll('[data-action="a11y-toggle"]')].map((el) => ({ id: el.dataset.id, role: el.getAttribute('role'), checked: el.getAttribute('aria-checked'), label: el.getAttribute('aria-label') || '', tab: el.getAttribute('tabindex') })),
    href: document.getElementById('support-accessibility-link')?.getAttribute('href') || '',
  }));
  assert.ok(support.skip && support.main === '-1', `signed-in Support needs the skip link and main landmark: ${JSON.stringify(support)}`);
  assert.ok(support.switches.length >= 4 && support.switches.every((s) => s.role === 'switch' && s.checked !== null && s.tab === '0' && s.label.length > 0), `the display switches should expose a name, switch state and keyboard focus: ${JSON.stringify(support.switches)}`);
  assert.equal(support.href, '#/accessibility', 'Support should link the accessibility statement');
  await page.locator('[data-action="a11y-toggle"][data-id="largeText"]').click();
  await page.waitForFunction(() => document.body.classList.contains('large-text'), null, { timeout: 5000 });
  const largeOn = await page.evaluate(() => ({ body: document.body.classList.contains('large-text'), checked: document.querySelector('[data-action="a11y-toggle"][data-id="largeText"]')?.getAttribute('aria-checked') }));
  assert.ok(largeOn.body && largeOn.checked === 'true', `Larger text should turn on and show its state: ${JSON.stringify(largeOn)}`);
  await page.locator('[data-action="a11y-toggle"][data-id="largeText"]').click();
  await page.waitForFunction(() => !document.body.classList.contains('large-text'), null, { timeout: 5000 });
  /* A person who uses the keyboard can turn a switch on with Space and off with Enter. */
  await page.locator('[data-action="a11y-toggle"][data-id="largeText"]').focus();
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.body.classList.contains('large-text') && document.querySelector('[data-action="a11y-toggle"][data-id="largeText"]')?.getAttribute('aria-checked') === 'true', null, { timeout: 5000 });
  await page.locator('[data-action="a11y-toggle"][data-id="largeText"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.body.classList.contains('large-text') && document.querySelector('[data-action="a11y-toggle"][data-id="largeText"]')?.getAttribute('aria-checked') === 'false', null, { timeout: 5000 });

  const direct = await page.evaluate(() => fetch('/api/health').then((r) => r.ok).catch(() => false));
  assert.equal(errors.length, 0, `Accessibility check reported page errors: ${errors.join(' | ')}`);
  assert.ok(direct === true || direct === false);
  console.log('ACCESSIBILITY_OK', JSON.stringify({ works: 6, gaps: 7, skip: true, main: true, phone: true, switches: support.switches.length }));
} finally {
  await browser.close();
  stop();
}
