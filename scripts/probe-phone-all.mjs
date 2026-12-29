// Look at every screen in the app on a phone-sized screen and report anything
// squeezed inside a card or spilling past the edge of the screen.
import { firefox } from 'playwright';
import { baseOffice, customers as FIXTURE_CUSTOMERS } from './fixture-phone.mjs';

const TARGET = String(process.env.PREVIEW_URL || 'http://127.0.0.1:3000/').trim();
const ORIGIN = new URL(TARGET).origin;
const OWNER = String(process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com').trim();
const PASSWORD = 'OwnerAccess2026!';
const CODE = String(process.env.OWNER_SETUP_TOKEN || '').trim();
const ROLE = String(process.env.PROBE_ROLE || 'admin').trim();
const FROM = Number(process.env.ROUTE_FROM || 0);
const TO = Number(process.env.ROUTE_TO || 9999);
const SHOTS = process.env.PROBE_SHOTS !== '0';

const ADMIN_ROUTES = JSON.parse(process.env.PROBE_ROUTES || '[]');

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message.slice(0, 90)));

  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = req.onerror = req.onblocked = () => resolve(true);
    });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  const seeded = await page.evaluate(async ({ origin, owner, password, code }) => {
    await fetch(`${origin}/api/owner/setup`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Sunny Okafor', email: owner, password, code }),
    });
    await fetch(`${origin}/api/login`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: owner, password }),
    });
    const state = await (await fetch(`${origin}/api/state`, { credentials: 'same-origin' })).json();
    return state.data;
  }, { origin: ORIGIN, owner: OWNER, password: PASSWORD, code: CODE });

  let state = JSON.parse(JSON.stringify(seeded));
  if (ROLE !== 'admin') {
    /* A role pass opens the screens as that person: a crew member under the
       partner, or a homeowner with their own jobs. */
    const email = ROLE === 'customer' ? FIXTURE_CUSTOMERS[0].email : ROLE === 'worker' ? 'jordan.reeve@northridge.ca' : OWNER;
    state = JSON.parse(JSON.stringify(baseOffice(ROLE, email)));
    if (ROLE === 'customer') state.customerSession = email;
  }

  if (ROLE === 'admin') {
    await page.evaluate((data) => {
      localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(data));
      localStorage.setItem('ts-tour-seen-admin', '1');
      localStorage.removeItem('tsf-install-dismissed-at');
    }, state);
  } else {
    // The owner session on the server would flip the role straight back, so a
    // role pass runs offline with the same localStorage session the app uses.
    await page.route('**/api/**', (route) => route.abort());
    await page.evaluate((data) => {
      localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(data));
      localStorage.setItem('ts-tour-seen-admin', '1');
      localStorage.setItem('ts-tour-seen-worker', '1');
      localStorage.removeItem('tsf-install-dismissed-at');
    }, state);
  }

  // The state has to be on the page before the first screen is drawn.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);

  const measure = (route) => page.evaluate((r) => {
    const vw = document.documentElement.clientWidth;
    const view = document.querySelector('#app .view');
    const text = (view?.innerText || '').replace(/\s+/g, ' ').trim();
    const gated = !view || text.length < 30 || /this area is for the office team|the books are closed to this role|switch role in the top bar|please sign in|^restricted/i.test(text);
    const name = (el) => `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ').slice(0, 2).join('.') : ''}`;
    const tables = [];
    for (const wrap of document.querySelectorAll('#app .tbl-wrap, #app table')) {
      const box = wrap.getBoundingClientRect();
      if (box.width < 2) continue;
      const over = Math.round(wrap.scrollWidth - wrap.clientWidth);
      if (over > 1) tables.push(`${name(wrap)} +${over}px`);
    }
    const off = [];
    const clipped = [];
    for (const el of document.querySelectorAll('#app .view *')) {
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const label = `${name(el)} right=${Math.round(r.right)} "${(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30)}"`;
      if (r.right > vw + 1) off.push(label);
      const host = el.closest('.card, .page-head, .hero, .portal-switch');
      if (host && host !== el) {
        const hb = host.getBoundingClientRect();
        if (r.right > hb.right + 1 && getComputedStyle(host).overflow !== 'visible') {
          clipped.push(`${name(el)} past ${name(host)} by ${Math.round(r.right - hb.right)}px "${(el.innerText || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 28)}"`);
        }
      }
    }
    return {
      route: r,
      gated,
      text: text.slice(0, 60),
      page: document.documentElement.scrollWidth - vw,
      tables: tables.slice(0, 6),
      off: off.slice(0, 6),
      clipped: clipped.slice(0, 6),
    };
  }, route);

  const routes = ADMIN_ROUTES.slice(FROM, TO);
  for (const route of routes) {
    await page.evaluate((h) => { location.hash = `#/${h}`; }, route);
    await page.waitForTimeout(900);
    let report;
    try {
      const top = await measure(route);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(350);
      const bottom = await measure(route);
      await page.evaluate(() => window.scrollTo(0, 0));
      const pick = (a, b) => (a.length >= b.length ? a : b);
      report = {
        ...top,
        page: Math.max(top.page, bottom.page),
        tables: pick(top.tables, bottom.tables),
        off: pick(top.off, bottom.off),
        clipped: pick(top.clipped, bottom.clipped),
      };
    } catch (err) {
      console.log('SCREEN', JSON.stringify({ route, failed: String(err).slice(0, 80) }));
      continue;
    }
    const bad = report.page > 0 || report.tables.length || report.off.length || report.clipped.length;
    console.log('SCREEN', JSON.stringify(report));
    if (bad && SHOTS) {
      await page.screenshot({ path: `files/allphone-${ROLE}-${route}.png` });
    }
  }
  console.log('ERRORS', JSON.stringify(errors.slice(0, 6)));
} finally {
  await browser.close();
}
