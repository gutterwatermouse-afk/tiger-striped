// Data location note (B7).
//
//   source scripts/browser-env.sh
//   node scripts/test-location.mjs
//
// A pass means: a signed-out visitor can read the note, it is marked as a draft
// with two decisions still open (storage country and governing law), it names
// only the platforms this build uses (Freebuff Sites / Cloudflare: D1, R2,
// Realtime), it does not claim a data country it has not confirmed, the dated
// plain text download works, the page is linked from the Data agreement,
// Security and sign-in pages, and it fits a phone without scrolling sideways.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3256;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-location-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com', TSF_OWNER_PASSWORD: 'LocationTest2026!', RESEND_API_KEY: '' },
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

const apiRes = await fetch(`${LOCAL}api/location`);
assert.equal(apiRes.status, 200, `GET /api/location answered ${apiRes.status} signed out`);
const api = await apiRes.json();
assert.equal(api.ok, true);
assert.match(api.status, /draft/i, 'the note is not marked as a draft');
assert.match(api.status, /to be decided/i, 'the note does not say decisions are open');
assert.equal(api.version, 'Draft 1');
assert.equal(api.updated, '2026-12-29');
assert.ok(Array.isArray(api.facts) && api.facts.length >= 6, 'the note needs its platform facts');
assert.ok(Array.isArray(api.sections) && api.sections.length >= 6, 'the note needs its full set of parts');
assert.ok(Array.isArray(api.decisions) && api.decisions.length === 2, 'the note needs exactly two open decisions');

const allText = JSON.stringify(api).replace(/\\n/g, ' ').toLowerCase();
for (const term of ['freebuff sites / cloudflare', 'cloudflare d1', 'cloudflare r2', 'cloudflare realtime', '24 hourly', '15 daily', 'no setting', 'to decide', 'governing law', 'not legal advice', 'subprocessor', 'card numbers never reach']) {
  assert.ok(allText.includes(term), `the note does not cover "${term}"`);
}
for (const bad of ['sentry', 'sendgrid', 'mailgun', 'mailchimp', 'google analytics', 'aws', 'azure', 'sk_live', 're_']) {
  assert.ok(!allText.includes(bad), `the note names ${bad}, which this build does not use`);
}
// It must not claim a country or region that no one has confirmed.
assert.ok(!/(hosted|stored|sits|located|resides)\s+in\s+(canada|the united states|the us|usa|america|europe|the eu|germany|britain)/i.test(allText), 'the note claims a data country that has not been decided');
assert.ok(!/data residency (is )?guaranteed/i.test(allText), 'the note claims a residency guarantee');

for (const fact of api.facts) {
  assert.ok(fact.id && fact.label && fact.value && fact.note, `fact ${fact.id || '?'} is missing a field`);
}
const decisionIds = api.decisions.map((d) => d.id).sort();
assert.deepEqual(decisionIds, ['governing-law', 'storage-country'], 'the open decisions are not the storage country and governing law');
for (const decision of api.decisions) {
  assert.match(decision.status, /decide/i, `decision ${decision.id} is not marked to decide`);
  assert.ok(decision.question && decision.note, `decision ${decision.id} is missing its question or note`);
}

// The agreement points at this note.
const dpa = await (await fetch(`${LOCAL}api/dpa`)).json();
assert.ok(JSON.stringify(dpa).includes('Data location note'), 'the data agreement does not mention the data location note');
console.log('public API returns the draft note, platform facts and two open decisions');

/* ---------- 2. Dated plain text download ---------- */

const txtRes = await fetch(`${LOCAL}api/location.txt`);
assert.equal(txtRes.status, 200, `GET /api/location.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i);
assert.match(txtRes.headers.get('content-disposition') || '', /tiger-striped-data-location-2026-12-29\.txt/);
const txt = await txtRes.text();
for (const term of ['TIGER STRIPED - DATA LOCATION NOTE', 'Status: Draft data location note', 'WHERE THE DATA SITS', 'Freebuff Sites / Cloudflare', 'Cloudflare D1 database', 'Cloudflare R2 file store', 'Cloudflare Realtime', 'DECISIONS STILL OPEN', 'Storage country or region: [to decide]', 'Governing law: [to decide]']) {
  assert.ok(txt.includes(term), `the text download is missing "${term}"`);
}
console.log('dated plain text download carries the same note');

/* ---------- 3. The office still answers (reading the note wrote nothing) ---------- */

const health = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(health.ok, true);

/* ---------- 4. The page in Firefox ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  // The data agreement links to the data location note.
  await page.goto(`${LOCAL}#/dpa`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#dpa-subprocessors', { timeout: 20_000 });
  const dpaLink = page.locator('a[href="#/location"]');
  assert.ok(await dpaLink.count(), 'the data agreement page has no link to the data location note');
  await dpaLink.first().click();
  await page.waitForFunction(() => location.hash === '#/location', null, { timeout: 15_000 });
  await page.waitForSelector('#location-page', { timeout: 20_000 });
  await page.waitForSelector('#location-facts', { timeout: 20_000 });
  await page.waitForSelector('#location-decisions', { timeout: 20_000 });
  await page.waitForTimeout(400);

  const text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  const lower = text.toLowerCase();
  assert.ok(/Data location/i.test(text), 'the page has no heading');
  assert.ok(lower.includes('draft: two decisions are still open'), 'the draft warning is not shown');
  assert.ok(lower.includes('not legal advice'), 'the page does not say it is not legal advice');
  for (const fact of ['Cloudflare D1 database', 'Cloudflare R2 file store', 'Cloudflare Realtime', 'Freebuff Sites / Cloudflare', '24 hourly and 15 daily copies']) {
    assert.ok(lower.includes(fact.toLowerCase()), `the page does not name ${fact}`);
  }
  assert.ok(lower.includes('no setting in this build') && lower.includes('pins a country or region'), 'the page does not say no region is pinned');
  assert.ok(lower.includes('to decide'), 'the open decisions are not shown');
  assert.equal(await page.locator('#location-decisions tbody tr').count(), 2, 'the open decisions table should have two rows');
  assert.equal(await page.locator('#location-download').getAttribute('href'), '/api/location.txt');

  const fetched = await page.evaluate(async () => {
    const res = await fetch('/api/location.txt');
    return { ok: res.ok, status: res.status, text: await res.text() };
  });
  assert.equal(fetched.status, 200, 'the download link does not answer 200 from the page');
  assert.ok(fetched.text.includes('TIGER STRIPED - DATA LOCATION NOTE'), 'the page download has the wrong content');
  console.log('Firefox: public page shows the draft, platform facts, open decisions and download');

  // Sign-in page links to it too.
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/location"]').count(), 'the sign-in page has no data location link');

  // Security page links to it too.
  await page.goto(`${LOCAL}#/security`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .page-head', { timeout: 20_000 });
  await page.waitForTimeout(400);
  assert.ok(await page.locator('a[href="#/location"]').count(), 'the Security page has no data location link');
  console.log('sign-in and Security pages link to the data location note');

  // Phone fit, no sideways scroll.
  await page.goto(`${LOCAL}#/location`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#location-decisions', { timeout: 20_000 });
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
console.log('data location note passed: public draft, platform facts, two open decisions, dated download, linked, fits a phone');
