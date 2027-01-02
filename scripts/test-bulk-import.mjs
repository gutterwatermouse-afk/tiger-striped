// Bulk import (D1): 4,000 customers and 12,000 jobs in one go, with a dry run
// that writes nothing until the import is confirmed.
//
//   source scripts/browser-env.sh
//   node scripts/test-bulk-import.mjs
//
// A pass means: the dry run plans and reports every row without writing; the
// confirmed import writes all 16,000 records as rows and links each job to its
// customer; a second run reports duplicates and writes nothing; the token is
// required, single-use, and rejected when the files or the office changed; bad
// rows and duplicate rows in a mixed file are reported and left out; signed-out
// and customer accounts are turned away; and the phone/desktop screen runs the
// same dry run and import.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { csvOf } from '../shared/office-export.js';

const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'BulkImport2026!';
const DIR = `/tmp/tsf-bulk-import-${process.pid}`;
const PORT = 3161;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const BROWSER_PORT = 3162;
const BROWSER_ROOT = `http://127.0.0.1:${BROWSER_PORT}/`;

const startServer = (port, dataFile, logFile) => {
  const env = { ...process.env, PORT: String(port), TSF_DATA_FILE: dataFile, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' };
  const out = fs.openSync(logFile, 'a');
  const child = spawn(process.execPath, ['server/index.mjs'], { env, stdio: ['ignore', out, out] });
  child.on('exit', () => {
    try { fs.closeSync(out); } catch {}
  });
  return child;
};

fs.mkdirSync(DIR, { recursive: true });
const storeFile = path.join(DIR, 'store.json');
const server = startServer(PORT, storeFile, path.join(DIR, 'server.log'));
const browserStore = path.join(DIR, 'browser-store.json');
const browserServer = startServer(BROWSER_PORT, browserStore, path.join(DIR, 'browser-server.log'));
let browser = null;
const stopAll = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { browserServer.kill('SIGTERM'); } catch {}
  try { if (browser) browser.close().catch(() => null); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stopAll);

async function waitReady(root, tries = 80) {
  for (let i = 0; i < tries; i += 1) {
    try {
      if ((await fetch(`${root}api/health`)).ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Server ${root} did not start.`);
}

async function signIn(root) {
  const res = await fetch(`${root}api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: OWNER, password: PASSWORD }),
  });
  assert.equal(res.status, 200, `Owner sign-in answered ${res.status} on ${root}`);
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie, 'Sign-in did not set a cookie');
  const base = root.replace(/\/+$/, '');
  const call = async (method, route, body, useCookie = cookie) => {
    const out = await fetch(`${base}/${String(route).replace(/^\/+/, '')}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(useCookie ? { cookie: useCookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await out.json().catch(() => ({}));
    return { status: out.status, data };
  };
  return { cookie, call };
}

/* A spreadsheet cell with commas, quotes and line breaks quoted the usual way. */
const cell = (value) => {
  const text = String(value == null ? '' : value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const line = (values) => values.map(cell).join(',');

async function makeFixture() {
  const customerRows = [];
  const jobRows = [];
  const count = 4000;
  const jobsPer = 3;
  for (let n = 1; n <= count; n += 1) {
    const id = String(n).padStart(4, '0');
    const email = `customer${id}@bulk-import-test.example`;
    const company = n === 1 || n % 17 === 0 ? `Acme, Roofing ${n}` : `Tiger Customer Co ${n}`;
    customerRows.push(line([`Customer ${id}`, email, `780-555-${id}`, `12 Pine St, Unit ${n}`, n % 3 === 0 ? 'Calgary' : n % 3 === 1 ? 'Edmonton' : 'Red Deer', company]));
    for (let j = 1; j <= jobsPer; j += 1) {
      const givenId = n % 500 === 0 && j === 1 ? `IMPJOB-${String(n).padStart(4, '0')}` : '';
      const note = n === 1 && j === 3 ? 'Line one,\nline two' : `Job note ${n}-${j}, quoted`;
      const status = j === 1 ? 'draft' : j === 2 ? 'Scheduled' : 'complete';
      const created = j === 3 ? '2026-01-15' : '';
      jobRows.push(line([
        givenId,
        email,
        `Roof replacement ${j} for Customer ${id}`,
        `12 Pine St, Unit ${n}`,
        'Edmonton',
        status,
        '4200.50',
        note,
        'roofing',
        created,
      ]));
    }
  }
  const customersCsv = [`name,email,phone,address,city,company`, ...customerRows].join('\r\n') + '\r\n';
  const jobsCsv = [`id,customer_email,title,address,city,status,total,notes,trade,created_at`, ...jobRows].join('\r\n') + '\r\n';
  return { customersCsv, jobsCsv };
}

try {
  await Promise.all([waitReady(LOCAL), waitReady(BROWSER_ROOT)]);

  const session = await signIn(LOCAL);

  /* Put the office into rows mode with a first normal save. */
  const first = await session.call('GET', '/api/state');
  assert.equal(first.status, 200);
  const initial = first.data.data && typeof first.data.data === 'object' ? first.data.data : {};
  initial.customers = Array.isArray(initial.customers) ? initial.customers : [];
  initial.roofing = initial.roofing && typeof initial.roofing === 'object' ? initial.roofing : {};
  initial.roofing.workOrders = Array.isArray(initial.roofing.workOrders) ? initial.roofing.workOrders : [];
  const seeded = await session.call('PUT', '/api/state', { baseRev: first.data.rev || 0, data: initial });
  assert.equal(seeded.status, 200, `Initial save answered ${seeded.status}`);

  /* ---------- 1. Permissions ---------- */

  const anonPreview = await fetch(`${LOCAL}api/bulk-import/preview`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ customersCsv: 'name,email\nA,a@example.com\n' }),
  });
  assert.equal(anonPreview.status, 401, `A signed-out dry run was answered ${anonPreview.status}`);
  const anonCommit = await fetch(`${LOCAL}api/bulk-import/commit`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ customersCsv: 'name,email\nA,a@example.com\n', token: 'IMP-NOPE' }),
  });
  assert.equal(anonCommit.status, 401, `A signed-out import was answered ${anonCommit.status}`);

  const signup = await fetch(`${LOCAL}api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Bulk Customer Account', email: 'bulk.customer@example.com', password: 'CustomerPass2026!', phone: '403-555-0198' }),
  });
  assert.equal(signup.status, 201, `Customer sign-up answered ${signup.status}`);
  const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  const asCustomer = await session.call('POST', '/api/bulk-import/preview', { customersCsv: 'name,email\nA,a@example.com\n' }, customerCookie);
  assert.equal(asCustomer.status, 403, `A customer dry run was answered ${asCustomer.status}`);
  console.log('signed-out and customer calls to bulk import are turned away');

  /* ---------- 2. The big dry run: 4,000 customers and 12,000 jobs ---------- */

  const fixture = await makeFixture();
  console.log(`fixture: ${Math.round(fixture.customersCsv.length / 1024)} KB customers, ${Math.round(fixture.jobsCsv.length / 1024)} KB jobs`);

  const beforePreviewState = await session.call('GET', '/api/state');
  const beforeCounts = {
    customers: (beforePreviewState.data.data.customers || []).length,
    jobs: ((beforePreviewState.data.data.roofing && beforePreviewState.data.data.roofing.workOrders) || []).length,
  };
  const rowsBefore = {
    customers: fs.existsSync(path.join(DIR, 'rows', 'customers')) ? fs.readdirSync(path.join(DIR, 'rows', 'customers')).filter((f) => f.endsWith('.json')).length : 0,
    workOrders: fs.existsSync(path.join(DIR, 'rows', 'workOrders')) ? fs.readdirSync(path.join(DIR, 'rows', 'workOrders')).filter((f) => f.endsWith('.json')).length : 0,
  };

  const previewStart = Date.now();
  const preview = await session.call('POST', '/api/bulk-import/preview', fixture);
  const previewMs = Date.now() - previewStart;
  assert.equal(preview.status, 200, `Big dry run answered ${preview.status}: ${preview.data.error || ''}`);
  const pv = preview.data.preview;
  assert.ok(pv && pv.token, 'The dry run did not return a token');
  assert.equal(pv.summary.customers.rows, 4000);
  assert.equal(pv.summary.customers.create, 4000, `customers create was ${JSON.stringify(pv.summary.customers)}`);
  assert.equal(pv.summary.customers.update, 0);
  assert.equal(pv.summary.customers.invalid, 0);
  assert.equal(pv.summary.jobs.rows, 12000);
  assert.equal(pv.summary.jobs.create, 12000, `jobs create was ${JSON.stringify(pv.summary.jobs)}`);
  assert.equal(pv.summary.jobs.invalid, 0);
  assert.equal(pv.summary.jobs.duplicate, 0);
  assert.equal(pv.summary.totals.write, 16000);
  assert.equal(pv.issueTotal, 0);
  assert.equal(pv.samples.customers.length, 5);
  assert.equal(pv.samples.jobs.length, 5);
  console.log(`dry run planned 4,000 customers and 12,000 jobs in ${previewMs} ms with no writes`);

  const rowsAfterPreview = {
    customers: fs.existsSync(path.join(DIR, 'rows', 'customers')) ? fs.readdirSync(path.join(DIR, 'rows', 'customers')).filter((f) => f.endsWith('.json')).length : 0,
    workOrders: fs.existsSync(path.join(DIR, 'rows', 'workOrders')) ? fs.readdirSync(path.join(DIR, 'rows', 'workOrders')).filter((f) => f.endsWith('.json')).length : 0,
  };
  assert.deepEqual(rowsAfterPreview, rowsBefore, 'The dry run wrote row files');
  const afterPreview = await session.call('GET', '/api/state');
  assert.equal(afterPreview.data.data.customers.length, beforeCounts.customers, 'The dry run added customers to the office');
  assert.equal(afterPreview.data.data.roofing.workOrders.length, beforeCounts.jobs, 'The dry run added jobs to the office');

  /* ---------- 3. The dry-run token is required ---------- */

  const noToken = await session.call('POST', '/api/bulk-import/commit', fixture);
  assert.equal(noToken.status, 409, `Commit without a token answered ${noToken.status}`);
  console.log('an import without a dry-run token is refused');

  /* ---------- 4. Confirm the import ---------- */

  const commitStart = Date.now();
  const commit = await session.call('POST', '/api/bulk-import/commit', { ...fixture, token: pv.token });
  const commitMs = Date.now() - commitStart;
  assert.equal(commit.status, 200, `Big import answered ${commit.status}: ${commit.data.error || ''}`);
  assert.equal(commit.data.summary.customers.create, 4000);
  assert.equal(commit.data.summary.jobs.create, 12000);
  assert.ok(commit.data.rev > 0, 'The import did not raise the office revision');
  console.log(`confirmed import wrote 16,000 records in ${commitMs} ms`);

  const rowsAfter = {
    customers: fs.readdirSync(path.join(DIR, 'rows', 'customers')).filter((f) => f.endsWith('.json')).length,
    workOrders: fs.readdirSync(path.join(DIR, 'rows', 'workOrders')).filter((f) => f.endsWith('.json')).length,
  };
  assert.equal(rowsAfter.customers, rowsBefore.customers + 4000, 'Customers were not written as rows');
  assert.equal(rowsAfter.workOrders, rowsBefore.workOrders + 12000, 'Jobs were not written as rows');

  const after = await session.call('GET', '/api/state');
  assert.equal(after.status, 200);
  const live = after.data.data;
  const importedCustomers = (live.customers || []).filter((c) => String(c.email || '').includes('@bulk-import-test.example'));
  const importedJobs = (live.roofing.workOrders || []).filter((j) => j.source === 'Bulk import');
  assert.equal(importedCustomers.length, 4000, `The office holds ${importedCustomers.length} imported customers`);
  assert.equal(importedJobs.length, 12000, `The office holds ${importedJobs.length} imported jobs`);
  assert.equal(new Set(importedCustomers.map((c) => c.id)).size, 4000, 'Imported customer ids are not unique');
  const firstCustomer = importedCustomers.find((c) => c.email === 'customer0001@bulk-import-test.example');
  assert.ok(firstCustomer, 'Customer 0001 is missing');
  assert.equal(firstCustomer.phone, '780-555-0001');
  assert.equal(firstCustomer.address, '12 Pine St, Unit 1');
  assert.equal(firstCustomer.city, 'Edmonton');
  assert.equal(firstCustomer.company, 'Acme, Roofing 1');
  const lastCustomer = importedCustomers.find((c) => c.email === 'customer4000@bulk-import-test.example');
  assert.ok(lastCustomer && lastCustomer.city === 'Edmonton' && lastCustomer.name === 'Customer 4000', 'Customer 4000 is wrong');
  const customerIds = new Set(importedCustomers.map((c) => c.id));
  assert.equal(importedJobs.filter((j) => !customerIds.has(String(j.customerId))).length, 0, 'Some imported jobs are not linked to an imported customer');
  const firstJob = importedJobs.find((j) => j.title === 'Roof replacement 1 for Customer 0001');
  assert.ok(firstJob, 'The first job is missing');
  assert.equal(firstJob.customerEmail, 'customer0001@bulk-import-test.example');
  assert.equal(firstJob.customer, 'Customer 0001');
  assert.equal(firstJob.total, 4200.5);
  assert.equal(firstJob.status, 'draft');
  assert.equal(firstJob.createdBy, 'Owner');
  const newlineJob = importedJobs.find((j) => j.title === 'Roof replacement 3 for Customer 0001');
  assert.equal(newlineJob.notes, 'Line one,\nline two', 'A quoted line break was not kept');
  assert.equal(newlineJob.createdAt, '2026-01-15T00:00:00.000Z');
  assert.equal(newlineJob.status, 'complete');
  const givenIdJob = importedJobs.find((j) => j.id === 'IMPJOB-0500');
  assert.ok(givenIdJob, 'A job with a given id did not keep it');
  const audit = (live.audit || []).find((a) => a.action === 'Bulk import finished');
  assert.ok(audit, 'The import wrote no audit line');
  assert.equal(audit.subject, '16000 records');
  assert.match(audit.outcome, /4000 customers added/);
  assert.match(audit.outcome, /12000 jobs added/);
  const docSize = fs.statSync(storeFile).size;
  assert.ok(docSize < 5 * 1024 * 1024, `The office record grew to ${Math.round(docSize / 1024)} KB; rows did not stay out of it`);
  console.log(`the office holds 4,000 imported customers and 12,000 linked jobs; audit line ${audit.ref}`);

  /* ---------- 5. Running the same files again changes nothing ---------- */

  const again = await session.call('POST', '/api/bulk-import/preview', fixture);
  assert.equal(again.status, 200, `Second dry run answered ${again.status}`);
  const ag = again.data.preview;
  assert.equal(ag.summary.customers.create, 0, 'A repeat dry run wanted to add customers again');
  assert.equal(ag.summary.customers.update, 0, 'A repeat dry run wanted to update unchanged customers');
  assert.equal(ag.summary.customers.unchanged, 4000);
  assert.equal(ag.summary.jobs.create, 0, 'A repeat dry run wanted to add jobs again');
  assert.equal(ag.summary.jobs.duplicate, 12000);
  assert.equal(ag.summary.totals.write, 0);
  const againCommit = await session.call('POST', '/api/bulk-import/commit', { ...fixture, token: ag.token });
  assert.equal(againCommit.status, 400, `A repeat commit answered ${againCommit.status}`);
  assert.match(String(againCommit.data.error), /nothing new/i);
  console.log('a second run reports 4,000 unchanged customers and 12,000 duplicate jobs');

  /* ---------- 6. The dry run must match the files and the office ---------- */

  const raceCsv = 'name,email\nRace Customer,race.customer@example.com\n';
  const raceA = await session.call('POST', '/api/bulk-import/preview', { customersCsv: raceCsv });
  assert.equal(raceA.status, 200);
  const raceB = await session.call('POST', '/api/bulk-import/preview', { customersCsv: raceCsv });
  assert.equal(raceB.status, 200);
  const raceCommit = await session.call('POST', '/api/bulk-import/commit', { customersCsv: raceCsv, token: raceB.data.preview.token });
  assert.equal(raceCommit.status, 200, `Second preview commit answered ${raceCommit.status}: ${raceCommit.data.error || ''}`);
  const changedOffice = await session.call('POST', '/api/bulk-import/commit', { customersCsv: raceCsv, token: raceA.data.preview.token });
  assert.equal(changedOffice.status, 409, `A stale office preview answered ${changedOffice.status}`);
  assert.match(String(changedOffice.data.error), /office changed/i);
  const reused = await session.call('POST', '/api/bulk-import/commit', { customersCsv: raceCsv, token: raceB.data.preview.token });
  assert.equal(reused.status, 409, `A reused token answered ${reused.status}`);

  const changeCsv = 'name,email\nFile Change,file.change@example.com\n';
  const filePreview = await session.call('POST', '/api/bulk-import/preview', { customersCsv: changeCsv });
  assert.equal(filePreview.status, 200);
  const changedFiles = await session.call('POST', '/api/bulk-import/commit', {
    customersCsv: `${changeCsv}Second Row,second.row@example.com\n`,
    token: filePreview.data.preview.token,
  });
  assert.equal(changedFiles.status, 409, `Changed files answered ${changedFiles.status}`);
  assert.match(String(changedFiles.data.error), /files changed/i);
  console.log('a token is single-use, and stops when the files or the office changed');

  /* ---------- 7. Mixed file: updates, invalid rows and duplicates ---------- */

  const mixedCustomers = [
    'name,email,phone,address,city,company',
    'Customer 0001 Updated,customer0001@bulk-import-test.example,780-555-9999,99 New Ave,Calgary,',
    'New Person,new.person@example.com,403-555-0100,"5 Oak, Lane",Red Deer,New Co',
    'Bad Email,not-an-email,111,,,',
    'New Person,new.person@example.com,403-555-0100,"5 Oak, Lane",Red Deer,New Co',
    ',noname@example.com,222,,,',
  ].join('\n');
  const mixedJobs = [
    'customer_email,title,address,city,status,total,notes',
    'new.person@example.com,Siding estimate,5 Oak Lane,Red Deer,draft,"2,500.75",First visit',
    'new.person@example.com,Siding estimate,5 Oak Lane,Red Deer,draft,"2,500.75",Duplicate in file',
    'nobody@example.com,Missing customer job,1 Nowhere,Calgary,draft,100,',
    'new.person@example.com,Bad total job,5 Oak Lane,Red Deer,draft,abc,',
    'customer0001@bulk-import-test.example,Existing customer job,99 New Ave,Calgary,Scheduled,1500,Fixed',
  ].join('\n');
  const mixedPreview = await session.call('POST', '/api/bulk-import/preview', { customersCsv: mixedCustomers, jobsCsv: mixedJobs });
  assert.equal(mixedPreview.status, 200, `Mixed dry run answered ${mixedPreview.status}: ${mixedPreview.data.error || ''}`);
  const mx = mixedPreview.data.preview;
  assert.equal(mx.summary.customers.create, 1, `Mixed customers create was ${JSON.stringify(mx.summary.customers)}`);
  assert.equal(mx.summary.customers.update, 1);
  assert.equal(mx.summary.customers.duplicate, 1);
  assert.equal(mx.summary.customers.invalid, 2);
  assert.equal(mx.summary.jobs.create, 2, `Mixed jobs create was ${JSON.stringify(mx.summary.jobs)}`);
  assert.equal(mx.summary.jobs.duplicate, 1);
  assert.equal(mx.summary.jobs.invalid, 2);
  assert.equal(mx.summary.totals.errors, 4);
  assert.equal(mx.issueTotal, 6);
  const issueText = mx.issues.map((one) => `${one.file}:${one.row}:${one.message}`).join('\n');
  assert.match(issueText, /customers:4:.*not a usable email/i);
  assert.match(issueText, /customers:5:.*appears again/i);
  assert.match(issueText, /customers:6:.*Missing customer name/i);
  assert.match(issueText, /jobs:3:.*already in the office or this file/i);
  assert.match(issueText, /jobs:4:.*No customer matches/i);
  assert.match(issueText, /jobs:5:.*not a positive number/i);
  const mixedCommit = await session.call('POST', '/api/bulk-import/commit', { customersCsv: mixedCustomers, jobsCsv: mixedJobs, token: mx.token });
  assert.equal(mixedCommit.status, 200, `Mixed import answered ${mixedCommit.status}: ${mixedCommit.data.error || ''}`);
  const afterMixed = await session.call('GET', '/api/state');
  const mixedLive = afterMixed.data.data;
  const updated = (mixedLive.customers || []).find((c) => c.email === 'customer0001@bulk-import-test.example');
  assert.ok(updated, 'The updated customer disappeared');
  assert.equal(updated.name, 'Customer 0001 Updated');
  assert.equal(updated.phone, '780-555-9999');
  assert.equal(updated.address, '99 New Ave');
  assert.equal(updated.city, 'Calgary');
  assert.equal(updated.company, 'Acme, Roofing 1', 'A blank optional column erased a held value');
  assert.ok(updated.createdAt, 'The update lost the original created date');
  const newPerson = (mixedLive.customers || []).find((c) => c.email === 'new.person@example.com');
  assert.ok(newPerson && newPerson.company === 'New Co' && newPerson.address === '5 Oak, Lane', 'The new mixed customer is wrong');
  assert.equal((mixedLive.customers || []).some((c) => String(c.email || '') === 'noname@example.com'), false);
  const mixedJobsLive = (mixedLive.roofing.workOrders || []).filter((j) => ['Siding estimate', 'Existing customer job', 'Missing customer job', 'Bad total job'].includes(j.title));
  assert.equal(mixedJobsLive.length, 2, `Mixed import wrote ${mixedJobsLive.length} unexpected jobs`);
  assert.ok(mixedJobsLive.some((j) => j.title === 'Siding estimate' && j.total === 2500.75 && j.customerEmail === 'new.person@example.com'));
  assert.ok(mixedJobsLive.some((j) => j.title === 'Existing customer job' && j.customerId === updated.id));
  assert.equal((mixedLive.audit || []).filter((a) => a.action === 'Bulk import finished').length, 3, 'The mixed import did not add its audit line');
  console.log('mixed import updated one customer, added two records, and reported every skipped row');

  /* ---------- 8. The screen: dry run, confirm, refresh, phone fit ---------- */

  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.goto(`${BROWSER_ROOT}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.waitForTimeout(900);
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  const loginAnswer = page.waitForResponse((res) => res.url().endsWith('/api/login') && res.request().method() === 'POST', { timeout: 20_000 });
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const answered = await loginAnswer;
  assert.equal(answered.status(), 200, `Browser sign-in answered ${answered.status()}`);
  let signedIn = false;
  for (let i = 0; i < 40; i += 1) {
    const me = await page.evaluate(async () => (await fetch('/api/me')).json());
    if (me.signedIn) { signedIn = true; break; }
    await sleep(200);
  }
  assert.ok(signedIn, 'Browser sign-in did not open a session');
  await page.waitForFunction(() => location.hash === '#/welcome' || location.hash === '#/crew', null, { timeout: 10_000 }).catch(() => null);
  await page.waitForTimeout(700);
  await page.goto(`${BROWSER_ROOT}#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#bulk-import-card', { timeout: 20_000 });
  await page.evaluate(() => document.querySelector('[data-action="tour-dismiss"]')?.click()).catch(() => null);
  /* Let the first sync and redraw finish so the chosen files are not cleared. */
  await page.waitForTimeout(1000);

  const browserCustomers = 'name,email,phone,address,city,company\nBrowser Customer,browser.person@example.com,780-555-0123,"8 Web, Street",Edmonton,Web Roofing\n';
  const browserJobs = 'customer_email,title,address,city,status,total,notes\nbrowser.person@example.com,Browser job,"8 Web, Street",Edmonton,draft,"900",From the screen\n';
  await page.setInputFiles('#bulk-customers-file', { name: 'customers.csv', mimeType: 'text/csv', buffer: Buffer.from(browserCustomers) });
  await page.setInputFiles('#bulk-jobs-file', { name: 'jobs.csv', mimeType: 'text/csv', buffer: Buffer.from(browserJobs) });
  const previewAnswer = page.waitForResponse((res) => res.url().endsWith('/api/bulk-import/preview') && res.request().method() === 'POST', { timeout: 20_000 });
  await page.locator('#bulk-import-card [data-action="bulk-import-preview"]').click();
  const previewRes = await previewAnswer;
  assert.equal(previewRes.status(), 200, `Screen dry run answered ${previewRes.status()}`);
  await page.waitForSelector('#bulk-import-summary', { timeout: 20_000 });
  await page.waitForFunction(() => /2 records to import/i.test(document.querySelector('#bulk-import-result')?.innerText || ''), null, { timeout: 20_000 }).catch(() => null);
  await page.waitForTimeout(150);
  const resultText = (await page.locator('#bulk-import-result').innerText()).replace(/\s+/g, ' ');
  assert.match(resultText, /Dry run result/i);
  assert.match(resultText, /Nothing written yet/i);
  assert.match(resultText, /2 records to import/i);
  assert.match(resultText, /Browser Customer/, 'The preview does not show a sample customer');
  assert.ok(!(await page.evaluate(async () => (await (await fetch('/api/state')).json()).data.customers.some((c) => c.email === 'browser.person@example.com'))), 'The screen dry run wrote the customer before confirmation');

  const commitAnswer = page.waitForResponse((res) => res.url().endsWith('/api/bulk-import/commit') && res.request().method() === 'POST', { timeout: 30_000 });
  await page.locator('#bulk-import-card [data-action="bulk-import-commit"]').click();
  const commitRes = await commitAnswer;
  assert.equal(commitRes.status(), 200, `Screen import answered ${commitRes.status()}`);
  await page.waitForFunction(() => /Import finished/i.test(document.querySelector('#bulk-import-result')?.innerText || ''), null, { timeout: 20_000 });
  await page.waitForFunction(() => /Browser Customer/.test(document.body.innerText), null, { timeout: 20_000 });
  const committedText = (await page.locator('#bulk-import-result').innerText()).replace(/\s+/g, ' ');
  assert.match(committedText, /2 written/i);
  assert.match(committedText, /Bulk import finished|AUD-/, 'The screen report does not mention the audit line');
  const browserCheck = await (async () => {
    const login = await fetch(`${BROWSER_ROOT}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: PASSWORD }) });
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const state = await (await fetch(`${BROWSER_ROOT}api/state`, { headers: { cookie } })).json();
    return state.data;
  })();
  assert.ok((browserCheck.customers || []).some((c) => c.email === 'browser.person@example.com'), 'The screen import did not save the customer');
  assert.ok((browserCheck.roofing.workOrders || []).some((j) => j.title === 'Browser job' && j.customerEmail === 'browser.person@example.com'), 'The screen import did not save the job');
  console.log('Firefox: the screen runs a dry run, confirms, refreshes the list and keeps the new records');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const over = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(over <= 1, `The data tools page scrolls ${over}px sideways on a phone`);
  await page.goto(`${BROWSER_ROOT}#/change-log`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-change="tb903"]', { timeout: 20_000 });
  const whatsNewText = (await page.locator('[data-change="tb903"]').innerText()).replace(/\s+/g, ' ');
  assert.match(whatsNewText, /Bulk import/i);
  assert.match(whatsNewText, /Bulk import/i);
  assert.equal(pageErrors.length, 0, `The browser reported errors: ${pageErrors.join(' | ')}`);
  console.log('Firefox: the bulk import card fits a phone, and What\'s new shows tb903');

  console.log('bulk import passed: 4,000 customers and 12,000 jobs flowed through a dry run into linked rows');
  if (browser) {
    await browser.close().catch(() => null);
    browser = null;
  }
  stopAll();
} catch (err) {
  try {
    if (fs.existsSync(path.join(DIR, 'server.log'))) console.error('server log tail:\n' + fs.readFileSync(path.join(DIR, 'server.log'), 'utf8').slice(-1200));
  } catch {}
  throw err;
}
