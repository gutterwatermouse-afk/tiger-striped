// Encryption statement (E9): the public statement, the text download, the live
// sealing and off-site status, the gaps, links and phone fit.
//
//   source scripts/browser-env.sh
//   node scripts/test-encryption.mjs
//
// A pass means: a signed-out visitor reads the public statement and download;
// the live status is honest on an office with no server secret and on one with
// a server secret; no secret value appears in any answer; no false claim is
// made; reading does not move the office rev; the page fits desktop and phone;
// the download and links work; and the Security, Trust and questionnaire pages
// link to the statement.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3199;
const SEALED_PORT = 3200;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const SEALED = `http://127.0.0.1:${SEALED_PORT}/`;
const DIR_A = `/tmp/tsf-encryption-${process.pid}-a`;
const DIR_B = `/tmp/tsf-encryption-${process.pid}-b`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'EncryptionTest2026!';
const SECRET_VALUE = 'EncryptionStatementTestSecret-2027-01-01-abcdef';

const makeServer = (port, dir, extraEnv = {}) => spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(port),
    TSF_DATA_FILE: `${dir}/store.json`,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    TSF_SECRET_KEY: '',
    RESEND_API_KEY: '',
    ...extraEnv,
  },
  stdio: 'ignore',
});

const serverA = makeServer(PORT, DIR_A);
let serverB = null;
const stop = () => {
  for (const child of [serverA, serverB]) {
    try { if (child) child.kill('SIGTERM'); } catch {}
  }
  try { rmSync(DIR_A, { recursive: true, force: true }); } catch {}
  try { rmSync(DIR_B, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

const waitUp = async (base) => {
  for (let i = 0; i < 100; i += 1) {
    try { if ((await fetch(`${base}api/health`)).ok) return true; } catch {}
    await sleep(200);
  }
  return false;
};
assert.ok(await waitUp(LOCAL), 'local server A did not start');

const healthBefore = await (await fetch(`${LOCAL}api/health`)).json();
const revBefore = Number(healthBefore.rev) || 0;

/* ---------- 1. Public statement and text with no server secret ---------- */

const apiRes = await fetch(`${LOCAL}api/encryption`);
assert.equal(apiRes.status, 200, `GET /api/encryption answered ${apiRes.status} signed out`);
const pack = await apiRes.json();
assert.equal(pack.ok, true, 'the encryption statement did not say ok');
assert.equal(pack.version, '1', 'the encryption statement version is not 1');
assert.equal(pack.updated, '2027-01-01', `the encryption statement date is ${pack.updated}`);
assert.ok(/not a certificate/i.test(pack.statement || ''), 'the statement should say it is not a certificate');
assert.ok(Array.isArray(pack.sections) && pack.sections.length === 7, `expected 7 encryption sections, got ${pack.sections?.length}`);
assert.deepEqual(pack.sections.map((one) => one.id), ['transit', 'passwords', 'twofactor', 'host-rest', 'audit', 'backups', 'device-copy'], 'the seven encryption sections are not the expected ones');
for (const section of pack.sections) {
  assert.ok(section.title && section.who && section.what && section.detail, `encryption section ${section.id} is missing text`);
  assert.ok(section.status && section.status.label && section.status.tone, `encryption section ${section.id} is missing a status badge`);
  assert.ok(Array.isArray(section.limits) && section.limits.length >= 1, `encryption section ${section.id} needs its honest limits`);
}
const twoFactor = pack.sections.find((one) => one.id === 'twofactor');
assert.equal(twoFactor.status.id, 'open', 'without a server secret the two-factor section should show not in place');
assert.ok(/no server secret is set/i.test(twoFactor.detail), 'the two-factor section should say no server secret is set');
assert.equal(pack.live.twoFactorSealed, false, 'without a server secret twoFactorSealed should be false');
assert.equal(pack.live.offsiteConfigured, false, 'without off-site settings offsiteConfigured should be false');
assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(pack.live.checkedAt || ''), 'the live check should carry a time');
assert.equal(pack.summary.sections, 7, 'summary should count 7 sections');
assert.equal(pack.summary.twoFactorSealed, false, 'summary should say two-factor is not sealed');
assert.equal(pack.summary.offsiteConfigured, false, 'summary should say no off-site copy is connected');
assert.ok(Array.isArray(pack.keys) && pack.keys.length >= 4, 'the statement needs its key policy');
assert.ok(Array.isArray(pack.turnOn) && pack.turnOn.length >= 3, 'the statement needs the steps to turn sealing on');
assert.ok(/SECRET_KEY/.test(pack.turnOn.join(' ')), 'the steps should name SECRET_KEY');
assert.ok(Array.isArray(pack.gaps) && pack.gaps.length >= 7, `expected at least 7 gaps named, got ${pack.gaps?.length}`);
assert.ok(pack.gaps.some((gap) => /no server secret set/i.test(gap)), 'the gaps should name the missing server secret');
assert.ok(pack.gaps.some((gap) => /key rotation/i.test(gap)), 'the gaps should name key rotation');
assert.ok(pack.gaps.some((gap) => /customer-managed/i.test(gap)), 'the gaps should name customer-managed keys');
assert.ok(pack.gaps.some((gap) => /not encrypted by the app/i.test(gap)), 'the gaps should name the unencrypted device copy and local file');
assert.ok(pack.gaps.some((gap) => /chained for integrity, not encrypted/i.test(gap)), 'the gaps should say the audit trail is not encrypted');

const allText = JSON.stringify(pack).toLowerCase();
for (const bad of ['soc 2 certified', 'hipaa compliant', 'gdpr compliant', 'pci dss certified', 'military grade', 'unbreakable', 'end-to-end encrypted', 'bank-grade']) {
  assert.ok(!allText.includes(bad), `the statement claims "${bad}"`);
}
assert.ok(!/TSF_SECRET_KEY\s*=\s*\S{8,}/.test(allText), 'the statement should not show a secret value');
assert.ok(!/OFFSITE_BACKUP_APP_KEY\s*=\s*\S{8,}/.test(allText), 'the statement should not show an off-site key value');

const txtRes = await fetch(`${LOCAL}api/encryption.txt`);
assert.equal(txtRes.status, 200, `GET /api/encryption.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i, 'the encryption download is not plain text');
assert.match(txtRes.headers.get('content-disposition') || '', /attachment; filename="tiger-striped-encryption-statement-2027-01-01\.txt"/, 'the encryption download has no file name');
const txt = await txtRes.text();
assert.ok(txt.includes('TIGER STRIPED - ENCRYPTION STATEMENT'), 'the encryption text has no heading');
for (const title of ['DATA IN TRANSIT', 'PASSWORDS', 'TWO-FACTOR SECRETS', 'STORED RECORDS, FILES AND PHOTOS', 'AUDIT TRAIL', 'BACKUPS AND OFF-SITE COPIES', 'OFFLINE COPY ON A PHONE OR COMPUTER', 'KEY POLICY', 'GAPS NAMED PLAINLY']) {
  assert.ok(txt.includes(title), `the encryption text is missing ${title}`);
}
assert.ok(txt.includes('NOT sealed'), 'the encryption text should say two-factor is not sealed without a key');
assert.ok(txt.includes('no off-site store is connected'), 'the encryption text should say no off-site store is connected');
assert.ok(txt.includes('PBKDF2-SHA256') && txt.includes('AES-GCM'), 'the encryption text should name the methods');
assert.ok(txt.includes('not a certificate'), 'the encryption text should say it is not a certificate');

const healthAfterRead = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterRead.rev) || 0, revBefore, 'reading the encryption statement should not change the office rev');
console.log('public encryption statement and download are honest with no server secret, name 7 areas and 8 gaps, and move no company record');

/* ---------- 2. A server with a secret reports sealed and never leaks the value ---------- */

serverB = makeServer(SEALED_PORT, DIR_B, { TSF_SECRET_KEY: SECRET_VALUE });
assert.ok(await waitUp(SEALED), 'local server B did not start');
const sealedRes = await fetch(`${SEALED}api/encryption`);
assert.equal(sealedRes.status, 200, `sealed GET /api/encryption answered ${sealedRes.status}`);
const sealedPack = await sealedRes.json();
assert.equal(sealedPack.live.twoFactorSealed, true, 'with a server secret twoFactorSealed should be true');
assert.equal(sealedPack.summary.twoFactorSealed, true, 'summary should say two-factor is sealed with a server secret');
const sealedSection = sealedPack.sections.find((one) => one.id === 'twofactor');
assert.equal(sealedSection.status.id, 'done', 'with a server secret the two-factor section should show in place');
assert.ok(/sealed/.test(sealedSection.status.label) && /sealed/.test(sealedSection.detail), 'the sealed section should say sealed');
assert.ok(sealedPack.gaps.some((gap) => /before the server secret was added/i.test(gap)), 'the sealed gaps should name old plain-text secrets');
assert.ok(!JSON.stringify(sealedPack).includes(SECRET_VALUE), 'the public JSON must never contain the server secret value');
const sealedTxt = await (await fetch(`${SEALED}api/encryption.txt`)).text();
assert.ok(sealedTxt.includes('sealed with AES-GCM under the server secret'), 'the sealed text should report sealing on');
assert.ok(!sealedTxt.includes(SECRET_VALUE), 'the public text must never contain the server secret value');
console.log('a server with a secret reports two-factor sealed and never returns the secret value');

/* ---------- 3. The page, download and links on a real browser ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 1100 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/encryption`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#encryption-sections [data-encryption-section="twofactor"]', { timeout: 20000 });
  assert.equal(await page.locator('#encryption-sections [data-encryption-section]').count(), 7, 'the public page should show seven sections');
  const pageText = await page.locator('#app').innerText();
  assert.ok(/ENCRYPTION STATEMENT/i.test(pageText), 'the public page needs its heading');
  assert.ok(/HTTPS/.test(pageText) && /PBKDF2-SHA256/.test(pageText) && /AES-GCM/.test(pageText), 'the public page should name the methods');
  assert.ok(/not a certificate/i.test(pageText), 'the public page should say it is not a certificate');
  assert.ok(/Not sealed yet/i.test(await page.locator('#encryption-summary').innerText()), 'the summary should show Not sealed yet without a server key');
  const liveBox = await page.locator('#encryption-live').innerText();
  assert.ok(/not sealed/i.test(liveBox) && /no off-site store is connected/i.test(liveBox), 'the live check should say not sealed and no off-site store');
  assert.ok(/No server secret set/.test(pageText), 'the page should show the key step');
  const gapCount = await page.locator('#encryption-gaps [data-encryption-gap]').count();
  assert.ok(gapCount >= 7, `the page should list the gaps, got ${gapCount}`);
  assert.equal(await page.locator('#encryption-download').getAttribute('href'), '/api/encryption.txt', 'the download button should point at the text file');
  assert.ok(await page.locator('a[href="#/security"]').count() && await page.locator('a[href="#/trust"]').count() && await page.locator('a[href="#/change-log"]').count(), 'the page should link Security, Trust and Change log');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the encryption page scrolls ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb970-encryption-desktop.png' });

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }),
    page.locator('#encryption-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-encryption-statement-2027-01-01.txt', 'the download file name is wrong');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - ENCRYPTION STATEMENT') && dlText.includes('GAPS NAMED PLAINLY'), 'the downloaded statement is incomplete');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the encryption page scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb970-encryption-phone.png' });
  await page.setViewportSize({ width: 1280, height: 1000 });

  for (const [route, selector] of [
    ['security', '#security-encryption-link'],
    ['trust', '#trust-questions [data-trust-question]'],
    ['questionnaire', '#questionnaire-sections [data-questionnaire-question]'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 20000 });
    assert.ok(await page.locator('a[href="#/encryption"]').count(), `the ${route} page has no link to the encryption statement`);
  }
  assert.equal(errors.length, 0, `the encryption page reported errors: ${errors.join(' | ')}`);
  console.log('the page shows seven areas, live status, key policy, steps, gaps and download, fits desktop and phone, and is linked from Security, Trust and the questionnaire');
} finally {
  await browser.close();
}
const healthAfter = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfter.rev) || 0, revBefore, 'the whole encryption check should not change the office rev');
console.log('encryption statement passed');
stop();
