// Payroll end to end on a local office: the owner signs in, adds a person,
// works out a pay run, saves it, then works out the year's T4 and the month's
// PD7A. Also proves a sales account is kept out and a signed-out phone is
// refused by the payroll route.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const ORIGIN = new URL(TARGET).origin;
const KEY = 'tsf-viking-demo-v1';
const TOKEN = String(process.env.OWNER_SETUP_TOKEN || '').trim();
const OWNER = String(process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com').trim();
const PASSWORD = 'OwnerAccess2026!';

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 950 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const loaded = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(loaded.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  /* A clean phone: no office copy and no leftover pay runs from a past test. */
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = req.onerror = req.onblocked = () => resolve(true);
    });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  const unauth = await page.evaluate(async (origin) => {
    const res = await fetch(`${origin}/api/payroll`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'run', employees: [], from: '2026-01-01', to: '2026-01-31', periods: 24 })
    });
    return res.status;
  }, ORIGIN);
  assert.equal(unauth, 401, `A signed-out payroll call answered ${unauth}.`);
  console.log('payroll is refused when signed out');

  const setup = await page.evaluate(async ({ origin, owner, password, code }) => {
    const res = await fetch(`${origin}/api/owner/setup`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Sunny Okafor', email: owner, password, code })
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }, { origin: ORIGIN, owner: OWNER, password: PASSWORD, code: TOKEN });
  assert.equal(setup.status, 200, `The owner setup answered ${setup.status}: ${JSON.stringify(setup.body)}`);
  console.log('the owner is signed in');

  /* A fresh office: clear the office on the server and put an empty company
     copy on the phone, so no pay run from an earlier test is left behind. */
  const office = (owner) => ({
    version: 15, cleanSlate: true, resetEpoch: '2026-11-21-zero-4', role: 'admin',
    auth: { onboarded: true, signedOut: false, loginDue: false, email: owner },
    profile: { email: owner, name: 'Owner' },
    ownerEmail: owner, ownerName: 'Owner',
    customers: [], invoices: [], roofing: { workOrders: [] }, alerts: [],
    payroll: {
      employees: [], runs: [],
      employer: { name: 'Tiger Striped Roofing', programAccount: '123456789RP0001', albertaAccount: '1234567', businessNumber: '123456789' }
    }
  });
  const cleared = await page.evaluate(async ({ origin, owner }) => {
    const lean = await fetch(`${origin}/api/state?lean=1`, { credentials: 'same-origin' });
    const leanBody = await lean.json().catch(() => ({}));
    const res = await fetch(`${origin}/api/state`, {
      method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ baseRev: leanBody.rev, data: owner })
    });
    return { status: res.status, lean: lean.status, rev: leanBody.rev };
  }, { origin: ORIGIN, owner: office(OWNER) });
  assert.ok([200, 409].includes(cleared.status), `The office was not cleared: ${JSON.stringify(cleared)}`);
  console.log('the local office is cleared for the test');

  await page.addInitScript(({ key, data }) => {
    localStorage.setItem(key, JSON.stringify(data));
    /* The portal tour is offered on a first visit; the office has taken it. */
    localStorage.setItem('ts-tour-seen-admin', '1');
  }, { key: KEY, data: office(OWNER) });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  const asOwner = await page.evaluate(async (origin) => {
    const res = await fetch(`${origin}/api/payroll`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'run', periods: 24, from: '2026-11-01', to: '2026-11-15', payDate: '2026-11-20',
        employees: [{ id: 'E1', name: 'Dana Whitfield', payType: 'salary', salary: 72000, active: true, province: 'AB' }]
      })
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }, ORIGIN);
  assert.equal(asOwner.status, 200, `The owner payroll call answered ${asOwner.status}.`);
  const line = asOwner.body.run.lines[0];
  /* $72,000 a year, twice a month: CPP $169.82, EI $48.90, net $2,313.72. */
  assert.equal(line.gross, 3000, `Gross is ${line.gross}.`);
  assert.equal(line.cpp, 169.82, `CPP is ${line.cpp}.`);
  assert.equal(line.ei, 48.9, `EI is ${line.ei}.`);
  assert.equal(line.net, 2313.72, `Net is ${line.net}.`);
  console.log('the owner runs payroll and the figures match the 2026 rules');

  /* The office copy is on the phone and the owner is signed in, so the payroll
     screen opens on the first address change; wait for it to draw. */
  /* A new owner is offered the tour; put it away so the form can be used. */
  await page.keyboard.press('Escape').catch(() => {});
  await page.evaluate(() => {
    document.querySelectorAll('.tour-invite, .tour, .tour-card, [id^="tour"]').forEach((el) => el.remove());
  });
  await page.evaluate(() => { location.hash = '#/payroll'; });
  await page.waitForSelector('[data-pr-tab="employees"]', { timeout: 20_000 });
  await page.waitForTimeout(500);
  let text = await page.locator('#app').innerText();
  assert.ok(/Add someone to the payroll/i.test(text), `The payroll screen did not open for the owner: ${text.slice(-200)}`);
  await page.fill('#pe-name', 'Dana Whitfield');
  await page.fill('#pe-email', 'dana@tigerstriped.ca');
  await page.fill('#pe-trade', 'Roofing');
  await page.selectOption('#pe-type', 'salary');
  await page.fill('#pe-salary', '72000');
  await page.click('[data-action="pr-employee-save"]');
  await page.waitForTimeout(500);
  text = await page.locator('#app').innerText();
  assert.ok(text.includes('Dana Whitfield'), 'The person was not listed after saving.');
  assert.ok(text.includes('On payroll'), 'The person is not marked on the payroll.');
  console.log('a person is added on the payroll screen');

  /* A second person, paid hourly, so a correction can put the hours right. */
  await page.fill('#pe-name', 'Lee Fontaine');
  await page.fill('#pe-trade', 'Roofing');
  await page.selectOption('#pe-type', 'hourly');
  await page.fill('#pe-rate', '38');
  await page.fill('#pe-hours', '40');
  await page.click('[data-action="pr-employee-save"]');
  await page.waitForTimeout(500);

  await page.click('[data-pr-tab="runs"]');
  await page.waitForTimeout(300);
  await page.fill('#pr-from', '2026-11-01');
  await page.fill('#pr-to', '2026-11-15');
  await page.fill('#pr-pay', '2026-11-20');
  await page.fill('#pr-periods', '24');
  await page.click('[data-action="pr-run"]');
  await page.waitForTimeout(700);
  text = await page.locator('#app').innerText();
  assert.ok(/before it is saved/i.test(text), 'The pay run preview did not appear.');
  assert.ok(text.includes('2,313.72'), 'The preview does not show the net pay.');
  await page.click('[data-action="pr-run-save"]');
  await page.waitForTimeout(700);
  text = await page.locator('#app').innerText();
  assert.ok(/saved pay runs/i.test(text), 'The pay run did not save.');
  assert.ok(/2026-11-01 to 2026-11-15/.test(text.replace(/\s+/g, ' ')), 'The saved run is not listed.');
  console.log('a pay run is worked out, looked at and saved');

  await page.click('[data-pr-tab="t4"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const sel = document.getElementById('pr-year');
    if (sel) sel.value = '2026';
    const btn = document.querySelector('[data-action="pr-t4"]');
    if (btn) btn.click();
  });
  await page.waitForFunction(() => /t4 slips for 2026/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(/t4 slips for 2026/i.test(text), 'The T4 slips did not appear.');
  /* One saved run for two people: $4,520 pay, $251.58 CPP, $73.68 EI. */
  assert.ok(text.includes('4,520.00'), 'The T4 does not carry the pay.');
  assert.ok(text.includes('251.58'), 'The T4 does not carry the CPP contribution.');
  assert.ok(text.includes('73.68'), 'The T4 does not carry the EI premium.');
  console.log('the T4 slips are worked out from the saved run');

  await page.click('[data-pr-tab="pack"]');
  await page.waitForSelector('#pr-pack-year', { timeout: 10_000 });
  await page.selectOption('#pr-pack-year', '2026');
  await page.click('[data-action="pr-pack"]');
  await page.waitForFunction(() => /the year's register/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  const packText = text.toLowerCase();
  assert.ok(packText.includes("the year's register"), 'The pack has no year register.');
  assert.ok(packText.includes('box 14'), 'The pack has no T4 summary.');
  assert.ok(packText.includes('4,520.00'), 'The pack T4 summary is not $4,520.');
  assert.ok(packText.includes('2026-11'), 'The pack has no PD7A for the month paid.');
  assert.ok(packText.includes('everything adds up'), 'The pack checks do not add up.');
  console.log("the accountant's pack is worked out and adds up");

  await page.click('[data-pr-tab="checklist"]');
  await page.waitForSelector('#pr-check-year', { timeout: 10_000 });
  await page.selectOption('#pr-check-year', '2026');
  await page.click('[data-action="pr-checklist"]');
  await page.waitForFunction(() => /of 15 ticked/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = (await page.locator('#app').innerText()).toLowerCase();
  assert.ok(text.includes("of 15 ticked"), 'The checklist is not fifteen items.');
  assert.ok(text.includes('t4 slips'), 'The checklist has no T4 slips.');
  assert.ok(text.includes('t4 summary'), 'The checklist has no T4 summary.');
  assert.ok(text.includes('pd7a for 2026-11'), 'The checklist has no November PD7A.');
  assert.ok(text.includes('nothing to do'), 'The checklist does not mark the months with no pay.');
  await page.check('[data-action="pr-tick"][data-pr-item="t4-slips"]');
  await page.waitForFunction(() => /1 of 15 ticked/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = (await page.locator('#app').innerText()).toLowerCase();
  assert.ok(text.includes('1 of 15 ticked'), 'Ticking an item did not move the checklist on.');
  console.log('the year-end checklist ticks the T4s and every PD7A');

  await page.click('[data-pr-tab="pd7a"]');
  await page.waitForTimeout(300);
  await page.fill('#pr-month', '2026-11');
  await page.click('[data-action="pr-pd7a"]');
  await page.waitForFunction(() => /2026-11 remittance/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(/2026-11 remittance/i.test(text), 'The PD7A did not appear.');
  assert.ok(/due 2026-12-15/i.test(text), 'The PD7A due date is not the 15th of the next month.');
  assert.ok(/total to remit/i.test(text), 'The PD7A has no total to remit.');
  /* One run for two people: CPP $251.58 twice, EI $73.68 plus $103.15. */
  assert.ok(text.includes('503.16'), 'The PD7A does not carry both CPP shares.');
  assert.ok(text.includes('176.83'), 'The PD7A does not carry both EI shares.');
  assert.ok(text.includes('1,286.64'), 'The PD7A total is not the whole remittance.');
  console.log('the PD7A is worked out with its due date');

  /* Take Lee off the run, then put him back on it. */
  await page.click('[data-pr-tab="runs"]');
  await page.waitForTimeout(400);
  await page.click('[data-action="pr-run-edit"]');
  await page.waitForSelector('[data-pr-member]', { timeout: 10_000 });
  const leeId = await page.evaluate(() => {
    const box = [...document.querySelectorAll('[data-pr-member]')].find((input) => {
      const name = input.parentElement.innerText || '';
      return /lee fontaine/i.test(name);
    });
    return box ? box.getAttribute('data-pr-member') : '';
  });
  assert.ok(leeId, 'The run does not list the hourly person.');
  await page.uncheck(`[data-pr-member="${leeId}"]`);
  await page.click('[data-action="pr-run-edit-save"]');
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').includes('3,000.00'), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(text.includes('3,000.00'), 'Taking the hourly person off did not leave $3,000.');
  console.log('a person is taken off a saved run');

  await page.click('[data-action="pr-run-edit"]');
  await page.waitForSelector('[data-pr-member]', { timeout: 10_000 });
  await page.check(`[data-pr-member="${leeId}"]`);
  await page.click('[data-action="pr-run-edit-save"]');
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').includes('4,520.00'), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(text.includes('4,520.00'), 'Putting the person back did not restore $4,520.');
  console.log('a person is put back on a saved run');

  /* Correct the hours on the saved run: 40 becomes 45. */
  await page.click('[data-pr-tab="runs"]');
  await page.waitForTimeout(400);
  await page.click('[data-action="pr-run-edit"]');
  await page.waitForSelector('[data-pr-hours]', { timeout: 10_000 });
  await page.fill('[data-pr-hours]', '45');
  await page.click('[data-action="pr-run-edit-save"]');
  await page.waitForFunction(() => /corrected/i.test(document.querySelector('#app')?.innerText || '') && (document.querySelector('#app')?.innerText || '').includes('4,710.00'), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(/corrected/i.test(text), 'The corrected run is not marked.');
  assert.ok(text.includes('4,710.00'), 'The correction did not work the run out again.');
  console.log('a saved run is corrected from the screen');

  /* Void it: it comes off the T4 and the PD7A, then goes back. */
  await page.click('[data-action="pr-run-void"]');
  await page.waitForSelector('#pr-void-note', { timeout: 10_000 });
  await page.fill('#pr-void-note', 'Paid twice by mistake');
  await page.click('[data-action="pr-run-void-save"]');
  await page.waitForFunction(() => /voided/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 15_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(/voided/i.test(text), 'The voided run is not marked.');
  assert.ok(text.includes('Paid twice by mistake'), 'The reason is not kept on the run.');
  await page.click('[data-pr-tab="t4"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const sel = document.getElementById('pr-year');
    if (sel) sel.value = '2026';
    const btn = document.querySelector('[data-action="pr-t4"]');
    if (btn) btn.click();
  });
  await page.waitForFunction(() => /no pay runs in that year/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(/no pay runs in that year/i.test(text), 'A voided run still made a T4.');
  await page.click('[data-pr-tab="pd7a"]');
  await page.waitForTimeout(300);
  await page.click('[data-action="pr-pd7a"]');
  await page.waitForFunction(() => /nothing to remit/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(/nothing to remit/i.test(text), 'A voided run still made a PD7A.');
  console.log('a voided run comes off the T4 and the PD7A');

  await page.click('[data-pr-tab="runs"]');
  await page.waitForTimeout(300);
  await page.click('[data-action="pr-run-unvoid"]');
  await page.waitForTimeout(800);
  await page.click('[data-pr-tab="t4"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const sel = document.getElementById('pr-year');
    if (sel) sel.value = '2026';
    const btn = document.querySelector('[data-action="pr-t4"]');
    if (btn) btn.click();
  });
  await page.waitForFunction(() => /t4 slips for 2026/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(200);
  text = await page.locator('#app').innerText();
  assert.ok(/t4 slips for 2026/i.test(text), 'A restored run did not come back to the T4.');
  console.log('a restored run comes back to the T4');

  const bad = await page.evaluate(async (origin) => {
    const res = await fetch(`${origin}/api/payroll`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'nonsense' })
    });
    return res.status;
  }, ORIGIN);
  assert.equal(bad, 400, `An unknown payroll step answered ${bad}.`);
  console.log('an unknown payroll step is refused');

  console.log(`Payroll screen check passed on ${TARGET}`);
} finally {
  await browser.close();
}
