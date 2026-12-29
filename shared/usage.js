// How much of the hosting allowance the office uses, counted inside the app.
//
// The host's own numbers (page requests, server time, live events, stored bytes)
// are not readable from inside the Worker, so the app counts what it can see:
// every request that reaches it, the time it spends answering, every storage
// call it makes and every live event it sends. The counts sit in memory and are
// written out as they pile up, so counting never becomes the cost it is there to
// watch.
//
// A day's counts live in a small object of their own, office/usage/<day>.json.
// They used to share the big office record, and every save writes that whole
// record back, so a save landing at the same moment wiped the counts out: on the
// live office a real crew day read about half of what it had really used. A file
// of its own has no save to compete with.
//
// A request counts as it lands, but it does not always have to write. A request
// that makes a storage call (a write, a listing or a delete) writes its counts at
// the end of that request, because that is the moment the day's limit matters and
// the number has to be current. A plain page view makes no storage call, so its
// count waits in memory until twenty page views have gathered, or until someone
// reads the meter. The day file is added to with a conditional write, so two
// copies writing at the same moment add to each other instead of wiping each
// other out. The price is small and the Usage page says it: a copy of the app that
// stops can lose the page views it was holding, nineteen at most.
export const PLANS = {
  free: {
    id: 'free',
    label: 'Free plan',
    requestsDay: 20_000,
    requestsMonth: 200_000,
    serverMsDay: 17 * 60_000,
    liveEventsDay: 2_000_000,
    filesBytes: 2 * 1024 ** 3,
    /* Writes, listings and deletes together, the calls the host counts against
       the daily allowance. This is the number that paused the site on Dec 10. */
    storageCallsDay: 5_000,
  },
  paid: {
    id: 'paid',
    label: 'Paid plan (5 times the free allowance)',
    requestsDay: 100_000,
    requestsMonth: 1_000_000,
    serverMsDay: 85 * 60_000,
    liveEventsDay: 10_000_000,
    filesBytes: 10 * 1024 ** 3,
    storageCallsDay: 25_000,
  },
};

/* The office is on the free allowance until the plan is upgraded. Changing this
   one word moves every number in the panel. */
export const CURRENT_PLAN = 'free';
export const currentPlan = () => PLANS[CURRENT_PLAN] || PLANS.free;

/* How long a day's counts are kept. The panel shows a week, and a month is read
   for its total, so five weeks is plenty. */
const KEEP_DAYS = 36;
/* A storage call is written at once: it is the cost the panel exists to watch, and
   the day's limit is checked with it. */
const BATCH = 1;
/* Plain page views are cheaper than the write that records them, so they gather
   and a write carries twenty at a time. Up to nineteen can be waiting. */
const PLAIN_BATCH = 20;
const TAIL_MS = 0;
const MEASURE_EVERY_MS = 60 * 60_000;

const COUNTED = ['requests', 'ms', 'liveEvents', 'writes', 'lists', 'deletes', 'reads'];
/* The calls that cost the office a storage write-and-list: a write, a listing or
   a delete. A read is cheaper and is shown only as a note. */
const CALLS = ['writes', 'lists', 'deletes'];
const OPERATIONS = [...CALLS, 'requests', 'reads'];

export const dayKey = (date = new Date()) => new Date(date).toISOString().slice(0, 10);

const blank = () => ({ requests: 0, ms: 0, liveEvents: 0, writes: 0, lists: 0, deletes: 0, reads: 0 });

const number = (row, key) => (Number(row && row[key]) || 0);
const operations = (row) => OPERATIONS.reduce((sum, key) => sum + number(row, key), 0);
export const storageCalls = (row) => CALLS.reduce((sum, key) => sum + number(row, key), 0);

const merge = (into, take) => {
  for (const key of COUNTED) into[key] = number(into, key) + number(take, key);
  return into;
};

let pending = blank();
/* The write that is waiting for the office to go quiet, if one is set. */
let tail = null;

export const note = ({ requests = 0, ms = 0, liveEvents = 0, writes = 0, lists = 0, deletes = 0, reads = 0 } = {}) => {
  const add = { requests, ms, liveEvents, writes, lists, deletes, reads };
  if (!operations(add) && !Number(ms) && !Number(liveEvents)) return;
  merge(pending, add);
};

