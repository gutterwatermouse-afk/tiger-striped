// Regression checks for the voice AI path and its safe confirmation gates.
//
//   node scripts/test-voice-ai.mjs
//
// Runs in Firefox against a stand-in office started here, with the API routes
// mocked. Checks:
//   1. the owner sees the voice gate; email-no, payment-yes and job-no read the
//      right prompt, show the right result and speak it;
//   2. a gate test changes no saved state, sends no email and does not navigate;
//   3. a non-owner administrator does not see the gate;
//   4. the voice panel shows the AI privacy line;
//   5. a sales question about a blocked page is refused without calling the AI;
//   6. an allowed voice question sends the signed-in sales role, not admin;
//   7. a failed AI request gets the plain spoken fallback;
//   8. no page errors.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const PORT = 3195;
const TARGET = `http://127.0.0.1:${PORT}/`;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-voice-ai-${process.pid}.json`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'gutterwatermouse@gmail.com';
const SALES = 'test.sales1@tigerstriped.ca';
const ok = (message) => console.log(`PASS ${message}`);

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'VoiceTest2026!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch (err) {}
  try { rmSync(DATA, { force: true }); } catch (err) {}
};
process.on('exit', stop);

let up = false;
for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${TARGET}api/health`)).ok) { up = true; break; }
  } catch (err) {}
  await sleep(250);
}
assert.ok(up, 'the local test server did not start');

