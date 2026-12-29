// After signing out, the sign-in screen keeps a standing note; it survives a
// reload and clears once the account is signed in again. Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function signInAsOffice(page) {
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key));
    if (!state) throw new Error('The app did not seed its demo data.');
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com', signedOutAt: '', signedOutWho: '', signedOutReason: '' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(700);
}

async function notice(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.signed-out-note');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      text: el.textContent.replace(/\s+/g, ' ').trim(),
      width: Math.round(r.width),
      height: Math.round(r.height),
      noSideScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
    };
  });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await signInAsOffice(page);
  await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });

  // The demo rehydrates in the background; if the first load lands on the
  // welcome screen, signing in again puts the office back on the app.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (await page.locator('aside.sidebar [data-action="signout"]').count()) break;
    await signInAsOffice(page);
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell', { timeout: 20_000 });
    await page.waitForTimeout(500);
  }
  assert.equal(await notice(page), null, 'A signed-in office should not see a sign-out note.');

  await page.locator('aside.sidebar [data-action="signout"]').first().click();
  await page.waitForSelector('.signed-out-note', { timeout: 15_000 });
  await page.waitForTimeout(400);
  let note = await notice(page);
  assert.ok(note, 'The sign-in screen did not show the sign-out note.');
  assert.match(note.text, /You are signed out of owner@example\.com\./, `The note does not name the account: ${note.text}`);
  assert.match(note.text, /You signed out on this device\./, `The note does not say what happened: ${note.text}`);
  assert.match(note.text, /records are safe on the server/i, `The note does not reassure: ${note.text}`);
  console.log('Signing out leaves a standing note on the sign-in screen');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.signed-out-note', { timeout: 20_000 });
  note = await notice(page);
  assert.ok(note && /You are signed out/.test(note.text), 'The sign-out note was lost on reload.');
  console.log('The note stays after a reload');

  await page.setViewportSize({ width: 390, height: 860 });
  await page.waitForTimeout(400);
  note = await notice(page);
  assert.ok(note, 'The sign-out note is missing on a phone.');
  assert.equal(note.noSideScroll, true, 'The sign-in screen scrolls sideways on a phone.');
  assert.ok(note.width <= 358, `The sign-out note is too wide for a phone (${note.width}px).`);
  console.log('The note fits a phone');

  // Signing in again clears it; this writes the same sign-in the form would.
  await signInAsOffice(page);
  assert.equal(await notice(page), null, 'The sign-out note stayed after signing in again.');
  console.log('Signing in again clears the note');

  console.log(`Sign-out notice check passed on ${TARGET}`);
} finally {
  await browser.close();
}
