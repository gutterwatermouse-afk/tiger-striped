// The quick pin check: a pinned action opens first, the newest pin leads, and the
// order is still there after a reload. Runs a real browser, not a DOM stub.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();

async function waitForApp(page) {
  await page.waitForSelector('#app .brand, #app .shell', { timeout: 20_000 });
}

// Quick actions opens from the keyboard too, which is how the public preview
// reaches it before anyone signs in.
async function openQuick(page) {
  await page.keyboard.press('Control+Shift+K');
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.waitForFunction(() => document.querySelectorAll('#modal-root .quick-tile').length > 1, null, { timeout: 10_000 });
}

async function labels(page) {
  return page.evaluate(() => [...document.querySelectorAll('#modal-root .quick-tile .quick-copy b')].map((b) => b.textContent.trim()));
}

async function pin(page, key) {
  await page.locator(`[data-action="quick-pin"][data-id="${key}"]`).click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
}

// The pin redraws the modal a moment after the tap, so wait for the new order
// and report the order that actually stayed on screen if it never comes.
async function expectOrder(page, expected, message) {
  try {
    await page.waitForFunction((list) => {
      const now = [...document.querySelectorAll('#modal-root .quick-tile .quick-copy b')].map((b) => b.textContent.trim());
      return now.length >= list.length && list.every((value, index) => now[index] === value);
    }, expected, { timeout: 5_000 });
  } catch (err) {
    assert.deepEqual((await labels(page)).slice(0, expected.length), expected, message);
  }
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

  await openQuick(page);
  const defaultOrder = await labels(page);
  assert.ok(defaultOrder.length > 2, 'Quick actions did not list the actions.');
  const defaultFirst = defaultOrder[0];
  assert.notEqual(defaultFirst, 'Ask Reno', 'Ask Reno already opens first.');

  await pin(page, 'quick-ask');
  await expectOrder(page, ['Ask Reno', defaultOrder[0]], 'The pinned action did not open first.');
  assert.equal(await page.locator('[data-action="quick-pin"][data-id="quick-ask"]').getAttribute('aria-pressed'), 'true', 'The pin did not mark itself on.');
  console.log('Pinning an action opens it first');

  await pin(page, 'quick-search');
  await expectOrder(page, ['Search everything', 'Ask Reno'], 'The newest pin does not lead the palette.');
  console.log('The newest pin leads, the older one follows');
  // The workspace saves to IndexedDB a moment after a change, and a reload
  // before that write lands falls back to the older copy on disk.
  await page.waitForTimeout(500);

  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await openQuick(page);
  await expectOrder(page, ['Search everything', 'Ask Reno'], 'The pins were lost on reload.');
  console.log('The pins survive a reload');

  await pin(page, 'quick-search');
  await expectOrder(page, ['Ask Reno', defaultOrder[0]], 'Unpinning did not fall back to the usual order.');
  assert.equal(await page.locator('[data-action="quick-pin"][data-id="quick-search"]').getAttribute('aria-pressed'), 'false', 'The pin did not clear.');
  console.log('Unpinning puts the action back in the usual order');

  console.log(`Quick pins test passed on ${TARGET}`);
} finally {
  await browser.close();
}
