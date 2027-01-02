// The busy sign-in, checked on the live site with the real host in front of it.
//
// It opens the live sign-in page, crowds the door with eight sign-ins fired at
// the same moment, and submits the form while the door is full. Then it reads
// what the person is shown and whether they got in.
//
//   node scripts/test-signin-busy-live.mjs
//   node scripts/test-signin-busy-live.mjs --crowd 10
//
// A pass means either the person got straight in (the door had room) or they
// read a busy note and were signed in by a later try. A fail means the host's
// words reached the person, or they were left out.
import { firefox } from 'playwright';

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
};

const BASE = arg('target', 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page').replace(/\/$/, '');
const EMAIL = arg('email', 'test.sales1@tigerstriped.ca');
const PASSWORD = arg('password', 'TrialAccess2026');
const CROWD = Math.max(0, Number(arg('crowd', 8)));

let pass = 0;
let fail = 0;
const check = (name, ok, extra = '') => {
  if (ok) {
    pass += 1;
    console.log(`  ok   ${name}${extra ? ` — ${extra}` : ''}`);
  } else {
    fail += 1;
    console.log(`  FAIL ${name}${extra ? ` — ${extra}` : ''}`);
  }
};

const browser = await firefox.launch();
const page = await browser.newPage();
const answers = [];
page.on('response', (res) => {
  if (res.url().includes('/api/login')) answers.push(res.status());
});

try {
  await page.goto(`${BASE}/#/signin`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForSelector('#si-email', { timeout: 45000 });
  check('the live sign-in page opens', true, await page.title());

  /* Crowd the door from inside the page, then press Sign in straight away. */
  const crowd = await page.evaluate(async ({ base, email, password, count }) => {
    const jobs = Array.from({ length: count }, () =>
      fetch(`${base}/api/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      }).then((r) => r.status).catch(() => 0));
    return Promise.all(jobs);
  }, { base: BASE, email: 'test.sales2@tigerstriped.ca', password: PASSWORD, count: CROWD });
  const crowdBusy = crowd.filter((s) => s === 502 || s === 503 || s === 0).length;
  /* The crowd's own sign-ins are not tries of the form. */
  const crowdAnswers = answers.length;
  console.log(`  the crowd of ${CROWD} got ${crowdBusy} busy answers from the host`);

  await page.fill('#si-email', EMAIL);
  await page.fill('#si-password', PASSWORD);
  const form = page.locator('form[data-action="signin-submit"]');
  await form.locator('button[type="submit"], button').last().click();

  /* Watch the notes for the first half minute: a busy note may come and go. */
  let note = '';
  let sawBusy = false;
  let sawHostWords = false;
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    const text = await page.evaluate(() => document.getElementById('toasts')?.innerText || '').catch(() => '');
    if (text) note = text;
    if (/busy/i.test(text)) sawBusy = true;
    if (/site unavailable/i.test(text)) sawHostWords = true;
    const hash = await page.evaluate(() => location.hash || '').catch(() => '');
    if (hash && hash !== '#/signin') break;
    await new Promise((r) => setTimeout(r, 400));
  }
  const hash = await page.evaluate(() => location.hash || '');
  const signedIn = await page.evaluate(() => document.body.innerText || '').catch(() => '');

  check('the host words never reach the person', !sawHostWords, note.replace(/\s+/g, ' ').slice(0, 90));
  const formTries = answers.length - crowdAnswers;
  check('three tries at most were made for the form', formTries <= 3, `${formTries} tries: ${answers.slice(crowdAnswers).join(', ') || 'none'}`);
  check('the person is signed in', Boolean(hash && hash !== '#/signin') || /signed in/i.test(signedIn), hash || 'no change');
  if (sawBusy) check('a busy note was shown while it waited', true, note.replace(/\s+/g, ' ').slice(0, 90));
  else console.log('  note  the door had room, so no busy note was needed this time');
} catch (err) {
  check('the live check could run', false, err && err.message ? err.message : String(err));
} finally {
  await browser.close();
}

console.log('');
console.log(fail === 0 ? `live busy sign-in passed: ${pass} checks` : `live busy sign-in failed: ${pass} passed, ${fail} failed`);
process.exitCode = fail === 0 ? 0 : 1;
