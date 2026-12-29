// Zoom in on each element the phone probe flagged, so the screenshot shows the
// part of the card that is cut off rather than the top of the page.
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || 'http://127.0.0.1:3000/').trim();
const ORIGIN = new URL(TARGET).origin;
const OWNER = String(process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com').trim();
const PASSWORD = 'OwnerAccess2026!';
const CODE = String(process.env.OWNER_SETUP_TOKEN || '').trim();

const TARGETS = JSON.parse(process.env.TRIAGE || '[]');

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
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
    const state = await (await fetch(`${origin}/api/state`, { credentials: 'same-origin' })).json();
    localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(state.data));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.removeItem('tsf-install-dismissed-at');
  }, { origin: ORIGIN, owner: OWNER, password: PASSWORD, code: CODE });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap'); body, #app, #app * { font-family: 'Inter', Arial, sans-serif !important; }" });

  for (const { route, selector, shot } of TARGETS) {
    await page.evaluate((h) => { location.hash = `#/${h}`; }, route);
    await page.waitForTimeout(1400);
    const found = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return { missing: true };
      el.scrollIntoView({ block: 'center' });
      const chain = [];
      let node = el.parentElement;
      while (node && chain.length < 4) {
        const cs = getComputedStyle(node);
        const scrolls = node.scrollWidth - node.clientWidth > 1 && /auto|scroll/.test(cs.overflowX);
        chain.push(`${node.tagName.toLowerCase()}.${String(node.className).split(' ').slice(0, 2).join('.')}${scrolls ? ' [h-scroll]' : ''} ovx=${cs.overflowX}`);
        node = node.parentElement;
      }
      const r = el.getBoundingClientRect();
      return {
        text: (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70),
        right: Math.round(r.right),
        width: Math.round(r.width),
        vw: document.documentElement.clientWidth,
        chain,
      };
    }, selector);
    await page.waitForTimeout(350);
    console.log('TRIAGE', JSON.stringify({ route, selector, ...found }));
    if (!found.missing && shot) await page.screenshot({ path: shot });
  }
} finally {
  await browser.close();
}
