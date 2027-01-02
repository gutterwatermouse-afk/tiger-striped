// The office's big lists as rows of their own. A save writes only the rows that
// changed, and a row only clashes when two people changed that same row, so two
// staff on two different jobs both save cleanly.
//
// Each row keeps a version. A small snapshot per revision records the version of
// every row at that moment, so a client that loaded revision N and comes back
// later can be merged row by row: a row it never touched is left alone even if
// someone else changed it in the meantime.
//
// The list of tables lives here, once. Customers, jobs and invoices were the
// first three; documents, escrow items and purchase orders sit in rows too, so a
// new document or a new order adds one small object instead of making every save
// of the office bigger. A row also stores the place it held in its list, so the
// order the office shows is the order that comes back.
const TABLES = [
  {
    collection: 'customers',
    title: 'customer',
    read: (ws) => ws.customers,
    write: (ws, list) => { ws.customers = list; },
  },
  {
    collection: 'workOrders',
    title: 'job',
    read: (ws) => (ws.roofing || {}).workOrders,
    write: (ws, list) => { ws.roofing = { ...(ws.roofing || {}), workOrders: list }; },
  },
  {
    collection: 'invoices',
    title: 'invoice',
    read: (ws) => ws.invoices,
    write: (ws, list) => { ws.invoices = list; },
  },
  {
    collection: 'documents',
    title: 'document',
    read: (ws) => (ws.roofing || {}).documents,
    write: (ws, list) => { ws.roofing = { ...(ws.roofing || {}), documents: list }; },
  },
  {
    collection: 'escrows',
    title: 'escrow item',
    read: (ws) => ws.escrows,
    write: (ws, list) => { ws.escrows = list; },
  },
  {
    collection: 'purchaseOrders',
    title: 'purchase order',
    read: (ws) => ws.purchaseOrders,
    write: (ws, list) => { ws.purchaseOrders = list; },
  },
  /* Payroll, the messenger, the alerts and the roofing desk: two people on two
     different records of any of these save cleanly at the same moment. */
  {
    collection: 'payrollRuns',
    title: 'pay run',
    read: (ws) => (ws.payroll || {}).runs,
    write: (ws, list) => { ws.payroll = { ...(ws.payroll || {}), runs: list }; },
  },
  {
    collection: 'payrollEmployees',
    title: 'payroll person',
    read: (ws) => (ws.payroll || {}).employees,
    write: (ws, list) => { ws.payroll = { ...(ws.payroll || {}), employees: list }; },
  },
  {
    collection: 'messengerThreads',
    title: 'message thread',
    read: (ws) => (ws.messenger || {}).threads,
    write: (ws, list) => { ws.messenger = { ...(ws.messenger || {}), threads: list }; },
  },
  {
    collection: 'alerts',
    title: 'alert',
    read: (ws) => ws.alerts,
    write: (ws, list) => { ws.alerts = list; },
  },
  {
    collection: 'roofingQuotes',
    title: 'quote',
    read: (ws) => (ws.roofing || {}).quotes,
    write: (ws, list) => { ws.roofing = { ...(ws.roofing || {}), quotes: list }; },
  },
  {
    collection: 'roofingEstimates',
    title: 'estimate',
    read: (ws) => (ws.roofing || {}).estimates,
    write: (ws, list) => { ws.roofing = { ...(ws.roofing || {}), estimates: list }; },
  },
  {
    collection: 'roofingContractors',
    title: 'crew member',
    read: (ws) => (ws.roofing || {}).contractors,
    write: (ws, list) => { ws.roofing = { ...(ws.roofing || {}), contractors: list }; },
  },
  {
    collection: 'roofingReviews',
    title: 'review',
    read: (ws) => (ws.roofing || {}).reviews,
    write: (ws, list) => { ws.roofing = { ...(ws.roofing || {}), reviews: list }; },
  },
  /* The audit trail is append-only and only grows, so it lives in rows of its
     own: a save carries the lines a device made, never the whole history. Its
     place in the list does not matter, because the screen reads it newest
     first. */
  {
    collection: 'audit',
    title: 'audit line',
    read: (ws) => ws.audit,
    write: (ws, list) => { ws.audit = list; },
    /* Lines written before the trail had rows have no id of their own, so each
       one takes the reference it is shown under, made unique when two lines
       share a reference. */
    fix: (list) => {
      const seen = new Set();
      return list.map((row, index) => {
        if (!row || typeof row !== 'object') return row;
        let id = String(row.id || row.ref || `AUD-${index + 1}`);
        while (seen.has(id)) id = `${id}-${index + 1}`;
        seen.add(id);
        return row.id === id ? row : { ...row, id };
      });
    },
  },
];

