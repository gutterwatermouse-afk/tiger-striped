// Section changes fade only the section, and the tap strength scales the buzz.
// Runs a real browser with a stand-in vibration motor so the pattern is readable.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();

async function waitForApp(page) {
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
}

async function openQuick(page) {
  await page.keyboard.press('Control+Shift+K');
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
}

async function strengthLabel(page) {
  return (await page.locator('[data-action="haptic-strength"]').innerText()).trim().toLowerCase();
}

async function cycleStrength(page) {
  await page.locator('[data-action="haptic-strength"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
}

async function closeQuick(page) {
  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
}

// Send feedback is a plain button: it buzzes without a toast and opens a panel,
// which closes again, so the recorded pattern is the tap strength on its own.
async function tapFeedback(page) {
  await page.evaluate(() => { window.__vibes = []; });
  await page.locator('[data-action="feedback-open"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const vibes = await page.evaluate(() => (window.__vibes || []).flat());
  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
  return vibes;
}

// Send feedback is a real yes: the office gets it and the success pattern
// plays instead of the plain tap.
async function sendFeedback(page) {
  await page.locator('[data-action="feedback-open"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.locator('#feedback-text').fill('The haptics feel good on site.');
  await page.evaluate(() => { window.__vibes = []; });
  await page.locator('#modal-root button[type="submit"]').click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
  return page.evaluate(() => (window.__vibes || []).slice(-1)[0] || []);
}

// An empty feedback note is refused with a warning, which is how the warning
// pattern is felt without changing any real records.
async function warnFeedback(page) {
  await page.locator('[data-action="feedback-open"]').first().click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.evaluate(() => { window.__vibes = []; });
  await page.locator('#modal-root button[type="submit"]').click();
  await page.waitForTimeout(500);
  const last = await page.evaluate(() => (window.__vibes || []).slice(-1)[0] || []);
  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
  return last;
}

const browser = await firefox.launch({
  executablePath: firefox.executablePath(),
  headless: true,
});

try {
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.log('page error:', err.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (pattern) => {
        window.__vibes = window.__vibes || [];
        window.__vibes.push(Array.isArray(pattern) ? pattern : [pattern]);
        return true;
      },
    });
  });
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await waitForApp(page);

  const named = await page.evaluate(() => getComputedStyle(document.querySelector('#app .view')).viewTransitionName);
  assert.equal(named, 'none', `The section should not hold a view-transition snapshot (${named}).`);
  console.log('The section carries no view-transition snapshot');

  await page.locator('#app a[href="#/roofing"]').first().click();
  await page.waitForFunction(() => location.hash === '#/roofing', null, { timeout: 10_000 });
  await page.waitForSelector('#app .shell', { timeout: 10_000 });
  const namedAfter = await page.evaluate(() => getComputedStyle(document.querySelector('#app .view')).viewTransitionName);
  assert.equal(namedAfter, 'none', 'The section should still hold no snapshot after a section change.');
  console.log('A section change keeps the shell and the section steady');

  await openQuick(page);
  assert.equal(await strengthLabel(page), 'tap strength standard', 'The tap strength does not start at standard.');

  await cycleStrength(page);
  assert.equal(await strengthLabel(page), 'tap strength strong', 'The tap strength did not cycle to strong.');
  await closeQuick(page);
  assert.deepEqual(await tapFeedback(page), [28], 'A strong tap is not scaled up.');
  console.log('Strong scales the tap up');
  assert.deepEqual(await sendFeedback(page), [21, 53, 21, 53, 46], 'A success at strong strength is not the longer pattern, scaled up.');
  console.log('A success is longer than a tap and scales with the strength');

  // Back to the public landing, so the reload below starts on a page with the
  // shell rather than on the sign-in screen the guest pages redirect to.
  await page.waitForTimeout(500);
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await openQuick(page);
  assert.equal(await strengthLabel(page), 'tap strength strong', 'The tap strength was lost on reload.');

  await cycleStrength(page);
  assert.equal(await strengthLabel(page), 'tap strength light', 'The tap strength did not cycle back to light.');
  await closeQuick(page);
  assert.deepEqual(await tapFeedback(page), [9], 'A light tap is not scaled down.');
  console.log('The strength survives a reload and scales the tap down');
  assert.deepEqual(await sendFeedback(page), [7, 17, 7, 17, 14], 'A success at light strength is not the longer pattern, scaled down.');
  assert.deepEqual(await warnFeedback(page), [18, 45, 18], 'A warning at light strength is not held at standard.');
  console.log('A warning is never quieter than standard, even at light');

  await page.waitForTimeout(500);
  await openQuick(page);
  await cycleStrength(page);
  assert.equal(await strengthLabel(page), 'tap strength standard', 'The strength did not cycle back to standard.');
  await closeQuick(page);
  assert.deepEqual(await tapFeedback(page), [16], 'A standard tap is not the plain pattern.');
  assert.equal(await page.locator('#app .shell').count(), 1, 'The section change left the app without its shell.');
  console.log('Standard is the plain tap, and sections still change inside the shell');
  assert.deepEqual(await sendFeedback(page), [12, 30, 12, 30, 26], 'A success at standard strength is not the official pattern.');
  console.log('A success at standard strength is the longer, five-part pattern');

  // The same action can be asked for a success again while the screen redraws.
  // It already buzzed, so the phone stays quiet until a fresh action starts.
  await page.evaluate(() => {
    window.__vibes = [];
    window.__tsfHaptic('success');
    window.__tsfRender();
    window.__tsfHaptic('success');
  });
  assert.deepEqual(await page.evaluate(() => window.__vibes || []), [], 'A screen redraw replayed the same success buzz.');
  console.log('A redraw does not replay the success buzz from the same action');
  assert.deepEqual(await sendFeedback(page), [12, 30, 12, 30, 26], 'A fresh action did not get its own success buzz.');
  console.log('A fresh action gets its own success buzz');

  console.log(`Smooth sections and tap strength test passed on ${TARGET}`);
} finally {
  await browser.close();
}
