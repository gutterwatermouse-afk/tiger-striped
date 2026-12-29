// The staging copy is marked on staging and stays plain on live, locally.
//
//   node scripts/test-staging-copy.mjs
//
// A pass means: the preview host is classified as staging and the live host as
// production; a local server in staging mode answers health as staging and not
// live, marks every HTML page with the banner and no-index header/meta, and a
// browser shows the banner on desktop and phone with no sideways scroll; the
// same server in normal mode answers production and live, has no banner, and
// sends no no-index mark.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { PRODUCTION_HOST, STAGING_HOST, environmentInfo, markStagingHtml, siteEnvironment } from '../shared/environment.js';

/* ---------- 1. Host rules ---------- */

assert.deepEqual(environmentInfo(STAGING_HOST), { environment: 'staging', staging: true, live: false }, 'the preview host is not staging');
assert.deepEqual(environmentInfo(`${STAGING_HOST}:443`), { environment: 'staging', staging: true, live: false }, 'the preview host with a port is not staging');
assert.deepEqual(environmentInfo(PRODUCTION_HOST), { environment: 'production', staging: false, live: true }, 'the live host is not production');
assert.deepEqual(environmentInfo('127.0.0.1:3195'), { environment: 'production', staging: false, live: true }, 'a local address should default to production');
assert.equal(siteEnvironment('example.test', 'staging'), 'staging', 'the staging override did not work');
assert.equal(siteEnvironment(STAGING_HOST, 'production'), 'production', 'the production override did not work');

const marked = markStagingHtml('<!doctype html><html><head><title>Tiger Striped</title></head><body><div id="app"></div></body></html>');
assert.match(marked, /<meta name="robots" content="noindex,nofollow">/, 'the staging HTML has no robots meta');
assert.match(marked, /data-staging-banner/, 'the staging HTML has no banner');
assert.match(marked, /Staging copy\./, 'the staging banner does not say Staging copy');
assert.equal(markStagingHtml(marked), marked, 'marking the same HTML twice changed it again');
console.log('host rules: preview is staging, live is production, staging HTML gets banner and noindex meta');

/* ---------- 2. Local staging server ---------- */

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = `/tmp/tsf-staging-copy-${process.pid}`;
const servers = [];
const startServer = async (port, extraEnv) => {
  const server = spawn(process.execPath, ['server/index.mjs'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      TSF_DATA_FILE: `${DIR}/store-${port}.json`,
      TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com',
      TSF_OWNER_PASSWORD: 'StagingTest2026!',
      RESEND_API_KEY: '',
      ...extraEnv,
    },
    stdio: 'ignore',
  });
  servers.push(server);
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i += 1) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return { server, base };
    } catch {}
    await sleep(200);
  }
  throw new Error(`local server on ${port} did not start`);
};
const stopAll = () => {
  for (const server of servers) {
    try { server.kill('SIGKILL'); } catch {}
  }
  for (const server of servers.splice(0)) server.removeAllListeners?.();
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stopAll);

