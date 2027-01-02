// Written policies (E3) and the HIPAA decision (E13): six short policies with
// the owner's yearly signature, the recorded HIPAA decision, the public page
// and the plain-text download.
//
//   source scripts/browser-env.sh
//   node scripts/test-policies.mjs
//
// A pass means: the public policies and text download work signed out and read
// no customer record; policy signatures and the HIPAA decision are
// administrator only; bad input is refused with a plain reason; signing a
// policy shows on the public page, is written into the audit trail, replaces
// that policy's earlier signature and does not move the office rev; a device
// save cannot wipe signatures or the decision; the public page and admin forms
// fit desktop and phone; and the page signs a policy and records the decision
// from the UI.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3198;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-policies-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'PoliciesTest2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

let ready = false;
for (let i = 0; i < 80 && !ready; i += 1) {
  try { ready = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!ready) await sleep(250);
}
assert.ok(ready, 'local server did not start');

const healthBefore = await (await fetch(`${LOCAL}api/health`)).json();
const revBefore = Number(healthBefore.rev) || 0;

/* ---------- 1. Public policies and text are read-only and honest ---------- */

const apiRes = await fetch(`${LOCAL}api/policies`);
assert.equal(apiRes.status, 200, `GET /api/policies answered ${apiRes.status} signed out`);
const pack = await apiRes.json();
assert.equal(pack.ok, true, 'the policies did not say ok');
assert.equal(pack.version, '1', 'the policies version is not 1');
assert.equal(pack.updated, '2027-01-01', `the policies updated date is ${pack.updated}`);
assert.ok(Number(pack.currentYear) >= 2027, 'the policies have no current year');
assert.equal(pack.policies.length, 6, `expected 6 policies, got ${pack.policies.length}`);
assert.deepEqual(pack.policies.map((one) => one.id), ['security', 'access', 'backup', 'incident', 'vendor', 'device'], 'the six policies are not the expected ones');
for (const policy of pack.policies) {
  assert.ok(policy.title && policy.purpose, `policy ${policy.id} is missing its title or purpose`);
  assert.ok(Array.isArray(policy.rules) && policy.rules.length >= 5, `policy ${policy.id} needs at least five rules`);
  assert.ok(Array.isArray(policy.limits) && policy.limits.length >= 1, `policy ${policy.id} needs its honest limits`);
  assert.equal(policy.signoff, null, `a fresh office should have no signature for ${policy.id}`);
}
assert.equal(pack.summary.total, 6, 'summary total should be 6');
assert.equal(pack.summary.signed, 0, 'a fresh office should have no signed policies');
assert.equal(pack.summary.unsigned, 6, 'a fresh office should have six unsigned policies');
assert.equal(pack.summary.hipaaDecided, false, 'a fresh office should have no HIPAA decision recorded');
assert.equal(pack.hipaa.decision, 'no', 'the HIPAA decision should be no health information');
assert.equal(pack.hipaa.recorded, false, 'a fresh office should have no HIPAA decision record');
assert.equal(pack.hipaa.state.id, 'open', 'the HIPAA decision should start open');
assert.ok(/does not hold health information/i.test(pack.hipaa.statement), 'the HIPAA decision should say no health information is held');
assert.ok(/HIPAA-ready paid host/i.test(pack.hipaa.ifChanged), 'the HIPAA decision should say what would have to change first');
const allText = JSON.stringify(pack);
for (const bad of ['SOC 2 certified', 'HIPAA compliant', 'GDPR compliant', 'PIPEDA certified', 'PCI DSS certified']) {
  assert.ok(!allText.toLowerCase().includes(bad.toLowerCase()), `the policies claim "${bad}"`);
}
assert.ok(/not legal advice/i.test(allText), 'the policies should say they are not legal advice');

