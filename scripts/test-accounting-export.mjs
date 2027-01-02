// Accounting export (D3): one zip for QuickBooks Online or Xero with invoices,
// payments, payroll and a README, built from the live books.
//
//   source scripts/browser-env.sh
//   npm run test:accounting-export
//
// A pass means: an administrator gets a zip in the right program layout with
// the right rows and totals; the date range filters invoices, payments and
// payroll by their own dates; voided pay runs are left out; signed-out people
// and customers are turned away while another administrator may download;
// bad systems and dates are refused; an audit line is written; and the export
// card downloads a zip on desktop and fits a phone with no page errors.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { readZip, zipText } from './read-zip.mjs';

const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'AcctExport2026!';
const DIR = `/tmp/tsf-accounting-export-${process.pid}`;
const PORT = 3172;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const BROWSER_PORT = 3173;
const BROWSER_ROOT = `http://127.0.0.1:${BROWSER_PORT}/`;

const startServer = (port, dataFile, logFile) => {
  const env = {
    ...process.env,
    PORT: String(port),
    TSF_DATA_FILE: dataFile,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    RESEND_API_KEY: '',
  };
  const out = fs.openSync(logFile, 'a');
  const child = spawn(process.execPath, ['server/index.mjs'], { env, stdio: ['ignore', out, out] });
  child.on('exit', () => {
    try { fs.closeSync(out); } catch { /* ignore */ }
  });
  return child;
};

fs.mkdirSync(DIR, { recursive: true });
const server = startServer(PORT, path.join(DIR, 'store.json'), path.join(DIR, 'server.log'));
const browserServer = startServer(BROWSER_PORT, path.join(DIR, 'browser-store.json'), path.join(DIR, 'browser-server.log'));

let browser = null;
const stopAll = () => {
  try { server.kill('SIGTERM'); } catch { /* ignore */ }
  try { browserServer.kill('SIGTERM'); } catch { /* ignore */ }
  try { if (browser) browser.close().catch(() => null); } catch { /* ignore */ }
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch { /* ignore */ }
};
process.on('exit', stopAll);

async function waitReady(root, tries = 80) {
  for (let i = 0; i < tries; i += 1) {
    try {
      if ((await fetch(`${root}api/health`)).ok) return;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error(`Server ${root} did not start.`);
}

async function signIn(root, email = OWNER, password = PASSWORD) {
  const res = await fetch(`${root}api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Sign-in answered ${res.status} for ${email}`);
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
    const text = await out.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { text }; }
    return { status: out.status, data, text, headers: out.headers };
  };
  return { cookie, call };
}

