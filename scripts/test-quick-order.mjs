// The quick floor check: pins drag into a new order, unused actions fall behind
// the ones this role reaches for, a long palette scrolls, and the same palette
// opens from other screens and on a phone. Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function openQuick(page) {
  await page.keyboard.press('Control+Shift+K');
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.waitForFunction(() => document.querySelectorAll('#modal-root .quick-tile').length > 3, null, { timeout: 10_000 });
}

async function closeQuick(page) {
  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
}

async function labels(page) {
  return page.evaluate(() => [...document.querySelectorAll('#modal-root .quick-tile .quick-copy b')].map((b) => b.textContent.trim()));
}

async function pins(page) {
  return page.evaluate(() => {
    try {
      const state = JSON.parse(localStorage.getItem('tsf-viking-demo-v1'));
      return state?.preferences?.quickPins || [];
    } catch (err) {
      return [];
    }
  });
}

async function pin(page, key) {
  await page.locator(`[data-action="quick-pin"][data-id="${key}"]`).click();
  await page.waitForTimeout(350);
}

async function seed(page, role = 'admin') {
  // A previous run may have left a deliberately broken record behind.
  const existing = await page.evaluate((k) => localStorage.getItem(k), KEY);
  if (!existing) {
    await page.evaluate(() => localStorage.clear());
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell', { timeout: 20_000 });
    await page.waitForTimeout(600);
  }
  async function writeSeed() {
    await page.evaluate(async ({ key, role }) => {
      const state = JSON.parse(localStorage.getItem(key));
      state.resetEpoch = '2026-11-21-zero-4';
      state.role = role;
      state.ownerEmail = 'owner@example.com';
      state.ownerName = 'Owner Account';
      state.preferences = state.preferences || {};
      state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
      state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
      localStorage.setItem(key, JSON.stringify(state));
      await new Promise((resolve) => {
        const req = indexedDB.deleteDatabase('tsf-demo-store');
        req.onsuccess = resolve;
        req.onerror = resolve;
        req.onblocked = resolve;
      });
    }, { key: KEY, role });
  }
  // The screen that was already open can save its old state just after the seed.
  // Write, open, and check again when that happens.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await writeSeed();
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell', { timeout: 20_000 });
    await page.waitForTimeout(700);
    const who = await page.evaluate((key) => {
      try {
        const s = JSON.parse(localStorage.getItem(key));
        return { role: s.role, onboarded: s.auth?.onboarded, signedOut: s.auth?.signedOut };
      } catch (err) {
        return {};
      }
    }, KEY);
    if (who.role === role && who.onboarded && !who.signedOut) return;
  }
  throw new Error(`The ${role} seed did not stick.`);
}