const browser = await firefox.launch();
try {
  const staging = await startServer(3195, { TSF_ENVIRONMENT: 'staging' });
  const sHealth = await (await fetch(`${staging.base}/api/health`)).json();
  assert.equal(sHealth.ok, true, 'staging health did not say ok');
  assert.equal(sHealth.environment, 'staging', `staging health says environment ${sHealth.environment}`);
  assert.equal(sHealth.staging, true, `staging health says staging is ${sHealth.staging}`);
  assert.equal(sHealth.live, false, `staging health says live is ${sHealth.live}`);

  const sPage = await fetch(`${staging.base}/`);
  assert.equal(sPage.status, 200, `staging home answered ${sPage.status}`);
  assert.match(sPage.headers.get('x-robots-tag') || '', /noindex/i, 'staging home has no noindex header');
  const sHtml = await sPage.text();
  assert.match(sHtml, /data-staging-banner/, 'staging home has no banner');
  assert.match(sHtml, /<meta\s+name=["']robots["'][^>]*noindex/i, 'staging home has no robots meta');
  assert.match(sHtml, /Staging copy\./, 'staging home banner does not say Staging copy');

  const sShare = await fetch(`${staging.base}/share.html`);
  assert.equal(sShare.status, 200, `staging share page answered ${sShare.status}`);
  assert.match(await sShare.text(), /data-staging-banner/, 'staging share page has no banner');
  assert.match(sShare.headers.get('x-robots-tag') || '', /noindex/i, 'staging share page has no noindex header');
  console.log('staging server: health says staging and not live; HTML and share pages carry banner, noindex meta and header');

  for (const [w, h, tag] of [[1280, 900, 'desktop'], [390, 844, 'phone']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
    await page.goto(`${staging.base}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('[data-staging-banner]', { state: 'visible', timeout: 20000 });
    await page.waitForFunction(() => (document.body.innerText || '').trim().length > 200, { timeout: 20000 }).catch(() => null);
    await page.waitForTimeout(900);
    const r = await page.evaluate(() => {
      const banner = document.querySelector('[data-staging-banner]');
      const box = banner ? banner.getBoundingClientRect() : null;
      const meta = document.querySelector('meta[name="robots"]');
      const text = (document.body.innerText || '').trim();
      return {
        bannerText: (banner?.innerText || '').trim(),
        bannerVisible: Boolean(banner && box && box.width > 40 && box.height > 10 && getComputedStyle(banner).display !== 'none'),
        docX: document.documentElement.scrollWidth - innerWidth,
        meta: meta?.getAttribute('content') || '',
        chars: text.length,
        bad: /Something went wrong|That screen hit an error/.test(text) ? 'error card' : '',
      };
    });
    assert.ok(r.bannerVisible, `[${tag}] staging banner is not visible`);
    assert.match(r.bannerText, /Staging copy/i, `[${tag}] staging banner text is wrong`);
    assert.ok(r.docX <= 2, `[${tag}] staging page scrolls sideways by ${r.docX}px`);
    assert.match(r.meta, /noindex/i, `[${tag}] staging page has no noindex meta`);
    assert.ok(r.chars > 200, `[${tag}] staging page holds too little writing (${r.chars})`);
    assert.ok(!r.bad, `[${tag}] staging page shows ${r.bad}`);
    assert.equal(errors.length, 0, `[${tag}] page errors: ${errors.join('; ')}`);
    console.log(`PASS [${tag}] staging banner visible, no sideways scroll (${r.docX}px), noindex meta`);
    await ctx.close();
  }

  staging.server.kill('SIGKILL');
  await sleep(400);

  /* ---------- 3. Local normal (live) server stays plain ---------- */

  const live = await startServer(3196, {});
  const lHealth = await (await fetch(`${live.base}/api/health`)).json();
  assert.equal(lHealth.ok, true, 'live health did not say ok');
  assert.equal(lHealth.environment, 'production', `live health says environment ${lHealth.environment}`);
  assert.equal(lHealth.staging, false, `live health says staging is ${lHealth.staging}`);
  assert.equal(lHealth.live, true, `live health says live is ${lHealth.live}`);

  const lPage = await fetch(`${live.base}/`);
  assert.equal(lPage.status, 200, `live home answered ${lPage.status}`);
  const lNoindex = lPage.headers.get('x-robots-tag') || '';
  assert.ok(!/noindex/i.test(lNoindex), `live home carries a noindex header: ${lNoindex}`);
  const lHtml = await lPage.text();
  assert.ok(!lHtml.includes('data-staging-banner'), 'live home carries the staging banner');
  assert.ok(!/Staging copy\./.test(lHtml), 'live home carries the staging words');

  for (const [w, h, tag] of [[390, 844, 'phone'], [1280, 900, 'desktop']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 });
    const page = await ctx.newPage();
    await page.goto(`${live.base}/`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('#app .shell', { timeout: 20000 }).catch(() => null);
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => ({
      banners: document.querySelectorAll('[data-staging-banner]').length,
      meta: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      docX: document.documentElement.scrollWidth - innerWidth,
      chars: (document.body.innerText || '').trim().length,
    }));
    assert.equal(r.banners, 0, `[${tag}] live page shows ${r.banners} staging banner(s)`);
    assert.ok(!/noindex/i.test(r.meta), `[${tag}] live page has a noindex meta: ${r.meta}`);
    assert.ok(r.docX <= 2, `[${tag}] live page scrolls sideways by ${r.docX}px`);
    assert.ok(r.chars > 200, `[${tag}] live page holds too little writing (${r.chars})`);
    console.log(`PASS [${tag}] live page has no staging banner, no noindex meta, no sideways scroll`);
    await ctx.close();
  }
  console.log('PASS live mode: health says production and live; pages stay unmarked');
} finally {
  await browser.close();
  stopAll();
}
console.log('Staging copy check passed: staging is marked and live stays plain.');
process.exit(0);