const seedOffice = async (root) => {
  const session = await signIn(root);
  const first = await session.call('GET', '/api/state');
  assert.equal(first.status, 200, `Reading state answered ${first.status}`);
  const data = first.data.data && typeof first.data.data === 'object' ? first.data.data : {};
  data.customers = [
    { id: 'CUS-ACC-1', name: 'Maple, Roofing Customer', email: 'maple@example.com', phone: '403-555-0101', city: 'Calgary' },
    { id: 'CUS-ACC-2', name: 'Second Customer', email: 'second@example.com', phone: '403-555-0102', city: 'Edmonton' },
  ];
  data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
  data.roofing.workOrders = [
    { id: 'WO-ACC-1', customer: 'Maple, Roofing Customer', address: '1 Maple Way', city: 'Calgary', trade: 'roofing', status: 'open', total: 1000 },
    { id: 'WO-ACC-2', customer: 'Second Customer', address: '2 Second St', city: 'Edmonton', trade: 'roofing', status: 'open', total: 2000 },
    { id: 'WO-ACC-3', customer: 'Second Customer', address: '3 Second St', city: 'Edmonton', trade: 'roofing', status: 'open', total: 500 },
    { id: 'WO-ACC-4', customer: 'Maple, Roofing Customer', address: '4 Maple Way', city: 'Calgary', trade: 'roofing', status: 'open', total: 1000 },
  ];
  data.invoices = [
    {
      id: 'INV-ACC-1', number: 'INV-1001', woId: 'WO-ACC-1', customer: 'Maple, Roofing Customer', address: '1 Maple Way',
      description: 'Shingles, 20 squares', amount: 1000, gst: 50, total: 1050, issued: '2026-10-05', due: '2026-11-02',
      status: 'paid', amountPaid: 1050, paidAt: '2026-10-20T15:00:00.000Z', method: 'card',
    },
    {
      id: 'INV-ACC-2', number: 'INV-1002', woId: 'WO-ACC-2', customer: 'Second Customer', address: '2 Second St',
      description: 'Deposit job', amount: 2000, gst: 100, total: 2100, issued: '2026-11-10', due: '2026-12-08',
      status: 'unpaid', depositPct: 25, depositPaidAt: '2026-11-12T10:00:00.000Z', depositAmountPaid: 525,
      depositMethod: 'etransfer', amountPaid: 525,
    },
    {
      id: 'INV-ACC-3', number: 'INV-1003', woId: 'WO-ACC-3', customer: 'Second Customer', address: '3 Second St',
      description: 'Last year job', amount: 500, gst: 25, total: 525, issued: '2025-12-01', due: '2025-12-29',
      status: 'paid', amountPaid: 525, paidAt: '2025-12-15T12:00:00.000Z', method: 'cash',
    },
    {
      id: 'INV-ACC-4', number: 'INV-1004', woId: 'WO-ACC-4', customer: 'Maple, Roofing Customer', address: '4 Maple Way',
      description: 'Repair', amount: 1000, gst: 50, total: 1050, issued: '2026-12-01', due: '2026-12-29',
      status: 'sent', amountPaid: 500,
      payments: [
        { amount: 300, at: '2026-12-03T10:00:00.000Z', method: 'cash' },
        { amount: 200, at: '2026-12-05T11:00:00.000Z', method: 'cheque' },
      ],
    },
  ];
  data.payroll = {
    ...(data.payroll && typeof data.payroll === 'object' ? data.payroll : {}),
    employees: [],
    employer: {},
    runs: [
      {
        id: 'PAY-20261030-AAA', periodStart: '2026-10-16', periodEnd: '2026-10-31', payDate: '2026-10-30', year: 2026, periods: 26,
        lines: [
          { employeeId: 'EMP-1', name: 'Alice Doe', gross: 2000, cpp: 95, cpp2: 10, ei: 32, federalTax: 180, albertaTax: 90, net: 1593, employerCpp: 95, employerCpp2: 10, employerEi: 44.8 },
          { employeeId: 'EMP-2', name: 'Bob Smith', gross: 1500, cpp: 70, cpp2: 5, ei: 24, federalTax: 120, albertaTax: 60, net: 1221, employerCpp: 70, employerCpp2: 5, employerEi: 33.6 },
        ],
        totals: { gross: 3500, cpp: 165, cpp2: 15, ei: 56, federalTax: 300, albertaTax: 150, net: 2814, employerCpp: 165, employerCpp2: 15, employerEi: 78.4 },
      },
      {
        id: 'PAY-20261015-VOID', periodStart: '2026-10-01', periodEnd: '2026-10-15', payDate: '2026-10-15', year: 2026, periods: 26, voided: true,
        lines: [{ employeeId: 'EMP-1', name: 'Alice Doe', gross: 999, cpp: 0, cpp2: 0, ei: 0, federalTax: 0, albertaTax: 0, net: 999, employerCpp: 0, employerCpp2: 0, employerEi: 0 }],
        totals: { gross: 999, net: 999 },
      },
      {
        id: 'PAY-20251219-OLD', periodStart: '2025-12-01', periodEnd: '2025-12-15', payDate: '2025-12-19', year: 2025, periods: 26,
        lines: [{ employeeId: 'EMP-9', name: 'Old Timer', gross: 1800, cpp: 80, cpp2: 0, ei: 30, federalTax: 150, albertaTax: 70, net: 1470, employerCpp: 80, employerCpp2: 0, employerEi: 42 }],
        totals: { gross: 1800, net: 1470 },
      },
    ],
  };
  const saved = await session.call('PUT', '/api/state', { baseRev: first.data.rev || 0, data });
  assert.equal(saved.status, 200, `Seed save answered ${saved.status}: ${saved.data.error || ''}`);
  return session;
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const pushRow = () => {
    row.push(cell);
    cell = '';
    if (row.length > 1 || row[0] !== '') rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') pushRow();
    else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) pushRow();
  return rows;
}