export const pendingNow = () => ({ ...pending });

/* A save writes the office record anyway, so the counts it has gathered ride in
   that same write and cost no meter write at all. The counts are taken out of
   memory here and folded into the record inside the save's own update. */
export const takePending = () => {
  const take = pendingNow();
  if (!operations(take) && !number(take, 'ms') && !number(take, 'liveEvents')) return null;
  pending = blank();
  return take;
};
export const keepBack = (take) => {
  if (take) merge(pending, take);
};
/* A request whose counts rode in a record write is already counted, so the
   request itself must not be counted again at the end. Each fold takes one
   signal, and the request that reads it leaves its own count out. */
let folded = 0;
export const takeFold = () => {
  if (folded <= 0) return false;
  folded -= 1;
  return true;
};
/* A request that has just folded its counts into a save has nothing left worth a
   write of its own: the last call or two it makes go out with the next request,
   which writes them anyway. One save, two counted calls. */
let settled = 0;
export const settle = () => {
  settled += 1;
};
export const foldInto = (doc, take) => {
  if (!take || !doc) return;
  folded += 1;
  doc.usage = doc.usage && typeof doc.usage === 'object' ? doc.usage : {};
  const byDay = doc.usage.days && typeof doc.usage.days === 'object' ? doc.usage.days : (doc.usage.days = {});
  const key = dayKey();
  const row = blank();
  merge(row, byDay[key]);
  merge(row, take);
  byDay[key] = row;
  const keys = Object.keys(byDay).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete byDay[old];
};

/* The office checks its own day: 70% of the storage allowance is a warning, 85%
   is urgent and 100% is over, the point where the host may pause the site. The
   check runs on every meter write, which is to say on every request, and a
   change of level is written into the office once so every phone can show it. */
const LEVELS = ['warn', 'urgent', 'over'];
export const dayLevel = (calls, cap = currentPlan().storageCallsDay) => {
  const share = Number(cap) > 0 ? (Number(calls) || 0) / Number(cap) : 0;
  if (share >= 1) return 'over';
  if (share >= 0.85) return 'urgent';
  if (share >= 0.7) return 'warn';
  return '';
};
const rank = (level) => LEVELS.indexOf(String(level || ''));

/* Is anything waiting that is worth a write now? A storage call is; page views
   are once twenty have gathered. */
export const ready = () => storageCalls(pending) >= BATCH || number(pending, 'requests') >= PLAIN_BATCH;

/* Is anything waiting at all? */
const waiting = () => Boolean(operations(pending)) || Boolean(number(pending, 'ms')) || Boolean(number(pending, 'liveEvents'));

/* Write what is waiting. `days` is the day-file store ({ list, get, put, del });
   without one, the counts go into the office record, the way the laptop server
   does it, where there is no bucket of its own. */
