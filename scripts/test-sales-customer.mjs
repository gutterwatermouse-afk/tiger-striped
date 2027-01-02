// The five sales logins open their own office seat, and a customer sees their
// own portal: the customer sign-in page works for a visitor, one job shows on
// the board without any partner price, and no other customer's job or any office
// screen is ever shown. Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'TrialAccess2026';
const RUN = Date.now();
const HOUR = 36e5;
const now = Date.now();
const CORA = `cora.${RUN}@example.com`;
const STRANGER = `stranger.${RUN}@example.com`;
const SALES = [
  { email: 'test.sales1@tigerstriped.ca', refId: 'S-TEST-01', name: 'Test Sales 1', region: 'Calgary' },
  { email: 'test.sales2@tigerstriped.ca', refId: 'S-TEST-02', name: 'Test Sales 2', region: 'Edmonton' },
  { email: 'test.sales3@tigerstriped.ca', refId: 'S-TEST-03', name: 'Test Sales 3', region: 'Red Deer' },
  { email: 'test.sales4@tigerstriped.ca', refId: 'S-TEST-04', name: 'Test Sales 4', region: 'Lethbridge' },
  { email: 'test.sales5@tigerstriped.ca', refId: 'S-TEST-05', name: 'Test Sales 5', region: 'Airdrie' },
];
const JOBS = (email) => {
  const job = (over) => ({
    id: 'WO-CUST-1', customer: 'Cora Test', customerEmail: email, address: '12 Cora Court', city: 'Calgary',
    trade: 'roofing', product: 'Asphalt shingles', colour: 'Charcoal', bundles: 100, areaSqft: 5000,
    roofType: 'gable', wastePct: 5, estimate: 30000, status: 'open', createdAt: new Date(now).toISOString(),
    createdBy: 'Test Sales 1', soldBy: 'Test Sales 1', notes: '', materials: [], installed: {}, crewLog: [], crewPhotos: [], permits: [], safetySignoffs: [],
    auction: {
      status: 'open', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now).toISOString(),
      endsAt: new Date(now + 4 * HOUR).toISOString(), listedPerBundle: 100, reservePerBundle: 80,
      rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80, winnerId: null, watchers: [],
      bids: [{ id: 'B1', contractorId: 'C-TEST-02', perBundle: 88.13, amount: 8813, at: new Date(now).toISOString(), feePaid: 8.93, tierId: 'baf', tierLabel: 'Sealed bid', status: 'active', crew: 4, crewName: '', paidVia: 'funds' }],
    },
    ...over,
  });
  return [
    job({}),
    job({
      id: 'WO-CUST-2', customer: 'Someone Else', customerEmail: 'someone.else@example.com', address: '99 Secret Street', city: 'Edmonton',
      status: 'awarded', auction: { status: 'closed', rules: 'baf', ceilingPerBundle: 100, minimumPerBundle: 80, winnerId: 'C-TEST-03', awardedAt: new Date(now).toISOString(), listedPerBundle: 100, bids: [] },
      contract: { signedAt: new Date(now).toISOString(), signedBy: 'Someone Else' },
    }),
  ];
};
const ESTIMATES = (email) => [
  { id: 'EST-C1', woId: 'WO-CUST-1', customer: 'Cora Test', customerEmail: email, address: '12 Cora Court', city: 'Calgary', trade: 'roofing', sentAt: new Date(now - HOUR).toISOString(), estimate: 30000, price: 30000, quoteId: 'Q-CUST-1', units: 100, unitsLabel: 'bundles', product: 'Asphalt shingles' },
  { id: 'EST-C2', woId: 'WO-OTHER', customer: 'Someone Else', customerEmail: 'someone.else@example.com', address: '99 Secret Street', city: 'Edmonton', trade: 'roofing', sentAt: new Date(now - HOUR).toISOString(), estimate: 41000, price: 41000, quoteId: 'Q-OTHER', units: 100, unitsLabel: 'bundles', product: 'Asphalt shingles' },
];

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(400);
}

