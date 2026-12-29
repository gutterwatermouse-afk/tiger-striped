// Opening the office asks for the rest of the record and then the customers,
// jobs and invoices a page at a time, never every record in one answer.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3417;
const ROOT = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-pages-'));
const FILE = path.join(DIR, 'store.json');
const OWNER = 'owner@example.com';
const PASSWORD = 'PagesTest2026';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: FILE, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ready() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`${ROOT}/api/health`)).ok) return;
    } catch (err) {
      /* not listening yet */
    }
    await sleep(300);
  }
  throw new Error(`The test server did not start. ${log.slice(-400)}`);
}

let cookie = '';
const call = async (method, route, body) => {
  const res = await fetch(`${ROOT}${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const jars = res.headers.getSetCookie?.() || [];
  if (jars.length) cookie = jars[0].split(';')[0];
  return { status: res.status, data: await res.json().catch(() => ({})) };
};

try {
  await ready();
  assert.equal((await call('POST', '/api/login', { email: OWNER, password: PASSWORD })).status, 200, 'Sign-in failed.');

  const first = await call('GET', '/api/state');
  /* 250 customers: more than one page, so the test can see the office take one
     page and not the whole list. */
  const workspace = {
    customers: Array.from({ length: 250 }, (unused, at) => ({ id: `CUS-${String(at + 1).padStart(3, '0')}`, name: `Customer ${at + 1}` })),
    invoices: [1, 2].map((n) => ({ id: `INV-${n}`, total: n * 100 })),
    roofing: { workOrders: [1, 2, 3].map((n) => ({ id: `JOB-${n}`, address: `${n} Pine St` })) },
    /* Two more lists with more than a page, so the test can see every list come
       one page at a time, not only the three that moved first. */
    payroll: { employees: Array.from({ length: 250 }, (unused, at) => ({ id: `PAY-${String(at + 1).padStart(3, '0')}`, name: `Crew ${at + 1}`, active: true })), runs: [] },
    alerts: Array.from({ length: 250 }, (unused, at) => ({ id: `AL-${String(at + 1).padStart(3, '0')}`, title: `Notice ${at + 1}`, read: false })),
    settings: { brand: 'Tiger' },
  };
  const saved = await call('PUT', '/api/state', { data: workspace, baseRev: first.data.rev });
  assert.equal(saved.status, 200, `The save failed: ${JSON.stringify(saved.data)}`);

  const lean = await call('GET', '/api/state?lean=1');
  assert.equal(lean.status, 200, 'The rest of the office could not be read.');
  assert.equal(lean.data.lean, true, 'The answer is not the paged form.');
  assert.deepEqual(lean.data.data.customers, [], 'The customers came in the rest of the office.');
  assert.deepEqual(lean.data.data.roofing.workOrders, [], 'The jobs came in the rest of the office.');
  assert.deepEqual(lean.data.data.invoices, [], 'The invoices came in the rest of the office.');
  assert.equal(lean.data.data.settings.brand, 'Tiger', 'The rest of the office is missing its settings.');
  assert.deepEqual(lean.data.counts, { customers: 250, workOrders: 3, invoices: 2 }, `The counts are ${JSON.stringify(lean.data.counts)}.`);
  assert.equal(lean.data.totals.payrollEmployees, 250, `the payroll count is ${lean.data.totals.payrollEmployees}, not 250.`);
  assert.equal(lean.data.totals.alerts, 250, `the alert count is ${lean.data.totals.alerts}, not 250.`);
  console.log('opening the office asks for the rest first, not every record');

  /* One request brings the first page of every list. Each list answers a page,
     and says honestly whether another page follows: 200 of 250 customers. */
  const batch = await call('GET', '/api/rows?collections=customers,workOrders,invoices');
  assert.equal(batch.status, 200, `The office's first page failed: ${JSON.stringify(batch.data)}`);
  assert.equal(batch.data.lists.customers.rows.length, 200, `The first page holds ${batch.data.lists.customers.rows.length} customers, not 200.`);
  assert.equal(batch.data.lists.customers.next, 'CUS-200', `The customers' next page starts at ${batch.data.lists.customers.next}.`);
  assert.equal(batch.data.lists.workOrders.rows.length, 3, 'The first page is missing jobs.');
  assert.equal(batch.data.lists.workOrders.next, null, 'The jobs say there is another page, and there is not.');
  assert.equal(batch.data.lists.invoices.rows.length, 2, 'The first page is missing invoices.');
  console.log('the office opens with 200 of 250 customers and one page of each other list');

  const restOfCustomers = await call('GET', `/api/rows?collection=customers&after=${batch.data.lists.customers.next}`);
  assert.equal(restOfCustomers.data.rows.length, 50, `The rest of the customers is ${restOfCustomers.data.rows.length} rows, not 50.`);
  assert.equal(restOfCustomers.data.next, null, 'The rest of the customers says there is another page.');
  console.log('the rest of the customers comes only when it is asked for');

  /* Every list, one page each: the office's own opening. Fifteen lists share the
     raised budget, so each gets 100 records and says where the next page starts. */
  const ALL = ['customers', 'workOrders', 'invoices', 'documents', 'escrows', 'purchaseOrders', 'audit', 'payrollRuns', 'payrollEmployees', 'messengerThreads', 'alerts', 'roofingQuotes', 'roofingEstimates', 'roofingContractors', 'roofingReviews'];
  const everything = await call('GET', `/api/rows?collections=${ALL.join(',')}&budget=1500`);
  assert.equal(everything.status, 200, `the office's opening failed: ${JSON.stringify(everything.data)}`);
  for (const name of ALL) assert.ok(everything.data.lists[name], `the opening has no ${name} list`);
  assert.equal(everything.data.lists.customers.rows.length, 100, `the opening holds ${everything.data.lists.customers.rows.length} customers, not 100.`);
  assert.equal(everything.data.lists.customers.next, 'CUS-100', `the customers' next page starts at ${everything.data.lists.customers.next}.`);
  assert.equal(everything.data.lists.payrollEmployees.rows.length, 100, `the opening holds ${everything.data.lists.payrollEmployees.rows.length} payroll people, not 100.`);
  assert.equal(everything.data.lists.payrollEmployees.next, 'PAY-100', `the payroll's next page starts at ${everything.data.lists.payrollEmployees.next}.`);
  assert.equal(everything.data.lists.alerts.rows.length, 100, `the opening holds ${everything.data.lists.alerts.rows.length} alerts, not 100.`);
  assert.equal(everything.data.lists.alerts.next, 'AL-100', `the alerts' next page starts at ${everything.data.lists.alerts.next}.`);
  console.log('every one of the fifteen lists opens on 100 records and says where the next page starts');

  const restOfPayroll = await call('GET', '/api/rows?collection=payrollEmployees&after=PAY-100');
  assert.equal(restOfPayroll.data.rows.length, 150, `the rest of the payroll is ${restOfPayroll.data.rows.length} rows, not 150.`);
  assert.equal(restOfPayroll.data.next, null, 'the rest of the payroll says there is another page.');
  console.log('the rest of the payroll comes only when Load more asks for it');

  const page1 = await call('GET', '/api/rows?collection=workOrders&limit=2');
  assert.equal(page1.status, 200, 'A page of jobs could not be read.');
  assert.equal(page1.data.rows.length, 2, `Expected 2 jobs, found ${page1.data.rows.length}.`);
  assert.equal(page1.data.next, 'JOB-2', `The next page starts at ${page1.data.next}.`);
  const page2 = await call('GET', '/api/rows?collection=workOrders&limit=2&after=JOB-2');
  assert.equal(page2.data.rows.length, 1, `The last page has ${page2.data.rows.length} jobs.`);
  assert.equal(page2.data.next, null, 'The last page says there is another.');
  console.log('jobs arrive a page at a time');

  const customers = await call('GET', '/api/rows?collection=customers&limit=2');
  assert.equal(customers.data.rows.length, 2, 'The customer page is the wrong size.');
  const restCustomers = await call('GET', `/api/rows?collection=customers&limit=2&after=${customers.data.next}`);
  assert.equal(restCustomers.data.rows.length, 2, 'The next two customers did not arrive.');
  const invoices = await call('GET', '/api/rows?collection=invoices&limit=200');
  assert.equal(invoices.data.rows.length, 2, 'The invoices did not arrive.');
  assert.equal(invoices.data.next, null, 'The invoices are not finished.');
  console.log('customers and invoices arrive a page at a time too');

  /* A search asks the office for the matches: one request for all three lists,
     and one list at a time in pages. */
  const hits = await call('GET', '/api/rows?q=pine&collections=customers,workOrders,invoices');
  assert.equal(hits.status, 200, `The office search failed: ${JSON.stringify(hits.data)}`);
  assert.equal(hits.data.q, 'pine', 'The answer does not name the term that was searched.');
  assert.equal(hits.data.lists.workOrders.rows.length, 3, `The job search found ${hits.data.lists.workOrders.rows.length} jobs, not 3.`);
  assert.equal(hits.data.lists.customers.rows.length, 0, 'The customer search found a customer named Pine, and there is none.');
  assert.equal(hits.data.lists.invoices.rows.length, 0, 'The invoice search found an invoice named Pine, and there is none.');
  console.log('one search asks the office for customers, jobs and invoices at once');

  const searchPage1 = await call('GET', '/api/rows?collection=workOrders&q=pine&limit=2');
  assert.equal(searchPage1.data.rows.length, 2, `The first page of matches has ${searchPage1.data.rows.length} jobs, not 2.`);
  assert.equal(searchPage1.data.total, 3, `The search says ${searchPage1.data.total} matches, not 3.`);
  assert.equal(searchPage1.data.next, 'JOB-2', `The next page of matches starts at ${searchPage1.data.next}.`);
  const searchPage2 = await call('GET', `/api/rows?collection=workOrders&q=pine&limit=2&after=${searchPage1.data.next}`);
  assert.equal(searchPage2.data.rows.length, 1, `The last page of matches has ${searchPage2.data.rows.length} jobs, not 1.`);
  assert.equal(searchPage2.data.next, null, 'The last page of matches says there is another.');
  console.log('the matches come a page at a time');

  const nothing = await call('GET', '/api/rows?collection=workOrders&q=zebra');
  assert.equal(nothing.data.rows.length, 0, 'A search for a word in no job found one.');
  assert.equal(nothing.data.total, 0, 'A search for a word in no job says it has matches.');
  const wildcard = await call('GET', '/api/rows?collection=workOrders&q=%25');
  assert.equal(wildcard.data.rows.length, 0, 'A percent sign in a search acted as a wildcard.');
  console.log('a search that finds nothing says so, and a % is a plain character');

  const wrong = await call('GET', '/api/rows?collection=secrets');
  assert.equal(wrong.status, 400, 'An unknown list was not refused.');

  const full = await call('GET', '/api/state');
  assert.equal(full.status, 200, 'The whole office could not be read.');
  assert.equal(full.data.data.roofing.workOrders.length, 3, 'The whole office is missing jobs.');
  assert.equal(full.data.data.customers.length, 250, 'The whole office is missing customers.');
  console.log('the whole office is still available in one answer');

  const nobody = await fetch(`${ROOT}/api/rows?collection=workOrders`);
  assert.equal(nobody.status, 401, 'The records were readable without a sign-in.');
  console.log('the pages are closed to anyone not signed in');

  /* A save that names the rows it edited writes those rows and leaves every
     other row of the list alone, so a list the office only opened is never read
     whole to be saved. */
  const pageOfCustomers = await call('GET', '/api/rows?collection=customers&limit=200');
  const one = pageOfCustomers.data.rows.find((row) => row.id === 'CUS-001');
  assert.ok(one, 'the first customer is missing before the changed-rows save.');
  const edited = { ...one, name: 'Customer 1 edited' };
  const revNow = (await call('GET', '/api/state?lean=1')).data.rev;
  const rowSave = await call('PUT', '/api/state', {
    data: { customers: [edited] },
    baseRev: revNow,
    partial: true,
    holding: ['customers'],
    changedRows: { customers: { rows: [edited], gone: ['CUS-002'] } },
  });
  assert.equal(rowSave.status, 200, `the changed-rows save answered ${rowSave.status}: ${JSON.stringify(rowSave.data)}`);
  const afterRows = await call('GET', '/api/rows?collection=customers&limit=500');
  assert.equal(afterRows.data.rows.length, 249, `the office holds ${afterRows.data.rows.length} customers after the save, not 249.`);
  assert.equal(afterRows.data.rows.find((row) => row.id === 'CUS-001').name, 'Customer 1 edited', 'the edited customer did not change.');
  assert.ok(!afterRows.data.rows.some((row) => row.id === 'CUS-002'), 'the removed customer is still on file.');
  assert.equal(afterRows.data.rows.find((row) => row.id === 'CUS-003').name, 'Customer 3', 'a customer nobody touched was changed.');
  console.log('a save that names its edited rows changes those and leaves the other 248 alone');

  console.log(`Office paging check passed on ${ROOT}`);
} finally {
  server.kill();
  await sleep(200);
  fs.rmSync(DIR, { recursive: true, force: true });
}