/* Every audit line carries a fingerprint of itself and of the line before it, so
   a changed line, a removed line or a line put in another place shows up when the
   trail is checked. The office writes the fingerprint, not the device: a device
   that sends a line with a fingerprint of its own keeps it, and the next line no
   longer matches, which is exactly what a check should find. */
const AUDIT_FIELDS = ['ref', 'at', 'actor', 'actorEmail', 'actorRole', 'action', 'subject', 'outcome'];
const trailEncoder = new TextEncoder();
const trailHex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
export const auditLineText = (line) => JSON.stringify(AUDIT_FIELDS.map((field) => String(line?.[field] ?? '')));
export const auditLineHash = async (prev, line, occ = 0) =>
  trailHex(await crypto.subtle.digest('SHA-256', trailEncoder.encode(`${String(prev || '')}\n${auditLineText(line)}#${Number(occ) || 0}`)));

/* The chain follows the line's place in the chain (chainAt when it had to be
   placed after a sealed line), then the time of the line, then what the line
   says, so the office and the check walk the trail in the same order however
   the rows are stored. A reference is not used for the order: two lines can
   share one, and the office makes them unique when it reads them. Lines that
   say exactly the same thing at the same moment are numbered, so the order they
   are stored in cannot change the chain. */
const auditKey = (line) => `${String(line?.at || '')}\u0000${auditLineText(line)}`;
const auditWhen = (line) => String(line?.chainAt || line?.at || '');
export const auditOrder = (list) =>
  [...(Array.isArray(list) ? list : [])]
    .filter((line) => line && typeof line === 'object')
    .sort((a, b) =>
      auditWhen(a).localeCompare(auditWhen(b)) ||
      String(a.at || '').localeCompare(String(b.at || '')) ||
      auditLineText(a).localeCompare(auditLineText(b)) ||
      (Number(a.occ) || 0) - (Number(b.occ) || 0));

/* The list is kept newest first, so the chain is walked from the oldest line. A
   line that already carries a fingerprint is left as it is: the office does not
   rewrite history, it only seals what is new. New lines always go after the
   sealed ones: a line that arrives with an old or backdated time keeps its real
   time and gets a chainAt place just after the newest sealed line, so it cannot
   slip into the middle of the chain and make every line after it look out of
   place. */
export async function sealAuditLines(list) {
  const ordered = auditOrder(list);
  const sealedLines = ordered.filter((line) => line && line.hash);
  const freshLines = ordered.filter((line) => line && !line.hash);
  const counts = new Map();
  let prev = '';
  let maxAt = -Infinity;
  for (const line of sealedLines) {
    const key = auditKey(line);
    counts.set(key, (counts.get(key) || 0) + 1);
    prev = String(line.hash);
    const at = Date.parse(auditWhen(line));
    if (Number.isFinite(at) && at > maxAt) maxAt = at;
  }
  const stamped = new Map();
  /* One office clock reading for the batch: the time the office received these
     lines. It is kept beside the event time and is not part of the fingerprint,
     so a line sealed before this build checks exactly as it always did. */
  const officeAt = new Date().toISOString();
  for (const line of freshLines) {
    const base = { ...line, officeAt: line.officeAt || officeAt };
    delete base.chainAt;
    const original = Date.parse(String(line.at || ''));
    const at = Number.isFinite(original) ? original : Date.now();
    if (!Number.isFinite(original)) base.at = new Date(at).toISOString();
    let when = at;
    if (Number.isFinite(maxAt) && when <= maxAt) when = maxAt + 1;
    if (when > maxAt) maxAt = when;
    const next = when === at ? base : { ...base, chainAt: new Date(when).toISOString() };
    const key = auditKey(next);
    const occ = counts.get(key) || 0;
    counts.set(key, occ + 1);
    const hash = await auditLineHash(prev, next, occ);
    stamped.set(String(next.id || next.ref || ''), { ...next, prev, hash, occ });
    prev = hash;
  }
  return { stamped, sealed: stamped.size };
}

/* True only when every line still stands on its own fingerprint and previous
   link, and every break in the order points at a line that is still present
   earlier in the trail. A deleted line leaves a previous link that names no
   stored line; a changed line fails its own fingerprint. Repair must refuse
   both, because re-sealing either one would hide a real change or a gap. */
