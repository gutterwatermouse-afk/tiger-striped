// Deck check on a phone: walks every card in every swipe deck, including the
// ones off the rail by default, measures the card face and opens whatever
// pop-up the card launches. Reports only.
//
//   PREVIEW_URL, PROBE_ROLE, PROBE_ROUTES='["today", ...]', PROBE_MAX=12
//   PROBE_DISCOVER=1 prints the decks found and stops after listing them.
//   PROBE_HREFS=1 measures every card face and prints the page each link card opens.
//   PROBE_ALL=1 also prints cards and pop-ups that came up clean.
import { firefox } from 'playwright';
import { baseOffice, customers as FIXTURE_CUSTOMERS } from './fixture-phone.mjs';

const TARGET = String(process.env.PREVIEW_URL || 'http://127.0.0.1:3000/').trim();
const ROLE = String(process.env.PROBE_ROLE || 'admin').trim();
const ROUTES = JSON.parse(process.env.PROBE_ROUTES || '[]');
const MAX_PER_DECK = Number(process.env.PROBE_MAX || 12);
const DISCOVER = process.env.PROBE_DISCOVER === '1';
const HREFS = process.env.PROBE_HREFS === '1';
const WIDTH = Number(process.env.PROBE_WIDTH || 390);
const HEIGHT = Number(process.env.PROBE_HEIGHT || 844);