async function resetToSignin(page) {
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  /* A hash-only navigation does not reload the document, so the old in-memory
     company would survive and write its roster back. Leave the page first. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 15_000 });
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return (state.staffAccounts || []).filter((a) => a && a.testAccount).length === 10;
  }, KEY, { timeout: 15_000 });
}

async function signInStaff(page, account) {
  await page.locator('[data-action="signin-role"][data-id="sales"]').click();
  await page.fill('#si-email', account.email);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.auth?.email || '').toLowerCase() === email && state.auth?.signedOut === false;
  }, { key: KEY, email: account.email.toLowerCase() }, { timeout: 15_000 });
  await page.waitForTimeout(500);
}

async function signedIn(page) {
  return page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return { email: state.auth?.email, role: state.role, refId: state.staffContractorId, name: state.profile?.name };
  }, KEY);
}

async function salesSeat(page, refId) {
  return page.evaluate(({ key, refId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const seat = (state.roofing?.salesStaff || []).find((a) => a && a.id === refId);
    return seat ? { name: seat.name, region: seat.region, email: seat.email, subscription: seat.subscription, testAccount: Boolean(seat.testAccount) } : null;
  }, { key: KEY, refId });
}

async function resetCustomer(page) {
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#cu-name', { timeout: 15_000 });
}

async function seedJobs(page) {
  await page.evaluate(async ({ key, jobs, estimates }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    /* Jobs and customers live in the app's own records, so write the jobs record
       the same way the app does; the small local copy does not carry them. */
    const idb = (mode, fn) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (!db.objectStoreNames.contains('kv')) return resolve(null);
            const tx = db.transaction('kv', mode);
            const store = tx.objectStore('kv');
            const out = fn(store);
            tx.oncomplete = () => resolve(out && 'result' in out ? out.result : null);
            tx.onerror = () => resolve(null);
            tx.onabort = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 2000);
      } catch { resolve(null); }
    });
    const held = await new Promise((resolve) => {
      const done = idb('readonly', (store) => { const get = store.get('part:workOrders'); let result = null; get.onsuccess = () => { result = Array.isArray(get.result) ? get.result : []; }; return { get result() { return result; } }; });
      done.then(resolve);
    });
    const ids = new Set(jobs.map((j) => j.id));
    const rest = (Array.isArray(held) ? held : []).filter((w) => w && !ids.has(w.id));
    const workOrders = [...jobs, ...rest];
    state.roofing = state.roofing || {};
    /* The small local copy carries no lists; leaving them empty makes the app
       read its records on reload. */
    state.roofing.workOrders = [];
    state.roofing.estimates = estimates;
    state.roofing.dailyProgress = [];
    localStorage.setItem(key, JSON.stringify(state));
    await idb('readwrite', (store) => { store.put(workOrders, 'part:workOrders'); return {}; });
  }, { key: KEY, jobs: JOBS(CORA), estimates: ESTIMATES(CORA) });
}

async function view(page) {
  return page.evaluate(() => ({
    text: (document.getElementById('view') || document.getElementById('app'))?.innerText.replace(/\s+/g, ' ') || '',
    sidebar: (document.querySelector('.sidebar')?.innerText || '').replace(/\s+/g, ' '),
    hash: location.hash,
  }));
}

