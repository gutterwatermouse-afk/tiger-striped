// Invoice approvals (D5): an invoice over the owner's limit needs the owner's
// yes before the office issues it.
//
//   source scripts/browser-env.sh
//   npm run test:approvals
//
// A pass means: refusals and permissions are right; the rule limits hold; a new
// invoice over the limit and an invoice raised over the limit are held back
// with a pending request; an approved invoice goes through; a changed total
// needs a new yes; small, at-limit and unchanged older invoices go through; a
// device save cannot approve or switch the rule off; audit lines are written;
// the Approvals screen approves, rejects and saves the rule in Firefox on
// desktop and phone; and What's new shows tb907.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'Approval2026!';
const DIR = `/tmp/tsf-approvals-${process.pid}`;
const PORT = 3188;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const BROWSER_PORT = 3189;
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

const jobOf = (id, address) => ({
  id,
  customer: 'Maple Approved',
  customerEmail: 'maple.ap@example.com',
  customerPhone: '403-555-0121',
  address,
  city: 'Calgary',
  postal: 'T2P 1A1',
  trade: 'roofing',
  status: 'open',
  title: 'Roof replacement',
  total: 1000,
});

const seedOffice = async (root) => {
  const session = await signIn(root);
  const first = await session.call('GET', '/api/state');
  assert.equal(first.status, 200, `Reading state answered ${first.status}`);
  const data = first.data.data && typeof first.data.data === 'object' ? first.data.data : {};
  data.cleanSlate = true;
  data.resetEpoch = '2026-11-21-zero-4';
  data.version = 15;
  data.customers = [
    { id: 'CUS-AP-1', name: 'Maple Approved', email: 'maple.ap@example.com', phone: '403-555-0121', address: '10 Maple Way', city: 'Calgary', postal: 'T2P 1A1' },
  ];
  data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
  data.roofing.workOrders = [
    jobOf('WO-AP-1', '10 Maple Way'),
    jobOf('WO-AP-2', '20 Small St'),
    jobOf('WO-AP-3', '30 Limit Rd'),
  ];
  data.roofing.documents = [];
  data.invoices = [];
  const saved = await session.call('PUT', '/api/state', { baseRev: first.data.rev || 0, data });
  assert.equal(saved.status, 200, `Seed save answered ${saved.status}: ${saved.data.error || ''}`);
  return session;
};

const getState = async (session, root = LOCAL) => {
  const res = await session.call('GET', '/api/state');
  assert.equal(res.status, 200, `Reading state answered ${res.status}`);
  return res.data;
};

const waitState = async (session, check, why, root = LOCAL) => {
  for (let i = 0; i < 40; i += 1) {
    const state = await getState(session, root);
    if (check(state.data)) return state.data;
    await sleep(200);
  }
  throw new Error(`The office state did not show ${why}`);
};

const putState = async (session, mutate) => {
  const current = await getState(session);
  const data = current.data;
  mutate(data);
  const res = await session.call('PUT', '/api/state', { baseRev: current.rev || 0, data });
  assert.equal(res.status, 200, `State save answered ${res.status}: ${res.data?.error || ''}`);
  return res.data;
};

const approvalsFrom = async (session, root = LOCAL) => {
  const res = await session.call('GET', '/api/approvals');
  assert.equal(res.status, 200, `Reading invoice approvals answered ${res.status}`);
  assert.equal(res.data.ok, true);
  return res.data;
};

/* An invoice whose total including GST is the number given. */
const invoiceAt = (id, woId, address, totalIncl) => {
  const amount = Math.round((totalIncl / 1.05) * 100) / 100;
  const gst = Math.round((totalIncl - amount) * 100) / 100;
  return {
    id,
    woId,
    customer: 'Maple Approved',
    address,
    city: 'Calgary',
    description: 'Roof replacement',
    amount,
    gst,
    total: totalIncl,
    issued: '2026-12-30',
    due: '2027-01-27',
    status: 'unpaid',
    createdBy: 'Sales Approvals',
  };
};

