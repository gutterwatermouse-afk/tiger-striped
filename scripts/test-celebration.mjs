// The two cut screens: an auction win and a closed sale, five seconds each,
// different films, over any page and for the office, sales and partners.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function signInAsOffice(page) {
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key));
    if (!state) throw new Error('The app did not seed its demo data.');
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(600);
}

async function cut(page, kind, detail = {}) {
  const before = await page.locator('.cut').count();
  const opened = await page.evaluate(({ kind, detail }) => {
    const event = new CustomEvent('tsf:cut', { detail: { kind, ...detail } });
    document.dispatchEvent(event);
    return true;
  }, { kind, detail });
  assert.equal(opened, true);
  await page.waitForSelector(`.cut-${kind}`, { timeout: 5_000 });
  return before;
}

async function cutInfo(page) {
  return page.evaluate(() => {
    const cut = document.querySelector('.cut');
    if (!cut) return null;
    const video = cut.querySelector('.cut-film');
    const title = cut.querySelector('.cut-title h2');
    const sub = cut.querySelector('.cut-sub');
    const progress = cut.querySelector('.cut-progress');
    const rect = (node) => {
      const r = node && node.getBoundingClientRect();
      return r ? { top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) } : null;
    };
    return {
      kind: cut.classList.contains('cut-auction') ? 'auction' : cut.classList.contains('cut-sale') ? 'sale' : 'unknown',
      title: title?.textContent.trim(),
      sub: sub?.textContent.replace(/\s+/g, ' ').trim(),
      art: video?.getAttribute('poster'),
      film: video?.currentSrc || '',
      video: !!video,
      videoWidth: video?.videoWidth || 0,
      videoHeight: video?.videoHeight || 0,
      duration: video ? Math.round(video.duration) : 0,
      currentTime: video?.currentTime || 0,
      paused: video ? video.paused : true,
      skip: !!cut.querySelector('.cut-skip'),
      signature: !!cut.querySelector('.cut-sign'),
      focus: !!cut.querySelector('.cut-focus'),
      z: Number(getComputedStyle(cut).zIndex),
      progress: progress && getComputedStyle(progress).animationDuration,
      bodyLocked: document.body.classList.contains('cut-open') && getComputedStyle(document.body).overflow === 'hidden',
      count: document.querySelectorAll('.cut').length,
      fit: video ? getComputedStyle(video).objectFit : '',
      position: video ? getComputedStyle(video).objectPosition : '',
      filmBox: rect(video),
      skipBox: rect(cut.querySelector('.cut-skip')),
      titleBox: rect(cut.querySelector('.cut-title')),
      subBox: rect(sub),
      creditBox: rect(cut.querySelector('.cut-credit')),
      viewport: { width: window.innerWidth, height: window.innerHeight },
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await signInAsOffice(page);
  await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });

  // The auction cut: amber, pushing in, with the focus brackets.
  await cut(page, 'auction', { company: 'Summit Roofing', job: 'WO-1042', address: '148 Maple Avenue' });
  await page.waitForTimeout(1300);
  let info = await cutInfo(page);
  assert.ok(info, 'The auction cut did not open.');
  assert.equal(info.kind, 'auction');
  assert.equal(info.title, 'Auction winner!');
  assert.match(info.art, /cut-auction\.webp/, `The auction cut used the wrong poster: ${info.art}`);
  assert.match(info.film, /cut-auction\.(webm|mp4)/, `The auction cut did not load its film: ${info.film}`);
  assert.equal(info.video, true, 'The auction cut has no video.');
  assert.equal(info.videoWidth, 3840, `The auction film is not 4K wide (${info.videoWidth}).`);
  assert.equal(info.videoHeight, 2160, `The auction film is not 4K tall (${info.videoHeight}).`);
  assert.equal(info.duration, 5, `The auction film is not five seconds (${info.duration}s).`);
  assert.equal(info.paused, false, 'The auction film is not playing.');
  assert.ok(info.currentTime > 0.3, `The auction film has not advanced (${info.currentTime}s).`);
  assert.match(info.sub, /Winner: Summit Roofing/, `The auction cut does not name the winner: ${info.sub}`);
  assert.equal(info.skip, true, 'The auction cut has no skip control.');
  assert.equal(info.focus, true, 'The auction cut is missing its camera brackets.');
  assert.equal(info.signature, false, 'The auction cut looks like the sale cut.');
  assert.equal(info.z, 12000, 'The cut does not sit above every screen.');
  assert.equal(info.progress, '5s', `The auction cut is not five seconds (${info.progress}).`);
  assert.equal(info.bodyLocked, true, 'The page behind the auction cut can still scroll.');
  assert.equal(info.count, 1, 'More than one cut is on screen.');
  console.log('Auction win plays its own amber cut for five seconds');

  // The partner win and the sales-associate sale can land together: the sale
  // queues behind the auction film instead of replacing it or being dropped.
  await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent('tsf:cut', { detail: { kind: 'sale', customer: 'Queued Customer', soldBy: 'Queued Associate', job: 'WO-1043', total: '$9,000' } }));
  });
  assert.equal(await page.locator('.cut').count(), 1, 'A queued cut replaced the one on screen.');
  assert.equal(await page.locator('.cut-auction').count(), 1, 'A queued cut cut in front of the auction film.');
  console.log('The sale film queues behind the partner win');

  // It cuts away by itself after five seconds, then the queued sale plays.
  const started = Date.now();
  await page.waitForSelector('.cut-auction', { state: 'detached', timeout: 7_000 });
  const shown = Date.now() - started + 1300;
  assert.ok(shown >= 4_600 && shown <= 6_200, `The auction cut lasted ${Math.round(shown)}ms, not five seconds.`);
  await page.waitForSelector('.cut-sale', { timeout: 3_000 });
  const queued = await cutInfo(page);
  assert.match(queued.sub, /Sold by Queued Associate/, `The queued sale does not name its sales associate: ${queued.sub}`);
  await page.locator('.cut-skip').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.cut').count(), 0, 'Skip did not clear the queued sale.');
  console.log(`The auction cut lasts five seconds (${Math.round(shown)}ms), then the queued sale plays`);

  // The sale cut: cream, settling back, with a drawn signature.
  await page.evaluate(() => { location.hash = '#/money'; });
  await page.waitForTimeout(500);
  await page.locator('.cut, #install-banner, #tour-invite').evaluateAll((els) => els.forEach((el) => el.id === 'celebration-cut' && el.remove()));
  await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
  await cut(page, 'sale', { customer: 'Renee Callaghan', soldBy: 'Dana Whitfield', job: 'WO-1042', total: '$18,420' });
  await page.waitForTimeout(1800);
  info = await cutInfo(page);
  assert.ok(info, 'The sale cut did not open.');
  assert.equal(info.kind, 'sale');
  assert.equal(info.title, 'Sale closed!');
  assert.match(info.art, /cut-sale\.webp/, `The sale cut used the wrong poster: ${info.art}`);
  assert.match(info.film, /cut-sale\.(webm|mp4)/, `The sale cut did not load its film: ${info.film}`);
  assert.equal(info.videoWidth, 3840, `The sale film is not 4K wide (${info.videoWidth}).`);
  assert.equal(info.videoHeight, 2160, `The sale film is not 4K tall (${info.videoHeight}).`);
  assert.equal(info.duration, 5, `The sale film is not five seconds (${info.duration}s).`);
  assert.equal(info.paused, false, 'The sale film is not playing.');
  assert.ok(info.currentTime > 0.3, `The sale film has not advanced (${info.currentTime}s).`);
  assert.match(info.sub, /Renee Callaghan signed/, `The sale cut does not name the customer: ${info.sub}`);
  assert.match(info.sub, /Sold by Dana Whitfield/, `The sale cut does not name the sales associate: ${info.sub}`);
  assert.equal(info.signature, true, 'The sale cut is missing the signed-contract line.');
  assert.equal(info.focus, false, 'The sale cut looks like the auction cut.');
  console.log('The closed sale plays a different cream cut, from another page');

  // Skip ends it at once and lets the page scroll again.
  await page.locator('.cut-skip').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.cut').count(), 0, 'Skip did not close the sale cut.');
  const unlocked = await page.evaluate(() => !document.body.classList.contains('cut-open') && getComputedStyle(document.body).overflow !== 'hidden');
  assert.equal(unlocked, true, 'The page stayed frozen after the cut closed.');
  console.log('Skip closes the cut and unlocks the page');

  // Partner, sales associate and admin each see both cuts.
  for (const role of ['contractor', 'sales', 'admin']) {
    await page.evaluate(({ key, role }) => {
      const state = JSON.parse(localStorage.getItem(key));
      state.role = role;
      localStorage.setItem(key, JSON.stringify(state));
    }, { key: KEY, role });
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('tsf:cut', { detail: { kind: 'sale' } })));
    await page.waitForSelector('.cut-sale', { timeout: 5_000 });
    await page.locator('.cut-skip').click();
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.cut').count(), 0, `${role} could not close a cut.`);
    console.log(`${role} sees the cuts`);
  }

  // Phone pass: a portrait crop, a full-size Skip button and safe-area spacing.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => { location.hash = '#/today'; });
  await page.waitForTimeout(400);
  await cut(page, 'sale', { customer: 'Renee Callaghan', soldBy: 'Dana Whitfield', job: 'WO-1042', total: '$18,420' });
  await page.waitForTimeout(900);
  let phone = await cutInfo(page);
  assert.deepEqual(phone.filmBox, { top: 0, left: 0, right: 390, bottom: 844, width: 390, height: 844 }, `The portrait film does not fill the phone: ${JSON.stringify(phone.filmBox)}`);
  assert.equal(phone.fit, 'cover', `The portrait film is not cropped to fill: ${phone.fit}`);
  assert.equal(phone.position, '52% 50%', `The sale film has the wrong portrait crop: ${phone.position}`);
  assert.equal(phone.overflowX, false, 'The portrait cut pushes the page sideways.');
  assert.ok(phone.skipBox.height >= 44 && phone.skipBox.width >= 64, `Skip is too small on a phone: ${JSON.stringify(phone.skipBox)}`);
  assert.ok(phone.skipBox.top >= 12 && phone.skipBox.right <= 378, `Skip is under the notch or off the edge: ${JSON.stringify(phone.skipBox)}`);
  assert.ok(phone.creditBox.top >= 12 && phone.creditBox.left >= 12, `The cut credit is under the notch or off the edge: ${JSON.stringify(phone.creditBox)}`);
  assert.ok(phone.creditBox.right < phone.skipBox.left, `The credit and Skip overlap: ${JSON.stringify({ credit: phone.creditBox, skip: phone.skipBox })}`);
  assert.ok(phone.titleBox.top > phone.skipBox.bottom, `The title runs into Skip: ${JSON.stringify({ title: phone.titleBox, skip: phone.skipBox })}`);
  assert.ok(phone.subBox.bottom <= 844 && phone.subBox.left >= 0 && phone.subBox.right <= 390, `The sale text runs off the phone: ${JSON.stringify(phone.subBox)}`);
  await page.locator('.cut-skip').click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.cut').count(), 0, 'Skip did not close the portrait sale cut.');

  await cut(page, 'auction', { company: 'Summit Roofing', job: 'WO-1042', address: '148 Maple Avenue' });
  await page.waitForTimeout(900);
  phone = await cutInfo(page);
  assert.deepEqual(phone.filmBox, { top: 0, left: 0, right: 390, bottom: 844, width: 390, height: 844 }, `The portrait auction film does not fill the phone: ${JSON.stringify(phone.filmBox)}`);
  assert.equal(phone.fit, 'cover', `The portrait auction film is not cropped to fill: ${phone.fit}`);
  assert.equal(phone.position, '47% 50%', `The auction film has the wrong portrait crop: ${phone.position}`);
  assert.ok(phone.skipBox.height >= 44 && phone.skipBox.width >= 64, `The auction Skip is too small on a phone: ${JSON.stringify(phone.skipBox)}`);
  assert.ok(phone.titleBox.top > phone.skipBox.bottom && phone.subBox.bottom <= 844, `The auction text does not fit the phone: ${JSON.stringify({ title: phone.titleBox, sub: phone.subBox })}`);
  console.log('Portrait phones get a cropped film, a full-size Skip and safe-area spacing');

  // Escape closes it too.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.cut').count(), 0, 'Escape did not close the cut.');
  console.log('Escape closes the cut');

  console.log(`Celebration cut check passed on ${TARGET}`);
} finally {
  await browser.close();
}
