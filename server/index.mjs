// Local server: static files, the shared API and the realtime socket.
import http from 'node:http';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import path from 'node:path';
import { createStore } from '../shared/store.js';
import { createBackups } from '../shared/backups.js';
import { createPhotos } from '../shared/photos.js';
import { createSessions } from '../shared/sessions.js';
import { createRows, assemble, hasRows } from '../shared/rows.js';
import { createAuth } from '../shared/auth.js';
import { createShares } from '../shared/shares.js';
import { createEmail } from '../shared/email.js';
import { createStorePayments } from '../shared/store-payments.js';
import { createSms } from '../shared/sms.js';
import nodemailer from 'nodemailer';
import { handleApi, sweepBookingReminders, sweepReviewRequests, sweepRetention } from '../shared/api.js';
import { runScheduledOffsiteBackup } from '../shared/offsite.js';
import { specialDoorLimit } from '../shared/rate-limit.js';
import { markStagingHtml, siteEnvironment } from '../shared/environment.js';
import { note as noteUsage, takeFold } from '../shared/usage.js';
import { handleRenoAi, handleRenoAction, handleStoreAi, handleRenoSweep, handleRenoInsights, handleRenoSat, handleRenoStatus, handleRenoChoices } from '../shared/reno-ai.js';
import { handleAtlasAi } from '../shared/atlas-ai.js';
import { handleRenoVideo } from '../shared/reno-video.js';
import { handleMeasureAi } from '../shared/measure-ai.js';
import { handleReceiptAi } from '../shared/receipt-ai.js';
import { handleJobber } from '../shared/jobber.js';
import { handleTdRoute } from '../shared/td-route.js';
import * as live from './realtime.mjs';

/* A local .env file keeps mail and other secrets off the source. A setting
   already present on the server wins over the file. */
const envFile = path.join(process.cwd(), '.env');
if (fs.existsSync(envFile)) {
  try {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const hit = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (!hit || process.env[hit[1]] !== undefined) continue;
      let value = hit[2].trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[hit[1]] = value;
    }
  } catch (err) {
    console.warn('Could not read .env:', err.message);
  }
}

const PORT = Number(process.env.PORT || 3000);
const ROOT = process.cwd();
const FILE = process.env.TSF_DATA_FILE || '.data/store.json';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
};

/* ---------- storage ---------- */

const io = {
  load: async () => {
    try {
      return JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } catch {
      return null;
    }
  },
  save: async (doc) => {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(doc));
    fs.renameSync(tmp, FILE);
  },
};

/* A copy of the record beside the live one, at most once an hour and once a
   day. The last two days of hours and thirty days are kept. */
const BACKUP_DIR = path.join(path.dirname(FILE), 'backups');
const backups = createBackups({
  list: async () =>
    fs.existsSync(BACKUP_DIR)
      ? fs.readdirSync(BACKUP_DIR).filter((name) => name.endsWith('.json')).map((name) => ({ key: name.replace(/\.json$/, ''), size: fs.statSync(path.join(BACKUP_DIR, name)).size }))
      : [],
  read: async (key) => {
    try {
      return fs.readFileSync(path.join(BACKUP_DIR, `${key}.json`), 'utf8');
    } catch (err) {
      return null;
    }
  },
  write: async (key, text) => {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    fs.writeFileSync(path.join(BACKUP_DIR, `${key}.json`), text);
  },
  remove: async (key) => {
    try {
      fs.unlinkSync(path.join(BACKUP_DIR, `${key}.json`));
    } catch (err) {
      /* already gone */
    }
  },
});

/* Progress pictures are kept as their own files beside the record, so one more
   photo on a job does not make every save of the office bigger. */
const PHOTO_DIR = path.join(path.dirname(FILE), 'photos');
const photos = createPhotos({
  put: async (key, bytes) => {
    fs.mkdirSync(PHOTO_DIR, { recursive: true });
    fs.writeFileSync(path.join(PHOTO_DIR, key), Buffer.from(bytes));
  },
  get: async (key) => {
    try {
      const bytes = fs.readFileSync(path.join(PHOTO_DIR, key));
      const ext = key.split('.').pop();
      return { bytes, type: { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }[ext] || 'image/jpeg' };
    } catch (err) {
      return null;
    }
  },
  /* The zip export lists every photo file; the retention sweep also needs the
     day each file arrived, which on a laptop is the file's own modified time. */
  listInfo: async () => (fs.existsSync(PHOTO_DIR)
    ? fs.readdirSync(PHOTO_DIR).map((name) => {
      try {
        const st = fs.statSync(path.join(PHOTO_DIR, name));
        return st.isFile() ? { key: name, at: st.mtime.toISOString() } : null;
      } catch (err) {
        return null;
      }
    }).filter(Boolean)
    : []),
  del: async (key) => {
    try {
      fs.unlinkSync(path.join(PHOTO_DIR, key));
    } catch (err) {
      /* already gone */
    }
  },
  /* The quota needs the size of the folder, not a guess. */
  size: async () => {
    let total = 0;
    for (const name of fs.existsSync(PHOTO_DIR) ? fs.readdirSync(PHOTO_DIR) : []) {
      try {
        total += fs.statSync(path.join(PHOTO_DIR, name)).size;
      } catch (err) {
        /* A file that vanished mid-count adds nothing. */
      }
    }
    return total;
  },
});