export const write = async (store, { days = null, force = false } = {}) => {
  if (!force && !ready()) return false;
  const take = pendingNow();
  if (!operations(take) && !take.ms && !take.liveEvents) return false;
  pending = blank();
  const key = dayKey();
  try {
    if (days && typeof days.get === 'function' && typeof days.put === 'function') {
      /* The meter's own read and write are added to the day's numbers by hand, in
         the row below. They are not passed through the office's counting bucket:
         a write that counts itself would ask for another write on the next
         request, and the meter would then write on every page view it exists to
         count. */
      /* The day file holds the whole day, so it is read, added to and written
         back, and the write only lands on the copy that was just read. A copy
         that loses the race adds its counts to the newer numbers instead of
         erasing them. */
      let lost = false;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const kept = (await days.get(key)) || null;
        const row = blank();
        merge(row, kept);
        merge(row, take);
        /* This write and the read before it, counted as the office's own. */
        row.writes = number(row, 'writes') + 1;
        row.reads = number(row, 'reads') + 1;
        row.day = key;
        row.at = new Date().toISOString();
        /* The check of the day's limit happens here, where the day's numbers are
           already in hand: no extra read, and one extra write only when the day
           moves into a worse level (at most three a day). */
        const cap = currentPlan().storageCallsDay;
        const level = dayLevel(storageCalls(row), cap);
        const rose = rank(level) > rank(kept && kept.level);
        row.level = level;
        const etag = (kept && (kept[Symbol.for('tsf.etag')] || kept.__etag)) || '';
        const wrote = await days.put(key, row, { etag });
        if (wrote === false) {
          lost = true;
          await new Promise((resolve) => setTimeout(resolve, 8 + Math.floor(Math.random() * 20) * (attempt + 1)));
          continue;
        }
        if (rose && store && typeof store.update === 'function') {
          await store.update((next) => {
            next.usage = next.usage && typeof next.usage === 'object' ? next.usage : {};
            next.usage.warn = { day: key, level, storage: storageCalls(row), cap, at: row.at };
          }).catch(() => null);
        }
        return true;
      }
      if (lost) {
        merge(pending, take);
        return false;
      }
      return true;
    }
    if (!store || typeof store.update !== 'function') {
      merge(pending, take);
      return false;
    }
    await store.update((db) => {
      db.usage = db.usage && typeof db.usage === 'object' ? db.usage : {};
      const byDay = db.usage.days && typeof db.usage.days === 'object' ? db.usage.days : (db.usage.days = {});
      const row = blank();
      merge(row, byDay[key]);
      merge(row, take);
      byDay[key] = row;
      /* The day's limit is checked here too, on a laptop server with no bucket of
         its own, and the notice rides in this same write. */
      const cap = currentPlan().storageCallsDay;
      const level = dayLevel(storageCalls(row), cap);
      const before = db.usage.warn && db.usage.warn.day === key ? db.usage.warn.level : '';
      if (rank(level) > rank(before)) db.usage.warn = { day: key, level, storage: storageCalls(row), cap, at: new Date().toISOString() };
      /* A week of history and a month of totals is plenty for a panel that shows
         a week. */
      const keys = Object.keys(byDay).sort();
      for (const old of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete byDay[old];
    });
    return true;
  } catch (err) {
    /* A failed write keeps the count for next time rather than losing it. */
    merge(pending, take);
    return false;
  }
};

/* Write the gathered counts after the answer has gone back, so the person waiting
   for the page never waits for the meter. A write happens when a storage call was
   made, when twenty plain page views have gathered, or when someone reads the
   meter. The meter counts that write like any other storage call. */
export const schedule = (days, ctx, { store = null } = {}) => {
  if (!days) return null;
  /* A request whose counts rode in a save takes its signal here, whether or not
     anything is still waiting, so the signal cannot skip a later request. */
  if (settled > 0) {
    settled -= 1;
    return null;
  }
  if (!waiting()) return null;
  const work = write(store, { days }).catch(() => false);
  if (ctx && typeof ctx.waitUntil === 'function') {
    try {
      ctx.waitUntil(work);
    } catch (err) {
      /* no way to wait in the background; the write still runs */
    }
  }
  return work;
};

/* Stored bytes are counted at most once an hour: listing a bucket costs the same
   kind of operation the panel is there to watch, so it is not done per look. */
export const measureFiles = async (store, size, { everyMs = MEASURE_EVERY_MS } = {}) => {
  const db = store && typeof store.read === 'function' ? await store.read().catch(() => null) : null;
  const kept = db && db.usage && db.usage.files ? db.usage.files : null;
  const at = Date.parse(String((kept && kept.at) || '')) || 0;
  if (kept && Date.now() - at < everyMs) return kept;
  if (typeof size !== 'function') return kept;
  let counted = null;
  try {
    counted = await size();
  } catch (err) {
    counted = null;
  }
  if (!counted) return kept;
  const files = { ...counted, at: new Date().toISOString() };
  await store.update((next) => {
    next.usage = next.usage && typeof next.usage === 'object' ? next.usage : {};
    next.usage.files = files;
  }).catch(() => null);
  return files;
};

const dayBefore = (days) => {
  const at = new Date(Date.now() - days * 24 * 60 * 60_000);
  return at.toISOString().slice(0, 10);
};

/* The numbers the panel draws: today, this month, the last week, and the bytes
   of the files kept, against the plan. */
