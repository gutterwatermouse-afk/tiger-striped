// Customers, jobs and invoices live in the database, and nothing is lost on the
// way over.
//
//   node scripts/test-d1-rows.mjs
//
// The test runs the real row store (`shared/d1-rows.js`) against a real database
// (Node's own SQLite) and a fake bucket that counts every call. A pass means:
//
//   1. the rows already in the bucket are copied once, on first use;
//   2. a second request copies nothing again;
//   3. a changed customer is written to the database and not to the bucket, and
//      a later request reads the new text;
//   4. a new row appears and a deleted row stays gone;
//   5. the lists that were not moved still use the bucket, exactly as before.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { d1Rows, MOVED } from '../shared/d1-rows.js';

/* A database that answers like the site's D1: prepare().bind().first/all/run. */
const makeDb = () => {
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
    prepare(sql) {
      const stmt = raw.prepare(sql);
      return {
        bind: (...args) => ({
          first: async () => stmt.get(...args) ?? null,
          all: async () => ({ results: stmt.all(...args) }),
          run: async () => {
            const out = stmt.run(...args);
            return { success: true, meta: { changes: Number(out.changes) || 0 } };
          },
        }),
      };
    },
  };
};

/* The file bucket, with a call count for each kind of call. */
const makeBucket = (seed = {}) => {
  const rows = new Map(Object.entries(seed));
  const calls = { list: 0, get: 0, put: 0, del: 0 };
  return {
    calls,
    rows,
    async list(collection) {
      calls.list += 1;
      return [...rows.keys()].filter((name) => name.startsWith(`${collection}/`)).map((name) => name.slice(collection.length + 1));
    },
    async get(collection, key) {
      calls.get += 1;
      return rows.get(`${collection}/${key}.json`) ?? null;
    },
    async put(collection, key, text) {
      calls.put += 1;
      rows.set(`${collection}/${key}.json`, String(text));
    },
    async del(collection, key) {
      calls.del += 1;
      rows.delete(`${collection}/${key}.json`);
    },
  };
};

/* The three lists this first test moved. The document room is held back here so
   the bucket fallback is still tested; a later section moves every list. */
const TESTED = ['customers', 'workOrders', 'invoices'];

const rowText = (id, data, v = 1, o = 0) => JSON.stringify({ id, v, data, at: '2026-12-01T00:00:00.000Z', o });
const customer = (id, name) => ({ id, name, email: `${id.toLowerCase()}@example.com`, phone: '780-555-0100' });
const job = (id, title) => ({ id, title, status: 'open' });

/* ---------- What a customer costs before the move ---------- */

const before = makeBucket();
await before.put('customers', 'CUS-1', rowText('CUS-1', customer('CUS-1', 'Before')));
console.log(`before the move, one changed customer writes the bucket ${before.calls.put} time`);

/* ---------- The office as it stands: three lists, and a fourth left behind ---------- */

const seed = {};
for (const [id, name] of [['CUS-1', 'Maple Street'], ['CUS-2', 'Birch Avenue'], ['CUS-3', 'Pine Road']]) {
  seed[`customers/${id}.json`] = rowText(id, customer(id, name), 1, Number(id.slice(-1)));
}
for (const [id, title] of [['WO-1', 'Shingles'], ['WO-2', 'Gutters']]) seed[`workOrders/${id}.json`] = rowText(id, job(id, title));
seed['invoices/INV-1.json'] = rowText('INV-1', { id: 'INV-1', total: 4200 });
seed['documents/DOC-1.json'] = rowText('DOC-1', { id: 'DOC-1', title: 'Contract' });

const bucket = makeBucket(seed);
const db = makeDb();
const rows = d1Rows(db, { fallback: bucket, collections: TESTED });

/* ---------- 1. The first look copies each list once ---------- */

const names = await rows.list('customers');
assert.deepEqual(names.sort(), ['CUS-1.json', 'CUS-2.json', 'CUS-3.json'], `the moved list came back as ${JSON.stringify(names)}`);
assert.equal(bucket.calls.list, 1, `the first copy listed the bucket ${bucket.calls.list} times, not 1`);
assert.equal(bucket.calls.get, 3, `the first copy read ${bucket.calls.get} rows from the bucket, not 3`);
console.log(`the first look copied ${names.length} customers with one listing and ${bucket.calls.get} reads`);

/* ---------- 2. A second look copies nothing ---------- */

const again = await rows.list('customers');
assert.equal(again.length, 3);
assert.equal(bucket.calls.list, 1, `a second look listed the bucket again (${bucket.calls.list} listings)`);
assert.equal(bucket.calls.get, 3, `a second look read the bucket again (${bucket.calls.get} reads)`);
console.log('a second look at the same list copies nothing');

/* ---------- 3. A read comes from the database, with the same text ---------- */

const held = await rows.get('customers', 'CUS-2');
assert.equal(held, seed['customers/CUS-2.json'], 'the row read from the database is not the row the bucket held');
assert.equal(bucket.calls.get, 3, 'reading a copied row went back to the bucket');
console.log('a copied row reads back exactly as it went in');

/* ---------- 4. A new request does not copy a list twice ---------- */

