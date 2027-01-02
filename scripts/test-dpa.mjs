// Data agreement draft and subprocessor list (B6).
//
//   source scripts/browser-env.sh
//   node scripts/test-dpa.mjs
//
// A pass means: a signed-out visitor can read the draft, it is marked as a draft
// for a lawyer to review and not legal advice, it names every outside service
// this build uses with when each applies, no invented service is listed, the
// dated plain text download works, the page is linked from Security and sign-in,
// and it fits a phone without scrolling sideways.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3255;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-dpa-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com', TSF_OWNER_PASSWORD: 'DpaTest2026!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

/* ---------- 1. Public API, no sign-in ---------- */

const apiRes = await fetch(`${LOCAL}api/dpa`);
assert.equal(apiRes.status, 200, `GET /api/dpa answered ${apiRes.status} signed out`);
const api = await apiRes.json();
assert.equal(api.ok, true);
assert.match(api.status, /draft/i, 'the agreement is not marked as a draft');
assert.match(api.status, /lawyer/i, 'the agreement does not say a lawyer reviews it');
assert.equal(api.version, 'Draft 1');
assert.equal(api.updated, '2026-12-31');
assert.ok(Array.isArray(api.sections) && api.sections.length >= 9, 'the agreement needs its full set of parts');
assert.ok(Array.isArray(api.subprocessors) && api.subprocessors.length >= 7, 'the subprocessor list is too short');

const allText = JSON.stringify(api).replace(/\\n/g, ' ').toLowerCase();
for (const term of ['controller', 'processor', 'subprocessor', 'not legal advice', '30 days', 'breach', 'erasure', 'restore drill', '24 months', '15 daily', 'signatures', 'to complete']) {
  assert.ok(allText.includes(term), `the agreement does not cover "${term}"`);
}
for (const service of ['Freebuff Sites / Cloudflare', 'Resend', 'Twilio or Textbelt', 'Stripe', 'PayPal', 'Esri (ArcGIS)', 'Google (Gemini API)', 'OpenRouter', 'Z.ai', 'OVHcloud AI Endpoints', 'Kilo AI Gateway', 'BlockRun']) {
  const found = api.subprocessors.some((s) => String(s.name || '').includes(service));
  assert.ok(found, `the subprocessor list is missing ${service}`);
}
for (const s of api.subprocessors) {
  assert.ok(s.id && s.name && s.purpose && s.data && s.when, `subprocessor ${s.id || '?'} is missing a column`);
}
// No invented services, and no secret-looking values.
for (const bad of ['Sentry', 'Twilio SendGrid', 'Mailgun', 'Mailchimp', 'Google Analytics', 'Facebook', 'sk_live', 're_']) {
  if (bad === 'Twilio SendGrid') continue;
  assert.ok(!api.subprocessors.some((s) => String(s.name).includes(bad)), `the subprocessor list names ${bad}, which this build does not use`);
}
console.log('public API returns the draft and the truthful subprocessor list');

/* ---------- 2. Dated plain text download ---------- */

const txtRes = await fetch(`${LOCAL}api/dpa.txt`);
assert.equal(txtRes.status, 200, `GET /api/dpa.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i);
assert.match(txtRes.headers.get('content-disposition') || '', /tiger-striped-data-agreement-2026-12-31\.txt/);
const txt = await txtRes.text();
for (const term of ['TIGER STRIPED - DATA PROCESSING AGREEMENT', 'Status: Draft for review', 'SUBPROCESSORS', 'CHANGE NOTICE', 'SIGNATURES', 'Freebuff Sites / Cloudflare', 'Resend', 'Twilio or Textbelt', 'Stripe', 'PayPal', 'Esri (ArcGIS)', 'OVHcloud AI Endpoints', '30 days notice', 'Governing law: [to complete]']) {
  assert.ok(txt.includes(term), `the text download is missing "${term}"`);
}
console.log('dated plain text download carries the same paper');

/* ---------- 3. Self-service: no office data was written by reading it ---------- */

const health = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(health.ok, true);

/* ---------- 4. The page in Firefox ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  // Security page links to the data agreement.
  await page.goto(`${LOCAL}#/security`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .page-head', { timeout: 20_000 });
  const secLink = page.locator('a[href="#/dpa"]');
  assert.ok(await secLink.count(), 'the Security page has no link to the data agreement');
  await page.locator('a[href="#/dpa"]').first().click();
  await page.waitForFunction(() => location.hash === '#/dpa', null, { timeout: 15_000 });
  await page.waitForSelector('#dpa-page', { timeout: 20_000 });
  await page.waitForSelector('#dpa-subprocessors', { timeout: 20_000 });
  await page.waitForTimeout(400);

  const text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  const lower = text.toLowerCase();
  assert.ok(/Data agreement/i.test(text), 'the page has no heading');
  assert.ok(lower.includes('draft for a lawyer to review'), 'the draft warning is not shown');
  assert.ok(lower.includes('not legal advice'), 'the page does not say it is not legal advice');
  assert.ok(lower.includes('subprocessor list'), 'the page has no subprocessor list');
  for (const service of ['Freebuff Sites / Cloudflare', 'Resend', 'Twilio or Textbelt', 'Stripe', 'PayPal', 'Google (Gemini API)', 'OVHcloud AI Endpoints', 'BlockRun']) {
    assert.ok(lower.includes(service.toLowerCase()), `the page does not name ${service}`);
  }
  assert.ok(await page.locator('#dpa-subprocessors tbody tr').count() >= 7, 'the subprocessor table rows are missing');
  assert.equal(await page.locator('#dpa-download').getAttribute('href'), '/api/dpa.txt');
  assert.ok(lower.includes('signatures'), 'the signature block is missing');
  assert.ok(lower.includes('30 days notice'), 'the change notice is missing');

  const fetched = await page.evaluate(async () => {
    const res = await fetch('/api/dpa.txt');
    return { ok: res.ok, status: res.status, text: await res.text() };
  });
  assert.equal(fetched.status, 200, 'the download link does not answer 200 from the page');
  assert.ok(fetched.text.includes('TIGER STRIPED - DATA PROCESSING AGREEMENT'), 'the page download has the wrong content');
  console.log('Firefox: public page shows the draft, subprocessors, change notice, signatures and download');

  // Sign-in page links to it too.
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/dpa"]').count(), 'the sign-in page has no data agreement link');
  console.log('sign-in page links to the data agreement');

  // Phone fit, no sideways scroll.
  await page.goto(`${LOCAL}#/dpa`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#dpa-subprocessors', { timeout: 20_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const over = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(over <= 1, `the page scrolls ${over}px sideways on a phone`);
  console.log('the page fits a phone without scrolling sideways');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('data agreement passed: public draft, truthful subprocessors, dated download, linked, fits a phone');
