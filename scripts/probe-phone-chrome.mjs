// Check that the install offer and the Voice control sit in the page on a phone
// instead of floating over the cards, on every kind of screen.
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || 'http://127.0.0.1:3000/').trim();
const ORIGIN = new URL(TARGET).origin;
const OWNER = String(process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com').trim();
const PASSWORD = 'OwnerAccess2026!';
const CODE = String(process.env.OWNER_SETUP_TOKEN || '').trim();

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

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
  await page.evaluate(async ({ origin, owner, password, code }) => {
    await fetch(`${origin}/api/owner/setup`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Sunny Okafor', email: owner, password, code }),
    });
    await fetch(`${origin}/api/login`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: owner, password }),
    });
    const state = await (await fetch(`${origin}/api/state`, { credentials: 'same-origin' })).json();
    localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(state.data));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.removeItem('tsf-install-dismissed-at');
  }, { origin: ORIGIN, owner: OWNER, password: PASSWORD, code: CODE });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  const measure = (name) => page.evaluate((label) => {
    const banner = document.getElementById('install-banner');
    const voice = document.getElementById('voice-drive-button');
    const tabs = document.querySelector('.mobile-tabs');
    const box = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)];
    };
    const hit = (a, b) => Boolean(a && b) && !(a[0] > b[2] || a[2] < b[0] || a[1] > b[3] || a[3] < b[1]);
    const bb = box(banner);
    const vb = box(voice);
    const overlapped = [...document.querySelectorAll('#app .view .card, #app .view .tbl-wrap, #app .view p, #app .view h2, #app .view h3')]
      .filter((el) => el.offsetHeight > 0 && (hit(bb, box(el)) || hit(vb, box(el)))).length;
    return {
      screen: label,
      hash: location.hash,
      banner: banner ? getComputedStyle(banner).position : 'none',
      voice: voice ? getComputedStyle(voice).position : 'missing',
      voiceInBar: voice ? voice.parentElement === tabs : false,
      barItems: tabs ? tabs.children.length : 0,
      overlapped,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  }, name);

  const screens = ['#/today', '#/money', '#/work-orders', '#/accounting', '#/team', '#/health-safety', '#/messages'];
  for (const hash of screens) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForTimeout(1500);
    const first = await measure(hash);
    console.log('SCREEN', JSON.stringify(first));
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(350);
    const scrolled = await measure(`${hash} scrolled`);
    console.log('SCREEN', JSON.stringify(scrolled));
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
  }

  await page.evaluate(() => { location.hash = '#/today'; });
  await page.waitForTimeout(1400);
  await page.addStyleTag({ content: "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap'); body, #app, #app * { font-family: 'Inter', Arial, sans-serif !important; }" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'files/phone-chrome-top.png' });
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'files/phone-chrome-scrolled.png' });
  console.log('ERRORS', JSON.stringify(errors.slice(0, 4)));
} finally {
  await browser.close();
}