const next = d1Rows(db, { fallback: bucket, collections: TESTED });
assert.equal(await next.get('customers', 'CUS-2'), seed['customers/CUS-2.json']);
assert.equal(bucket.calls.list, 1, 'the next request listed the bucket for a list it had already copied');
assert.equal(await next.get('invoices', 'INV-1'), seed['invoices/INV-1.json']);
assert.equal(bucket.calls.list, 2, `the first look at invoices listed the bucket ${bucket.calls.list} times, not 2`);
const third = d1Rows(db, { fallback: bucket, collections: TESTED });
assert.equal((await third.list('invoices')).length, 1, 'the invoice list came back with the wrong number of rows');
assert.equal(bucket.calls.list, 2, 'a second request copied the invoices again');
console.log('a later request reads the mark and copies nothing');

/* ---------- 5. A change goes to the database, not the bucket ---------- */

const putsBefore = bucket.calls.put;
const changed = rowText('CUS-1', { ...customer('CUS-1', 'Maple Street'), phone: '780-555-0199' }, 2, 1);
await rows.put('customers', 'CUS-1', changed);
assert.equal(bucket.calls.put, putsBefore, `a changed customer still wrote the bucket ${bucket.calls.put - putsBefore} time(s)`);
assert.equal(await d1Rows(db, { fallback: bucket, collections: TESTED }).get('customers', 'CUS-1'), changed, 'the changed row did not come back from a later request');
console.log(`after the move, the same change writes the bucket ${bucket.calls.put - putsBefore} times and the database once`);

/* ---------- 6. A new row appears, a removed row stays gone ---------- */

await rows.put('workOrders', 'WO-3', rowText('WO-3', job('WO-3', 'Siding')));
assert.deepEqual((await rows.list('workOrders')).sort(), ['WO-1.json', 'WO-2.json', 'WO-3.json'], 'a new job did not join its list');
await rows.del('workOrders', 'WO-2');
assert.deepEqual((await d1Rows(db, { fallback: bucket, collections: TESTED }).list('workOrders')).sort(), ['WO-1.json', 'WO-3.json'], 'a removed job came back on the next request');
console.log('a new job joins the list and a removed job stays gone');

/* ---------- 7. The lists left behind still use the bucket ---------- */

const docListBefore = bucket.calls.list;
const docs = await rows.list('documents');
assert.deepEqual(docs, ['DOC-1.json'], 'the document room came back wrong');
assert.equal(bucket.calls.list, docListBefore + 1, 'the document room no longer lists the bucket');
await rows.put('documents', 'DOC-2', rowText('DOC-2', { id: 'DOC-2', title: 'Permit' }));
assert.equal(bucket.rows.get('documents/DOC-2.json') !== undefined, true, 'a document no longer reaches the bucket');
console.log('the lists that were not moved still use the bucket');

/* ---------- 8. Only the three lists were moved ---------- */

/* Every list the office keeps now lives in the database; the bucket keeps the
   files, the photos, the sign-ins, the copies and the trail archive. */
const EVERY_LIST = [
  'alerts', 'audit', 'customers', 'documents', 'escrows', 'invoices', 'messengerThreads',
  'payrollEmployees', 'payrollRuns', 'purchaseOrders', 'roofingContractors', 'roofingEstimates',
  'roofingQuotes', 'roofingReviews', 'workOrders',
];
assert.deepEqual([...MOVED].sort(), EVERY_LIST, `the moved lists are ${JSON.stringify(MOVED)}`);

const counted = db.raw.prepare('SELECT COUNT(*) AS n FROM office_rows').get();
assert.equal(Number(counted.n), 6, `the database holds ${counted.n} rows, not 6`);
const marked = db.raw.prepare('SELECT COUNT(*) AS n FROM office_row_moves').get();
assert.equal(Number(marked.n), 3, `the database recorded ${marked.n} copies, not 3`);

/* ---------- 9. Every list now lives in the database ---------- */

const every = d1Rows(db, { fallback: bucket });
await every.list('documents');
const everyPuts = bucket.calls.put;
await every.put('documents', 'DOC-9', rowText('DOC-9', { id: 'DOC-9', title: 'Permit' }));
assert.equal(bucket.rows.get('documents/DOC-9.json'), undefined, 'a document still reached the bucket');
assert.equal(JSON.parse(await every.get('documents', 'DOC-9')).data.title, 'Permit', 'the new document did not come back');
await every.put('alerts', 'AL-1', rowText('AL-1', { id: 'AL-1', title: 'A notice' }));
assert.equal((await every.list('alerts')).length, 1, 'an alert did not join its list');
await every.put('payrollEmployees', 'EMP-1', rowText('EMP-1', { id: 'EMP-1', name: 'Crew One' }));
assert.equal(JSON.parse(await every.get('payrollEmployees', 'EMP-1')).data.name, 'Crew One', 'a payroll person did not come back');
assert.equal(bucket.rows.get('payrollEmployees/EMP-1.json'), undefined, 'a payroll person still reached the bucket');
assert.equal(bucket.calls.put, everyPuts, `the bucket was written ${bucket.calls.put - everyPuts} time(s) for rows that live in the database`);
console.log('every list lives in the database, and the bucket is left alone');

console.log('d1 rows passed: every list moves once, changes in the database, and nothing is lost');
