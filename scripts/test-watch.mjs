// The outside watch (C1).
//
//   source scripts/browser-env.sh
//   node scripts/test-watch.mjs
//
// A pass means: the watch script reads the real public answers (not only the
// reply code), one failed pass is a blip, a failure on the second pass exits 1
// with FAULT, a wrong home page is caught even when it answers 200, the watch's
// report lands on the office and is shown on the Monitor screen, and the public
// report route keeps only short sanitized lines and the last 12 runs.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3167;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-watch-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Watch2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

/* Run the real watch script as a child process. */
function runWatch(url, extra = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['scripts/watch.mjs'], {
      env: { ...process.env, WATCH_URL: url, WATCH_GAP_MS: '60', WATCH_TIMEOUT_MS: '4000', WATCH_REPORT_TIMEOUT_MS: '2500', ...extra },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => resolve({ code, out, err }));
  });
}

/* A small stand-in site for the blip and wrong-page cases. */
async function stub(handler) {
  const s = http.createServer(handler);
  await new Promise((resolve) => s.listen(0, '127.0.0.1', resolve));
  const port = s.address().port;
  return { url: `http://127.0.0.1:${port}/`, close: () => new Promise((resolve) => s.close(resolve)) };
}
const okStatus = JSON.stringify({
  ok: true,
  state: 'good',
  checks: [
    { key: 'office', label: 'The office answers', state: 'ok', detail: 'This page came back from the office just now.' },
    { key: 'save', label: 'Records are being saved', state: 'ok', detail: 'The last save was in the last hour.' },
    { key: 'backup', label: 'A copy is kept', state: 'ok', detail: 'A copy was taken in the last hour.' },
    { key: 'trail', label: 'The record of changes is whole', state: 'ok', detail: 'Every line links to the one before it.' },
  ],
});
const okHealth = JSON.stringify({ ok: true, db: true, storage: 'stub' });

/* ---------- 1. The screen before any report ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });
  await page.goto(`${LOCAL}#/monitor`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForFunction(() => /what the office sees/i.test(document.body.innerText || ''), null, { timeout: 25_000, polling: 300 });
  const before = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  assert.ok(/the outside watch/i.test(before), 'the Monitor screen has no outside watch card');
  assert.ok(/no report from the outside watch yet/i.test(before), 'a fresh office does not say the outside watch has not reported');
  assert.ok(/github/i.test(before), 'the card does not say where the watch runs');
  console.log('Monitor shows the outside watch card and says no report has arrived yet');

  /* ---------- 2. A quiet run against the real local office ---------- */

  const quiet = await runWatch(LOCAL);
  assert.equal(quiet.code, 0, `a quiet run exited ${quiet.code}\n${quiet.out}\n${quiet.err}`);
  assert.ok(/pass 1 · The home page answers: OK — answered 200 .*Tiger Striped/.test(quiet.out), 'the home check did not read the page words');
  assert.ok(/pass 1 · The office answers: OK — answered 200 .*says ok/.test(quiet.out), 'the health check did not read the answer');
  assert.ok(/pass 1 · The status checks answer: OK — answered 200 .*four checks/.test(quiet.out), 'the status check did not read the four checks');
  assert.ok(quiet.out.includes('the watch is quiet'), 'a quiet run did not say so');
  assert.ok(quiet.out.includes('report: sent to the office'), 'a quiet run did not send its report');
  console.log('a quiet run reads the real answers and sends its report');

  /* The office kept the report, owner only. */
  const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
  assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const call = (p, options = {}) => fetch(`${LOCAL}api${p}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
  assert.equal((await fetch(`${LOCAL}api/monitor`)).status, 403, 'a signed-out read could see the monitor');
  const mon = await (await call('/monitor')).json();
  assert.equal(mon.checks.length, 7, 'the monitor check count changed');
  assert.ok(mon.watch && mon.watch.last, 'the monitor did not return the watch report');
  assert.equal(mon.watch.last.ok, true, 'the quiet report is not marked fine');
  assert.equal(mon.watch.last.blip, false, 'the quiet report is marked a blip');
  assert.equal(mon.watch.last.checks.map((c) => c.key).join(','), 'home,health,status', 'the report keys are wrong');
  for (const c of mon.watch.last.checks) assert.equal(c.state, 'ok', `the report line ${c.key} reads ${c.state}`);
  assert.ok(mon.watch.recent.length >= 1, 'the report log is empty');
  console.log('the office keeps the report and the monitor returns it, owner only');

  /* The screen now shows the last run. */
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => /last report/i.test(document.body.innerText || ''), null, { timeout: 25_000, polling: 300 });
  const after = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  assert.ok(/last run fine/i.test(after), 'the card does not show the last run fine');
  assert.ok(/the page holds "tiger striped"/i.test(after), 'the card does not show the home check detail');
  assert.ok(/records of changes|record of changes|four checks listed/i.test(after) || /four checks/i.test(after), 'the card does not show the status check detail');
  assert.ok(/emails the owner/i.test(after), 'the card does not say how the alarm works');
  console.log('Monitor shows the last outside run and what each check said');
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);

  /* Phone fit. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const over = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(over <= 1, `Monitor scrolls ${over}px sideways on a phone`);
  console.log('Monitor fits a phone without scrolling sideways');

  /* ---------- 3. Public report route keeps only short, safe lines ---------- */

  const junk = await fetch(`${LOCAL}api/watch/report`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      ok: true,
      blip: false,
      passes: 99,
      checks: Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, label: 'L'.repeat(400), state: 'evil', detail: 'D'.repeat(500), ms: -99 })),
    }),
  });
  assert.equal(junk.status, 200, `the public report answered ${junk.status}`);
  const afterJunk = await (await call('/monitor')).json();
  assert.equal(afterJunk.watch.last.checks.length, 6, 'the report kept more than six check lines');
  for (const c of afterJunk.watch.last.checks) {
    assert.equal(c.state, 'skip', `an unknown check state was kept as ${c.state}`);
    assert.ok(c.label.length <= 60, `a label was kept at ${c.label.length} chars`);
    assert.ok(c.detail.length <= 160, `a detail was kept at ${c.detail.length} chars`);
    assert.equal(c.ms, 0, 'a negative time was kept');
  }
  for (let i = 0; i < 14; i += 1) {
    await fetch(`${LOCAL}api/watch/report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, blip: false, passes: 1, checks: [{ key: 'home', label: 'The home page answers', state: 'ok', detail: 'fine', ms: 5 }] }) });
  }
  const afterMany = await (await call('/monitor')).json();
  assert.equal(afterMany.watch.recent.length, 12, `the report log kept ${afterMany.watch.recent.length} runs`);
  console.log('the public report route keeps six short lines, safe states and the last 12 runs');
} finally {
  await browser.close();
}