export const report = async (store, { size = null, days = null, flushNow = false } = {}) => {
  const plan = currentPlan();
  const todayKey = dayKey();
  const month = todayKey.slice(0, 7);
  const byDay = {};
  /* The day files are listed before the counts are written, so the listing this
     screen makes is counted in that same write and not in a second one. */
  let names = null;
  if (days && typeof days.list === 'function') {
    names = await days.list().catch(() => null);
    note({ lists: 1 });
  }
  /* Stored bytes are measured before the counts are written, for the same reason:
     the listing it makes is counted in that one write and not in a second one. */
  let measured = null;
  if (size && typeof size === 'function') measured = await measureFiles(store, size).catch(() => null);
  if (flushNow) await write(store, { days, force: true });
  const live = pendingNow();
  const db = await store.read();
  const recordDays = db.usage && db.usage.days && typeof db.usage.days === 'object' ? db.usage.days : {};

  if (days && typeof days.list === 'function' && names) {
    const known = (Array.isArray(names) ? names : [])
      .map((name) => String(name).replace(/\.json$/, ''))
      .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
    /* Only the days the panel shows are read: today, this month and a week. */
    const weekFrom = dayBefore(6);
    const wanted = known.filter((day) => day === todayKey || day.startsWith(month) || day >= weekFrom).sort();
    const read = await Promise.all(wanted.map(async (day) => [day, await days.get(day).catch(() => null)]));
    for (const [day, row] of read) if (row && typeof row === 'object') byDay[day] = row;
    /* The reads are the cheaper kind; they ride out with the next write. */
    note({ reads: wanted.length });
    /* Day files past the shelf are removed, a few at a time, so reading the meter
       never turns into the cost it is meant to show. */
    if (typeof days.del === 'function') {
      const shelf = dayBefore(KEEP_DAYS);
      for (const day of known.filter((name) => name < shelf).slice(0, 3)) await days.del(day).catch(() => false);
    }
  }
  /* The office record holds the counts this app wrote before this build, and no
     save writes them any more, so they are added to the day's file rather than
     replacing it. The day the new counting started is the one day that has both. */
  for (const [day, row] of Object.entries(recordDays)) {
    const kept = blank();
    merge(kept, row);
    merge(kept, byDay[day]);
    byDay[day] = kept;
  }

  const today = blank();
  merge(today, byDay[todayKey]);
  /* What this copy of the app has counted and not written yet. */
  merge(today, live);

  let monthRequests = 0;
  for (const [day, row] of Object.entries(byDay)) if (day.startsWith(month)) monthRequests += number(row, 'requests');
  monthRequests += live.requests;

  const history = Object.entries({ ...byDay, [todayKey]: today })
    .sort(([a], [b]) => String(b).localeCompare(String(a)))
    .slice(0, 7)
    .map(([day, row]) => ({
      day,
      requests: number(row, 'requests'),
      ms: number(row, 'ms'),
      liveEvents: number(row, 'liveEvents'),
      storage: storageCalls(row),
    }));

  let files = measured || (db.usage && db.usage.files ? db.usage.files : null);

  return {
    ok: true,
    plan,
    today: {
      day: todayKey,
      requests: number(today, 'requests'),
      ms: number(today, 'ms'),
      liveEvents: number(today, 'liveEvents'),
      writes: number(today, 'writes'),
      lists: number(today, 'lists'),
      deletes: number(today, 'deletes'),
      reads: number(today, 'reads'),
      storage: storageCalls(today),
    },
    month: { requests: monthRequests },
    history,
    files,
    /* The office's own check of the day's storage limit, once a level is reached. */
    warn: db.usage && db.usage.warn ? db.usage.warn : null,
    /* How the numbers are made, so the screen can say it plainly. */
    counting: {
      batch: BATCH,
      plainBatch: PLAIN_BATCH,
      tailMs: TAIL_MS,
      storage: Boolean(days),
      exact: true,
    },
  };
};

export const percentOf = (used, allowed) => {
  const cap = Number(allowed) || 0;
  if (!cap) return 0;
  return Math.max(0, Math.round((Number(used) || 0) / cap * 1000) / 10);
};
