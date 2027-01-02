// The work order has a real conversation with the homeowner: a typing field
// and a send button, the message lands in the customer's portal chat and in
// their email. Runs a real browser against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const PASSWORD = 'TrialAccess2026';
const RUN = Date.now();
const WO = `WO-MSG-${RUN}`;
const CUSTOMER = 'Dana Message';
const CUSTOMER_EMAIL = `dana.message.${RUN}@tigerstriped.ca`;
const OWNER_EMAIL = 'owner@example.com';
const TEXT = 'We are on site at 8 tomorrow. Please leave the gate unlocked and move the car off the driveway.';
const REPLY = 'Thanks, the gate will be open. The car is in the back lane and the dog stays inside.';
const PHOTO = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const now = Date.now();

const JOB = {
  id: WO,
  customer: CUSTOMER,
  customerEmail: CUSTOMER_EMAIL,
  address: '48 Talk Lane',
  city: 'Calgary',
  postal: 'T2P 6M2',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 90,
  areaSqft: 4100,
  roofType: 'gable',
  wastePct: 5,
  estimate: 26000,
  status: 'awarded',
  createdAt: new Date(now - 5 * 864e5).toISOString(),
  createdBy: 'Test Sales 1',
  soldBy: 'Test Sales 1',
  notes: 'Message test. No real work or money.',
  materials: [],
  installed: {},
  crewLog: [],
  crewPhotos: [],
  permits: [],
  safetySignoffs: [],
  crewChat: [],
  contract: { signedAt: new Date(now - 4 * 864e5).toISOString(), signedBy: CUSTOMER },
  contractorContract: { signedAt: new Date(now - 2 * 864e5).toISOString(), signedBy: 'Test Contractor 1', contractorId: 'C-TEST-01' },
  auction: {
    status: 'closed',
    manualPricing: true,
    pricingUnit: 'bundle',
    reservePerBundle: 80,
    ceilingPerBundle: 110,
    listedPerBundle: 100,
    postedAt: new Date(now - 3 * 864e5).toISOString(),
    endsAt: new Date(now - 864e5).toISOString(),
    bids: [],
    winnerId: 'C-TEST-01',
    watchers: [],
  },
};

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(400);
}

async function resetToSignin(page) {
  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 15_000 });
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return (state.staffAccounts || []).filter((a) => a && a.testAccount).length === 10;
  }, KEY, { timeout: 15_000 });
}

async function signInContractor(page) {
  await page.locator('[data-action="signin-role"][data-id="contractor"]').click();
  await page.fill('#si-email', 'test.contractor1@tigerstriped.ca');
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return state.role === 'contractor' && state.auth?.signedOut === false && state.staffContractorId === 'C-TEST-01';
  }, KEY, { timeout: 15_000 });
}

async function seed(page) {
  await page.evaluate(({ key, job, customer, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.customers = [...(state.customers || []).filter((c) => String(c.email || '').toLowerCase() !== email.toLowerCase()), { id: 'CUS-MSG', name: customer, email, address: job.address, city: job.city, postal: job.postal, since: '2026' }];
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job];
    state.roofing.emails = [];
    state.roofing.dailyProgress = [];
    state.roofing.safetySignoffs = [];
    state.alerts = [];
    state.audit = [];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, job: JOB, customer: CUSTOMER, email: CUSTOMER_EMAIL });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#job-message', { timeout: 15_000 });
}