const browser = await firefox.launch({
  executablePath: firefox.executablePath(),
  headless: true,
});

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await seed(page);

  await openQuick(page);
  await pin(page, 'quick-ask');
  await pin(page, 'quick-search');
  assert.deepEqual((await labels(page)).slice(0, 2), ['Search everything', 'Ask Reno'], 'The two pins did not lead.');
  assert.deepEqual(await pins(page), ['quick-search', 'quick-ask'], 'The pins were not saved newest first.');

  // Drag the older pin by its handle onto the newer one: the order flips and stays.
  // Pointer moves are retried because a fast synthetic drag can drop its first move.
  async function dragPin(fromKey, toKey) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const before = (await pins(page)).join('|');
      const handle = await page.locator(`[data-quick-key="${fromKey}"] .quick-pin`).boundingBox();
      const target = await page.locator(`[data-quick-key="${toKey}"]`).boundingBox();
      assert.ok(handle && target, 'The pinned tiles are not on screen to drag.');
      await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(120);
      await page.mouse.move(handle.x + handle.width / 2 + 14, handle.y + handle.height / 2 + 8, { steps: 6 });
      await page.waitForTimeout(80);
      await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 18 });
      await page.waitForTimeout(140);
      await page.mouse.up();
      await page.waitForTimeout(900);
      if ((await pins(page)).join('|') !== before) return;
    }
  }
  await dragPin('quick-ask', 'quick-search');
  await page.waitForSelector('#modal-root .quick-tile', { timeout: 10_000 });
  assert.deepEqual((await labels(page)).slice(0, 2), ['Ask Reno', 'Search everything'], 'Dragging did not reorder the pins.');
  assert.deepEqual(await pins(page), ['quick-ask', 'quick-search'], 'The dragged order was not saved.');
  await closeQuick(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(800);
  await openQuick(page);
  assert.deepEqual((await labels(page)).slice(0, 2), ['Ask Reno', 'Search everything'], 'The dragged order was lost on reload.');
  console.log('Dragging a pin reorders it, and the order survives a reload');

  await pin(page, 'quick-ask');
  await pin(page, 'quick-search');
  assert.deepEqual(await pins(page), [], 'The pins did not clear for the use check.');

  // What the floor reaches for comes first: use feedback once, then it leads.
  assert.ok((await labels(page)).includes('Send feedback'), 'Send feedback is missing from the palette.');
  assert.notEqual((await labels(page))[0], 'Send feedback', 'Feedback already leads before it is used.');
  await page.locator('[data-quick-key="feedback-open"] .quick-tile').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  await page.locator('#modal-root [data-modal-close]').first().click();
  await page.waitForSelector('#modal-root .modal', { state: 'detached', timeout: 10_000 });
  await page.waitForTimeout(500);
  await openQuick(page);
  assert.equal((await labels(page))[0], 'Send feedback', 'The action that was used does not lead.');
  console.log('The action this role uses most leads the floor');

  // A long palette scrolls instead of running off the screen: pin eight actions.
  const keys = await page.evaluate(() => [...document.querySelectorAll('#modal-root [data-action="quick-pin"]')].map((b) => b.dataset.id));
  for (let i = 0; i < 12 && (await pins(page)).length < 8; i += 1) {
    const list = await pins(page);
    const next = keys.find((k) => !list.includes(k));
    if (!next) break;
    await pin(page, next);
  }
  const pinnedCount = (await pins(page)).length;
  assert.ok(pinnedCount >= 7, `Expected a full palette of pins, got ${pinnedCount}`);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(400);
  const scroll = await page.evaluate(() => {
    const grid = document.querySelector('#modal-root .quick-grid');
    const modal = document.querySelector('#modal-root .modal');
    grid.scrollTop = grid.scrollHeight;
    const last = grid.lastElementChild;
    const r = last.getBoundingClientRect();
    return {
      scrolls: grid.scrollHeight > grid.clientHeight,
      lastVisible: r.top >= 0 && r.bottom <= window.innerHeight,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      modalFits: modal.getBoundingClientRect().width <= window.innerWidth,
    };
  });
  assert.equal(scroll.scrolls, true, 'A long palette does not scroll.');
  assert.equal(scroll.lastVisible, true, 'The last action cannot be scrolled into view.');
  assert.ok(scroll.overflowX <= 1, `The palette is ${scroll.overflowX}px wider than the phone.`);
  assert.equal(scroll.modalFits, true, 'The palette is wider than the phone screen.');
  console.log('A long palette scrolls on a phone and stays inside the screen');

  // The same palette opens from the other screens, not only the welcome.
  await closeQuick(page);
  await page.setViewportSize({ width: 1200, height: 900 });
  for (const route of ['#/roofing', '#/money', '#/today']) {
    await page.evaluate((hash) => { location.hash = hash; }, route);
    await page.waitForTimeout(800);
    await openQuick(page);
    assert.ok((await labels(page)).length > 3, `The palette did not open on ${route}.`);
    await closeQuick(page);
    console.log(`The palette opens from ${route}`);
  }

  // With every push kind turned off, the bell shows as muted but keeps the count.
  await page.evaluate(async () => {
    const key = 'tsf-viking-demo-v1';
    const state = JSON.parse(localStorage.getItem(key));
    state.preferences = state.preferences || {};
    state.preferences.notify = { messages: false, updates: false, appointments: false };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(800);
  const bell = await page.evaluate(() => {
    const b = document.querySelector('[data-action="bell"]');
    return { label: b?.getAttribute('aria-label') || '', paths: b?.querySelectorAll('svg path').length || 0 };
  });
  assert.match(bell.label, /muted/i, `The bell does not say it is muted (${bell.label}).`);
  assert.equal(bell.paths, 3, `The muted bell does not carry the slash (${bell.paths} paths).`);
  console.log('A muted bell shows when every push kind is off');

  // A screen that throws hands the office a short brief and more ways forward.
  await page.evaluate(async () => {
    const key = 'tsf-viking-demo-v1';
    const state = JSON.parse(localStorage.getItem(key));
    state.audit = [null];
    state.cleanSlate = true;
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(700);
  await page.evaluate(() => { location.hash = '#/audit'; });
  await page.waitForSelector('.error-card', { timeout: 10_000 });
  const ways = await page.evaluate(() => [...document.querySelectorAll('.error-card a, .error-card button')].map((el) => el.textContent.trim()));
  assert.ok(ways.length >= 4, `The error card has only ${ways.length} ways forward.`);
  assert.ok(ways.some((w) => /brief/i.test(w)), 'There is no brief button on the error card.');
  await page.locator('[data-action="error-brief"]').click();
  await page.waitForTimeout(800);
  const brief = await page.evaluate(() => {
    const pre = document.querySelector('#modal-root pre');
    const toasts = [...document.querySelectorAll('#toasts .toast')].map((t) => t.textContent);
    return { pre: pre ? pre.textContent : '', toasts };
  });
  assert.ok(/Tiger Striped error brief/.test(brief.pre) || brief.toasts.some((t) => /Brief copied/.test(t)), 'The brief was not offered.');
  console.log('A broken screen offers a brief and more ways forward');

  console.log(`Quick floor check passed on ${TARGET}`);
} finally {
  await browser.close();
}
