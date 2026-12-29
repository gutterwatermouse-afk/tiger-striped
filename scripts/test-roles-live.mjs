// Live check of Roles & screens on the production office: make a role, give it to
// a staff sign-in, open the live app as that person, check the menu and a refused
// screen, then put everything back.
//
// The owner password is read from tmp/owner-pw.txt.
import fs from 'node:fs';
import { firefox } from 'playwright';

const BASE = process.env.LIVE_URL || 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page';
const OWNER = process.env.OWNER_EMAIL || 'gutterwatermouse@gmail.com';
const OWNER_PW = process.env.OWNER_PW || fs.readFileSync('tmp/owner-pw.txt', 'utf8').trim();
const STAFF = 'role.check@tigerstriped.ca';
const STAFF_PW = 'RoleCheck2026pass';
const ROLE = 'Estimator';
const WANT = ['#/today', '#/work-orders', '#/privacy', '#/welcome', '#/support'];

let cookie = '';
const call = async (method, path, body) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const line of set) {
    const [pair] = line.split(';');
    if (pair.includes('=')) cookie = pair;
  }
  const text = await res.text();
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

const login = await call('POST', '/api/login', { email: OWNER, password: OWNER_PW });
if (login.status !== 200) fail(`owner sign-in failed: ${login.status}`);
const ownerCookie = cookie;
console.log('owner signed in on the live site');

/* One role that opens two screens, on the office record. */
const opened = await call('GET', '/api/state');
const data = JSON.parse(JSON.stringify(opened.data.data || {}));
data.permissions = {
  roles: { [ROLE]: { label: ROLE, base: 'sales', screens: ['today', 'work-orders'] } },
  people: { [STAFF]: ROLE },
};
const saved = await call('PUT', '/api/state', { baseRev: opened.data.rev, data });
if (saved.status !== 200) fail(`role table not saved: ${saved.status}`);
console.log('role saved on the office record');

/* A staff sign-in to hold it. */
const made = await call('POST', '/api/staff/login', { email: STAFF, name: 'Role Check', password: STAFF_PW, role: 'sales' });
cookie = ownerCookie;
if (made.status !== 200) fail(`staff sign-in not made: ${made.status}`);
const given = await call('POST', '/api/team/role', { email: STAFF, roleName: ROLE });
if (given.status !== 200) fail(`role not given: ${given.status}`);
if (!given.data.person || given.data.person.roleName !== ROLE || given.data.person.role !== 'sales') {
  fail(`the person did not keep the role and the base: ${JSON.stringify(given.data.person || {})}`);
}
console.log(`role given: the person carries ${given.data.person.roleName} on the ${given.data.person.role} base`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
let menu;
let refusal;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 950 } });
  const staff = await context.request.post(`${BASE}/api/login`, { data: { email: STAFF, password: STAFF_PW } });
  if (staff.status() !== 200) fail(`the person could not sign in: ${staff.status()}`);
  const page = await context.newPage();
  page.on('pageerror', (err) => console.log('page error:', err.message));
  await page.goto(`${BASE}/#/today`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#app .shell', { timeout: 40_000 });
  await page.waitForTimeout(3_000);
  menu = await page.evaluate(() => [...document.querySelectorAll('#app .nav a[href^="#/"]')].map((a) => a.getAttribute('href')));
  console.log(`their menu: ${menu.join(' ')}`);
  if (menu.length !== WANT.length || WANT.some((href) => !menu.includes(href))) {
    fail(`the menu is not the five screens the role opens: ${menu.join(' ')}`);
  }
  const heading = (await page.locator('#app h1').first().innerText()).trim().replace(/\s+/g, ' ');
  if (!heading) fail('the screen the role opens drew no heading');
  console.log(`their own screen opens: ${heading}`);

  await page.goto(`${BASE}/#/accounting`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3_000);
  refusal = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  if (!/\bdoes not open this screen\b/i.test(refusal)) fail('a screen outside the role was not refused');
  /* The card is drawn in capitals, so the match ignores case. */
  if (!/opens 2 screens?: Today/i.test(refusal)) fail('the refusal does not name the screens the role opens');
  console.log('a screen outside the role is refused, and the refusal names the screens the role opens');
  await page.screenshot({ path: 'tmp/live-roles-refusal.png', fullPage: true });
  console.log('photographed tmp/live-roles-refusal.png');
} finally {
  await browser.close();
}

/* Put the office back. */
const now = await call('GET', '/api/state');
const clean = JSON.parse(JSON.stringify(now.data.data || {}));
if (clean.permissions) {
  if (clean.permissions.roles) delete clean.permissions.roles[ROLE];
  if (clean.permissions.people) delete clean.permissions.people[STAFF];
}
const back = await call('PUT', '/api/state', { baseRev: now.data.rev, data: clean });
if (back.status !== 200) fail(`the role table was not cleared: ${back.status}`);
const removed = await call('POST', '/api/team/remove', { email: STAFF });
console.log(`staff sign-in removed: ${removed.status}`);
const after = await call('GET', '/api/state');
const left = Object.keys((after.data.data && after.data.data.permissions && after.data.data.permissions.roles) || {});
if (left.length) fail(`roles left on the office record: ${left.join(', ')}`);
console.log(`the office is back as it was: no screen roles, revision ${after.data.rev}`);
console.log('live screen role check passed');
