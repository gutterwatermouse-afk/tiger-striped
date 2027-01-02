// The security page: what a buyer's security team reads first.
//
//   node scripts/test-security-page.mjs
//
// A pass means: a signed-out visitor can open it, it says the things that are
// true of this build, it says plainly what is not there yet, it does not claim a
// report it does not have, it is reachable from the sign-in page, and it reads on
// a phone without scrolling sideways.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3135;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-security-page-${process.pid}`;
const DATA = `${DIR}/store.json`;

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com', TSF_OWNER_PASSWORD: 'SecurityPage2026!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  /* 1. A visitor who is not signed in can read it. */
  await page.goto(`${LOCAL}#/security`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .page-head', { timeout: 20_000 });
  await page.waitForTimeout(600);
  /* Headings are drawn in capitals by the stylesheet, so the checks compare
     without regard to case. */
  const text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  const lower = text.toLowerCase();
  assert.ok(/Security/i.test(text), 'the page has no heading');
  for (const part of ['Signing in', 'Who sees what', 'Records and the audit trail', 'Data, backups and payments', 'Cards and PCI', 'What we do not have yet']) {
    assert.ok(lower.includes(part.toLowerCase()), `the page is missing the "${part}" part`);
  }
  console.log('a signed-out visitor reads the whole page');

  /* 2. The things it says are true of this build. */
  for (const fact of ['PBKDF2', '12 hours', '15 minutes', '24 months', 'Stripe', 'HTTPS', 'AES-GCM', 'fingerprint', 'SAQ A', 'no card number', 'Deletion with a receipt', 'every erasure gets a receipt', 'Custom roles the office enforces', 'Office manager', 'office networks', 'past the rule', 'Find every record shows every job, document, invoice and photo file', 'Run a restore drill takes a fresh copy', 'Undo one change card on Import & bulk edit', 'Record change undone', 'A draft data agreement lists every outside service', "draft for the customer's lawyer to review", 'Where the data sits (draft note)', 'No setting in this build pins a country or region', 'Every request to the server has a rate limit', '429', 'Retry-After', 'held in memory on each running copy']) {
    assert.ok(lower.includes(fact.toLowerCase()), `the page does not mention ${fact}`);
  }
  console.log('the page names the protections this build really has');

  /* 3. It says what is missing, and it does not claim a report it does not have. */
  for (const gap of ['No SOC 2 report', 'No outside penetration test', 'No SAML single sign-on', 'No HIPAA', 'No vulnerability scan or outside policy audit', 'No group-based roles from the directory']) {
    assert.ok(lower.includes(gap.toLowerCase()), `the page does not admit "${gap}"`);
  }
  assert.ok(!/SOC 2 certified|HIPAA compliant|GDPR compliant|PCI DSS certified/i.test(text), 'the page claims a standard it has not been audited for');
  console.log('the page admits the gaps and claims no report it does not have');

  /* 4. It is reachable from the sign-in page. */
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  const link = page.locator('a[href="#/security"]');
  assert.ok(await link.count(), 'the sign-in page has no link to the security page');
  await link.first().click();
  await page.waitForFunction(() => location.hash === '#/security', null, { timeout: 15_000 });
  await page.waitForSelector('#app .page-head', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/dpa"]').count(), 'the security page has no link to the data agreement');
  assert.ok(await page.locator('a[href="#/location"]').count(), 'the security page has no link to the data location note');
  console.log('the sign-in page links to it, and the link works');

  /* 5. It reads on a phone without scrolling sideways. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(700);
  const over = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(over <= 1, `the page scrolls ${over}px sideways on a phone`);
  console.log('the page fits a phone without scrolling sideways');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('security page passed: public, true, honest about the gaps, linked, fits a phone');
