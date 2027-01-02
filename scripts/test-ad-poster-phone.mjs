// The video poster picker on a phone: the modal fits a 390px screen, frames sit
// in two columns, dark frames are skipped, and a picked frame fills the preview.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const PORT = 3564;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'poster-owner@tigermail.ca';
const PARTNER = 'poster-partner@tigermail.ca';
const WEBM = fs.readFileSync('photos/cut-sale.webm');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-poster-phone-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: 'TigerStoreTest26!', RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const stop = () => { try { server.kill('SIGKILL'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {} await sleep(250); }

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err.message || err)));
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
  const state = baseOffice('contractor', PARTNER);
  state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: PARTNER };
  state.profile = { ...(state.profile || {}), email: PARTNER, name: 'Poster Partner' };
  state.staffSession = PARTNER;
  state.staffContractorId = 'C-01';
  state.roofing.contractors[0] = {
    ...state.roofing.contractors[0],
    email: PARTNER,
    adTier: { active: true, monthly: 2500, gst: 125, total: 2625, paidAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 365 * 864e5).toISOString(), periodDays: 365, pagesLimit: 5, method: 'card', paymentId: 'ADPAY-POSTER' },
    mainPartner: { active: true, trade: 'roofing' },
  };
  state.tigerStore = { ads: [], adPayments: [{ id: 'ADPAY-POSTER', contractorId: 'C-01', business: 'North Ridge Roofing', amount: 2625, monthly: 2500, gst: 125, method: 'card', periodDays: 365, expiresAt: state.roofing.contractors[0].adTier.expiresAt }] };
  await page.evaluate(({ key, data }) => {
    localStorage.setItem(key, JSON.stringify(data));
    ['admin', 'contractor', 'customer', 'sales', 'worker'].forEach((r) => localStorage.setItem(`ts-tour-seen-${r}`, '1'));
    localStorage.removeItem('tsf-install-dismissed-at');
  }, { key: KEY, data: state });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/advertising`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#advertising-builder', { timeout: 20000 });
  await page.waitForTimeout(500);
  await page.selectOption('#ad-goal', 'Bookings');
  await page.fill('#ad-offer', 'Free roof look this month');
  await page.locator('#ad-next-btn').click();
  await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'audience', null, { timeout: 10000 });
  await page.selectOption('#ad-audience', 'Local businesses');
  await page.fill('#ad-area', 'Calgary and Airdrie');
  await page.locator('#ad-next-btn').click();
  await page.waitForFunction(() => document.getElementById('advertising-builder')?.dataset.step === 'creative', null, { timeout: 10000 });
  await page.setInputFiles('#ad-video', { name: 'roof-ad.webm', mimeType: 'video/webm', buffer: WEBM });
  for (let i = 0; i < 80; i += 1) { if ((await page.evaluate(() => document.getElementById('ad-video-data')?.value || '')).startsWith('data:video/webm')) break; await page.waitForTimeout(250); }
  await page.waitForSelector('#ad-video-poster-btn', { state: 'visible', timeout: 15000 });
  await page.evaluate(() => document.getElementById('ad-video-poster-btn')?.click());
  await page.waitForSelector('#modal-root .modal #ad-poster-grid', { timeout: 30000 });
  await page.waitForFunction(() => Number(document.getElementById('ad-poster-grid')?.dataset.count || 0) >= 1, null, { timeout: 30000 });
  await page.waitForTimeout(300);
  const picker = await page.evaluate(() => {
    const modal = document.querySelector('#modal-root .modal');
    const r = modal?.getBoundingClientRect();
    const grid = document.getElementById('ad-poster-grid');
    const frames = [...document.querySelectorAll('#ad-poster-grid .ts-ad-poster-frame')];
    const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length : 0;
    return {
      vw: innerWidth,
      vh: innerHeight,
      over: Math.round(document.documentElement.scrollWidth - innerWidth),
      modal: r ? { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } : null,
      count: Number(grid?.dataset.count || 0),
      skipped: Number(grid?.dataset.skipped || 0),
      cols,
      brightness: frames.map((el) => Number(el.dataset.brightness || 0)),
      imgs: frames.map((el) => { const img = el.querySelector('img'); const b = img?.getBoundingClientRect(); return b ? { w: Math.round(b.width), h: Math.round(b.height) } : null; }),
      status: document.getElementById('ad-poster-status')?.textContent.trim() || '',
      submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
    };
  });
  console.log('POSTER_PHONE', JSON.stringify(picker));
  assert.ok(picker.over <= 1, `Poster picker should not allow sideways scroll: ${JSON.stringify(picker)}`);
  assert.ok(picker.modal && picker.modal.left >= 0 && picker.modal.right <= picker.vw + 1 && picker.modal.top >= 0 && picker.modal.bottom <= picker.vh + 1, `Poster modal must fit the phone screen: ${JSON.stringify(picker.modal)}`);
  assert.ok(picker.count >= 2 && picker.cols === 2 && picker.imgs.every((x) => x && x.w > 40 && x.h > 20), `Poster frames should sit in two columns on a phone: ${JSON.stringify(picker)}`);
  assert.ok(picker.brightness.every((n) => n >= 26), `Dark poster frames should be skipped: ${JSON.stringify(picker)}`);
  assert.ok(picker.status.includes('Pick one of') && picker.submit.includes('Use selected frame'), `Poster picker status or submit is wrong: ${JSON.stringify(picker)}`);
  await page.evaluate(() => document.querySelectorAll('#toasts .toast').forEach((t) => t.remove()));
  await page.screenshot({ path: 'files/ads-poster-picker-phone.png' });
  await page.locator('#ad-poster-grid input[name="ad-poster-frame"]').first().check();
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await page.waitForFunction(() => !document.querySelector('#modal-root .modal') && (document.getElementById('ad-video-poster-data')?.value || '').startsWith('data:image/'), null, { timeout: 10000 });
  await page.waitForTimeout(250);
  const picked = await page.evaluate(() => ({
    data: (document.getElementById('ad-video-poster-data')?.value || '').slice(0, 30),
    at: Number(document.getElementById('ad-video-poster-at')?.value || 0),
    preview: Boolean(document.querySelector('#ad-video-poster-preview img')),
    videoPoster: (document.querySelector('#ad-video-preview video')?.getAttribute('poster') || '').slice(0, 30),
    over: Math.round(document.documentElement.scrollWidth - innerWidth),
  }));
  console.log('POSTER_PICKED_PHONE', JSON.stringify(picked));
  assert.ok(picked.data.startsWith('data:image/') && picked.at > 0 && picked.preview && picked.videoPoster.startsWith('data:image/') && picked.over <= 1, `Picked poster should fill the phone preview: ${JSON.stringify(picked)}`);
  await page.locator('#ad-video-poster-preview').scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'files/ads-poster-picked-phone.png' });

  /* A fully black video has no bright frame. The picker must skip the dark
     frames, say so, and fall back to the brightest dark frame instead of
     leaving the poster empty. */
  const darkB64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 180;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
    const stream = c.captureStream(10);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.start();
    await new Promise((r) => setTimeout(r, 1200));
    const stopped = new Promise((r) => { rec.onstop = r; });
    rec.stop();
    await stopped;
    const buf = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 1) s += String.fromCharCode(buf[i]);
    return btoa(s);
  });
  assert.ok(darkB64.length > 100, 'Could not make a dark test video.');
  await page.setInputFiles('#ad-video', { name: 'dark-ad.webm', mimeType: 'video/webm', buffer: Buffer.from(darkB64, 'base64') });
  await page.waitForFunction((old) => { const v = document.getElementById('ad-video-data')?.value || ''; return v.startsWith('data:video/webm') && v !== old; }, picked.data, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.waitForSelector('#ad-video-poster-btn', { state: 'visible', timeout: 15000 });
  await page.evaluate(() => document.getElementById('ad-video-poster-btn')?.click());
  await page.waitForSelector('#modal-root .modal #ad-poster-grid', { timeout: 30000 });
  await page.waitForFunction(() => Number(document.getElementById('ad-poster-grid')?.dataset.count || 0) >= 1, null, { timeout: 30000 });
  await page.waitForTimeout(300);
  const darkPicker = await page.evaluate(() => {
    const grid = document.getElementById('ad-poster-grid');
    const frames = [...document.querySelectorAll('#ad-poster-grid .ts-ad-poster-frame')];
    return {
      count: Number(grid?.dataset.count || 0),
      skipped: Number(grid?.dataset.skipped || 0),
      brightness: frames.map((el) => Number(el.dataset.brightness || 0)),
      status: document.getElementById('ad-poster-status')?.textContent.trim() || '',
      over: Math.round(document.documentElement.scrollWidth - innerWidth),
    };
  });
  console.log('POSTER_DARK_PHONE', JSON.stringify(darkPicker));
  assert.ok(darkPicker.count >= 1 && darkPicker.skipped >= 1 && darkPicker.brightness.every((n) => n < 26) && /dark frame/i.test(darkPicker.status) && darkPicker.over <= 1, `Dark video should skip dark frames and fall back to one: ${JSON.stringify(darkPicker)}`);
  await page.evaluate(() => document.querySelectorAll('#toasts .toast').forEach((t) => t.remove()));
  await page.screenshot({ path: 'files/ads-poster-dark-fallback-phone.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  assert.equal(errors.length, 0, `Poster phone check reported errors: ${errors.join(' | ')}`);
  console.log('AD_POSTER_PHONE_OK');
} finally {
  await browser.close();
  stop();
}
