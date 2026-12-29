// A stricter phone check for a signed-in role: anything painted past the edge of
// its card (whether or not the card clips it) and any text cut off inside its own
// box. Reports only, one line per screen.
import { firefox } from 'playwright';
import { baseOffice, customers as FIXTURE_CUSTOMERS } from './fixture-phone.mjs';

const TARGET = String(process.env.PREVIEW_URL || 'http://127.0.0.1:3000/').trim();
const ORIGIN = new URL(TARGET).origin;
const OWNER = String(process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com').trim();
const PASSWORD = 'OwnerAccess2026!';
const CODE = String(process.env.OWNER_SETUP_TOKEN || '').trim();
const ROLE = String(process.env.PROBE_ROLE || 'worker').trim();
const ROUTES = JSON.parse(process.env.PROBE_ROUTES || '[]');

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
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
  }, { origin: ORIGIN, owner: OWNER, password: PASSWORD, code: CODE });

  const email = ROLE === 'customer' ? FIXTURE_CUSTOMERS[0].email : 'jordan.reeve@northridge.ca';
  const state = baseOffice(ROLE, email);
  if (ROLE === 'customer') state.customerSession = email;

  await page.route('**/api/**', (route) => route.abort());
  await page.evaluate((data) => {
    localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(data));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.setItem('ts-tour-seen-worker', '1');
    localStorage.removeItem('tsf-install-dismissed-at');
  }, state);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);

  const measure = () => page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}`;
    const spills = [];
    const cutText = [];
    const view = document.querySelector('#app .view');
    const gated = !view || /this area is for the office team|the books are closed to this role|switch role in the top bar/i.test(view.innerText || '');
    for (const el of document.querySelectorAll('#app .view *')) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const host = el.closest('.card, .page-head, .hero, .portal-switch, .c-mini, .deck-card');
      if (host && host !== el) {
        const hb = host.getBoundingClientRect();
        if (r.right > hb.right + 1) {
          // A sideways rail (swipe deck, city strip) is meant to run past its card.
          let rail = false;
          for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
            const ns = getComputedStyle(n);
            if (/auto|scroll/.test(ns.overflowX) && n.scrollWidth - n.clientWidth > 1) { rail = true; break; }
          }
          if (!rail) spills.push(`${name(el)} +${Math.round(r.right - hb.right)}px "${(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 26)}"`);
        }
      }
      const textish = el.children.length === 0 && (el.innerText || '').trim().length > 2;
      if (textish && /hidden|clip/.test(cs.overflowX + cs.overflow) && el.scrollWidth > el.clientWidth + 2) {
        cutText.push(`${name(el)} ${el.clientWidth}px "${(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`);
      }
    }
    return { gated, page: document.documentElement.scrollWidth - vw, spills: spills.slice(0, 5), cutText: cutText.slice(0, 5) };
  });

  for (const route of ROUTES) {
    await page.evaluate((h) => { location.hash = `#/${h}`; }, route);
    await page.waitForTimeout(900);
    const top = await measure();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(350);
    const bottom = await measure();
    const merged = {
      route,
      gated: top.gated,
      page: Math.max(top.page, bottom.page),
      spills: bottom.spills.length > top.spills.length ? bottom.spills : top.spills,
      cutText: bottom.cutText.length > top.cutText.length ? bottom.cutText : top.cutText,
    };
    console.log('FIT', JSON.stringify(merged));
    await page.evaluate(() => window.scrollTo(0, 0));
  }
} finally {
  await browser.close();
}