async function open(page, hash) {
  await page.evaluate((h) => {
    location.hash = h;
  }, hash);
  await page.waitForTimeout(650);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  /* ================= 1. The five sales logins ================= */
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  /* This checks the sign-in rules on this device. With the server answering, it
     restores the signed-in session this test just saved, which is correct on
     the live site but not what this page is testing. */
  await page.route('**/api/**', (route) => route.abort());
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);

  for (const account of SALES) {
    await resetToSignin(page);
    await signInStaff(page, account);
    const who = await signedIn(page);
    assert.equal(String(who.email).toLowerCase(), account.email, `${account.name} signed in as ${who.email}.`);
    assert.equal(who.role, 'sales', `${account.name} has the ${who.role} role, not sales.`);
    assert.equal(who.refId, account.refId, `${account.name} is attached to seat ${who.refId}, not ${account.refId}.`);
    assert.equal(who.name, account.name, `${account.name}'s profile name is ${who.name}.`);

    const seat = await salesSeat(page, account.refId);
    assert.ok(seat, `${account.name} has no seat on the sales roster.`);
    assert.equal(seat.region, account.region, `${account.name}'s seat is in ${seat.region}, not ${account.region}.`);
    assert.equal(seat.subscription, 'active', `${account.name}'s seat is ${seat.subscription}, not active.`);
    assert.equal(seat.testAccount, true, `${account.name}'s seat is not marked as a test account.`);

    const welcome = await view(page);
    const sideLinks = await page.locator('.sidebar a').evaluateAll((as) => as.map((a) => `${a.getAttribute('href') || ''} ${a.textContent || ''}`));
    assert.ok(sideLinks.some((one) => one.includes('#/work-orders') && /Estimator & work orders/i.test(one)), `${account.name} does not see the office work orders.`);
    assert.ok(sideLinks.some((one) => one.includes('#/sales-den') && /Sales associates den/i.test(one)), `${account.name} does not see the sales den.`);
    assert.ok(welcome.text.length > 40, `${account.name}'s welcome page is empty.`);

    await open(page, '#/quote-portal');
    const portal = await view(page);
    assert.ok(!/Restricted/.test(portal.text), `${account.name} is locked out of the quote portal.`);
    assert.ok(/Quote portal/i.test(portal.text), `${account.name}'s quote portal did not open.`);

    await open(page, '#/sales-den');
    const den = await view(page);
    assert.ok(!/Restricted/.test(den.text), `${account.name} is locked out of the sales den.`);
    assert.ok(den.text.includes(account.name), `${account.name} is missing from the sales den.`);
    assert.ok(new RegExp(account.region, 'i').test(den.text), `${account.name}'s ${account.region} seat is missing from the sales den.`);
    console.log(`${account.name} signs in · ${account.refId} · ${account.region} seat · office pages open`);
  }

  /* A wrong password never signs the seat in. */
  await resetToSignin(page);
  await page.locator('[data-action="signin-role"][data-id="sales"]').click();
  await page.fill('#si-email', SALES[0].email);
  await page.fill('#si-password', 'Wr0ngPassword!');
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForTimeout(900);
  let who = await signedIn(page);
  assert.notEqual(String(who.email).toLowerCase(), SALES[0].email, 'A wrong password still signed the sales seat in.');
  console.log('a wrong password is turned away');

  /* A stranger's address never opens a staff seat, whatever the password. */
  await resetToSignin(page);
  await page.locator('[data-action="signin-role"][data-id="sales"]').click();
  await page.fill('#si-email', STRANGER);
  await page.fill('#si-password', 'AnyPassword2026');
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForTimeout(900);
  who = await signedIn(page);
  assert.notEqual(String(who.email).toLowerCase(), STRANGER, "A stranger's address opened a staff seat.");
  console.log("a stranger's address is turned away from the staff seats");

  /* ================= 2. The customer sign-in page ================= */
  await resetToSignin(page);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#cu-name', { timeout: 15_000 });
  const signin = await view(page);
  assert.equal(await page.evaluate(() => document.querySelectorAll('#app .sidebar').length), 0, 'The customer sign-in page shows the office sidebar.');
  assert.ok(/Sign in/i.test(signin.text), 'The customer sign-in page has no sign-in form.');
  await page.waitForSelector('form[data-action="cust-signin"]', { timeout: 10_000 });
  console.log('a visitor gets the customer sign-in page, with no office sidebar');

  /* ================= 3. The customer portal ================= */
  const customerPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  customerPage.on('pageerror', (err) => console.log('page error:', err.message));
  /* A local-first app: keep the seeded company on this device so the customer
     run does not pull an empty workspace back over it. */
  await customerPage.route('**/api/**', (route) => route.abort());
  await customerPage.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(customerPage);

  await resetCustomer(customerPage);
  await customerPage.fill('#cu-name', 'Cora Test');
  await customerPage.fill('#cu-email', CORA);
  await customerPage.fill('#cu-password', 'RooftopChatter2026');
  await customerPage.locator('form[data-action="cust-signup"] button[type="submit"]').click();
  await customerPage.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.customerSession || '').toLowerCase() === email;
  }, { key: KEY, email: CORA }, { timeout: 15_000 });
  /* Wait for the signup save to reach the customers record before seeding jobs. */
  for (let i = 0; i < 50; i += 1) {
    const stored = await customerPage.evaluate(async ({ key, email }) => {
      const s = JSON.parse(localStorage.getItem(key) || '{}');
      if ((s.customers || []).some((c) => c && String(c.email || '').toLowerCase() === email.toLowerCase())) return true;
      return await new Promise((resolve) => {
        try {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onsuccess = () => {
            const db = req.result;
            try {
              const get = db.transaction('kv', 'readonly').objectStore('kv').get('part:customers');
              get.onsuccess = () => resolve((Array.isArray(get.result) ? get.result : []).some((c) => c && String(c.email || '').toLowerCase() === email.toLowerCase()));
              get.onerror = () => resolve(false);
            } catch { resolve(false); }
          };
          req.onerror = () => resolve(false);
          req.onblocked = () => resolve(false);
          setTimeout(() => resolve(false), 1000);
        } catch { resolve(false); }
      });
    }, { key: KEY, email: CORA });
    if (stored) break;
    await customerPage.waitForTimeout(100);
  }
  await customerPage.waitForTimeout(200);

  await seedJobs(customerPage);
  await customerPage.goto('about:blank');
  await customerPage.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(customerPage);
  await customerPage.waitForFunction(() => /WELCOME,\s*CORA/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 15_000 }).catch(() => null);
  await customerPage.waitForTimeout(300);

  const home = await view(customerPage);
  const customerSideLinks = await customerPage.locator('.sidebar a').evaluateAll((as) => as.map((a) => a.getAttribute('href') || ''));
  assert.ok(customerSideLinks.some((href) => href.startsWith('#/customer')), 'The customer portal has no home navigation.');
  for (const [office, href] of [['Estimator & work orders', '#/work-orders'], ['Company setup', '#/setup'], ['Sales associates den', '#/sales-den'], ['Escrow portal', '#/escrow'], ['Money', '#/money']]) {
    assert.ok(!customerSideLinks.includes(href), `The customer sidebar shows the office screen "${office}".`);
  }
  assert.match(home.text, /WELCOME, CORA/i, `The customer home does not greet Cora: ${home.text.slice(0, 120)}`);
  assert.match(home.text, /12 Cora Court/i, 'The customer home does not show Cora\'s own job.');
  console.log('the customer home opens on Cora\'s own job, with no office screens');

  await open(customerPage, '#/customer-auctions');
  const auctions = await view(customerPage);
  assert.match(auctions.text, /12 Cora Court/i, 'Cora\'s own job is missing from the auction board.');
  assert.match(auctions.text, /\b\d:\d{2}:\d{2}\b/, `A four-hour auction does not show an hours countdown: ${auctions.text.slice(0, 400)}`);
  assert.match(auctions.text, /1 of 5/, `The board does not count one bidding partner: ${auctions.text.slice(0, 300)}`);
  assert.ok(!auctions.text.includes('88.13'), 'The customer auction board shows the partner\'s sealed bid.');
  assert.ok(!/8,813|8813/.test(auctions.text), 'The customer auction board shows the sealed bid amount.');
  assert.ok(!/239:59|240:00/.test(auctions.text), 'The auction countdown shows total minutes instead of hours.');
  assert.ok(!auctions.text.includes('Secret Street'), 'The customer auction board shows another customer\'s job.');
  console.log('the customer auction board shows one bidding crew and no prices');

  await open(customerPage, '#/customer-estimates');
  const estimates = await view(customerPage);
  assert.ok(!estimates.text.includes('Secret Street'), 'The quote portal shows another customer\'s quote.');
  assert.ok(!estimates.text.includes('Q-OTHER'), 'The quote portal shows another customer\'s quote number.');
  console.log('the quote portal keeps other customers\' quotes out');

  await open(customerPage, '#/customer-contracts');
  const contracts = await view(customerPage);
  assert.ok(!contracts.text.includes('Secret Street'), 'The contracts page shows another customer\'s job.');
  assert.ok(!contracts.text.includes('Someone Else'), 'The contracts page names another customer.');

  await open(customerPage, '#/customer-documents');
  const documents = await view(customerPage);
  assert.ok(!documents.text.includes('Secret Street'), 'The documents page shows another customer\'s job.');

  await open(customerPage, '#/customer-progress');
  const progress = await view(customerPage);
  assert.ok(!progress.text.includes('Secret Street'), 'The progress page shows another customer\'s job.');

  /* Every office screen sends the customer back to their own portal. */
  for (const office of ['#/jobs-in-progress', '#/auction-portal', '#/quote-portal', '#/sales-den', '#/accounting', '#/quote-portal']) {
    await open(customerPage, office);
    const after = await view(customerPage);
    assert.ok(after.hash.startsWith('#/customer'), `A customer reached the office screen ${office} at ${after.hash}.`);
    assert.ok(!/Estimator & work orders|Restricted/.test(after.text), `The office screen ${office} opened for the customer.`);
  }
  console.log('every office screen sends the customer back to their own portal');

  /* Signing out and back in keeps the same customer file. */
  await open(customerPage, '#/customer');
  await customerPage.locator('[data-action="signout"]').first().click();
  await customerPage.waitForTimeout(700);
  await customerPage.waitForSelector('#ci-email', { timeout: 15_000 });
  await customerPage.fill('#ci-email', CORA);
  await customerPage.fill('#ci-password', 'RooftopChatter2026');
  await customerPage.locator('form[data-action="cust-signin"] button[type="submit"]').click();
  await customerPage.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.customerSession || '').toLowerCase() === email && state.auth?.signedOut === false;
  }, { key: KEY, email: CORA }, { timeout: 15_000 });
  await customerPage.waitForTimeout(500);
  const back = await view(customerPage);
  assert.ok(back.text.includes('Cora'), `Signing back in lost the customer: ${back.text.slice(0, 140)}`);
  console.log('the customer signs out and back into the same file');

  console.log(`sales logins and the customer view passed on ${TARGET}`);
} finally {
  await browser.close();
}