const table = (text) => {
  const rows = parseCsv(text);
  const header = rows.shift() || [];
  assert.ok(header.length, 'The CSV file has no header row');
  return { header, rows: rows.map((cells) => Object.fromEntries(header.map((name, at) => [name, cells[at] ?? '']))) };
};

const unzip = async (res) => {
  assert.equal(res.status, 200, `Export answered ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04], 'The export does not start like a zip');
  const zip = readZip(bytes);
  const names = [...zip.files.keys()];
  const readmeName = names.find((name) => name.endsWith('/README.txt'));
  assert.ok(readmeName, `The zip has no README: ${names.join(', ')}`);
  const folder = readmeName.slice(0, -'README.txt'.length);
  const textOf = (name) => zipText(zip, `${folder}${name}`);
  return { zip, names, folder, textOf };
};

try {
  await Promise.all([waitReady(LOCAL), waitReady(BROWSER_ROOT)]);
  const session = await seedOffice(LOCAL);
  await seedOffice(BROWSER_ROOT);

  /* ---------- 1. Refusals and input checks ---------- */

  const anon = await fetch(`${LOCAL}api/export/accounting?system=quickbooks`);
  assert.equal(anon.status, 403, `A signed-out accounting export was answered ${anon.status}`);

  const signup = await fetch(`${LOCAL}api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Export Test Customer', email: 'export.test.customer@example.com', password: 'CustomerPass2026!', phone: '403-555-0199' }),
  });
  assert.equal(signup.status, 201, `Customer sign-up answered ${signup.status}`);
  const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  const customerCall = await session.call('GET', '/api/export/accounting?system=quickbooks', undefined, customerCookie);
  assert.equal(customerCall.status, 403, `A customer accounting export was answered ${customerCall.status}`);

  const madeAdmin = await session.call('POST', '/api/staff/login', { email: 'second.admin@example.com', name: 'Second Admin', password: 'SecondAdmin2026!', role: 'admin' });
  assert.ok([200, 201].includes(madeAdmin.status), `Making a second administrator answered ${madeAdmin.status}`);
  const secondAdmin = await signIn(LOCAL, 'second.admin@example.com', 'SecondAdmin2026!');
  const secondAnswer = await fetch(`${LOCAL}api/export/accounting?system=xero`, { headers: { cookie: secondAdmin.cookie } });
  assert.equal(secondAnswer.status, 200, `A second administrator export was answered ${secondAnswer.status}`);
  await secondAnswer.arrayBuffer();

  for (const [query, why] of [
    ['system=wave', 'an unknown program'],
    ['', 'no program'],
    ['system=quickbooks&from=2026-02-31', 'an impossible start date'],
    ['system=quickbooks&from=2026-12-31&to=2026-01-01', 'an end date before the start'],
  ]) {
    const bad = await session.call('GET', `/api/export/accounting?${query}`);
    assert.equal(bad.status, 400, `${why} was answered ${bad.status}`);
    assert.ok(bad.data && bad.data.error, `${why} gave no plain error`);
  }
  console.log('signed-out and customer calls are refused; a second administrator may export; bad programs and dates are refused');

  /* ---------- 2. QuickBooks Online layout and values ---------- */

  const qbRes = await fetch(`${LOCAL}api/export/accounting?system=quickbooks&from=2026-01-01&to=2026-12-31`, { headers: { cookie: session.cookie } });
  const qb = await unzip(qbRes);
  assert.match(qb.folder, /^tiger-striped-quickbooks-\d{4}-\d{2}-\d{2}\/$/, `Unexpected QuickBooks folder: ${qb.folder}`);
  const qbDisposition = qbRes.headers.get('content-disposition') || '';
  assert.match(qbDisposition, /attachment; filename="tiger-striped-quickbooks-\d{4}-\d{2}-\d{2}\.zip"/, `QuickBooks filename is wrong: ${qbDisposition}`);
  assert.equal(qbRes.headers.get('cache-control') || '', 'no-store');
  assert.equal(qbRes.headers.get('x-tiger-system'), 'quickbooks');
  const qbCounts = JSON.parse(qbRes.headers.get('x-tiger-counts') || '{}');
  assert.deepEqual(qbCounts, { invoices: 3, payments: 4, payroll: 2, runs: 1 }, `QuickBooks counts were ${JSON.stringify(qbCounts)}`);
  for (const name of ['README.txt', 'invoices.csv', 'payments.csv', 'payroll.csv']) {
    assert.ok(qb.names.includes(`${qb.folder}${name}`), `QuickBooks zip is missing ${name}`);
  }
  const qbReadme = qb.textOf('README.txt');
  assert.match(qbReadme, /QuickBooks Online/);
  assert.match(qbReadme, /Period: 2026-01-01 to 2026-12-31/);
  assert.match(qbReadme, /3 invoices/);
  assert.match(qbReadme, /4 customer payments/);
  assert.match(qbReadme, /2 payroll lines from 1 pay run/);
  assert.match(qbReadme, /Undeposited Funds/);
  assert.match(qbReadme, /Services/);

  const qbInvoices = table(qb.textOf('invoices.csv'));
  assert.equal(qbInvoices.header.length, 26, `QuickBooks invoice header has ${qbInvoices.header.length} columns`);
  assert.ok(qbInvoices.header.includes('Invoice No.'));
  assert.ok(qbInvoices.header.includes('Item Rate'));
  assert.ok(qbInvoices.header.includes('Tax Amount'));
  assert.ok(qbInvoices.header.includes('Customer Email'));
  assert.equal(qbInvoices.rows.length, 3, `QuickBooks invoices had ${qbInvoices.rows.length} rows`);
  const qbInv1 = qbInvoices.rows.find((row) => row['Invoice No.'] === 'INV-1001');
  const qbInv2 = qbInvoices.rows.find((row) => row['Invoice No.'] === 'INV-1002');
  const qbInv4 = qbInvoices.rows.find((row) => row['Invoice No.'] === 'INV-1004');
  assert.ok(qbInv1 && qbInv2 && qbInv4, 'A QuickBooks invoice row is missing');
  assert.equal(qbInvoices.rows.some((row) => row['Invoice No.'] === 'INV-1003'), false, 'Last year invoice leaked into the 2026 QuickBooks export');
  assert.equal(qbInv1.Customer, 'Maple, Roofing Customer', 'A customer name with a comma was not quoted and read back');
  assert.equal(qbInv1['Invoice Date'], '2026-10-05');
  assert.equal(qbInv1['Due Date'], '2026-11-02');
  assert.equal(qbInv1['Item Rate'], '1000.00');
  assert.equal(qbInv1['Item Amount'], '1000.00');
  assert.equal(qbInv1.Taxable, 'Y');
  assert.equal(qbInv1['Tax Rate'], 'GST');
  assert.equal(qbInv1['Tax Amount'], '50.00');
  assert.equal(qbInv1['Item(Product/Service)'], 'Services');
  assert.equal(qbInv1['Customer Email'], 'maple@example.com');
  assert.equal(qbInv2['Tax Amount'], '100.00', 'The deposit invoice GST is wrong');
  assert.equal(qbInv4['Tax Amount'], '50.00');

  const qbPayments = table(qb.textOf('payments.csv'));
  assert.deepEqual(qbPayments.header, ['Payment Date', 'Payment Method', 'Reference Number', 'Customer', 'Amount', 'Deposit To', 'Memo', 'Invoice No.']);
  assert.equal(qbPayments.rows.length, 4, `QuickBooks payments had ${qbPayments.rows.length} rows`);
  const qbPay = (invoice, date) => qbPayments.rows.find((row) => row['Invoice No.'] === invoice && row['Payment Date'] === date);
  const qbPay1 = qbPay('INV-1001', '2026-10-20');
  const qbPay2 = qbPay('INV-1002', '2026-11-12');
  const qbPay4a = qbPay('INV-1004', '2026-12-03');
  const qbPay4b = qbPay('INV-1004', '2026-12-05');
  assert.ok(qbPay1 && qbPay2 && qbPay4a && qbPay4b, 'A QuickBooks payment row is missing');
  assert.equal(qbPayments.rows.some((row) => row['Invoice No.'] === 'INV-1003'), false, 'Last year payment leaked into the 2026 QuickBooks export');
  assert.equal(qbPay1.Amount, '1050.00', 'The paid invoice receipt is not the full amount incl GST');
  assert.equal(qbPay1['Payment Method'], 'Credit Card');
  assert.equal(qbPay1['Deposit To'], 'Undeposited Funds');
  assert.equal(qbPay1['Reference Number'], 'INV-1001');
  assert.equal(qbPay2.Amount, '525.00');
  assert.equal(qbPay2['Payment Method'], 'Bank Transfer');
  assert.equal(qbPay4a.Amount, '300.00');
  assert.equal(qbPay4a['Payment Method'], 'Cash');
  assert.equal(qbPay4b.Amount, '200.00');
  assert.equal(qbPay4b['Payment Method'], 'Cheque');

  const qbPayroll = table(qb.textOf('payroll.csv'));
  assert.deepEqual(qbPayroll.header, ['Pay Run', 'Pay Date', 'Period Start', 'Period End', 'Employee', 'Gross Pay', 'CPP', 'CPP2', 'EI', 'Federal Tax', 'Alberta Tax', 'Net Pay', 'Employer CPP', 'Employer CPP2', 'Employer EI']);
  assert.deepEqual(qbPayroll.rows.map((row) => row.Employee), ['Alice Doe', 'Bob Smith'], 'QuickBooks payroll rows or sorting are wrong');
  const alice = qbPayroll.rows[0];
  assert.equal(alice['Pay Run'], 'PAY-20261030-AAA');
  assert.equal(alice['Pay Date'], '2026-10-30');
  assert.equal(alice['Period Start'], '2026-10-16');
  assert.equal(alice['Period End'], '2026-10-31');
  assert.equal(alice['Gross Pay'], '2000.00');
  assert.equal(alice.CPP, '95.00');
  assert.equal(alice.CPP2, '10.00');
  assert.equal(alice.EI, '32.00');
  assert.equal(alice['Federal Tax'], '180.00');
  assert.equal(alice['Alberta Tax'], '90.00');
  assert.equal(alice['Net Pay'], '1593.00');
  assert.equal(alice['Employer CPP'], '95.00');
  assert.equal(alice['Employer CPP2'], '10.00');
  assert.equal(alice['Employer EI'], '44.80');
  assert.equal(qbPayroll.rows.some((row) => row.Employee === 'Old Timer'), false, 'A 2025 pay run leaked into the 2026 payroll');
  assert.equal(qbPayroll.rows.some((row) => /Alice Doe/.test(row.Employee) && row['Gross Pay'] === '999.00'), false, 'A voided pay run was exported');
  console.log('QuickBooks zip: 3 invoices, 4 receipts, 2 payroll lines in the right columns; voided and out-of-range rows left out');

  /* ---------- 3. Xero layout and values ---------- */

  const xeroRes = await fetch(`${LOCAL}api/export/accounting?system=xero&from=2026-01-01&to=2026-12-31`, { headers: { cookie: session.cookie } });
  const xero = await unzip(xeroRes);
  assert.match(xero.folder, /^tiger-striped-xero-\d{4}-\d{2}-\d{2}\/$/, `Unexpected Xero folder: ${xero.folder}`);
  assert.match(xeroRes.headers.get('content-disposition') || '', /attachment; filename="tiger-striped-xero-\d{4}-\d{2}-\d{2}\.zip"/);
  assert.equal(xeroRes.headers.get('x-tiger-system'), 'xero');
  assert.deepEqual(JSON.parse(xeroRes.headers.get('x-tiger-counts') || '{}'), { invoices: 3, payments: 4, payroll: 2, runs: 1 });
  const xeroReadme = xero.textOf('README.txt');
  assert.match(xeroReadme, /Program: Xero/);
  assert.match(xeroReadme, /account code 200/);
  assert.match(xeroReadme, /GSTON/);

  const xeroInvoices = table(xero.textOf('invoices.csv'));
  assert.deepEqual(xeroInvoices.header, ['ContactName', 'InvoiceNumber', 'Reference', 'InvoiceDate', 'DueDate', 'Description', 'Quantity', 'UnitAmount', 'AccountCode', 'TaxType', 'Discount', 'DiscountAccountCode', 'Status', 'LineAmount']);
  assert.equal(xeroInvoices.rows.length, 3);
  const xeroInv1 = xeroInvoices.rows.find((row) => row.InvoiceNumber === 'INV-1001');
  assert.ok(xeroInv1, 'INV-1001 is missing from the Xero invoice file');
  assert.equal(xeroInv1.ContactName, 'Maple, Roofing Customer');
  assert.equal(xeroInv1.InvoiceDate, '2026-10-05');
  assert.equal(xeroInv1.DueDate, '2026-11-02');
  assert.equal(xeroInv1.Description, 'Shingles, 20 squares');
  assert.equal(xeroInv1.Quantity, '1');
  assert.equal(xeroInv1.UnitAmount, '1000.00');
  assert.equal(xeroInv1.AccountCode, '200');
  assert.equal(xeroInv1.TaxType, 'GSTON');
  assert.equal(xeroInv1.Status, 'AUTHORISED');
  assert.equal(xeroInv1.LineAmount, '1000.00');

  const xeroPayments = table(xero.textOf('payments.csv'));
  assert.deepEqual(xeroPayments.header, ['Date', 'Amount', 'Payee', 'Description', 'Reference']);
  assert.equal(xeroPayments.rows.length, 4);
  const xeroPay1 = xeroPayments.rows.find((row) => row.Reference === 'INV-1001' && row.Date === '2026-10-20');
  assert.ok(xeroPay1, 'The INV-1001 Xero receipt is missing');
  assert.equal(xeroPay1.Amount, '1050.00');
  assert.equal(xeroPay1.Payee, 'Maple, Roofing Customer');
  assert.match(xeroPay1.Description, /Invoice INV-1001/);
  assert.match(xeroPay1.Description, /Credit Card/);

  const xeroPayroll = table(xero.textOf('payroll.csv'));
  assert.deepEqual(xeroPayroll.header, qbPayroll.header);
  assert.equal(xeroPayroll.rows.length, 2);
  assert.deepEqual(xeroPayroll.rows.map((row) => row.Employee), ['Alice Doe', 'Bob Smith']);
  console.log('Xero zip: sales invoice columns, bank statement receipts and the payroll register are right');

  /* ---------- 4. Open dates, narrow range, and the audit trail ---------- */

  const allRes = await fetch(`${LOCAL}api/export/accounting?system=xero`, { headers: { cookie: session.cookie } });
  const all = await unzip(allRes);
  assert.deepEqual(JSON.parse(allRes.headers.get('x-tiger-counts') || '{}'), { invoices: 4, payments: 5, payroll: 3, runs: 2 });
  assert.match(all.textOf('README.txt'), /Period: All dates/);
  const allInvoices = table(all.textOf('invoices.csv'));
  assert.ok(allInvoices.rows.some((row) => row.InvoiceNumber === 'INV-1003'), 'The open-date export is missing last year\'s invoice');
  const allPayroll = table(all.textOf('payroll.csv'));
  assert.ok(allPayroll.rows.some((row) => row.Employee === 'Old Timer'), 'The open-date export is missing last year\'s payroll');

  const narrowRes = await fetch(`${LOCAL}api/export/accounting?system=quickbooks&from=2026-12-01&to=2026-12-31`, { headers: { cookie: session.cookie } });
  const narrow = await unzip(narrowRes);
  assert.deepEqual(JSON.parse(narrowRes.headers.get('x-tiger-counts') || '{}'), { invoices: 1, payments: 2, payroll: 0, runs: 0 });
  assert.equal(table(narrow.textOf('invoices.csv')).rows.length, 1);
  assert.equal(table(narrow.textOf('payments.csv')).rows.length, 2);
  const emptyPayroll = table(narrow.textOf('payroll.csv'));
  assert.equal(emptyPayroll.rows.length, 0);
  assert.match(narrow.textOf('README.txt'), /0 payroll lines from 0 pay runs/);

  const trail = await session.call('GET', '/api/audit/trail');
  assert.equal(trail.status, 200, `Reading the audit trail answered ${trail.status}`);
  assert.match(trail.text, /Accounting export downloaded/);
  assert.match(trail.text, /QuickBooks Online/);
  assert.match(trail.text, /3 invoices, 4 payments, 2 payroll lines/);
  console.log('open dates and narrow ranges filter each list by its own date; audit trail holds the export line');

  /* ---------- 5. The Accounting screen on desktop and phone ---------- */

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
  assert.equal((await loginAnswer).status(), 200, 'Browser sign-in failed');
  let signedIn = false;
  for (let i = 0; i < 40; i += 1) {
    const me = await page.evaluate(async () => (await fetch('/api/me')).json());
    if (me.signedIn) { signedIn = true; break; }
    await sleep(200);
  }
  assert.ok(signedIn, 'Browser sign-in did not open a session');

  await page.goto(`${BROWSER_ROOT}#/accounting/exports`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#acct-accounting-export', { timeout: 20_000 });
  const formText = await page.locator('#acct-accounting-export').innerText();
  assert.match(formText, /QuickBooks or Xero/i);
  const systems = await page.locator('#acct-export-system option').allTextContents();
  assert.deepEqual(systems, ['QuickBooks Online', 'Xero'], `The program choices are ${systems.join(', ')}`);
  assert.equal(await page.locator('#acct-export-system').inputValue(), 'quickbooks');

  const qbDownload = page.waitForEvent('download', { timeout: 30_000 });
  await page.locator('[data-action="acct-export-accounting"]').click();
  const qbFile = await qbDownload;
  assert.match(qbFile.suggestedFilename(), /^tiger-striped-quickbooks-\d{4}-\d{2}-\d{2}\.zip$/, `Browser downloaded ${qbFile.suggestedFilename()}`);
  const qbPath = await qbFile.path();
  assert.ok(qbPath, 'The browser download left no file to check');
  const browserZip = readZip(new Uint8Array(fs.readFileSync(qbPath)));
  const browserNames = [...browserZip.files.keys()];
  assert.ok(browserNames.some((name) => /^tiger-striped-quickbooks-\d{4}-\d{2}-\d{2}\/invoices\.csv$/.test(name)), `The browser zip is missing its invoice file: ${browserNames.join(', ')}`);
  await page.waitForFunction(() => /QuickBooks Online export downloaded/i.test(document.body.innerText), null, { timeout: 10_000 });

  await page.selectOption('#acct-export-system', 'xero');
  await page.fill('#acct-export-from', '2026-01-01');
  await page.fill('#acct-export-to', '2026-12-31');
  const xeroDownload = page.waitForEvent('download', { timeout: 30_000 });
  await page.locator('[data-action="acct-export-accounting"]').click();
  const xeroFile = await xeroDownload;
  assert.match(xeroFile.suggestedFilename(), /^tiger-striped-xero-\d{4}-\d{2}-\d{2}\.zip$/, `Browser downloaded ${xeroFile.suggestedFilename()}`);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const over = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(over <= 1, `The Accounting exports page scrolls ${over}px sideways on a phone`);
  const cardBox = await page.locator('#acct-accounting-export').boundingBox();
  assert.ok(cardBox && cardBox.x >= 0 && cardBox.x + cardBox.width <= 391, 'The export card runs past the phone edge');

  await page.goto(`${BROWSER_ROOT}#/change-log`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-change="tb905"]', { timeout: 20_000 });
  const changeText = (await page.locator('[data-change="tb905"]').innerText()).replace(/\s+/g, ' ');
  assert.match(changeText, /Accounting export/i);
  assert.equal(pageErrors.length, 0, `The browser reported errors: ${pageErrors.join(' | ')}`);
  console.log('Firefox: the Accounting exports card downloaded QuickBooks and Xero zips, fits a phone, and the change log lists tb905');

  console.log('accounting export passed: QuickBooks Online and Xero zips carry invoices, payments and payroll with the right dates, counts, refusals and audit line');
  if (browser) {
    await browser.close().catch(() => null);
    browser = null;
  }
  stopAll();
} catch (err) {
  try {
    if (fs.existsSync(path.join(DIR, 'server.log'))) console.error('server log tail:\n' + fs.readFileSync(path.join(DIR, 'server.log'), 'utf8').slice(-1200));
    if (fs.existsSync(path.join(DIR, 'browser-server.log'))) console.error('browser server log tail:\n' + fs.readFileSync(path.join(DIR, 'browser-server.log'), 'utf8').slice(-800));
  } catch { /* ignore */ }
  throw err;
}
