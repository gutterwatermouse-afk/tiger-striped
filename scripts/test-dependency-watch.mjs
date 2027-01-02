// Dependency and vulnerability watch (E7).
//
//   source scripts/browser-env.sh
//   node scripts/test-dependency-watch.mjs
//
// A pass means: the published library list matches package.json and
// package-lock.json; the watch script passes on a clean audit, passes with a
// tooling-only high finding, and fails on a runtime high finding or any
// critical finding; the public API and text download work signed out; only an
// administrator can record a check; a bad count is refused; the check writes
// an audit line, shows on the public page and survives a device save; and the
// page fits desktop and phone without sideways scroll.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { LIBRARIES, PACKAGE_TOTALS } from '../shared/dependencies.js';

const PORT = 3284;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-dependency-watch-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'DependencyWatch2026!';

/* ---------- 1. Published list matches the lock file ---------- */

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const packages = lock.packages || {};
const directNames = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})];
assert.equal(LIBRARIES.length, directNames.length, `the published list should name every direct library (${directNames.length})`);
for (const name of directNames) {
  const lib = LIBRARIES.find((one) => one.id === name);
  assert.ok(lib, `${name} is in package.json but not on the published list`);
  const held = packages[`node_modules/${name}`] || {};
  assert.equal(lib.version, held.version, `${name} version on the page should match the lock file`);
  assert.equal(lib.license, held.license, `${name} licence on the page should match the lock file`);
  assert.equal(lib.scope, name in (pkg.dependencies || {}) ? 'runtime' : 'tooling', `${name} scope is wrong`);
  assert.ok(lib.purpose && lib.shipped, `${name} is missing its purpose or where it runs`);
}
const names = Object.keys(packages).filter((key) => key.startsWith('node_modules/'));
const runtimeCount = names.filter((key) => !packages[key].dev).length;
assert.deepEqual(PACKAGE_TOTALS, { total: names.length, runtime: runtimeCount, tooling: names.length - runtimeCount }, 'published package totals should match the lock file');
const workflow = readFileSync('.github/workflows/dependency-watch.yml', 'utf8');
const dependabot = readFileSync('.github/dependabot.yml', 'utf8');
assert.ok(/scripts\/dependency-watch\.mjs/.test(workflow) && /schedule:/.test(workflow) && /cron:/.test(workflow), 'the dependency watch workflow should run on a schedule');
assert.ok(/package-ecosystem: npm/.test(dependabot) && /interval: weekly/.test(dependabot), 'Dependabot should watch the npm packages weekly');
console.log('published list, package totals, workflow and Dependabot config match the project');

/* ---------- 2. Watch script gate ---------- */

const scratch = mkdtempSync(path.join(tmpdir(), 'tsf-depwatch-'));
const runWatch = (audit) => {
  const file = path.join(scratch, 'audit.json');
  writeFileSync(file, JSON.stringify(audit));
  const res = spawnSync(process.execPath, ['scripts/dependency-watch.mjs', '--audit-file', file, '--json', '--no-write'], { encoding: 'utf8', timeout: 60_000 });
  let parsed = null;
  try { parsed = JSON.parse(res.stdout || ''); } catch {}
  return { code: res.status, out: parsed, stderr: res.stderr || '' };
};
const clean = runWatch({ vulnerabilities: {} });
assert.equal(clean.code, 0, `a clean audit should pass: ${clean.stderr}`);
assert.equal(clean.out.ok, true);
assert.equal(clean.out.audit.runtime.total, 0);
assert.equal(clean.out.audit.tooling.total, 0);

const toolingHigh = runWatch({ vulnerabilities: { wrangler: { name: 'wrangler', severity: 'high', isDirect: true, range: '*', via: [], effects: [], fixAvailable: { name: 'wrangler', version: '4.177.0' } } } });
assert.equal(toolingHigh.code, 0, `a high finding in a build tool alone should not fail the gate: ${toolingHigh.stderr}`);
assert.equal(toolingHigh.out.ok, true);
assert.equal(toolingHigh.out.audit.tooling.high, 1);
assert.equal(toolingHigh.out.audit.runtime.total, 0);
assert.ok(toolingHigh.out.note.includes('build or test tools only'), 'a tooling-only finding should say it does not ship');

