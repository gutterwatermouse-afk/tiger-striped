// A real role held by two people at once, checked on the live office.
//
//   node scripts/role-two-people.mjs            set it up, check it, keep the role
//   node scripts/role-two-people.mjs --remove   take the role and the two sign-ins away
//
// The role is a bookkeeper's: the sales base, with Today, Money, the receipt maker
// and purchase orders. Two sign-ins hold it. Both are signed in through the live
// site in a browser, and both must see the same four screens and be refused the
// books. The two sign-ins are removed at the end so no test account keeps a way
// into the office; the role stays, ready for real people.
import fs from 'node:fs';
import { firefox } from 'playwright';

const BASE = (process.env.LIVE_URL || 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page').replace(/\/$/, '');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = fs.readFileSync('tmp/owner-pw.txt', 'utf8').trim();
const ROLE = 'Bookkeeper';
const SCREENS = ['today', 'money', 'receipts', 'purchase-orders'];
const PEOPLE = [
  { email: 'bookkeeper.one@tigerstriped.ca', name: 'Bookkeeper One', password: 'Bookkeep2026one' },
  { email: 'bookkeeper.two@tigerstriped.ca', name: 'Bookkeeper Two', password: 'Bookkeep2026two' },
];
const REMOVE = process.argv.includes('--remove');
const WANT = ['#/today', '#/money', '#/receipts', '#/purchase-orders', '#/privacy', '#/welcome', '#/support'];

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

const login = await call('POST', '/api/login', { email: OWNER, password: OWNER_PW });
if (login.status !== 200) throw new Error(`owner sign-in failed: ${login.status}`);
const ownerCookie = cookie;
console.log('owner signed in on the live site');

if (REMOVE) {
  const opened = await call('GET', '/api/state');
  const data = JSON.parse(JSON.stringify(opened.data.data || {}));
  if (data.permissions) {
    if (data.permissions.roles) delete data.permissions.roles[ROLE];
    if (data.permissions.people) for (const person of PEOPLE) delete data.permissions.people[person.email];
  }
  const saved = await call('PUT', '/api/state', { baseRev: opened.data.rev, data });
  console.log(`role taken off the office record: ${saved.status}`);
  for (const person of PEOPLE) {
    const gone = await call('POST', '/api/team/remove', { email: person.email });
    console.log(`${person.email} removed: ${gone.status}`);
  }
  process.exit(0);
}

/* The role on the office record, with both people on it. */
const opened = await call('GET', '/api/state');
if (opened.status !== 200) throw new Error(`the office could not be read: ${opened.status}`);
const data = JSON.parse(JSON.stringify(opened.data.data || {}));
data.permissions = data.permissions && typeof data.permissions === 'object' ? data.permissions : {};
data.permissions.roles = data.permissions.roles && typeof data.permissions.roles === 'object' ? data.permissions.roles : {};
data.permissions.people = data.permissions.people && typeof data.permissions.people === 'object' ? data.permissions.people : {};
data.permissions.roles[ROLE] = { label: ROLE, base: 'sales', screens: SCREENS };
for (const person of PEOPLE) data.permissions.people[person.email] = ROLE;
const saved = await call('PUT', '/api/state', { baseRev: opened.data.rev, data });
if (saved.status !== 200) throw new Error(`the role was not saved: ${saved.status}`);
console.log(`role ${ROLE} saved with ${PEOPLE.length} people on it, revision ${saved.data.rev}`);

/* Two sign-ins, both given the one role. */
const given = [];
for (const person of PEOPLE) {
  const made = await call('POST', '/api/staff/login', { email: person.email, name: person.name, password: person.password, role: 'sales' });
  cookie = ownerCookie;
  if (made.status !== 200) throw new Error(`${person.email} could not be made: ${made.status}`);
  const assigned = await call('POST', '/api/team/role', { email: person.email, roleName: ROLE });
  if (assigned.status !== 200) throw new Error(`the role was not given to ${person.email}: ${assigned.status}`);
  const who = assigned.data.person || {};
  if (who.roleName !== ROLE || who.role !== 'sales') throw new Error(`${person.email} did not keep the role and the base: ${JSON.stringify(who)}`);
  given.push({ ...person, roleName: who.roleName });
  console.log(`${person.email}: ${who.roleName} on the ${who.role} base`);
}

/* Both of them in a browser, one after the other. */
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const menus = [];
try {
  for (const person of given) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 950 } });
    const signed = await context.request.post(`${BASE}/api/login`, { data: { email: person.email, password: person.password } });
    if (signed.status() !== 200) throw new Error(`${person.email} could not sign in: ${signed.status()}`);
    const page = await context.newPage();
    page.on('pageerror', (err) => console.log('page error:', err.message));
    await page.goto(`${BASE}/#/today`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForSelector('#app .shell', { timeout: 40_000 });
    await page.waitForTimeout(3_000);
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('#app .nav a[href^="#/"]')].map((a) => a.getAttribute('href')));
    menus.push({ email: person.email, hrefs });
    const extra = hrefs.filter((href) => !WANT.includes(href));
    const missing = WANT.filter((href) => !hrefs.includes(href));
    if (extra.length || missing.length) {
      throw new Error(`${person.email} has the wrong menu: extra ${extra.join(' ') || 'none'}, missing ${missing.join(' ') || 'none'}`);
    }
    const money = await page.goto(`${BASE}/#/money`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2_500);
    const moneyText = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
    if (/does not open this screen/i.test(moneyText)) throw new Error(`${person.email} was refused their own Money screen`);
    await page.goto(`${BASE}/#/payroll`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2_500);
    const payroll = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
    if (!/does not open this screen/i.test(payroll)) throw new Error(`${person.email} was not refused Payroll`);
    console.log(`${person.email}: menu is exactly ${hrefs.length} links, Money opens, Payroll is refused`);
    if (person === given[0]) await page.screenshot({ path: 'files/live-bookkeeper-tb570.png', fullPage: false });
    await context.close();
  }
} finally {
  await browser.close();
}
console.log('both people see the one role');

/* The office record, read back: one role, two people on it. */
const after = await call('GET', '/api/state');
const held = (after.data.data && after.data.data.permissions && after.data.data.permissions.people) || {};
const onRole = Object.entries(held).filter(([, name]) => name === ROLE).map(([email]) => email);
const role = (after.data.data.permissions.roles || {})[ROLE];
console.log(`on the record: ${ROLE} opens ${role ? role.screens.length : 0} screens and ${onRole.length} people hold it (${onRole.join(', ')})`);
if (onRole.length !== PEOPLE.length) throw new Error('not both people are on the role');

/* The test sign-ins go, so no test account keeps a way in. The role stays. */
for (const person of PEOPLE) {
  const removed = await call('POST', '/api/team/remove', { email: person.email });
  if (removed.status !== 200) console.log(`${person.email} was not removed: ${removed.status}`);
}
const back = await call('GET', '/api/state');
const left = ((back.data.data.permissions && back.data.data.permissions.roles) || {})[ROLE];
const peopleLeft = Object.keys((back.data.data.permissions && back.data.data.permissions.people) || {}).length;
console.log(`sign-ins removed; the role stays on the record with ${role ? left.screens.length : 0} screens and ${peopleLeft} people on it`);
console.log('two people, one role: passed');
