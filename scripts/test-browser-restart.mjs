// A full browser-process restart, not a jsdom page reload: launch Chromium with a
// persistent profile, load the preview app, close the browser process, then launch
// a fresh process from the same profile and check the app and saved marker survive.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const MARKER_KEY = 'tsf-browser-restart-test';
const MARKER = `restart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-browser-restart-'));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function pidsForProfile() {
  try {
    const out = execFileSync('ps', ['-eww', '-o', 'pid=,args='], { encoding: 'utf8' });
    return out.split('\n')
      .filter((line) => line.includes(profileDir) && /firefox/i.test(line))
      .map((line) => Number(line.trim().split(/\s+/)[0]))
      .filter((pid) => Number.isInteger(pid) && pid > 0);
  } catch {
    return [];
  }
}

async function waitForNoProcesses(timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!pidsForProfile().length) return true;
    await sleep(100);
  }
  return false;
}

async function launch() {
  const context = await firefox.launchPersistentContext(profileDir, {
    executablePath: firefox.executablePath(),
    headless: true,
  });
  return { context };
}

async function load(context) {
  const page = context.pages()[0] || await context.newPage();
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await page.waitForSelector('#app .brand, #app .shell', { timeout: 20_000 });
  return page;
}

let first = null;
let second = null;
let firstPids = [];
try {
  first = await launch();
  firstPids = pidsForProfile();
  assert.ok(firstPids.length, 'The first browser process was not found.');
  const firstPage = await load(first.context);
  await firstPage.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: MARKER_KEY, value: MARKER });
  const firstMarker = await firstPage.evaluate((key) => localStorage.getItem(key), MARKER_KEY);
  assert.equal(firstMarker, MARKER, 'The marker was not saved in the first browser process.');
  await first.context.close();
  const firstExited = await waitForNoProcesses();
  assert.ok(firstExited, `The first Chromium processes ${firstPids.join(', ')} did not exit.`);
  first = null;

  second = await launch();
  const secondPids = pidsForProfile();
  assert.ok(secondPids.length, 'The second browser process was not found.');
  assert.ok(secondPids.every((pid) => !firstPids.includes(pid)), 'The browser did not start a new process.');
  const secondPage = await load(second.context);
  const secondMarker = await secondPage.evaluate((key) => localStorage.getItem(key), MARKER_KEY);
  assert.equal(secondMarker, MARKER, 'The saved marker did not survive the browser-process restart.');
  await secondPage.evaluate((key) => localStorage.removeItem(key), MARKER_KEY);
  console.log(`browser restart test passed on ${TARGET}`);
  console.log(`first pids ${firstPids.join(', ')}, second pids ${secondPids.join(', ')}, marker ${MARKER}`);
} finally {
  if (first) await first.context.close().catch(() => {});
  if (second) await second.context.close().catch(() => {});
  fs.rmSync(profileDir, { recursive: true, force: true });
}