export async function auditRepairSafe(list) {
  const ordered = auditOrder(list);
  const counts = new Map();
  const seen = new Set();
  let prev = '';
  for (const line of ordered) {
    if (!line.hash) return false;
    const key = auditKey(line);
    const occ = counts.get(key) || 0;
    counts.set(key, occ + 1);
    const storedPrev = String(line.prev || '');
    if (storedPrev !== prev && !seen.has(storedPrev)) return false;
    const want = await auditLineHash(storedPrev, line, Number.isFinite(Number(line.occ)) ? Number(line.occ) : occ);
    if (want !== String(line.hash)) return false;
    seen.add(String(line.hash));
    prev = String(line.hash);
  }
  return true;
}

/* Put a broken chain back in time order without changing what any line says:
   every line keeps its fields and time, and its previous fingerprint, own
   fingerprint and repeat number are worked out again in auditOrder. Used only
   by the administrator repair action when the check says out of place. */
export async function resealAuditLines(list) {
  const ordered = auditOrder(list);
  const counts = new Map();
  let prev = '';
  const out = [];
  for (const line of ordered) {
    const key = auditKey(line);
    const occ = counts.get(key) || 0;
    counts.set(key, occ + 1);
    const hash = await auditLineHash(prev, line, occ);
    out.push({ ...line, prev, hash, occ });
    prev = hash;
  }
  return out;
}

/* The check: walk the whole trail from the oldest line and compare each
   fingerprint with the one the line should have. The first line that does not
   match is named, and the count of lines before it is the count that is sound. */
export async function verifyAuditChain(list) {
  const ordered = auditOrder(list);
  const counts = new Map();
  let prev = '';
  let good = 0;
  for (const line of ordered) {
    const key = auditKey(line);
    const occ = counts.get(key) || 0;
    counts.set(key, occ + 1);
    const ref = String(line.ref || line.id || '');
    if (!line.hash) return { ok: false, lines: ordered.length, good, firstBad: ref, why: 'no fingerprint' };
    if (String(line.prev || '') !== prev) return { ok: false, lines: ordered.length, good, firstBad: ref, why: 'out of place' };
    const want = await auditLineHash(prev, line, Number.isFinite(Number(line.occ)) ? Number(line.occ) : occ);
    if (want !== String(line.hash)) return { ok: false, lines: ordered.length, good, firstBad: ref, why: 'changed' };
    prev = String(line.hash);
    good += 1;
  }
  return { ok: true, lines: ordered.length, good, firstBad: '', why: '' };
}

/* The trail keeps two years. Older lines are written to one file in the office
   storage before the trail drops them, so nothing is lost on the way out. */
export const AUDIT_KEEP_MONTHS = 24;
export const auditCutoff = (now = new Date()) => {
  const date = new Date(now.getTime());
  date.setUTCMonth(date.getUTCMonth() - AUDIT_KEEP_MONTHS);
  return date.toISOString();
};

const COLLECTIONS = TABLES.map((table) => table.collection);
const TITLES = Object.fromEntries(TABLES.map((table) => [table.collection, table.title]));
const BY_NAME = Object.fromEntries(TABLES.map((table) => [table.collection, table]));

/* A page that asks for the office without the big lists still needs these three:
   the document room, the escrow portal and the purchase orders are opened from
   the menu and were never paged apart from the office, so they travel with it. */
export const KEPT_IN_LEAN = ['documents', 'escrows', 'purchaseOrders'];

/* The ids of every row, so a request never has to list the row folder. A listing
   is one of the calls the host counts against the daily allowance; the office
   record is read anyway, and the ids ride in it. An office whose record has no
   ids yet (saved by an older build) is listed the old way until its next save. */
export const rowIndexOf = (versions) => {
  const out = {};
  for (const collection of Object.keys(versions || {})) out[collection] = Object.keys(versions[collection] || {});
  return out;
};

const SAFE_KEY = /^[A-Za-z0-9._~%-]{1,240}$/;

/* A small content hash, so the office can tell "this client never touched that
   row" from "this client changed it" without keeping a second copy of it. */
export const rowHash = (data) => {
  const text = JSON.stringify(data === undefined ? null : data);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16);
};

const encode = (id) => encodeURIComponent(String(id || ''));
const decode = (key) => decodeURIComponent(String(key || ''));

