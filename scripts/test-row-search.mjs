// A search on customers, jobs and invoices asks the office for the matches and
// reads only those, a page at a time, instead of reading the whole list.
//
//   node scripts/test-row-search.mjs
//
// The test runs the real row store (`shared/rows.js`) over the real database
// adapter (`shared/d1-rows.js`), with Node's own SQLite as the database and a
// fake bucket that counts every call. A pass means:
//
//   1. finding one customer by reading the list costs one bucket read a row;
//   2. the same search in the database costs two database reads and no bucket
//      read, whatever the size of the list;
//   3. a page of matches is honest: the next page starts where the last ended,
//      and the last page says there is nothing more;
//   4. a person's `%` or `_` is a plain character, never a wildcard;
//   5. a search that finds nothing says so, and reads no more than two pages;
//   6. a list with no database (the document room) is still searched, the old way.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createRows } from '../shared/rows.js';
import { d1Rows } from '../shared/d1-rows.js';

/* A database that answers like the site's D1, and counts every read it answers. */
const makeDb = () => {
  const raw = new DatabaseSync(':memory:');
  const reads = { first: 0, all: 0, run: 0 };
  return {
    raw,
    reads,
    prepare(sql) {
      const stmt = raw.prepare(sql);
      return {
        bind: (...args) => ({
          first: async () => {
            reads.first += 1;
            return stmt.get(...args) ?? null;
          },
          all: async () => {
            reads.all += 1;
            return { results: stmt.all(...args) };
          },
          run: async () => {
            reads.run += 1;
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

const rowText = (id, data, v = 1, o = 0) => JSON.stringify({ id, v, data, at: '2026-12-01T00:00:00.000Z', o });
const customer = (id, name, extra = {}) => ({ id, name, email: `${id.toLowerCase()}@example.com`, phone: '780-555-0100', ...extra });

/* ---------- The office as it stands ---------- */

const seed = {};
for (let n = 1; n <= 300; n += 1) {
  const id = `CUS-${String(n).padStart(3, '0')}`;
  const name = n === 137 ? 'Maple Street Holdings' : n % 7 === 0 ? `Birch Avenue ${n}` : `Pine Road ${n}`;
  seed[`customers/${id}.json`] = rowText(id, customer(id, name), 1, n);
}
seed['customers/CUS-400.json'] = rowText('CUS-400', customer('CUS-400', '15% Holdback Row'), 1, 400);
for (const [id, title, who] of [['WO-1', 'Shingles', 'Maple Street Holdings'], ['WO-2', 'Gutters', 'Pine Road 14']]) {
  seed[`workOrders/${id}.json`] = rowText(id, { id, title, customer: who, address: '1180 Aspen Trail', status: 'open' });
}
seed['invoices/INV-1.json'] = rowText('INV-1', { id: 'INV-1', customer: 'Maple Street Holdings', total: 4200, status: 'issued' });
seed['documents/DOC-1.json'] = rowText('DOC-1', { id: 'DOC-1', title: 'Signed contract' });

/* ---------- 1. Before: finding one customer reads the whole list ---------- */

const before = makeBucket(seed);
const beforeNames = await before.list('customers');
for (const name of beforeNames) await before.get('customers', String(name).replace(/\.json$/, ''));
console.log(`before the search, finding one customer reads ${before.calls.get} of the bucket's rows, one read for each customer`);

/* ---------- 2. After: the database looks, and only the matches are read ---------- */

const bucket = makeBucket(seed);
const db = makeDb();
/* The document room is held back from the move in this test, so the fallback a
   site with no database uses is still exercised below. */
const rows = createRows(d1Rows(db, { fallback: bucket, collections: ['customers', 'workOrders', 'invoices'] }));

/* The first look at a list copies it once; the search is measured after that. */
await rows.readRow('customers', 'CUS-001');
const readsAt = { first: db.reads.first, all: db.reads.all };
const bucketGets = bucket.calls.get;
const found = await rows.search('customers', 'maple');
const used = { first: db.reads.first - readsAt.first, all: db.reads.all - readsAt.all };
assert.equal(found.rows.length, 1, `the search returned ${found.rows.length} customers, not 1`);
assert.equal(found.rows[0].data.name, 'Maple Street Holdings', `the search returned ${found.rows[0].data.name}`);
assert.equal(found.total, 1, `the search says ${found.total} matches, not 1`);
assert.equal(used.first + used.all, 2, `the search asked the database ${used.first + used.all} times, not 2`);
assert.equal(bucket.calls.get, bucketGets, `the search read the bucket ${bucket.calls.get - bucketGets} time(s)`);
console.log(`after the move, the same search reads the database ${used.first + used.all} times, the bucket ${bucket.calls.get - bucketGets} times, and returns ${found.total} match`);

/* ---------- 3. A page is honest about what follows ---------- */

const page1 = await rows.search('workOrders', 'aspen', { limit: 1 });
assert.equal(page1.rows.length, 1, 'the first page of jobs is the wrong size');
assert.equal(page1.total, 2, `the jobs search says ${page1.total} matches, not 2`);
assert.ok(page1.next, 'the first page of jobs says there is nothing more');
const page2 = await rows.search('workOrders', 'aspen', { limit: 1, after: page1.next });
assert.equal(page2.rows.length, 1, 'the second page of jobs is the wrong size');
assert.notEqual(page2.rows[0].id, page1.rows[0].id, 'the second page repeated the first');
assert.equal(page2.next, null, 'the last page of jobs says there is another');
console.log(`a page of ${page1.total} matches comes one at a time, and the last page says it is the last`);

/* ---------- 4. A person's % and _ are plain characters ---------- */

const percent = await rows.search('customers', '15%');
assert.equal(percent.rows.length, 1, `searching 15% found ${percent.rows.length} customers, not 1`);
assert.equal(percent.rows[0].id, 'CUS-400', `searching 15% found ${percent.rows[0].id}`);
const blank = await rows.search('customers', '_');
assert.equal(blank.rows.length, 0, `searching _ found ${blank.rows.length} customers, not 0`);
console.log('a % or a _ typed by a person is a plain character, not a pattern');

/* ---------- 5. A search that finds nothing costs the same two reads ---------- */

const readsBefore = db.reads.first + db.reads.all;
const missing = await rows.search('customers', 'zebra');
assert.equal(missing.rows.length, 0, `a search for zebra found ${missing.rows.length} customers`);
assert.equal(missing.total, 0, `a search for zebra says ${missing.total} matches`);
assert.equal(db.reads.first + db.reads.all - readsBefore, 2, 'a search that finds nothing did not cost two reads');
console.log('a search that finds nothing still costs two database reads and no listing');

/* ---------- 6. The lists left in the bucket are still searched ---------- */

const docs = await rows.search('documents', 'contract');
assert.equal(docs.rows.length, 1, `the document search found ${docs.rows.length} documents, not 1`);
assert.equal(docs.rows[0].id, 'DOC-1', `the document search found ${docs.rows[0].id}`);
console.log('a list that still lives in the bucket is searched the old way, and found');

/* ---------- 7. A search writes nothing ---------- */

const putsBefore = bucket.calls.put;
const runsBefore = db.reads.run;
const storedBefore = db.raw.prepare('SELECT COUNT(*) AS n FROM office_rows').get().n;
const pine = await rows.search('customers', 'pine', { limit: 5 });
assert.ok(pine.rows.length === 5 && pine.next, 'the first page of pine customers is the wrong size');
assert.equal(bucket.calls.put, putsBefore, 'a search wrote the bucket');
assert.equal(db.reads.run, runsBefore, `a search wrote the database ${db.reads.run - runsBefore} time(s)`);
assert.equal(Number(db.raw.prepare('SELECT COUNT(*) AS n FROM office_rows').get().n), Number(storedBefore), 'a search changed how many rows the database holds');
console.log('a search writes nothing, anywhere');

console.log('row search passed: the database answers the matches, a page at a time, and the bucket is left alone');