const txtRes = await fetch(`${LOCAL}api/policies.txt`);
assert.equal(txtRes.status, 200, `GET /api/policies.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i, 'the policies download is not plain text');
assert.match(txtRes.headers.get('content-disposition') || '', /attachment; filename="tiger-striped-written-policies-2027-01-01\.txt"/, 'the policies download has no file name');
const txt = await txtRes.text();
assert.ok(txt.includes('TIGER STRIPED - WRITTEN POLICIES AND HIPAA DECISION'), 'the policies text has no heading');
for (const title of ['INFORMATION SECURITY POLICY', 'ACCESS CONTROL POLICY', 'BACKUP AND RECOVERY POLICY', 'INCIDENT RESPONSE POLICY', 'VENDOR MANAGEMENT POLICY', 'STAFF DEVICE POLICY']) {
  assert.ok(txt.includes(title), `the policies text is missing ${title}`);
}
assert.ok(txt.includes('HIPAA DECISION') && txt.includes('does not hold health information'), 'the policies text should carry the HIPAA decision');
assert.ok(/not signed for 2027 yet/i.test(txt), 'the policies text should show the current year unsigned');
assert.ok(txt.includes('Decision: not recorded in the office yet'), 'the policies text should show the HIPAA decision not recorded');
assert.ok(txt.includes('not legal advice'), 'the policies text should say it is not legal advice');

const healthAfterRead = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterRead.rev) || 0, revBefore, 'reading the policies should not change the office rev');
console.log('public written policies and text download answer with six policies, the HIPAA decision and no false claims');

/* ---------- 2. Signing and the decision are administrator only and validated ---------- */

for (const [path, body] of [
  ['policies/sign', { policyId: 'security', year: 2027, signedBy: 'Owner', note: '', confirmed: true }],
  ['policies/hipaa', { decision: 'no', signedBy: 'Owner', note: '', confirmed: true }],
]) {
  const res = await fetch(`${LOCAL}api/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, 403, `a signed-out POST /api/${path} was answered ${res.status}, not refused`);
}

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
assert.ok(cookie.includes('='), 'the sign-in left no session cookie');
const post = (path, body) => fetch(`${LOCAL}api/${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify(body),
});

for (const [path, body, why] of [
  ['policies/sign', { policyId: 'nope', year: 2027, signedBy: 'Owner', confirmed: true }, 'unknown policy'],
  ['policies/sign', { policyId: 'security', year: 1800, signedBy: 'Owner', confirmed: true }, 'bad year'],
  ['policies/sign', { policyId: 'security', year: 2027, signedBy: '', confirmed: true }, 'missing name'],
  ['policies/sign', { policyId: 'security', year: 2027, signedBy: 'Owner', confirmed: false }, 'unconfirmed box'],
  ['policies/hipaa', { decision: 'yes', signedBy: 'Owner', confirmed: true }, 'yes decision'],
  ['policies/hipaa', { decision: 'no', signedBy: '', confirmed: true }, 'missing name'],
  ['policies/hipaa', { decision: 'no', signedBy: 'Owner', confirmed: false }, 'unconfirmed box'],
]) {
  const res = await post(path, body);
  assert.equal(res.status, 400, `${why} should be refused with 400, answered ${res.status}`);
  const out = await res.json();
  assert.equal(out.ok, false, `${why} should not say ok`);
  assert.ok(out.error && out.error.length > 8, `${why} should give a plain reason`);
}
console.log('signed-out records are refused and bad input is refused with a plain reason');

/* ---------- 3. The owner signs policies and records the decision; audit; device save ---------- */

const signRes = await post('policies/sign', { policyId: 'security', year: 2027, signedBy: 'Owner', note: 'Annual review', confirmed: true });
assert.equal(signRes.status, 200, `owner policy signature answered ${signRes.status}`);
const signed = await signRes.json();
assert.equal(signed.ok, true);
const sec = signed.policies.find((one) => one.id === 'security');
assert.equal(sec.signoff.year, 2027, 'the signed year should be 2027');
assert.equal(sec.signoff.signedBy, 'Owner', 'the signature should keep the typed name');
assert.equal(sec.signoff.byEmail, OWNER, 'the signature should keep the signed-in account');
assert.equal(sec.signoff.byRole, 'admin', 'the signature should keep the role');
assert.equal(sec.signoff.note, 'Annual review', 'the signature should keep the review note');
assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(sec.signoff.at || ''), 'the signature should carry an office time');
assert.equal(sec.state.id, 'signed', 'the policy should now show signed');
assert.equal(signed.summary.signed, 1, 'there should be one signed policy for the current year');

const otherYear = await post('policies/sign', { policyId: 'access', year: 2026, signedBy: 'Owner', note: '', confirmed: true });
assert.equal(otherYear.status, 200, `signing another policy answered ${otherYear.status}`);
const two = await otherYear.json();
const acc = two.policies.find((one) => one.id === 'access');
assert.equal(acc.signoff.year, 2026, 'the access policy should keep its 2026 signature');
assert.equal(acc.state.id, 'stale', 'a signature from an earlier year should show as due for review');
assert.equal(two.summary.signed, 1, 'an earlier year should not count as signed for this year');

const resign = await post('policies/sign', { policyId: 'security', year: 2027, signedBy: 'Owner', note: 'Annual review updated', confirmed: true });
assert.equal(resign.status, 200, `signing the same policy again answered ${resign.status}`);
const replaced = await resign.json();
assert.equal(replaced.policies.find((one) => one.id === 'security').signoff.note, 'Annual review updated', 're-signing should replace that policy signature');
assert.equal(replaced.summary.signed, 1, 're-signing should not add a second signed policy');

const hipaaRes = await post('policies/hipaa', { decision: 'no', signedBy: 'Owner', note: 'Trades office, no health data', confirmed: true });
assert.equal(hipaaRes.status, 200, `HIPAA decision answered ${hipaaRes.status}`);
const hipaa = await hipaaRes.json();
assert.equal(hipaa.ok, true);
assert.equal(hipaa.hipaa.recorded, true, 'the HIPAA decision should be recorded');
assert.equal(hipaa.hipaa.record.decision, 'no', 'the recorded decision should be no health information');
assert.equal(hipaa.hipaa.record.signedBy, 'Owner', 'the record should keep the typed name');
assert.equal(hipaa.hipaa.record.byEmail, OWNER, 'the record should keep the signed-in account');
assert.equal(hipaa.hipaa.record.note, 'Trades office, no health data', 'the record should keep the note');
assert.equal(hipaa.hipaa.state.id, 'decided', 'the decision should now show recorded');

const pub = await (await fetch(`${LOCAL}api/policies`)).json();
assert.equal(pub.policies.find((one) => one.id === 'security').signoff.signedBy, 'Owner', 'the public page should show who signed the security policy');
assert.equal(pub.hipaa.record.signedBy, 'Owner', 'the public page should show who recorded the HIPAA decision');
const pubText = await (await fetch(`${LOCAL}api/policies.txt`)).text();
assert.ok(pubText.includes('Signed: 2027 by Owner') && pubText.includes('Annual review updated'), 'the text download should show the policy signature');
assert.ok(pubText.includes('Recorded: No health information held by Owner'), 'the text download should show the recorded decision');

const auditRes = await fetch(`${LOCAL}api/audit/trail`, { headers: { cookie } });
assert.equal(auditRes.status, 200, `GET /api/audit/trail answered ${auditRes.status}`);
const auditText = await auditRes.text();
assert.ok(auditText.includes('Policy signed') && auditText.includes('Information security policy'), 'the policy signature should write an audit line');
assert.ok(auditText.includes('Year 2027') && auditText.includes('signed by Owner'), 'the audit line should name the year and signer');
assert.ok(auditText.includes('HIPAA decision recorded') && auditText.includes('No health information held'), 'the HIPAA decision should write an audit line');

const healthAfterSign = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterSign.rev) || 0, revBefore, 'recording signatures and the decision should not change the office rev');

const stateRes = await fetch(`${LOCAL}api/state`, { headers: { cookie } });
assert.equal(stateRes.status, 200, `GET /api/state answered ${stateRes.status}`);
const state = await stateRes.json();
const workspace = state.data && typeof state.data === 'object' ? state.data : {};
delete workspace.policySignoffs;
delete workspace.hipaaDecision;
const put = await fetch(`${LOCAL}api/state`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ data: workspace, baseRev: state.rev }),
});
assert.equal(put.status, 200, `the device save answered ${put.status}`);
const kept = await (await fetch(`${LOCAL}api/policies`)).json();
assert.equal(kept.policies.find((one) => one.id === 'security').signoff.note, 'Annual review updated', 'a device save should not wipe policy signatures');
assert.equal(kept.policies.find((one) => one.id === 'access').signoff.year, 2026, 'a device save should keep the other policy signature');
assert.equal(kept.hipaa.recorded, true, 'a device save should not wipe the HIPAA decision');
assert.equal(kept.hipaa.record.note, 'Trades office, no health data', 'a device save should keep the recorded decision note');
const healthAfterSave = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterSave.rev) || 0, revBefore, 'a device save that changes no office record should keep the same rev');
console.log('policy signatures and the HIPAA decision are stored, replaced, audited, keep the rev and survive a device save');

/* ---------- 4. Public page in Firefox, desktop and phone ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/policies`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#policies-list [data-policy="device"]', { timeout: 20_000 });
  assert.equal(await page.locator('#policies-list [data-policy]').count(), 6, 'the page should show six policies');
  assert.ok(await page.locator('[data-policy-rule]').count() >= 30, 'the page should show every policy rule');
  const pageText = await page.locator('#app').innerText();
  assert.ok(/Written policies and HIPAA decision/i.test(pageText), 'the page has no heading');
  assert.ok(/Signed for 2027/i.test(pageText) && /Annual review updated/i.test(pageText), 'the page should show the signed security policy');
  assert.ok(/Last signed for 2026/i.test(pageText), 'the page should show the earlier-year access signature');
  assert.ok(/Decision recorded/i.test(pageText) && /Trades office, no health data/i.test(pageText), 'the page should show the recorded HIPAA decision');
  assert.ok(/does not hold health information/i.test(pageText), 'the page should state the HIPAA decision');
  assert.equal(await page.locator('#policy-sign-card').count(), 0, 'a signed-out visitor should not see the policy sign card');
  assert.equal(await page.locator('#hipaa-record-card').count(), 0, 'a signed-out visitor should not see the HIPAA record form');
  assert.ok(await page.locator('a[href="#/security"]').count(), 'the page has no Security link');
  assert.ok(await page.locator('a[href="#/gdpr"]').count(), 'the page has no GDPR link');
  assert.ok(await page.locator('a[href="#/pci"]').count(), 'the page has no PCI link');
  assert.ok(await page.locator('a[href="/api/policies.txt"]').count(), 'the page has no text download link');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the policies page scrolls ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb968-policies-desktop.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the policies page scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb968-policies-phone.png' });
  await page.setViewportSize({ width: 1200, height: 900 });

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('#policies-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-written-policies-2027-01-01.txt');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - WRITTEN POLICIES AND HIPAA DECISION') && dlText.includes('Signed: 2027 by Owner'), 'the downloaded policies are incomplete');
  console.log('public policies page fits desktop and phone, and the download works');

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });
  await page.goto(`${LOCAL}#/policies`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#policy-sign-card', { timeout: 20_000 });
  await page.selectOption('#policy-sign-policy', 'backup');
  await page.fill('#policy-sign-year', '2025');
  await page.fill('#policy-sign-name', 'Owner');
  await page.fill('#policy-sign-note', 'Signed from the page');
  await page.locator('#policy-sign-confirm').check();
  await page.locator('[data-action="policy-sign-save"]').click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-policy="backup"] [data-policy-signed]');
    return Boolean(el && /2025/.test(el.innerText || '') && /Signed from the page/i.test(el.innerText || ''));
  }, null, { timeout: 20_000 });
  const backupText = await page.locator('[data-policy="backup"]').innerText();
  assert.ok(/backup/i.test(backupText) && /Owner/.test(backupText), 'the page should show the signed backup policy');
  await page.fill('#hipaa-sign-name', 'Owner');
  await page.fill('#hipaa-sign-note', 'Recorded from the page');
  await page.locator('#hipaa-sign-confirm').check();
  await page.locator('[data-action="hipaa-record-save"]').click();
  await page.waitForFunction(() => {
    const el = document.getElementById('hipaa-decision');
    return Boolean(el && /Recorded from the page/i.test(el.innerText || ''));
  }, null, { timeout: 20_000 });
  await page.screenshot({ path: 'files/tb968-policies-admin-signed.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overAdminPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overAdminPhone <= 1, `the admin policies page scrolls ${overAdminPhone}px sideways on a phone`);
  console.log('administrator signs a policy and records the HIPAA decision from the page and both show at once');

  for (const [route, selector] of [
    ['security', '#security-policies-link'],
    ['privacy', 'a[href="#/policies"]'],
    ['trust', 'a[href="#/policies"]'],
    ['gdpr', 'a[href="#/policies"]'],
    ['questionnaire', 'a[href="#/policies"]'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 20_000 });
    assert.ok(await page.locator('a[href="#/policies"]').count(), `the ${route} page has no link to the written policies`);
  }
  console.log('Security, Privacy, Trust, GDPR pack and questionnaire link to the written policies');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('written policies passed: six policies, public page and text, admin-only policy signatures and HIPAA decision, audit lines, device-save protection, linked pages, phone fit');