/* Only a row with a text id can live on its own: the id is its file name and the
   name it comes back under. Anything else stays in the office record. */
const movable = (row) => Boolean(row && typeof row === 'object' && typeof row.id === 'string' && row.id);

export function createRows(io) {
  // io: { list(collection), get(collection,key), put(collection,key,text),
  //       del(collection,key), baseList(), baseGet(rev), basePut(rev,text),
  //       baseDel(rev) } — every method may be async.

  /* The ids the office record holds for each list, if it holds them. */
  let index = null;
  const useIndex = (map) => {
    index = null;
    if (!map || typeof map !== 'object') return null;
    const clean = {};
    for (const collection of COLLECTIONS) {
      if (Array.isArray(map[collection])) clean[collection] = map[collection].map((id) => String(id));
    }
    index = Object.keys(clean).length ? clean : null;
    return index;
  };
  const indexed = (collection) => Boolean(index && Array.isArray(index[collection]));
  const indexAdd = (collection, id) => {
    if (!indexed(collection)) return;
    if (!index[collection].includes(String(id))) index[collection].push(String(id));
  };
  const indexDrop = (collection, id) => {
    if (!indexed(collection)) return;
    index[collection] = index[collection].filter((held) => held !== String(id));
  };

  /* The names in one list: from the office record when it holds them, from a
     listing of the folder when it does not. */
  const listNames = async (collection) => {
    if (indexed(collection)) return index[collection].map((id) => `${encode(id)}.json`);
    return io.list(collection);
  };

  const readCollection = async (collection) => {
    const out = [];
    for (const listed of await listNames(collection)) {
      // The listing carries the file extension; the reader takes the row name.
      const key = String(listed).replace(/\.json$/, '');
      const text = await io.get(collection, key);
      if (!text) continue;
      try {
        const row = JSON.parse(text);
        if (!row || typeof row.id !== 'string' || !row.data) continue;
        out.push({ id: row.id, v: Number(row.v) || 0, data: row.data, o: Number.isFinite(Number(row.o)) ? Number(row.o) : null });
      } catch (err) {
        /* a half-written row is skipped rather than breaking the page */
      }
    }
    /* The place each row held in its list: a row written before places were kept
       goes after the ones that have one, in the order the bucket lists it. */
    return out
      .map((row, index) => ({ ...row, sort: row.o === null ? Number.MAX_SAFE_INTEGER + index : row.o }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ sort, ...row }) => row);
  };

  const readAll = async () => {
    const tables = {};
    for (const collection of COLLECTIONS) tables[collection] = await readCollection(collection);
    return tables;
  };

  /* One list, or a few, without the rest: a screen that needs the document room
     does not read every customer and job to get it. */
  /* The names in one list, without reading the records themselves: a page can
     take its slice first and read only the rows it shows. */
  const keys = async (collection) => (await listNames(collection)).map((listed) => decode(String(listed).replace(/\.json$/, '')));

  const readRow = async (collection, id) => {
    const text = await io.get(collection, encode(id));
    if (!text) return null;
    try {
      const row = JSON.parse(text);
      if (!row || typeof row.id !== 'string' || !row.data) return null;
      return { id: row.id, v: Number(row.v) || 0, data: row.data };
    } catch (err) {
      return null;
    }
  };

  const readSome = async (names) => {
    const tables = {};
    for (const collection of names) if (COLLECTIONS.includes(collection)) tables[collection] = await readCollection(collection);
    return tables;
  };

  /* The file of old audit lines sits beside the rows under a name of its own, so
     the trail can be trimmed without losing what went. */
  const EXPORT_NAME = /^audit-[0-9]{8}(-[a-z0-9]{1,8})?$/;
  const writeExport = async (key, text) => {
    if (!EXPORT_NAME.test(String(key))) throw new Error('That file name is not usable.');
    await io.put('auditExports', String(key), String(text));
  };
  const listExports = async () => (await io.list('auditExports')).map((key) => String(key).replace(/\.json$/, ''));
  const readExport = async (key) => (EXPORT_NAME.test(String(key)) ? io.get('auditExports', String(key)) : null);
  const dropExport = async (key) => {
    if (EXPORT_NAME.test(String(key))) await io.del('auditExports', String(key));
  };

  const writeRow = async (collection, id, data, v, o) => {
    const key = encode(id);
    if (!SAFE_KEY.test(key)) throw new Error('That row has no usable id.');
    const text = JSON.stringify({
      id,
      v,
      data,
      at: new Date().toISOString(),
      ...(Number.isFinite(Number(o)) ? { o: Number(o) } : {}),
    });
    await io.put(collection, key, text);
    indexAdd(collection, id);
  };

  /* Many rows at once: a bulk import writes a whole list in one call when the
     storage can take a batch, and one row at a time otherwise. */
  const writeMany = async (collection, entries) => {
    const prepared = [];
    for (const entry of entries || []) {
      if (!entry || !entry.id || !entry.data) continue;
      const id = String(entry.id);
      const key = encode(id);
      if (!SAFE_KEY.test(key)) throw new Error('That row has no usable id.');
      const text = JSON.stringify({
        id,
        v: entry.v,
        data: entry.data,
        at: new Date().toISOString(),
        ...(Number.isFinite(Number(entry.o)) ? { o: Number(entry.o) } : {}),
      });
      prepared.push({ id, key, text });
    }
    if (!prepared.length) return 0;
    if (typeof io.putMany === 'function') {
      await io.putMany(collection, prepared.map((one) => ({ key: one.key, text: one.text })));
    } else {
      for (const one of prepared) await io.put(collection, one.key, one.text);
    }
    for (const one of prepared) indexAdd(collection, one.id);
    return prepared.length;
  };

  const dropRow = async (collection, id) => {
    const key = encode(id);
    if (!SAFE_KEY.test(key)) return;
    await io.del(collection, key);
    indexDrop(collection, id);
  };

  /* A restore puts the whole office back, so the rows are replaced together with
     the record: every record from the copy is written afresh. */
  const replaceAll = async (tables) => {
    /* Every row goes and comes back, so the ids the record held are of no use
       until the record is written again: the folder is listed for this one
       request. */
    index = null;
    for (const collection of COLLECTIONS) {
      for (const listed of await io.list(collection)) await io.del(collection, String(listed).replace(/\.json$/, ''));
    }
    for (const collection of COLLECTIONS) {
      const list = tables[collection] || [];
      for (let index = 0; index < list.length; index += 1) {
        const row = list[index];
        if (!movable(row)) continue;
        await writeRow(collection, row.id, row, 1, index);
      }
    }
  };

  /* A search: the rows that hold the term, a page at a time, and how many match
     in all. When the storage can look for the term itself (the database does),
     a page costs the matches only. The file bucket cannot, so there the names are
     read and each row is matched on its text: the fallback still works, it is
     just as expensive as reading the list. In both places the term is matched as
     plain text, never as a pattern, and a page never reads the whole list to
     decide what follows it. */
  const search = async (collection, term, { after = '', limit = 200 } = {}) => {
    if (!COLLECTIONS.includes(collection)) return null;
    const needle = String(term || '').trim().toLowerCase();
    if (!needle) return null;
    const want = Math.min(500, Math.max(1, Number(limit) || 200));
    if (typeof io.find === 'function') {
      const found = await io.find(collection, needle, { after, limit: want });
      if (found && Array.isArray(found.rows)) {
        /* The matches come back with the page, so they are not read again. */
        const out = [];
        for (const one of found.rows) {
          try {
            const row = JSON.parse(one.body);
            if (!row || typeof row.id !== 'string' || !row.data) continue;
            out.push({ id: row.id, v: Number(row.v) || 0, data: row.data });
          } catch (err) {
            /* a half-written row is skipped rather than breaking the search */
          }
        }
        return { rows: out, next: found.next || null, total: Number(found.total) || out.length };
      }
    }
    const names = (await keys(collection)).sort((a, b) => String(a).localeCompare(String(b)));
    const start = after ? Math.max(0, names.findIndex((name) => name === after) + 1) : 0;
    const out = [];
    let total = 0;
    let next = null;
    for (let at = start; at < names.length; at += 1) {
      const row = await readRow(collection, names[at]);
      if (!row) continue;
      let text = '';
      try {
        text = JSON.stringify(row.data).toLowerCase();
      } catch (err) {
        text = '';
      }
      if (!text.includes(needle)) continue;
      total += 1;
      if (out.length < want) out.push(row);
      else if (!next) next = out[out.length - 1].id;
    }
    return { rows: out, next, total };
  };

  const versions = (tables) => {
    const map = {};
    for (const collection of COLLECTIONS) {
      map[collection] = {};
      for (const row of tables[collection] || []) map[collection][row.id] = { v: row.v, h: rowHash(row.data) };
    }
    return map;
  };

  return {
    readAll, readSome, readCollection, readRow, keys, search, writeRow, writeMany, dropRow, replaceAll, versions, useIndex, COLLECTIONS, TITLES,
    writeExport, listExports, readExport, dropExport,
  };
}

