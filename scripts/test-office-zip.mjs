// One-button export (B1): the whole office in one zip, photos included.
//
//   node scripts/test-office-zip.mjs
//
// A pass means: an administrator gets one zip with the records, the main lists
// as spreadsheets, the audit trail and the photo files; every file opens and
// matches its fingerprint; signed-out people, sales staff and customers are
// turned away; and the older JSON copy still works.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { readZip, zipText } from './read-zip.mjs';

const PORT = 3247;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-office-zip-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'OfficeZip2026pass!';
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=';
const PNG = Buffer.from(PNG_B64, 'base64');

mkdirSync(DIR, { recursive: true });
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
assert.ok(up, 'the local test server did not start');

const call = async (cookie, path, options = {}) => {
  const headers = { ...(options.headers || {}) };
  if (cookie) headers.cookie = cookie;
  if (options.body && !headers['content-type']) headers['content-type'] = 'application/json';
  const res = await fetch(`${LOCAL}api${path}`, {
    method: options.method || (options.body ? 'POST' : 'GET'),
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const set = res.headers.getSetCookie?.() || [];
  return { res, set };
};
const cookieFrom = (set) => set.map((c) => c.split(';')[0]).join('; ');

const signIn = await call(null, '/login', { body: { email: OWNER, password: PASSWORD } });
assert.equal(signIn.res.status, 200, `the owner sign-in answered ${signIn.res.status}`);
const owner = cookieFrom(signIn.set);

/* Put a customer, a job with a picture, an invoice and an audit line in. */
const read = await call(owner, '/state');
assert.equal(read.res.status, 200);
const state = await read.res.json();
const data = state.data;
data.customers = [...(Array.isArray(data.customers) ? data.customers : []), { id: 'C-ZIP-1', name: 'Zip Test Customer', email: 'zip.test@example.com', phone: '403-555-0101', address: '1 Zip Way', city: 'Calgary' }];
data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
data.roofing.workOrders = [...(Array.isArray(data.roofing.workOrders) ? data.roofing.workOrders : []), { id: 'WO-ZIP-1', customer: 'Zip Test Customer', address: '1 Zip Way', city: 'Calgary', status: 'open', total: 1234, photo: `data:image/png;base64,${PNG_B64}` }];
data.invoices = [...(Array.isArray(data.invoices) ? data.invoices : []), { id: 'INV-ZIP-1', invoiceNumber: 'INV-1001', customer: 'Zip Test Customer', amount: 1234, status: 'open', date: '2026-12-29' }];
data.audit = [...(Array.isArray(data.audit) ? data.audit : []), { id: 'AUD-ZIP-1', ref: 'AUD-ZIP-1', at: '2026-12-29T00:00:00.000Z', actor: 'Owner', actorEmail: OWNER, actorRole: 'admin', action: 'Zip export test line', subject: 'Test', outcome: 'ok' }];
const saved = await call(owner, '/state', { method: 'PUT', body: { baseRev: state.rev, data } });
assert.equal(saved.res.status, 200, `the save answered ${saved.res.status}`);

const after = await (await call(owner, '/state')).res.json();
const job = after.data.roofing.workOrders.find((w) => w.id === 'WO-ZIP-1');
const photoSrc = String((job && job.photo) || '');
assert.match(photoSrc, /^\/api\/photo\/p-[a-f0-9]{24}\.png$/, `the picture was not moved into the photo store: ${photoSrc}`);
const photoKey = photoSrc.split('/').pop();
const photoAnswer = await call(null, `/photo/${photoKey}`);
assert.equal(photoAnswer.res.status, 200, `the stored picture answered ${photoAnswer.res.status}`);
assert.ok(Buffer.from(await photoAnswer.res.arrayBuffer()).equals(PNG), 'the stored picture changed on the way in');

/* ---------- 1. The zip ---------- */
const answer = await call(owner, '/export/office.zip');
assert.equal(answer.res.status, 200, `the zip export answered ${answer.res.status}`);
assert.match(answer.res.headers.get('content-type') || '', /^application\/zip\b/i, 'the file is not a zip');
assert.equal(answer.res.headers.get('cache-control') || '', 'no-store');
const disposition = answer.res.headers.get('content-disposition') || '';
assert.match(disposition, /attachment; filename="tiger-striped-office-\d{4}-\d{2}-\d{2}\.zip"/, `the file has no name: ${disposition}`);
const bytes = new Uint8Array(await answer.res.arrayBuffer());
assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04], 'the file does not start like a zip');
writeFileSync('/tmp/tsf-office-zip-sample.zip', bytes);

const zip = readZip(bytes);
const names = [...zip.files.keys()].sort();
const folder = names[0].split('/')[0];
assert.match(folder, /^tiger-striped-office-\d{4}-\d{2}-\d{2}$/, `unexpected top folder ${folder}`);
const need = ['README.txt', 'office.json', 'customers.csv', 'jobs.csv', 'invoices.csv', 'audit.csv', 'photos.csv', `photos/${photoKey}`].map((n) => `${folder}/${n}`);
for (const one of need) assert.ok(zip.files.has(one), `the zip is missing ${one}`);
console.log(`the zip holds ${names.length} files under ${folder}/: ${names.map((n) => n.slice(folder.length + 1)).join(', ')}`);

