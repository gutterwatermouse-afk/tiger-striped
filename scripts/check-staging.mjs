// Check the live staging copy before the same build goes to production.
//
//   node scripts/check-staging.mjs [url]
//
// With no URL it checks the staging site in shared/environment.js. A pass means:
// the health answer says staging and not live, the page carries the staging
// banner and no-index marks, the page is stamped with the newest build, the
// build's script and style answer 200, and a real browser shows the banner on
// desktop and phone without a sideways scroll.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firefox } from 'playwright';
import { STAGING_HOST } from '../shared/environment.js';

const BASE = String(process.argv[2] || process.env.STAGING_URL || `https://${STAGING_HOST}`).replace(/\/+$/, '');
const builds = readFileSync(new URL('../src/js/views/whats-new.js', import.meta.url), 'utf8');
const build = (builds.match(/id:\s*"(tb\d+)"/) || [])[1];
assert.ok(build, 'the newest build id was not found in whats-new.js');
const stamp = new RegExp(`\\b${build}\\b`);

const healthRes = await fetch(`${BASE}/api/health?cb=${Date.now()}`, { cache: 'no-store' });
assert.equal(healthRes.status, 200, `staging health answered ${healthRes.status}`);
const health = await healthRes.json();
assert.equal(health.ok, true, 'staging health did not say ok');
assert.equal(health.db, true, 'staging health did not say the database is up');
assert.equal(health.environment, 'staging', `staging health says environment ${health.environment}`);
assert.equal(health.staging, true, `staging health says staging is ${health.staging}`);
assert.equal(health.live, false, `staging health says live is ${health.live}`);
console.log(`staging health: environment=staging, live=false, db=true, rev=${health.rev}, build checked=${build}`);

const pageRes = await fetch(`${BASE}/?cb=${Date.now()}`, { cache: 'no-store' });
assert.equal(pageRes.status, 200, `staging home page answered ${pageRes.status}`);
assert.match(pageRes.headers.get('x-robots-tag') || '', /noindex/i, 'staging home page has no X-Robots-Tag noindex header');
const html = await pageRes.text();
assert.match(html, stamp, `the staging home page is not stamped ${build}`);
assert.match(html, /data-staging-banner/, 'the staging home page has no staging banner');
assert.match(html, /<meta\s+name=["']robots["'][^>]*noindex/i, 'the staging home page has no robots noindex meta');
console.log(`staging page: stamped ${build}, staging banner present, noindex header and meta present`);

for (const [path, label] of [[`/js/app.${build}.bundle.js`, 'script'], [`/styles.${build}.css`, 'style']]) {
  const res = await fetch(`${BASE}${path}?cb=${Date.now()}`, { cache: 'no-store' });
  assert.equal(res.status, 200, `staging ${label} ${path} answered ${res.status}`);
}
console.log(`staging assets: js/app.${build}.bundle.js and styles.${build}.css answer 200`);

const browser = await firefox.launch();
try {
  for (const [w, h, tag] of [[1280, 900, 'desktop'], [390, 844, 'phone']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 160)));
    await page.goto(`${BASE}/?cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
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
        bannerVisible: Boolean(banner && box && box.width > 40 && box.height > 10 && getComputedStyle(banner).display !== 'none' && getComputedStyle(banner).visibility !== 'hidden'),
        docX: document.documentElement.scrollWidth - innerWidth,
        meta: meta?.getAttribute('content') || '',
        chars: text.length,
        bad: /Something went wrong|That screen hit an error/.test(text) ? 'error card' : '',
      };
    });
    assert.ok(r.bannerVisible, `[${tag}] the staging banner is not visible`);
    assert.match(r.bannerText, /Staging copy/i, `[${tag}] the banner does not say Staging copy`);
    assert.ok(r.docX <= 2, `[${tag}] the staging page scrolls sideways by ${r.docX}px`);
    assert.ok(r.chars > 200, `[${tag}] the staging page holds too little writing (${r.chars})`);
    assert.match(r.meta, /noindex/i, `[${tag}] no robots noindex meta on the staging page`);
    assert.ok(!r.bad, `[${tag}] the staging page shows ${r.bad}`);
    assert.equal(errors.length, 0, `[${tag}] page errors: ${errors.join('; ')}`);
    console.log(`PASS [${tag}] staging banner visible, no sideways scroll (${r.docX}px), noindex meta, ${r.chars} chars`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(`staging check passed for build ${build} at ${BASE}`);
