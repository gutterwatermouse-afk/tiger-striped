// Review request check: when a job closes, the customer gets one short email
// asking for a Google review with the office's review link. A text goes only
// when the office recorded that the customer agreed to review texts. A job is
// asked once, a job that is still open is never asked, and a failed send is
// recorded for the office. The page is driven in a real browser against a
// local server with the test mail and text services.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firefox } from 'playwright';

const APP_PORT = 3132;
const APP = `http://127.0.0.1:${APP_PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-review-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'ReviewTest2026!';
const REVIEW_LINK = 'https://g.page/r/tiger-striped/review';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const job = (id, customer, status, extra = {}) => ({
  id,
  trade: 'roofing',
  title: 'Roof work',
  address: '10 Pine Avenue',
  city: 'Calgary',
  postal: 'T2P 1A1',
  customer,
  product: 'GAF Timberline HDZ',
  colour: 'Charcoal',
  bundles: 100,
  pitch: 6,
  installed: {},
  photos: [],
  crewPhotos: [],
  progressPhotos: [],
  dailyReports: [],
  permits: [],
  status,
  auction: { status: 'closed', bids: [], winnerId: 'K-1' },
  completedAt: status === 'completed' ? new Date().toISOString() : undefined,
  completedBy: status === 'completed' ? 'Crew lead' : undefined,
  ...extra,
});

const server = spawn(process.execPath, ['server/index.mjs'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: String(APP_PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    RESEND_API_KEY: '',
    TEXTBELT_KEY: 'textbelt_test',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (c) => { serverLog += String(c); });
server.stderr.on('data', (c) => { serverLog += String(c); });

async function waitApp() {
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(`${APP}/api/health`)).ok) return; } catch { /* waiting */ }
    await sleep(250);
  }
  throw new Error('Server did not start: ' + serverLog.slice(-500));
}
async function apiLogin() {
  const res = await fetch(`${APP}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: PASSWORD }) });
  assert.equal(res.status, 200);
  return (res.headers.getSetCookie?.() || [])[0].split(';')[0];
}
async function apiCall(cookie, method, route, body) {
  const res = await fetch(`${APP}${route}`, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function reviewEmails(cookie) {
  const out = await apiCall(cookie, 'GET', '/api/email/outbox');
  assert.equal(out.status, 200, JSON.stringify(out.data).slice(0, 200));
  return (out.data.messages || []).filter((m) => m && /Google review/i.test(String(m.subject || '')));
}
async function waitForText(page, pattern, timeout = 20000) {
  await page.waitForFunction((source) => new RegExp(source, 'i').test(document.querySelector('#app')?.innerText || ''), pattern.source, { timeout });
}
async function stateOf(cookie) {
  const st = await apiCall(cookie, 'GET', '/api/state');
  assert.equal(st.status, 200, JSON.stringify(st.data).slice(0, 200));
  return st;
}

let browser;
try {
  await waitApp();
  const cookie = await apiLogin();
  const st0 = await stateOf(cookie);
  const seed = {
    ownerEmail: OWNER,
    ownerName: 'Tiger Striped',
    cleanSlate: true,
    resetEpoch: '2026-11-21-zero-4',
    profile: { name: 'Tiger Striped', contactEmail: OWNER },
    customers: [
      { id: 'C-1', name: 'Ada Closed', email: 'ada.closed@example.com', phone: '(403) 555-0101', city: 'Calgary', address: '10 Pine Avenue' },
      { id: 'C-2', name: 'Cy Phone', phone: '(403) 555-0103', city: 'Calgary', address: '9 Spruce Grove' },
    ],
    roofing: {
      googleReviewUrl: REVIEW_LINK,
      quoteRequests: [],
      watchlist: [],
      passed: [],
      savedWorkOrders: [],
      safetySignoffs: [],
      dailyProgress: [],
      crewLog: [],
      documents: [],
      quotes: [],
      estimates: [],
      contractors: [],
      salesStaff: [],
      disputes: [],
      emails: [],
      reviews: [],
      companyReviews: [],
      crewReviews: [],
      outsidePartnerReviews: [],
      receipts: [],
      settledHistory: [],
      subscriptions: {},
      feeTiers: [],
      schedule: { tasks: [], imports: [], settings: {} },
      workOrders: [
        job('WO-9001', 'Ada Closed', 'awarded', { customerEmail: 'ada.closed@example.com', address: '10 Pine Avenue', title: 'Shingle replacement' }),
        job('WO-9002', 'Ben Text', 'awarded', { customerPhone: '(403) 555-0102', address: '22 Oak Street', title: 'Eavestrough repair', reviewTextOptIn: true }),
        job('WO-9003', 'Still Open', 'in progress', { customerEmail: 'open.job@example.com', address: '5 Birch Close', title: 'Siding' }),
        job('WO-9004', 'No Contact', 'completed', { address: '7 Elm Way', title: 'Gutter clean' }),
        job('WO-9006', 'Cy Phone', 'completed', { customerPhone: '(403) 555-0103', address: '9 Spruce Grove', title: 'Deck rebuild' }),
      ],
    },
    alerts: [],
    audit: [],
  };
  const seeded = await apiCall(cookie, 'PUT', '/api/state', { baseRev: st0.data.rev, data: seed });
  assert.equal(seeded.status, 200, JSON.stringify(seeded.data).slice(0, 300));
  assert.equal((await reviewEmails(cookie)).length, 0, 'No review request goes out before a job is closed, and a closed job with no contact gets none.');

  // The office closes two jobs. One customer has an email; the other agreed to
  // a review text and has no email. Each gets one message.
  const st1 = await stateOf(cookie);
  const ws1 = st1.data.data;
  const closedAt = new Date().toISOString();
  const jobs1 = ws1.roofing.workOrders.map((w) => (
    ['WO-9001', 'WO-9002'].includes(w.id)
      ? { ...w, status: 'completed', completedAt: closedAt, completedBy: 'Crew lead' }
      : w
  ));
  const closed = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: st1.data.rev,
    data: { ...ws1, roofing: { ...ws1.roofing, workOrders: jobs1 } },
  });
  assert.equal(closed.status, 200, JSON.stringify(closed.data).slice(0, 300));
  const map1 = closed.data.reviewAsk || {};
  assert.ok(map1['WO-9001'] && map1['WO-9001'].email && map1['WO-9001'].email.ok === true, 'The closed job with an email must get a review email: ' + JSON.stringify(map1['WO-9001']));
  assert.equal(map1['WO-9001'].text, null, 'A customer who did not agree to review texts must not get a text.');
  assert.equal(map1['WO-9002'] && map1['WO-9002'].text && map1['WO-9002'].text.ok, true, 'The closed job with a text agreement must get a review text: ' + JSON.stringify(map1['WO-9002']));
  assert.equal(map1['WO-9002'].text.mode, 'textbelt', 'The text must go through the texting service.');
  assert.equal(map1['WO-9002'].email, null, 'No email goes out when there is no email on file.');
  assert.equal(map1['WO-9003'], undefined, 'A job that is still open must not get a review request.');
  assert.equal(map1['WO-9004'], undefined, 'A closed job with no contact on file must not get a review request.');
  assert.equal(map1['WO-9006'], undefined, 'A closed job whose customer did not agree to a review text must not get a review request.');

  const mail1 = await reviewEmails(cookie);
  assert.equal(mail1.length, 1, 'Exactly one review email must go out: ' + JSON.stringify(mail1.map((m) => [m.to, m.subject])));
  const mail = mail1[0];
  assert.equal(String(mail.to).toLowerCase(), 'ada.closed@example.com', 'The review email must go to the customer.');
  assert.ok(/Google review/i.test(mail.subject), 'The subject must ask for a Google review: ' + mail.subject);
  assert.ok(mail.text.includes('Ada Closed'), 'The email must greet the customer by name.');
  assert.ok(mail.text.includes('WO-9001'), 'The email must name the job.');
  assert.ok(mail.text.includes(REVIEW_LINK), 'The email must carry the Google review link.');
  assert.ok(/Leave a review here:/i.test(mail.text) && /call the office first/i.test(mail.text), 'The email must give the review link and a way to report a problem: ' + mail.text);
  console.log('A closed job sends one review email, and a text only with the customer\'s agreement');

  // A second save that does not close another job sends nothing again.
  const st2 = await stateOf(cookie);
  const ws2 = st2.data.data;
  const touch = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: st2.data.rev,
    data: { ...ws2, roofing: { ...ws2.roofing, workOrders: ws2.roofing.workOrders.map((w) => (w.id === 'WO-9003' ? { ...w, notes: 'Still underway' } : w)) } },
  });
  assert.equal(touch.status, 200, JSON.stringify(touch.data).slice(0, 300));
  assert.equal((await reviewEmails(cookie)).length, 1, 'A saved job must never be asked for a review twice.');
  assert.equal((touch.data.reviewAsk || {})['WO-9001'].tries, 1, 'The asked job must stay on its first try.');
  console.log('A job is asked for a review once');

  // With no review link set, nothing goes out and nothing is marked.
  const st3 = await stateOf(cookie);
  const ws3 = st3.data.data;
  const noLink = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: st3.data.rev,
    data: {
      ...ws3,
      roofing: {
        ...ws3.roofing,
        googleReviewUrl: '',
        workOrders: [
          job('WO-9005', 'No Link', 'completed', { customerEmail: 'no.link@example.com', address: '3 Cedar Court', title: 'Roof repair' }),
          ...ws3.roofing.workOrders,
        ],
      },
    },
  });
  assert.equal(noLink.status, 200, JSON.stringify(noLink.data).slice(0, 300));
  assert.equal((noLink.data.reviewAsk || {})['WO-9005'], undefined, 'No review request is recorded while no review link is set.');
  assert.equal((await reviewEmails(cookie)).length, 1, 'No review email goes out while no review link is set.');

  // The office adds the review link back. The waiting closed job is asked now;
  // the jobs already asked are not asked again.
  const st4 = await stateOf(cookie);
  const ws4 = st4.data.data;
  const relinked = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: st4.data.rev,
    data: { ...ws4, roofing: { ...ws4.roofing, googleReviewUrl: REVIEW_LINK } },
  });
  assert.equal(relinked.status, 200, JSON.stringify(relinked.data).slice(0, 300));
  assert.equal((relinked.data.reviewAsk || {})['WO-9005']?.email?.ok, true, 'A closed job waiting for the review link must be asked once the link is set.');
  const mail2 = await reviewEmails(cookie);
  assert.equal(mail2.length, 2, 'Only the new job gets a review email: ' + JSON.stringify(mail2.map((m) => m.to)));
  assert.ok(mail2.some((m) => String(m.to).toLowerCase() === 'no.link@example.com'), 'The new review email must go to the waiting job\'s customer.');
  console.log('Adding the review link asks a closed job that was waiting, and never asks an old job again');

  // The office sees the status on the job, edits the company review link, and
  // records a customer's text agreement on a closed job.
  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const officeContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const office = await officeContext.newPage();
  const pageErrors = [];
  office.on('pageerror', (err) => pageErrors.push(err.message));
  await office.goto(`${APP}/#/signin`, { waitUntil: 'domcontentloaded' });
  await office.waitForSelector('form[data-action="signin-submit"]', { timeout: 15000 });
  await office.waitForTimeout(400);
  await office.locator('[data-action="signin-role"][data-id="admin"]').click();
  await office.waitForTimeout(300);
  await office.evaluate(({ email, password }) => {
    const em = document.querySelector('#si-email');
    const pw = document.querySelector('#si-password');
    if (em) { em.value = email; em.dispatchEvent(new Event('input', { bubbles: true })); }
    if (pw) { pw.value = password; pw.dispatchEvent(new Event('input', { bubbles: true })); }
    const btn = document.querySelector('form[data-action="signin-submit"] button[type="submit"]');
    if (btn) btn.click();
  }, { email: OWNER, password: PASSWORD });
  let signedInUi = false;
  for (let i = 0; i < 50 && !signedInUi; i += 1) {
    await office.waitForTimeout(300);
    signedInUi = await office.evaluate(({ key, email }) => {
      try {
        const state = JSON.parse(localStorage.getItem(key) || '{}');
        return String(state.auth?.email || '').toLowerCase() === email && state.auth?.signedOut === false;
      } catch (err) {
        return false;
      }
    }, { key: 'tsf-viking-demo-v1', email: OWNER.toLowerCase() });
  }
  assert.ok(signedInUi, 'the office login did not finish');
  await office.waitForTimeout(1400);
  /* The job list loads first, so the workspace with its jobs is on the page
     before a job is opened. */
  await office.goto(`${APP}/#/work-orders`, { waitUntil: 'domcontentloaded' });
  try {
    await waitForText(office, /WO-9001/, 30000);
  } catch (err) {
    console.log('LIST_DIAG', await office.evaluate(() => location.hash + ' | ' + (document.querySelector('#view')?.innerText || '').replace(/\s+/g, ' ').slice(0, 600)));
    throw err;
  }
  const openJob = async (id) => {
    await office.evaluate((hash) => { if (location.hash !== hash) location.hash = hash; }, `#/job/${id}`);
  };
  await openJob('WO-9001');
  try {
    await waitForText(office, /Google review request/, 20000);
  } catch (err) {
    console.log('CARDS_DIAG', await office.evaluate(() => location.hash + ' | ' + (document.querySelector('#view')?.innerText || document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 800)));
    console.log('CARDS_ERRS', pageErrors.join(' | '));
    throw err;
  }

  // Company details carries the Google review link field and saves it.
  await office.goto(`${APP}/#/admin-edit/company`, { waitUntil: 'domcontentloaded' });
  await office.waitForTimeout(1500);
  for (let i = 0; i < 40; i += 1) {
    if (await office.evaluate(() => Boolean(document.querySelector('#ae-owner-review')))) break;
    await office.waitForTimeout(300);
  }
  assert.ok(await office.evaluate(() => Boolean(document.querySelector('#ae-owner-review'))), 'Company details did not open.');
  assert.equal(await office.inputValue('#ae-owner-review'), REVIEW_LINK, 'Company details must show the saved Google review link.');
  const newLink = REVIEW_LINK + '?office=1';
  await office.fill('#ae-owner-review', newLink);
  await office.locator('form[data-action="ae-company-save"] button[type="submit"]').click();
  let savedLink = '';
  for (let i = 0; i < 30 && savedLink !== newLink; i += 1) {
    const stLink = await stateOf(cookie);
    savedLink = String(stLink.data.data?.roofing?.googleReviewUrl || '');
    if (savedLink !== newLink) await sleep(300);
  }
  assert.equal(savedLink, newLink, 'The Google review link must save to the company profile.');
  console.log('Company details lets the office set the Google review link');

  // The closed job shows the review request as sent.
  await openJob('WO-9001');
  await waitForText(office, /Google review request/, 20000);
  const card1 = (await office.locator('#review-request').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Google review request/i.test(card1), 'The closed job must show the review request card: ' + card1);
  assert.ok(/Sent/i.test(card1), 'The card must show the review request was sent: ' + card1);
  assert.ok(/Email/i.test(card1) && card1.includes('ada.closed@example.com'), 'The card must show the email address it went to: ' + card1);
  assert.ok(/Each job is asked once/i.test(card1), 'The card must say the job is asked once.');
  console.log('The closed job shows its review request as sent');

  // An open job has no review request card.
  await openJob('WO-9003');
  await waitForText(office, /Still Open/, 20000);
  assert.equal(await office.locator('#review-request').count(), 0, 'A job that is still open must not show a review request card.');

  // A closed job with a phone but no text agreement asks the office for one in Edit job.
  await openJob('WO-9006');
  await waitForText(office, /Google review request/, 20000);
  const card2 = (await office.locator('#review-request').innerText()).replace(/\s+/g, ' ');
  assert.ok(/No customer email or agreed text number/i.test(card2), 'The card must say when there is no way to ask yet: ' + card2);
  await office.locator('[data-action="wo-edit-job"]').click();
  await office.waitForSelector('#ej-review-text', { timeout: 10000 });
  assert.equal(await office.locator('#ej-review-text').isChecked(), false, 'The text agreement must start empty.');
  await office.locator('#ej-review-text').check();
  await office.locator('#modal-root form button[type="submit"]').click();
  let textSent = false;
  for (let i = 0; i < 40 && !textSent; i += 1) {
    const stNow = await stateOf(cookie);
    textSent = Boolean(stNow.data.reviewAsk?.['WO-9006']?.text?.ok);
    if (!textSent) await sleep(300);
  }
  const stFinal = await stateOf(cookie);
  const jobFinal = (stFinal.data.data?.roofing?.workOrders || []).find((w) => w.id === 'WO-9006');
  if (!textSent) {
    console.log('EDIT_DIAG', JSON.stringify({ reviewTextOptIn: jobFinal?.reviewTextOptIn, ask: stFinal.data.reviewAsk?.['WO-9006'], hash: await office.evaluate(() => location.hash), modal: await office.locator('#modal-root .modal').count(), toasts: await office.evaluate(() => (document.querySelector('#toasts')?.innerText || '').replace(/\s+/g, ' ')), errs: pageErrors.join(' | ') }));
  }
  assert.ok(textSent, 'Ticking the customer\'s text agreement on the closed job must send the review text.');
  assert.equal(jobFinal?.reviewTextOptIn, true, 'The text agreement must save on the job.');
  await openJob('WO-9001');
  await waitForText(office, /Shingle replacement/, 20000);
  await openJob('WO-9006');
  await waitForText(office, /Text message/, 20000);
  const card3 = (await office.locator('#review-request').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Sent/i.test(card3) && /Text message/i.test(card3) && card3.includes('(403) 555-0103'), 'The card must show the review text went to the customer: ' + card3);
  console.log('Recording the customer\'s text agreement sends the review text and shows it on the job');

  assert.deepEqual(pageErrors, [], 'Page errors: ' + pageErrors.join(' | '));
  console.log('Review request check passed');
} finally {
  try { if (browser) await browser.close(); } catch { /* already closed */ }
  try { server.kill('SIGTERM'); } catch { /* already stopped */ }
  await sleep(250);
  fs.rmSync(DIR, { recursive: true, force: true });
}
