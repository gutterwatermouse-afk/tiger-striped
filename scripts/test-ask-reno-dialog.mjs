// Regression checks for the Ask Reno dialog: the stale-answer race, short-input
// race, plain error notes, the keyboard focus trap and focus return. Runs a real
// browser against the local or deployed app with the API routes mocked.
//
//   source scripts/browser-env.sh
//   node scripts/test-ask-reno-dialog.mjs
import assert from 'node:assert/strict';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const SALES = 'test.sales1@tigerstriped.ca';
const ok = (message) => console.log(`PASS ${message}`);
const baseState = (role, email) => {
  const s = baseOffice(role, email);
  s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
  return s;
};
async function waitApp(page) {
  await page.waitForSelector('#app .brand, #app .shell', { timeout: 30000 });
  await page.waitForTimeout(500);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const state = baseState('sales', SALES);
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    storageState: {
      cookies: [],
      origins: [{
        origin: new URL(TARGET).origin,
        localStorage: [
          { name: KEY, value: JSON.stringify(state) },
          { name: 'tsf-install-dismissed-at', value: String(Date.now()) },
          { name: 'ts-tour-seen-admin', value: '1' },
          { name: 'ts-tour-seen-sales', value: '1' },
          { name: 'ts-tour-seen-worker', value: '1' },
          { name: 'ts-tour-seen-contractor', value: '1' },
          { name: 'ts-tour-seen-customer', value: '1' },
        ],
      }],
    },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const renoCalls = [];
  let mode = 'ok';
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const json = (status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (u.pathname === '/api/reno' && req.method() === 'POST') {
      const payload = JSON.parse(req.postData() || '{}');
      renoCalls.push(payload);
      if (mode === 'error') return json(500, { ok: false, error: 'ai-down' });
      if (mode === 'network') return route.abort();
      if (/slow question/i.test(payload.question || '')) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        return json(200, { ok: true, answer: 'STALE_ANSWER_SHOULD_NOT_SHOW', label: 'Test', model: 'test-model' });
      }
      return json(200, { ok: true, answer: 'Fresh answer.', label: 'Test', model: 'test-model' });
    }
    if (u.pathname === '/api/reno-choices') return json(200, { ok: true, keyless: true, models: [] });
    if (u.pathname === '/api/reno-video') return json(403, { ok: false, error: 'Only the office can make Reno videos.' });
    if (u.pathname === '/api/email') return json(200, { ok: true, id: 'msg', mode: 'postbox' });
    return route.abort();
  });

  await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitApp(page);
  await page.evaluate(() => localStorage.setItem('tsf-reno-memory-v2:reno:sales', JSON.stringify([{ q: 'old shared question', a: 'old shared answer' }])));
  const trigger = page.locator('[data-action="ask-reno"]:visible').first();
  await trigger.waitFor({ state: 'visible', timeout: 15000 });
  await trigger.focus();
  await trigger.click();
  await page.waitForSelector('#ask-reno', { timeout: 10000 });

  const shellText = await page.locator('#ask-reno').innerText();
  assert.match(shellText, /AI provider/i, 'Privacy disclosure missing');
  assert.match(shellText, /third-party AI provider outside Tiger Striped/i, 'Privacy disclosure does not say data leaves Tiger Striped');
  assert.match(shellText, /free public providers answer by default/i, 'Privacy disclosure does not name the free public default');
  assert.match(shellText, /no free public AI provider is used/i, 'Privacy disclosure does not say free public AI stops with a company key');
  assert.match(shellText, /passwords|payment card/i, 'Privacy advice missing');
  assert.equal(await page.evaluate(() => localStorage.getItem('tsf-reno-memory-v2:reno:sales')), null, 'Legacy shared memory not removed');
  await page.waitForFunction(() => /public third-party provider/i.test(document.getElementById('ask-models')?.innerText || ''), null, { timeout: 5000 });
  ok('Ask dialog shows the AI privacy and keyless-provider disclosure; old shared memory is removed');

  /* A slow allowed question, then an immediately refused one: the refusal must stay. */
  await page.fill('#ask-input', 'slow question about the store');
  await page.click('[data-action="ask-send"]');
  await page.waitForTimeout(80);
  await page.fill('#ask-input', 'payroll');
  await page.click('[data-action="ask-send"]');
  await page.waitForFunction(() => /not open to your role/i.test(document.getElementById('ask-body')?.innerText || ''), null, { timeout: 3000 });
  await page.waitForTimeout(1200);
  const afterRefusal = await page.locator('#ask-body').innerText();
  assert.match(afterRefusal, /not open to your role/i, 'Blocked refusal disappeared');
  assert.ok(!/STALE_ANSWER_SHOULD_NOT_SHOW/.test(afterRefusal), 'Stale AI answer replaced the blocked refusal');
  assert.equal(renoCalls.length, 1, 'Blocked question was sent to the AI route');
  ok('blocked refusal resists a slow earlier AI answer and is not sent to the API');

  /* The same race with a 2-letter question that never calls the AI. */
  await page.fill('#ask-input', 'slow question again');
  await page.click('[data-action="ask-send"]');
  await page.waitForTimeout(80);
  await page.fill('#ask-input', 'hi');
  await page.click('[data-action="ask-send"]');
  await page.waitForTimeout(1200);
  const afterShort = await page.locator('#ask-body').innerText();
  assert.ok(!/STALE_ANSWER_SHOULD_NOT_SHOW/.test(afterShort), 'Stale AI answer replaced a short question');
  assert.equal(renoCalls.length, 2, 'Short question should not call the AI route');
  ok('a short question also invalidates a slow earlier AI answer');

  /* Normal answer, cleared box, account-scoped memory. */
  await page.fill('#ask-input', 'Where do I send an invoice?');
  await page.click('[data-action="ask-send"]');
  await page.waitForFunction(() => /Fresh answer\./.test(document.getElementById('ask-body')?.innerText || ''), null, { timeout: 5000 });
  assert.equal(await page.inputValue('#ask-input'), '', 'Question box did not clear after asking');
  assert.match(await page.locator('.ask-memory').innerText(), /this account on this device/i, 'Memory wording not account-scoped');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  assert.ok(keys.find((k) => k.startsWith('tsf-reno-memory-v3:reno:') && k.includes(SALES)), 'Account memory key missing');
  ok('normal answer works, the box clears, and memory is saved under the account-scoped key');

  /* Failed AI request shows a plain, readable error note above the written answer. */
  mode = 'error';
  await page.fill('#ask-input', 'Tell me about the store hours');
  await page.click('[data-action="ask-send"]');
  await page.waitForSelector('.ask-ai-error', { timeout: 5000 });
  const note = page.locator('.ask-ai-error');
  assert.match(await note.innerText(), /could not get an AI answer/i);
  assert.equal(await note.getAttribute('role'), 'alert', 'Error note is not announced as an alert');
  mode = 'network';
  await page.fill('#ask-input', 'Tell me about the store hours again');
  await page.click('[data-action="ask-send"]');
  await page.waitForFunction(() => /could not reach the AI answer/i.test(document.querySelector('.ask-ai-error')?.innerText || ''), null, { timeout: 5000 });
  ok('failed AI request shows a plain role=alert error note, including a network failure');

  /* Keyboard focus stays inside the dialog, Escape closes it and focus returns. */
  mode = 'ok';
  await page.locator('#ask-input').focus();
  for (let i = 0; i < 24; i += 1) {
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => Boolean(document.activeElement && document.activeElement.closest('#ask-reno .ask-sheet'))), `Tab ${i + 1} escaped the Ask dialog`);
  }
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('Shift+Tab');
    assert.ok(await page.evaluate(() => Boolean(document.activeElement && document.activeElement.closest('#ask-reno .ask-sheet'))), `Shift+Tab ${i + 1} escaped the Ask dialog`);
  }
  await page.keyboard.press('Escape');
  await page.waitForSelector('#ask-reno', { state: 'detached', timeout: 3000 });
  assert.equal(await page.evaluate(() => document.body.classList.contains('ask-on')), false, 'Escape left the page locked');
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-action')), 'ask-reno', 'Focus did not return to the Ask button');
  ok('the dialog traps Tab and Shift+Tab, closes on Escape, and returns focus to the Ask button');

  assert.ok(!errors.length, `Ask page errors: ${errors.join('; ')}`);
  await ctx.close();
} finally {
  await browser.close();
}
console.log(`Ask Reno dialog checks passed on ${TARGET}`);