/* Customers, jobs and invoices as rows of their own, one file per row. A save
   writes only the rows that changed, so a job is one small file, not the office. */
const ROW_DIR = path.join(path.dirname(FILE), 'rows');
const rows = createRows({
  list: async (collection) => {
    const dir = path.join(ROW_DIR, collection);
    return fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith('.json')) : [];
  },
  get: async (collection, key) => {
    try {
      return fs.readFileSync(path.join(ROW_DIR, collection, `${key}.json`), 'utf8');
    } catch (err) {
      return null;
    }
  },
  put: async (collection, key, text) => {
    const dir = path.join(ROW_DIR, collection);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${key}.json`), text);
  },
  del: async (collection, key) => {
    try {
      fs.unlinkSync(path.join(ROW_DIR, collection, `${key}.json`));
    } catch (err) {
      /* already gone */
    }
  },
});

const store = createStore({
  load: io.load,
  save: async (doc) => {
    if (doc && doc.workspace) await photos.extract(doc.workspace).catch(() => null);
    await io.save(doc);
    // A backup is the whole office, rows included, so a restore puts the jobs
    // and customers back with the rest of it. The rows are gathered only when a
    // copy is due, so a plain save does not read every row back.
    await backups.snapshot(async () => {
      if (!doc || !doc.workspace) return doc;
      const tables = await rows.readAll().catch(() => null);
      return { ...doc, workspace: assemble(doc.workspace, tables) };
    }).catch(() => null);
  },
});
/* The ids of every row ride in the office record, so a request takes the names
   from there instead of listing the row folder, the way the deployed site does. */
const indexedStore = Object.create(store);
indexedStore.read = async () => {
  const doc = await store.read();
  if (typeof rows.useIndex === 'function') rows.useIndex(doc && doc.rowIndex);
  return doc;
};
/* One sign-in, one small row. A hundred people signing in now write a hundred
   small files instead of rewriting the whole office record each time. */
const SESSION_DIR = path.join(path.dirname(FILE), 'sessions');
const sessions = createSessions({
  list: async () =>
    fs.existsSync(SESSION_DIR)
      ? fs.readdirSync(SESSION_DIR).filter((name) => name.endsWith('.json'))
      : [],
  get: async (sid) => {
    try {
      return fs.readFileSync(path.join(SESSION_DIR, `${sid}.json`), 'utf8');
    } catch (err) {
      return null;
    }
  },
  put: async (sid, text) => {
    fs.mkdirSync(SESSION_DIR, { recursive: true });
    fs.writeFileSync(path.join(SESSION_DIR, `${sid}.json`), text);
  },
  del: async (sid) => {
    try {
      fs.unlinkSync(path.join(SESSION_DIR, `${sid}.json`));
    } catch (err) {
      /* already gone */
    }
  },
});
const auth = createAuth(indexedStore, {
  ownerEmail: process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com',
  ownerName: process.env.TSF_OWNER_NAME || 'Owner',
  sessions,
  secretKey: process.env.TSF_SECRET_KEY || '',
});
const shares = createShares(indexedStore);
/* The office mailbox. GMAIL_USER + GMAIL_APP_PASSWORD is the short Gmail setup
   (smtp.gmail.com on 465); SMTP_HOST and friends work for any mailbox. The
   password stays on the server and never reaches the browser. */
const gmailUser = String(process.env.GMAIL_USER || (process.env.GMAIL_APP_PASSWORD ? 'gutterwatermouse@gmail.com' : '')).trim();
const gmailPass = String(process.env.GMAIL_APP_PASSWORD || '').trim();
const smtpHost = String(process.env.SMTP_HOST || (gmailUser && gmailPass ? 'smtp.gmail.com' : '')).trim();
const smtpPort = Number(process.env.SMTP_PORT) || 465;
const smtpSecure = String(process.env.SMTP_SECURE || (smtpPort === 587 ? 'no' : 'yes')).trim().toLowerCase() !== 'no';
const smtpUser = String(process.env.SMTP_USER || gmailUser).trim();
const smtpPass = String(process.env.SMTP_PASS || gmailPass);
const smtpFrom = String(process.env.SMTP_FROM || smtpUser);
const smtpConfig = smtpHost ? { host: smtpHost, port: smtpPort, secure: smtpSecure, username: smtpUser, password: smtpPass, from: smtpFrom } : null;
const email = createEmail(store, {
  apiKey: process.env.RESEND_API_KEY || '',
  from: process.env.EMAIL_FROM || (process.env.RESEND_API_KEY ? 'Tiger Striped <onboarding@resend.dev>' : 'Tiger Striped <office@tiger-striped.local>'),
  // The same no-key mailbox path, on node's own network for local runs and tests.
  smtp: smtpConfig,
  deliverSmtp: smtpConfig ? (() => {
    const transport = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: smtpConfig.secure,
      auth: { user: smtpConfig.username, pass: smtpConfig.password },
    });
    return async ({ to, subject, text, attachments }) => {
      const info = await transport.sendMail({
        from: smtpConfig.from,
        to,
        subject,
        text,
        attachments: attachments.map((a) => ({ filename: a.filename, content: Buffer.from(String(a.content).replace(/^data:[^,]*,/, ''), 'base64'), contentType: a.contentType })),
      });
      return { id: info.messageId || null };
    };
  })() : null,
});
const storePayments = createStorePayments(process.env);
const sms = createSms({
  accountSid: process.env.TWILIO_ACCOUNT_SID || '',
  authToken: process.env.TWILIO_AUTH_TOKEN || '',
  from: process.env.TWILIO_FROM || '',
  textbeltKey: process.env.TEXTBELT_KEY || '',
});
/* A booking that waits too long for confirmation gets a reminder email even
   when the office app stays closed. The office read in the API also runs the
   same check, so a reminder due while someone works is sent right away. */
let reminderOrigin = '';
const reminderTimer = setInterval(() => {
  sweepBookingReminders({
    store: indexedStore,
    email,
    appOrigin: process.env.APP_ORIGIN || reminderOrigin || `http://localhost:${PORT}`,
    ownerEmail: process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com',
  }).catch(() => null);
  sweepReviewRequests({ store: indexedStore, email, sms, rows }).catch(() => null);
  sweepRetention({ store: indexedStore, rows, photos }).catch(() => null);
  runScheduledOffsiteBackup({ env: process.env, store: indexedStore, rows, backups }).catch(() => null);
}, 10 * 60_000);
if (typeof reminderTimer.unref === 'function') reminderTimer.unref();
const realtime = {
  storageName: 'json-file',
  ticket: async ({ room, origin }) => {
    const { ticket, room: name } = live.issueTicket(room);
    return {
      room: name,
      token: ticket,
      expiresInMs: 60_000,
      websocketUrl: `${String(origin).replace(/^http/, 'ws')}/api/realtime/socket?ticket=${encodeURIComponent(ticket)}`,
    };
  },
  publish: async (room, event, data) => {
    live.broadcast(room, { type: 'broadcast', event, data });
  },
};

