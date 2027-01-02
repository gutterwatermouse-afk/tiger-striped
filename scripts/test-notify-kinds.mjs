// The push choices check: Quick actions lists the three kinds of push, each
// switch holds the choice, and the choice is still there after a reload.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();

async function waitForApp(page) {
  await page.waitForSelector('#app .brand, #app .shell', { timeout: 20_000 });
}

// Quick actions also opens from the keyboard, which is how the public preview
// reaches it: that shell hides the Quick button until someone signs in.
async function openQuick(page) {
  await page.keyboard.press('Control+Shift+K');
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
}

async function switchText(page, kind) {
  return (await page.locator(`[data-action="notify-kind"][data-id="${kind}"]`).innerText()).trim().toLowerCase();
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
  const kinds = ['messages', 'updates', 'appointments'];
  for (const kind of kinds) {
    assert.equal(await page.locator(`[data-action="notify-kind"][data-id="${kind}"]`).count(), 1, `The ${kind} push switch is missing.`);
  }
  console.log('Quick actions lists the three kinds of push');

  const started = await switchText(page, 'appointments');
  await page.locator('[data-action="notify-kind"][data-id="appointments"]').click();
  await page.waitForSelector('#modal-root .modal');
  const flipped = await switchText(page, 'appointments');
  assert.notEqual(flipped, started, 'The appointments switch did not flip.');
  console.log(`The appointments switch flips ${started} -> ${flipped}`);

  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await openQuick(page);
  assert.equal(await switchText(page, 'appointments'), flipped, 'The push choice was lost on reload.');
  assert.equal(await switchText(page, 'updates'), 'on', 'Another kind of push changed with the appointments switch.');
  console.log('The push choice survives a reload and the others stay as they were');

  await page.locator('[data-action="notify-kind"][data-id="appointments"]').click();
  await page.waitForSelector('#modal-root .modal');
  assert.equal(await switchText(page, 'appointments'), started, 'The switch did not go back.');
  console.log('The appointments switch goes back on');

  console.log(`Push choices test passed on ${TARGET}`);
} finally {
  await browser.close();
}
