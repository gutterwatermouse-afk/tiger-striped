// A picture with a feedback note: the box takes a screenshot, shows a preview,
// removes it, sends it resized, and the office inbox shows it with the note.
// Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .brand', { timeout: 20_000 });
  await page.waitForTimeout(700);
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

  // A picture real enough to exercise the resize: a drawn 420x300 canvas.
  const pngBase64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 420;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#e2953f';
    ctx.fillRect(0, 0, 420, 300);
    ctx.fillStyle = '#141414';
    ctx.font = '30px sans-serif';
    ctx.fillText('Screenshot of the quote page', 20, 60);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const png = Buffer.from(pngBase64, 'base64');

  await page.click('[data-action="feedback-open"]');
  await page.waitForSelector('#feedback-photo', { state: 'attached', timeout: 10_000 });
  assert.equal(await page.isVisible('#feedback-photo-preview img'), false, 'A picture appeared before one was picked.');

  await page.setInputFiles('#feedback-photo', { name: 'screenshot.png', mimeType: 'image/png', buffer: png });
  await page.waitForSelector('#feedback-photo-preview img', { timeout: 10_000 });
  await page.waitForFunction(() => {
    const img = document.querySelector('#feedback-photo-preview img');
    return Boolean(img && img.complete && img.naturalWidth > 100);
  }, null, { timeout: 10_000 }).catch(() => {});
  const preview = await page.evaluate(() => {
    const img = document.querySelector('#feedback-photo-preview img');
    return { src: img.getAttribute('src') || '', width: img.naturalWidth, remove: !document.getElementById('feedback-photo-remove').hidden };
  });
  assert.match(preview.src, /^data:image\/jpeg/, 'The picture was not resized to a JPEG before it was kept.');
  assert.ok(preview.width > 100, `The preview did not load: ${preview.width}px wide`);
  assert.equal(preview.remove, true, 'There is no way to remove the picture before sending.');

  // Removing it puts the box back.
  await page.click('#feedback-photo-remove');
  await page.waitForFunction(() => !document.querySelector('#feedback-photo-preview img'), null, { timeout: 5_000 });

  // Attach again, then send with words.
  await page.setInputFiles('#feedback-photo', { name: 'screenshot.png', mimeType: 'image/png', buffer: png });
  await page.waitForSelector('#feedback-photo-preview img', { timeout: 10_000 });
  const words = 'This screen cut off the price column when the window was narrow.';
  await page.fill('#feedback-text', words);
  await page.click('#modal-root .modal button[type="submit"]');
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  const sent = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    const note = (state.feedback || [])[0] || {};
    return { text: note.text, photo: note.photo || '', status: note.status };
  }, KEY);
  assert.equal(sent.text, words, 'The feedback words were not kept.');
  assert.match(sent.photo, /^data:image\/jpeg/, 'The picture was not kept with the note.');
  assert.ok(sent.photo.length > 2000, `The kept picture looks empty (${sent.photo.length} chars).`);
  assert.equal(sent.status, 'new', 'A new note should arrive as New.');

  // The office sees it in the inbox, with the picture on the note.
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key));
    state.role = 'sales';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, email: 'desk@example.com' };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);

  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
  await page.evaluate(() => {
    location.hash = '#/inbox';
  });
  await page.waitForFunction(() => location.hash === '#/inbox', null, { timeout: 10_000 });
  await page.waitForSelector('.fb-shot', { timeout: 15_000 });

  const shot = await page.evaluate(() => {
    const box = document.querySelector('.fb-shot');
    const summary = box.querySelector('summary img');
    box.querySelector('summary').click();
    const full = box.querySelector('img:last-of-type');
    return {
      thumb: summary ? summary.getAttribute('src') : '',
      open: box.open,
      fullWidth: full ? full.naturalWidth : 0,
      note: document.querySelector('.fb-word')?.textContent.trim() || '',
    };
  });
  assert.match(shot.thumb, /^data:image\/jpeg/, 'No picture thumbnail on the feedback note.');
  assert.equal(shot.open, true, 'The picture does not open when it is clicked.');
  assert.ok(shot.fullWidth > 100, `The opened picture did not load: ${shot.fullWidth}px wide`);
  assert.match(shot.note, /cut off the price column/, 'The office sees a picture with no note under it.');

  console.log(`feedback picture: ${sent.photo.length} chars kept, shown at ${shot.fullWidth}px in the inbox`);
  console.log('feedback picture check passed');
} finally {
  await browser.close();
}