const baseState = (role, email) => {
  const s = baseOffice(role, email);
  s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
  return s;
};
const initSpeech = () => {
  window.__spoken = [];
  class FakeUtterance { constructor(text) { this.text = text; } }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true });
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      getVoices: () => [],
      cancel: () => {},
      addEventListener: () => {},
      speak: (u) => {
        window.__spoken.push(u.text);
        setTimeout(() => { try { if (u.onend) u.onend(); } catch (err) {} }, 0);
      },
    },
  });
};
async function waitApp(page) {
  await page.waitForSelector('#app .brand, #app .shell', { timeout: 30000 });
  await page.waitForTimeout(500);
}
async function makeContext(browser, state, { init } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 1000 },
    storageState: {
      cookies: [],
      origins: [{
        origin: ORIGIN,
        localStorage: [
          { name: KEY, value: JSON.stringify(state) },
          { name: 'tsf-install-dismissed-at', value: String(Date.now()) },
          { name: 'ts-tour-seen-admin', value: '1' },
          { name: 'ts-tour-seen-sales', value: '1' },
          { name: 'ts-tour-seen-worker', value: '1' },
          { name: 'ts-tour-seen-contractor', value: '1' },
          { name: 'ts-tour-seen-customer', value: '1' },
        ],
      }],
    },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  if (init) await page.addInitScript(init);
  return { ctx, page, errors };
}
const jsonReply = (route, status, data) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  /* ---------------- Owner gate: safe test confirmations ---------------- */
  {
    const state = baseState('admin', OWNER);
    const { ctx, page, errors } = await makeContext(browser, state, { init: initSpeech });
    const mailCalls = [];
    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (u.pathname === '/api/email') mailCalls.push(req.postData() || '');
      if (u.pathname === '/api/reno-choices') return jsonReply(route, 200, { ok: true, keyless: true, models: [] });
      if (u.pathname === '/api/reno-video') return jsonReply(route, 200, { ok: true, configured: false });
      return route.abort();
    });

    await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitApp(page);
    await page.waitForSelector('#voice-drive-button', { timeout: 15000 });
    await page.waitForTimeout(1200);
    await page.click('#voice-drive-button');
    await page.waitForSelector('#voice-drive', { timeout: 10000 });

    const panelText = await page.locator('#voice-drive').innerText();
    assert.match(panelText, /AI provider/i, 'Voice privacy line is missing');
    assert.match(panelText, /passwords and payment card numbers/i, 'Voice privacy advice is missing');
    ok('voice panel shows the AI privacy line and advice');

    assert.equal(await page.locator('#voice-gate').count(), 1, 'Voice gate is missing for the owner');
    const gateHead = await page.locator('#voice-gate').innerText();
    assert.match(gateHead, /Test voice confirmations/i);
    assert.match(gateHead, /Email gate/i);
    assert.match(gateHead, /Payment gate/i);
    assert.match(gateHead, /Job gate/i);

    let stable = '';
    for (let i = 0; i < 20; i += 1) {
      const cur = await page.evaluate((key) => localStorage.getItem(key), KEY);
      if (cur === stable) break;
      stable = cur;
      await page.waitForTimeout(500);
    }
    const before = stable;
    mailCalls.length = 0;
    const urlBefore = page.url();
    const spokenBefore = await page.evaluate(() => window.__spoken.length);

    const cases = [
      {
        kind: 'send', answer: 'no',
        result: /Cancelled\s*[\u2014-]\s*nothing happened\./i,
        prompt: /This will send or prepare a message: test email to jane@example\.com\. Say yes to continue, or no to cancel\./i,
        spokenDone: /Test cancelled\. Nothing was sent or changed\./i,
      },
      {
        kind: 'money', answer: 'yes',
        result: /Passed\s*[\u2014-]\s*nothing was sent or changed\./i,
        prompt: /This records or moves money: test invoice at \$125\.00\. Say yes to continue, or no to cancel\./i,
        spokenDone: /Test passed\. Nothing was sent or changed\./i,
      },
      {
        kind: 'job', answer: 'no',
        result: /Cancelled\s*[\u2014-]\s*nothing happened\./i,
        prompt: /This changes a job: test job WO-TEST at 12 Main Street\. Say yes to continue, or no to cancel\./i,
        spokenDone: /Test cancelled\. Nothing was sent or changed\./i,
      },
    ];
    for (const c of cases) {
      await page.click(`[data-voice-gate="${c.kind}"]`);
      await page.waitForFunction((kind) => /Waiting for yes or no/.test(document.getElementById(`voice-gate-${kind}-result`)?.textContent || ''), c.kind, { timeout: 5000 });
      await page.waitForTimeout(150);
      const spoken = await page.evaluate(() => window.__spoken.slice(-1)[0] || '');
      assert.match(spoken, c.prompt, `Spoken prompt for ${c.kind} did not match: ${spoken}`);
      await page.fill('#voice-type', c.answer);
      await page.press('#voice-type', 'Enter');
      await page.waitForTimeout(250);
      const resultText = (await page.locator(`#voice-gate-${c.kind}-result`).innerText()).trim();
      assert.match(resultText, c.result, `${c.kind} gate result was: ${resultText}`);
      const spokenDone = await page.evaluate(() => window.__spoken.slice(-1)[0] || '');
      assert.match(spokenDone, c.spokenDone, `Spoken result for ${c.kind} was: ${spokenDone}`);
    }
    ok('voice gate prompts and results match for email-no, payment-yes, job-no');

    const after = await page.evaluate((key) => localStorage.getItem(key), KEY);
    assert.equal(after, before, 'Voice gate changed the saved app state');
    assert.equal(page.url(), urlBefore, 'Voice gate navigated away');
    assert.equal(mailCalls.length, 0, 'Voice gate sent an email request');
    assert.ok(await page.evaluate(() => window.__spoken.length) > spokenBefore, 'Voice gate spoke nothing');
    assert.ok(!errors.length, `Voice gate page errors: ${errors.join('; ')}`);
    ok('voice gate changes no state, sends no email and does not navigate');
    await ctx.close();

    const other = baseState('admin', 'dana.admin@tigerstriped.ca');
    const nonOwner = await makeContext(browser, other);
    await nonOwner.page.route('**/api/**', (route) => route.abort());
    await nonOwner.page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitApp(nonOwner.page);
    await nonOwner.page.waitForSelector('#voice-drive-button', { timeout: 15000 });
    await nonOwner.page.click('#voice-drive-button');
    await nonOwner.page.waitForSelector('#voice-drive', { timeout: 10000 });
    assert.equal(await nonOwner.page.locator('#voice-gate').count(), 0, 'Voice gate is visible to a non-owner administrator');
    ok('a non-owner administrator does not see the voice gate');
    await nonOwner.ctx.close();
  }

  /* ---------------- Sales voice AI: blocked guard, role and error fallback ---------------- */
  {
    const state = baseState('sales', SALES);
    const { ctx, page, errors } = await makeContext(browser, state, { init: initSpeech });
    const renoCalls = [];
    const mailCalls = [];
    let mode = 'ok';
    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (u.pathname === '/api/reno' && req.method() === 'POST') {
        const payload = JSON.parse(req.postData() || '{}');
        renoCalls.push(payload);
        if (mode === 'error') return jsonReply(route, 500, { ok: false, error: 'ai-down' });
        return jsonReply(route, 200, { ok: true, answer: 'Measure the roof.', command: null });
      }
      if (u.pathname === '/api/reno-choices') return jsonReply(route, 200, { ok: true, keyless: true, models: [] });
      if (u.pathname === '/api/reno-video') return jsonReply(route, 200, { ok: true, configured: false });
      if (u.pathname === '/api/email') { mailCalls.push(req.postData() || ''); return jsonReply(route, 200, { ok: true, id: 'msg', mode: 'postbox' }); }
      return route.abort();
    });

    await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitApp(page);
    await page.waitForSelector('#voice-drive-button', { timeout: 15000 });
    await page.waitForTimeout(1200);
    await page.click('#voice-drive-button');
    await page.waitForSelector('#voice-drive', { timeout: 10000 });
    assert.match(await page.locator('#voice-drive').innerText(), /AI provider/i, 'Voice privacy line is missing for sales');

    const urlBefore = page.url();
    await page.fill('#voice-type', 'show me payroll');
    await page.locator('[data-voice-form] button[type="submit"]').click();
    await page.waitForTimeout(600);
    assert.equal(renoCalls.length, 0, 'Blocked voice question was sent to the AI route');
    assert.equal(page.url(), urlBefore, 'Blocked voice question navigated away');
    const spokenBlocked = await page.evaluate(() => window.__spoken.join(' | '));
    assert.match(spokenBlocked, /not open to your role/i, `Blocked voice question got no refusal: ${spokenBlocked}`);
    ok('voice refuses a blocked admin page for sales without calling AI or navigating');

    await page.fill('#voice-type', 'how do I measure a roof');
    await page.locator('[data-voice-form] button[type="submit"]').click();
    await page.waitForFunction(() => window.__spoken.some((t) => /Measure the roof\./.test(t)), null, { timeout: 5000 });
    assert.equal(renoCalls.length, 1, 'Voice question did not reach the AI route');
    assert.equal(renoCalls[0].role, 'sales', `Voice path sent the wrong role: ${renoCalls[0].role}`);
    ok('voice sends the signed-in sales role, not an admin fallback');

    mode = 'error';
    const mailBefore = mailCalls.length;
    await page.fill('#voice-type', 'what is the store return policy');
    await page.locator('[data-voice-form] button[type="submit"]').click();
    await page.waitForFunction(() => window.__spoken.some((t) => /could not reach my AI answer/i.test(t)), null, { timeout: 5000 });
    assert.equal(renoCalls.length, 2, 'Failed voice question did not call the AI route once');
    assert.equal(mailCalls.length, mailBefore, 'Failed voice AI path sent an email request');
    ok('a failed voice AI request speaks the plain fallback and sends no email');

    assert.ok(!errors.length, `Voice AI page errors: ${errors.join('; ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  stop();
}
console.log('ALL VOICE AI CHECKS PASSED');
