// The full Ask close check: every route out must remove the dialog and unlock
// the page. Runs a real browser, not a DOM stub.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();

async function waitForApp(page) {
  await page.waitForSelector('#app .brand, #app .shell', { timeout: 20_000 });
}

async function openAsk(page) {
  const trigger = page.locator('[data-action="ask-reno"]').first();
  if (await trigger.count()) {
    await trigger.click({ force: true });
  } else {
    await page.keyboard.press('a');
  }
  await page.waitForSelector('#ask-reno', { timeout: 10_000 });
  assert.equal(await page.locator('#ask-reno').count(), 1, 'Ask did not open.');
}

async function expectClosed(page, label) {
  await page.waitForSelector('#ask-reno', { state: 'detached', timeout: 10_000 });
  assert.equal(await page.locator('#ask-reno').count(), 0, `${label} left the Ask panel open.`);
  assert.equal(await page.evaluate(() => document.body.classList.contains('ask-on')), false, `${label} left the page locked.`);
}

const browser = await firefox.launch({
  executablePath: firefox.executablePath(),
  headless: true,
});

try {
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await waitForApp(page);
  await page.evaluate(() => {
    const key = 'tsf-viking-demo-v1';
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'ask-close@example.com' };
    state.profile = { ...(state.profile || {}), email: 'ask-close@example.com', name: 'Ask Close Test' };
    state.staffSession = '';
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.goto('about:blank');
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);

  await openAsk(page);
  await page.locator('#ask-input').click();
  await page.keyboard.press('Escape');
  await expectClosed(page, 'Escape');
  console.log('Escape closes the Ask panel');

  await openAsk(page);
  await page.locator('#ask-reno .ask-x').click();
  await expectClosed(page, 'The X');
  console.log('The X closes the Ask panel');

  await openAsk(page);
  await page.locator('#ask-reno .ask-scrim').click({ position: { x: 8, y: 8 } });
  await expectClosed(page, 'Outside click');
  console.log('Outside click closes the Ask panel');

  await openAsk(page);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  assert.equal(await page.locator('#ask-reno').count(), 0, 'Tab reload reopened the Ask panel.');
  assert.equal(await page.evaluate(() => document.body.classList.contains('ask-on')), false, 'Tab reload left the page locked.');
  console.log('Tab reload leaves the Ask panel closed');

  console.log(`Ask close test passed on ${TARGET}`);
} finally {
  await browser.close();
}
