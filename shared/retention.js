// How long the office keeps each kind of record, and the daily sweep that
// removes what is older than the owner's rule. Nothing is removed until the
// owner sets a rule for that kind of record; 0 means keep forever. Every run
// that removes something writes an audit line, and a run with nothing to remove
// only records when it last checked.
//
// Record kinds and their safety floors:
//   customers, jobs, documents, photos: at least 30 days
//   invoices: at least 2200 days (about 6 years, as tax rules ask)
// Photos are removed by the day the file arrived, and any link to a removed
// picture is cleared from the records at the same time.
import { assemble, hasRows, split, rowCounts, rowIndexOf, sealAuditLines } from './rows.js';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const RETENTION_MAX_DAYS = 36500;

export const RETENTION_TYPES = [
  { key: 'customers', label: 'Customers', short: 'Customers', minimum: 30, what: 'Customer records on the customer list, by the date they were created or joined.', note: '' },
  { key: 'jobs', label: 'Jobs', short: 'Jobs', minimum: 30, what: 'Work orders and jobs, by the date they were created.', note: '' },
  { key: 'invoices', label: 'Invoices', short: 'Invoices', minimum: 2200, what: 'Invoices, by their date.', note: 'Tax rules ask for invoices to be kept at least 6 years.' },
  { key: 'documents', label: 'Documents', short: 'Documents', minimum: 30, what: 'Document records, by the date they were added.', note: '' },
  { key: 'photos', label: 'Photos', short: 'Photos', minimum: 30, what: 'Picture files, by the day they arrived. Links to a removed picture are cleared from records too.', note: '' },
];

const listOf = (value) => (Array.isArray(value) ? value : []);

export const zeroRetentionCounts = () => ({ customers: 0, jobs: 0, invoices: 0, documents: 0, photos: 0 });

/* Read a date from a record. The first usable field wins, in the order below;
   updatedAt comes last so an edit does not make an old record look new. A bare
   year such as "2025" reads as 1 January of that year. */
export const retentionDate = (row) => {
  if (!row || typeof row !== 'object') return NaN;
  for (const field of ['createdAt', 'created', 'at', 'date', 'issued', 'since', 'completedAt', 'uploadedAt', 'updatedAt']) {
    const raw = row[field];
    if (raw == null || raw === '') continue;
    let text = String(raw).trim();
    if (!text) continue;
    if (/^\d{4}$/.test(text)) text = `${text}-01-01T00:00:00.000Z`;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(text)) text = `${text}T00:00:00.000Z`;
    const ms = Date.parse(text);
    if (Number.isFinite(ms)) return ms;
  }
  return NaN;
};

/* The rules that are in force, keeping only clean values. A stored value below
   its floor or above the ceiling is treated as off, never used to delete. */
export const retentionDaysOf = (workspace) => {
  const held = workspace && workspace.retention && typeof workspace.retention === 'object' && workspace.retention.days && typeof workspace.retention.days === 'object'
    ? workspace.retention.days
    : {};
  const out = {};
  for (const type of RETENTION_TYPES) {
    const n = Number(held[type.key]);
    out[type.key] = Number.isInteger(n) && n >= type.minimum && n <= RETENTION_MAX_DAYS ? n : 0;
  }
  return out;
};

export const retentionMetaOf = (workspace) => {
  const held = workspace && workspace.retention && typeof workspace.retention === 'object' ? workspace.retention : {};
  return {
    days: retentionDaysOf(workspace),
    lastRunAt: String(held.lastRunAt || ''),
    lastRun: held.lastRun && typeof held.lastRun === 'object' ? { ...zeroRetentionCounts(), ...held.lastRun } : null,
    updatedAt: String(held.updatedAt || ''),
    updatedBy: String(held.updatedBy || ''),
  };
};

/* Validate what the owner typed. Returns { ok: true, days } or { ok: false, error }. */
export const cleanRetentionInput = (input) => {
  const source = input && typeof input === 'object' && input.rules && typeof input.rules === 'object' ? input.rules : input;
  if (!source || typeof source !== 'object' || Array.isArray(source)) return { ok: false, error: 'Give the number of days for each kind of record.' };
  const days = {};
  for (const type of RETENTION_TYPES) {
    const raw = source[type.key];
    if (raw === undefined || raw === null || raw === '') {
      days[type.key] = 0;
      continue;
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0) return { ok: false, error: `${type.label}: give a whole number of days, or 0 to keep them.` };
    if (n === 0) {
      days[type.key] = 0;
      continue;
    }
    if (n > RETENTION_MAX_DAYS) return { ok: false, error: `${type.label}: keep it to ${RETENTION_MAX_DAYS} days or fewer.` };
    if (n < type.minimum) return { ok: false, error: `${type.label}: at least ${type.minimum} days.${type.note ? ` ${type.note}` : ''}` };
    days[type.key] = n;
  }
  return { ok: true, days };
};