const runtimeHigh = runWatch({ vulnerabilities: { 'worker-mailer': { name: 'worker-mailer', severity: 'high', isDirect: true, range: '*', via: [], effects: [], fixAvailable: true } } });
assert.equal(runtimeHigh.code, 1, 'a high finding in a runtime package should fail the gate');
assert.equal(runtimeHigh.out.ok, false);
assert.equal(runtimeHigh.out.audit.runtime.high, 1);
assert.ok(runtimeHigh.out.gate.some((line) => /runtime package/i.test(line)), 'the gate should name the runtime package');

const criticalTooling = runWatch({ vulnerabilities: { esbuild: { name: 'esbuild', severity: 'critical', isDirect: true, range: '*', via: [], effects: [], fixAvailable: false } } });
assert.equal(criticalTooling.code, 1, 'a critical finding anywhere should fail the gate');
assert.equal(criticalTooling.out.audit.tooling.critical, 1);
console.log('watch script passes clean and tooling-only highs, and fails runtime highs and any critical');

/* ---------- 3. Public API, refusals, admin check, device save ---------- */

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
  try { rmSync(scratch, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}
const healthBefore = await (await fetch(`${LOCAL}api/health`)).json();

const listRes = await fetch(`${LOCAL}api/dependencies`);
assert.equal(listRes.status, 200, `GET /api/dependencies answered ${listRes.status} signed out`);
const list = await listRes.json();
assert.equal(list.ok, true);
assert.equal(list.version, '1');
assert.equal(list.updated, '2027-01-01');
assert.equal(list.build, 'tb964');
assert.equal(list.libraries.length, 5, 'the watch page should list the five direct libraries');
assert.ok(list.libraries.some((lib) => lib.id === 'worker-mailer' && lib.scope === 'runtime' && lib.version === '1.3.1'), 'worker-mailer should be the runtime package on the page');
assert.deepEqual(list.totals, PACKAGE_TOTALS);
assert.equal(list.plan.length, 4, 'the patch plan should cover four severities');
assert.deepEqual(list.plan.map((row) => row.severity), ['critical', 'high', 'moderate', 'low']);
assert.ok(list.methods.length >= 4, 'the watch page should explain how holes are watched for');
assert.equal(list.lastAudit.runtime.total, 0, 'the build audit should show no runtime findings');
assert.equal(list.lastAudit.tooling.high, 5, 'the build audit should state the five tooling-only high findings');
assert.equal(list.latest, null, 'a new office should have no recorded check yet');
assert.equal(list.latestStatus.id, 'due');
assert.deepEqual(list.summary, { libraries: 5, packages: PACKAGE_TOTALS.total, runtimePackages: PACKAGE_TOTALS.runtime, toolingPackages: PACKAGE_TOTALS.tooling, checks: 0, latestStatus: 'due', latestLabel: 'Not checked yet' });

const txtRes = await fetch(`${LOCAL}api/dependencies.txt`);
assert.equal(txtRes.status, 200, `GET /api/dependencies.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i);
assert.match(txtRes.headers.get('content-disposition') || '', /tiger-striped-dependency-watch-2027-01-01\.txt/);
const txt = await txtRes.text();
for (const term of ['TIGER STRIPED - SOFTWARE AND PATCH WATCH', 'worker-mailer 1.3.1', 'PATCH PLAN', 'HOW HOLES ARE WATCHED FOR', 'Not recorded yet']) {
  assert.ok(txt.includes(term), `the text download is missing "${term}"`);
}
assert.ok(!/OFFSITE_BACKUP|password|secret key/i.test(txt), 'the watch page must carry no secret or setting names');
console.log('public API and text download answer with the five libraries, plan and build audit');

const bad = await fetch(`${LOCAL}api/dependencies/check`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ critical: 0, high: 0, moderate: 0, low: 0 }),
});
assert.equal(bad.status, 403, `a signed-out check was answered ${bad.status}, not refused`);

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];

const signup = await fetch(`${LOCAL}api/signup`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'depwatch.customer@example.com', password: 'CustomerPass2026!', name: 'Watch Customer', phone: '403-555-0125', address: '3 Test Road', city: 'Calgary' }),
});
assert.equal(signup.status, 201, `customer sign-up answered ${signup.status}`);
const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
const asCustomer = await fetch(`${LOCAL}api/dependencies/check`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie: customerCookie },
  body: JSON.stringify({ critical: 0, high: 0, moderate: 0, low: 0 }),
});
assert.equal(asCustomer.status, 403, `a customer check was answered ${asCustomer.status}, not refused`);

const healthBeforeReview = await (await fetch(`${LOCAL}api/health`)).json();
for (const payload of [
  { critical: -1, high: 0, moderate: 0, low: 0 },
  { critical: 0, high: '5.5', moderate: 0, low: 0 },
  { critical: 0, high: 0, moderate: 0, low: 1000 },
  { critical: 'many', high: 0, moderate: 0, low: 0 },
]) {
  const res = await fetch(`${LOCAL}api/dependencies/check`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(payload),
  });
  assert.equal(res.status, 400, `a bad count ${JSON.stringify(payload)} was answered ${res.status}, not refused`);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.ok(/whole number/i.test(body.error || ''), 'a bad count should explain the whole-number rule');
}

const savedRes = await fetch(`${LOCAL}api/dependencies/check`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ critical: 0, high: 5, moderate: 0, low: 0, note: '0 runtime findings; 5 high are in build tools only' }),
});
assert.equal(savedRes.status, 200, `the owner check answered ${savedRes.status}`);
const saved = await savedRes.json();
assert.equal(saved.ok, true);
assert.equal(saved.latestStatus.id, 'action');
assert.equal(saved.latestStatus.label, 'Action needed');
assert.equal(saved.latest.high, 5);
assert.equal(saved.latest.critical, 0);
assert.equal(saved.latest.note, '0 runtime findings; 5 high are in build tools only');
assert.ok(saved.latest.at && saved.latest.by, 'the check should record a date and a name');
assert.equal(saved.summary.checks, 1);

const listAfter = await (await fetch(`${LOCAL}api/dependencies`)).json();
assert.equal(listAfter.latestStatus.id, 'action', 'the public page should show the saved check');
assert.equal(listAfter.latest.note, '0 runtime findings; 5 high are in build tools only');
const txtAfter = await (await fetch(`${LOCAL}api/dependencies.txt`)).text();
assert.ok(txtAfter.includes('Action needed') && txtAfter.includes('0 runtime findings; 5 high are in build tools only'), 'the text download should show the saved check');
console.log('refusals, count validation and the admin check save work');

const auditRes = await fetch(`${LOCAL}api/audit/trail`, { headers: { cookie } });
assert.equal(auditRes.status, 200, `GET /api/audit/trail answered ${auditRes.status}`);
const auditText = await auditRes.text();
assert.ok(auditText.includes('Dependency check recorded') && auditText.includes('Software and patch watch'), 'the check should write an audit line');

const healthRead = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(healthRead.rev, healthBeforeReview.rev, 'reading the watch page and recording a check should not change the office rev');

const stateRes = await fetch(`${LOCAL}api/state`, { headers: { cookie } });
assert.equal(stateRes.status, 200, `GET /api/state answered ${stateRes.status}`);
const state = await stateRes.json();
const workspace = state.data && typeof state.data === 'object' ? state.data : {};
delete workspace.dependencyChecks;
const put = await fetch(`${LOCAL}api/state`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ data: workspace, baseRev: state.rev }),
});
assert.equal(put.status, 200, `the device save answered ${put.status}`);
const listKept = await (await fetch(`${LOCAL}api/dependencies`)).json();
assert.equal(listKept.summary.checks, 1, 'a device save should not wipe the dependency checks');
assert.equal(listKept.latest.note, '0 runtime findings; 5 high are in build tools only');
const healthAfter = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(healthAfter.rev, healthBeforeReview.rev, 'the device save changed no office record, so the rev stays the same');
console.log('the check writes an audit line and survives a device save');

/* ---------- 4. Public page in Firefox, desktop and phone ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/dependencies`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#dependencies-list [data-library="worker-mailer"]', { timeout: 60_000 });
  assert.equal(await page.locator('#dependencies-list [data-library]').count(), 5, 'the page should list five direct libraries');
  assert.equal(await page.locator('#dependencies-plan [data-plan]').count(), 4, 'the page should show four patch plan rows');
  const pageText = await page.locator('#app').innerText();
  assert.ok(/Software and patch watch/i.test(pageText), 'the page has no heading');
  assert.ok(/worker-mailer 1\.3\.1/i.test(pageText) && /MIT OR Apache-2\.0/i.test(pageText), 'the page should name versions and licences');
  assert.ok(/Action needed/i.test(pageText) && /0 runtime findings; 5 high are in build tools only/i.test(pageText), 'the page should show the saved check');
  assert.ok(/Runtime packages/i.test(pageText) && /Build and test tools/i.test(pageText), 'the page should show the build audit');
  assert.equal(await page.locator('#dependency-check-card').count(), 0, 'a signed-out visitor should not see the check form');
  assert.ok(await page.locator('a[href="#/security"]').count(), 'the watch page has no link to the security page');
  assert.ok(await page.locator('a[href="/api/dependencies.txt"]').count(), 'the watch page has no text download link');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the watch page scrolls ${overDesktop}px sideways on desktop`);

  for (const [route, selector] of [
    ['security', 'a[href="#/dependencies"]'],
    ['trust', '#trust-questions [data-trust-question]'],
    ['questionnaire', 'a[href="#/trust"]'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 60_000 });
    assert.ok(await page.locator('a[href="#/dependencies"]').count(), `the ${route} page has no link to the software and patch watch`);
  }
  console.log('Security, Trust page and Security questionnaire link to the watch page');

  await page.goto(`${LOCAL}#/dependencies`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#dependencies-list [data-library="worker-mailer"]', { timeout: 60_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the watch page scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb964-dependencies-phone.png' });

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.locator('#dependencies-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-dependency-watch-2027-01-01.txt');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - SOFTWARE AND PATCH WATCH') && dlText.includes('worker-mailer 1.3.1'), 'the downloaded watch page is incomplete');
  console.log('public page fits desktop and phone, and the download works');

  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 60_000 });
  await page.goto(`${LOCAL}#/dependencies`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#dependency-check-card', { timeout: 60_000 });
  await page.waitForTimeout(900);
  let savedOnPage = false;
  for (let attempt = 0; attempt < 3 && !savedOnPage; attempt += 1) {
    await page.fill('#dep-critical', '0');
    await page.fill('#dep-high', '0');
    await page.fill('#dep-moderate', '1');
    await page.fill('#dep-low', '0');
    await page.fill('#dep-note', 'Checked from the page');
    await page.locator('[data-action="dependency-check-save"]').click();
    savedOnPage = await page.waitForFunction(() => {
      const el = document.getElementById('dependency-latest');
      return Boolean(el && /Checked from the page/i.test(el.innerText || ''));
    }, null, { timeout: 15_000 }).then(() => true).catch(() => false);
    if (!savedOnPage) await page.waitForTimeout(800);
  }
  assert.ok(savedOnPage, 'the saved check did not show on the latest check card');
  const latestText = await page.locator('#dependency-latest').innerText();
  assert.ok(/Watch/i.test(latestText) && /Checked from the page/i.test(latestText), 'the saved check should show on the latest check card');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overAdminPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overAdminPhone <= 1, `the admin watch page scrolls ${overAdminPhone}px sideways on a phone`);
  console.log('administrator records a check from the page and it shows at once');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('dependency watch passed: list matches lock, gate rules, public page, admin-only checks, audit line, device-save protection, phone fit');
