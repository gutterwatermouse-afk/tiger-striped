// Cloudflare Worker build: the same static app, the same shared API, backed by R2
// for the office records and the platform's realtime rooms for live updates.
import { createStore } from '../shared/store.js';
import { createBucketBackups } from '../shared/backups.js';
import { runScheduledOffsiteBackup } from '../shared/offsite.js';
import { createPhotos } from '../shared/photos.js';
import { createSessions } from '../shared/sessions.js';
import { createRows, assemble, hasRows } from '../shared/rows.js';
import { d1Rows } from '../shared/d1-rows.js';
import { createAuth } from '../shared/auth.js';
import { createShares } from '../shared/shares.js';
import { createEmail } from '../shared/email.js';
import { note as noteUsage, schedule as scheduleUsage, takeFold } from '../shared/usage.js';
import { createSms } from '../shared/sms.js';
import { WorkerMailer } from 'worker-mailer';
import { handleApi, sweepBookingReminders, sweepReviewRequests, sweepRetention } from '../shared/api.js';
import { specialDoorLimit } from '../shared/rate-limit.js';
import { markStagingHtml, siteEnvironment } from '../shared/environment.js';
import { handleRenoAi, handleRenoAction, handleStoreAi, handleRenoSweep, handleRenoInsights, handleRenoSat, handleRenoStatus, handleRenoChoices } from '../shared/reno-ai.js';
import { handleAtlasAi } from '../shared/atlas-ai.js';
import { handleRenoVideo } from '../shared/reno-video.js';
import { handleReceiptAi } from '../shared/receipt-ai.js';
import { createStorePayments } from '../shared/store-payments.js';
import { handleMeasureAi } from '../shared/measure-ai.js';
import { handleJobber } from '../shared/jobber.js';
import { handleTdRoute } from '../shared/td-route.js';
import { createRealtimeTicket, publishRealtime } from '../freebuff-realtime/server.js';
import sharePage from '../share.html';

const OWNER_EMAIL = 'gutterwatermouse@gmail.com';

// The edge answers from the data centre nearest the phone. `request.cf` carries the
// city on a plain Cloudflare Worker; where the host does not pass it through, the
// last part of the cf-ray header names the same centre, so the code is mapped here.
const COLO = {
  YYC: ['Calgary', 'Alberta', 'CA'],
  YEG: ['Edmonton', 'Alberta', 'CA'],
  YXE: ['Saskatoon', 'Saskatchewan', 'CA'],
  YQR: ['Regina', 'Saskatchewan', 'CA'],
  YWG: ['Winnipeg', 'Manitoba', 'CA'],
  YVR: ['Vancouver', 'British Columbia', 'CA'],
  YYZ: ['Toronto', 'Ontario', 'CA'],
  YOW: ['Ottawa', 'Ontario', 'CA'],
  YUL: ['Montréal', 'Québec', 'CA'],
  YHZ: ['Halifax', 'Nova Scotia', 'CA'],
  YYT: ["St. John's", 'Newfoundland', 'CA'],
  SEA: ['Seattle', 'Washington', 'US'],
  PDX: ['Portland', 'Oregon', 'US'],
  SFO: ['San Francisco', 'California', 'US'],
  LAX: ['Los Angeles', 'California', 'US'],
  SAN: ['San Diego', 'California', 'US'],
  LAS: ['Las Vegas', 'Nevada', 'US'],
  SLC: ['Salt Lake City', 'Utah', 'US'],
  DEN: ['Denver', 'Colorado', 'US'],
  PHX: ['Phoenix', 'Arizona', 'US'],
  DFW: ['Dallas', 'Texas', 'US'],
  IAH: ['Houston', 'Texas', 'US'],
  ORD: ['Chicago', 'Illinois', 'US'],
  MSP: ['Minneapolis', 'Minnesota', 'US'],
  DTW: ['Detroit', 'Michigan', 'US'],
  ATL: ['Atlanta', 'Georgia', 'US'],
  MIA: ['Miami', 'Florida', 'US'],
  BOS: ['Boston', 'Massachusetts', 'US'],
  JFK: ['New York', 'New York', 'US'],
  EWR: ['Newark', 'New Jersey', 'US'],
  IAD: ['Ashburn', 'Virginia', 'US'],
  PHL: ['Philadelphia', 'Pennsylvania', 'US'],
  CLT: ['Charlotte', 'North Carolina', 'US'],
  BNA: ['Nashville', 'Tennessee', 'US'],
  AUS: ['Austin', 'Texas', 'US'],
  STL: ['St. Louis', 'Missouri', 'US'],
  MCI: ['Kansas City', 'Missouri', 'US'],
  CLE: ['Cleveland', 'Ohio', 'US'],
  PIT: ['Pittsburgh', 'Pennsylvania', 'US'],
  IND: ['Indianapolis', 'Indiana', 'US'],
  LHR: ['London', 'England', 'GB'],
  FRA: ['Frankfurt', 'Hesse', 'DE'],
  AMS: ['Amsterdam', 'North Holland', 'NL'],
  CDG: ['Paris', 'Île-de-France', 'FR'],
  SYD: ['Sydney', 'New South Wales', 'AU'],
  NRT: ['Tokyo', 'Chiba', 'JP'],
};

