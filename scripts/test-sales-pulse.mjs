// The sales floor on Today: an administrator sees the room's calls, leads and
// wins for the day without opening the sales den, and a sales associate sees
// only their own line. Runs a real browser.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .brand', { timeout: 20_000 });
  await page.waitForTimeout(800);
}

async function seed(page, source) {
  await page.evaluate(async ({ key, text }) => {
    const state = JSON.parse(localStorage.getItem(key));
    const apply = new Function('state', text);
    apply(state);
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, text: source });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);
}

async function pulse(page) {
  return page.evaluate(() => {
    const card = document.querySelector('.today-sales');
    if (!card) return null;
    return {
      numbers: [...card.querySelectorAll('.sales-live-grid b')].map((b) => b.textContent.trim()),
      rows: [...card.querySelectorAll('tbody tr')].map((row) => row.innerText.replace(/\s+/g, ' ').trim()),
      heading: card.querySelector('h3')?.textContent.trim() || '',
      denLink: Boolean(card.querySelector('a[href="#/sales-den"]')),
    };
  });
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

  await seed(page, `
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.roofing = state.roofing || {};
    state.roofing.salesStaff = [
      { id: 'S-01', name: 'Dana Whitfield', email: 'dana@example.com', region: 'Edmonton' },
      { id: 'S-02', name: 'Lee Tran', email: 'lee@example.com', region: 'Calgary' },
    ];
    const now = Date.now();
    /* The app counts today in the company's Alberta time zone, not UTC. A UTC
       seed misses the first hours of the Alberta day, so use the same zone. */
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date(now));
    state.salesDesk = {
      calls: [
        { id: 'C1', salesId: 'S-01', date, at: new Date(now - 5 * 60000).toISOString(), contact: 'M. Okafor', topic: 'Hail damage', direction: 'Outbound', outcome: 'Callback' },
        { id: 'C2', salesId: 'S-01', date, at: new Date(now - 50 * 60000).toISOString(), contact: 'J. Belanger', topic: 'Roof age', direction: 'Inbound', outcome: 'Quote booked' },
        { id: 'C3', salesId: 'S-02', date, at: new Date(now - 12 * 60000).toISOString(), contact: 'R. Singh', topic: 'Eavestrough', direction: 'Outbound', outcome: 'Follow up' },
      ],
      leads: [
        { id: 'L1', salesId: 'S-01', date, at: new Date(now - 8 * 60000).toISOString(), name: 'M. Okafor', result: 'Won', value: 12000 },
        { id: 'L2', salesId: 'S-02', date, at: new Date(now - 20 * 60000).toISOString(), name: 'R. Singh', result: 'Lost', value: 4000 },
      ],
      notes: [],
      appointments: [],
      expenses: [],
      closeouts: [],
      payouts: [],
      seededAssociates: [],
      seeded: true,
    };
  `);

  await page.evaluate(() => {
    location.hash = '#/today';
  });
  await page.waitForSelector('.today-sales', { timeout: 15_000 });

  const office = await pulse(page);
  assert.ok(office, 'The office Today page has no sales floor card.');
  assert.match(office.heading, /Sales floor right now/, 'The card does not name the floor.');
  assert.equal(office.denLink, true, 'There is no way through to the sales den.');
  assert.equal(office.numbers[0], '3', `Expected 3 calls today, got ${office.numbers[0]}`);
  assert.equal(office.numbers[1], '2', `Expected 2 leads today, got ${office.numbers[1]}`);
  assert.match(office.numbers[2], /\$12,000|\$12000/, `Expected the won value, got ${office.numbers[2]}`);
  assert.equal(office.numbers[4], '50%', `Expected a 50% win rate, got ${office.numbers[4]}`);
  assert.equal(office.numbers[5], '2', `Expected 2 calls in the last 30 minutes, got ${office.numbers[5]}`);
  assert.equal(office.rows.length, 2, `Expected both associates, got ${office.rows.length}`);
  assert.ok(office.rows.some((r) => /Dana Whitfield/.test(r) && /2/.test(r)), 'Dana is missing from the board.');
  assert.ok(office.rows.some((r) => /Lee Tran/.test(r)), 'Lee is missing from the board.');
  assert.ok(office.rows.every((r) => /Open/i.test(r)), 'A day is not shown as open before it is closed.');

  const trends = await page.evaluate(() => [...document.querySelectorAll('.today-sales .sales-trend')].map((t) => ({
    label: t.querySelector('b')?.textContent.trim() || '',
    value: t.querySelector('.sales-trend-head span')?.textContent.trim() || '',
    bars: t.querySelectorAll('.sales-trend-bars i').length,
  })));
  assert.equal(trends.length, 2, `Expected a revenue and a win-rate trend, got ${trends.length} panels.`);
  assert.match(trends[0].label, /Revenue/i, 'The first trend is not revenue.');
  assert.match(trends[0].value, /\$12,000|\$12000/, `Expected $12,000 won over the week, got ${trends[0].value}`);
  assert.equal(trends[0].bars, 7, `Expected seven revenue bars, got ${trends[0].bars}`);
  assert.match(trends[1].label, /Win rate/i, 'The second trend is not win rate.');
  assert.equal(trends[1].value, '50%', `Expected a 50% weekly win rate, got ${trends[1].value}`);
  assert.equal(trends[1].bars, 7, `Expected seven win-rate bars, got ${trends[1].bars}`);

  const tips = await page.evaluate(() => {
    const bars = [...document.querySelectorAll('.today-sales .sales-trend-bars i')];
    return {
      count: bars.length,
      every: bars.every((b) => b.tabIndex === 0 && b.dataset.tip && b.getAttribute('aria-label')),
      tips: bars.map((b) => b.dataset.tip || ''),
      groups: [...document.querySelectorAll('.today-sales .sales-trend-bars')].map((b) => b.getAttribute('role')),
    };
  });
  assert.equal(tips.count, 14, `Expected a tooltip on all fourteen trend bars, got ${tips.count}.`);
  assert.equal(tips.every, true, 'A trend bar cannot be hovered, focused or named for a screen reader.');
  assert.deepEqual(tips.groups, ['group', 'group'], 'The trend bars are hidden from assistive tech by an image role.');
  assert.match(tips.tips[6], /\$12,000|\$12000/, `Today's revenue tooltip is wrong: ${tips.tips[6]}`);
  assert.match(tips.tips[13], /50%/, `Today's win-rate tooltip is wrong: ${tips.tips[13]}`);

  /* The Today page can redraw once more while its weather request lands.
     Focus the last bar again until it stays on screen for the check. */
  let barFocused = false;
  for (let attempt = 0; attempt < 8 && !barFocused; attempt += 1) {
    await page.locator('.today-sales .sales-trend-bars').nth(1).locator('i').last().focus();
    await page.waitForTimeout(650);
    barFocused = await page.evaluate(() => Boolean(document.activeElement && document.activeElement.closest('.sales-trend-bars')));
    if (!barFocused) await page.waitForTimeout(500);
  }
  const focusedTip = await page.evaluate(() => {
    const el = document.activeElement;
    const after = el ? getComputedStyle(el, '::after') : null;
    return { inTrend: Boolean(el && el.closest('.sales-trend-bars')), opacity: after?.opacity || '', tip: el?.dataset?.tip || '', content: after?.content || '', display: after?.display || '', focused: Boolean(el && el.matches(':focus')), tag: el?.tagName || '', outer: el?.outerHTML || '' };
  });
  assert.equal(focusedTip.inTrend, true, 'A trend bar cannot take keyboard focus.');
  assert.ok(Number(focusedTip.opacity) > 0.95, `The focused trend tooltip is not visible (${JSON.stringify(focusedTip)}).`);
  assert.match(focusedTip.tip, /50%/, `The focused trend tooltip is wrong: ${focusedTip.tip}`);

  // The same card for a sales associate: their own line only.
  await seed(page, `
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'sales';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'dana@example.com' };
    state.staffSession = 'dana@example.com';
    state.profile = { ...(state.profile || {}), email: 'dana@example.com', name: 'Dana Whitfield' };
    state.roofing = state.roofing || {};
    state.roofing.salesStaff = [
      { id: 'S-01', name: 'Dana Whitfield', email: 'dana@example.com', region: 'Edmonton' },
      { id: 'S-02', name: 'Lee Tran', email: 'lee@example.com', region: 'Calgary' },
    ];
    const now2 = Date.now();
    const date2 = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton' }).format(new Date(now2));
    state.salesDesk = {
      calls: [
        { id: 'C1', salesId: 'S-01', date: date2, at: new Date(now2 - 5 * 60000).toISOString(), contact: 'M. Okafor', topic: 'Hail damage', direction: 'Outbound', outcome: 'Callback' },
        { id: 'C2', salesId: 'S-01', date: date2, at: new Date(now2 - 50 * 60000).toISOString(), contact: 'J. Belanger', topic: 'Roof age', direction: 'Inbound', outcome: 'Quote booked' },
        { id: 'C3', salesId: 'S-02', date: date2, at: new Date(now2 - 12 * 60000).toISOString(), contact: 'R. Singh', topic: 'Eavestrough', direction: 'Outbound', outcome: 'Follow up' },
      ],
      leads: [
        { id: 'L1', salesId: 'S-01', date: date2, at: new Date(now2 - 9 * 60000).toISOString(), name: 'M. Okafor', result: 'Won', value: 8000 },
        { id: 'L2', salesId: 'S-02', date: date2, at: new Date(now2 - 19 * 60000).toISOString(), name: 'R. Singh', result: 'Won', value: 20000 },
      ],
      notes: [],
      appointments: [],
      expenses: [],
      closeouts: [],
      payouts: [],
      seededAssociates: [],
      seeded: true,
    };
  `);

  await page.evaluate(() => {
    location.hash = '#/today';
  });
  await page.waitForSelector('.today-sales', { timeout: 15_000 });
  const own = await pulse(page);
  const ownTrend = await page.evaluate(() => document.querySelector('.today-sales .sales-trend-head span')?.textContent.trim() || '');
  assert.match(ownTrend, /\$8,000|\$8000/, `An associate's revenue trend should hold only their own wins, got ${ownTrend}`);
  assert.equal(own.rows.length, 1, `A sales associate should see one line, got ${own.rows.length}`);
  assert.match(own.rows[0], /Dana Whitfield/, 'The associate does not see their own book.');
  assert.equal(own.numbers[0], '2', `Their own calls should be 2, got ${own.numbers[0]}`);

  console.log(`sales floor: office sees 2 associates and 3 calls, associate sees own 2 calls`);
  console.log('sales floor card check passed');
} finally {
  await browser.close();
}