export const summarizeRetention = (days) =>
  RETENTION_TYPES.map((type) => `${type.short} ${days && days[type.key] ? `${days[type.key]} days` : 'kept'}`).join(' · ');

/* What the current rules would remove right now, without changing anything. */
export function planRetention({ workspace, now = Date.now(), photoFiles = [] }) {
  const ws = workspace && typeof workspace === 'object' ? workspace : {};
  const days = retentionDaysOf(ws);
  const nowMs = typeof now === 'number' ? now : Date.now();
  const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
  const expiry = (ruleDays) => (Number.isFinite(ruleDays) && ruleDays > 0 ? nowMs - ruleDays * DAY_MS : null);
  const expired = (row, cutoff) => {
    if (cutoff === null) return false;
    const ms = retentionDate(row);
    return Number.isFinite(ms) && ms < cutoff;
  };
  const pick = (list, ruleDays) => {
    const cutoff = expiry(ruleDays);
    const kept = [];
    const gone = [];
    for (const row of listOf(list)) {
      if (row && expired(row, cutoff)) gone.push(row);
      else kept.push(row);
    }
    return { kept, gone };
  };
  const customers = pick(ws.customers, days.customers);
  const jobs = pick(roof.workOrders, days.jobs);
  const invoices = pick(ws.invoices, days.invoices);
  const docsRoof = pick(roof.documents, days.documents);
  const docsLegacy = pick(ws.documents, days.documents);
  const photoCutoff = expiry(days.photos);
  const photoKeys = [];
  const photoKept = [];
  const photoAll = listOf(photoFiles);
  for (const one of photoAll) {
    const key = String(one && one.key || '');
    if (!key) continue;
    const at = Date.parse(String(one && one.at || ''));
    if (photoCutoff !== null && Number.isFinite(at) && at < photoCutoff) photoKeys.push(key);
    else photoKept.push(key);
  }
  const counts = {
    customers: customers.gone.length,
    jobs: jobs.gone.length,
    invoices: invoices.gone.length,
    documents: docsRoof.gone.length + docsLegacy.gone.length,
    photos: photoKeys.length,
  };
  const total = counts.customers + counts.jobs + counts.invoices + counts.documents + counts.photos;
  const held = {
    customers: listOf(ws.customers).length,
    jobs: listOf(roof.workOrders).length,
    invoices: listOf(ws.invoices).length,
    documents: listOf(roof.documents).length + listOf(ws.documents).length,
    photos: photoAll.length,
  };
  return {
    days,
    counts,
    total,
    held,
    kept: {
      customers: customers.kept,
      jobs: jobs.kept,
      invoices: invoices.kept,
      documentsRoof: docsRoof.kept,
      documentsLegacy: docsLegacy.kept,
    },
    gone: {
      customers: customers.gone,
      jobs: jobs.gone,
      invoices: invoices.gone,
      documentsRoof: docsRoof.gone,
      documentsLegacy: docsLegacy.gone,
      photoKeys,
      photoKept,
    },
  };
}

/* Remove every exact link to one of the removed picture files from a value.
   Arrays drop the missing link and objects drop the empty field. A string that
   holds anything else is left alone. */
