// Reno's tour invitation on the public site: every button on it works for a
// person browsing without signing in. The card points them at sign-in, Not now
// waves it away, and it stays away. Runs a real browser against the local or
// deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (err) => errors.push(err.message));
await page.route('**/api/**', (r) => r.abort());

try {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: true, loginDue: false };
    state.customerSession = '';
    state.staffSession = '';
    localStorage.setItem(key, JSON.stringify(state));
    Object.keys(localStorage).forEach((k) => { if (k.startsWith('ts-tour-seen')) localStorage.removeItem(k); });
  }, KEY);
  await page.goto(`${TARGET}#/roofing`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

  /* Reno offers the tour a couple of seconds after the page settles. */
  await page.waitForSelector('#tour-invite', { timeout: 8_000 });
  const invite = page.locator('#tour-invite');
  const inviteText = (await invite.innerText()).replace(/\s+/g, ' ');
  assert.match(inviteText, /not now/i, `The tour invitation has no Not now button: ${inviteText.slice(0, 240)}`);

  /* A visitor cannot start the portal tour, so the card offers the way in. */
  const signin = invite.locator('a[href="#/signin"]');
  assert.equal(await signin.count(), 1, 'The tour invitation offers no way to sign in.');
  assert.match(await signin.innerText(), /sign in/i, 'The way in is not called Sign in.');
  await signin.click();
  await page.waitForTimeout(700);
  assert.equal(await page.locator('#tour-invite').count(), 0, 'The card stayed after the Sign in link.');
  assert.ok((await page.evaluate(() => location.hash)).startsWith('#/signin'), 'The Sign in link did not open sign-in.');
  assert.ok(!/public preview/i.test(await page.locator('body').innerText()), 'Signing in was refused on the public page.');

  /* Back on a trade page the card offers itself again, and Not now closes it. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/roofing`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForSelector('#tour-invite', { timeout: 8_000 });
  await page.locator('#tour-invite [data-action="tour-dismiss"]').click();
  await page.waitForSelector('#tour-invite', { state: 'detached', timeout: 4_000 }).catch(() => {});
  assert.equal(await page.locator('#tour-invite').count(), 0, 'Not now did not wave the tour invitation away.');
  assert.ok(!/public preview/i.test(await page.locator('body').innerText()), 'Not now was refused as a public action.');

  /* It must not flicker back on its own, or on the next visit. */
  await page.waitForTimeout(2600);
  assert.equal(await page.locator('#tour-invite').count(), 0, 'The tour invitation came back after Not now.');
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(2600);
  assert.equal(await page.locator('#tour-invite').count(), 0, 'The tour invitation came back on the next visit.');
  const seen = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('ts-tour-seen')));
  assert.ok(seen.length > 0, 'Not now did not remember the answer.');

  assert.deepEqual(errors, [], `The page threw: ${errors.join(' | ')}`);
  console.log('The public tour invitation offers sign-in and Not now waves it away');
  console.log(`Tour invitation check passed on ${TARGET}`);
} finally {
  await browser.close();
}
