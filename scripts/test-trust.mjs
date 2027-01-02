// Trust page (F1).
//
//   source scripts/browser-env.sh
//   node scripts/test-trust.mjs
//
// A pass means: a signed-out visitor reads six buyer questions with evidence
// links, the page states the real gaps and claims no audit it does not hold,
// the plain text download matches, the page is linked from the public evidence
// pages, it fits a phone without sideways scroll, and reading it changes no
// company record.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3272;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-trust-${process.pid}.json`;

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com', TSF_OWNER_PASSWORD: 'TrustTest2026!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const healthBefore = await (await fetch(`${LOCAL}api/health`)).json();

/* ---------- 1. Public trust answer ---------- */

const res = await fetch(`${LOCAL}api/trust`);
assert.equal(res.status, 200, `GET /api/trust answered ${res.status} signed out`);
const data = await res.json();
assert.equal(data.ok, true);
assert.equal(data.version, '1');
assert.equal(data.updated, '2026-12-31');
assert.equal(data.vendorsTotal, 9, 'the trust page should count the 9 named outside services');
assert.equal(data.questions.length, 6, `a trust page needs six questions, got ${data.questions.length}`);
const questions = data.questions.map((q) => q.question);
assert.deepEqual(questions, [
  'Can we trust you with our data?',
  'Can you prove who did what?',
  'Will it stay up?',
  'Can we get our data out?',
  'Does it meet our rules?',
  'Will you support us?',
]);
for (const q of data.questions) {
  assert.ok(q.id && q.question && q.answer, 'a question is missing its id, question or answer');
  assert.ok(Array.isArray(q.points) && q.points.length >= 3, `${q.question} needs at least three facts`);
  assert.ok(Array.isArray(q.links) && q.links.length >= 2, `${q.question} needs evidence links`);
  for (const link of q.links) assert.match(link.href, /^#\/(security|dpa|vendors|dependencies|pci|gdpr|policies|encryption|location|status|access-review|audit|support)$/, `unexpected evidence link ${link.href}`);
}
const allText = JSON.stringify(data).toLowerCase();
for (const term of [
  'pbkdf2', 'aes-gcm', 'no card number reaches this app', '24 months', '24 hourly and 15 daily',
  'quickbooks online or xero', 'retention', 'erasure', 'openid connect', 'scim 2.0', 'custom roles',
  'two-factor', 'soc 2', 'penetration test', 'no saml', 'no hipaa', 'written policies',
  '24-hour telephone', 'signed uptime service level agreement',
]) {
  assert.ok(allText.includes(term), `the trust page does not cover "${term}"`);
}
for (const bad of ['SOC 2 certified', 'HIPAA compliant', 'GDPR compliant', 'PCI DSS certified', 'penetration tested']) {
  assert.ok(!allText.includes(bad.toLowerCase()), `the trust page claims "${bad}"`);
}
console.log('public API answers the six questions with evidence links and honest gaps');

/* ---------- 2. Plain text download ---------- */

const txtRes = await fetch(`${LOCAL}api/trust.txt`);
assert.equal(txtRes.status, 200, `GET /api/trust.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i);
assert.match(txtRes.headers.get('content-disposition') || '', /tiger-striped-trust-page-2026-12-31\.txt/);
const txt = await txtRes.text();
for (const term of ['TIGER STRIPED - TRUST PAGE', 'Can we trust you with our data?', 'Will it stay up?', 'Does it meet our rules?', 'No SOC 2', 'Where to read more']) {
  assert.ok(txt.toLowerCase().includes(term.toLowerCase()), `the text download is missing "${term}"`);
}
console.log('plain text download matches the page');

/* ---------- 3. Public page in Firefox, desktop and phone ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/trust`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#trust-questions [data-trust-question]', { timeout: 20_000 });
  await page.waitForFunction(() => document.querySelectorAll('#trust-questions [data-trust-question]').length === 6, null, { timeout: 20_000 });
  const pageText = await page.locator('#app').textContent();
  assert.ok(/Trust page/i.test(pageText), 'the page has no heading');
  assert.ok(/Can you prove who did what\?/i.test(pageText), 'the audit question is missing');
  assert.ok(/No SOC 2 report/i.test(pageText), 'the page does not state the SOC 2 gap');
  assert.ok(/No outside penetration test/i.test(pageText), 'the page does not state the penetration test gap');
  assert.ok(await page.locator('#trust-questions a[href="#/security"]').count(), 'the page has no Security link');
  assert.ok(await page.locator('#trust-questions a[href="#/dpa"]').count(), 'the page has no Data agreement link');
  assert.ok(await page.locator('#trust-questions a[href="#/vendors"]').count(), 'the page has no Vendor list link');
  assert.ok(await page.locator('#trust-questions a[href="#/encryption"]').count(), 'the page has no Encryption statement link');
  assert.ok(await page.locator('#trust-questions a[href="#/status"]').count(), 'the page has no Status link');
  assert.ok(await page.locator('a[href="/api/trust.txt"]').count(), 'the page has no text download link');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the trust page scrolls ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb956-trust-desktop.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the trust page scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb956-trust-phone.png' });

  console.log('public page shows six answers with evidence links and fits desktop and phone');

  for (const [route, selector] of [
    ['security', 'a[href="#/trust"]'],
    ['dpa', '#dpa-subprocessors'],
    ['vendors', '#vendors-list [data-vendor="freebuff-sites"]'],
    ['location', '#location-facts'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 20_000 });
    assert.ok(await page.locator('a[href="#/trust"]').count(), `the ${route} page has no link to the trust page`);
  }
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/trust"]').count(), 'the sign-in page has no link to the trust page');
  console.log('Security, Data agreement, Vendor list, Data location and sign-in link to the trust page');

  const dlPage = await context.newPage();
  await dlPage.goto(`${LOCAL}#/trust`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await dlPage.waitForSelector('#trust-download', { timeout: 20_000 });
  const [download] = await Promise.all([
    dlPage.waitForEvent('download', { timeout: 30_000 }),
    dlPage.locator('#trust-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-trust-page-2026-12-31.txt');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - TRUST PAGE') && dlText.includes('Does it meet our rules?'), 'the downloaded trust page is incomplete');
  await dlPage.close();
  console.log('plain text download carries the whole trust page');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
  const healthAfter = await (await fetch(`${LOCAL}api/health`)).json();
  assert.equal(healthAfter.rev, healthBefore.rev, 'reading the trust page should not change the office rev');
} finally {
  await browser.close();
  stop();
}
console.log('trust page passed: six questions, evidence links, honest gaps, download, linked, fits a phone, rev unchanged');