/* ---------- static files ---------- */

/* The local server can play the staging site (TSF_ENVIRONMENT=staging) so the
   staging marks are checked without touching the live site. */
const stagingSite = () => siteEnvironment('', process.env.TSF_ENVIRONMENT || '') === 'staging';
const ROOTS = ['/js/', '/icons/', '/photos/', '/fonts/', '/files/'];
const resolveStatic = (pathname) => {
  if (pathname === '/' || pathname === '/index.html') return 'index.html';
  if (pathname === '/share' || pathname === '/share.html') return 'share.html';
  if (['/styles.css', '/sw.js', '/manifest.webmanifest', '/share-card.html'].includes(pathname)) return pathname.slice(1);
  /* The build stamps the stylesheet with the build number, so the page asks for
     /styles.tbNNN.css. Serve that stamped copy the same way as /styles.css. */
  if (/^\/styles\.[\w.-]+\.css$/.test(pathname)) return pathname.slice(1);
  /* The app registers its shell under the build id (/sw.tbNNN.js), so the local
     office serves that stamped copy too; without it the app cannot keep itself
     on the device here, and the installed app cannot be tested. */
  if (/^\/sw\.[\w.-]+\.js$/.test(pathname)) return pathname.slice(1);
  if (ROOTS.some((root) => pathname.startsWith(root))) return pathname.slice(1);
  return null;
};

