// Pop-up check on a phone: opens the forms, pickers and share sheets that sit
// over a screen and looks for anything cut off inside them. Reports only.
//
//   PREVIEW_URL, PROBE_ROLE, PROBE_ROUTES='["today", ...]', PROBE_MAX=6
//   PROBE_EACH=1 opens every row's copy of an action, not just the first.
//   PROBE_ALL=1 also prints pop-ups that came up clean.
import { firefox } from 'playwright';
import { baseOffice, customers as FIXTURE_CUSTOMERS } from './fixture-phone.mjs';

const TARGET = String(process.env.PREVIEW_URL || 'http://127.0.0.1:3000/').trim();
const ROLE = String(process.env.PROBE_ROLE || 'admin').trim();
const ROUTES = JSON.parse(process.env.PROBE_ROUTES || '[]');
const MAX_PER_ROUTE = Number(process.env.PROBE_MAX || 6);

// Triggers that would end the session, move money or wipe a record are left alone.
const SKIP_SRC = 'sign-?out|log-?out|delete|remove|remove-all|wipe|purge|clear|reset|uninstall|approve|reject|charge|refund|pay\\b|submit|send\\b|impersonate';

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: Number(process.env.PROBE_WIDTH || 390), height: Number(process.env.PROBE_HEIGHT || 844) }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  const email = ROLE === 'customer' ? FIXTURE_CUSTOMERS[0].email : 'jordan.reeve@northridge.ca';
  const state = baseOffice(ROLE, email);
  if (ROLE === 'customer') state.customerSession = email;
  if (ROLE === 'contractor') {
    state.staffSession = 'office@northridge.ca';
    state.profile = { ...state.profile, name: 'Grant McAllister', email: 'office@northridge.ca' };
    state.staffContractorId = 'C-01';
  }

  await page.route('**/api/**', (route) => route.abort());
  await page.evaluate((data) => {
    localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(data));
    localStorage.setItem('ts-tour-seen-admin', '1');
    localStorage.setItem('ts-tour-seen-worker', '1');
    localStorage.setItem('ts-tour-seen-customer', '1');
    localStorage.removeItem('tsf-install-dismissed-at');
  }, state);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);

  /* Anything painted past the pop-up's own box, or text cut inside its box. */
  const measure = (selector) => page.evaluate((sel) => {
    const box = document.querySelector(sel);
    if (!box) return null;
    const br = box.getBoundingClientRect();
    const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}`;
    const spills = [];
    const cutText = [];
    for (const el of box.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.right > br.right + 1) {
        let rail = false;
        for (let n = el.parentElement; n && n !== box; n = n.parentElement) {
          const ns = getComputedStyle(n);
          if (/auto|scroll/.test(ns.overflowX) && n.scrollWidth - n.clientWidth > 1) { rail = true; break; }
        }
        if (!rail) spills.push(`${name(el)} +${Math.round(r.right - br.right)}px "${(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 26)}"`);
      }
      const textish = el.children.length === 0 && (el.innerText || '').trim().length > 2;
      if (textish && /hidden|clip/.test(cs.overflowX + cs.overflow) && el.scrollWidth > el.clientWidth + 2) {
        cutText.push(`${name(el)} ${el.clientWidth}px "${(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`);
      }
      /* Text hidden by a fixed-height box inside the panel, not by the panel. */
      if (textish) {
        for (let n = el.parentElement; n && n !== box; n = n.parentElement) {
          const ns = getComputedStyle(n);
          if (!/hidden|clip/.test(ns.overflowX)) continue;
          if (n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2) {
            cutText.push(`${name(el)} inside ${name(n)} ${n.clientHeight}px "${(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`);
            break;
          }
        }
      }
    }
    return {
      boxW: Math.round(br.width),
      vw: document.documentElement.clientWidth,
      hScroll: Math.max(0, box.scrollWidth - box.clientWidth),
      spills: spills.slice(0, 4),
      cutText: cutText.slice(0, 4),
    };
  }, selector);

  const closeAny = async () => {
    await page.evaluate(() => { document.querySelector('#modal-root [data-modal-close]')?.click(); });
    await page.waitForTimeout(250);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  };

  for (const route of ROUTES) {
    await page.evaluate((h) => { location.hash = `#/${h}`; }, route);
    await page.waitForTimeout(800);

    const EACH = process.env.PROBE_EACH === '1';
    const labels = await page.evaluate(({ max, skipSrc, each }) => {
      const skip = new RegExp(skipSrc, 'i');
      const popupish = /add|new|edit|share|invite|open|pick|choose|note|photo|message|detail|assign|manage|settings|filter|more|view|record|log|entry|adjust|price|quote|contract|receipt|payment|bill|history|customer|job|team|member|upload|camera|picture|attach|send|reply/i;
      const SEL = '#app .view button:not([disabled]), #app .view [role="button"], #app .view .btn, #app .view .chip, #app .view summary, #app .view [data-spick-trigger]';
      const seen = new Set();
      const scored = [];
      let at = 0;
      for (const el of document.querySelectorAll(SEL)) {
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) continue;
        const action = el.getAttribute('data-action') || '';
        const text = (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
        if ((action && skip.test(action)) || skip.test(text)) continue;
        const base = (el.hasAttribute('data-spick-trigger') ? 'picker' : (action || 'el')) + '|' + text.slice(0, 34);
        const label = each ? `${base}#${at}` : base;
        at += 1;
        if (!each) {
          if (seen.has(label)) continue;
          seen.add(label);
        }
        scored.push({ label, score: popupish.test(text) || el.hasAttribute('data-spick-trigger') ? 0 : 1 });
      }
      scored.sort((a, b) => a.score - b.score);
      return scored.slice(0, max);
    }, { max: MAX_PER_ROUTE, skipSrc: SKIP_SRC, each: EACH });

    for (const { label } of labels) {
      const clicked = await page.evaluate(({ label, skipSrc, each }) => {
        const skip = new RegExp(skipSrc, 'i');
        const SEL = '#app .view button:not([disabled]), #app .view [role="button"], #app .view .btn, #app .view .chip, #app .view summary, #app .view [data-spick-trigger]';
        const want = each ? label.replace(/#\d+$/, '') : label;
        const wantAt = each ? Number(label.match(/#(\d+)$/)?.[1]) : -1;
        let at = 0;
        let el = null;
        for (const candidate of document.querySelectorAll(SEL)) {
          const action = candidate.getAttribute('data-action') || '';
          if (action && skip.test(action)) continue;
          const text = (candidate.innerText || candidate.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
          if (skip.test(text)) continue;
          if (each) {
            if (at === wantAt) { el = candidate; break; }
            at += 1;
            continue;
          }
          const key = (candidate.hasAttribute('data-spick-trigger') ? 'picker' : (action || 'el')) + '|' + text.slice(0, 34);
          if (key === want) { el = candidate; break; }
        }
        if (!el) return false;
        el.scrollIntoView({ block: 'center' });
        el.click();
        return true;
      }, { label, skipSrc: SKIP_SRC, each: EACH });
      if (!clicked) continue;
      await page.waitForTimeout(500);

      const opened = await page.evaluate(() => ({
        modal: Boolean(document.querySelector('#modal-root .modal')),
        picker: Boolean(document.querySelector('#app .spick.open .spick-menu, #modal-root .spick.open .spick-menu')),
        hash: location.hash,
      }));

      if (opened.modal) {
        const title = await page.evaluate(() => String(document.querySelector('#modal-root .modal-head h3')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48));
        const body = await measure('#modal-root .modal-body');
        const foot = await measure('#modal-root .modal-foot');
        const modal = await measure('#modal-root .modal');
        const bad = (body && (body.hScroll > 2 || body.spills.length || body.cutText.length)) || (foot && (foot.spills.length || foot.cutText.length)) || (modal && modal.spills.length) || (modal && modal.boxW > modal.vw);
        if (bad || process.env.PROBE_ALL === '1') {
          console.log('POPUP ' + JSON.stringify({ route, kind: 'modal', title, trigger: label, body, foot, modal }));
        }
        /* A picker inside the panel gets the same look as one on the page. */
        const pickerIn = await page.evaluate(() => {
          const el = document.querySelector('#modal-root [data-spick-trigger]');
          if (!el) return false;
          el.scrollIntoView({ block: 'nearest' });
          el.click();
          return true;
        });
        if (pickerIn) {
          await page.waitForTimeout(450);
          const menu = await measure('#modal-root .spick.open .spick-menu, #app .spick.open .spick-menu');
          const badMenu = menu && (menu.hScroll > 2 || menu.spills.length || menu.cutText.length || menu.boxW > menu.vw);
          if (badMenu || process.env.PROBE_ALL === '1') {
            console.log('POPUP ' + JSON.stringify({ route, kind: 'modal-picker', title, trigger: label, menu }));
          }
          await page.keyboard.press('Escape');
          await page.waitForTimeout(200);
        }
        await closeAny();
      } else if (opened.picker) {
        const menu = await measure('#app .spick.open .spick-menu, #modal-root .spick.open .spick-menu');
        const bad = menu && (menu.hScroll > 2 || menu.spills.length || menu.cutText.length || menu.boxW > menu.vw);
        if (bad || process.env.PROBE_ALL === '1') {
          console.log('POPUP ' + JSON.stringify({ route, kind: 'picker', title: '', trigger: label, menu }));
        }
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
      }

      const now = await page.evaluate(() => location.hash);
      if (now !== `#/${route}`) {
        await page.evaluate((h) => { location.hash = `#/${h}`; }, route);
        await page.waitForTimeout(700);
      }
      if (await page.evaluate(() => Boolean(document.querySelector('#modal-root .modal')))) await closeAny();
    }
  }
} finally {
  await browser.close();
}
