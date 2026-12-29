// Field errors and empty states: a submit with missing or wrong values marks the
// field itself, the message clears once it is fixed, nothing is sent, and an
// empty list still shows its drawing and a way forward. Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();

async function waitForApp(page) {
  await page.waitForSelector('#app .brand, #app .shell', { timeout: 20_000 });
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

  // --- empty field on submit ------------------------------------------------
  await page.goto(`${TARGET.replace(/\/$/, '')}/#/quote`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('form[data-action="quote-submit"] #q-name', { timeout: 20_000 });
  await page.click('form[data-action="quote-submit"] button[type="submit"]');

  await page.waitForSelector('.field.invalid .field-error', { timeout: 5_000 });
  const messages = await page.$$eval('.field-error', (els) => els.map((el) => el.textContent.trim()));
  assert.ok(messages.length >= 3, `Expected every empty required field to be marked, got ${messages.length}`);
  assert.ok(messages.every((m) => /is needed\.$/.test(m)), `Expected plain "is needed" messages, got ${JSON.stringify(messages)}`);

  const first = await page.evaluate(() => {
    const field = document.querySelector('.field.invalid');
    const control = field ? field.querySelector('input, select, textarea') : null;
    return {
      id: control ? control.id : '',
      label: field && field.firstElementChild ? field.firstElementChild.textContent.trim() : '',
      message: field && field.querySelector('.field-error') ? field.querySelector('.field-error').textContent.trim() : '',
    };
  });
  assert.ok(first.id, 'No required field was marked after the submit.');
  assert.equal(first.message, `${first.label} is needed.`, `The message does not name its own field: ${first.message}`);
  // The first bad field is handed the cursor, so a keyboard or a screen reader
  // lands exactly where the fix starts.
  await page.waitForFunction((id) => document.activeElement && document.activeElement.id === id, first.id, { timeout: 3_000 });

  const sent = await page.evaluate(() => document.body.innerText.includes('Request sent'));
  assert.equal(sent, false, 'An incomplete quote request was sent anyway.');

  // The message goes as soon as the field is fixed.
  await page.fill(`#${first.id}`, 'Sam Cardinal');
  await page.waitForFunction((id) => {
    const field = document.querySelector(`#${id}`)?.closest('.field');
    return field && !field.classList.contains('invalid') && !field.querySelector('.field-error');
  }, first.id, { timeout: 5_000 });

  // --- wrong format ---------------------------------------------------------
  await page.fill('#q-name', 'Sam Cardinal');
  await page.fill('#q-phone', '(780) 555-0123');
  await page.fill('#q-address', '11821 123 St NW, Edmonton, AB');
  await page.fill('#q-email', 'not-an-email');
  await page.click('form[data-action="quote-submit"] button[type="submit"]');
  await page.waitForFunction(() => {
    const field = document.querySelector('#q-email')?.closest('.field');
    const node = field && field.querySelector('.field-error');
    return Boolean(node && /email address/i.test(node.textContent));
  }, null, { timeout: 5_000 });

  await page.fill('#q-email', 'sam@example.com');
  await page.waitForFunction(() => !document.querySelector('.field.invalid'), null, { timeout: 5_000 });

  // --- a finished empty state ----------------------------------------------
  await page.goto(`${TARGET.replace(/\/$/, '')}/#/quotes`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.empty', { timeout: 20_000 });
  const empty = await page.evaluate(() => {
    const box = document.querySelector('.empty');
    return {
      icon: Boolean(box.querySelector('.empty-ico svg')),
      title: box.querySelector('b')?.textContent.trim() || '',
      sub: box.querySelector('.empty-sub')?.textContent.trim() || '',
      framed: Boolean(box.closest('.card')),
    };
  });
  assert.equal(empty.icon, true, 'The empty state has no drawing.');
  assert.ok(empty.title, 'The empty state has no reason.');
  assert.ok(empty.sub, 'The empty state has no sentence under it.');
  assert.equal(empty.framed, true, 'The empty state floats on the page instead of sitting in a card.');

  console.log(`form errors: ${messages.length} marked, first message "${messages[0]}"`);
  console.log(`empty state: "${empty.title}"`);
  console.log('form error and empty state checks passed');
} finally {
  await browser.close();
}