const invoiceDocOf = (id) => ({
  id: `INVOICE-${id}`,
  kind: 'invoice',
  name: `${id} — customer invoice`,
  fileName: `${id}-invoice.txt`,
  mime: 'text/plain',
  typeLabel: 'Customer invoice',
  woId: 'WO-AP-1',
  job: '10 Maple Way, Calgary',
  customer: 'Maple Approved',
  by: 'Sales Approvals',
  at: '2026-12-30T10:00:00.000Z',
  status: 'Unpaid',
});

const addInvoice = (data, invoice, withDoc = true) => {
  data.invoices = Array.isArray(data.invoices) ? data.invoices : [];
  data.invoices.unshift(invoice);
  if (withDoc) {
    data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
    data.roofing.documents = Array.isArray(data.roofing.documents) ? data.roofing.documents : [];
    data.roofing.documents.unshift(invoiceDocOf(invoice.id));
  }
};

const heldIds = (res) => (Array.isArray(res && res.heldInvoices) ? res.heldInvoices : []).map((one) => String(one.id));

try {
  await waitReady(LOCAL);
  await waitReady(BROWSER_ROOT);
  const session = await seedOffice(LOCAL);

  /* ---------- 1. Permissions and refusals ---------- */

  const anonGet = await fetch(`${LOCAL}api/approvals`);
  assert.equal(anonGet.status, 401, `A signed-out read was answered ${anonGet.status}`);
  const anonPost = await fetch(`${LOCAL}api/approvals`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'rule', enabled: true, threshold: 5000 }),
  });
  assert.equal(anonPost.status, 401, `A signed-out write was answered ${anonPost.status}`);

  const signup = await fetch(`${LOCAL}api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Approval Customer', email: 'ap.customer@example.com', password: 'CustomerPass2026!', phone: '403-555-0199' }),
  });
  assert.equal(signup.status, 201, `Customer sign-up answered ${signup.status}`);
  const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  const custGet = await session.call('GET', '/api/approvals', undefined, customerCookie);
  assert.equal(custGet.status, 403, `A customer read was answered ${custGet.status}`);
  const custPost = await session.call('POST', '/api/approvals', { action: 'rule', enabled: true, threshold: 5000 }, customerCookie);
  assert.equal(custPost.status, 403, `A customer write was answered ${custPost.status}`);

  const madeSales = await session.call('POST', '/api/staff/login', { email: 'sales.ap@example.com', name: 'Sales Approval', password: 'SalesApproval2026!', role: 'sales' });
  assert.ok([200, 201].includes(madeSales.status), `Making a sales account answered ${madeSales.status}`);
  const sales = await signIn(LOCAL, 'sales.ap@example.com', 'SalesApproval2026!');
  const salesGet = await sales.call('GET', '/api/approvals');
  assert.equal(salesGet.status, 200, `A sales read was answered ${salesGet.status}`);
  assert.deepEqual(salesGet.data.rule, { enabled: false, threshold: 5000 }, 'The default rule is not off at $5,000');
  assert.deepEqual(salesGet.data.items, [], 'The default approval list is not empty');
  const salesRule = await sales.call('POST', '/api/approvals', { action: 'rule', enabled: true, threshold: 5000 });
  assert.equal(salesRule.status, 403, `A sales rule change was answered ${salesRule.status}`);
  const salesApprove = await sales.call('POST', '/api/approvals', { action: 'approve', id: 'AP-000000' });
  assert.equal(salesApprove.status, 403, `A sales approval was answered ${salesApprove.status}`);

  const madeAdmin = await session.call('POST', '/api/staff/login', { email: 'second.approver@example.com', name: 'Second Approver', password: 'SecondApprover2026!', role: 'admin' });
  assert.ok([200, 201].includes(madeAdmin.status), `Making a second administrator answered ${madeAdmin.status}`);
  const secondAdmin = await signIn(LOCAL, 'second.approver@example.com', 'SecondApprover2026!');
  const secondGet = await secondAdmin.call('GET', '/api/approvals');
  assert.equal(secondGet.status, 200, `A second administrator read was answered ${secondGet.status}`);
  console.log('permissions: signed-out, customer and sales decide calls are refused; sales and a second administrator may read');

  /* ---------- 2. Rule validation and the audit line ---------- */

  const badRule = [
    [{ action: 'rule', enabled: true, threshold: 50 }, 'a limit under $100'],
    [{ action: 'rule', enabled: true, threshold: 600000 }, 'a limit over $500,000'],
    [{ action: 'rule', enabled: true, threshold: 'lots' }, 'a limit that is not a number'],
    [{ action: 'delete' }, 'an unknown action'],
    [{ action: 'approve', id: 'AP-000000' }, 'an unknown approval request'],
  ];
  for (const [payload, why] of badRule) {
    const res = await session.call('POST', '/api/approvals', payload);
    assert.equal(res.status, 400, `${why} was answered ${res.status}`);
    assert.ok(res.data && res.data.error, `${why} gave no plain error`);
  }
  const sameRule = await session.call('POST', '/api/approvals', { action: 'rule', enabled: false, threshold: 5000 });
  assert.equal(sameRule.status, 200);
  assert.equal(sameRule.data.changed, false, 'Saving the same rule reported a change');
  const ruleOn = await session.call('POST', '/api/approvals', { action: 'rule', enabled: true, threshold: 5000 });
  assert.equal(ruleOn.status, 200, `Turning the rule on answered ${ruleOn.status}: ${ruleOn.data?.error || ''}`);
  assert.equal(ruleOn.data.changed, true);
  assert.deepEqual(ruleOn.data.rule, { enabled: true, threshold: 5000 });
  assert.ok(ruleOn.data.audit, 'Turning the rule on wrote no audit line');
  const ruleAgain = await session.call('POST', '/api/approvals', { action: 'rule', enabled: true, threshold: 5000 });
  assert.equal(ruleAgain.data.changed, false, 'Saving the same rule twice reported a change');
  const onState = await waitState(session, (data) => Boolean(data && data.audit && data.audit.some((line) => line && line.action === 'Invoice approval rule changed')), 'the rule change audit line');
  assert.equal(onState.approvals.rule.enabled, true, 'The rule is not on in the office record');
  assert.equal(onState.approvals.rule.threshold, 5000, 'The limit is not $5,000 in the office record');
  console.log('rule: bad limits and bad actions are refused; the rule turns on at $5,000 with an audit line; an unchanged save reports no change');

  /* ---------- 3. A device save cannot change the rule or approve an invoice ---------- */

  const forged = await putState(sales, (data) => {
    data.approvals = {
      rule: { enabled: false, threshold: 5000 },
      items: [{ id: 'AP-FORGED', invoiceId: 'INV-2026-1', total: 6000, status: 'approved', decidedBy: 'Forged' }],
    };
  });
  assert.ok(forged.ok, 'The sales save with a forged approval was not accepted as a normal save');
  const afterForge = await approvalsFrom(sales);
  assert.deepEqual(afterForge.rule, { enabled: true, threshold: 5000 }, 'A device save switched the rule off');
  assert.deepEqual(afterForge.items, [], 'A device save added an approval');
  console.log('device save: a forged rule and approval are left out; the office keeps its own rule');

  /* ---------- 4. A new invoice over the limit is held for the owner's yes ---------- */

  const salesOver = await putState(sales, (data) => {
    addInvoice(data, invoiceAt('INV-2026-1', 'WO-AP-1', '10 Maple Way', 6000));
  });
  assert.deepEqual(heldIds(salesOver), ['INV-2026-1'], `A $6,000 invoice was not held: ${JSON.stringify(salesOver.heldInvoices || null)}`);
  const overState = await waitState(session, (data) => {
    const held = (data.invoices || []).find((inv) => inv && inv.id === 'INV-2026-1');
    const docs = (data.roofing && data.roofing.documents) || [];
    return !held && !docs.some((doc) => doc && doc.id === 'INVOICE-INV-2026-1');
  }, 'the held invoice and its sheet left out of the office');
  assert.ok(!(overState.invoices || []).some((inv) => inv && inv.id === 'INV-2026-1'), 'The held invoice reached the office');
  let list = await approvalsFrom(sales);
  assert.equal(list.items.length, 1, `Expected one pending request, got ${list.items.length}`);
  let pending = list.items[0];
  assert.match(pending.id, /^AP-[A-F0-9]{6}$/, `Unexpected approval id ${pending.id}`);
  assert.equal(pending.invoiceId, 'INV-2026-1');
  assert.equal(pending.status, 'pending');
  assert.equal(pending.total, 6000);
  assert.equal(pending.woId, 'WO-AP-1');
  assert.equal(pending.customer, 'Maple Approved');
  assert.equal(pending.requestedBy, 'sales.ap@example.com');

  const salesOverAgain = await putState(sales, (data) => {
    addInvoice(data, invoiceAt('INV-2026-1', 'WO-AP-1', '10 Maple Way', 6000));
  });
  assert.deepEqual(heldIds(salesOverAgain), ['INV-2026-1'], 'Saving the same held invoice again was not held');
  list = await approvalsFrom(session);
  assert.equal(list.items.length, 1, 'Saving the same held invoice again made a second request');

  const adminOver = await putState(session, (data) => {
    addInvoice(data, invoiceAt('INV-2026-1', 'WO-AP-1', '10 Maple Way', 6000));
  });
  assert.deepEqual(heldIds(adminOver), ['INV-2026-1'], 'An administrator save with no approval was not held');

  const salesApproveNow = await sales.call('POST', '/api/approvals', { action: 'approve', id: pending.id });
  assert.equal(salesApproveNow.status, 403, `A sales approval of a pending invoice was answered ${salesApproveNow.status}`);
  console.log('hold: a $6,000 invoice and its sheet are held back; one pending request is made; sales cannot approve it');

  /* ---------- 5. The owner approves; then the invoice goes through ---------- */

  const approved = await secondAdmin.call('POST', '/api/approvals', { action: 'approve', id: pending.id, note: 'Checked against the signed contract' });
  assert.equal(approved.status, 200, `Approving answered ${approved.status}: ${approved.data?.error || ''}`);
  assert.equal(approved.data.changed, true);
  assert.equal(approved.data.item.status, 'approved');
  assert.equal(approved.data.item.note, 'Checked against the signed contract');
  assert.ok(approved.data.audit, 'Approving wrote no audit line');
  list = await approvalsFrom(session);
  assert.equal(list.items.find((one) => one.id === pending.id).status, 'approved');
  assert.equal(list.items.find((one) => one.id === pending.id).decidedBy, 'Second Approver');

  const approvedAgain = await session.call('POST', '/api/approvals', { action: 'reject', id: pending.id });
  assert.equal(approvedAgain.status, 400, `Deciding an approved invoice again was answered ${approvedAgain.status}`);

  const salesApprovedSave = await putState(sales, (data) => {
    addInvoice(data, invoiceAt('INV-2026-1', 'WO-AP-1', '10 Maple Way', 6000));
  });
  assert.equal(heldIds(salesApprovedSave).length, 0, 'The approved invoice was held again');
  const savedInv = await waitState(session, (data) => (data.invoices || []).some((inv) => inv && inv.id === 'INV-2026-1' && inv.total === 6000), 'the approved invoice in the office');
  assert.ok(savedInv.invoices.find((inv) => inv.id === 'INV-2026-1').total === 6000);
  assert.ok((savedInv.roofing.documents || []).some((doc) => doc && doc.id === 'INVOICE-INV-2026-1'), 'The approved invoice sheet did not save');
  console.log('approve: the owner approves with a note and an audit line; the invoice and its sheet then save');

  /* ---------- 6. At the limit and under the limit go through ---------- */

  const atLimit = await putState(sales, (data) => {
    addInvoice(data, invoiceAt('INV-2026-3', 'WO-AP-3', '30 Limit Rd', 5000));
  });
  assert.equal(heldIds(atLimit).length, 0, 'An invoice exactly at the $5,000 limit was held');
  const underLimit = await putState(sales, (data) => {
    addInvoice(data, invoiceAt('INV-2026-2', 'WO-AP-2', '20 Small St', 4000));
  });
  assert.equal(heldIds(underLimit).length, 0, 'A $4,000 invoice was held');
  const limitsState = await waitState(session, (data) => {
    const ids = (data.invoices || []).map((inv) => inv && inv.id);
    return ids.includes('INV-2026-3') && ids.includes('INV-2026-2');
  }, 'the at-limit and under-limit invoices in the office');
  assert.equal(limitsState.invoices.find((inv) => inv.id === 'INV-2026-3').total, 5000);
  console.log('limit: an invoice at the $5,000 limit and one under it go through');

  /* ---------- 7. A changed total over the limit needs a new yes ---------- */

  const raised = await putState(sales, (data) => {
    const inv = data.invoices.find((one) => one && one.id === 'INV-2026-1');
    inv.amount = 6200;
    inv.gst = 310;
    inv.total = 6510;
    inv.description = 'Roof replacement plus deck repair';
  });
  assert.deepEqual(heldIds(raised), ['INV-2026-1'], 'A raised total was not held');
  const keptState = await waitState(session, (data) => {
    const inv = (data.invoices || []).find((one) => one && one.id === 'INV-2026-1');
    return inv && inv.total === 6000;
  }, 'the office keeping the old $6,000 invoice');
  assert.equal(keptState.invoices.find((one) => one.id === 'INV-2026-1').total, 6000, 'The raised invoice overwrote the approved total');

  list = await approvalsFrom(session);
  const raisedItem = list.items.find((one) => one.invoiceId === 'INV-2026-1' && one.status === 'pending');
  assert.ok(raisedItem, 'The raised total made no new pending request');
  assert.equal(raisedItem.total, 6510);
  assert.notEqual(raisedItem.id, pending.id, 'The raised total reused the old approval');
  assert.equal(list.items.length, 2, `Expected an approved and a pending request, got ${list.items.length}`);

  const noteOnly = await putState(sales, (data) => {
    const inv = data.invoices.find((one) => one && one.id === 'INV-2026-1');
    inv.description = 'Renamed job note';
  });
  assert.equal(heldIds(noteOnly).length, 0, 'A same-total note edit on an approved invoice was held');
  await waitState(session, (data) => {
    const inv = (data.invoices || []).find((one) => one && one.id === 'INV-2026-1');
    return inv && inv.description === 'Renamed job note';
  }, 'the same-total note edit');

  const rejected = await session.call('POST', '/api/approvals', { action: 'reject', id: raisedItem.id, note: 'Too high; lower the change order' });
  assert.equal(rejected.status, 200, `Rejecting answered ${rejected.status}: ${rejected.data?.error || ''}`);
  assert.equal(rejected.data.item.status, 'rejected');
  assert.ok(rejected.data.audit, 'Rejecting wrote no audit line');
  const listAfterReject = await approvalsFrom(session);
  assert.equal(listAfterReject.items.find((one) => one.id === raisedItem.id).status, 'rejected');

  const raisedAfterReject = await putState(sales, (data) => {
    const inv = data.invoices.find((one) => one && one.id === 'INV-2026-1');
    inv.amount = 6200;
    inv.gst = 310;
    inv.total = 6510;
  });
  assert.deepEqual(heldIds(raisedAfterReject), ['INV-2026-1'], 'A rejected total was allowed through');
  const listAfterRetry = await approvalsFrom(session);
  const retryItem = listAfterRetry.items.find((one) => one.invoiceId === 'INV-2026-1' && one.status === 'pending');
  assert.ok(retryItem && retryItem.id !== raisedItem.id, 'The rejected invoice retry made no new pending request');
  const approveRaised = await session.call('POST', '/api/approvals', { action: 'approve', id: retryItem.id });
  assert.equal(approveRaised.status, 200, `Approving the raised total answered ${approveRaised.status}`);
  const raisedApproved = await putState(sales, (data) => {
    const inv = data.invoices.find((one) => one && one.id === 'INV-2026-1');
    inv.amount = 6200;
    inv.gst = 310;
    inv.total = 6510;
  });
  assert.equal(heldIds(raisedApproved).length, 0, 'The raised total was held again after approval');
  const raisedState = await waitState(session, (data) => {
    const inv = (data.invoices || []).find((one) => one && one.id === 'INV-2026-1');
    return inv && inv.total === 6510;
  }, 'the raised total approved and saved');
  assert.equal(raisedState.invoices.find((one) => one.id === 'INV-2026-1').total, 6510);
  console.log('changed total: a raised total is held, a new request is made, rejection keeps it held, and approval lets the new total through');

  /* ---------- 8. An invoice made while the rule is off is not held after the rule turns on ---------- */

  const ruleOff = await session.call('POST', '/api/approvals', { action: 'rule', enabled: false, threshold: 5000 });
  assert.equal(ruleOff.status, 200);
  assert.equal(ruleOff.data.changed, true);
  assert.ok(ruleOff.data.audit, 'Turning the rule off wrote no audit line');
  const oldInvoice = await putState(sales, (data) => {
    addInvoice(data, invoiceAt('INV-2026-4', 'WO-AP-4', '40 Old Lane', 7000), false);
  });
  assert.equal(heldIds(oldInvoice).length, 0, 'An invoice made while the rule was off was held');
  await waitState(session, (data) => (data.invoices || []).some((inv) => inv && inv.id === 'INV-2026-4'), 'the invoice made while the rule was off');
  const ruleBackOn = await session.call('POST', '/api/approvals', { action: 'rule', enabled: true, threshold: 5000 });
  assert.equal(ruleBackOn.data.changed, true);
  const oldNote = await putState(sales, (data) => {
    const inv = data.invoices.find((one) => one && one.id === 'INV-2026-4');
    inv.description = 'Old invoice note';
  });
  assert.equal(heldIds(oldNote).length, 0, 'A same-total edit on an older $7,000 invoice was held after the rule turned on');
  await waitState(session, (data) => {
    const inv = (data.invoices || []).find((one) => one && one.id === 'INV-2026-4');
    return inv && inv.description === 'Old invoice note';
  }, 'the older invoice note edit');
  const oldRaised = await putState(sales, (data) => {
    const inv = data.invoices.find((one) => one && one.id === 'INV-2026-4');
    inv.amount = 6761.9;
    inv.gst = 338.1;
    inv.total = 7100;
  });
  assert.deepEqual(heldIds(oldRaised), ['INV-2026-4'], 'An older invoice raised to $7,100 was not held');
  const listOld = await approvalsFrom(session);
  assert.ok(listOld.items.some((one) => one.invoiceId === 'INV-2026-4' && one.status === 'pending' && one.total === 7100), 'The older invoice raise made no pending request');
  const ruleFinalOff = await session.call('POST', '/api/approvals', { action: 'rule', enabled: false, threshold: 5000 });
  assert.equal(ruleFinalOff.data.changed, true);
  const oldRaisedOff = await putState(sales, (data) => {
    const inv = data.invoices.find((one) => one && one.id === 'INV-2026-4');
    inv.amount = 6761.9;
    inv.gst = 338.1;
    inv.total = 7100;
  });
  assert.equal(heldIds(oldRaisedOff).length, 0, 'The rule was off but the raised invoice was still held');
  await waitState(session, (data) => {
    const inv = (data.invoices || []).find((one) => one && one.id === 'INV-2026-4');
    return inv && inv.total === 7100;
  }, 'the $7,100 invoice after the rule was turned off');
  console.log('older invoices: an invoice at the same total is left alone when the rule turns on; raising its total is held; turning the rule off lets it through');

  /* ---------- 9. Audit lines ---------- */

  const auditState = await waitState(session, (data) => {
    const lines = data.audit || [];
    const has = (action) => lines.some((line) => line && line.action === action);
    return has('Invoice approval rule changed') && has('Invoice approved') && has('Invoice rejected');
  }, 'the approval audit lines');
  const lines = auditState.audit || [];
  assert.ok(lines.filter((line) => line.action === 'Invoice approval rule changed').length >= 3, 'Expected at least three rule change audit lines');
  const okLines = lines.filter((line) => line.action === 'Invoice approved');
  assert.ok(okLines.length >= 2, 'Expected at least two approval audit lines');
  assert.ok(okLines.every((line) => line.actorRole === 'admin'), 'An approval audit line was not written by an administrator');
  const noLines = lines.filter((line) => line.action === 'Invoice rejected');
  assert.ok(noLines.some((line) => /Too high; lower the change order/.test(line.outcome || '')), 'The rejection note is missing from the audit line');
  assert.ok(lines.some((line) => line.action === 'Invoice approved' && /Checked against the signed contract/.test(line.outcome || '')), 'The approval note is missing from the audit line');
  console.log('audit: rule changes, approvals and rejections are recorded with the note and actor');

  /* ---------- 10. Browser: Approvals screen, approve, reject, rule save, phone ---------- */

  const browserSession = await seedOffice(BROWSER_ROOT);
  const bRule = await browserSession.call('POST', '/api/approvals', { action: 'rule', enabled: true, threshold: 5000 });
  assert.equal(bRule.status, 200, `Browser rule setup answered ${bRule.status}`);
  const bHeld = await putState(browserSession, (data) => {
    addInvoice(data, invoiceAt('INV-2026-1', 'WO-AP-1', '10 Maple Way', 6000));
  });
  assert.deepEqual(heldIds(bHeld), ['INV-2026-1'], 'Browser fixture invoice was not held');
  let bList = await approvalsFrom(browserSession, BROWSER_ROOT);
  const firstPending = bList.items.find((one) => one.status === 'pending' && one.invoiceId === 'INV-2026-1');
  assert.ok(firstPending, 'Browser fixture made no pending request');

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

  const loaded = page.waitForResponse((res) => res.url().endsWith('/api/approvals') && res.request().method() === 'GET', { timeout: 20_000 }).catch(() => null);
  await page.goto(`${BROWSER_ROOT}#/approvals`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#approvals-rule', { timeout: 20_000 });
  await loaded;
  await page.waitForSelector('#approvals-pending-list', { timeout: 20_000 });
  await page.waitForFunction(() => /INV-2026-1/.test(document.querySelector('#approvals-pending-list')?.innerText || ''), null, { timeout: 20_000 });
  assert.equal(await page.locator('#ap-rule-enabled').isChecked(), true, 'The rule checkbox is not on');
  assert.equal(await page.inputValue('#ap-rule-threshold'), '5000');
  const ruleText = (await page.locator('#approvals-rule').innerText()).replace(/\s+/g, ' ');
  assert.match(ruleText, /Invoice approval rule/i);
  assert.match(ruleText, /When the rule is on/i);
  const pendingText = (await page.locator('#approvals-pending-list').innerText()).replace(/\s+/g, ' ');
  assert.match(pendingText, /INV-2026-1/);
  assert.match(pendingText, /\$6,000\.00/);
  assert.match(pendingText, /Maple Approved/);
  assert.match(pendingText, /WO-AP-1/);

  await page.fill(`[data-approval-note="${firstPending.id}"]`, 'Looks right for the contract');
  const approveAnswer = page.waitForResponse((res) => res.url().endsWith('/api/approvals') && res.request().method() === 'POST', { timeout: 15_000 });
  await page.locator(`[data-action="approvals-approve"][data-id="${firstPending.id}"]`).click();
  assert.equal((await approveAnswer).status(), 200, 'The Approve button did not get a 200');
  await page.waitForSelector(`#approvals-decided-list tr[data-approval-id="${firstPending.id}"][data-status="approved"]`, { timeout: 20_000 });
  const decidedText = (await page.locator(`#approvals-decided-list tr[data-approval-id="${firstPending.id}"]`).innerText()).replace(/\s+/g, ' ');
  assert.match(decidedText, /Approved/);
  assert.match(decidedText, /Looks right for the contract/);
  bList = await approvalsFrom(browserSession, BROWSER_ROOT);
  const bApproved = bList.items.find((one) => one.id === firstPending.id);
  assert.equal(bApproved.status, 'approved', 'The screen approval did not save on the server');
  assert.equal(bApproved.note, 'Looks right for the contract');
  console.log('Firefox Approvals screen: pending invoice shows, Approve with a note saves and moves to decisions');

  /* A second held invoice, then reject it from the screen. */
  const bHeld2 = await putState(browserSession, (data) => {
    addInvoice(data, invoiceAt('INV-2026-2', 'WO-AP-2', '20 Small St', 8000));
  });
  assert.deepEqual(heldIds(bHeld2), ['INV-2026-2'], 'Second browser fixture invoice was not held');
  const bList2 = await approvalsFrom(browserSession, BROWSER_ROOT);
  const secondPending = bList2.items.find((one) => one.status === 'pending' && one.invoiceId === 'INV-2026-2');
  assert.ok(secondPending, 'Second browser fixture made no pending request');
  await page.locator('[data-action="approvals-refresh"]').click();
  await page.waitForFunction(() => /INV-2026-2/.test(document.querySelector('#approvals-pending-list')?.innerText || ''), null, { timeout: 20_000 });
  await page.fill(`[data-approval-note="${secondPending.id}"]`, 'Not agreed yet');
  const rejectAnswer = page.waitForResponse((res) => res.url().endsWith('/api/approvals') && res.request().method() === 'POST', { timeout: 15_000 });
  await page.locator(`[data-action="approvals-reject"][data-id="${secondPending.id}"]`).click();
  assert.equal((await rejectAnswer).status(), 200, 'The Reject button did not get a 200');
  await page.waitForSelector(`#approvals-decided-list tr[data-approval-id="${secondPending.id}"][data-status="rejected"]`, { timeout: 20_000 });
  bList = await approvalsFrom(browserSession, BROWSER_ROOT);
  assert.equal(bList.items.find((one) => one.id === secondPending.id).status, 'rejected', 'The screen rejection did not save on the server');
  console.log('Firefox Approvals screen: Reject with a note saves and moves to decisions');

  /* Change the limit from the screen. */
  await page.fill('#ap-rule-threshold', '6500');
  const ruleAnswer = page.waitForResponse((res) => res.url().endsWith('/api/approvals') && res.request().method() === 'POST', { timeout: 15_000 });
  await page.locator('[data-action="approvals-rule-save"]').click();
  assert.equal((await ruleAnswer).status(), 200, 'The Save rule button did not get a 200');
  for (let i = 0; i < 80; i += 1) { if (/6,500/.test(await page.evaluate(() => document.querySelector('#approvals-pending')?.textContent || ''))) break; await page.waitForTimeout(250); }
  bList = await approvalsFrom(browserSession, BROWSER_ROOT);
  assert.deepEqual(bList.rule, { enabled: true, threshold: 6500 }, 'The screen rule save did not reach the server');
  console.log('Firefox Approvals screen: saving the limit reaches the server');

  /* Phone layout. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const overAdmin = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overAdmin <= 1, `The Approvals screen scrolls ${overAdmin}px sideways on a phone`);
  for (const sel of ['#approvals-rule', '#approvals-pending', '#approvals-decided']) {
    const box = await page.locator(sel).boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 391, `${sel} runs past the phone edge`);
  }

  await page.goto(`${BROWSER_ROOT}#/change-log`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-change="tb907"]', { timeout: 20_000 });
  const whatsNewText = (await page.locator('[data-change="tb907"]').innerText()).replace(/\s+/g, ' ');
  assert.match(whatsNewText, /Approvals: an invoice over the owner's limit needs the owner's yes/i);
  assert.equal(pageErrors.length, 0, `The browser reported errors: ${pageErrors.join(' | ')}`);
  console.log("Firefox: Approvals screen fits a phone with no sideways scroll; What's new shows tb907");

  console.log('approvals passed: permissions, rule, hold and release, changed totals, older invoices, audit lines, and desktop/phone screens');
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