function sendFile(res, relative) {
  const full = path.join(ROOT, relative);
  if (!full.startsWith(ROOT)) return res.writeHead(403).end('Forbidden');
  const staging = stagingSite();
  const type = TYPES[path.extname(full).toLowerCase()] || 'application/octet-stream';
  /* A staging page carries the banner and no-index tags; live pages stay plain. */
  if (staging && /^text\/html/i.test(type)) {
    fs.readFile(full, (readErr, bytes) => {
      if (readErr) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
      const body = Buffer.from(markStagingHtml(bytes.toString('utf8')), 'utf8');
      res.writeHead(200, {
        'content-type': type,
        'cache-control': 'no-store',
        'content-length': body.length,
        'x-robots-tag': 'noindex, nofollow',
      });
      res.end(body);
    });
    return;
  }
  fs.stat(full, (err, stat) => {
    if (err || !stat.isFile()) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
    res.writeHead(200, {
      'content-type': type,
      'cache-control': 'no-store',
      'content-length': stat.size,
      ...(staging ? { 'x-robots-tag': 'noindex, nofollow' } : {}),
    });
    fs.createReadStream(full).pipe(res);
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 24 * 1024 * 1024) {
        req.destroy();
        resolve('');
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => resolve(''));
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  /* Every request is counted for the usage panel, with the time spent on it. */
  const usageStarted = Date.now();
  let usageCounted = false;
  const countUsageOnce = () => {
    if (usageCounted) return;
    usageCounted = true;
    /* A save folds its counts, and its own request, into the record it writes. */
    if (takeFold()) return;
    noteUsage({ requests: 1, ms: Date.now() - usageStarted });
  };
  res.on('finish', countUsageOnce);
  res.on('close', countUsageOnce);
  try {
    if (url.pathname.startsWith('/api/')) {
      /* The doors answered outside the main handler get the same gate, using the
         socket address, never a header the caller types. */
      const gateReq = { headers: { get: (name) => (String(name).toLowerCase() === 'x-tsf-client-ip' ? String((req.socket && req.socket.remoteAddress) || 'local') : '') } };
      const special = specialDoorLimit(gateReq, url.pathname);
      if (!special.ok) {
        res.writeHead(429, {
          'content-type': 'application/json; charset=utf-8',
          'retry-after': String(special.retryAfter),
          'cache-control': 'no-store',
        });
        res.end(JSON.stringify({ ok: false, error: 'Too many requests. Try again shortly.', retryAfter: special.retryAfter }));
        return;
      }
      // The same edge check the deployed Worker answers, so the local preview and the
      // laptop server show the same page.
      if (url.pathname.startsWith('/api/photo/')) {
        const photo = await photos.get(url.pathname.slice('/api/photo/'.length));
        if (!photo) {
          res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
          return;
        }
        res.writeHead(200, {
          'content-type': photo.type,
          'cache-control': 'public, max-age=31536000, immutable',
          'content-length': photo.bytes.length,
        });
        res.end(Buffer.from(photo.bytes));
        return;
      }
      if (url.pathname === '/api/edge') {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ ok: true, local: true, storage: true, database: true, realtime: Boolean(realtime), now: new Date().toISOString() }));
        return;
      }
      const body = ['GET', 'HEAD'].includes(req.method || 'GET') ? undefined : await readBody(req);
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === 'string') headers.set(key, value);
        else if (Array.isArray(value)) headers.set(key, value.join(', '));
      }
      /* Use the socket address for rate limits on the laptop server. A caller
         cannot change it by adding a header. */
      headers.delete('cf-connecting-ip');
      headers.set('x-tsf-client-ip', String((req.socket && req.socket.remoteAddress) || 'local'));
      const origin = `${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`}`;
      reminderOrigin = origin;
      const request = new Request(url, { method: req.method, headers, body });
      /* The owner's first password comes from this machine's settings, so it is
         never written into the app the public downloads. */
      if (process.env.TSF_OWNER_PASSWORD && ['/api/login', '/api/password/reset'].includes(url.pathname)) {
        await auth.ensureOwnerPassword(process.env.TSF_OWNER_PASSWORD);
      }
          /* Stored bytes, counted from the data folder itself, at most once an hour. */
      const usageSize = async () => {
        const walk = (dir) => {
          let bytes = 0;
          let objects = 0;
          const entries = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [];
          for (const entry of entries) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
              const inner = walk(full);
              bytes += inner.bytes;
              objects += inner.objects;
              continue;
            }
            try {
              bytes += fs.statSync(full).size;
              objects += 1;
            } catch (err) {
              /* a file that went away while it was being counted */
            }
          }
          return { bytes, objects };
        };
        const all = walk(path.dirname(FILE));
        const photosWalk = walk(PHOTO_DIR);
        return { bytes: all.bytes, objects: all.objects, photos: photosWalk.bytes, records: Math.max(0, all.bytes - photosWalk.bytes) };
      };
      const response = url.pathname === '/api/td-route'
        ? await handleTdRoute({ request, env: process.env, auth })
        : url.pathname === '/api/measure-roof'
        ? await handleMeasureAi({ request, env: process.env, auth })
        : url.pathname === '/api/reno-sweep'
        ? await handleRenoSweep({ request, env: process.env, auth })
        : url.pathname === '/api/reno-insights'
        ? await handleRenoInsights({ request, env: process.env, auth })
        : url.pathname === '/api/reno-sat'
        ? await handleRenoSat({ request, env: process.env, auth })
        : url.pathname === '/api/reno-status'
        ? await handleRenoStatus({ request, env: process.env, auth })
        : url.pathname === '/api/reno-choices'
        ? await handleRenoChoices({ request, env: process.env, auth })
        : url.pathname === '/api/store-ai'
        ? await handleStoreAi({ request, env: process.env, auth })
        : url.pathname === '/api/reno'
        ? await handleRenoAi({ request, env: process.env, auth })
        : url.pathname === '/api/reno-action'
        ? await handleRenoAction({ request, env: process.env, auth })
        : url.pathname === '/api/atlas'
        ? await handleAtlasAi({ request, env: process.env, auth })
        : url.pathname === '/api/receipt'
        ? await handleReceiptAi({ request, env: process.env, auth })
        : url.pathname === '/api/reno-video'
        ? await handleRenoVideo({ request, env: process.env, auth })
        : url.pathname.startsWith('/api/jobber')
        ? await handleJobber({ request, url, env: process.env, auth, store: indexedStore, appOrigin: origin })
        : await handleApi({ request, url, startedAt: usageStarted, store: indexedStore, auth, sessions, shares, email, realtime, appOrigin: origin, sms, ownerSetupToken: process.env.OWNER_SETUP_TOKEN || '', backups, rows, photos, usageSize, storePayments, environmentOverride: stagingSite() ? 'staging' : '', offsiteEnv: process.env });
      const out = {};
      response.headers.forEach((value, key) => {
        if (key !== 'set-cookie') out[key] = value;
      });
      if (stagingSite()) out['x-robots-tag'] = 'noindex, nofollow';
      const cookies = response.headers.getSetCookie?.() || [];
      if (cookies.length) out['set-cookie'] = cookies;
      res.writeHead(response.status, out);
      /* Files come down as they are: a zip or a picture must not be read as
         text, or its bytes change on the way out. */
      const kind = String(out['content-type'] || '');
      const binary = Boolean(kind) && !/^(text\/|application\/(?:json|javascript)|image\/svg)/i.test(kind);
      if (binary && response.body) {
        const stream = Readable.fromWeb(response.body);
        await new Promise((resolve, reject) => {
          stream.on('error', reject);
          res.on('error', reject);
          res.on('finish', resolve);
          stream.pipe(res);
        });
        return;
      }
      res.end(binary ? Buffer.from(await response.arrayBuffer()) : await response.text());
      return;
    }
    /* Same clean links as the Worker: /pricing and /subscriptions open the
       matching hash screen on the local office too. */
    const cleanKey = url.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    const cleanRoute = { pricing: 'pricing', plans: 'pricing', subscription: 'subscriptions', subscriptions: 'subscriptions' }[cleanKey];
    if (cleanRoute && (req.method === 'GET' || req.method === 'HEAD')) {
      res.writeHead(302, { location: `/#/${cleanRoute}${url.search}` }).end();
      return;
    }
    const file = resolveStatic(url.pathname);
    if (!file) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    sendFile(res, file);
  } catch (err) {
    console.error('request failed', url.pathname, err);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' }).end('{"ok":false,"error":"server"}');
  }
});

server.on('upgrade', (req, socket) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname !== '/api/realtime/socket') return socket.end('HTTP/1.1 404 Not Found\r\n\r\n');
  const room = live.takeTicket(url.searchParams.get('ticket'));
  if (!room) return socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n');
  if (live.acceptUpgrade(req, socket)) live.attach(socket, room.room, req);
});

/* A busy load test can leave a reused connection idle for a few minutes while
   the office works through saves. Keep the socket open longer than the client
   pool, so a request is not reset by the 5-second default. */
server.keepAliveTimeout = 600000;
server.headersTimeout = 601000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Tiger Striped office server on http://0.0.0.0:${PORT} · mail: ${email.mode()}`);
});