// The office records live in one JSON object in the site's R2 bucket, the same shape
// the laptop server keeps in .data/store.json. Reads and writes are serialised by
// createStore, so a single blob is enough.
const STORE_KEY = 'office/store.json';

/* The mark a record carries from the copy it was read from, so a save can say
   "only if nobody changed it since". It is a symbol, so it never reaches the
   saved JSON. */
const ETAG = Symbol.for('tsf.etag');
const mark = (value, etag) => {
  if (value && typeof value === 'object' && etag) {
    try {
      Object.defineProperty(value, ETAG, { value: etag, configurable: true, enumerable: false, writable: true });
    } catch (err) {
      /* a frozen object simply saves unconditionally */
    }
  }
  return value;
};

export function r2io(bucket) {
  return {
    async load() {
      if (!bucket) return null;
      const object = await bucket.get(STORE_KEY);
      if (!object) return null;
      try {
        return mark(await object.json(), object.etag);
      } catch (err) {
        return null;
      }
    },
    /* A save is made conditional on the copy this request read. If another copy
       wrote the record in the meantime the bucket refuses, `put` answers null,
       and the store builds the change again on the newer record. Before this, a
       blind write let two busy copies overwrite each other: that is why a rush of
       sign-ins lost most of its sessions and the office looked shut. */
    async save(doc, options = {}) {
      if (!bucket) throw new Error('The R2 FILES binding is missing.');
      const etag = doc && doc[ETAG];
      const written = await bucket.put(STORE_KEY, JSON.stringify(doc), {
        httpMetadata: { contentType: 'application/json; charset=utf-8' },
        ...(etag ? { onlyIf: { etagMatches: etag } } : {}),
        /* The caller has already counted this write in its own folded counts. */
        ...(options && options.count === false ? { count: false } : {}),
      });
      /* The bucket answers null for exactly one reason: the copy it held was not
         the copy this request read. Anything else is an error above. */
      if (written === null) {
        const err = new Error('The office record changed while this request had it.');
        err.conflict = true;
        throw err;
      }
      if (written && written.etag) mark(doc, written.etag);
    },
  };
}

/* Every storage call the office makes is counted for the usage panel: writes,
   listings and deletes are the calls that come out of the host's daily allowance,
   and a read is the cheaper kind. Wrapping the bucket keeps the counting in one
   place instead of in every screen. */
function countedBucket(bucket) {
  if (!bucket) return bucket;
  return {
    get: (...args) => {
      noteUsage({ reads: 1 });
      return bucket.get(...args);
    },
    /* A save counts its own record write in the counts it folds into that write,
       so the write itself is marked `count: false` and is not counted twice. The
       mark never reaches the bucket. */
    put: (...args) => {
      const options = args[2] && typeof args[2] === 'object' ? args[2] : null;
      const counted = !(options && options.count === false);
      if (counted) noteUsage({ writes: 1 });
      if (!options || options.count === undefined) return bucket.put(...args);
      const clean = { ...options };
      delete clean.count;
      return bucket.put(args[0], args[1], clean);
    },
    delete: (...args) => {
      noteUsage({ deletes: 1 });
      return bucket.delete(...args);
    },
    list: (...args) => {
      noteUsage({ lists: 1 });
      return bucket.list(...args);
    },
  };
}

/* A day's counts live in their own small object, office/usage/<day>.json, which no
   save writes, so a save landing at the same moment cannot wipe them out. */
const USAGE_PREFIX = 'office/usage/';

