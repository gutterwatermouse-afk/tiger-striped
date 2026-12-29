// Backups: a copy of the office record beside the live one, so a wrong import,
// a bad save or a mistaken delete can be rolled back. A copy is taken at most
// once an hour and once a day; the last day of hourly copies and the last
// fifteen daily copies are kept and the rest are pruned. That is enough to undo
// a day's mistake and to go back two weeks, and it keeps the copies at about
// half the space they took, which the free plan's storage pays for. The storage
// is passed in (Node files on the laptop, R2 objects in the cloud), so both run
// the same code.
const HOUR_KEEP = 24;
const DAY_KEEP = 15;

const hourStamp = (date) => date.toISOString().slice(0, 13).replace(/[-:T]/g, '');
const dayStamp = (date) => date.toISOString().slice(0, 10).replace(/-/g, '');

/* The names of this hour's and this day's copies. A caller that keeps these in
   the office record can tell that a copy is due without listing the bucket. */
export const backupStamps = (date = new Date()) => ({ hour: `h-${hourStamp(date)}`, day: `d-${dayStamp(date)}` });
const SAFE_KEY = /^[hd]-\d{8,10}$/;

export function createBackups(io) {
  // io: { list(): [{ key, size, at }], read(key): string|null, write(key, text),
  //       remove(key) } — every method may be async.
  let lastHour = '';

  const keys = async () => (await io.list()).map((row) => String(row.key || ''));

  const prune = async (all) => {
    const hourly = all.filter((key) => /^h-\d{10}$/.test(key)).sort().reverse();
    const daily = all.filter((key) => /^d-\d{8}$/.test(key)).sort().reverse();
    let removed = 0;
    for (const key of hourly.slice(HOUR_KEEP)) {
      await io.remove(key);
      removed += 1;
    }
    for (const key of daily.slice(DAY_KEEP)) {
      await io.remove(key);
      removed += 1;
    }
    return removed;
  };

  /* The office record may be given, or a function that gathers it. The function
     is only called when a copy is really due, so a save that needs no copy costs
     no reading of the rows: once an hour instead of once a save. */
  const snapshot = async (source, { force = false } = {}) => {
    const now = new Date();
    const hourKey = `h-${hourStamp(now)}`;
    if (!force && hourKey === lastHour) return null;
    let doc = null;
    try {
      doc = typeof source === 'function' ? await source() : source;
    } catch (err) {
      return null;
    }
    if (!doc || typeof doc !== 'object') return null;
    /* A save that carries no office record (a sign-in being written, say) is
       not a moment worth restoring to: the copy would be empty. */
    if (!doc.workspace || typeof doc.workspace !== 'object') return null;
    lastHour = hourKey;
    const dayKey = `d-${dayStamp(now)}`;
    const text = JSON.stringify(doc);
    /* One listing answers both questions (is this hour kept, is this day kept)
       and feeds the pruning as well. */
    const have = await keys();
    let wrote = false;
    let added = 0;
    if (!have.includes(hourKey) || force) {
      await io.write(hourKey, text);
      if (!have.includes(hourKey)) added += 1;
      wrote = true;
    }
    if (!have.includes(dayKey)) {
      await io.write(dayKey, text);
      added += 1;
      wrote = true;
    }
    const removed = wrote ? await prune([...have, hourKey, dayKey]) : 0;
    /* The caller keeps this in the office record: the newest copy's time and how
       many are kept, so a status page never has to list the folder to say either. */
    return { key: hourKey, at: now.toISOString(), count: Math.max(0, have.length + added - removed) };
  };

  const list = async () =>
    (await io.list())
      .filter((row) => SAFE_KEY.test(String(row.key || '')))
      .sort((a, b) => String(b.key).localeCompare(String(a.key)));

  const read = async (key) => {
    const clean = String(key || '');
    if (!SAFE_KEY.test(clean)) return null;
    const text = await io.read(clean);
    if (!text) return null;
    try {
      const doc = JSON.parse(text);
      return doc && typeof doc === 'object' ? doc : null;
    } catch (err) {
      return null;
    }
  };

  return { snapshot, list, read, stamp: backupStamps };
}

/* The same backup store on an R2-style bucket (Cloudflare Worker or a local
   stand-in), under one prefix. */
export function createBucketBackups(bucket, prefix = 'office/backups/') {
  const PREFIX = prefix.endsWith('/') ? prefix : `${prefix}/`;
  return createBackups({
    list: async () => {
      const found = [];
      let cursor;
      do {
        const page = await bucket.list({ prefix: PREFIX, cursor, limit: 1000 });
        for (const object of page.objects || []) {
          found.push({ key: object.key.slice(PREFIX.length).replace(/\.json$/, ''), size: object.size, at: object.uploaded });
        }
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return found;
    },
    read: async (key) => {
      const object = await bucket.get(`${PREFIX}${key}.json`);
      return object ? object.text() : null;
    },
    write: async (key, text) => {
      await bucket.put(`${PREFIX}${key}.json`, text, {
        httpMetadata: { contentType: 'application/json; charset=utf-8' },
      });
    },
    remove: async (key) => {
      await bucket.delete(`${PREFIX}${key}.json`);
    },
  });
}
