import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3598;
const TARGET = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-tall-'));
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: path.join(DIR, 's.json') }, stdio: 'ignore' });
for (let i = 0; i < 60; i += 1) { try { if ((await fetch(TARGET)).ok) break; } catch {} await sleep(150); }
const jobs = [
  ['hvac', 'files/demo/raw/s121-120-stage-121-heating-cooling-trade-page.png'],
  ['plumbing', 'files/demo/raw/s123-122-stage-123-plumbing-trade-page.png'],
  ['steam', 'files/demo/raw/s124-123-stage-124-steamfitting-trade-page.png'],
  ['carpentry', 'files/demo/raw/s125-124-stage-125-carpentry-trade-page.png'],
  ['welding', 'files/demo/raw/s127-126-stage-127-welding-trade-page.png'],
  ['windows', 'files/demo/raw/s128-127-stage-128-windows-doors-trade-page.png'],
];
const TMP = '/tmp/tall-parts';
fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.route('**/api/**', (r) => r.abort());
const manifest = [];
for (const [route, out] of jobs) {
  await page.goto(`${TARGET}#/${route}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
  await page.addStyleTag({ content: '.toasts{display:none!important} *{animation:none!important;transition:none!important}' }).catch(() => {});
  await page.waitForTimeout(700);
  const total = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  const parts = [];
  const CH = 28000;
  for (let y = 0, i = 0; y < total; y += CH, i += 1) {
    const h = Math.min(CH, total - y);
    const p = path.join(TMP, `${route}-${i}.png`);
    await page.screenshot({ path: p, clip: { x: 0, y, width: 390, height: h }, fullPage: true });
    parts.push({ file: p, y, h });
  }
  manifest.push({ route, out, total, parts });
  console.log(route, 'height', total, 'parts', parts.length);
}
fs.writeFileSync(path.join(TMP, 'manifest.json'), JSON.stringify(manifest));
await browser.close();
server.kill();
