// Automatic user setup (SCIM) through a browser: the owner opens Access review,
// makes a token (shown once), turns SCIM on, the phone layout fits, and a
// directory call adds a person who then shows in the access review list.
//
//   node scripts/test-scim-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3230;
const LOCAL = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-scim-browser-${process.pid}.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'ScimBrowserPass2026!';
const SCIM_PERSON = 'browser.new@test.local';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    TSF_SECRET_KEY: 'browser-test-sealing-key-2026',
    RESEND_API_KEY: '',
  },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}/api/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
assert.ok(up, 'the local test server did not start');

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}/#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}/#/access-review`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#scim-config', { timeout: 20_000 });
  await page.waitForFunction(() => /accounts on file/i.test(document.getElementById('app')?.innerText || ''), null, { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => ({
    enabled: document.getElementById('scim-enabled')?.checked,
    base: document.getElementById('scim-base-url')?.value,
    role: document.getElementById('scim-default-role')?.value,
    tokenShown: Boolean(document.getElementById('scim-new-token')),
  }));
  assert.equal(before.enabled, false, 'SCIM started on');
  assert.equal(before.base, `${LOCAL}/api/scim/v2`, `SCIM base URL shows ${before.base}`);
  assert.equal(before.role, 'worker', `SCIM starting role shows ${before.role}`);
  assert.equal(before.tokenShown, false, 'a token was shown before one was made');

  const madeResponse = page.waitForResponse((res) => res.url().includes('/api/scim/config') && res.request().method() === 'POST', { timeout: 15_000 });
  await page.locator('[data-action="scim-token-rotate"]').click();
  const madeAnswer = await madeResponse;
  assert.equal(madeAnswer.status(), 200, `making a token answered ${madeAnswer.status()}`);
  await page.waitForSelector('#scim-new-token', { timeout: 10_000 });
  const token = (await page.locator('#scim-new-token').innerText()).trim();
  assert.match(token, /^scim_[0-9a-f]{20,}$/, `generated token looks wrong: ${token.slice(0, 12)}...`);
  const afterToken = await page.evaluate(async () => (await fetch('/api/scim/config')).json());
  assert.equal(afterToken.hasToken, true, 'token was not saved');
  assert.ok(!JSON.stringify(afterToken).includes(token), 'token came back from the settings route');

  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  await page.check('#scim-enabled');
  const saveResponse = page.waitForResponse((res) => res.url().includes('/api/scim/config') && res.request().method() === 'POST', { timeout: 15_000 });
  await page.locator('[data-action="scim-config-save"]').click();
  const saveAnswer = await saveResponse;
  assert.equal(saveAnswer.status(), 200, `saving SCIM settings answered ${saveAnswer.status()}: ${await saveAnswer.text()}`);
  await page.waitForFunction(() => /SCIM settings saved/i.test(document.getElementById('toasts')?.innerText || ''), null, { timeout: 10_000 });
  const saved = await page.evaluate(async () => (await fetch('/api/scim/config')).json());
  assert.equal(saved.enabled, true, 'SCIM did not stay on');
  assert.equal(saved.defaultRole, 'worker', 'starting role did not stay crew member');
  assert.equal(await page.locator('#scim-new-token').count(), 0, 'one-time token stayed on the screen after saving');

  // Phone layout keeps the SCIM card inside the screen.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const phone = await page.evaluate(() => {
    const card = document.getElementById('scim-config');
    const rect = card?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      inside: Boolean(rect) && rect.left >= -1 && rect.right <= window.innerWidth + 1,
    };
  });
  assert.ok(phone.overflow <= 1, `phone page overflows sideways by ${phone.overflow}px`);
  assert.ok(phone.inside, 'the SCIM card sits outside the phone screen');

  // The directory adds a person with the one-time token.
  const added = await fetch(`${LOCAL}/api/scim/v2/Users`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/scim+json' },
    body: JSON.stringify({ userName: SCIM_PERSON, displayName: 'Browser New', active: true }),
  });
  const addedBody = await added.json();
  assert.equal(added.status, 201, `directory add answered ${added.status}: ${JSON.stringify(addedBody)}`);
  assert.equal(addedBody.userName, SCIM_PERSON, 'directory add returned another userName');

  // A fresh page load hides the token for good and shows the new person.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#scim-config', { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForFunction((email) => (document.getElementById('app')?.innerText || '').includes(email), SCIM_PERSON, { timeout: 20_000 });
  const afterReload = await page.evaluate((email) => ({
    tokenShown: Boolean(document.getElementById('scim-new-token')),
    tokenInPage: (document.body?.innerText || '').includes('scim_'),
    hasPerson: (document.getElementById('app')?.innerText || '').includes(email),
    badge: document.querySelector('#scim-config .badge')?.innerText || '',
  }), SCIM_PERSON);
  assert.equal(afterReload.tokenShown, false, 'token is shown again after reload');
  assert.equal(afterReload.tokenInPage, false, 'token text is in the page after reload');
  assert.equal(afterReload.hasPerson, true, 'new directory person does not show in access review');
  assert.match(afterReload.badge, /On/i, `SCIM badge shows ${afterReload.badge}`);
  assert.deepEqual(errors, [], `page errors: ${errors.join(' | ')}`);
  console.log('SCIM browser checks passed: one-time token, on switch, phone fit, directory add shown, token hidden after reload');
} finally {
  await browser.close();
  stop();
}