/* Does the office have any rows of its own yet? A record kept before the lists
   were split has none, and the first save after that moves them across once. */
export const hasRows = (tables) => Boolean(tables && COLLECTIONS.some((collection) => (tables[collection] || []).length));

const withRows = (workspace, tables, names) => {
  let ws = { ...(workspace || {}) };
  for (const collection of names) {
    const table = BY_NAME[collection];
    if (!table) continue;
    const list = (tables[collection] || []).map((row) => row.data);
    const held = table.read(ws);
    const inRecord = table.fix ? table.fix(Array.isArray(held) ? held : []) : (Array.isArray(held) ? held : []);
    /* A record with no text id stayed in the office record; it keeps its place
       at the end of the list it came from. */
    const strays = inRecord.filter((row) => !movable(row));
    /* No rows at all for this list means the record was never split for it (a
       record kept before the split, or one whose lists were empty): the list in
       the record is the truth. Once a list lives in rows, an empty table means
       the office really has none. */
    const keep = list.length ? strays : inRecord;
    table.write(ws, [...list, ...keep]);
  }
  return ws;
};

/* Keep these lists in the office record itself, so a page that loads without the
   big lists still has the document room, the escrow portal and the orders. */
export const keepInLean = (workspace, tables) => withRows(workspace, tables, KEPT_IN_LEAN);

