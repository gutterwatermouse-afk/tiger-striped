// Customers, jobs and invoices kept in the site's database (D1) instead of the
// file bucket.
//
// Why: the file bucket counts every write and every listing against the host's
// daily line, 5,000 a day on the free plan, and that is the line that paused the
// live office. The database allows 20,000 row writes a day, and one query that
// returns twenty rows is one read instead of a listing plus twenty reads.
//
// This file offers the same four calls the row store already uses — list, get,
// put, del — plus `find`, which searches the rows in the database and answers a
// page of matches, so a search reads the matches and not the whole list. A list
// that is not in MOVED goes to the file bucket exactly as before.
//
// Rows already in the bucket are copied into the database the first time a moved
// list is touched, and the copy is recorded in `office_row_moves` so it happens
// once. The copy is made with INSERT OR IGNORE, so a row written to the database
// in the meantime is never overwritten by an older bucket copy. A copy that stops
// half way leaves no record, so the next request copies again: nothing is lost,
// and a row that was already copied is simply left alone.
//
// The database holds each row as the same text the bucket held, so nothing had
// to be converted. `find` looks at that text: a term is matched anywhere in the
// row, which is what a person typing a name, a street or a job number expects.

/* Every list the office keeps now lives in the database. The bucket keeps what is
   not a row: the files, the photos, the sign-ins, the backup copies and the trail
   archive. A list that has no rows there is still read from the bucket, so an
   office whose copy has not finished yet loses nothing. */
export const MOVED = [
  'customers',
  'workOrders',
  'invoices',
  'documents',
  'escrows',
  'purchaseOrders',
  'payrollRuns',
  'payrollEmployees',
  'messengerThreads',
  'alerts',
  'roofingQuotes',
  'roofingEstimates',
  'roofingContractors',
  'roofingReviews',
  'audit',
];

const STAMP = () => new Date().toISOString();