/* ---------- 4. One failed pass is a blip ---------- */

let healthCalls = 0;
const blipPosts = [];
const blipSite = await stub((req, res) => {
  if (req.url === '/' || req.url === '') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<html><head><title>Tiger Striped</title></head><body>Tiger Striped</body></html>');
    return;
  }
  if (req.url === '/api/health') {
    healthCalls += 1;
    if (healthCalls === 1) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(okHealth);
    return;
  }
  if (req.url === '/api/status') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(okStatus);
    return;
  }
  if (req.url === '/api/watch/report') {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      blipPosts.push(JSON.parse(body || '{}'));
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found');
});
try {
  const blip = await runWatch(blipSite.url);
  assert.equal(blip.code, 0, `a blip exited ${blip.code}\n${blip.out}\n${blip.err}`);
  assert.ok(blip.out.includes('a blip, not a fault'), 'the second pass did not call it a blip');
  assert.ok(!blip.out.includes('FAULT at'), 'a blip was called a fault');
  assert.equal(healthCalls, 2, `the watch asked health ${healthCalls} times`);
  assert.ok(blipPosts.length === 1 && blipPosts[0].blip === true && blipPosts[0].ok === true, 'the blip report was not marked as a blip');
  console.log('one failed pass is a blip: the watch asks again and stays quiet');
} finally {
  await blipSite.close();
}

/* ---------- 5. A wrong home page is caught even when it answers 200 ---------- */

const wrongSite = await stub((req, res) => {
  if (req.url === '/' || req.url === '') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<html><body>Some other page</body></html>');
    return;
  }
  if (req.url === '/api/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(okHealth);
    return;
  }
  if (req.url === '/api/status') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(okStatus);
    return;
  }
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end('{"ok":true}');
});
try {
  const wrong = await runWatch(wrongSite.url);
  assert.equal(wrong.code, 1, `a wrong home page exited ${wrong.code}\n${wrong.out}\n${wrong.err}`);
  assert.ok(wrong.err.includes('FAULT at'), 'a wrong home page was not called a fault');
  assert.ok(/does not hold "Tiger Striped"/.test(wrong.out + wrong.err), 'the watch did not say the page words were missing');
  assert.ok(/The home page answers: FAIL /.test(wrong.out), 'the home check was not the one that failed');
  console.log('a wrong home page is caught even when it answers 200');
} finally {
  await wrongSite.close();
}

/* ---------- 6. Two failed passes is a fault, and the report cannot land ---------- */

const downPort = await new Promise((resolve) => {
  const s = http.createServer((req, res) => { res.writeHead(503, { 'content-type': 'text/plain' }); res.end('down'); });
  s.listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => resolve(p));
  });
});
const dead = await runWatch(`http://127.0.0.1:${downPort}/`);
assert.equal(dead.code, 1, `a dead site exited ${dead.code}\n${dead.out}\n${dead.err}`);
assert.ok(dead.err.includes('FAULT at'), 'a dead site was not called a fault');
assert.ok(dead.err.includes('Two passes in a row failed'), 'the fault message is missing');
assert.ok(dead.out.includes('report: could not reach the office'), 'the watch did not say its report could not land');
console.log('two failed passes exit 1 with FAULT, and the report cannot land while the site is down');

stop();
console.log('outside watch passed: real answers read, a blip stays quiet, a fault exits 1, the report shows on Monitor');
