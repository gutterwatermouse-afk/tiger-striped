// Screenshots and an animated GIF for the copper shine animation and contrast.
//   source scripts/browser-env.sh; node scripts/make-copper-demo.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import sharp from 'sharp';
import gifenc from 'gifenc';

const { GIFEncoder, quantize, applyPalette } = gifenc;
const PORT = 3541;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'copper-demo@tigermail.ca';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-copper-demo-'));
const DATA = path.join(DIR, 'copper.json');
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'TigerStoreTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stop = () => { try { server.kill('SIGKILL'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {} await sleep(250); }

const browser = await firefox.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 980 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === '/api/email') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: 'msg_copper_demo' }) });
    return r.abort();
  });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.evaluate(({ key, owner }) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    s.role = 'admin'; s.customerSession = ''; s.staffSession = ''; s.staffContractorId = null;
    s.ownerEmail = owner; s.ownerName = 'Owner Account';
    s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: owner };
    s.profile = { ...(s.profile || {}), email: owner, name: 'Owner Account' };
    s.preferences = { ...(s.preferences || {}), reduceMotion: false };
    s.alerts = []; s.staffAccounts = [];
    localStorage.setItem(key, JSON.stringify(s));
  }, { key: KEY, owner: OWNER });

  const CLEAN = `#tour-invite,.tour-invite,#install-banner,.install-banner,#voice-drive-button,.voice-fab,.voice-launcher,#toasts,.toasts{display:none!important}
    .welcome-back,.ts-welcome-back,.morning-rush,.ts-morning-pop,.ts-store-fab,.ts-fab{display:none!important}`;
  const openPage = async (hash) => {
    await page.goto('about:blank');
    await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('#app .shell', { timeout: 20_000 });
    await page.addStyleTag({ content: CLEAN }).catch(() => {});
    await page.evaluate(() => {
      document.querySelectorAll('body *').forEach((el) => {
        const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
        if ((cs.position === 'fixed' || cs.position === 'absolute') && r.width > 0 && r.width < 520 && r.height > 0 && r.height < 280 && /Welcome back, Owner/.test(el.textContent || '')) el.style.display = 'none';
      });
    }).catch(() => {});
    await page.waitForTimeout(700);
  };
  const checkStyles = async () => page.evaluate(() => {
    const btn = document.querySelector('.btn.primary');
    const h1 = document.querySelector('.page-head h1, .view > h1, .today-hero h1, .hero h1, h1');
    const card = document.querySelector('.card');
    const bBefore = btn ? getComputedStyle(btn, '::before') : null;
    const h = h1 ? getComputedStyle(h1) : null;
    const cAfter = card ? getComputedStyle(card, '::after') : null;
    const anims = document.getAnimations().map((a) => ({ name: a.animationName || a.id || '', state: a.playState }));
    return {
      button: bBefore ? { anim: bBefore.animationName, width: bBefore.width, bg: bBefore.backgroundImage.slice(0, 80) } : null,
      heading: h ? { anim: h.animationName, bg: h.backgroundImage.slice(0, 80) } : null,
      card: cAfter ? { anim: cAfter.animationName, height: cAfter.height } : null,
      running: anims.filter((a) => a.name.startsWith('ts-copper')).length,
      text: getComputedStyle(document.body).color,
      panel: getComputedStyle(document.documentElement).getPropertyValue('--panel').trim(),
    };
  });
  const freezeAt = async (ms) => {
    await page.evaluate((t) => {
      document.getAnimations().forEach((a) => { try { a.pause(); a.currentTime = t; } catch {} });
    }, ms);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  };

  // Desktop screenshots at the brightest part of the shine sweep.
  await openPage('#/today');
  const todayStyles = await checkStyles();
  await freezeAt(1000);
  await page.screenshot({ path: 'files/copper-shine-contrast-desktop-today.png' });
  console.log('TODAY_STYLES', JSON.stringify(todayStyles));

  await openPage('#/advertising');
  await freezeAt(1000);
  await page.screenshot({ path: 'files/copper-shine-contrast-desktop-advertising.png' });

  await openPage('#/money');
  await freezeAt(1000);
  await page.screenshot({ path: 'files/copper-shine-contrast-desktop-money.png' });

  // Phone screenshot.
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage('#/today');
  await freezeAt(1000);
  await page.screenshot({ path: 'files/copper-shine-contrast-phone-today.png' });

  // Reduced motion check: animation stops when the body has reduce-motion.
  const reduced = await page.evaluate(() => {
    document.body.classList.add('reduce-motion');
    const btn = document.querySelector('.btn.primary'); const card = document.querySelector('.card');
    const h = document.querySelector('.page-head h1, .view > h1, .today-hero h1, .hero h1, h1');
    return {
      button: btn ? getComputedStyle(btn, '::before').animationName : 'none',
      card: card ? getComputedStyle(card, '::after').animationName : 'none',
      heading: h ? getComputedStyle(h).animationName : 'none',
    };
  });
  console.log('REDUCED_MOTION', JSON.stringify(reduced));
  await page.evaluate(() => document.body.classList.remove('reduce-motion'));

  // GIF: 1280x820 Today page, clipped to the app area, 22 frames across a full shine cycle.
  await page.setViewportSize({ width: 1280, height: 820 });
  await openPage('#/today');
  const CLIP = { x: 0, y: 0, width: 1280, height: 820 };
  await page.evaluate((t) => {
    document.getAnimations().forEach((a) => { try { a.pause(); a.currentTime = t; } catch {} });
  }, 0);
  const gif = GIFEncoder();
  const FRAMES = 22;
  const STEP_MS = 150;
  const DELAY = 150;
  const OUT_W = 720;
  let size = null;
  for (let i = 0; i < FRAMES; i += 1) {
    const t = i * STEP_MS;
    await page.evaluate((time) => {
      document.getAnimations().forEach((a) => { try { a.currentTime = time; } catch {} });
    }, t);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const png = await page.screenshot({ clip: CLIP });
    const { data, info } = await sharp(png).resize({ width: OUT_W }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const palette = quantize(data, 256, { format: 'rgb565' });
    const index = applyPalette(data, palette, 'rgb565');
    gif.writeFrame(index, info.width, info.height, { palette, delay: DELAY });
    size = { width: info.width, height: info.height };
    if (i === 0 || i === 11 || i === FRAMES - 1) fs.writeFileSync(`files/copper-shine-frame-${String(i).padStart(2, '0')}.png`, png);
    process.stdout.write(`frame ${i + 1}/${FRAMES}\r`);
  }
  gif.finish();
  const bytes = gif.bytes();
  fs.writeFileSync('files/copper-shine-demo.gif', bytes);
  console.log(`\nGIF files/copper-shine-demo.gif ${size.width}x${size.height} ${FRAMES} frames ${Math.round(bytes.length / 1024)} KB`);

  console.log('ERRORS', JSON.stringify(errors));
  if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
  console.log('COPPER_DEMO_OK');
} finally { await browser.close(); stop(); }