export function d1Rows(db, { fallback = null, collections = MOVED } = {}) {
  if (!db) throw new Error('The DB binding is missing.');
  const moved = new Set(collections);
  /* The two tables are made once for the life of this copy of the app, not on
     every request. `null` means "not made yet". */
  let schema = null;
  /* One copy of a list per request, so three screens that read customers copy it
     once, and a second copy is not started while the first is still running. */
  const started = new Map();

  const tables = () => {
    if (schema) return schema;
    schema = (async () => {
      await db
        .prepare('CREATE TABLE IF NOT EXISTS office_rows (collection TEXT NOT NULL, key TEXT NOT NULL, body TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (collection, key))')
        .bind()
        .run();
      await db
        .prepare('CREATE TABLE IF NOT EXISTS office_row_moves (collection TEXT PRIMARY KEY, at TEXT NOT NULL)')
        .bind()
        .run();
    })().catch((err) => {
      schema = null;
      throw err;
    });
    return schema;
  };

  const isCopied = async (collection) => {
    const row = await db.prepare('SELECT at FROM office_row_moves WHERE collection = ?').bind(collection).first();
    return Boolean(row);
  };

  /* Copy what the bucket holds for one list, then record that it is done. */
  const copyList = async (collection) => {
    await tables();
    if (await isCopied(collection)) return;
    if (!fallback || typeof fallback.list !== 'function' || typeof fallback.get !== 'function') {
      await db.prepare('INSERT OR IGNORE INTO office_row_moves (collection, at) VALUES (?, ?)').bind(collection, STAMP()).run();
      return;
    }
    const names = await fallback.list(collection);
    for (const name of names || []) {
      const key = String(name).replace(/\.json$/, '');
      if (!key) continue;
      const text = await fallback.get(collection, key);
      if (!text) continue;
      await db
        .prepare('INSERT OR IGNORE INTO office_rows (collection, key, body, at) VALUES (?, ?, ?, ?)')
        .bind(collection, key, String(text), STAMP())
        .run();
    }
    await db.prepare('INSERT OR IGNORE INTO office_row_moves (collection, at) VALUES (?, ?)').bind(collection, STAMP()).run();
  };

  /* Is this list moved, and has its copy finished? A failure clears the mark so
     the next request tries again instead of serving an empty list. */
  const ready = (collection) => {
    if (!moved.has(collection)) return null;
    if (!started.has(collection)) {
      const work = copyList(collection).catch((err) => {
        started.delete(collection);
        throw err;
      });
      started.set(collection, work);
    }
    return started.get(collection);
  };

  const list = async (collection) => {
    if (!moved.has(collection)) return fallback.list(collection);
    await ready(collection);
    const out = await db.prepare('SELECT key FROM office_rows WHERE collection = ? ORDER BY key').bind(collection).all();
    return (out.results || []).map((row) => `${row.key}.json`);
  };

  const get = async (collection, key) => {
    if (!moved.has(collection)) return fallback.get(collection, key);
    await ready(collection);
    const row = await db.prepare('SELECT body FROM office_rows WHERE collection = ? AND key = ?').bind(collection, key).first();
    return row ? String(row.body) : null;
  };

  const put = async (collection, key, text) => {
    if (!moved.has(collection)) return fallback.put(collection, key, text);
    await ready(collection);
    await db
      .prepare('INSERT INTO office_rows (collection, key, body, at) VALUES (?, ?, ?, ?) ON CONFLICT(collection, key) DO UPDATE SET body = excluded.body, at = excluded.at')
      .bind(collection, key, String(text), STAMP())
      .run();
  };

  /* Many rows in one go: the database takes a batch of statements per call, so
     a bulk import does not make one round trip for every row. */
  const putMany = async (collection, items) => {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return;
    if (!moved.has(collection)) {
      if (fallback && typeof fallback.putMany === 'function') return fallback.putMany(collection, list);
      for (const item of list) await fallback.put(collection, item.key, item.text);
      return;
    }
    await ready(collection);
    const at = STAMP();
    const sql = 'INSERT INTO office_rows (collection, key, body, at) VALUES (?, ?, ?, ?) ON CONFLICT(collection, key) DO UPDATE SET body = excluded.body, at = excluded.at';
    if (typeof db.batch === 'function') {
      for (let i = 0; i < list.length; i += 50) {
        const chunk = list.slice(i, i + 50);
        await db.batch(chunk.map((item) => db.prepare(sql).bind(collection, item.key, String(item.text), at)));
      }
      return;
    }
    for (const item of list) {
      await db.prepare(sql).bind(collection, item.key, String(item.text), at).run();
    }
  };

  const del = async (collection, key) => {
    if (!moved.has(collection)) return fallback.del(collection, key);
    await ready(collection);
    await db.prepare('DELETE FROM office_rows WHERE collection = ? AND key = ?').bind(collection, key).run();
  };

  /* The rows that hold the term, a page at a time, and how many match in all.
     The database does the looking, so a page costs two reads whatever the size
     of the list: the count, and the page itself. The term is matched with
     `instr`, so a `%` or a `_` that a person typed is a plain character and not
     a wildcard. One row more than the page is asked for, so the answer can say
     honestly whether another page follows. */
  const find = async (collection, term, { after = '', limit = 200 } = {}) => {
    if (!moved.has(collection)) return null;
    const needle = String(term || '').trim().toLowerCase();
    if (!needle) return null;
    await ready(collection);
    const want = Math.min(500, Math.max(1, Number(limit) || 200));
    const counted = await db
      .prepare('SELECT COUNT(*) AS n FROM office_rows WHERE collection = ? AND instr(lower(body), ?) > 0')
      .bind(collection, needle)
      .first();
    /* The page carries the rows themselves, so the matches that are shown are
       not read a second time, one row at a time. */
    const page = await db
      .prepare('SELECT key, body FROM office_rows WHERE collection = ? AND instr(lower(body), ?) > 0 AND key > ? ORDER BY key LIMIT ?')
      .bind(collection, needle, String(after || ''), want + 1)
      .all();
    const found = (page.results || []).map((row) => ({ key: String(row.key), body: String(row.body) }));
    const taken = found.slice(0, want);
    return { rows: taken, next: found.length > want ? taken[taken.length - 1].key : null, total: Number(counted && counted.n) || 0 };
  };

  return { list, get, put, putMany, del, find };
}
