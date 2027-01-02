// Live check of Roles & screens on the production office: make a role, give it to
// a staff sign-in, open the live app as that person, check the menu and a refused
// screen, then put everything back.
//
// The owner password is read from tmp/owner-pw.txt.
import fs from 'node:fs';
import { firefox } from 'playwright';

const BASE = process.env.LIVE_URL || 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page';
const OWNER = process.env.OWNER_EMAIL || 'gutterwatermouse@gmail.com';
const OWNER_PW = (process.env.OWNER_PW || (fs.existsSync('tmp/owner-pw.txt') ? fs.readFileSync('tmp/owner-pw.txt', 'utf8').trim() : '')).trim();
/* This check changes production data. Run it only where the live owner password
   is supplied, for example a developer machine or a job with the secret. */
if (!OWNER_PW) {
  console.log('live screen role check skipped: OWNER_PW is not set and tmp/owner-pw.txt is missing');
  process.exit(0);
}
const STAFF = 'role.check@tigerstriped.ca';
const STAFF_PW = 'RoleCheck2026pass';
const ROLE = 'Estimator';
const WANT = ['#/today', '#/work-orders', '#/privacy', '#/welcome', '#/support'];

let cookie = '';
let lastSetCookies = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const call = async (method, path, body) => {
  let res = null;
  let text = '';
  for (let tryNo = 0; tryNo < 10; tryNo += 1) {
    try {
      res = await fetch(`${BASE}${path}`, {
        method,
        headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      text = await res.text();
    } catch (err) {
      res = null;
      text = '';
      await sleep(1200 + tryNo * 900);
      continue;
    }
    if (res.status < 500) break;
    /* The host answers 502 Site unavailable in short bursts on a busy office.
       Wait a little longer each time and try again. */
    await sleep(1200 + tryNo * 900);
  }
  if (!res) return { status: 503, data: { raw: 'network error' } };
  const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  lastSetCookies = set.map((line) => line.split(';')[0]).filter((pair) => pair.includes('='));
  for (const line of set) {
    const [pair] = line.split(';');
    if (pair.includes('=')) cookie = pair;
  }
  let data = {};
  try {
    data = JSON.parse(text);
  } catch (err) {
    data = { raw: text.slice(0, 160) };
  }
  return { status: res.status, data };
};

const fail = (message) => {
  throw new Error(message);
};

let ownerCookie = '';
let roleSaved = false;
let staffMade = false;
let staffCookie = '';
let checkError = null;

const cleanup = async () => {
  if (!ownerCookie) return;
  cookie = ownerCookie;
  let back = { status: 0 };
  for (let tries = 0; tries < 3; tries += 1) {
    const latest = await call('GET', '/api/state?lean=1');
    if (latest.status !== 200) continue;
    const perms = JSON.parse(JSON.stringify((latest.data && latest.data.data && latest.data.data.permissions) || { roles: {}, people: {} }));
    if (perms.roles) delete perms.roles[ROLE];
    if (perms.people) delete perms.people[STAFF];
    back = await call('PUT', '/api/state', { baseRev: latest.data.rev, partial: true, data: { permissions: perms } });
    if (back.status === 200) break;
  }
  if (back.status !== 200) console.log(`the role table was not cleared: ${back.status}`);
  if (staffMade) {
    const removed = await call('POST', '/api/team/remove', { email: STAFF });
    console.log(`staff sign-in removed: ${removed.status}`);
  }
  const after = await call('GET', '/api/state?lean=1');
  const permsAfter = (after.data && after.data.data && after.data.data.permissions) || {};
  const left = Object.keys(permsAfter.roles || {});
  const people = Object.keys(permsAfter.people || {});
  if (left.length || people.length) {
    console.log(`the office record still has roles: ${left.join(', ') || 'none'}; people: ${people.join(', ') || 'none'}`);
  } else {
    console.log(`the office is back as it was: no screen roles, revision ${after.data && after.data.rev}`);
  }
};

try {
  const login = await call('POST', '/api/login', { email: OWNER, password: OWNER_PW });
  if (login.status !== 200) fail(`owner sign-in failed: ${login.status}`);
  ownerCookie = cookie;
  console.log('owner signed in on the live site');

  /* One role that opens two screens, on the office record. The lean read gives
     the revision and the role table without the big lists. */
  const opened = await call('GET', '/api/state?lean=1');
  if (opened.status !== 200) fail(`office record not read: ${opened.status}`);
  const perms = JSON.parse(JSON.stringify((opened.data.data && opened.data.data.permissions) || {}));
  perms.roles = { ...(perms.roles || {}), [ROLE]: { label: ROLE, base: 'sales', screens: ['today', 'work-orders'] } };
  perms.people = { ...(perms.people || {}), [STAFF]: ROLE };
  const saved = await call('PUT', '/api/state', { baseRev: opened.data.rev, partial: true, data: { permissions: perms } });
  if (saved.status !== 200) fail(`role table not saved: ${saved.status}`);
  roleSaved = true;
  console.log('role saved on the office record');

  /* A staff sign-in to hold it. */
  const made = await call('POST', '/api/staff/login', { email: STAFF, name: 'Role Check', password: STAFF_PW, role: 'sales' });
  /* The staff sign-in just made its own session cookie. The browser takes that
     cookie instead of typing the password once more, so a busy host does not
     turn the one extra sign-in into a refusal. */
  staffCookie = lastSetCookies.find((pair) => pair.startsWith('tsf_sid=')) || '';
  cookie = ownerCookie;
  if (made.status !== 200) fail(`staff sign-in not made: ${made.status}`);
  staffMade = true;
  const given = await call('POST', '/api/team/role', { email: STAFF, roleName: ROLE });
  if (given.status !== 200) fail(`role not given: ${given.status}`);
  if (!given.data.person || given.data.person.roleName !== ROLE || given.data.person.role !== 'sales') {
    fail(`the person did not keep the role and the base: ${JSON.stringify(given.data.person || {})}`);
  }
  console.log(`role given: the person carries ${given.data.person.roleName} on the ${given.data.person.role} base`);

  const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 950 } });
    if (!staffCookie) fail('the staff sign-in made no session cookie');
    await context.addCookies([{ name: 'tsf_sid', value: staffCookie.slice('tsf_sid='.length), url: BASE }]);
    const page = await context.newPage();
    page.on('pageerror', (err) => console.log('page error:', err.message));
    let menu = [];
    /* The office record is large and the host answers 502 now and then; try the
       page again until the menu narrows to the role's screens. */
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await page.goto(`${BASE}/#/today`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.waitForSelector('#app .shell', { timeout: 40_000 });
      await page.waitForFunction((want) => {
        const links = [...document.querySelectorAll('#app .nav a[href^="#/"]')].map((a) => a.getAttribute('href'));
        return links.length === want.length && want.every((href) => links.includes(href));
      }, WANT, { timeout: 25_000 }).catch(() => null);
      menu = await page.evaluate(() => [...document.querySelectorAll('#app .nav a[href^="#/"]')].map((a) => a.getAttribute('href')));
      if (menu.length === WANT.length && WANT.every((href) => menu.includes(href))) break;
    }
    console.log(`their menu: ${menu.join(' ')}`);
    if (menu.length !== WANT.length || WANT.some((href) => !menu.includes(href))) {
      fail(`the menu is not the five screens the role opens: ${menu.join(' ')}`);
    }
    const heading = (await page.locator('#app h1').first().innerText()).trim().replace(/\s+/g, ' ');
    if (!heading) fail('the screen the role opens drew no heading');
    console.log(`their own screen opens: ${heading}`);

    await page.goto(`${BASE}/#/accounting`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /does not open this screen/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
    const refusal = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
    if (!/\bdoes not open this screen\b/i.test(refusal)) fail('a screen outside the role was not refused');
    /* The card is drawn in capitals, so the match ignores case. */
    if (!/opens 2 screens?: Today/i.test(refusal)) fail('the refusal does not name the screens the role opens');
    console.log('a screen outside the role is refused, and the refusal names the screens the role opens');
    await page.screenshot({ path: 'tmp/live-roles-refusal.png', fullPage: true });
    console.log('photographed tmp/live-roles-refusal.png');
  } finally {
    await browser.close().catch(() => {});
  }
} catch (err) {
  checkError = err;
} finally {
  await cleanup();
}
if (checkError) throw checkError;
console.log('live screen role check passed');