// Triggers that would end the session, move money or wipe a record are left alone.
const SKIP_SRC = 'sign-?out|log-?out|delete|remove|remove-all|wipe|purge|clear|reset|uninstall|approve|reject|charge|refund|pay\\b|submit|send\\b|impersonate';

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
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

  /* Anything painted past the card's own box, text cut inside its box, or a
     line pushed out of the bottom of the card. */
  const measureCard = (deckIdx, cardIdx) => page.evaluate(({ deckIdx, cardIdx }) => {
    const deck = document.querySelectorAll('#app .view .phone-deck')[deckIdx];
    if (!deck) return null;
    const card = deck.querySelectorAll('[data-deck-card]')[cardIdx];
    if (!card) return null;
    const br = card.getBoundingClientRect();
    const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')}`;
    const spills = [];
    const low = [];
    const cutText = [];
    for (const el of card.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const text = (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 26);
      if (r.right > br.right + 1) spills.push(`${name(el)} +${Math.round(r.right - br.right)}px "${text}"`);
      if (r.bottom > br.bottom + 1) low.push(`${name(el)} +${Math.round(r.bottom - br.bottom)}px "${text}"`);
      const textish = el.children.length === 0 && (el.innerText || '').trim().length > 2;
      if (textish && /hidden|clip/.test(cs.overflowX + cs.overflow) && el.scrollWidth > el.clientWidth + 2) {
        cutText.push(`${name(el)} ${el.clientWidth}px "${(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`);
      }
      if (textish && /hidden|clip/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) {
        cutText.push(`${name(el)} tall ${el.clientHeight}px "${(el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`);
      }
    }
    return {
      cardW: Math.round(br.width),
      cardH: Math.round(br.height),
      viewportW: document.documentElement.clientWidth,
      tag: card.tagName.toLowerCase(),
      action: card.getAttribute('data-action') || '',
      title: String(card.querySelector('.deck-addr')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
      spills: spills.slice(0, 4),
      low: low.slice(0, 4),
      cutText: cutText.slice(0, 4),
    };
  }, { deckIdx, cardIdx });

  const measurePopup = (selector) => page.evaluate((sel) => {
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
    await page.waitForTimeout(900);

    const decks = await page.evaluate(() => [...document.querySelectorAll('#app .view .phone-deck')].map((deck) => ({
      cards: deck.querySelectorAll('[data-deck-card]').length,
      kinds: [...deck.querySelectorAll('[data-deck-card]')].map((c) => `${c.tagName.toLowerCase()}${c.getAttribute('data-action') ? ':' + c.getAttribute('data-action') : ''}`).slice(0, 20),
      hint: String(deck.querySelector('.deck-hint')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
    })));
    if (!decks.length) continue;
    console.log('DECK ' + JSON.stringify({ route, decks }));

    if (DISCOVER) continue;

    for (let d = 0; d < decks.length; d++) {
      const count = Math.min(decks[d].cards, MAX_PER_DECK);
      for (let c = 0; c < count; c++) {
        /* Bring the card onto the rail the way a swipe would, then look at it. */
        await page.evaluate(({ d, c }) => {
          const deck = document.querySelectorAll('#app .view .phone-deck')[d];
          const rail = deck?.querySelector('.deck-rail');
          const card = deck?.querySelectorAll('[data-deck-card]')[c];
          if (!rail || !card) return;
          rail.scrollLeft = card.offsetLeft - 6;
          card.scrollIntoView({ block: 'center', inline: 'nearest' });
        }, { d, c }).catch(() => {});
        await page.waitForTimeout(320);

        const face = await measureCard(d, c);
        if (!face) continue;
        const badFace = face.spills.length || face.low.length || face.cutText.length || face.cardW > face.viewportW;
        if (badFace || process.env.PROBE_ALL === '1') {
          console.log('CARD ' + JSON.stringify({ route, deck: d, card: c, face }));
        }

        if (HREFS) {
          const href = await page.evaluate(({ d, c }) => document.querySelectorAll('#app .view .phone-deck')[d]?.querySelectorAll('[data-deck-card]')[c]?.getAttribute('href') || '', { d, c });
          console.log('LINK ' + JSON.stringify({ route, deck: d, card: c, href }));
          continue;
        }

        if (face.tag !== 'button' || !face.action) continue;
        if (new RegExp(SKIP_SRC, 'i').test(face.action)) continue;

        /* A card that opens a panel takes two taps: the first selects it. */
        await page.evaluate(({ d, c }) => {
          const card = document.querySelectorAll('#app .view .phone-deck')[d]?.querySelectorAll('[data-deck-card]')[c];
          if (card) card.click();
        }, { d, c });
        await page.waitForTimeout(300);
        await page.evaluate(({ d, c }) => {
          const card = document.querySelectorAll('#app .view .phone-deck')[d]?.querySelectorAll('[data-deck-card]')[c];
          if (card) card.click();
        }, { d, c });
        await page.waitForTimeout(600);

        const opened = await page.evaluate(() => ({
          modal: Boolean(document.querySelector('#modal-root .modal')),
          picker: Boolean(document.querySelector('#app .spick.open .spick-menu, #modal-root .spick.open .spick-menu')),
          hash: location.hash,
        }));

        if (opened.modal) {
          const title = await page.evaluate(() => String(document.querySelector('#modal-root .modal-head h3')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48));
          const head = await measurePopup('#modal-root .modal-head');
          const body = await measurePopup('#modal-root .modal-body');
          const foot = await measurePopup('#modal-root .modal-foot');
          const modal = await measurePopup('#modal-root .modal');
          const bad = (head && (head.hScroll > 2 || head.spills.length || head.cutText.length)) || (body && (body.hScroll > 2 || body.spills.length || body.cutText.length)) || (foot && (foot.spills.length || foot.cutText.length)) || (modal && (modal.spills.length || modal.boxW > modal.vw));
          if (bad || process.env.PROBE_ALL === '1') {
            console.log('POPUP ' + JSON.stringify({ route, deck: d, card: c, kind: 'modal', title, action: face.action, head, body, foot, modal }));
          }
          await closeAny();
        } else if (opened.picker) {
          const menu = await measurePopup('#app .spick.open .spick-menu, #modal-root .spick.open .spick-menu');
          const bad = menu && (menu.hScroll > 2 || menu.spills.length || menu.cutText.length || menu.boxW > menu.vw);
          if (bad || process.env.PROBE_ALL === '1') {
            console.log('POPUP ' + JSON.stringify({ route, deck: d, card: c, kind: 'picker', title: '', action: face.action, menu }));
          }
          await page.keyboard.press('Escape');
          await page.waitForTimeout(250);
        }

        if ((await page.evaluate(() => location.hash)) !== `#/${route}`) {
          await page.evaluate((h) => { location.hash = `#/${h}`; }, route);
          await page.waitForTimeout(800);
        }
        if (await page.evaluate(() => Boolean(document.querySelector('#modal-root .modal')))) await closeAny();
      }
    }
  }
} finally {
  await browser.close();
}
