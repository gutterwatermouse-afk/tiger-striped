// The T4s and the PD7A are worked out from the office's own pay runs.
//
//   node scripts/test-t4-pd7a-office.mjs
//
// A phone reads payroll a page at a time, so a paper worked out from the runs on
// the phone is short. The office now works the papers out from its own runs. This
// check puts 140 pay runs in an office, asks for the T4s and the PD7A from a phone
// that holds only the first 100 runs, and checks the answers cover all 140.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3475;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-t4-office-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'T4Office2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) break; } catch {}
  await sleep(250);
}

/* 140 pay runs in November 2026, three paid people each, and 3 voided runs. */
const people = Array.from({ length: 400 }, (unused, at) => ({ id: `PE-${at}`, name: `Person ${String(at).padStart(3, '0')}`, active: true, hourly: 40 }));
const line = (at, on) => ({
  employeeId: `PE-${(at * 3 + on) % 400}`,
  name: `Person ${String((at * 3 + on) % 400).padStart(3, '0')}`,
  gross: 1500 + at,
  cpp: 80,
  cpp2: 4,
  ei: 25,
  federalTax: 120,
  albertaTax: 40,
  insurableEarnings: 1500 + at,
  pensionableBase: 1500 + at,
  pensionableExtra: 0,
  employerCpp: 80,
  employerCpp2: 4,
  employerEi: 35,
});
const runs = [];
for (let at = 0; at < 140; at += 1) {
  runs.push({
    id: `PR-${String(at).padStart(4, '0')}`,
    year: 2026,
    periodStart: '2026-11-01',
    periodEnd: '2026-11-15',
    payDate: '2026-11-20',
    voided: at >= 137,
    lines: [line(at, 0), line(at, 1), line(at, 2)],
    totals: { gross: 3 * (1500 + at), net: 3000, cpp: 240, cpp2: 12, ei: 75, federalTax: 360, albertaTax: 120 },
  });
}
/* What the paper must say: every run the office holds, voided runs left out. */
const live = runs.filter((run) => run.voided !== true);
const allLines = live.flatMap((run) => run.lines);
const truthBox14 = Math.round(allLines.reduce((n, one) => n + one.gross, 0) * 100) / 100;
const truthCpp = Math.round(allLines.reduce((n, one) => n + one.cpp + one.employerCpp, 0) * 100) / 100;
const truthCpp2 = Math.round(allLines.reduce((n, one) => n + one.cpp2 + one.employerCpp2, 0) * 100) / 100;
const truthEi = Math.round(allLines.reduce((n, one) => n + one.ei + one.employerEi, 0) * 100) / 100;
const truthTax = Math.round(allLines.reduce((n, one) => n + one.federalTax + one.albertaTax, 0) * 100) / 100;
const truthTotal = Math.round((truthCpp + truthCpp2 + truthEi + truthTax) * 100) / 100;

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}: ${log.slice(-200)}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const api = (route, options = {}) => fetch(`${LOCAL}api${route}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const before = await (await api('/state')).json();
const seeded = await api('/state', {
  method: 'PUT',
  body: JSON.stringify({
    data: {
      cleanSlate: true,
      resetEpoch: '2026-11-21-zero-4',
      customers: [{ id: 'CUS-1', name: 'Customer 1', email: 'c1@example.com' }],
      roofing: { workOrders: [] },
      payroll: { employees: people, runs },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The phone holds one page of each list. */
const page = await (await api('/rows?collections=payrollRuns,payrollEmployees&limit=100')).json();
const asRow = (row) => (row && row.data ? row.data : row);
const heldRuns = ((page.lists && page.lists.payrollRuns && page.lists.payrollRuns.rows) || []).map(asRow).filter(Boolean);
const heldPeople = ((page.lists && page.lists.payrollEmployees && page.lists.payrollEmployees.rows) || []).map(asRow).filter(Boolean);
if (!heldRuns.length) console.log('page answer', JSON.stringify(page).slice(0, 300));
assert.ok(heldRuns.length > 0 && heldRuns.length < runs.length, `the phone holds ${heldRuns.length} of ${runs.length} pay runs, which is not a page`);
console.log(`the phone holds ${heldRuns.length} of ${runs.length} pay runs and ${heldPeople.length} of ${people.length} people`);

/* The T4 summary covers every run, not the page. */
const t4Response = await fetch(`${LOCAL}api/payroll`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ action: 't4', year: 2026, employees: heldPeople, runs: heldRuns }) });
const t4 = await t4Response.json();
assert.equal(t4Response.status, 200, `the T4 answer was ${t4Response.status}: ${JSON.stringify(t4).slice(0, 200)}`);
assert.equal(t4.summary.box14, truthBox14, `the T4 says ${t4.summary.box14} box 14 pay, not ${truthBox14}`);
assert.ok(t4.summary.slips > 0, 'the T4 has no slips');

/* The PD7A covers every run in the month, not the page. */
const pd7aResponse = await fetch(`${LOCAL}api/payroll`, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'pd7a', month: '2026-11', runs: heldRuns, employer: {} }) });
const pd7a = await pd7aResponse.json();
assert.equal(pd7aResponse.status, 200, `the PD7A answer was ${pd7aResponse.status}: ${JSON.stringify(pd7a).slice(0, 200)}`);
assert.equal(pd7a.total, truthTotal, `the PD7A says ${pd7a.total} to remit, not ${truthTotal}`);
assert.equal(pd7a.cpp, truthCpp, `the PD7A says ${pd7a.cpp} CPP, not ${truthCpp}`);
assert.equal(pd7a.cpp2, truthCpp2, `the PD7A says ${pd7a.cpp2} CPP2, not ${truthCpp2}`);
assert.equal(pd7a.ei, truthEi, `the PD7A says ${pd7a.ei} EI, not ${truthEi}`);
assert.equal(pd7a.tax, truthTax, `the PD7A says ${pd7a.tax} tax, not ${truthTax}`);
assert.equal(pd7a.runs, live.length, `the PD7A counts ${pd7a.runs} pay runs, not ${live.length}`);

/* What the page alone would have said, for the record. */
const pageBox14 = Math.round(heldRuns.filter((run) => run.voided !== true).flatMap((run) => run.lines || []).reduce((n, one) => n + (one.gross || 0), 0) * 100) / 100;
assert.notEqual(pageBox14, truthBox14, 'the page happens to add up to the whole office, so this check proves nothing');
console.log(`the T4 says $${truthBox14.toLocaleString('en-CA')} box 14 pay; the page alone would have said $${pageBox14.toLocaleString('en-CA')}`);
console.log(`the PD7A says $${truthTotal.toLocaleString('en-CA')} to remit over ${live.length} runs; the page holds ${heldRuns.length}`);

stop();
console.log('t4 and PD7A from the office passed: the papers cover every pay run, not the page on the device');
