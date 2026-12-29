// Online booking check: a visitor books without an account, the request lands
// in the office quote inbox as a new lead with its day and time, the office is
// alerted, the audit trail records it, and bad input is refused. The office
// confirms from the email link, a waiting booking gets a reminder email, and
// the customer gets the chosen text message. The page is driven in a real
// browser against a local server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firefox } from 'playwright';

const APP_PORT = 3131;
const APP = `http://127.0.0.1:${APP_PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-booking-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'BookingTest2026!';
const SLOT = '10:00 AM \u2013 12:00 PM';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dayInAlberta = (offsetDays = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() + offsetDays * 86400000));
const dayLabel = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};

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
async function postBooking(payload) {
  const res = await fetch(`${APP}/api/booking`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
async function waitForText(page, pattern, timeout = 20000) {
  await page.waitForFunction((source) => new RegExp(source, 'i').test(document.querySelector('#app')?.innerText || ''), pattern.source, { timeout });
}

let browser;
try {
  await waitApp();
  const date = dayInAlberta(2);
  const form = {
    name: 'Dana Booking',
    phone: '(403) 555-0198',
    email: 'dana.booking@example.com',
    service: 'Roofing',
    address: '42 Maple Avenue, Calgary',
    date,
    slot: SLOT,
    notes: 'Shingles are lifting on the south slope.',
  };

  // The office has a workspace on the server, as a working office would.
  const cookie = await apiLogin();
  const st0 = await apiCall(cookie, 'GET', '/api/state');
  const seeded = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: st0.data.rev,
    data: { ownerEmail: OWNER, customers: [], roofing: { workOrders: [], quoteRequests: [] } },
  });
  assert.equal(seeded.status, 200, JSON.stringify(seeded.data));

  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });

  // The office is already signed in and using the app.
  const officeContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const office = await officeContext.newPage();
  const pageErrors = [];
  office.on('pageerror', (err) => pageErrors.push(err.message));
  await office.goto(`${APP}/#/signin`, { waitUntil: 'domcontentloaded' });
  await office.waitForSelector('form[data-action="signin-submit"]', { timeout: 15000 });
  await office.waitForTimeout(400);
  await office.locator('[data-action="signin-role"][data-id="admin"]').click();
  await office.fill('#si-email', OWNER);
  await office.fill('#si-password', PASSWORD);
  await office.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  try {
    await office.waitForFunction(({ key, email }) => {
      try {
        const state = JSON.parse(localStorage.getItem(key) || '{}');
        return String(state.auth?.email || '').toLowerCase() === email && state.auth?.signedOut === false;
      } catch (err) {
        return false;
      }
    }, { key: 'tsf-viking-demo-v1', email: OWNER.toLowerCase() }, { timeout: 15000 });
  } catch (err) {
    console.log('SIGNIN_DIAG', await office.evaluate(() => location.hash + ' | ' + (document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 500)));
    throw err;
  }
  await office.waitForTimeout(1200);

  // A visitor with no account opens the public booking page in a clean browser.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.goto(`${APP}/#/booking`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('form[data-action="booking-submit"]', { timeout: 20000 });
  await waitForText(page, /Book a visit/);
  const startText = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/No account needed/i.test(startText), 'The booking page must say no account is needed.');
  assert.ok(!/Not your screen|Restricted|Sign in to read/i.test(startText), 'A guest must see the booking form, not a sign-in wall: ' + startText.slice(0, 200));
  assert.equal(await page.locator('#bk-text').count(), 1, 'The booking form must offer a confirmation text choice.');
  assert.equal(await page.locator('#bk-text').isChecked(), false, 'The text choice must start empty so the customer chooses it.');
  assert.ok(/Text me when the office confirms my visit/i.test(startText), 'The text choice must say when the text is sent.');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  assert.equal(overflow, false, 'The booking page must not scroll sideways on a phone.');
  if (process.env.BOOKING_SHOTS) {
    await page.evaluate(() => { document.querySelectorAll('body *').forEach((el) => { if (getComputedStyle(el).position === 'fixed') el.style.display = 'none'; }); });
    await page.waitForTimeout(200);
    await page.screenshot({ path: process.env.BOOKING_SHOTS + '-form-phone.png', fullPage: true });
  }
  console.log('Public booking page opens for a signed-out visitor at phone width');

  // Bad input is refused by the server before any write.
  for (const [why, patch] of [
    ['bad phone', { phone: '123' }],
    ['past date', { date: dayInAlberta(-3) }],
    ['unknown service', { service: 'Painting-ish' }],
    ['bad slot', { slot: 'midnight' }],
    ['short address', { address: 'x' }],
  ]) {
    const bad = await postBooking({ ...form, ...patch });
    assert.equal(bad.status, 400, `${why} must be refused with 400: ${JSON.stringify(bad.data)}`);
    assert.ok(bad.data && bad.data.error, `${why} must say what is wrong.`);
  }
  console.log('Server refuses bad phones, days, services, slots and addresses');

  // Fill the form as a visitor and send it.
  await page.fill('#bk-name', form.name);
  await page.fill('#bk-phone', form.phone);
  await page.selectOption('#bk-service', form.service);
  await page.fill('#bk-address', form.address);
  await page.fill('#bk-date', form.date);
  await page.selectOption('#bk-slot', SLOT);
  await page.fill('#bk-email', form.email);
  await page.locator('#bk-text').check();
  await page.fill('#bk-notes', form.notes);
  let bookResp = null;
  page.on('response', async (r) => { if (r.url().includes('/api/booking')) bookResp = { status: r.status(), body: await r.text().catch(() => '') }; });
  await page.locator('form[data-action="booking-submit"] button[type="submit"]').click();
  try {
    await waitForText(page, /Booking request sent/);
  } catch (err) {
    console.log('BOOK_DIAG', JSON.stringify(bookResp), await page.evaluate(() => (document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 500)));
    console.log('ERR_DIAG', pageErrors.join(' | '));
    throw err;
  }
  const doneText = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  const idMatch = doneText.match(/BK-\d{4}-\d{3}/);
  assert.ok(idMatch, 'The confirmation must show a booking reference: ' + doneText.slice(0, 400));
  const id = idMatch[0];
  assert.ok(/Dana Booking/.test(doneText) && doneText.includes(form.address), 'The confirmation must repeat the name and address.');
  assert.ok(doneText.includes(dayLabel(date)), 'The confirmation must repeat the chosen day: ' + doneText.slice(0, 500));
  assert.ok(doneText.includes(SLOT), 'The confirmation must repeat the chosen time window.');
  assert.ok(/will call/i.test(doneText) && /not a booked time yet/i.test(doneText), 'The confirmation must say the office calls to confirm.');
  assert.ok(/You chose a text message/i.test(doneText) && doneText.includes(form.phone), 'The confirmation must repeat the chosen text message and phone number: ' + doneText.slice(0, 600));
  if (process.env.BOOKING_SHOTS) {
    await page.evaluate(() => { document.querySelectorAll('body *').forEach((el) => { if (getComputedStyle(el).position === 'fixed') el.style.display = 'none'; }); });
    await page.waitForTimeout(200);
    await page.screenshot({ path: process.env.BOOKING_SHOTS + '-done-phone.png', fullPage: true });
  }
  console.log('A visitor books without an account and sees the reference');

  // The same phone, day and time twice is one request.
  const again = await postBooking(form);
  assert.equal(again.status, 200, JSON.stringify(again.data));
  assert.equal(again.data.already, true, 'The second send must be recognised as the same request.');
  assert.equal(again.data.id, id, 'The second send must return the same reference.');
  console.log('A repeated booking for the same time is not filed twice');

  // The office also gets one email about the new request.
  const outbox = await apiCall(cookie, 'GET', '/api/email/outbox');
  assert.equal(outbox.status, 200, JSON.stringify(outbox.data).slice(0, 200));
  const sentMail = (outbox.data.messages || []).filter((m) => m && /New online booking/i.test(String(m.subject || '')) && String(m.subject).includes(id));
  assert.equal(sentMail.length, 1, 'The office must get exactly one email for the booking: ' + JSON.stringify((outbox.data.messages || []).map((m) => m && m.subject)));
  const mail = sentMail[0];
  assert.equal(String(mail.to).toLowerCase(), OWNER.toLowerCase(), 'The email must go to the office owner.');
  assert.ok(/Roofing/.test(mail.subject) && mail.subject.includes(form.name), 'The subject must name the service and the customer: ' + mail.subject);
  assert.ok(mail.text.includes(id) && mail.text.includes(form.name) && mail.text.includes(form.phone), 'The email must carry the reference, name and phone.');
  assert.ok(mail.text.includes(form.address) && mail.text.includes(dayLabel(date)) && mail.text.includes(SLOT), 'The email must carry the address, day and time window.');
  assert.ok(mail.text.includes(form.notes), 'The email must carry the notes.');
  assert.ok(/Text message when confirmed: Yes/i.test(mail.text) && mail.text.includes(form.phone), 'The office email must say the customer chose a text message.');
  assert.ok(/not a confirmed time/i.test(mail.text) && /call the customer to confirm/i.test(mail.text), 'The email must say the office still calls to confirm.');
  assert.ok(/#\/quotes/.test(mail.text), 'The email must link to the office quote inbox.');
  assert.ok(/Confirm this booking:/i.test(mail.text) && mail.text.includes(`#/quotes?confirm=${id}`), 'The email must carry a Confirm this booking link: ' + mail.text);
  console.log('The office gets one email about the new booking, with the details and a confirm link');

  // The office reads the request as a new lead, with an alert and an audit line.
  const st = await apiCall(cookie, 'GET', '/api/state');
  assert.equal(st.status, 200, JSON.stringify(st.data).slice(0, 200));
  const ws = st.data.data || {};
  const reqs = (ws.roofing && ws.roofing.quoteRequests) || [];
  const mine = reqs.filter((q) => q && q.id === id);
  assert.equal(mine.length, 1, 'Exactly one booking lead must be on file: ' + JSON.stringify(reqs.map((q) => q && q.id)));
  const lead = mine[0];
  assert.equal(lead.name, form.name);
  assert.equal(lead.phone, form.phone);
  assert.equal(lead.email, form.email);
  assert.equal(lead.address, form.address);
  assert.equal(lead.city, 'Calgary', 'The city must be read from the address.');
  assert.equal(lead.trade, 'Roofing', 'The service must ride on the lead as its trade.');
  assert.equal(lead.source, 'Online booking');
  assert.equal(lead.booking, true);
  assert.equal(lead.status, 'New');
  assert.equal(lead.guest, true);
  assert.equal(lead.preferredDate, date);
  assert.equal(lead.preferredSlot, SLOT);
  assert.equal(lead.description, form.notes);
  assert.equal(lead.textOptIn, true, 'The lead must keep the customer\'s text message choice.');
  const alerts = (ws.alerts || []).filter((a) => a && a.title === 'New online booking from Dana Booking');
  assert.ok(alerts.length >= 1, 'The office must be alerted about the booking: ' + JSON.stringify((ws.alerts || []).map((a) => a && a.title)));
  assert.match(alerts[0].body, /Roofing/, 'The alert must name the service.');
  assert.match(alerts[0].body, /42 Maple Avenue/, 'The alert must name the address.');
  assert.equal(alerts[0].link, '#/quotes', 'The alert must open the quote inbox.');
  const audits = (ws.audit || []).filter((a) => a && a.action === 'Online booking received');
  assert.ok(audits.length >= 1, 'The booking must be written to the audit trail.');
  assert.equal(audits[0].subject, id);
  console.log('The booking lands in the office as a new lead, with an alert and an audit line');

  // The office quote inbox shows the booking and the chosen day and time.
  await office.goto(`${APP}/#/quotes`, { waitUntil: 'domcontentloaded' });
  await office.reload({ waitUntil: 'domcontentloaded' });
  await office.waitForSelector('#app h1', { timeout: 15000 });
  try {
    await waitForText(office, /Dana Booking/);
  } catch (err) {
    console.log('OFFICE_DIAG', await office.evaluate(() => location.hash + ' | ' + (document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 700)));
    const afterSt = await apiCall(cookie, 'GET', '/api/state');
    console.log('STATE_DIAG', JSON.stringify((afterSt.data.data?.roofing?.quoteRequests || []).map((q) => q && q.id + ':' + q.name)).slice(0, 400));
    throw err;
  }
  const inboxText = (await office.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Online booking/i.test(inboxText), 'The quote inbox must mark the lead as an online booking.');
  assert.ok(/Requested visit:/i.test(inboxText), 'The quote inbox must show the requested visit.');
  assert.ok(inboxText.includes(SLOT), 'The quote inbox must show the chosen time window.');
  assert.ok(inboxText.includes(dayLabel(date)), 'The quote inbox must show the chosen day.');
  assert.ok(new RegExp(id).test(inboxText), 'The quote inbox must show the booking reference.');
  assert.ok(/The customer wants a text message/i.test(inboxText) && inboxText.includes(form.phone), 'The quote inbox must show that the customer wants a confirmation text.');
  assert.equal(await office.locator('[data-action="booking-confirm"]').count(), 1, 'An unconfirmed booking must have a Confirm booking button.');
  console.log('The office quote inbox shows the booking, its day and its time');

  // Only the office can confirm a booking.
  const unauth = await fetch(`${APP}/api/booking/confirm`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) });
  assert.equal(unauth.status, 401, 'A signed-out visitor must not confirm a booking.');

  // The office confirms the booking. The customer chose a text, so one goes out.
  let confirmResp = null;
  office.on('response', async (r) => { if (r.url().includes('/api/booking/confirm')) confirmResp = { status: r.status(), body: await r.text().catch(() => '') }; });
  await office.locator('[data-action="booking-confirm"]').click();
  try {
    await waitForText(office, /Booking confirmed/i);
  } catch (err) {
    console.log('CONFIRM_DIAG', JSON.stringify(confirmResp), await office.evaluate(() => (document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 700)));
    console.log('CONFIRM_ERRS', pageErrors.join(' | '));
    throw err;
  }
  assert.ok(confirmResp, 'The Confirm booking button must call the office server.');
  assert.equal(confirmResp.status, 200, 'The confirm call failed: ' + JSON.stringify(confirmResp));
  const confirmData = JSON.parse(confirmResp.body);
  assert.equal(confirmData.ok, true);
  assert.equal(confirmData.textOptIn, true, 'The server must see the customer\'s text choice.');
  assert.equal(confirmData.sent, true, 'The confirmation text must be accepted for delivery: ' + JSON.stringify(confirmData));
  assert.equal(confirmData.mode, 'textbelt', 'The text must go through the texting service.');
  try {
    await waitForText(office, /Sent to/i, 10000);
  } catch (err) {
    console.log('CARD_DIAG', await office.evaluate(() => (document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(-1600)));
    throw err;
  }
  const confirmedText = (await office.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Booking confirmed/i.test(confirmedText), 'The office card must show the booking as confirmed.');
  assert.ok(/Sent to \(403\) 555-0198/.test(confirmedText), 'The office card must show the text was sent to the customer phone: ' + confirmedText.slice(-900));
  assert.equal(await office.locator('[data-action="booking-confirm"]').count(), 0, 'A confirmed booking must not keep the Confirm booking button.');
  console.log('The office confirms the booking and the customer gets the chosen text message');

  // The confirmation is saved with an audit line, and a second confirm does not send another text.
  let confirmedLead = null;
  for (let i = 0; i < 20 && !confirmedLead; i += 1) {
    const after = await apiCall(cookie, 'GET', '/api/state');
    const ws2 = after.data.data || {};
    const found = (ws2.roofing?.quoteRequests || []).find((q) => q && q.id === id);
    if (found && found.bookingConfirmed) confirmedLead = { lead: found, ws: ws2 };
    else await sleep(250);
  }
  assert.ok(confirmedLead, 'The confirmed booking must be saved to the office workspace.');
  assert.equal(confirmedLead.lead.bookingConfirmed, true);
  assert.equal(confirmedLead.lead.bookingTextSent, true, 'The saved booking must show the text was sent.');
  assert.equal(confirmedLead.lead.status, 'Contacted', 'A confirmed booking moves out of New.');
  const confirmAudits = (confirmedLead.ws.audit || []).filter((a) => a && a.action === 'Booking confirmed' && a.subject === id);
  assert.ok(confirmAudits.length >= 1, 'The confirmation must be written to the audit trail.');
  assert.match(confirmAudits[0].outcome, /text message sent/i);
  const repeatConfirm = await apiCall(cookie, 'POST', '/api/booking/confirm', { id });
  assert.equal(repeatConfirm.status, 200, JSON.stringify(repeatConfirm.data));
  assert.equal(repeatConfirm.data.already, true, 'A second confirm must be recognised.');
  assert.equal(repeatConfirm.data.sent, true, 'A second confirm must report the first text, not send another.');
  console.log('A confirmed booking is saved, audited, and never texts the customer twice');

  // A customer who leaves the box empty gets no text.
  const noTextForm = { ...form, name: 'No Text Guest', phone: '(403) 555-0177', email: 'notext@example.com', date: dayInAlberta(3), slot: '12:00 PM \u2013 2:00 PM', notes: 'No text message, please.', textOptIn: false };
  const noText = await postBooking(noTextForm);
  assert.equal(noText.status, 200, JSON.stringify(noText.data));
  assert.equal(noText.data.textOptIn, false, 'A booking without the box ticked must record no text choice.');
  const noTextId = noText.data.id;
  const noTextState = await apiCall(cookie, 'GET', '/api/state');
  const noTextLead = (noTextState.data.data?.roofing?.quoteRequests || []).find((q) => q && q.id === noTextId);
  assert.ok(noTextLead, 'The booking with no text choice must be on file.');
  assert.equal(noTextLead.textOptIn, false, 'The booking with no text choice must not ask for a text.');
  const noTextConfirm = await apiCall(cookie, 'POST', '/api/booking/confirm', { id: noTextId });
  assert.equal(noTextConfirm.status, 200, JSON.stringify(noTextConfirm.data));
  assert.equal(noTextConfirm.data.textOptIn, false);
  assert.equal(noTextConfirm.data.sent, false, 'No text must be sent when the customer did not choose one.');
  console.log('A customer who says no text message gets no text');

  // A booking that waits more than two hours without confirmation gets one
  // reminder email to the office, with its own confirm link. A second state
  // read does not send it again.
  const stSeed = await apiCall(cookie, 'GET', '/api/state');
  const seedWs = stSeed.data.data || {};
  /* No Text Guest was confirmed through the server helper in this check, not
     through the inbox button, so the saved office list still shows it open.
     Mark it confirmed here the way the inbox save does before checking the
     waiting count. */
  const seedRequests = (seedWs.roofing?.quoteRequests || []).map((q) => (q && q.id === noTextId
    ? { ...q, bookingConfirmed: true, status: 'Contacted', bookingTextSent: false, bookingTextNote: 'The customer chose no text message.' }
    : q));
  const oldDate = dayInAlberta(4);
  const oldLead = {
    id: 'BK-2026-901',
    name: 'Waiting Guest',
    phone: '(403) 555-0166',
    email: 'waiting.guest@example.com',
    address: '18 Pine Road, Calgary',
    city: 'Calgary',
    trade: 'Siding',
    description: 'Waiting booking for the reminder check.',
    preferredDate: oldDate,
    preferredSlot: '12:00 PM \u2013 2:00 PM',
    at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    status: 'New',
    source: 'Online booking',
    booking: true,
    guest: true,
    textOptIn: true,
  };
  const seededOld = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: stSeed.data.rev,
    data: { ...seedWs, roofing: { ...(seedWs.roofing || {}), quoteRequests: [oldLead, ...seedRequests] } },
  });
  assert.equal(seededOld.status, 200, JSON.stringify(seededOld.data).slice(0, 300));
  await apiCall(cookie, 'GET', '/api/state');
  const obRem = await apiCall(cookie, 'GET', '/api/email/outbox');
  const reminders = (obRem.data.messages || []).filter((m) => m && /Reminder: online booking BK-2026-901/i.test(String(m.subject || '')));
  assert.equal(reminders.length, 1, 'A booking waiting over two hours must get one reminder email: ' + JSON.stringify((obRem.data.messages || []).map((m) => m && m.subject)));
  const rem = reminders[0];
  assert.equal(String(rem.to).toLowerCase(), OWNER.toLowerCase(), 'The reminder must go to the office.');
  assert.ok(rem.text.includes('Waiting Guest') && rem.text.includes('(403) 555-0166'), 'The reminder must carry the customer name and phone.');
  assert.ok(rem.text.includes('18 Pine Road, Calgary'), 'The reminder must carry the address.');
  assert.ok(rem.text.includes(dayLabel(oldDate)) && rem.text.includes('12:00 PM \u2013 2:00 PM'), 'The reminder must carry the requested day and time.');
  assert.ok(/Confirm this booking:/i.test(rem.text) && rem.text.includes('#/quotes?confirm=BK-2026-901'), 'The reminder must carry the confirm link: ' + rem.text);
  await apiCall(cookie, 'GET', '/api/state');
  const obAgain = await apiCall(cookie, 'GET', '/api/email/outbox');
  const remindersAgain = (obAgain.data.messages || []).filter((m) => m && /Reminder: online booking BK-2026-901/i.test(String(m.subject || '')));
  assert.equal(remindersAgain.length, 1, 'A second scan must not send the reminder twice.');
  const otherReminders = (obAgain.data.messages || []).filter((m) => m && /^Reminder: online booking/i.test(String(m.subject || '')) && !String(m.subject).includes('BK-2026-901'));
  assert.equal(otherReminders.length, 0, 'Confirmed bookings must not get a reminder: ' + JSON.stringify(otherReminders.map((m) => m.subject)));
  console.log('A booking waiting too long gets one reminder email, with a confirm link');

  // The quote inbox reminds staff about the waiting booking.
  await office.goto(`${APP}/#/quotes`, { waitUntil: 'domcontentloaded' });
  await office.reload({ waitUntil: 'domcontentloaded' });
  await waitForText(office, /Waiting Guest/);
  const remindText = (await office.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Online bookings need confirmation/i.test(remindText), 'The quote inbox must show the waiting confirmation reminder: ' + remindText.slice(0, 500));
  assert.ok(/1 waiting/i.test(remindText), 'The reminder must say how many bookings wait.');
  assert.ok(/Reminder:/i.test(remindText) && /Confirm booking/i.test(remindText), 'The reminder must point staff to the confirm action.');
  console.log('The quote inbox reminds staff about the waiting booking');

  // The office confirms from the email link. The link opens the inbox, confirms
  // the booking, and sends the customer's text message.
  let emailConfirmResp = null;
  office.on('response', async (r) => { if (r.url().includes('/api/booking/confirm')) emailConfirmResp = { status: r.status(), body: await r.text().catch(() => '') }; });
  await office.goto(`${APP}/#/quotes?confirm=BK-2026-901`, { waitUntil: 'domcontentloaded' });
  try {
    await waitForText(office, /Sent to \(403\) 555-0166/i, 15000);
  } catch (err) {
    console.log('EMAIL_CONFIRM_DIAG', JSON.stringify(emailConfirmResp), await office.evaluate(() => location.hash + ' | ' + (document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 900)));
    console.log('EMAIL_CONFIRM_ERRS', pageErrors.join(' | '));
    throw err;
  }
  assert.ok(emailConfirmResp, 'The email confirm link must call the office server.');
  assert.equal(emailConfirmResp.status, 200, 'The email confirm failed: ' + JSON.stringify(emailConfirmResp));
  const emailConfirmData = JSON.parse(emailConfirmResp.body);
  assert.equal(emailConfirmData.ok, true);
  assert.equal(emailConfirmData.id, 'BK-2026-901');
  assert.equal(emailConfirmData.textOptIn, true, 'The email confirm must see the customer text choice.');
  assert.equal(emailConfirmData.sent, true, 'The email confirm must send the customer text: ' + JSON.stringify(emailConfirmData));
  assert.equal(emailConfirmData.mode, 'textbelt');
  const emailConfText = (await office.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Booking confirmed/i.test(emailConfText), 'The inbox must show the email-confirmed booking as confirmed.');
  assert.ok(/Sent to \(403\) 555-0166/i.test(emailConfText), 'The inbox must show the customer text went out.');
  assert.ok(!/Online bookings need confirmation/i.test(emailConfText), 'The waiting reminder must clear after the booking is confirmed.');
  assert.ok(!office.url().includes('confirm='), 'The confirm link must clean itself from the address after it runs.');
  let oldConfirmed = null;
  for (let i = 0; i < 24 && !oldConfirmed; i += 1) {
    const after = await apiCall(cookie, 'GET', '/api/state');
    const found = (after.data.data?.roofing?.quoteRequests || []).find((q) => q && q.id === 'BK-2026-901');
    if (found && found.bookingConfirmed) oldConfirmed = found;
    else await sleep(250);
  }
  assert.ok(oldConfirmed, 'The email-confirmed booking must be saved to the office workspace.');
  assert.equal(oldConfirmed.bookingTextSent, true, 'The saved booking must show the text was sent.');
  assert.equal(oldConfirmed.status, 'Contacted');
  console.log('The office confirms a booking from the email link and the customer gets the text');

  // A signed-out office device opens the email link: sign in, return to the
  // link, then confirm and text the customer once.
  const stX = await apiCall(cookie, 'GET', '/api/state');
  const wsX = stX.data.data || {};
  const secondOld = {
    ...oldLead,
    id: 'BK-2026-902',
    name: 'Signed Out Guest',
    phone: '(403) 555-0155',
    email: 'signed.out@example.com',
    address: '9 Birch Street, Edmonton',
    city: 'Edmonton',
    trade: 'Plumbing',
    description: 'Signed-out email confirm check.',
  };
  const seededSecond = await apiCall(cookie, 'PUT', '/api/state', {
    baseRev: stX.data.rev,
    data: { ...wsX, roofing: { ...(wsX.roofing || {}), quoteRequests: [secondOld, ...(wsX.roofing?.quoteRequests || [])] } },
  });
  assert.equal(seededSecond.status, 200, JSON.stringify(seededSecond.data).slice(0, 300));
  const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const guestOffice = await guestCtx.newPage();
  guestOffice.on('pageerror', (err) => pageErrors.push(err.message));
  let guestConfirmResp = null;
  guestOffice.on('response', async (r) => { if (r.url().includes('/api/booking/confirm')) guestConfirmResp = { status: r.status(), body: await r.text().catch(() => '') }; });
  await guestOffice.goto(`${APP}/#/quotes?confirm=BK-2026-902`, { waitUntil: 'domcontentloaded' });
  /* A browser with no office session is sent to sign-in. The confirm address
     waits through sign-in, then runs once. */
  try {
    await guestOffice.waitForSelector('form[data-action="signin-submit"]', { timeout: 15000 });
  } catch (err) {
    console.log('GUEST_GATE_DIAG', JSON.stringify(guestConfirmResp), await guestOffice.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
      return location.hash + ' | role=' + st.role + ' | auth=' + JSON.stringify(st.auth || {}) + ' | view=' + ((document.querySelector('#view')?.innerText || '').replace(/\s+/g, ' ').slice(0, 500)) + ' | toasts=' + ((document.querySelector('#toasts')?.innerText || '').replace(/\s+/g, ' ').slice(0, 300));
    }));
    console.log('GUEST_DIAG_ERRS', pageErrors.join(' | '));
    throw err;
  }
  await guestOffice.waitForTimeout(400);
  await guestOffice.locator('[data-action="signin-role"][data-id="admin"]').click();
  await guestOffice.fill('#si-email', OWNER);
  await guestOffice.fill('#si-password', PASSWORD);
  await guestOffice.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  try {
    await waitForText(guestOffice, /Sent to \(403\) 555-0155/i, 20000);
  } catch (err) {
    console.log('GUEST_CONFIRM_DIAG', JSON.stringify(guestConfirmResp), await guestOffice.evaluate(() => location.hash + ' | ' + (document.querySelector('#app')?.innerText || '').replace(/\s+/g, ' ').slice(0, 900)));
    console.log('GUEST_CONFIRM_ERRS', pageErrors.join(' | '));
    throw err;
  }
  assert.ok(guestConfirmResp, 'The signed-out confirm link must call the office server after sign-in.');
  assert.equal(guestConfirmResp.status, 200, 'The signed-out email confirm failed: ' + JSON.stringify(guestConfirmResp));
  const guestConfirmData = JSON.parse(guestConfirmResp.body);
  assert.equal(guestConfirmData.id, 'BK-2026-902');
  assert.equal(guestConfirmData.sent, true, 'The signed-out email confirm must send the customer text.');
  const guestText = (await guestOffice.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Booking confirmed/i.test(guestText) && /Sent to \(403\) 555-0155/i.test(guestText), 'The signed-in device must show the confirmed booking and sent text.');
  await guestCtx.close();
  console.log('A signed-out device signs in, returns to the email link, confirms, and texts the customer');

  if (process.env.BOOKING_SHOTS) {
    await office.setViewportSize({ width: 390, height: 844 });
    await office.reload({ waitUntil: 'domcontentloaded' });
    await waitForText(office, /Dana Booking/);
    const officeOverflow = await office.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    assert.equal(officeOverflow, false, 'The quote inbox must not scroll sideways on a phone.');
    await office.evaluate(() => { document.querySelectorAll('body *').forEach((el) => { if (getComputedStyle(el).position === 'fixed') el.style.display = 'none'; }); });
    await office.waitForTimeout(200);
    await office.screenshot({ path: process.env.BOOKING_SHOTS + '-office-phone.png', fullPage: true });
  }

  assert.deepEqual(pageErrors, [], 'Page errors: ' + pageErrors.join(' | '));
  console.log('Online booking check passed');
} finally {
  try { if (browser) await browser.close(); } catch { /* already closed */ }
  try { server.kill('SIGTERM'); } catch { /* already stopped */ }
  await sleep(250);
  fs.rmSync(DIR, { recursive: true, force: true });
}