export const scrubPhotoRefs = (value, keys) => {
  if (!keys || !keys.size) return value;
  if (typeof value === 'string') {
    const match = value.match(/^\/api\/photo\/(p-[a-f0-9]{24}\.[a-z0-9]+)(?:[?#].*)?$/i);
    if (match && keys.has(match[1])) return undefined;
    return value;
  }
  if (Array.isArray(value)) {
    let changed = false;
    const out = [];
    for (const one of value) {
      const next = scrubPhotoRefs(one, keys);
      if (next === undefined) {
        changed = true;
        continue;
      }
      if (next !== one) changed = true;
      out.push(next);
    }
    return changed ? out : value;
  }
  if (value && typeof value === 'object') {
    let changed = false;
    const out = {};
    for (const key of Object.keys(value)) {
      const next = scrubPhotoRefs(value[key], keys);
      if (next === undefined) {
        changed = true;
        continue;
      }
      if (next !== value[key]) changed = true;
      out[key] = next;
    }
    return changed ? out : value;
  }
  return value;
};

/* Run the retention rules now. With force false (the daily schedule), a day
   that already ran is skipped. With no rule on, nothing is read from the rows
   or the photo store and nothing is written. */
export async function applyRetention({ store, rows = null, photos = null, now = Date.now(), actor = null, force = false } = {}) {
  const db = await store.read().catch(() => null);
  if (!db || !db.workspace || typeof db.workspace !== 'object') return { ran: false, total: 0, counts: zeroRetentionCounts(), reason: 'no-office' };
  const daysOn = retentionDaysOf(db.workspace);
  if (!RETENTION_TYPES.some((type) => daysOn[type.key] > 0)) return { ran: false, total: 0, counts: zeroRetentionCounts(), days: daysOn, reason: 'off' };
  const tables = rows ? await rows.readAll().catch(() => null) : null;
  const ws = tables && hasRows(tables) ? assemble(db.workspace, tables) : { ...db.workspace };
  const meta = retentionMetaOf(ws);
  const days = meta.days;
  const atMs = typeof now === 'number' ? now : Date.now();
  const at = new Date(atMs).toISOString();
  if (!force && meta.lastRunAt && String(meta.lastRunAt).slice(0, 10) === at.slice(0, 10)) {
    return { ran: false, total: 0, counts: meta.lastRun || zeroRetentionCounts(), days, reason: 'done-today', at: meta.lastRunAt };
  }
  let photoFiles = [];
  if (photos && typeof photos.files === 'function') photoFiles = await photos.files().catch(() => []);
  const plan = planRetention({ workspace: ws, now: atMs, photoFiles });
  const counts = plan.counts;
  const total = plan.total;
  const nextRetention = {
    ...((ws.retention && typeof ws.retention === 'object') ? ws.retention : {}),
    days,
    lastRunAt: at,
    lastRun: counts,
  };
  if (!total) {
    await store.update((next) => {
      const held = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      held.retention = { ...((held.retention && typeof held.retention === 'object') ? held.retention : {}), days, lastRunAt: at, lastRun: counts };
    }).catch(() => null);
    return { ran: true, total: 0, counts, days, at };
  }
  const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
  let nextWs = {
    ...ws,
    customers: plan.kept.customers,
    invoices: plan.kept.invoices,
    roofing: { ...roof, workOrders: plan.kept.jobs, documents: plan.kept.documentsRoof },
    retention: nextRetention,
  };
  if (Array.isArray(ws.documents)) nextWs.documents = plan.kept.documentsLegacy;
  if (plan.gone.photoKeys.length) nextWs = scrubPhotoRefs(nextWs, new Set(plan.gone.photoKeys));
  nextWs.retention = nextRetention;
  const actorName = actor && (actor.name || actor.email) ? String(actor.name || actor.email) : 'Retention schedule';
  const actorEmail = actor && actor.email ? String(actor.email) : 'schedule';
  const suffix = (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 8) : String(Math.random()).slice(2, 10)).toUpperCase();
  const lineId = `AUD-RET-${suffix}`;
  const line = {
    id: lineId,
    ref: lineId,
    at,
    actor: actorName,
    actorEmail,
    actorRole: actor && actor.role ? actor.role : 'system',
    action: 'Retention run finished',
    subject: 'Old records removed',
    outcome: `Customers ${counts.customers} · Jobs ${counts.jobs} · Invoices ${counts.invoices} · Documents ${counts.documents} · Photos ${counts.photos}`,
  };
  const existingAudit = listOf(nextWs.audit).filter((one) => one && typeof one === 'object');
  const { stamped } = await sealAuditLines([...existingAudit, { ...line }]);
  const sealed = stamped.get(lineId) || line;
  nextWs.audit = [sealed, ...existingAudit];
  const rowsMode = Boolean(rows && tables && hasRows(tables));
  if (rowsMode) {
    const parts = split(nextWs);
    await rows.replaceAll(parts.tables);
    const restored = await rows.readAll().catch(() => null);
    await store.update((next) => {
      next.workspace = parts.rest;
      if (restored) {
        next.rowCounts = rowCounts(rows.versions(restored));
        next.rowIndex = rowIndexOf(rows.versions(restored));
      }
      next.rowLog = [];
      next.rev = Number(next.rev) + 1;
      next.updatedAt = at;
      next.updatedBy = actorEmail;
    });
  } else {
    await store.update((next) => {
      next.workspace = nextWs;
      next.rev = Number(next.rev) + 1;
      next.updatedAt = at;
      next.updatedBy = actorEmail;
    });
  }
  if (photos && typeof photos.remove === 'function') {
    for (const key of plan.gone.photoKeys) await photos.remove(key).catch(() => false);
  }
  return { ran: true, total, counts, days, at };
}

export async function sweepRetention(args = {}) {
  try {
    return await applyRetention(args);
  } catch (err) {
    return { ran: false, total: 0, counts: zeroRetentionCounts(), error: String(err && err.message ? err.message : err) };
  }
}
