// The office feedback inbox: a note arrives with its status, can be marked read,
// and can be answered. The reply is kept on the note, and a signed-in sender
// gets it in their own inbox. Runs a real browser against a seeded sales desk.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .brand', { timeout: 20_000 });
  await page.waitForTimeout(700);
}

async function open(page, hash) {
  await page.evaluate((next) => {
    location.hash = next;
  }, hash);
  await page.waitForFunction((next) => location.hash === next, hash, { timeout: 10_000 });
  await page.waitForTimeout(500);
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

  // A sales desk with two notes already sent: one new, one already read.
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key));
    state.role = 'sales';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, email: 'desk@example.com' };
    state.feedback = [
      {
        id: 'FB-TEST-NEW',
        at: new Date().toISOString(),
        page: '#/quotes',
        role: 'customer',
        kind: 'idea',
        text: 'The bid sheet needs a place for a note from the crew.',
        by: 'sam@example.com',
        status: 'new',
      },
      {
        id: 'FB-TEST-READ',
        at: new Date(Date.now() - 3 * 864e5).toISOString(),
        page: '#/market',
        role: 'contractor',
        kind: 'praise',
        text: 'The photo upload on the job page is quick.',
        by: '',
        status: 'read',
      },
    ];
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
  await open(page, '#/inbox');
  await page.waitForSelector('.fb-row', { timeout: 15_000 });

  const rows = await page.$$eval('.fb-row', (els) => els.map((el) => ({
    text: el.innerText.replace(/\s+/g, ' ').trim(),
    status: el.querySelector('.badge')?.textContent.trim() || '',
  })));
  assert.equal(rows.length, 2, `Expected two feedback rows, got ${rows.length}`);
  assert.equal(rows[0].status, 'New', `Newest note should start as New, got "${rows[0].status}"`);
  assert.match(rows[0].text, /bid sheet needs a place for a note/, 'The note words are not shown.');
  assert.match(rows[0].text, /sam@example\.com/, 'The office cannot see who sent the note.');
  assert.match(rows[0].text, /quotes/, 'The page the note came from is not shown.');
  assert.equal(rows[1].status, 'Read', `The older note should stay Read, got "${rows[1].status}"`);

  // Mark read: the badge changes and the record keeps it.
  await page.click('.fb-row [data-action="feedback-read"]');
  await page.waitForFunction(() => document.querySelector('.fb-row .badge')?.textContent.trim() === 'Read', null, { timeout: 5_000 });
  const marked = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    return state.feedback.find((f) => f.id === 'FB-TEST-NEW').status;
  }, KEY);
  assert.equal(marked, 'read', 'Marking read did not save on the note.');

  // A reply cannot go out empty: the field says why, in the app's own voice.
  await page.click('.fb-row [data-action="feedback-reply"]');
  await page.waitForSelector('#modal-root .modal #fb-reply-text', { timeout: 10_000 });
  await page.click('#modal-root .modal button[type="submit"]');
  await page.waitForSelector('#modal-root .modal .field-error', { timeout: 5_000 });
  const fieldError = await page.textContent('#modal-root .modal .field-error');
  assert.match(String(fieldError), /needed/i, `Expected a plain field message, got "${fieldError}"`);

  const replyText = 'Thanks — the note box is on the bid sheet now.';
  await page.fill('#fb-reply-text', replyText);
  await page.click('#modal-root .modal button[type="submit"]');
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

  await page.waitForFunction(() => document.querySelector('.fb-row .badge')?.textContent.trim() === 'Replied', null, { timeout: 5_000 });
  const replyShown = await page.textContent('.fb-row .fb-reply');
  assert.match(String(replyShown), /bid sheet now/, 'The office reply is not shown on the note.');

  const saved = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    const note = state.feedback.find((f) => f.id === 'FB-TEST-NEW');
    const alert = (state.alerts || [])[0] || {};
    return { status: note.status, reply: note.reply || {}, alert };
  }, KEY);
  assert.equal(saved.status, 'replied', 'The reply did not set the note to Replied.');
  assert.equal(saved.reply.text, replyText, 'The reply text was not kept on the note.');
  assert.ok(saved.reply.at, 'The reply has no time on it.');
  assert.equal(saved.alert.title, 'Reply to your feedback', 'The sender got no inbox message.');
  assert.equal(saved.alert.body, replyText, 'The inbox message does not carry the reply.');
  assert.equal(saved.alert.customerEmail, 'sam@example.com', 'The reply was not addressed to the customer who wrote it.');

  console.log(`feedback inbox: ${rows.length} notes listed, "${rows[0].status}" -> replied`);
  console.log('feedback inbox check passed');
} finally {
  await browser.close();
}