async function readMessageState(page) {
  return page.evaluate(async ({ key, id }) => {
    const part = (name) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} };
        req.onsuccess = () => {
          const db = req.result;
          try {
            if (!db.objectStoreNames.contains('kv')) return resolve(null);
            const get = db.transaction('kv', 'readonly').objectStore('kv').get(name);
            get.onsuccess = () => resolve(get.result ?? null);
            get.onerror = () => resolve(null);
          } catch { resolve(null); }
        };
        req.onerror = () => resolve(null);
        setTimeout(() => resolve(null), 1000);
      } catch { resolve(null); }
    });
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const stored = await part('part:workOrders');
    const rows = Array.isArray(stored) && stored.length ? stored : (state.roofing?.workOrders || []);
    const w = rows.find((x) => x && x.id === id);
    return {
      chat: Array.isArray(w?.crewChat) ? w.crewChat : [],
      mails: (state.roofing?.emails || []).filter((m) => m && m.woId === id),
      alerts: (state.alerts || []).filter((a) => a && /New message/i.test(a.title || '')),
      crewAlerts: (state.alerts || []).filter((a) => a && a.kind === 'crew-message' && (a.roles || []).includes('contractor')),
    };
  }, { key: KEY, id: WO });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  // The inbox is not part of this check; the portal copy is.
  await page.route('**/api/email**', (route) => route.abort());
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);

  await resetToSignin(page);
  await signInContractor(page);
  await seed(page);

  /* ---- The work order has a typing field and a send button. ---- */
  const card = (await page.locator('#job-message').innerText()).replace(/\s+/g, ' ');
  assert.ok(/message the customer/i.test(card), `The job has no message card: ${card.slice(0, 200)}`);
  assert.equal(await page.locator('#job-message #jm-body').count(), 1, 'The job has no typing field.');
  assert.equal(await page.locator('form[data-action="job-message-send"] button[type="submit"]').count(), 1, 'The job has no send button.');
  console.log('the work order has a typing field and a send button');

  assert.equal(await page.locator('#job-message #jm-photo').count(), 1, 'The job has no picture picker.');
  assert.equal(await page.getAttribute('#job-message #jm-photo', 'capture'), 'environment', 'The crew picture button does not open the camera on a phone.');
  assert.equal(await page.locator('#job-message #jm-photo-file').count(), 1, 'The crew has no From your photos button.');
  await page.fill('#jm-body', TEXT);
  await page.setInputFiles('#jm-photo', { name: 'problem.png', mimeType: 'image/png', buffer: Buffer.from(PHOTO, 'base64') });
  await page.locator('form[data-action="job-message-send"] button[type="submit"]').click();
  let waitedChat = 0;
  for (let waited = 0; waited < 30_000; waited += 500) {
    waitedChat = (await readMessageState(page)).chat.length;
    if (waitedChat === 1) break;
    await page.waitForTimeout(500);
  }

  let out = await readMessageState(page);
  assert.equal(out.chat.length, 1, `The message saved ${out.chat.length} times.`);
  assert.equal(out.chat[0].from, 'contractor', `The message came from ${out.chat[0].from} instead of the crew.`);
  assert.equal(out.chat[0].body, TEXT, `The message saved as ${out.chat[0].body}.`);
  assert.equal(out.chat[0].author, 'Test Contractor 1', `The message says it came from ${out.chat[0].author}.`);
  assert.ok(/^data:image\//.test(out.chat[0].photoData || ''), 'The picture was not saved with the message.');
  assert.equal(out.chat[0].photoName, 'message-photo.jpg', `The picture is named ${out.chat[0].photoName}.`);
  console.log('the message is saved on the job from the crew, with the picture');

  /* ---- The homeowner gets the same words by email. ---- */
  const mail = out.mails.find((m) => m.step === 'crew-message');
  assert.ok(mail, `The homeowner got no email: ${out.mails.map((m) => m.step).join(', ')}`);
  assert.equal(String(mail.to).toLowerCase(), CUSTOMER_EMAIL.toLowerCase(), `The message email went to ${mail.to}.`);
  assert.ok(mail.body.includes(TEXT), `The email does not carry the message: ${mail.body.slice(0, 160)}`);
  assert.ok(/New message from your crew/i.test(mail.subject), `The email subject is ${mail.subject}.`);
  assert.equal(mail.attachmentName, 'message-photo.jpg', `The message email attached ${mail.attachmentName}.`);
  assert.ok(/1 picture is attached/i.test(mail.body), `The message email does not say it carries a picture: ${mail.body.slice(0, 200)}`);
  assert.ok(mail.body.includes(`#/customer-progress/${WO}`), `The message email does not carry the progress link: ${mail.body.slice(0, 300)}`);
  assert.ok(!out.mails.some((m) => String(m.to).toLowerCase() === OWNER_EMAIL.toLowerCase()), 'The message email went to the office owner too.');
  assert.ok(out.alerts.length, 'The homeowner got no notice in their portal.');
  console.log('the homeowner gets the message by email and a portal notice');

  /* ---- The message shows in the job conversation and in the portal chat. ---- */
  await page.waitForFunction((t) => {
    const el = document.querySelector('#job-message');
    return Boolean(el && el.innerText.includes(t));
  }, TEXT, { timeout: 15_000 });
  const shown = (await page.locator('#job-message').innerText()).replace(/\s+/g, ' ');
  assert.ok(shown.includes(TEXT), `The job card does not show the message: ${shown.slice(0, 240)}`);
  assert.ok(/1 message\b/i.test(shown), `The job card does not count the message: ${shown.slice(0, 240)}`);
  assert.ok(await page.locator('#job-message img[alt="Picture in the message"]').count(), 'The job card does not show the picture on the message.');

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job-chat/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#app form[data-action="crew-chat-send"]', { timeout: 15_000 });
  const chat = (await page.locator('#app .chat').innerText()).replace(/\s+/g, ' ');
  assert.ok(chat.includes(TEXT), `The job chat does not show the message: ${chat.slice(0, 240)}`);
  assert.equal(await page.locator('#cc-body').count(), 1, 'The job chat has no typing field.');
  assert.equal(await page.getAttribute('#app #cc-photo', 'capture'), 'environment', 'The job chat picture button does not open the camera on a phone.');
  assert.equal(await page.locator('#app #cc-photo-file').count(), 1, 'The job chat has no From your photos button.');
  console.log('the message shows in the job conversation and the customer chat');

  /* ---- The homeowner replies from their customer portal. ---- */
  await page.evaluate(({ key, email, name }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'customer';
    state.customerSession = email;
    state.staffSession = '';
    state.staffContractorId = null;
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
    state.profile = { ...(state.profile || {}), email, name };
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, email: CUSTOMER_EMAIL, name: CUSTOMER });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer-progress/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#customer-message form[data-action="crew-chat-send"]', { timeout: 15_000 });
  await page.waitForFunction((t) => {
    const el = document.querySelector('#customer-message');
    return Boolean(el && el.innerText.includes(t));
  }, TEXT, { timeout: 15_000 });
  const customerCard = (await page.locator('#customer-message').innerText()).replace(/\s+/g, ' ');
  assert.ok(customerCard.includes(TEXT), `The homeowner cannot see the crew message: ${customerCard.slice(0, 240)}`);
  assert.equal(await page.locator('#customer-message #cc-body').count(), 1, 'The homeowner has no typing field.');
  assert.equal(await page.locator('#customer-message #cc-photo').count(), 1, 'The homeowner has no picture picker.');
  assert.equal(await page.getAttribute('#customer-message #cc-photo', 'capture'), 'environment', 'The homeowner reply box does not open the camera on a phone.');
  assert.equal(await page.locator('#customer-message #cc-photo-file').count(), 1, 'The homeowner has no From your photos button.');
  await page.fill('#customer-message #cc-body', REPLY);
  await page.setInputFiles('#customer-message #cc-photo', { name: 'problem-reply.png', mimeType: 'image/png', buffer: Buffer.from(PHOTO, 'base64') });
  await page.locator('#customer-message form[data-action="crew-chat-send"] button[type="submit"]').click();
  for (let waited = 0; waited < 30_000; waited += 500) {
    const seen = await readMessageState(page);
    if (seen.chat.some((m) => m.from === 'customer')) break;
    await page.waitForTimeout(500);
  }

  out = await readMessageState(page);
  assert.equal(out.chat.length, 2, `The conversation has ${out.chat.length} messages instead of the crew message and the reply.`);
  const reply = out.chat.find((m) => m.from === 'customer');
  assert.ok(reply, 'The reply was not saved as a message from the homeowner.');
  assert.equal(reply.body, REPLY, `The reply saved as ${reply.body}.`);
  assert.equal(reply.author, CUSTOMER, `The reply says it came from ${reply.author}.`);
  assert.ok(/^data:image\//.test(reply.photoData || ''), 'The homeowner picture was not saved with the reply.');
  assert.ok(await page.locator('#customer-message img[alt="Picture in the message"]').count(), 'The homeowner card does not show the picture on the reply.');
  const crewMail = out.mails.find((m) => m.step === 'customer-message');
  assert.ok(crewMail, `The crew got no email: ${out.mails.map((m) => m.step).join(', ')}`);
  assert.equal(String(crewMail.to).toLowerCase(), 'test.contractor1@tigerstriped.ca', `The reply email went to ${crewMail.to}.`);
  assert.ok(crewMail.body.includes(REPLY), `The crew email does not carry the reply: ${crewMail.body.slice(0, 160)}`);
  assert.equal(crewMail.attachmentName, 'message-photo.jpg', `The reply email attached ${crewMail.attachmentName}.`);
  assert.ok(out.crewAlerts.length, 'The crew got no notice on the job.');
  assert.equal(out.mails.length, 2, `The conversation left ${out.mails.length} emails instead of one each way.`);
  console.log('the homeowner can reply from the portal, and the crew gets it by email and a notice');

  /* ---- The crew sees the reply on the job. ---- */
  await page.evaluate(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'contractor';
    state.customerSession = '';
    state.staffSession = email;
    state.staffContractorId = 'C-TEST-01';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email };
    state.profile = { ...(state.profile || {}), email, name: 'Test Contractor 1' };
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, email: 'test.contractor1@tigerstriped.ca' });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/job/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#job-message', { timeout: 15_000 });
  await page.waitForFunction((t) => {
    const el = document.querySelector('#job-message');
    return Boolean(el && el.innerText.includes(t));
  }, REPLY, { timeout: 15_000 });
  const shownJob = (await page.locator('#job-message').innerText()).replace(/\s+/g, ' ');
  assert.ok(shownJob.includes(REPLY), `The job does not show the reply: ${shownJob.slice(0, 260)}`);
  assert.equal(await page.locator('#job-message img[alt="Picture in the message"]').count(), 2, 'The job does not show both pictures.');
  assert.ok(/2 messages\b/i.test(shownJob), `The job does not count the reply: ${shownJob.slice(0, 260)}`);
  console.log('the crew sees the reply on the job');

  /* ---- The office sees the homeowner's portal replies, read only. ---- */
  await page.evaluate(({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.auth = { ...(state.auth || {}), signedOut: false, onboarded: true };
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/customer-progress/${WO}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForFunction((t) => {
    const el = document.querySelector('#customer-message');
    return Boolean(el && el.innerText.includes(t));
  }, REPLY, { timeout: 15_000 });
  assert.equal(await page.locator('#customer-message #cc-body').count(), 0, 'The office view still shows the homeowner typing box.');
  console.log('the office sees the homeowner portal replies, read only');

  console.log(`Job message check passed on ${TARGET}`);
} finally {
  await browser.close();
}
