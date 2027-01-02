// Security questionnaire pack (F2).
//
//   source scripts/browser-env.sh
//   node scripts/test-questionnaire.mjs
//
// A pass means: a signed-out visitor reads 100 questions in 10 sections, every
// answer has evidence and honest gaps are marked, CSV and text downloads match,
// the page is linked from Trust, Security, DPA, Vendors and sign-in, it fits a
// phone without sideways scroll, and reading it changes no company record.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3273;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-questionnaire-${process.pid}.json`;

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com', TSF_OWNER_PASSWORD: 'QuestionnaireTest2026!', RESEND_API_KEY: '' },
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

/* ---------- 1. Public questionnaire answer ---------- */

const res = await fetch(`${LOCAL}api/questionnaire`);
assert.equal(res.status, 200, `GET /api/questionnaire answered ${res.status} signed out`);
const data = await res.json();
assert.equal(data.ok, true);
assert.equal(data.version, '1');
assert.equal(data.updated, '2026-12-31');
assert.equal(data.questions.length, 100, `the questionnaire needs 100 questions, got ${data.questions.length}`);
assert.equal(data.sections.length, 10, `the questionnaire needs 10 sections, got ${data.sections.length}`);
assert.equal(data.summary.total, 100);
assert.equal(data.summary.sections, 10);
assert.ok(data.summary.gaps >= 20, `expected real gaps named, got ${data.summary.gaps}`);
const ids = new Set();
for (const one of data.questions) {
  assert.ok(one.id && one.question && one.answer, 'a question is missing its id, question or answer');
  assert.ok(!ids.has(one.id), `duplicate question id ${one.id}`);
  ids.add(one.id);
  assert.ok(data.sections.some((section) => section.id === one.section), `unknown section ${one.section}`);
  assert.ok(Array.isArray(one.evidence) && one.evidence.length >= 1, `${one.id} needs at least one evidence link`);
  for (const link of one.evidence) assert.match(link.href, /^#\/(trust|security|dpa|vendors|dependencies|pci|gdpr|policies|encryption|location|status|support|privacy|audit|access-review|roles|erasure)$/, `unexpected evidence link ${link.href}`);
  assert.equal(typeof one.gap, 'boolean', `${one.id} gap flag must be true or false`);
}
for (const section of data.sections) {
  assert.equal(section.count, 10, `section ${section.id} should have 10 questions, got ${section.count}`);
}
const allText = JSON.stringify(data).toLowerCase();
for (const term of [
  'soc 2', 'penetration test', 'pbkdf2', 'totp', 'openid connect', 'scim 2.0', 'custom roles',
  '24 months', '24 hourly and 15 daily', 'without undue delay', '30 days notice',
  'aes-256-gcm', 'off-site backup', 'erasure', 'not legal advice',
]) {
  assert.ok(allText.includes(term), `the questionnaire does not cover "${term}"`);
}
for (const bad of ['SOC 2 certified', 'HIPAA compliant', 'GDPR compliant', 'PCI DSS certified', 'penetration tested']) {
  assert.ok(!allText.includes(bad.toLowerCase()), `the questionnaire claims "${bad}"`);
}
console.log('public API answers 100 questions in 10 sections with evidence links and honest gaps');

/* ---------- 2. Text and CSV downloads ---------- */

const txtRes = await fetch(`${LOCAL}api/questionnaire.txt`);
assert.equal(txtRes.status, 200, `GET /api/questionnaire.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i);
assert.match(txtRes.headers.get('content-disposition') || '', /tiger-striped-security-questionnaire-2026-12-31\.txt/);
const txt = await txtRes.text();
for (const term of ['TIGER STRIPED - SECURITY QUESTIONNAIRE PACK', 'Questions: 100', 'Q001.', 'Q100.', '[GAP]', 'COMPANY AND COMPLIANCE', 'DEVELOPMENT, SUPPORT AND CONTRACTS']) {
  assert.ok(txt.includes(term), `the text download is missing "${term}"`);
}
assert.equal((txt.match(/^Q\d{3}\./gm) || []).length, 100, 'the text download should carry 100 numbered questions');

const csvRes = await fetch(`${LOCAL}api/questionnaire.csv`);
assert.equal(csvRes.status, 200, `GET /api/questionnaire.csv answered ${csvRes.status}`);
assert.match(csvRes.headers.get('content-type') || '', /text\/csv/i);
assert.match(csvRes.headers.get('content-disposition') || '', /tiger-striped-security-questionnaire-2026-12-31\.csv/);
const csv = await csvRes.text();
const csvLines = csv.trim().split('\n');
assert.equal(csvLines.length, 101, `CSV should have header plus 100 rows, got ${csvLines.length}`);
assert.ok(csvLines[0].startsWith('"id","section","section_title","question","answer","status","evidence"'), 'CSV header is wrong');
assert.ok(csv.includes('"Q001"') && csv.includes('"Q100"'), 'CSV misses questions');
console.log('text and CSV downloads match the 100-question pack');

/* ---------- 3. Public page in Firefox, desktop and phone ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/questionnaire`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#questionnaire-sections [data-questionnaire-question]', { timeout: 20_000 });
  await page.waitForFunction(() => document.querySelectorAll('#questionnaire-sections [data-questionnaire-question]').length === 100, null, { timeout: 20_000 });
  const rows = await page.locator('#questionnaire-sections [data-questionnaire-question]').count();
  const sections = await page.locator('#questionnaire-sections [data-questionnaire-section]').count();
  const gaps = await page.locator('#questionnaire-sections [data-questionnaire-question] .badge').filter({ hasText: /gap named/i }).count();
  assert.equal(rows, 100, `expected 100 question rows, got ${rows}`);
  assert.equal(sections, 10, `expected 10 sections, got ${sections}`);
  assert.ok(gaps >= 20, `expected gap badges on the page, got ${gaps}`);
  const pageText = await page.locator('#app').innerText();
  assert.ok(/Security questionnaire/i.test(pageText), 'the page has no heading');
  assert.ok(/Q001/.test(pageText) && /Q100/.test(pageText), 'the page misses first or last question');
  assert.ok(/NO SOC 2 REPORT/i.test(pageText), 'the page does not state the SOC 2 gap');
  assert.ok(/NO OUTSIDE PENETRATION TEST/i.test(pageText), 'the page does not state the penetration test gap');
  assert.ok(await page.locator('#questionnaire-csv').count(), 'the page has no CSV download');
  assert.ok(await page.locator('#questionnaire-txt').count(), 'the page has no text download');
  assert.ok(await page.locator('#questionnaire-links a[href="#/trust"]').count(), 'the page has no Trust link');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the questionnaire page scrolls ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb957-questionnaire-desktop.png', fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the questionnaire page scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb957-questionnaire-phone.png', fullPage: false });
  console.log('public page shows 100 questions in 10 sections with gaps and fits desktop and phone');

  for (const [route, selector] of [
    ['trust', '#trust-questions [data-trust-question]'],
    ['security', 'a[href="#/questionnaire"]'],
    ['dpa', '#dpa-subprocessors'],
    ['vendors', '#vendors-list [data-vendor="freebuff-sites"]'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 20_000 });
    assert.ok(await page.locator('a[href="#/questionnaire"]').count(), `the ${route} page has no link to the questionnaire`);
  }
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/questionnaire"]').count(), 'the sign-in page has no link to the questionnaire');
  console.log('Trust, Security, Data agreement, Vendor list and sign-in link to the questionnaire');

  const dlPage = await context.newPage();
  await dlPage.goto(`${LOCAL}#/questionnaire`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await dlPage.waitForSelector('#questionnaire-csv', { timeout: 20_000 });
  const [download] = await Promise.all([
    dlPage.waitForEvent('download', { timeout: 30_000 }),
    dlPage.locator('#questionnaire-csv').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-security-questionnaire-2026-12-31.csv');
  const dlCsv = readFileSync(await download.path(), 'utf8');
  assert.ok(dlCsv.includes('"Q001"') && dlCsv.includes('"Q100"'), 'the downloaded CSV is incomplete');
  await dlPage.close();
  console.log('CSV download carries the whole questionnaire');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
  const healthAfter = await (await fetch(`${LOCAL}api/health`)).json();
  assert.equal(healthAfter.rev, healthBefore.rev, 'reading the questionnaire should not change the office rev');
} finally {
  await browser.close();
  stop();
}
console.log('questionnaire passed: 100 questions, 10 sections, evidence links, honest gaps, CSV and text downloads, linked, fits a phone, rev unchanged');
