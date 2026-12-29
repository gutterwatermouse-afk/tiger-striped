// A messenger reply can carry a picture, with or without words, and the picture
// stays in the thread after a reload. Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
// A 2x2 PNG, small enough to resize instantly and cheap to keep in the thread.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');

async function seed(page) {
  // Start from the app's own demo data, then sign in as the office.
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(900);
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key));
    if (!state) throw new Error('The app did not seed its demo data.');
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    // A signed office with one live thread: the demo roster starts empty, so the
    // conversation is written here and everything after it is real app behaviour.
    const at = new Date(Date.now() - 36e5).toISOString();
    state.messenger = {
      seeded: true,
      threads: [{
        id: 'MSG-001',
        partyType: 'sales',
        partyId: 'SA-1',
        partyName: 'Dana Whitfield',
        topic: 'Work order',
        subject: 'Fenwick hail claim',
        status: 'Open',
        createdAt: at,
        updatedAt: at,
        createdBy: 'Tiger Striped office',
        messages: [{ id: 'MM-001', from: 'admin', at, body: 'The adjuster report is in.', author: 'Tiger Striped office', photo: '' }],
      }],
    };
    localStorage.setItem(key, JSON.stringify(state));
    // The app keeps its working copy in IndexedDB, so drop it after writing the sign-in.
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(800);
}

async function lastMessage(page) {
  return page.evaluate((key) => {
    const box = JSON.parse(localStorage.getItem(key))?.messenger;
    const threads = box?.threads || [];
    const messages = threads.flatMap((t) => (t.messages || []).map((m) => ({ ...m, thread: t.id })));
    return messages.sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null;
  }, KEY);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 950 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await seed(page);

  // The install banner and the tour invite float over a fresh page.
  await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
  await page.evaluate(() => { location.hash = '#/messenger'; });
  await page.waitForTimeout(1200);
  await page.waitForSelector('#msg-body', { timeout: 10_000 });

  // Nothing written and no picture is refused with a plain warning.
  await page.locator('form[data-action="msg-send"] button[type="submit"]').click();
  await page.waitForTimeout(400);
  const warned = await page.evaluate(() => [...document.querySelectorAll('#toasts .toast')].some((t) => /message or add a picture/i.test(t.textContent)));
  assert.equal(warned, true, 'An empty reply was not refused.');

  // A picture alone is a valid reply.
  await page.setInputFiles('#msg-photo', { name: 'site.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForSelector('.msg-shot-preview', { timeout: 10_000 });
  const before = await page.locator('.msg-chat .msg').count();
  await page.locator('form[data-action="msg-send"] button[type="submit"]').click();
  await page.waitForTimeout(700);
  const shot = await lastMessage(page);
  assert.ok(shot, 'No message was saved.');
  assert.equal(String(shot.body || '').trim(), '', 'A picture-only reply picked up words.');
  assert.match(String(shot.photo || ''), /^data:image\/jpeg;base64,/, 'The picture was not saved as a resized JPEG.');
  assert.ok(shot.photo.length < 400_000, `The saved picture is too large (${shot.photo.length} bytes).`);
  assert.equal(await page.locator('.msg-chat .msg').count(), before + 1, 'The picture reply did not join the thread.');
  assert.equal(await page.locator('.msg-chat .msg-shot').count() >= 1, true, 'The picture is not shown in the thread.');
  console.log('A picture alone is sent and shown in the thread');

  // Words and a picture together, and the thread list says what the last reply was.
  await page.setInputFiles('#msg-photo', { name: 'paperwork.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForSelector('.msg-shot-preview', { timeout: 10_000 });
  await page.locator('#msg-body').fill('Shingles are at the curb, photo attached.');
  await page.locator('form[data-action="msg-send"] button[type="submit"]').click();
  await page.waitForTimeout(800);
  const both = await lastMessage(page);
  assert.match(String(both.body || ''), /Shingles are at the curb/, 'The words were lost when a picture was attached.');
  assert.match(String(both.photo || ''), /^data:image\/jpeg;base64,/, 'The second picture was not saved.');
  console.log('Words and a picture travel together');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#msg-body', { timeout: 20_000 });
  await page.waitForTimeout(700);
  assert.equal(await page.locator('.msg-chat .msg-shot').count() >= 2, true, 'The pictures were lost on reload.');
  const listLine = await page.evaluate(() => [...document.querySelectorAll('.msg-thread .last')].map((e) => e.textContent.trim()).join('|'));
  assert.match(listLine, /Shingles are at the curb/, 'The thread list does not show the latest reply.');
  console.log('The pictures stay in the thread after a reload');

  // On a phone the photo button, the preview and the reply box all stay on screen.
  await page.setViewportSize({ width: 390, height: 900 });
  await page.waitForTimeout(500);
  await page.setInputFiles('#msg-photo', { name: 'site.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForSelector('.msg-shot-preview', { timeout: 10_000 });
  const fits = await page.evaluate(() => {
    const pick = document.querySelector('.msg-photo-row .photo-pick');
    const send = document.querySelector('form[data-action="msg-send"] button[type="submit"]');
    const box = document.querySelector('#msg-body');
    const inside = (el) => el && el.getBoundingClientRect().right <= window.innerWidth + 1 && el.getBoundingClientRect().left >= -1;
    return {
      noSideScroll: document.documentElement.scrollWidth <= window.innerWidth + 1,
      pick: inside(pick),
      send: inside(send),
      input: inside(box),
      preview: inside(document.querySelector('.msg-shot-preview')),
    };
  });
  assert.equal(fits.noSideScroll, true, 'The messenger scrolls sideways on a phone.');
  assert.equal(fits.pick && fits.send && fits.input && fits.preview, true, `The picture controls do not fit a phone: ${JSON.stringify(fits)}`);
  console.log('The picture controls fit a phone');

  console.log(`Messenger picture check passed on ${TARGET}`);
} finally {
  await browser.close();
}