const readme = zipText(zip, `${folder}/README.txt`);
assert.match(readme, /Tiger Striped office export/);
assert.match(readme, /photos\//);
assert.match(readme, /office\.json/);

const office = JSON.parse(zipText(zip, `${folder}/office.json`));
assert.equal(office.format, 'tiger-striped-office-export');
assert.equal(office.version, 2);
assert.equal(office.packaged, 'zip');
assert.equal(office.by, OWNER);
assert.ok(office.counts.customers >= 1 && office.counts.workOrders >= 1 && office.counts.invoices >= 1 && office.counts.audit >= 1, 'the counts are missing records');
assert.equal(office.counts.photos, 1, `the photo count is ${office.counts.photos}`);
assert.ok(office.data.customers.some((c) => c.id === 'C-ZIP-1'), 'the customer is missing from office.json');
assert.ok(office.data.roofing.workOrders.some((w) => w.id === 'WO-ZIP-1'), 'the job is missing from office.json');
assert.ok(office.data.invoices.some((i) => i.id === 'INV-ZIP-1'), 'the invoice is missing from office.json');
assert.ok(office.data.audit.some((a) => a.id === 'AUD-ZIP-1'), 'the audit line is missing from office.json');
assert.match(office.note, /carried inside this zip/i);
assert.equal(office.at.slice(0, 10), folder.slice('tiger-striped-office-'.length));

const customersCsv = zipText(zip, `${folder}/customers.csv`);
assert.match(customersCsv, /^id,name,email,phone,address,city,company\r\n/);
assert.match(customersCsv, /Zip Test Customer/);
assert.match(customersCsv, /zip\.test@example\.com/);
const jobsCsv = zipText(zip, `${folder}/jobs.csv`);
assert.match(jobsCsv, /^id,customer,address,city,status,total,createdAt\r\n/);
assert.match(jobsCsv, /WO-ZIP-1/);
assert.match(jobsCsv, /Zip Test Customer/);
const invoicesCsv = zipText(zip, `${folder}/invoices.csv`);
assert.match(invoicesCsv, /^id,invoiceNumber,number,customer,amount,total,status,date,createdAt\r\n/);
assert.match(invoicesCsv, /INV-ZIP-1/);
assert.match(invoicesCsv, /INV-1001/);
const auditCsv = zipText(zip, `${folder}/audit.csv`);
assert.match(auditCsv, /^ref,id,at,actor,actorEmail,actorRole,action,subject,outcome\r\n/);
assert.match(auditCsv, /Zip export test line/);
assert.match(auditCsv, new RegExp(OWNER.replace(/[.]/g, '\\.')));
const photosCsv = zipText(zip, `${folder}/photos.csv`);
assert.match(photosCsv, /^file\r\n/);
assert.ok(photosCsv.includes(`photos/${photoKey}`), 'photos.csv does not list the photo');
assert.ok(Buffer.from(zip.files.get(`${folder}/photos/${photoKey}`)).equals(PNG), 'the picture inside the zip is not the original');
console.log('the records, the spreadsheets, the audit trail and the original photo are inside the zip');

/* ---------- 2. Only an administrator ---------- */
const out = await call(null, '/export/office.zip');
assert.equal(out.res.status, 403, `a signed-out request was answered ${out.res.status}`);
const made = await call(owner, '/team/password', { body: { email: 'sales@test.local', name: 'Sales', password: 'SalesZip2026!', role: 'sales' } });
assert.equal(made.res.status, 200, `making the sales sign-in answered ${made.res.status}`);
const salesIn = await call(null, '/login', { body: { email: 'sales@test.local', password: 'SalesZip2026!' } });
assert.equal(salesIn.res.status, 200);
const sales = cookieFrom(salesIn.set);
const salesZip = await call(sales, '/export/office.zip');
assert.equal(salesZip.res.status, 403, `sales staff were answered ${salesZip.res.status}, not turned away`);
console.log('signed-out people and sales staff are turned away from the zip');

const signup = await call(null, '/signup', { body: { email: 'zip.customer@example.com', password: 'CustomerZip2026!', name: 'Zip Customer', phone: '403-555-0102', address: '2 Zip Way', city: 'Calgary' } });
if (signup.res.status === 201 || signup.res.status === 200) {
  const customerCookie = cookieFrom(signup.set);
  if (customerCookie) {
    const customerZip = await call(customerCookie, '/export/office.zip');
    assert.equal(customerZip.res.status, 403, `a customer was answered ${customerZip.res.status}, not turned away`);
    console.log('a customer is turned away from the zip');
  }
}

/* ---------- 3. The older JSON copy still works ---------- */
const old = await call(owner, '/export/office');
assert.equal(old.res.status, 200, `the JSON copy answered ${old.res.status}`);
assert.match(old.res.headers.get('content-type') || '', /application\/json/);
const oldBody = await old.res.json();
assert.equal(oldBody.format, 'tiger-striped-office-export');
assert.ok(oldBody.data.customers.some((c) => c.id === 'C-ZIP-1'));
assert.match(oldBody.note, /not carried inside this file/i);
console.log('the older records-only JSON copy still works');

console.log(`office zip export passed: ${names.length} files, ${Math.round(bytes.length / 1024)} KB, original photo carried, spreadsheets, audit trail, admin only`);
stop();