function usageDaysFor(bucket) {
  return {
    list: async () => {
      const days = [];
      let cursor;
      do {
        const page = await bucket.list({ prefix: USAGE_PREFIX, cursor, limit: 1000 });
        for (const object of page.objects || []) days.push(object.key.slice(USAGE_PREFIX.length).replace(/\.json$/, ''));
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return days;
    },
    get: async (day) => {
      const object = await bucket.get(`${USAGE_PREFIX}${day}.json`);
      if (!object) return null;
      try {
        return mark(await object.json(), object.etag);
      } catch (err) {
        return null;
      }
    },
    /* The day's counts are added to a copy another request may be writing at the
       same moment, so the write is conditional too: a losing copy adds its counts
       to the newer numbers instead of wiping them. `false` means it lost. */
    put: async (day, row, { etag = '' } = {}) => {
      const written = await bucket.put(`${USAGE_PREFIX}${day}.json`, JSON.stringify(row), {
        httpMetadata: { contentType: 'application/json; charset=utf-8' },
        ...(etag ? { onlyIf: { etagMatches: etag } } : {}),
      });
      /* Only a refused precondition (null) counts as a loss. */
      return written !== null;
    },
    del: async (day) => {
      await bucket.delete(`${USAGE_PREFIX}${day}.json`);
    },
  };
}

/* The laptop server runs the booking reminder and review request sweeps on a
   ten-minute timer. A deployed Worker has no long-lived timer, so it checks the
   same two sweeps when a request arrives, at most once in ten minutes per
   running copy. A cron trigger can also call scheduled() where the host
   provides one. Sweeps run outside the request's usage counts and write only
   when a reminder or review request is due. */
const SWEEP_EVERY_MS = 10 * 60_000;
const DEFAULT_APP_ORIGIN = 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page';
let sweepLastAt = 0;
let sweepStatus = { at: 0, finishedAt: 0, ok: false, reminded: 0, asked: 0, error: '' };

function sweepRowsFor(FILES, env) {
  const ROW_PREFIX = 'office/rows/';
  const r2Rows = {
    list: async (collection) => {
      const head = `${ROW_PREFIX}${collection}/`;
      const found = [];
      let cursor;
      do {
        const page = await FILES.list({ prefix: head, cursor, limit: 1000 });
        for (const object of page.objects || []) found.push(object.key.slice(head.length));
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return found;
    },
    get: async (collection, key) => {
      const object = await FILES.get(`${ROW_PREFIX}${collection}/${key}`);
      return object ? object.text() : null;
    },
    put: async (collection, key, text) => {
      await FILES.put(`${ROW_PREFIX}${collection}/${key}`, text, {
        httpMetadata: { contentType: 'application/json; charset=utf-8' },
      });
    },
    del: async (collection, key) => {
      await FILES.delete(`${ROW_PREFIX}${collection}/${key}`);
    },
  };
  return createRows(env.DB ? d1Rows(env.DB, { fallback: r2Rows }) : r2Rows);
}

async function runScheduledSweeps(env, appOrigin = '') {
  const started = Date.now();
  let reminded = 0;
  let asked = 0;
  let retained = 0;
  const finish = (ok, error = '') => {
    sweepStatus = { at: started, finishedAt: Date.now(), ok, reminded, asked, retained, error };
    return sweepStatus;
  };
  if (!env || !env.FILES) return finish(false, 'Storage is not configured.');
  try {
  const FILES = env.FILES;
  const store = createStore(r2io(FILES));
  const rows = sweepRowsFor(FILES, env);
  const indexedStore = Object.create(store);
  indexedStore.read = async () => {
    const doc = await store.read();
    if (typeof rows.useIndex === 'function') rows.useIndex(doc && doc.rowIndex);
    return doc;
  };
  const doc = await indexedStore.read().catch(() => null);
  if (!doc) return finish(true);
  // Real mail with no API key: the office's own mailbox over SMTP, or Resend.
  const gmailUser = String(env.GMAIL_USER || (env.GMAIL_APP_PASSWORD ? OWNER_EMAIL : '')).trim();
  const gmailPass = String(env.GMAIL_APP_PASSWORD || '').trim();
  const smtpHost = String(env.SMTP_HOST || (gmailUser && gmailPass ? 'smtp.gmail.com' : '')).trim();
  const smtpPort = Number(env.SMTP_PORT) || 465;
  const smtp = smtpHost ? {
    host: smtpHost,
    port: smtpPort,
    secure: String(env.SMTP_SECURE || (smtpPort === 587 ? 'no' : 'yes')).trim().toLowerCase() !== 'no',
    username: env.SMTP_USER || gmailUser,
    password: env.SMTP_PASS || gmailPass,
    from: env.SMTP_FROM || env.SMTP_USER || gmailUser || '',
  } : null;
  const email = createEmail(indexedStore, {
    apiKey: env.RESEND_API_KEY || '',
    from: env.EMAIL_FROM || (env.RESEND_API_KEY ? 'Tiger Striped <onboarding@resend.dev>' : 'Tiger Striped <office@tiger-striped.local>'),
    smtp,
    deliverSmtp: smtp ? async ({ to, subject, text, attachments }) => {
      await WorkerMailer.send(
        {
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          startTls: !smtp.secure,
          credentials: { username: smtp.username, password: smtp.password },
          authType: ['plain', 'login'],
        },
        {
          from: smtp.from,
          to,
          subject,
          text,
          attachments: attachments.map((a) => ({ filename: a.filename, content: a.content, mimeType: a.contentType })),
        },
      );
      return { id: null };
    } : null,
  });
  const sms = createSms({
    accountSid: env.TWILIO_ACCOUNT_SID || '',
    authToken: env.TWILIO_AUTH_TOKEN || '',
    from: env.TWILIO_FROM || '',
    textbeltKey: env.TEXTBELT_KEY || '',
  });
  const origin = env.APP_ORIGIN || appOrigin || DEFAULT_APP_ORIGIN;
  const errors = [];
  try {
    const result = await sweepBookingReminders({ store: indexedStore, email, appOrigin: origin, ownerEmail: OWNER_EMAIL, db: doc });
    reminded = Array.isArray(result?.reminded) ? result.reminded.length : 0;
  } catch (err) {
    errors.push(`booking: ${String(err?.message || err)}`);
  }
  try {
    const result = await sweepReviewRequests({ store: indexedStore, email, sms, rows, db: doc });
    asked = Array.isArray(result?.asked) ? result.asked.length : 0;
  } catch (err) {
    errors.push(`review: ${String(err?.message || err)}`);
  }
  try {
    /* The retention sweep needs only the photo folder listing and removal. */
    const sweepPhotos = createPhotos({
      put: async () => null,
      get: async () => null,
      listInfo: async () => {
        const found = [];
        let cursor;
        do {
          const page = await FILES.list({ prefix: 'office/photos/', cursor, limit: 1000 });
          for (const object of page.objects || []) {
            found.push({
              key: String(object.key || '').slice('office/photos/'.length),
              at: object.uploaded instanceof Date ? object.uploaded.toISOString() : String(object.uploaded || ''),
            });
          }
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        return found;
      },
      del: async (key) => {
        await FILES.delete(`office/photos/${key}`);
      },
    });
    const done = await sweepRetention({ store: indexedStore, rows, photos: sweepPhotos, now: Date.now() });
    retained = Number(done && done.total) || 0;
  } catch (err) {
    errors.push(`retention: ${String(err?.message || err)}`);
  }
  try {
    const backupsSweep = createBucketBackups(FILES, 'office/backups/');
    await runScheduledOffsiteBackup({ env, store: indexedStore, rows, backups: backupsSweep });
  } catch (err) {
    errors.push(`off-site: ${String(err?.message || err)}`);
  }
  return finish(errors.length === 0, errors.join('; '));
  } catch (err) {
    return finish(false, String(err?.message || err));
  }
}

function scheduleSweeps(env, origin, ctx) {
  if (!env || !env.FILES) return;
  const now = Date.now();
  if (now - sweepLastAt < SWEEP_EVERY_MS) return;
  sweepLastAt = now;
  const work = runScheduledSweeps(env, origin).catch((err) => {
    sweepStatus = { at: now, finishedAt: Date.now(), ok: false, reminded: 0, asked: 0, error: String(err?.message || err) };
    return sweepStatus;
  });
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(work);
}

export default {
  async scheduled(controller, env, ctx) {
    sweepLastAt = Date.now();
    const work = runScheduledSweeps(env, env.APP_ORIGIN || DEFAULT_APP_ORIGIN).catch((err) => {
      sweepStatus = { at: Date.now(), finishedAt: Date.now(), ok: false, reminded: 0, asked: 0, error: String(err?.message || err) };
      return sweepStatus;
    });
    if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(work);
    else await work;
  },
  async fetch(request, env, ctx) {
    /* Every request that reaches the app is counted for the usage panel, with the
       time the app spends answering it. The count is written by the next save. */
    const usageStarted = Date.now();
    let usageDays = null;
    let usageStore = null;
    try {
    const url = new URL(request.url);
    const staging = siteEnvironment(url.hostname, env.TSF_ENVIRONMENT || '') === 'staging';
    /* Sweeps are due every ten minutes, the same as the laptop server's timer. */
    scheduleSweeps(env, url.origin, ctx);
    /* The office's own bucket, wrapped so every call it makes is counted, and the
       store that keeps a day's counts. */
    const FILES = countedBucket(env.FILES);
    /* The meter's own day file is written through the plain bucket, not the
       counted one: its own write is added to the day's numbers by hand, so it is
       counted once and does not ask for a write of its own on the next request. */
    usageDays = env.FILES ? usageDaysFor(env.FILES) : null;

    if (url.pathname.startsWith('/api/')) {
      /* Edge location, photos, AI helpers and the Jobber link are answered
         outside the main handler; they get the same door gate, by address. */
      const special = specialDoorLimit(request, url.pathname);
      if (!special.ok) {
        return new Response(JSON.stringify({ ok: false, error: 'Too many requests. Try again shortly.', retryAfter: special.retryAfter }), {
          status: 429,
          headers: { 'content-type': 'application/json; charset=utf-8', 'retry-after': String(special.retryAfter), 'cache-control': 'no-store' },
        });
      }
      // Where this request actually landed. Answered by the edge itself, with no
      // storage read, so the app can show the nearest city and the round trip even
      // when the record store is unreachable.
      if (url.pathname === '/api/edge') {
        const cf = request.cf || {};
        // The centre's three-letter code is only readable on the finished response
        // (the host sets it after the Worker returns), so the table travels with the
        // answer and the app matches the code from the cf-ray header on its own fetch.
        return new Response(
          JSON.stringify({
            ok: true,
            colo: cf.colo || '',
            city: cf.city || '',
            region: cf.region || '',
            country: cf.country || '',
            continent: cf.continent || '',
            timezone: cf.timezone || '',
            colos: COLO,
            storage: Boolean(FILES),
            database: Boolean(env.DB),
            realtime: Boolean(env.REALTIME),
            sweeps: sweepStatus,
            now: new Date().toISOString(),
          }),
          {
            headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
          }
        );
      }
      /* Pictures kept beside the record, opened by their address. The keys are
         random and unguessable, and the same address is already shown on the job
         and in the homeowner's portal. */
      if (url.pathname.startsWith('/api/photo/')) {
        const key = url.pathname.slice('/api/photo/'.length);
        if (!/^p-[a-f0-9]{24}\.(png|jpg|webp|gif|mp4|webm|ogv|ogg|mov|mp3|wav|m4a|aac)$/.test(key)) {
          return new Response('Not found', { status: 404 });
        }
        const object = await FILES.get(`office/photos/${key}`);
        if (!object) return new Response('Not found', { status: 404 });
        return new Response(object.body, {
          headers: {
            'content-type': object.httpMetadata?.contentType || 'image/jpeg',
            'cache-control': 'public, max-age=31536000, immutable',
          },
        });
      }
      if (!FILES) {
        return new Response(JSON.stringify({ error: 'Storage is not configured for this site.' }), {
          status: 503,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
        });
      }
      /* Copies of the record sit in the same bucket, under office/backups, at
         most once an hour and once a day; the last two days of hours and
         thirty days are kept. A restore puts the office data back and leaves
         every sign-in alone. */
      const PREFIX = 'office/backups/';
      const backups = createBucketBackups(FILES, PREFIX);
      /* A phone picture is kept as its own object in the bucket, so the record
         only grows by the address of the photo, not by its bytes. */
      const photos = createPhotos({
        put: async (key, bytes) => {
          await FILES.put(`office/photos/${key}`, bytes, { httpMetadata: { contentType: ({ png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac' })[key.split('.').pop()] || 'image/jpeg' } });
        },
        get: async (key) => {
          const object = await FILES.get(`office/photos/${key}`);
          if (!object) return null;
          return { bytes: new Uint8Array(await object.arrayBuffer()), type: object.httpMetadata?.contentType || 'image/jpeg' };
        },
        /* The zip export lists every photo object; the retention sweep also
           needs the day each object arrived. */
        listInfo: async () => {
          const found = [];
          let cursor;
          do {
            const page = await FILES.list({ prefix: 'office/photos/', cursor, limit: 1000 });
            for (const object of page.objects || []) {
              found.push({
                key: String(object.key || '').slice('office/photos/'.length),
                at: object.uploaded instanceof Date ? object.uploaded.toISOString() : String(object.uploaded || ''),
              });
            }
            cursor = page.truncated ? page.cursor : undefined;
          } while (cursor);
          return found;
        },
        del: async (key) => {
          await FILES.delete(`office/photos/${key}`);
        },
        /* The quota needs the size of the picture store, so the bucket is asked
           to list its photo objects and the sizes are added up. */
        size: async () => {
          let total = 0;
          let cursor;
          do {
            const page = await FILES.list({ prefix: 'office/photos/', cursor, limit: 1000 });
            for (const object of page.objects || []) total += Number(object.size) || 0;
            cursor = page.truncated ? page.cursor : undefined;
          } while (cursor);
          return total;
        },
      });
      /* Customers, jobs and invoices as rows of their own in the bucket: a save
         writes only the rows that changed, so one job is one small object. */
      const ROW_PREFIX = 'office/rows/';
      /* One listing of the row folder answers every collection, and is kept for
         the rest of the request: reading the office asks for each list in turn,
         and fifteen listings cost fifteen storage calls where one will do. */
      let rowKeys = null;
      const allRowKeys = async () => {
        if (rowKeys) return rowKeys;
        const found = [];
        let cursor;
        do {
          const page = await FILES.list({ prefix: ROW_PREFIX, cursor, limit: 1000 });
          for (const object of page.objects || []) found.push(object.key.slice(ROW_PREFIX.length));
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        rowKeys = found;
        return rowKeys;
      };
      const r2Rows = {
        list: async (collection) => {
          const head = `${collection}/`;
          return (await allRowKeys())
            .filter((key) => key.startsWith(head))
            .map((key) => key.slice(head.length));
        },
        get: async (collection, key) => {
          const object = await FILES.get(`${ROW_PREFIX}${collection}/${key}`);
          return object ? object.text() : null;
        },
        put: async (collection, key, text) => {
          await FILES.put(`${ROW_PREFIX}${collection}/${key}`, text, {
            httpMetadata: { contentType: 'application/json; charset=utf-8' },
          });
          /* The listing belongs to the moment it was made, so a row written
             after it clears it: the next reader sees the new row. */
          rowKeys = null;
        },
        del: async (collection, key) => {
          await FILES.delete(`${ROW_PREFIX}${collection}/${key}`);
          rowKeys = null;
        },
      };
      /* Customers, jobs and invoices live in the site's database when it has one.
         The bucket counts every write and listing against the host's daily line;
         the database allows four times the writes a day and answers a whole list
         with one read. The bucket is still the fallback: a site with no database
         binding, and the lists that have not moved, work as they did. */
      const rowIo = env.DB ? d1Rows(env.DB, { fallback: r2Rows }) : r2Rows;
      const rows = createRows(rowIo);
      const base = r2io(FILES);
      const store = createStore({
        load: base.load,
        save: async (doc, options = {}) => {
          if (doc && doc.workspace) {
            await photos.extract(doc.workspace).catch(() => null);
            /* The office checks its day: once the free allowance is spent the host
               may pause the site at any moment, so the hourly copy (the one piece
               of storage work nobody needs that minute) waits for tomorrow. */
            const spend = doc.usage && doc.usage.warn ? doc.usage.warn : null;
            const spent = Boolean(spend && spend.level === 'over' && spend.day === new Date().toISOString().slice(0, 10));
            /* A copy of the whole office, rows included, is taken when this hour
               has none: the record remembers which hour it last copied, so the
               common save reads no rows back and lists nothing. The copies were
               most of the cost of a save. */
            const stamp = backups.stamp();
            if (!spent && doc.backupHour !== stamp.hour) {
              const tables = await rows.readAll().catch(() => null);
              const taken = await backups
                .snapshot({ ...doc, workspace: assemble(doc.workspace, tables) }, { force: true })
                .catch(() => null);
              /* The record carries the newest copy's time and how many are kept,
                 so the status page reads it instead of listing the folder. */
              if (taken) {
                doc.backupHour = stamp.hour;
                if (taken.at) doc.backupAt = taken.at;
                if (taken.count !== undefined) doc.backupCount = Number(taken.count) || 0;
              }
            }
          }
          await base.save(doc, options);
        },
      });
      /* The ids of every row ride in the office record, so a request reads them
         with the record instead of listing the row folder. A listing is one of
         the calls that come out of the daily allowance; a read is the cheaper
         kind. An office whose record has no ids yet is listed as before. */
      const indexedStore = Object.create(store);
      usageStore = indexedStore;
      indexedStore.read = async () => {
        const doc = await store.read();
        if (typeof rows.useIndex === 'function') rows.useIndex(doc && doc.rowIndex);
        return doc;
      };
      /* One sign-in, one small row in the bucket: hundreds of people signing in
         now write hundreds of small objects, never the whole office record. */
      const SESSION_PREFIX = 'office/sessions/';
      const SESSION_INDEX_PREFIX = 'office/session-index/';
      const sessionKey = (sid) => `${SESSION_PREFIX}${sid}.json`;
      const sessionIndexKey = (email) => `${SESSION_INDEX_PREFIX}${encodeURIComponent(String(email || '').toLowerCase())}.json`;
      const parseSession = (sid, text) => {
        try {
          const row = JSON.parse(text);
          if (!row || typeof row.email !== 'string') return null;
          return { sid, email: row.email.toLowerCase(), at: row.at || null, exp: row.exp || null, via: row.via || '' };
        } catch (err) {
          return null;
        }
      };
      const readSessionIndex = async (email) => {
        const object = await FILES.get(sessionIndexKey(email));
        if (!object) return null;
        try {
          const rows = JSON.parse(await object.text());
          if (!Array.isArray(rows)) return null;
          return rows
            .filter((row) => row && row.sid && String(row.email || '').toLowerCase() === String(email).toLowerCase())
            .map((row) => ({ sid: row.sid, email: String(row.email).toLowerCase(), at: row.at || null, exp: row.exp || null, via: row.via || '' }));
        } catch (err) {
          return null;
        }
      };
      const writeSessionIndex = async (email, rows) => {
        await FILES.put(sessionIndexKey(email), JSON.stringify(rows || []), {
          httpMetadata: { contentType: 'application/json; charset=utf-8' },
        });
      };
      const listSessionKeys = async () => {
        const rows = [];
        let cursor;
        do {
          const page = await FILES.list({ prefix: SESSION_PREFIX, cursor, limit: 1000 });
          for (const object of page.objects || []) rows.push(object.key.slice(SESSION_PREFIX.length));
          cursor = page.truncated ? page.cursor : undefined;
        } while (cursor);
        return rows;
      };
      /* Older sessions live only under office/sessions/. The first sign-in for
         an account lists them once and writes that account's small list; later
         sign-ins read only that list. */
      const legacySessionsFor = async (want) => {
        const out = [];
        for (const key of await listSessionKeys()) {
          const sid = String(key).replace(/\.json$/, '');
          if (!/^[a-f0-9]{16,64}$/.test(sid)) continue;
          const object = await FILES.get(`${SESSION_PREFIX}${key}`);
          if (!object) continue;
          const row = parseSession(sid, await object.text());
          if (row && row.email === want) out.push(row);
        }
        return out;
      };
      const sessions = createSessions({
        list: listSessionKeys,
        get: async (sid) => {
          const object = await FILES.get(sessionKey(sid));
          return object ? object.text() : null;
        },
        put: async (sid, text) => {
          await FILES.put(sessionKey(sid), text, {
            httpMetadata: { contentType: 'application/json; charset=utf-8' },
          });
          const row = parseSession(sid, text);
          if (row) {
            const rows = (await readSessionIndex(row.email)) || [];
            const next = rows.filter((one) => one.sid !== sid);
            next.push(row);
            next.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
            await writeSessionIndex(row.email, next);
          }
        },
        del: async (sid) => {
          const object = await FILES.get(sessionKey(sid));
          const row = object ? parseSession(sid, await object.text()) : null;
          await FILES.delete(sessionKey(sid));
          if (row) {
            const rows = await readSessionIndex(row.email);
            if (rows) await writeSessionIndex(row.email, rows.filter((one) => one.sid !== sid));
          }
        },
        listByEmail: async (email) => {
          const want = String(email || '').trim().toLowerCase();
          if (!want) return [];
          const held = await readSessionIndex(want);
          if (held) return held.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
          const rows = await legacySessionsFor(want);
          await writeSessionIndex(want, rows);
          return rows.sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
        },
        delByEmail: async (email) => {
          const want = String(email || '').trim().toLowerCase();
          if (!want) return 0;
          const rows = (await readSessionIndex(want)) || (await legacySessionsFor(want));
          for (const row of rows) await FILES.delete(sessionKey(row.sid));
          await FILES.delete(sessionIndexKey(want));
          return rows.length;
        },
      });
      const auth = createAuth(indexedStore, { ownerEmail: OWNER_EMAIL, ownerName: 'Owner', sessions, secretKey: env.SECRET_KEY || '' });
      // The owner's password lives in the site's settings, not in this bundle. It
      // is written once, on the first sign-in or reset, and never overwrites a
      // password the owner has since chosen.
      if (env.OWNER_PASSWORD && ['/api/login', '/api/password/reset'].includes(url.pathname)) {
        await auth.ensureOwnerPassword(env.OWNER_PASSWORD);
      }
      // Reno's answers and commands: every route needs the signed-in session,
      // and the model key stays server-side.
      if (url.pathname === '/api/store-ai') return handleStoreAi({ request, env, auth });
      if (url.pathname === '/api/reno') return handleRenoAi({ request, env, auth });
      if (url.pathname === '/api/reno-action') return handleRenoAction({ request, env, auth });
      if (url.pathname === '/api/atlas') return handleAtlasAi({ request, env, auth });
      if (url.pathname === '/api/reno-sweep') return handleRenoSweep({ request, env, auth });
      if (url.pathname === '/api/reno-insights') return handleRenoInsights({ request, env, auth });
      if (url.pathname === '/api/reno-sat') return handleRenoSat({ request, env, auth });
      if (url.pathname === '/api/reno-status') return handleRenoStatus({ request, env, auth });
      if (url.pathname === '/api/reno-choices') return handleRenoChoices({ request, env, auth });
      if (url.pathname === '/api/reno-video') return handleRenoVideo({ request, env, auth });
      if (url.pathname === '/api/receipt') return handleReceiptAi({ request, env, auth });
      if (url.pathname === '/api/measure-roof') return handleMeasureAi({ request, env, auth });
      if (url.pathname === '/api/td-route') return handleTdRoute({ request, env, auth });
      const shares = createShares(indexedStore);
      // Real mail with no API key: the office's own mailbox over SMTP on 465
      // (TLS) or 587 (STARTTLS). GMAIL_USER + GMAIL_APP_PASSWORD uses Gmail
      // directly; SMTP_HOST and friends work for any other mailbox.
      const gmailUser = String(env.GMAIL_USER || (env.GMAIL_APP_PASSWORD ? OWNER_EMAIL : '')).trim();
      const gmailPass = String(env.GMAIL_APP_PASSWORD || '').trim();
      const smtpHost = String(env.SMTP_HOST || (gmailUser && gmailPass ? 'smtp.gmail.com' : '')).trim();
      const smtpPort = Number(env.SMTP_PORT) || 465;
      const smtp = smtpHost ? {
        host: smtpHost,
        port: smtpPort,
        secure: String(env.SMTP_SECURE || (smtpPort === 587 ? 'no' : 'yes')).trim().toLowerCase() !== 'no',
        username: env.SMTP_USER || gmailUser,
        password: env.SMTP_PASS || gmailPass,
        from: env.SMTP_FROM || env.SMTP_USER || gmailUser || '',
      } : null;
      const email = createEmail(store, {
        apiKey: env.RESEND_API_KEY || '',
        // With a key but no verified domain, Resend's test sender is the only address it
        // accepts; it reaches the account owner and nobody else.
        from: env.EMAIL_FROM || (env.RESEND_API_KEY ? 'Tiger Striped <onboarding@resend.dev>' : 'Tiger Striped <office@tiger-striped.local>'),
        smtp,
        deliverSmtp: smtp ? async ({ to, subject, text, attachments }) => {
          await WorkerMailer.send(
            {
              host: smtp.host,
              port: smtp.port,
              secure: smtp.secure,
              startTls: !smtp.secure,
              credentials: { username: smtp.username, password: smtp.password },
              authType: ['plain', 'login'],
            },
            {
              from: smtp.from,
              to,
              subject,
              text,
              attachments: attachments.map((a) => ({ filename: a.filename, content: a.content, mimeType: a.contentType })),
            },
          );
          return { id: null };
        } : null,
      });
      const sms = createSms({
        accountSid: env.TWILIO_ACCOUNT_SID || '',
        authToken: env.TWILIO_AUTH_TOKEN || '',
        from: env.TWILIO_FROM || '',
        textbeltKey: env.TEXTBELT_KEY || '',
      });
      const realtime = {
        storageName: 'r2',
        ticket: ({ room, userId, origin }) =>
          createRealtimeTicket(env, { room, userId, origin, publish: false, presence: true }),
        publish: (room, event, data) => publishRealtime(env, { room, event, data }),
      };
      /* Stored bytes, counted from the bucket itself, at most once an hour. */
      const usageSize = async () => {
        const sum = async (prefix) => {
          let bytes = 0;
          let objects = 0;
          let cursor;
          do {
            const page = await FILES.list({ prefix, cursor, limit: 1000 });
            for (const object of page.objects || []) {
              bytes += Number(object.size) || 0;
              objects += 1;
            }
            cursor = page.truncated ? page.cursor : undefined;
          } while (cursor);
          return { bytes, objects };
        };
        const office = await sum('office/');
        const photos = await sum('office/photos/');
        return { bytes: office.bytes, objects: office.objects, photos: photos.bytes, records: Math.max(0, office.bytes - photos.bytes) };
      };
      if (url.pathname.startsWith('/api/jobber')) {
        return handleJobber({
          request,
          url,
          env,
          auth,
          store: indexedStore,
          appOrigin: env.APP_ORIGIN || url.origin,
        });
      }
      return handleApi({
        request,
        url,
        startedAt: usageStarted,
        environmentOverride: env.TSF_ENVIRONMENT || '',
        store: indexedStore,
        auth,
        sessions,
        shares,
        email,
        realtime: env.REALTIME ? realtime : null,
        appOrigin: env.APP_ORIGIN || url.origin,
        sms,
        ownerSetupToken: env.OWNER_SETUP_TOKEN || '',
        backups,
        rows,
        photos,
        usageSize,
        usageDays,
        storePayments: createStorePayments(env),
        offsiteEnv: env,
        waitUntil: ctx && typeof ctx.waitUntil === 'function' ? (work) => ctx.waitUntil(work) : null,
      });
    }

    // The bill and progress pages live at /share, as they always have. The page is
    // bundled into the Worker: the host's page rules redirect *.html paths (and drop
    // the token from the query), so it cannot be served as a plain asset.
    if (url.pathname === '/share' || url.pathname === '/share.html') {
      return new Response(staging ? markStagingHtml(sharePage) : sharePage, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          ...(staging ? { 'x-robots-tag': 'noindex, nofollow' } : {}),
        },
      });
    }

    /* Clean links for the public plans page and the admin subscription page.
       The app itself uses hash routes; these redirect a typed or shared path
       to the same screen on the published site. */
    const cleanKey = url.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    const cleanRoute = { pricing: 'pricing', plans: 'pricing', subscription: 'subscriptions', subscriptions: 'subscriptions' }[cleanKey];
    if (cleanRoute && (request.method === 'GET' || request.method === 'HEAD')) {
      return Response.redirect(`${url.origin}/#/${cleanRoute}${url.search}`, 302);
    }

    const asset = await env.ASSETS.fetch(request);
    /* The staging site marks every page and asset: a plain banner on HTML, a
       no-index meta tag and a no-index header. The live site is left plain. */
    if (staging && asset.ok) {
      const headers = new Headers(asset.headers);
      headers.set('x-robots-tag', 'noindex, nofollow');
      const kind = headers.get('content-type') || '';
      if (/text\/html/i.test(kind) && (request.method === 'GET' || request.method === 'HEAD')) {
        headers.set('cache-control', 'no-store');
        headers.delete('content-length');
        const body = markStagingHtml(await asset.text());
        return new Response(request.method === 'HEAD' ? null : body, { status: asset.status, statusText: asset.statusText, headers });
      }
      return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
    }
    // The app shell and the stylesheet carry the build's version in the query, so a
    // versioned copy can be kept on the device for good: a second open is taken from
    // the phone instead of the network. A new build changes the query and is fetched
    // fresh, so nothing stale is ever shown.
    const versioned = (url.pathname === '/js/app.bundle.js' || url.pathname === '/styles.css') && url.searchParams.has('v');
    if (versioned && asset.ok) {
      const headers = new Headers(asset.headers);
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(asset.body, { status: asset.status, statusText: asset.statusText, headers });
    }
    return asset;
    } finally {
      /* A request whose counts rode in a save's record write is already counted. */
      if (!takeFold()) noteUsage({ requests: 1, ms: Date.now() - usageStarted });
      /* The meter is written after the answer, once, so nobody waits for it and
         nothing is left uncounted. The store comes along for the day's check. */
      scheduleUsage(usageDays, ctx, { store: usageStore });
    }
  },
};