/* The page that opens the office without its big lists. Every list that already
   lives in rows is left out, because the phone asks for it in pages of its own.
   A list that has no rows yet (an office saved before this build, whose lists
   have not been split) still travels here: hiding it would make every list the
   phone never saw look deleted on its next save. */
export const leanData = (workspace, tables) => {
  const ws = withRows(workspace, tables, COLLECTIONS);
  /* A list that lives in rows is asked for on its own, so it is not sent twice. */
  for (const table of TABLES) {
    if ((tables?.[table.collection] || []).length) table.write(ws, []);
  }
  return ws;
};

/* An office whose lists were never split still carries the trail inside its
   record: the lines are given their ids here, so a device sees the same name for
   a line that the first save will store it under. */
export const prepareAudit = (workspace) => {
  const ws = { ...(workspace || {}) };
  ws.audit = BY_NAME.audit.fix(Array.isArray(ws.audit) ? ws.audit : []);
  return ws;
};

/* How many records each list holds, taken from the version map a save already
   builds. The office record keeps these numbers, so a phone opening the office
   without its big lists reads no rows at all: it is told each count instead. */
export const rowCounts = (versions) => {
  const out = {};
  for (const collection of COLLECTIONS) out[collection] = Object.keys((versions && versions[collection]) || {}).length;
  return out;
};

/* The counts are usable only when every list has one; a record saved before
   they were kept has none, and the office reads the rows as it always did. */
export const isRowCounts = (value) => Boolean(
  value && typeof value === 'object' && COLLECTIONS.every((collection) => Number.isFinite(Number(value[collection]))),
);

/* The office without its big lists, built from the three lists that travel
   whole and the counts of the rest. A list with records in rows is left out; a
   list that has none yet still travels, so nothing looks deleted. */
export const leanFrom = (workspace, tables, counts) => {
  const ws = withRows(workspace, tables, KEPT_IN_LEAN);
  for (const table of TABLES) {
    if (Number((counts || {})[table.collection]) > 0) table.write(ws, []);
  }
  return ws;
};

export const assemble = (workspace, tables) => {
  if (!tables) return { ...(workspace || {}) };
  return withRows(workspace, tables, COLLECTIONS);
};

export const split = (workspace) => {
  const ws = { ...(workspace || {}) };
  const tables = {};
  for (const table of TABLES) {
    const held = table.read(ws);
    const list = table.fix ? table.fix(Array.isArray(held) ? held : []) : held;
    const rows = Array.isArray(list) ? list : [];
    tables[table.collection] = rows.filter(movable);
    /* A record without a text id cannot be its own row, so it stays in the office
       record rather than being dropped on the way through. */
    const strays = rows.filter((row) => !movable(row));
    table.write(ws, strays);
  }
  return { rest: ws, tables };
};
