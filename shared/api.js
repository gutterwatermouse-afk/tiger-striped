// The office API, written once against Web-standard Request/Response so the same
// routes run on the local server and on Cloudflare.
import { assemble, split, rowHash, hasRows, leanData, leanFrom, rowCounts, rowIndexOf, isRowCounts, KEPT_IN_LEAN, prepareAudit, auditCutoff, AUDIT_KEEP_MONTHS, auditOrder, sealAuditLines, resealAuditLines, auditRepairSafe, verifyAuditChain } from './rows.js';
import { cookieReader, cookieHeader, hashPassword, randomId } from './auth.js';
import { publicPartnerData } from './shares.js';
import { payRun, rerun, t4s, pd7a, register, reviewPack, filingChecklist } from './payroll.js';
import { newTotpSecret, verifyTotp, otpauthUrl, newRecoveryCodes, hashRecoveryCode } from './totp.js';
import { note as noteUsage, write as writeUsage, report as usageReport, takePending as usageTake, foldInto as usageFold, keepBack as usageKeepBack, settle as usageSettle } from './usage.js';
import { partnerBooksEntitlement, freshPartnerBook, partnerBookSummary, partnerReportRange, buildPartnerJournalEntry, buildPartnerReceiptEntry } from './partner-books.js';
import { buybackCatalog, buybackOf, freshBuyback, buildBuybackRequest, stockIn, stockSummary, publicBuybackRequest, MBB_GST_RATE, MBB_TERMS_VERSION } from './buyback.js';
import { cleanIssuer, discoverProvider, authorizationUrl, exchangeCode, verifyIdToken, randomToken, pkceChallenge, domainAllowed } from './sso.js';
import { SCIM_USER_SCHEMA, SCIM_LIST_SCHEMA, SCIM_ERROR_SCHEMA, scimTokenHash, scimTokenMatches, scimErrorBody, scimEmailOf, scimProfileOf, scimUserOf } from './scim.js';
import { roleTableOf, peopleOf, roleOf, cleanRoleInput, screenView, restoreScreenHidden, screenRowAllowed } from './roles.js';
import { adminAllowlistOf, cleanAllowlist, ipInList, adminIpBlocked, ADMIN_IP_MESSAGE } from './ip-allowlist.js';
import { buildOfficeExport, officeZipStream, ZIP_MAX_BYTES } from './office-export.js';
import { buildAccountingExport, accountingZipStream } from './accounting-export.js';
import { CUSTOM_FIELD_TARGETS, CUSTOM_FIELD_TYPES, CUSTOM_FIELD_LIMITS, customFieldsOf, planCustomFieldAction } from './custom-fields.js';
import { APPROVAL_LIMITS, APPROVAL_DEFAULT_RULE, approvalsOf, planApprovalAction, planInvoiceGate, docBelongsToHeld } from './approvals.js';
import { RETENTION_TYPES, cleanRetentionInput, retentionMetaOf, planRetention, applyRetention, sweepRetention, summarizeRetention, scrubPhotoRefs } from './retention.js';
import { findCustomerRecords } from './erasure.js';
import { DPA_STATUS, DPA_VERSION, DPA_UPDATED, DPA_SECTIONS, SUBPROCESSORS, dpaText } from './dpa.js';
import { LOCATION_STATUS, LOCATION_VERSION, LOCATION_UPDATED, LOCATION_FACTS, LOCATION_SECTIONS, LOCATION_DECISIONS, locationText } from './location.js';
import { VENDORS_VERSION, VENDORS_UPDATED, VENDOR_STATUSES, VENDOR_REVIEW_STATUSES, vendorList, vendorSummary, vendorsText } from './vendors.js';
import { DEPENDENCIES_VERSION, DEPENDENCIES_UPDATED, CHECK_LIMITS, dependencyPayload, dependenciesText, dependencySummary, cleanDependencyCheck } from './dependencies.js';
import { PCI_VERSION, PCI_UPDATED, PCI_LIMITS, pciPayload, pciText, cleanPciAttestation, cleanPciAttestations } from './pci.js';
import { GDPR_VERSION, GDPR_UPDATED, GDPR_LIMITS, gdprPayload, gdprText, cleanGdprAttestation, cleanGdprAttestations } from './gdpr.js';
import { POLICIES_VERSION, POLICIES_UPDATED, policiesPayload, policiesText, cleanPolicySignoff, cleanPolicySignoffs, cleanHipaaDecision, cleanHipaaRecord, policyById } from './policies.js';
import { ENCRYPTION_VERSION, ENCRYPTION_UPDATED, encryptionPayload, encryptionText } from './encryption.js';
import { AUDIT_POLICY_VERSION, AUDIT_POLICY_UPDATED, AUDIT_POLICY_READ_LOG_KEEP, auditPolicyPayload, auditPolicyText } from './audit-policy.js';
import { TRUST_VERSION, TRUST_UPDATED, TRUST_QUESTIONS, trustText } from './trust.js';
import { QUESTIONNAIRE_VERSION, QUESTIONNAIRE_UPDATED, QUESTIONNAIRE_QUESTIONS, questionnaireSummary, questionnaireSections, questionnaireText, questionnaireCsv } from './questionnaire.js';
import { clientIp as adTrackIp, publicDoorClass, officeDoorClass, doorLimit } from './rate-limit.js';
import { copyOffsiteNow, downloadLatestOffsiteBackup, offsiteConfig, offsiteStatusPublic } from './offsite.js';
import { environmentInfo } from './environment.js';
import { planBulkImport } from './bulk-import.js';
import { API_RESOURCES, WEBHOOK_EVENTS, WEBHOOK_EVENT_KEYS, newApiKey, parseApiKeyToken, newWebhookSecret, cleanWebhookUrl, publicKey, recordFor, eventsFromSave, enqueueWebhooks, flushWebhooks, sha256Hex, sameKeyHash } from './webhooks.js';

export { sweepRetention };

/* A sign-in is allowed five wrong passwords in a quarter of an hour. After that
   the account rests for a quarter of an hour, so a guessing attack cannot run. */
const ATTEMPT_LIMIT = 5;
const ATTEMPT_WINDOW_MS = 15 * 60_000;
const LOCK_MS = 15 * 60_000;
const PENDING_LOGIN_MS = 5 * 60_000;

/* Storage is talked about in the size a person knows: megabytes and gigabytes. */
const sizeText = (bytes) => {
  const value = Number(bytes) || 0;
  if (value >= 1024 ** 3) return `${Math.round((value / 1024 ** 3) * 10) / 10} GB`;
  if (value >= 1024 ** 2) return `${Math.round(value / 1024 ** 2)} MB`;
  return `${Math.max(0, Math.round(value / 1024))} KB`;
};

/* The audit trail keeps two years. Once a day the office checks for lines older
   than that: they are written to one file in the office storage first, and only
   then are they removed from the trail. */
const AUDIT_TRIM_EVERY_MS = 24 * 60 * 60_000;
const trimAudit = async ({ rows, store }) => {
  if (!rows || typeof rows.writeExport !== 'function' || typeof rows.listExports !== 'function') return 0;
  const db = await store.read();
  const last = Date.parse(String((db && db.auditTrim && db.auditTrim.at) || '')) || 0;
  if (Date.now() - last < AUDIT_TRIM_EVERY_MS) return 0;
  const cutoff = auditCutoff();
  const trail = (await rows.readAll()).audit || [];
  const old = trail.filter((row) => row && row.data && String(row.data.at || '') < cutoff);
  let file = '';
  let lines = 0;
  if (old.length) {
    const cells = ['ref', 'at', 'actor', 'actorEmail', 'actorRole', 'action', 'subject', 'outcome'];
    const cell = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
    const text = [cells.join(','), ...old.map((row) => cells.map((key) => cell(row.data[key])).join(','))].join('\n');
    file = `audit-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;
    if (!(await rows.readExport(file).catch(() => null))) await rows.writeExport(file, text);
    for (const row of old) await rows.dropRow('audit', row.id);
    lines = old.length;
    /* The last twelve files are kept: a year of monthly exports and the rest of
       the two-year trail. */
    const kept = (await rows.listExports().catch(() => [])).sort();
    for (const name of kept.slice(0, Math.max(0, kept.length - 12))) await rows.dropExport(name).catch(() => null);
  }
  await store.update((next) => {
    next.auditTrim = { at: new Date().toISOString(), cutoff, lines, file };
    /* A line filed into the older export is gone from the trail, so its name is
       freed for a later line. */
    if (old.length && next.auditPosts && typeof next.auditPosts === 'object') {
      const gone = new Set(old.map((row) => String(row.id)));
      for (const [name, id] of Object.entries(next.auditPosts)) if (gone.has(String(id))) delete next.auditPosts[name];
    }
  });
  return lines;
};

/* When a backup copy was taken: the hour stamp in a copy's name (h-2026121110)
   or the day stamp (d-20261211), both in UTC. */
/* One wrong change can be undone without a whole restore: the last 40 changed
   records keep the value they had before the change that touched them. The undo
   list lives on the office record, not in the workspace, so a device save cannot
   wipe it. Audit lines and whole-office restores are never undone this way. */
const UNDO_KEEP = 40;
/* A bulk import dry run keeps its token for half an hour, and only the newest
   few previews are kept so old ones cannot pile up on the office record. */
const BULK_IMPORT_PREVIEW_MS = 30 * 60_000;
const BULK_IMPORT_KEEP = 8;
const UNDO_TITLES = {
  customers: 'Customer', roofingContractors: 'Partner', messengerThreads: 'Message thread',
  roofingReviews: 'Review', documents: 'Document', alerts: 'Alert', invoices: 'Invoice',
  payrollRuns: 'Pay run', payrollEmployees: 'Payroll person', roofingEstimates: 'Estimate',
  workOrders: 'Job', roofingQuotes: 'Quote', purchaseOrders: 'Purchase order', escrows: 'Escrow',
};
const undoTitleOf = (collection) => UNDO_TITLES[collection] || String(collection || 'Record');
const undoLabelOf = (collection, record) => {
  const row = record && typeof record === 'object' ? record : {};
  if (collection === 'customers') return String(row.name || row.company || row.email || row.id || 'Customer');
  if (collection === 'workOrders') return String(row.id ? `${row.id}${row.address ? ` · ${row.address}` : ''}` : row.address || 'Job');
  if (collection === 'invoices') return String(row.number || row.invoiceNumber || row.id || 'Invoice');
  if (collection === 'documents') return String(row.name || row.title || row.id || 'Document');
  if (collection === 'roofingContractors') return String(row.company || row.name || row.contact || row.id || 'Partner');
  if (collection === 'roofingEstimates' || collection === 'roofingQuotes') return String(row.id || row.name || undoTitleOf(collection));
  if (collection === 'alerts') return String(row.title || row.text || row.id || 'Alert').slice(0, 80);
  return String(row.name || row.title || row.id || undoTitleOf(collection));
};
const undoFieldsOf = (before, after) => {
  if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null)).slice(0, 8);
};

const backupKeyAt = (key) => {
  const clean = String(key || '');
  const hour = /^h-(\d{4})(\d{2})(\d{2})(\d{2})$/.exec(clean);
  if (hour) return Date.UTC(Number(hour[1]), Number(hour[2]) - 1, Number(hour[3]), Number(hour[4]));
  const day = /^d-(\d{4})(\d{2})(\d{2})$/.exec(clean);
  if (day) return Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
  return 0;
};

/* When the newest copy was taken, and how many are kept, read from the office
   record's own note. The copy folder is not listed for this: a listing is a
   storage call, and the public status page is what an outside watch visits every
   minute. A listing of that folder on every visit would spend the day's calls by
   itself. */
const backupWhen = (db) => ({
  at: Date.parse(String((db && db.backupAt) || '')) || backupKeyAt(db && db.backupHour),
  count: Number(db && db.backupCount) || 0,
});

const lockMinutesLeft = (db, email) => {
  const row = db.loginAttempts && typeof db.loginAttempts === 'object' ? db.loginAttempts[email] : null;
  const until = Number(row && row.until) || 0;
  return until > Date.now() ? Math.max(1, Math.ceil((until - Date.now()) / 60_000)) : 0;
};
const noteWrongPassword = async (store, email) => {
  const out = await store.update((db) => {
    db.loginAttempts = db.loginAttempts && typeof db.loginAttempts === 'object' ? db.loginAttempts : {};
    const now = Date.now();
    const kept = db.loginAttempts[email];
    const row = kept && Number(kept.first) > now - ATTEMPT_WINDOW_MS ? kept : { count: 0, first: now };
    row.count = Number(row.count || 0) + 1;
    if (row.count >= ATTEMPT_LIMIT) {
      row.until = now + LOCK_MS;
      row.count = 0;
      row.first = now;
    }
    db.loginAttempts[email] = row;
    const keys = Object.keys(db.loginAttempts);
    if (keys.length > 500) for (const key of keys.slice(0, keys.length - 500)) delete db.loginAttempts[key];
    return { locked: Boolean(row.until && row.until > now), left: Math.max(0, ATTEMPT_LIMIT - Number(row.count || 0)) };
  });
  return out;
};
/* A wrong-password count is cleared only when there is one to clear. A normal
   sign-in therefore writes no office record at all: it only writes its own small
   session row. That removes the one record write every sign-in used to make, so
   thirty people arriving at once no longer queue on the same record, and the day
   costs thirty storage calls instead of sixty. */
const clearWrongPasswords = async (store, email) => {
  const db = await store.read();
  if (!db.loginAttempts || !db.loginAttempts[email]) return;
  await store.update((next) => {
    if (next.loginAttempts) delete next.loginAttempts[email];
  });
};
const wrongPassword = async (store, email) => {
  const state = await noteWrongPassword(store, email);
  return json(401, {
    ok: false,
    error: state.locked
      ? 'Too many wrong passwords. Try again in 15 minutes, or ask the owner to reset the password.'
      : `That password does not match this address. ${state.left} ${state.left === 1 ? 'try' : 'tries'} left before the account rests.`,
  });
};

const MAX_BODY = 24 * 1024 * 1024;

/* The office record is saved in parts: payroll, the settings, the activity log,
   each list inside the roofing portal. Each part carries the save that last
   changed it, so two people on different parts never block each other, and a
   device holding an old copy cannot put it back over a newer one. */
const PART_TITLES = {
  payroll: 'payroll',
  settings: 'the office settings',
  audit: 'the activity log',
  accounting: 'accounting',
  store: 'the store room',
  roofing: 'the roofing portal',
  messenger: 'the messenger',
  customers: 'the customer list',
  alerts: 'the alerts',
  applications: 'the hiring desk',
  events: 'the events list',
};
const partTitle = (part) => {
  const [head, tail] = String(part || '').split('.');
  if (PART_TITLES[head]) return PART_TITLES[head];
  if (tail) return tail.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return 'that part of the office';
};
/* Each part with a small hash of its content. An object is split one level down,
   so a change to the quotes and a change to the crew list do not look the same. */
const partMap = (rest) => {
  const out = {};
  for (const [key, value] of Object.entries(rest || {})) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [sub, subValue] of Object.entries(value)) out[`${key}.${sub}`] = rowHash(subValue);
    } else {
      out[key] = rowHash(value);
    }
  }
  return out;
};
/* Live updates are kept apart by company. Every company has one room, named from
   the company itself, and every job has a channel inside that room. Two
   companies never share a room, and a job channel only carries that job. */
const shortKey = (text) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
};
const roomPart = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/* The company is the office itself: its owner, whatever staff address asks. */
export function companyRoom(workspace, email = '') {
  const owner = String(
    (workspace && (workspace.ownerEmail || (workspace.profile && workspace.profile.contactEmail))) || email || 'company',
  )
    .trim()
    .toLowerCase();
  const name = roomPart(owner.split('@')[0]) || 'company';
  return `office-${name}-${shortKey(owner)}`;
}

export function jobRoom(workspace, email, jobId) {
  const id = String(jobId || '').trim().toLowerCase();
  return `${companyRoom(workspace, email)}-job-${roomPart(id) || shortKey(id)}`;
}

/* Staff of the office may follow any of its jobs; a homeowner only their own. */
export function mayFollowJob(workspace, who, jobId) {
  if (!jobId) return false;
  if (!who || !who.email) return false;
  if (who.role !== 'customer') return true;
  return customerJobs(workspace, who).some((job) => String(job && job.id) === String(jobId));
}

/* The status page walks the trail at most every thirty seconds. */
let trailCache = { rev: -1, at: 0, state: '', detail: '' };

/* The money the office holds, added up here so a first screen is exact without
   reading every invoice. The rules are the ones the screens use: a paid invoice
   counts in full, an open one counts the part paid, and the rest is outstanding.
   The answer is kept per save revision, so a page open adds up the rows once. */
const SUMS_KEPT = new Map();
const moneyValue = (invoice) => Number(invoice.total) || (Number(invoice.amount) || 0) * 1.05;
const moneyPaid = (invoice) => (invoice.status === 'paid' ? moneyValue(invoice) : Math.min(moneyValue(invoice), Number(invoice.amountPaid) || 0));
const moneyRound = (value) => Math.round(value * 100) / 100;

/* The books the office holds: revenue, materials, crew labour, the sales
   commission and the GST, which are what the ledger posts from the invoices and
   the jobs. The rules are the ledger's own, so the office's figures and a screen
   that adds up every row give the same money. The answer is kept per save
   revision, so a page open pays for the read once. */
const TIGER_SHARE = 0.128;
const SALES_COMMISSION = 0.08;
const GST_TAX = 0.05;
/* `gstCollected` is the tax charged on the money billed before GST, and `gstItc`
   the tax paid on the materials each job buys. */
const booksBlank = () => ({ revenue: 0, byTrade: {}, byAccount: {}, procurement: 0, office: 0, materials: 0, labour: 0, commission: 0, wages: 0, employer: 0, gstCollected: 0, gstItc: 0, cashIn: 0, cashOut: 0 });
/* The expense account each kind of receipt posts to, the same map the ledger
   uses when it books an expense. */
const EXPENSE_ACCOUNT = { Materials: '5000', Fuel: '6200', Vehicles: '6200', Insurance: '6600', 'Rent & yard': '6500', Office: '6100', Tools: '6100', Software: '6100', Licences: '6600', Travel: '6400', Other: '6100' };
const booksAccount = (books, code, amount) => {
  const key = String(code || '');
  const value = moneyRound(Number(amount) || 0);
  if (!key || !value) return;
  books.byAccount[key] = moneyRound((books.byAccount[key] || 0) + value);
};
/* The account each loan product sits in, the same five the ledger uses. */
const LOAN_ACCOUNT = { equipment: '2400', vehicle: '2450', mortgage: '2500', loc: '2550', term: '2550' };
const loanAccountOf = (loan) => LOAN_ACCOUNT[(loan && loan.productId) || 'equipment'] || '2400';
const loanPaymentOf = (principal, annualRate, months) => {
  const amount = Number(principal) || 0;
  const count = Math.max(1, Math.round(Number(months) || 1));
  const rate = (Number(annualRate) || 0) / 1200;
  if (amount <= 0) return 0;
  if (rate <= 0) return moneyRound(amount / count);
  return moneyRound(amount * rate / (1 - Math.pow(1 + rate, -count)));
};
/* The loan's own payment schedule, the same months and interest the ledger
   posts. */
const loanScheduleOf = (loan) => {
  const rows = [];
  const rate = (Number(loan && loan.rate) || 0) / 1200;
  const months = loan && loan.interestOnly ? 240 : Math.max(1, Math.round(Number(loan && loan.months) || 1));
  const payment = Number(loan && loan.payment) || loanPaymentOf(loan && loan.principal, loan && loan.rate, months);
  let balance = moneyRound(Number(loan && loan.principal) || 0);
  for (let at = 1; at <= months && balance > 9e-3; at += 1) {
    const interest = moneyRound(balance * rate);
    let principal = loan && loan.interestOnly ? 0 : moneyRound(payment - interest);
    if (principal > balance) principal = balance;
    balance = moneyRound(balance - principal);
    rows.push({ n: at, payment: moneyRound(principal + interest), interest, principal });
  }
  return rows;
};
const addDaysIso = (iso, days) => {
  const at = new Date(`${String(iso || '').slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(at.getTime())) return String(iso || '').slice(0, 10);
  at.setUTCDate(at.getUTCDate() + Number(days || 0));
  return at.toISOString().slice(0, 10);
};
/* The bank activity the ledger books: the partner money put in, the subscription
   and bid fee charges with their tax, and the plain money in and out. The rules
   are the ledger's own, line for line. */
const bankEntriesOf = (ledger) => {
  const entries = [];
  const seen = new Set();
  const rows = Array.isArray(ledger) ? ledger.slice().reverse() : [];
  rows.forEach((row, index) => {
    const amount = moneyRound(Number(row && row.amount) || 0);
    const gst = moneyRound(Number(row && row.gst) || 0);
    const base = moneyRound(row && row.base != null ? Number(row.base) || 0 : Math.max(0, amount - gst));
    if (!amount && !gst && !base) return;
    const note = String((row && row.note) || '');
    if (/job profit/i.test(note)) return;
    const key = `bank:${(row && row.at) || index}:${amount}:${gst}:${note.slice(0, 24)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const when = row.at ? String(row.at).slice(0, 10) : '';
    const line = (code, dr, cr) => ({ code, dr, cr });
    if (row.kind === 'deposit' || /partner funds top-up|funds added/i.test(note)) {
      if (amount > 0) entries.push({ key, when, lines: [line('1000', amount, 0), line('2150', 0, amount)] });
      return;
    }
    let code = '4300';
    if (/bid fee/i.test(note)) code = '4200';
    else if (/subscription|seat/i.test(note)) code = '4100';
    else if (['Land', 'Facilities', 'Equipment', 'Residential', 'Commercial'].includes(row.category)) return;
    else if (/catalogue|purchase|asset/i.test(note)) return;
    else if (/dispute|credit|refund/i.test(note)) code = '5200';
    else if (/fuel|vehicle/i.test(note)) code = '6200';
    else if (/software|office|tool/i.test(note)) code = '6100';
    if ((code === '4100' || code === '4200') && gst > 0) {
      const gross = moneyRound(amount || base + gst);
      entries.push({
        key,
        when,
        lines: row.cash === false
          ? [line('2150', gross, 0), line(code, 0, base), line('2100', 0, gst)]
          : [line('1000', gross, 0), line(code, 0, base), line('2100', 0, gst)],
      });
      return;
    }
    if (!amount) return;
    entries.push({
      key,
      when,
      lines: amount > 0
        ? [line('1000', amount, 0), line(code, 0, amount)]
        : [line(code, Math.abs(amount), 0), line('1000', 0, Math.abs(amount))],
    });
  });
  return entries;
};
/* The last four kinds of ledger entry, built once from the office record: the
   loans, the bank activity, the GST remittances and the manual journal entries.
   Each is the ledger's own entry, line for line, so the office and a phone that
   has every record post the same money. */
const closingLedgerOf = (accounting, store, workspace = {}) => {
  const books = accounting && typeof accounting === 'object' ? accounting : {};
  const entries = [];
  const row = (code, dr, cr) => ({ code, dr, cr });
  let loans = 0;
  for (const loan of Array.isArray(books.loans) ? books.loans : []) {
    if (!loan || !loan.id) continue;
    loans += 1;
    const opened = String(loan.openedAt || '').slice(0, 10);
    const account = loanAccountOf(loan);
    const principal = moneyRound(Number(loan.principal) || 0);
    const line = (code, dr, cr) => ({ code, dr, cr });
    if (principal) entries.push({ key: `loan:${loan.id}:draw`, when: opened, source: 'loan', lines: [line('1000', principal, 0), line(account, 0, principal)] });
    if (loan.payoffAmount) {
      const payoff = moneyRound(Number(loan.payoffAmount) || 0);
      entries.push({ key: `loan:${loan.id}:payoff`, when: String(loan.closedAt || '').slice(0, 10), source: 'loan', lines: [line(account, payoff, 0), line('1000', 0, payoff)] });
    }
    const schedule = loanScheduleOf(loan);
    const paid = Math.min(Number(loan.paid) || 0, schedule.length);
    schedule.slice(0, paid).forEach((row) => {
      entries.push({
        key: `loan:${loan.id}:pay:${row.n}`,
        when: addDaysIso(opened, row.n * 30),
        source: 'loan',
        lines: [
          ...row.principal ? [line(account, row.principal, 0)] : [],
          ...row.interest ? [line('6300', row.interest, 0)] : [],
          line('1000', 0, row.payment),
        ],
      });
    });
  }
  const bank = bankEntriesOf((store && store.ledger) || (books.store && books.store.ledger) || []);
  entries.push(...bank.map((one) => ({ ...one, source: 'bank' })));
  let gstPeriods = 0;
  const overhead = books.overhead && typeof books.overhead === 'object' ? books.overhead : {};
  for (const key of Object.keys(overhead.gst || {})) {
    const record = overhead.gst[key] || {};
    const net = moneyRound(Number(record.amount) || 0);
    const collected = moneyRound(Number(record.collected) || 0);
    const itc = moneyRound(Number(record.itc) || 0);
    if (!(net > 0)) continue;
    gstPeriods += 1;
    const when = String(record.due || '').slice(0, 10);
    const side = (code, dr) => (dr >= 0 ? { code, dr, cr: 0 } : { code, dr: 0, cr: -dr });
    entries.push({ key: `gst-fund-${key}`, when, source: 'Tax account', lines: [{ code: '1010', dr: net, cr: 0 }, { code: '1000', dr: 0, cr: net }] });
    entries.push({ key: `gst-remit-${key}`, when, source: 'CRA', remit: true, lines: [side('2100', collected), side('1200', -itc), { code: '1010', dr: 0, cr: net }] });
  }
  /* The manual entries and the reversals of them. A reversal is saved as
     "manual-rev:", so the two kinds are read together: the reversal carries the
     reversed lines and the day it was posted, and the office names its key so a
     phone can leave its own copy out. */
  let manual = 0;
  let reversals = 0;
  const manualKeys = [];
  for (const entry of Array.isArray(books.journal) ? books.journal : []) {
    if (!entry || !Array.isArray(entry.lines)) continue;
    const entryKey = String(entry.key || '');
    const reversal = entryKey.startsWith('manual-rev:');
    if (!reversal && !entryKey.startsWith('manual:')) continue;
    if (!entry.lines.length) continue;
    if (reversal) reversals += 1;
    else manual += 1;
    manualKeys.push(entryKey);
    entries.push({
      key: entryKey,
      when: String(entry.date || '').slice(0, 10),
      source: reversal ? 'manual-reversal' : 'manual',
      lines: entry.lines.map((one) => ({
        code: String((one && one.code) || ''),
        dr: moneyRound(Number(one && one.dr) || 0),
        cr: moneyRound(Number(one && one.cr) || 0),
      })).filter((one) => one.code),
    });
  }
  /* The sales desk money and the customer credit notes: the record the office
     holds, posted by the ledger's own rules. A commission and an expense leave
     the bank; a credit note gives money back and takes 5% of it off the tax
     collected. */
  let salesPays = 0;
  let salesExpenses = 0;
  const desk = workspace && workspace.salesDesk && typeof workspace.salesDesk === 'object' ? workspace.salesDesk : {};
  for (const pay of Array.isArray(desk.payouts) ? desk.payouts : []) {
    const amount = moneyRound(Number(pay && pay.amount) || 0);
    if (!pay || !pay.id || !(amount > 0)) continue;
    salesPays += 1;
    entries.push({ key: `sales-pay:${pay.id}`, when: String(pay.date || '').slice(0, 10), source: 'sales', lines: [row('2300', amount, 0), row('1000', 0, amount)] });
  }
  for (const one of Array.isArray(desk.expenses) ? desk.expenses : []) {
    const amount = moneyRound(Number(one && one.amount) || 0);
    if (!one || !one.id || !(amount > 0) || one.paidBy !== 'Tiger') continue;
    salesExpenses += 1;
    entries.push({ key: `sales-expense:${one.id}`, when: String(one.date || '').slice(0, 10), source: 'sales', lines: [row(one.account || '6100', amount, 0), row('1000', 0, amount)] });
  }
  let credits = 0;
  const disputes = workspace && workspace.roofing && Array.isArray(workspace.roofing.disputes) ? workspace.roofing.disputes : [];
  for (const dispute of disputes) {
    const resolved = dispute && dispute.resolution;
    const amount = moneyRound(Number(resolved && resolved.amount) || 0);
    if (!resolved || !(amount > 0) || resolved.method === 'invoice' || resolved.method === 'talk') continue;
    const gross = resolved.cashRefund != null ? moneyRound(Number(resolved.cashRefund) || 0) : amount;
    if (!(gross > 0)) continue;
    credits += 1;
    const gstPart = moneyRound(gross * GST_TAX / (1 + GST_TAX));
    const net = moneyRound(gross - gstPart);
    entries.push({
      key: `dispute:${dispute.id}:credit`,
      when: String(dispute.resolvedAt || resolved.at || '').slice(0, 10),
      source: 'dispute',
      lines: [row('5200', net, 0), ...gstPart ? [row('2100', gstPart, 0)] : [], row('1000', 0, gross)],
    });
  }
  /* The supplier payments, the money a partner was paid back, the lines of the
     statement feed, the typed bank transfers and the opening cash line. */
  let paybacks = 0;
  for (const expense of Array.isArray(books.supplierPayments) ? books.supplierPayments : []) {
    const amount = moneyRound(Number(expense && expense.amount) || 0);
    if (!expense || !expense.id || !(amount > 0)) continue;
    entries.push({ key: `supplier-pay:${expense.id}`, when: String(expense.at || '').slice(0, 10), source: 'payout', lines: [row('2050', amount, 0), row('1000', 0, amount)] });
  }
  const scans = workspace && Array.isArray(workspace.receiptScans) ? workspace.receiptScans : [];
  for (const scan of scans) {
    if (!scan || !scan.paidAt || scan.personKind !== 'partner') continue;
    const amount = moneyRound(Number(scan.credited) || 0);
    if (!amount) continue;
    paybacks += 1;
    entries.push({ key: `receipt:${scan.id}:paid`, when: String(scan.paidAt).slice(0, 10), source: 'reimbursement', lines: [row('2150', amount, 0), row('1000', 0, amount)] });
  }
  let feed = 0;
  const opening = 0;
  const keys = [];
  for (const saved of Array.isArray(books.journal) ? books.journal : []) {
    const key = String(saved && saved.key || '');
    const typed = key.startsWith('manual-bank:');
    const imported = key.startsWith('bankimp:');
    /* The opening cash line is not taken from here: the office works it out
       from the bank balance it holds, so it can never be a page's figure. */
    if (!typed && !imported) continue;
    if (!Array.isArray(saved.lines) || !saved.lines.length) continue;
    const lines = saved.lines.map((one) => ({
      code: String((one && one.code) || ''),
      dr: moneyRound(Number(one && one.dr) || 0),
      cr: moneyRound(Number(one && one.cr) || 0),
    })).filter((one) => one.code);
    if (!lines.length) continue;
    keys.push(key);
    feed += 1;
    entries.push({ key, when: String(saved.date || '').slice(0, 10), source: imported ? 'import' : 'manual', lines });
  }
  for (const one of entries) {
    const key = String(one.key || '');
    if (/^(supplier-pay:|sales-pay:|sales-expense:|dispute:|receipt:)/.test(key)) keys.push(key);
  }
  /* The manual entries and their reversals are named too, so a phone leaves its
     own copy out only when the office holds that exact entry. */
  keys.push(...manualKeys);
  return { entries, keys, counted: { loans, bankLines: bank.length, gstPeriods, manual, reversals, salesPays, salesExpenses, credits, paybacks, feed, opening } };
};
/* The lives the ledger spreads an asset over, in months: a truck or trailer for
   seven years, a tool for five, a building for twenty-five. The rules are the
   ledger's own, so the office and a phone that has every record depreciate an
   asset the same way. */
const ASSET_LIVES = { vehicle: 84, equipment: 60, building: 300 };
const assetKindOf = (asset) => {
  const group = (asset && asset.group) || 'Equipment';
  if (group === 'Vehicles') return 'vehicle';
  if (group === 'Land') return 'land';
  if (group === 'Facilities' || group === 'Residential' || group === 'Commercial') return 'building';
  return /^(truck|trailer|dump-trailer)/.test(String((asset && asset.itemId) || '')) ? 'vehicle' : 'equipment';
};
const assetLifeOf = (asset) => ASSET_LIVES[assetKindOf(asset)] || 60;
const assetAccountOf = (asset) => {
  const kind = assetKindOf(asset);
  return kind === 'land' ? '1400' : kind === 'building' ? '1450' : '1500';
};
/* The months of depreciation an asset has earned by a date: the month it was
   bought counts, and an asset never goes past the end of its life. */
const assetMonthsBooked = (asset, asOf) => {
  if (assetKindOf(asset) === 'land') return 0;
  const bought = asset && asset.at ? new Date(asset.at) : asOf;
  if (Number.isNaN(bought.getTime())) return 0;
  const months = (asOf.getUTCFullYear() - bought.getUTCFullYear()) * 12 + (asOf.getUTCMonth() - bought.getUTCMonth()) + 1;
  return Math.max(0, Math.min(months, assetLifeOf(asset)));
};
/* The opening asset balances, the assets bought since the opening and every
   month's depreciation, built once from the owned list the office holds. The
   opening entry's cash line still follows the device, because that plug has to
   see the entries the device still keeps, so the office posts the asset side of
   the opening with the owner's equity that paid for it. */
const assetLedgerOf = (accounting, store) => {
  const books = accounting && typeof accounting === 'object' ? accounting : {};
  const owned = Array.isArray(store && store.owned)
    ? store.owned.filter((asset) => asset && moneyRound(Number(asset.price) || 0) > 5e-3)
    : [];
  const openedAt = Date.parse(String(books.openedAt || '')) || 0;
  const entries = [];
  const opening = { '1400': 0, '1450': 0, '1500': 0 };
  for (const asset of owned) {
    const cost = moneyRound(Number(asset.price) || 0);
    const bought = Date.parse(String(asset.at || '')) || 0;
    /* An asset the books already held when they were opened is part of the
       opening balances at cost; one bought later is its own purchase. */
    if (!openedAt || bought <= openedAt) {
      const code = assetAccountOf(asset);
      opening[code] = moneyRound(opening[code] + cost);
      continue;
    }
    entries.push({
      key: `asset:${asset.id}`,
      when: String(asset.at || '').slice(0, 10),
      lines: [{ code: assetAccountOf(asset), dr: cost, cr: 0 }, { code: '1000', dr: 0, cr: cost }],
    });
  }
  const openingTotal = moneyRound(opening['1400'] + opening['1450'] + opening['1500']);
  if (openingTotal > 5e-3) {
    entries.push({
      key: 'opening-assets',
      when: books.openedAt ? String(books.openedAt).slice(0, 10) : '',
      lines: [
        ...opening['1400'] ? [{ code: '1400', dr: opening['1400'], cr: 0 }] : [],
        ...opening['1450'] ? [{ code: '1450', dr: opening['1450'], cr: 0 }] : [],
        ...opening['1500'] ? [{ code: '1500', dr: opening['1500'], cr: 0 }] : [],
        { code: '3100', dr: 0, cr: openingTotal },
      ],
    });
  }
  const asOf = new Date();
  let months = 0;
  for (const asset of owned) {
    const kind = assetKindOf(asset);
    if (kind === 'land') continue;
    const cost = moneyRound(Number(asset.price) || 0);
    const per = moneyRound(cost / assetLifeOf(asset));
    if (!per) continue;
    const bought = asset.at ? new Date(asset.at) : asOf;
    if (Number.isNaN(bought.getTime())) continue;
    const contra = kind === 'building' ? '1490' : '1590';
    const booked = assetMonthsBooked(asset, asOf);
    for (let i = 0; i < booked; i += 1) {
      const already = moneyRound(per * i);
      const take = moneyRound(Math.min(per, Math.max(0, cost - already)));
      if (take <= 5e-3) break;
      const last = new Date(Date.UTC(bought.getUTCFullYear(), bought.getUTCMonth() + i + 1, 0)).toISOString().slice(0, 10);
      months += 1;
      entries.push({
        key: `dep:${asset.id}:${last.slice(0, 7)}`,
        when: last,
        lines: [{ code: '6350', dr: take, cr: 0 }, { code: contra, dr: 0, cr: take }],
      });
    }
  }
  return { entries, count: owned.length, months, opening: openingTotal };
};
/* The last day of a YYYY-MM month, which is the day the ledger posts a closed
   month's overhead, salary and tax. */
const monthClosing = (key) => {
  const [year, month] = String(key || '').split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return '';
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
};
const booksRevenue = (books) => moneyRound(Object.values(books.byTrade).reduce((sum, value) => sum + value, 0) + books.procurement + books.office);
const booksMoney = (books, field, amount) => {
  const value = moneyRound(Number(amount) || 0);
  if (value) books[field] = moneyRound(books[field] + value);
};
const booksTrade = (books, trade, amount) => {
  const value = moneyRound(Number(amount) || 0);
  if (value) books.byTrade[trade] = moneyRound((books.byTrade[trade] || 0) + value);
};
/* The material cost of a job: the quantity on the job times the unit cost it was
   priced at. A line with no stored cost is counted and reported, so a screen can
   say the figure is short instead of hiding it. */
const jobMaterialCostOf = (job) => {
  const qty = job.matQty && typeof job.matQty === 'object' ? job.matQty : {};
  const cost = job.matCost && typeof job.matCost === 'object' ? job.matCost : {};
  let sum = 0;
  let missing = 0;
  for (const key of Object.keys(qty)) {
    const count = Number(qty[key]) || 0;
    if (!count) continue;
    const fallback = !job.trade || job.trade === 'roofing' ? ROOF_MATERIAL_COST[key] : null;
    if (cost[key] == null && fallback == null) missing += 1;
    sum += count * (Number(cost[key]) || fallback || 0);
  }
  return { base: moneyRound(sum), missing };
};
/* What the ledger posts as crew labour: what the job paid its crew, else the
   winning bid, else the roofing pool the job was sold with. */
const jobCrewCost = (job, materials) => {
  const paid = Number(job.contractorPaidAmount) || 0;
  if (paid) return moneyRound(paid);
  const auction = job.auction || {};
  const winner = auction.winnerId ? String(auction.winnerId) : '';
  if (!winner) return 0;
  const bids = Array.isArray(auction.bids) ? auction.bids : [];
  const bid = bids.find((one) => one && one.status === 'won') || bids.find((one) => one && String(one.contractorId) === winner);
  const units = Math.max(1, Number(job.bundles) || 1);
  const perBundle = bid ? (bid.perBundle != null ? Number(bid.perBundle) : (Number(bid.amount) || 0) / units) : 0;
  const bidTotal = bid ? moneyRound(perBundle * units) : 0;
  if (job.trade && job.trade !== 'roofing') return bidTotal;
  const sold = Number(job.estimate) || 0;
  const pool = Math.max(0, moneyRound(sold * (1 - TIGER_SHARE - SALES_COMMISSION) - materials));
  return bidTotal || pool;
};
/* The list cost of a roofing material, used when a job stores a quantity but no
   unit cost for it. It is the same table the takeoff prices from. */
const ROOF_MATERIAL_COST = { shingle: 42.5, starter: 44, ridgeCap: 48, underlayment: 118, iceWater: 125, drip: 18.5, valleyMetal: 39, stepFlashing: 26, ridgeVent: 27, nails: 89, capNails: 32, pipeBoots: 22, staticVent: 34, gooseneckVent: 68, plumbingFlashing3: 18, plumbingFlashing4: 22, sealant: 14 };
/* The job cost a ledger entry carries: the ordered material bill, the GST on it,
   the crew's contract, the holdback kept back and the cash handed over. The
   takeoff quantities already include the waste allowance, so the ledger must not
   add waste a second time. The rules are the ledger's own. A roofing job with no
   measured quantity takes its quantities from the takeoff on the device, which
   the office does not run, so that job is marked as one the office cannot cost. */
const jobCostOf = (job) => {
  const qty = job.matQty && typeof job.matQty === 'object' ? job.matQty : {};
  const cost = job.matCost && typeof job.matCost === 'object' ? job.matCost : {};
  let base = 0;
  let lines = 0;
  for (const key of Object.keys(qty)) {
    const count = Number(qty[key]) || 0;
    if (!count) continue;
    lines += 1;
    base += count * (Number(cost[key]) || ROOF_MATERIAL_COST[key] || 0);
  }
  base = moneyRound(base);
  /* matQty is the purchase-order quantity and already includes waste. */
  const materials = base;
  const itc = moneyRound(materials * GST_TAX);
  const paid = moneyRound(Number(job.contractorPaidAmount) || 0);
  const auction = job.auction && typeof job.auction === 'object' ? job.auction : {};
  let bidTotal = 0;
  if (auction.winnerId) {
    const units = Math.max(1, Number(job.bundles) || 1);
    const bids = Array.isArray(auction.bids) ? auction.bids : [];
    const bid = bids.find((one) => one && one.status === 'won') || bids.find((one) => one && String(one.contractorId) === String(auction.winnerId));
    if (bid) {
      const per = bid.perBundle != null ? Number(bid.perBundle) : (Number(bid.amount) || 0) / units;
      bidTotal = moneyRound(per * units);
    }
  }
  const roofing = !job.trade || job.trade === 'roofing';
  const pool = Math.max(0, moneyRound((Number(job.estimate) || 0) * (1 - TIGER_SHARE - SALES_COMMISSION) - materials));
  const crew = moneyRound(paid || bidTotal || (roofing ? pool : 0));
  const retained = moneyRound(Number(job.contractorHoldback) || 0);
  /* The materials are the office's when the job carries a measured quantity, or
     when the trade never takes its quantities from a takeoff. */
  const measured = lines > 0 || !roofing;
  /* The crew contract is the office's whatever the quantities when the job was
     paid or won at a bid, because neither figure needs the material cost. */
  const labourKnown = measured || Boolean(paid) || Boolean(bidTotal);
  const cash = job.contractorPaidCash != null ? moneyRound(Number(job.contractorPaidCash) || 0) : moneyRound(crew - retained);
  return { base, materials, itc, purchase: moneyRound(materials + itc), paid, bidTotal, crew, retained, cash, measured, labourKnown };
};
/* One pay run's ledger figures: the gross pay, what was held back, the net paid
   and the employer's own CPP and EI. A voided run pays nothing and is left out
   by the caller. The rules are the pay run's own totals, so the ledger and the
   payroll papers never disagree. */
const payrollFiguresOf = (run) => {
  const total = run && run.totals ? run.totals : {};
  const gross = moneyRound(Number(total.gross) || 0);
  const cpp = moneyRound((Number(total.cpp) || 0) + (Number(total.cpp2) || 0));
  const employerCpp = moneyRound((Number(total.employerCpp) || 0) + (Number(total.employerCpp2) || 0));
  const ei = moneyRound(Number(total.ei) || 0);
  const employerEi = moneyRound(Number(total.employerEi) || 0);
  const tax = moneyRound((Number(total.federalTax) || 0) + (Number(total.albertaTax) || 0));
  const net = moneyRound(Number(total.net) || 0) || moneyRound(gross - cpp - ei - tax);
  return { gross, cpp, employerCpp, ei, employerEi, tax, net, employer: moneyRound(employerCpp + employerEi) };
};
/* The invoice ledger of the whole office, by month and for the whole book. */
const officeBookSums = (invoices, jobs, payrollRuns, accounting, store, workspace = {}) => {
  const total = booksBlank();
  const months = {};
  /* The same figures by day, so the office income statement can be read for any
     From and To date, not only whole calendar months. */
  const days = {};
  let noCost = 0;
  const jobById = new Map();
  for (const row of jobs || []) {
    const job = row && row.data ? row.data : row;
    if (job && job.id) jobById.set(String(job.id), job);
  }
  const bucket = (iso) => {
    const key = String(iso || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) return null;
    if (!months[key]) {
      months[key] = booksBlank();
      /* The month carries the same kinds of entry as the whole book, so the
         device leaves its own copy of them out of a month too. */
      months[key].costs = true;
      months[key].closing = true;
    }
    return months[key];
  };
  const dayBucket = (iso) => {
    const key = String(iso || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
    if (!days[key]) {
      days[key] = booksBlank();
      days[key].costs = true;
      days[key].closing = true;
    }
    return days[key];
  };
  const money = (iso, field, amount) => {
    const value = moneyRound(Number(amount) || 0);
    if (!value) return;
    booksMoney(total, field, value);
    const part = bucket(iso);
    if (part) booksMoney(part, field, value);
    const day = dayBucket(iso);
    if (day) booksMoney(day, field, value);
  };
  const trade = (iso, name, amount) => {
    const value = moneyRound(Number(amount) || 0);
    if (!value) return;
    booksTrade(total, name, value);
    const part = bucket(iso);
    if (part) booksTrade(part, name, value);
    const day = dayBucket(iso);
    if (day) booksTrade(day, name, value);
  };
  /* The cost side of an expense, a trip or an overhead bill, by account, so the
     profit and loss reads the same money as the trial balance. */
  const account = (iso, code, amount) => {
    const value = moneyRound(Number(amount) || 0);
    if (!value) return;
    booksAccount(total, code, value);
    const part = bucket(iso);
    if (part) booksAccount(part, code, value);
    const day = dayBucket(iso);
    if (day) booksAccount(day, code, value);
  };
  const costed = new Set();
  for (const row of invoices || []) {
    const invoice = row && row.data ? row.data : row;
    if (!invoice) continue;
    /* The invoice posts its amount before GST, split into the trade, the
       procurement fee and the office fee, exactly as the ledger writes it. */
    const amount = moneyRound(Number(invoice.amount) || 0);
    const issued = invoice.issued || '';
    const job = invoice.woId ? jobById.get(String(invoice.woId)) : null;
    const name = (job && job.trade) || 'roofing';
    const procurement = moneyRound(Math.min(amount, Math.max(0, Number(invoice.procurement) || 0)));
    const office = moneyRound(Math.min(Math.max(0, amount - procurement), Math.max(0, Number(invoice.officeFee) || 0)));
    const tradeRevenue = moneyRound(Math.max(0, amount - procurement - office));
    trade(issued, name, tradeRevenue);
    money(issued, 'procurement', procurement);
    money(issued, 'office', office);
    money(issued, 'commission', moneyRound(tradeRevenue * SALES_COMMISSION));
    /* 5% on the money billed before GST, posted on the invoice date, exactly as
       the ledger writes the tax line. */
    money(issued, 'gstCollected', moneyRound(amount * GST_TAX));
    /* The money the customer paid: the deposit on signing and the balance once
       the bill is paid, exactly as the ledger posts the cash. */
    const billed = moneyRound(amount + moneyRound(amount * GST_TAX));
    const deposit2 = invoice.depositPaidAt ? moneyRound(Math.min(billed, Math.max(0, Number(invoice.depositAmountPaid) || 0))) : 0;
    const balance = String(invoice.status) === 'paid' ? moneyRound(billed - deposit2) : 0;
    money(String(invoice.depositPaidAt || ''), 'cashIn', deposit2);
    money(String(invoice.paidAt || issued), 'cashIn', balance);
    if (!job) continue;
    /* A job's materials and crew labour are posted once, on its first invoice. */
    const id = String(job.id);
    if (costed.has(id)) continue;
    costed.add(id);
    const priced = jobMaterialCostOf(job);
    if (priced.missing) noCost += 1;
    /* The takeoff quantities already include waste; this is the PO subtotal. */
    const materials = priced.base;
    money(issued, 'materials', materials);
    money(issued, 'labour', jobCrewCost(job, materials));
    /* 5% GST on that ordered material bill is the input tax credit, exactly as
       the ledger claims it on the same job entry. */
    money(issued, 'gstItc', moneyRound(materials * GST_TAX));
  }
  /* The money a crew was paid, on the day it was paid: the cash handed over and
     any holdback released later, exactly as the ledger posts the payouts. A job
     paid before it was billed still moves cash, so every job is counted here. */
  for (const row of jobs || []) {
    const job = row && row.data ? row.data : row;
    if (!job || !job.id || !job.contractorPaidAt) continue;
    const materials = jobMaterialCostOf(job).base;
    const paid = jobCrewCost(job, materials);
    if (!paid) continue;
    const retained = moneyRound(Number(job.contractorHoldback) || 0);
    const cash = job.contractorPaidCash != null ? moneyRound(Number(job.contractorPaidCash) || 0) : moneyRound(paid - retained);
    money(job.contractorPaidAt, 'cashOut', cash);
    if (retained && job.contractorHoldbackReleasedAt) money(job.contractorHoldbackReleasedAt, 'cashOut', retained);
  }
  /* The wages of every live pay run, on the day it was paid, with the
     employer's own CPP and EI beside it. Neither needs an invoice or a job, so
     every run the office holds is in the book. */
  for (const row of payrollRuns || []) {
    const run = row && row.data ? row.data : row;
    if (!run || !run.id || run.voided === true) continue;
    const figures = payrollFiguresOf(run);
    if (!figures.gross) continue;
    const when = run.payDate || run.periodEnd || '';
    money(when, 'wages', figures.gross);
    money(when, 'employer', figures.employer);
  }
  /* The expenses, the trips and the overhead the office has posted, by account
     and by month. The rules are the ledger's own, so the profit and loss, the
     trial balance and the device's tax set-aside read one figure. */
  const books = accounting && typeof accounting === 'object' ? accounting : {};
  for (const expense of Array.isArray(books.expenses) ? books.expenses : []) {
    const amount = moneyRound(Number(expense && expense.amount) || 0);
    if (!amount) continue;
    account(expense.at, expense.deductible === false ? '6900' : EXPENSE_ACCOUNT[expense.category] || '6100', amount);
  }
  for (const trip of Array.isArray(books.trips) ? books.trips : []) {
    const fuel = moneyRound(Number(trip && trip.fuel) || 0);
    const meals = moneyRound(Number(trip && trip.meals) || 0);
    const lodging = moneyRound(Number(trip && trip.lodging) || 0);
    const other = moneyRound(Number(trip && trip.other) || 0);
    const totalTrip = moneyRound(fuel + meals + lodging + other);
    if (!totalTrip) continue;
    const gstPaid = moneyRound((fuel + lodging + meals) * GST_TAX);
    const gst = moneyRound((fuel + lodging + meals * 0.5) * GST_TAX);
    const deductible = trip.deductible === false ? 0 : moneyRound(fuel + lodging + other + meals * 0.5);
    account(trip.at, '6400', deductible);
    account(trip.at, '6900', moneyRound(totalTrip - deductible + (gstPaid - gst)));
  }
  const overhead = books.overhead && typeof books.overhead === 'object' ? books.overhead : {};
  const bills = Array.isArray(overhead.bills) ? overhead.bills : [];
  for (const key of Object.keys(overhead.months || {})) {
    const when = monthClosing(key);
    for (const bill of bills) {
      if (!bill || bill.active === false) continue;
      const gross = moneyRound(Number(bill.amount) || 0);
      if (!gross) continue;
      const gst = bill.gst === false ? 0 : moneyRound(gross - moneyRound(gross / (1 + GST_TAX)));
      account(when, bill.code || '6100', moneyRound(gross - gst));
    }
  }
  for (const key of Object.keys(overhead.salary || {})) {
    account(monthClosing(key), '6010', overhead.salary[key] && overhead.salary[key].amount);
  }
  for (const key of Object.keys(overhead.cra || {})) {
    account(monthClosing(key), '6910', overhead.cra[key] && overhead.cra[key].amount);
  }
  /* The last four kinds of entry by account: a loan's interest, a bank line that
     lands on revenue or a cost, and a manual journal entry. The GST remittance
     moves tax and cash only, so it changes no profit account. */
  const closing = closingLedgerOf(books, store, workspace);
  for (const entry of closing.entries) {
    for (const one of entry.lines) account(entry.when, one.code, moneyRound(Number(one.dr || 0) - Number(one.cr || 0)));
  }
  /* The assets the office holds depreciate by the ledger's own rules, so each
     month's depreciation is a cost in the books as well as a line on the sheet.
     The asset side, the cash and the equity are for the balance sheet only, so
     they are left out of the profit and loss. */
  const assetEntries = assetLedgerOf(books, store);
  for (const entry of assetEntries.entries) {
    for (const one of entry.lines) {
      if (!/^6/.test(one.code)) continue;
      account(entry.when, one.code, moneyRound(Number(one.dr || 0) - Number(one.cr || 0)));
    }
  }
  total.revenue = booksRevenue(total);
  total.costs = true;
  total.closing = true;
  Object.values(months).forEach((part) => { part.revenue = booksRevenue(part); });
  Object.values(days).forEach((part) => { part.revenue = booksRevenue(part); });
  return {
    total,
    months,
    days,
    noCost,
    costs: true,
    expenses: Array.isArray(books.expenses) ? books.expenses.length : 0,
    trips: Array.isArray(books.trips) ? books.trips.length : 0,
    overheadMonths: Object.keys(overhead.months || {}).length,
    closing: true,
    loans: closing.counted.loans,
    bankLines: closing.counted.bankLines,
    gstPeriods: closing.counted.gstPeriods,
    manual: closing.counted.manual,
    assets: true,
    depreciation: assetEntries.months,
  };
};
/* The fees the office raised, by invoice month and by the month the money came
   in, so the owner dashboard's fee card covers every invoice. The rules are the
   dashboard's own: the procurement fee and the office fee count on the invoice
   date, and the procurement fee is collected on the day the bill was paid, else
   on its invoice date. */
const officeFeeSums = (invoices) => {
  const months = {};
  const albertaMonth = (value) => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit' }).formatToParts(d).reduce((out, part) => {
      if (part.type === 'year' || part.type === 'month') out[part.type] = part.value;
      return out;
    }, {});
    return parts.year && parts.month ? `${parts.year}-${parts.month}` : '';
  };
  const monthKey = (iso) => {
    const text = String(iso || '');
    if (/^\d{4}-\d{2}(?:-\d{2})?$/.test(text)) return text.slice(0, 7);
    return albertaMonth(text);
  };
  const part = (key) => {
    if (!key) return null;
    if (!months[key]) months[key] = { procurement: 0, office: 0, total: 0, jobs: 0, unpaid: 0, collected: 0 };
    return months[key];
  };
  for (const row of invoices || []) {
    const invoice = row && row.data ? row.data : row;
    if (!invoice) continue;
    const procurement = moneyRound(Number(invoice.procurement) || 0);
    const office = moneyRound(Number(invoice.officeFee) || 0);
    if (!procurement && !office) continue;
    const paid = invoice.status === 'paid' || Boolean(invoice.paidAt);
    const issued = part(monthKey(invoice.issued));
    if (issued) {
      issued.procurement = moneyRound(issued.procurement + procurement);
      issued.office = moneyRound(issued.office + office);
      issued.total = moneyRound(issued.total + procurement + office);
      issued.jobs += 1;
      if (!paid) issued.unpaid = moneyRound(issued.unpaid + procurement);
    }
    if (paid) {
      const got = part(monthKey(invoice.paidAt || invoice.issued));
      if (got) got.collected = moneyRound(got.collected + procurement);
    }
  }
  const month = albertaMonth(new Date());
  return { month, year: month.slice(0, 4), months };
};
/* The at-risk job cards name job addresses and customers, so only the office
   gets them. Every other role gets the same sums with the list emptied, and the
   count stays a number in the answer. */
const sumsFor = (sums, caller) => {
  if (!sums || !sums.jobs || !Array.isArray(sums.jobs.riskRows)) return sums;
  if (caller && caller.role === 'admin') return sums;
  return { ...sums, jobs: { ...sums.jobs, riskRows: [] } };
};
/* The revenue account each trade bills to, the same codes the ledger uses. */
const REVENUE_ACCOUNT = { roofing: '4000', siding: '4010', stone: '4020', solar: '4030', hvac: '4040', electrical: '4050', plumbing: '4060', steam: '4070', carpentry: '4080', drywall: '4090', welding: '4110', windows: '4120', eavestrough: '4130', painting: '4140', insulation: '4150', concrete: '4160' };
/* The escrow movements the ledger posts, in the order it posts them: the money
   put in, then the money paid out for materials and on completion. */
const escrowEventsOf = (escrow) => {
  if (!escrow) return [];
  const when = (one) => Date.parse(String((one && one.at) || '')) || 0;
  if (Array.isArray(escrow.events)) {
    const stored = escrow.events.filter((one) => one && moneyRound(Number(one.amount) || 0) > 5e-3);
    if (stored.length) return stored.slice().sort((a, b) => when(a) - when(b));
  }
  const rows = [];
  const funded = moneyRound(Number(escrow.funded) || 0);
  if (funded > 5e-3) rows.push({ kind: 'funded', at: escrow.fundedAt || escrow.createdAt || escrow.escrowPaidAt, amount: funded });
  const material = moneyRound(Number(escrow.materialReleased) || 0);
  if (material > 5e-3) rows.push({ kind: 'materials', at: escrow.materialReleasedAt, amount: material });
  const released = moneyRound(Number(escrow.releasedAmount) || 0);
  if (released > 5e-3) rows.push({ kind: 'released', at: escrow.releasedAt, amount: released });
  const refund = moneyRound(Number(escrow.refundedAmount) || 0);
  if (refund > 5e-3) rows.push({ kind: 'refund', at: escrow.refundedAt || escrow.releasedAt, amount: refund });
  return rows.sort((a, b) => when(a) - when(b));
};
/* The office ledger: the invoice side of the books and the job cost side. The
   ledger on a device posts each invoice's revenue, its fees, its GST, its sales
   commission, the customer's deposit and payment and the escrow movements, plus
   each job's materials, crew contract and crew payout; the office posts the same
   lines from every invoice and job it holds, so a phone that has read a page
   still shows the whole of both sides of the trial balance. */
/* The name a phone gives a statement line: the day, the amount with its sign
   and the first 40 characters of the words. Every phone names a line the same
   way, so the office can answer "this line is already posted" without holding
   the statement file itself. */
const statementLineName = (day, amount, words) => `${String(day || '').slice(0, 10)}|${moneyRound(Number(amount) || 0)}|${String(words || '').slice(0, 40)}`;
/* The statement lines the office already holds, by name, worked out from every
   statement entry in the journal the office keeps. A phone asks for this list
   before it posts a statement, so a line posted on one phone is not posted a
   second time on another phone. An entry saved before a phone wrote its name
   down is named from its own day, its cash and its words, which is the same
   name; the hashes a phone saved on its own copy are named too, so an office
   that has not been posted to since the change still answers for its lines. */
const statementEntryName = (entry) => {
  if (!entry) return '';
  const saved = String(entry.lineName || '');
  if (saved) return saved;
  const rowsIn = Array.isArray(entry.lines) ? entry.lines : [];
  const cash = moneyRound(rowsIn.reduce((total, one) => (String((one && one.code) || '') === '1000' ? total + moneyRound(Number(one && one.dr) || 0) - moneyRound(Number(one && one.cr) || 0) : total), 0));
  if (!cash) return '';
  return statementLineName(entry.date, cash, entry.memo || entry.description || '');
};
const officeStatementFeed = (accounting) => {
  const books = accounting && typeof accounting === 'object' ? accounting : {};
  const names = new Set();
  let lines = 0;
  for (const entry of Array.isArray(books.journal) ? books.journal : []) {
    if (!entry || !String(entry.key || '').startsWith('bankimp:')) continue;
    const rows = Array.isArray(entry.lines) ? entry.lines : [];
    if (!rows.length) continue;
    lines += 1;
    const name = statementEntryName(entry);
    if (name) names.add(name);
  }
  const posted = books.bankPosted && typeof books.bankPosted === 'object' ? books.bankPosted : {};
  for (const name of Object.keys(posted)) names.add(name);
  return { names: [...names], lines, count: names.size };
};
/* The office's lock on statement posts. A statement line is posted once: inside
   the save that writes the office record, a new statement entry whose line name
   the office already holds is dropped, and the entry the office kept takes its
   place, so the office never loses the line it holds and never keeps it twice.
   The save answers with the lines it refused and the entry it kept. */
const lockStatementPosts = (heldAccounting, incomingAccounting) => {
  const held = heldAccounting && typeof heldAccounting === 'object' ? heldAccounting : null;
  const next = incomingAccounting && typeof incomingAccounting === 'object' ? incomingAccounting : null;
  const none = { accounting: incomingAccounting, locked: [] };
  if (!next || !Array.isArray(next.journal)) return none;
  const heldJournal = held && Array.isArray(held.journal) ? held.journal : [];
  const heldByKey = new Map();
  for (const entry of heldJournal) {
    if (!entry || !String(entry.key || '').startsWith('bankimp:')) continue;
    heldByKey.set(String(entry.key), entry);
  }
  const names = officeStatementFeed(held).names;
  const winnerOf = new Map();
  for (const entry of heldByKey.values()) {
    const name = statementEntryName(entry);
    if (name && !winnerOf.has(name)) winnerOf.set(name, entry);
  }
  for (const name of names) if (!winnerOf.has(name)) winnerOf.set(name, null);
  const locked = [];
  const keep = [];
  const kept = new Map();
  const seenKeys = new Set();
  const droppedIds = new Set();
  for (const entry of next.journal) {
    const key = String((entry && entry.key) || '');
    if (!key.startsWith('bankimp:')) {
      keep.push(entry);
      continue;
    }
    seenKeys.add(key);
    if (heldByKey.has(key)) {
      keep.push(entry);
      continue;
    }
    const name = statementEntryName(entry);
    if (name && winnerOf.has(name)) {
      const winner = winnerOf.get(name);
      locked.push({ key, name, heldKey: winner ? String(winner.key || '') : '', entry: winner || null });
      if (entry && entry.id) droppedIds.add(String(entry.id));
      /* The entry the office already holds takes the refused one's place, so a
         save that carried only its own copy of the line cannot remove the line. */
      if (winner && winner.key) kept.set(String(winner.key), winner);
      continue;
    }
    keep.push(entry);
  }
  if (!locked.length) return none;
  /* Only the entries the save dropped by refusing a duplicate are put back, and
     only when the journal it sent does not already carry them. */
  const back = [...kept.values()].filter((entry) => !seenKeys.has(String(entry.key || '')));
  const out = { ...next, journal: [...keep, ...back] };
  if (droppedIds.size && next.bank && typeof next.bank === 'object' && next.bank.cleared && typeof next.bank.cleared === 'object') {
    const clearedIn = { ...next.bank.cleared };
    for (const id of droppedIds) delete clearedIn[id];
    out.bank = { ...next.bank, cleared: clearedIn };
  }
  return { accounting: out, locked };
};
/* The name a phone gives a manual journal entry: the day, the memo and the lines,
   so every phone that types the same entry gives it the same name. The entry's
   key carries a random id, so two phones that typed one entry have two keys. */
const manualPostName = (entry) => {
  if (!entry || typeof entry !== 'object') return '';
  if (!String(entry.key || '').startsWith('manual:')) return '';
  const day = String(entry.date || '').slice(0, 10);
  const memo = String(entry.memo || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const lines = (Array.isArray(entry.lines) ? entry.lines : [])
    .map((one) => ({
      code: String((one && one.code) || ''),
      dr: moneyRound(Number(one && one.dr) || 0),
      cr: moneyRound(Number(one && one.cr) || 0),
    }))
    .filter((one) => one.code && (one.dr || one.cr))
    .map((one) => `${one.code}:${one.dr}:${one.cr}`)
    .sort();
  if (!day || !memo || lines.length < 2) return '';
  return `manual|${day}|${memo}|${lines.join(';')}`;
};
/* The office's lock on manual journal entries. A typed entry whose day, memo and
   lines the office already holds under another key is refused, and the save
   answers with the entry the office kept. An entry saved again under the key the
   office already holds is kept as it stands. The entry the office kept is put
   back when the save did not carry it, so a save cannot drop an entry another
   phone posted. */
const lockManualPosts = (heldAccounting, incomingAccounting) => {
  const held = heldAccounting && typeof heldAccounting === 'object' ? heldAccounting : null;
  const next = incomingAccounting && typeof incomingAccounting === 'object' ? incomingAccounting : null;
  const none = { accounting: incomingAccounting, locked: [] };
  if (!next || !Array.isArray(next.journal)) return none;
  const heldJournal = held && Array.isArray(held.journal) ? held.journal : [];
  const heldByKey = new Map();
  const winnerOf = new Map();
  for (const entry of heldJournal) {
    const key = String((entry && entry.key) || '');
    if (!key.startsWith('manual:')) continue;
    heldByKey.set(key, entry);
    const name = manualPostName(entry);
    if (name && !winnerOf.has(name)) winnerOf.set(name, entry);
  }
  if (!winnerOf.size) return none;
  const locked = [];
  const keep = [];
  const kept = new Map();
  const seenKeys = new Set();
  for (const entry of next.journal) {
    const key = String((entry && entry.key) || '');
    if (!key.startsWith('manual:')) {
      keep.push(entry);
      continue;
    }
    seenKeys.add(key);
    if (heldByKey.has(key)) {
      keep.push(entry);
      continue;
    }
    const name = manualPostName(entry);
    if (name && winnerOf.has(name)) {
      const winner = winnerOf.get(name);
      locked.push({ key, name, heldKey: String(winner.key || ''), entry: winner });
      if (winner && winner.key) kept.set(String(winner.key), winner);
      continue;
    }
    keep.push(entry);
  }
  /* A save that does not carry a manual entry the office holds cannot drop it:
     manual entries are kept by the office (a correction is a reversal, not a
     removal), so a fresh phone's first save puts none of them away. */
  const back = [];
  for (const [key, entry] of heldByKey) {
    if (seenKeys.has(key)) continue;
    if (back.some((one) => String(one.key || '') === key)) continue;
    back.push(entry);
  }
  if (!locked.length && !back.length) return none;
  return { accounting: { ...next, journal: [...keep, ...back] }, locked };
};
/* The name a phone gives a typed bank line: the day, the memo and the lines, so
   every phone that types the same bank line gives it the same name. The line's
   key carries a random id, so two phones that typed one line have two keys. */
const bankLinePostName = (entry) => {
  if (!entry || typeof entry !== 'object') return '';
  if (!String(entry.key || '').startsWith('manual-bank:')) return '';
  const day = String(entry.date || '').slice(0, 10);
  const memo = String(entry.memo || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const lines = (Array.isArray(entry.lines) ? entry.lines : [])
    .map((one) => ({
      code: String((one && one.code) || ''),
      dr: moneyRound(Number(one && one.dr) || 0),
      cr: moneyRound(Number(one && one.cr) || 0),
    }))
    .filter((one) => one.code && (one.dr || one.cr))
    .map((one) => `${one.code}:${one.dr}:${one.cr}`)
    .sort();
  if (!day || !memo || lines.length < 2) return '';
  return `bank-line|${day}|${memo}|${lines.join(';')}`;
};
/* The office's lock on typed bank lines. A typed bank line whose day, memo and
   lines the office already holds under another key is refused, and the save
   answers with the line the office kept. A line saved again under the key the
   office already holds is kept as it stands. The line the office kept is put
   back when the save did not carry it, so a save cannot drop a line another
   phone posted. */
const lockBankLines = (heldAccounting, incomingAccounting) => {
  const held = heldAccounting && typeof heldAccounting === 'object' ? heldAccounting : null;
  const next = incomingAccounting && typeof incomingAccounting === 'object' ? incomingAccounting : null;
  const none = { accounting: incomingAccounting, locked: [] };
  if (!next || !Array.isArray(next.journal)) return none;
  const heldJournal = held && Array.isArray(held.journal) ? held.journal : [];
  const heldByKey = new Map();
  const winnerOf = new Map();
  for (const entry of heldJournal) {
    const key = String((entry && entry.key) || '');
    if (!key.startsWith('manual-bank:')) continue;
    heldByKey.set(key, entry);
    const name = bankLinePostName(entry);
    if (name && !winnerOf.has(name)) winnerOf.set(name, entry);
  }
  if (!winnerOf.size) return none;
  const locked = [];
  const keep = [];
  const kept = new Map();
  const seenKeys = new Set();
  const droppedIds = new Set();
  for (const entry of next.journal) {
    const key = String((entry && entry.key) || '');
    if (!key.startsWith('manual-bank:')) {
      keep.push(entry);
      continue;
    }
    seenKeys.add(key);
    if (heldByKey.has(key)) {
      keep.push(entry);
      continue;
    }
    const name = bankLinePostName(entry);
    if (name && winnerOf.has(name)) {
      const winner = winnerOf.get(name);
      locked.push({ key, name, heldKey: String(winner.key || ''), entry: winner });
      if (entry && entry.id) droppedIds.add(String(entry.id));
      if (winner && winner.key) kept.set(String(winner.key), winner);
      continue;
    }
    keep.push(entry);
  }
  if (!locked.length) return none;
  const back = [...kept.values()].filter((entry) => !seenKeys.has(String(entry.key || '')));
  const out = { ...next, journal: [...keep, ...back] };
  if (droppedIds.size && next.bank && typeof next.bank === 'object' && next.bank.cleared && typeof next.bank.cleared === 'object') {
    const clearedIn = { ...next.bank.cleared };
    for (const id of droppedIds) delete clearedIn[id];
    out.bank = { ...next.bank, cleared: clearedIn };
  }
  return { accounting: out, locked };
};
/* The name a job's invoice carries at the office: the job, and the number when
   it is a progress claim. A job carries one invoice and one for each claim, so
   two phones that raise the same invoice send the same name, whatever id the
   phone gave it. An invoice with no job on it has no name and is never locked. */
const invoicePostName = (invoice) => {
  if (!invoice || typeof invoice !== 'object') return '';
  const job = String(invoice.woId || '').trim();
  if (!job) return '';
  if (invoice.progress) {
    const claim = Number(invoice.claimNo);
    const which = Number.isFinite(claim) && claim > 0 ? String(Math.round(claim)) : String(invoice.id || '');
    return `job:${job}|claim:${which}`;
  }
  return `job:${job}`;
};
/* The names of the invoices the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const invoiceNamesOf = (invoices) => {
  const names = new Map();
  for (const row of Array.isArray(invoices) ? invoices : []) {
    const invoice = row && row.data ? row.data : row;
    if (!invoice || !invoice.id) continue;
    const name = invoicePostName(invoice);
    if (name && !names.has(name)) names.set(name, String(invoice.id));
  }
  return names;
};
/* The office's lock on invoice posts. A new invoice whose name the office
   already holds under another id is refused, and the save answers with the
   invoice the office kept. An invoice saved again under the id the office
   already holds is the same invoice being changed, not a second copy. */
const lockInvoiceNames = (heldNames, incomingInvoices) => {
  const names = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const keep = [];
  const locked = [];
  for (const invoice of Array.isArray(incomingInvoices) ? incomingInvoices : []) {
    const id = String((invoice && invoice.id) || '');
    const name = invoicePostName(invoice);
    if (!id || !name) { keep.push(invoice); continue; }
    const heldId = names.get(name);
    if (heldId && heldId !== id) {
      locked.push({ id, name, heldId, invoice: null });
      continue;
    }
    names.set(name, id);
    keep.push(invoice);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's invoices and the list a save
   carries. A refused invoice is left out, and the invoice the office kept is put
   back when the save did not carry it, so a save cannot drop the bill. */
const lockInvoicePosts = (heldInvoices, incomingInvoices) => {
  const held = Array.isArray(heldInvoices) ? heldInvoices : [];
  const incoming = Array.isArray(incomingInvoices) ? incomingInvoices : [];
  const result = lockInvoiceNames(invoiceNamesOf(held), incoming);
  if (!result.locked.length) return { invoices: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const invoice = row && row.data ? row.data : row;
    if (invoice && invoice.id) byId.set(String(invoice.id), invoice);
  }
  for (const entry of result.locked) entry.invoice = byId.get(String(entry.heldId)) || null;
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.invoice) continue;
    const id = String(entry.invoice.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.invoice);
    seen.add(id);
  }
  return { invoices: out, locked: result.locked };
};
/* The name a pay run carries at the office: its pay period. A pay run pays the
   people on one period, so two phones that work out and save the same period
   send the same name, whatever id the phone gave it. A voided run is not a pay
   run any more, so it holds no name; a run with no period has no name and is
   never locked. */
const payRunPostName = (run) => {
  if (!run || typeof run !== 'object' || run.voided === true) return '';
  const from = String(run.periodStart || '').trim();
  const to = String(run.periodEnd || '').trim();
  if (!from || !to) return '';
  return `run:${from}|${to}`;
};
/* The names of the live pay runs the office holds, and the row each one was
   saved under. The first row with a name is the one the office keeps. */
const payRunNamesOf = (runs) => {
  const names = new Map();
  for (const row of Array.isArray(runs) ? runs : []) {
    const run = row && row.data ? row.data : row;
    if (!run || !run.id) continue;
    const name = payRunPostName(run);
    if (name && !names.has(name)) names.set(name, String(run.id));
  }
  return names;
};
/* The office's lock on pay run posts. A new live pay run whose period the
   office already holds under another id is refused, and the save answers with
   the run the office kept. A run saved again under the id the office already
   holds is the same run being corrected, not a second copy; so is a run being
   voided (it frees the period) or restored. A save that carries several live
   runs of one period at once (an office moving its old pay runs into rows) is
   not locked against itself: only the runs the office held before the save are
   refused. */
const lockPayRunNames = (heldNames, incomingRuns) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const run of Array.isArray(incomingRuns) ? incomingRuns : []) {
    const id = String((run && run.id) || '');
    if (!id) { keep.push(run); continue; }
    const name = payRunPostName(run);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(run);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), run: null, oldRun: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(run);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's pay runs and the list a save
   carries. A refused run is left out, and the run the office kept is put back
   when the save did not carry it, so a save cannot drop a paid run. */
const lockPayRunPosts = (heldRuns, incomingRuns) => {
  const held = Array.isArray(heldRuns) ? heldRuns : [];
  const incoming = Array.isArray(incomingRuns) ? incomingRuns : [];
  const result = lockPayRunNames(payRunNamesOf(held), incoming);
  if (!result.locked.length) return { runs: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const run = row && row.data ? row.data : row;
    if (run && run.id) byId.set(String(run.id), run);
  }
  for (const entry of result.locked) {
    entry.run = byId.get(String(entry.heldId)) || null;
    entry.oldRun = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.run) continue;
    const id = String(entry.run.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.run);
    seen.add(id);
  }
  return { runs: out, locked: result.locked };
};
/* The name a payroll person carries at the office: their name and email. Two
   phones that add the same person send the same name, whatever id the phone
   gave it. The name is compared without case or extra spaces, and the email
   without case. A person with no name on it has no name and is never locked. */
const employeePostName = (person) => {
  if (!person || typeof person !== 'object') return '';
  const name = String(person.name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const email = String(person.email || '').trim().toLowerCase();
  if (!name) return '';
  return `person|${name}|${email}`;
};
/* The names of the payroll people the office holds, and the row each one was
   saved under. The first row with a name is the one the office keeps. */
const employeeNamesOf = (people) => {
  const names = new Map();
  for (const row of Array.isArray(people) ? people : []) {
    const person = row && row.data ? row.data : row;
    if (!person || !person.id) continue;
    const name = employeePostName(person);
    if (name && !names.has(name)) names.set(name, String(person.id));
  }
  return names;
};
/* The office's lock on payroll people. A new person whose name and email the
   office already holds under another id is refused, and the save answers with
   the person the office kept. A person saved again under the id the office
   already holds is the same person being changed, not a second copy. A
   stopped person still holds their name. A save that carries several old
   people of one name at once is not locked against itself. */
const lockEmployeeNames = (heldNames, incomingPeople) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const person of Array.isArray(incomingPeople) ? incomingPeople : []) {
    const id = String((person && person.id) || '');
    if (!id) { keep.push(person); continue; }
    const name = employeePostName(person);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(person);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), employee: null, oldEmployee: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(person);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's payroll people and the list a
   save carries. A refused person is left out, and the person the office kept
   is put back when the save did not carry it, so a save cannot drop a person
   already on the payroll. */
const lockEmployeePosts = (heldPeople, incomingPeople) => {
  const held = Array.isArray(heldPeople) ? heldPeople : [];
  const incoming = Array.isArray(incomingPeople) ? incomingPeople : [];
  const result = lockEmployeeNames(employeeNamesOf(held), incoming);
  if (!result.locked.length) return { employees: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const person = row && row.data ? row.data : row;
    if (person && person.id) byId.set(String(person.id), person);
  }
  for (const entry of result.locked) {
    entry.employee = byId.get(String(entry.heldId)) || null;
    entry.oldEmployee = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.employee) continue;
    const id = String(entry.employee.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.employee);
    seen.add(id);
  }
  return { employees: out, locked: result.locked };
};
/* The name a job carries at the office: the thing it was started from, so two
   phones that start the same job send the same name, whatever job number the
   phone gave it. A job started from a signed estimate is named by that
   estimate; one launched from a quote request by that request; one written
   from a sale room by that room. A job with none of these has no name and is
   never locked. */
const jobPostName = (job) => {
  if (!job || typeof job !== 'object') return '';
  const estimate = String(job.estimateId || '').trim();
  if (estimate) return `job|estimate:${estimate}`;
  const request = String(job.requestId || '').trim();
  if (request) return `job|request:${request}`;
  const sale = String(job.saleId || '').trim();
  if (sale) return `job|sale:${sale}`;
  return '';
};
/* The names of the jobs the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const jobNamesOf = (jobs) => {
  const names = new Map();
  for (const row of Array.isArray(jobs) ? jobs : []) {
    const job = row && row.data ? row.data : row;
    if (!job || !job.id) continue;
    const name = jobPostName(job);
    if (name && !names.has(name)) names.set(name, String(job.id));
  }
  return names;
};
/* The office's lock on job posts. A new job whose name the office already
   holds under another id is refused, and the save answers with the job the
   office kept. A job saved again under the id the office already holds is the
   same job being changed, not a second copy. A save that carries several old
   jobs of one name at once is not locked against itself. */
const lockJobNames = (heldNames, incomingJobs) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const job of Array.isArray(incomingJobs) ? incomingJobs : []) {
    const id = String((job && job.id) || '');
    if (!id) { keep.push(job); continue; }
    const name = jobPostName(job);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(job);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), job: null, oldJob: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(job);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's jobs and the list a save carries.
   A refused job is left out, and the job the office kept is put back when the
   save did not carry it, so a save cannot drop a job another phone started. */
const lockJobPosts = (heldJobs, incomingJobs) => {
  const held = Array.isArray(heldJobs) ? heldJobs : [];
  const incoming = Array.isArray(incomingJobs) ? incomingJobs : [];
  const result = lockJobNames(jobNamesOf(held), incoming);
  if (!result.locked.length) return { jobs: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const job = row && row.data ? row.data : row;
    if (job && job.id) byId.set(String(job.id), job);
  }
  for (const entry of result.locked) {
    entry.job = byId.get(String(entry.heldId)) || null;
    entry.oldJob = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.job) continue;
    const id = String(entry.job.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.job);
    seen.add(id);
  }
  return { jobs: out, locked: result.locked };
};
/* The name an estimate carries at the office: the quote request it was started
   from, so two phones that price the same request send the same name, whatever
   estimate number the phone gave it. An estimate with no request on it has no
   name and is never locked. */
const estimatePostName = (estimate) => {
  if (!estimate || typeof estimate !== 'object') return '';
  const request = String(estimate.requestId || '').trim();
  if (!request) return '';
  return `estimate|request:${request}`;
};
/* The names of the estimates the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const estimateNamesOf = (estimates) => {
  const names = new Map();
  for (const row of Array.isArray(estimates) ? estimates : []) {
    const estimate = row && row.data ? row.data : row;
    if (!estimate || !estimate.id) continue;
    const name = estimatePostName(estimate);
    if (name && !names.has(name)) names.set(name, String(estimate.id));
  }
  return names;
};
/* The office's lock on estimate posts. A new estimate whose request the office
   already holds under another id is refused, and the save answers with the
   estimate the office kept. An estimate saved again under the id the office
   already holds is the same estimate being changed, not a second copy. A save
   that carries several old estimates of one name at once is not locked against
   itself. */
const lockEstimateNames = (heldNames, incomingEstimates) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const estimate of Array.isArray(incomingEstimates) ? incomingEstimates : []) {
    const id = String((estimate && estimate.id) || '');
    if (!id) { keep.push(estimate); continue; }
    const name = estimatePostName(estimate);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(estimate);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), estimate: null, oldEstimate: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(estimate);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's estimates and the list a save
   carries. A refused estimate is left out, and the estimate the office kept is
   put back when the save did not carry it, so a save cannot drop an estimate. */
const lockEstimatePosts = (heldEstimates, incomingEstimates) => {
  const held = Array.isArray(heldEstimates) ? heldEstimates : [];
  const incoming = Array.isArray(incomingEstimates) ? incomingEstimates : [];
  const result = lockEstimateNames(estimateNamesOf(held), incoming);
  if (!result.locked.length) return { estimates: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const estimate = row && row.data ? row.data : row;
    if (estimate && estimate.id) byId.set(String(estimate.id), estimate);
  }
  for (const entry of result.locked) {
    entry.estimate = byId.get(String(entry.heldId)) || null;
    entry.oldEstimate = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.estimate) continue;
    const id = String(entry.estimate.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.estimate);
    seen.add(id);
  }
  return { estimates: out, locked: result.locked };
};
/* The name a customer carries at the office: the email address on the customer
   file, so two phones that add the same customer send the same name, whatever
   customer number the phone gave it. A customer with no email has no name and
   is never locked. */
const customerPostName = (customer) => {
  if (!customer || typeof customer !== 'object') return '';
  const email = String(customer.email || '').trim().toLowerCase();
  if (!email) return '';
  return `customer|${email}`;
};
/* The names of the customers the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const customerNamesOf = (customers) => {
  const names = new Map();
  for (const row of Array.isArray(customers) ? customers : []) {
    const customer = row && row.data ? row.data : row;
    if (!customer || !customer.id) continue;
    const name = customerPostName(customer);
    if (name && !names.has(name)) names.set(name, String(customer.id));
  }
  return names;
};
/* The office's lock on customer files. A new customer whose email address the
   office already holds under another id is refused, and the save answers with
   the customer the office kept. A customer saved again under the id the office
   already holds is the same customer being changed, not a second copy. A save
   that carries several old customers of one email at once is not locked against
   itself. */
const lockCustomerNames = (heldNames, incomingCustomers) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const customer of Array.isArray(incomingCustomers) ? incomingCustomers : []) {
    const id = String((customer && customer.id) || '');
    if (!id) { keep.push(customer); continue; }
    const name = customerPostName(customer);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(customer);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), customer: null, oldCustomer: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(customer);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's customers and the list a save
   carries. A refused customer is left out, and the customer the office kept is
   put back when the save did not carry them, so a save cannot drop a customer. */
const lockCustomerPosts = (heldCustomers, incomingCustomers) => {
  const held = Array.isArray(heldCustomers) ? heldCustomers : [];
  const incoming = Array.isArray(incomingCustomers) ? incomingCustomers : [];
  const result = lockCustomerNames(customerNamesOf(held), incoming);
  if (!result.locked.length) return { customers: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const customer = row && row.data ? row.data : row;
    if (customer && customer.id) byId.set(String(customer.id), customer);
  }
  for (const entry of result.locked) {
    entry.customer = byId.get(String(entry.heldId)) || null;
    entry.oldCustomer = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.customer) continue;
    const id = String(entry.customer.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.customer);
    seen.add(id);
  }
  return { customers: out, locked: result.locked };
};
/* The name a contractor carries at the office: the email address on the
   contractor file, so two phones that add the same contractor send the same
   name, whatever contractor number the phone gave it. A contractor with no
   email has no name and is never locked. */
const contractorPostName = (contractor) => {
  if (!contractor || typeof contractor !== 'object') return '';
  const email = String(contractor.email || '').trim().toLowerCase();
  if (!email) return '';
  return `contractor|${email}`;
};
/* The names of the contractors the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const contractorNamesOf = (contractors) => {
  const names = new Map();
  for (const row of Array.isArray(contractors) ? contractors : []) {
    const contractor = row && row.data ? row.data : row;
    if (!contractor || !contractor.id) continue;
    const name = contractorPostName(contractor);
    if (name && !names.has(name)) names.set(name, String(contractor.id));
  }
  return names;
};
/* The office's lock on contractor files. A new contractor whose email address
   the office already holds under another id is refused, and the save answers
   with the contractor the office kept. A contractor saved again under the id
   the office already holds is the same contractor being changed, not a second
   copy. A save that carries several old contractors of one email at once is not
   locked against itself. */
const lockContractorNames = (heldNames, incomingContractors) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const contractor of Array.isArray(incomingContractors) ? incomingContractors : []) {
    const id = String((contractor && contractor.id) || '');
    if (!id) { keep.push(contractor); continue; }
    const name = contractorPostName(contractor);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(contractor);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), contractor: null, oldContractor: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(contractor);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's contractors and the list a save
   carries. A refused contractor is left out, and the contractor the office kept
   is put back when the save did not carry them, so a save cannot drop a
   contractor. */
const lockContractorPosts = (heldContractors, incomingContractors) => {
  const held = Array.isArray(heldContractors) ? heldContractors : [];
  const incoming = Array.isArray(incomingContractors) ? incomingContractors : [];
  const result = lockContractorNames(contractorNamesOf(held), incoming);
  if (!result.locked.length) return { contractors: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const contractor = row && row.data ? row.data : row;
    if (contractor && contractor.id) byId.set(String(contractor.id), contractor);
  }
  for (const entry of result.locked) {
    entry.contractor = byId.get(String(entry.heldId)) || null;
    entry.oldContractor = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.contractor) continue;
    const id = String(entry.contractor.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.contractor);
    seen.add(id);
  }
  return { contractors: out, locked: result.locked };
};
/* The name a message thread carries at the office: the person the conversation
   is with and its subject, so two phones that start the same conversation send
   the same name, whatever thread number the phone gave it. A thread with no
   person or no subject has no name and is never locked. */
const threadPostName = (thread) => {
  if (!thread || typeof thread !== 'object') return '';
  const partyType = String(thread.partyType || '').trim().toLowerCase();
  const partyId = String(thread.partyId || '').trim();
  const subject = String(thread.subject || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!partyType || !partyId || !subject) return '';
  return `thread|${partyType}|${partyId}|${subject}`;
};
/* The names of the message threads the office holds, and the row each one was
   saved under. The first row with a name is the one the office keeps. */
const threadNamesOf = (threads) => {
  const names = new Map();
  for (const row of Array.isArray(threads) ? threads : []) {
    const thread = row && row.data ? row.data : row;
    if (!thread || !thread.id) continue;
    const name = threadPostName(thread);
    if (name && !names.has(name)) names.set(name, String(thread.id));
  }
  return names;
};
/* The office's lock on message threads. A new thread with the same person and
   subject as one the office already holds under another id is refused, and the
   save answers with the thread the office kept. A thread saved again under the
   id the office already holds is the same conversation being changed, not a
   second copy. Only the threads the office held before the save are refused, so
   a save that carries several old threads of one name at once is not locked
   against itself. */
const lockThreadNames = (heldNames, incomingThreads) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const thread of Array.isArray(incomingThreads) ? incomingThreads : []) {
    const id = String((thread && thread.id) || '');
    if (!id) { keep.push(thread); continue; }
    const name = threadPostName(thread);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(thread);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), thread: null, oldThread: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(thread);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's threads and the list a save
   carries. A refused thread is left out, and the thread the office kept is put
   back when the save did not carry it, so a save cannot drop a conversation. */
const lockThreadPosts = (heldThreads, incomingThreads) => {
  const held = Array.isArray(heldThreads) ? heldThreads : [];
  const incoming = Array.isArray(incomingThreads) ? incomingThreads : [];
  const result = lockThreadNames(threadNamesOf(held), incoming);
  if (!result.locked.length) return { threads: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const thread = row && row.data ? row.data : row;
    if (thread && thread.id) byId.set(String(thread.id), thread);
  }
  for (const entry of result.locked) {
    entry.thread = byId.get(String(entry.heldId)) || null;
    entry.oldThread = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.thread) continue;
    const id = String(entry.thread.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.thread);
    seen.add(id);
  }
  return { threads: out, locked: result.locked };
};
/* The name a review carries at the office: the job it is for and its kind, so
   two phones that save the same customer review for one job send the same name,
   whatever review number the phone gave it. A review with no job on it has no
   name and is never locked. */
const reviewPostName = (review) => {
  if (!review || typeof review !== 'object') return '';
  const woId = String(review.woId || '').trim();
  if (!woId) return '';
  return `review|${woId}|${review.byCustomer ? 'customer' : 'office'}`;
};
/* The names of the reviews the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const reviewNamesOf = (reviews) => {
  const names = new Map();
  for (const row of Array.isArray(reviews) ? reviews : []) {
    const review = row && row.data ? row.data : row;
    if (!review || !review.id) continue;
    const name = reviewPostName(review);
    if (name && !names.has(name)) names.set(name, String(review.id));
  }
  return names;
};
/* The office's lock on reviews. A new review with the same job and kind as one
   the office already holds under another id is refused, and the save answers
   with the review the office kept. A review saved again under the id the office
   already holds is the same review being changed, not a second copy. Only the
   reviews the office held before the save are refused, so a save that carries
   several old reviews of one name at once is not locked against itself. */
const lockReviewNames = (heldNames, incomingReviews) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const review of Array.isArray(incomingReviews) ? incomingReviews : []) {
    const id = String((review && review.id) || '');
    if (!id) { keep.push(review); continue; }
    const name = reviewPostName(review);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(review);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), review: null, oldReview: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(review);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's reviews and the list a save
   carries. A refused review is left out, and the review the office kept is put
   back when the save did not carry it, so a save cannot drop a review. */
const lockReviewPosts = (heldReviews, incomingReviews) => {
  const held = Array.isArray(heldReviews) ? heldReviews : [];
  const incoming = Array.isArray(incomingReviews) ? incomingReviews : [];
  const result = lockReviewNames(reviewNamesOf(held), incoming);
  if (!result.locked.length) return { reviews: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const review = row && row.data ? row.data : row;
    if (review && review.id) byId.set(String(review.id), review);
  }
  for (const entry of result.locked) {
    entry.review = byId.get(String(entry.heldId)) || null;
    entry.oldReview = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.review) continue;
    const id = String(entry.review.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.review);
    seen.add(id);
  }
  return { reviews: out, locked: result.locked };
};
/* The name a document carries at the office: the job it is filed against and
   its name, so two phones that file the same document for one job send the same
   name, whatever document number the phone gave it. A document with no job on
   it has no name and is never locked. */
const documentPostName = (doc) => {
  if (!doc || typeof doc !== 'object') return '';
  const woId = String(doc.woId || '').trim();
  const name = String(doc.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!woId || !name) return '';
  return `doc|${woId}|${name}`;
};
/* The names of the documents the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const documentNamesOf = (docs) => {
  const names = new Map();
  for (const row of Array.isArray(docs) ? docs : []) {
    const doc = row && row.data ? row.data : row;
    if (!doc || !doc.id) continue;
    const name = documentPostName(doc);
    if (name && !names.has(name)) names.set(name, String(doc.id));
  }
  return names;
};
/* The office's lock on documents. A new document with the same job and name as
   one the office already holds under another id is refused, and the save
   answers with the document the office kept. A document saved again under the
   id the office already holds is the same document being changed, not a second
   copy. Only the documents the office held before the save are refused, so a
   save that carries several old documents of one name at once is not locked
   against itself. */
const lockDocumentNames = (heldNames, incomingDocs) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const doc of Array.isArray(incomingDocs) ? incomingDocs : []) {
    const id = String((doc && doc.id) || '');
    if (!id) { keep.push(doc); continue; }
    const name = documentPostName(doc);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(doc);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), doc: null, oldDoc: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(doc);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's documents and the list a save
   carries. A refused document is left out, and the document the office kept is
   put back when the save did not carry it, so a save cannot drop a document. */
const lockDocumentPosts = (heldDocs, incomingDocs) => {
  const held = Array.isArray(heldDocs) ? heldDocs : [];
  const incoming = Array.isArray(incomingDocs) ? incomingDocs : [];
  const result = lockDocumentNames(documentNamesOf(held), incoming);
  if (!result.locked.length) return { documents: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const doc = row && row.data ? row.data : row;
    if (doc && doc.id) byId.set(String(doc.id), doc);
  }
  for (const entry of result.locked) {
    entry.doc = byId.get(String(entry.heldId)) || null;
    entry.oldDoc = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.doc) continue;
    const id = String(entry.doc.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.doc);
    seen.add(id);
  }
  return { documents: out, locked: result.locked };
};
/* The name an alert carries at the office: what it says, where it opens and
   who it is for, so two phones that raise the same notice send the same name,
   whatever alert number the phone gave it. The time, read flag and icon are not
   part of the name. An alert with no title and no body has no name and is never
   locked. */
const alertPostName = (alert) => {
  if (!alert || typeof alert !== 'object') return '';
  const title = String(alert.title || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const body = String(alert.body || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!title && !body) return '';
  const link = String(alert.link || '').trim().replace(/\s+/g, ' ');
  const roles = (Array.isArray(alert.roles) ? alert.roles : [])
    .map((one) => String(one || '').trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join(',');
  const who = [
    String(alert.customerEmail || '').trim().toLowerCase(),
    String(alert.contractorId || '').trim(),
    String(alert.salesId || '').trim(),
    String(alert.salesEmail || '').trim().toLowerCase(),
  ].join('|');
  return `alert|${title}|${body}|${link}|${roles}|${who}`;
};
/* The names of the alerts the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const alertNamesOf = (alerts) => {
  const names = new Map();
  for (const row of Array.isArray(alerts) ? alerts : []) {
    const alert = row && row.data ? row.data : row;
    if (!alert || !alert.id) continue;
    const name = alertPostName(alert);
    if (name && !names.has(name)) names.set(name, String(alert.id));
  }
  return names;
};
/* The office's lock on alerts. A new alert with the same words, link and
   audience as one the office already holds under another id is refused, and the
   save answers with the alert the office kept. An alert saved again under the id
   the office already holds is the same alert being changed, not a second copy.
   Only the alerts the office held before the save are refused, so a save that
   carries several old alerts of one name at once is not locked against itself. */
const lockAlertNames = (heldNames, incomingAlerts) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const alert of Array.isArray(incomingAlerts) ? incomingAlerts : []) {
    const id = String((alert && alert.id) || '');
    if (!id) { keep.push(alert); continue; }
    const name = alertPostName(alert);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(alert);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), alert: null, oldAlert: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(alert);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's alerts and the list a save
   carries. A refused alert is left out, and the alert the office kept is put
   back when the save did not carry it, so a save cannot drop an alert. */
const lockAlertPosts = (heldAlerts, incomingAlerts) => {
  const held = Array.isArray(heldAlerts) ? heldAlerts : [];
  const incoming = Array.isArray(incomingAlerts) ? incomingAlerts : [];
  const result = lockAlertNames(alertNamesOf(held), incoming);
  if (!result.locked.length) return { alerts: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const alert = row && row.data ? row.data : row;
    if (alert && alert.id) byId.set(String(alert.id), alert);
  }
  for (const entry of result.locked) {
    entry.alert = byId.get(String(entry.heldId)) || null;
    entry.oldAlert = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.alert) continue;
    const id = String(entry.alert.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.alert);
    seen.add(id);
  }
  return { alerts: out, locked: result.locked };
};
/* The name an audit line carries at the office: its reference and what it
   records, so two phones that log the same action under the same next reference
   send the same name, whatever id and moment each phone gave it. The time, id,
   fingerprint and place in the chain are not part of the name. A line with no
   reference, or with no words, actor or role, has no name and is never locked. */
const auditPostName = (line) => {
  if (!line || typeof line !== 'object') return '';
  const words = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const ref = words(line.ref);
  const action = words(line.action);
  const subject = words(line.subject);
  const outcome = words(line.outcome);
  if (!ref || (!action && !subject && !outcome)) return '';
  const actor = words(line.actor);
  const actorEmail = String(line.actorEmail || '').trim().toLowerCase();
  const actorRole = String(line.actorRole || '').trim().toLowerCase();
  return `audit|${ref}|${action}|${subject}|${outcome}|${actor}|${actorEmail}|${actorRole}`;
};
/* The names of the audit lines the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const auditNamesOf = (lines) => {
  const names = new Map();
  for (const row of Array.isArray(lines) ? lines : []) {
    const line = row && row.data ? row.data : row;
    if (!line || !(line.id || line.ref)) continue;
    const id = String(line.id || line.ref);
    const name = auditPostName(line);
    if (name && !names.has(name)) names.set(name, id);
  }
  return names;
};
/* The office's lock on audit lines. A new line with the same reference and the
   same words, actor and role as one the office already holds under another id
   is refused, and the save answers with the line the office kept. A line saved
   again under the id the office already holds is the same line being changed,
   not a second copy. Only the lines the office held before the save are refused,
   so a save that carries several old lines of one name at once is not locked
   against itself. */
const lockAuditNames = (heldNames, incomingLines) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const line of Array.isArray(incomingLines) ? incomingLines : []) {
    const id = String((line && (line.id || line.ref)) || '');
    if (!id) { keep.push(line); continue; }
    const name = auditPostName(line);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(line);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), line: null, oldLine: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(line);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's audit lines and the list a save
   carries. A refused line is left out, and the line the office kept is put back
   when the save did not carry it, so a save cannot drop a line already in the
   trail. */
const lockAuditPosts = (heldLines, incomingLines) => {
  const held = Array.isArray(heldLines) ? heldLines : [];
  const incoming = Array.isArray(incomingLines) ? incomingLines : [];
  const result = lockAuditNames(auditNamesOf(held), incoming);
  if (!result.locked.length) return { audit: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const line = row && row.data ? row.data : row;
    if (line && (line.id || line.ref)) byId.set(String(line.id || line.ref), line);
  }
  for (const entry of result.locked) {
    entry.line = byId.get(String(entry.heldId)) || null;
    entry.oldLine = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && (one.id || one.ref)) || '')));
  for (const entry of result.locked) {
    if (!entry.line) continue;
    const id = String(entry.line.id || entry.line.ref || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.line);
    seen.add(id);
  }
  return { audit: out, locked: result.locked };
};
/* The name a daily progress report carries at the office: the job, the crew
   phone and the day, so two phones that log the same job for the same crew on
   the same day send the same name, whatever report number the phone gave it.
   A report with no job, no crew or no day has no name and is never locked. */
const progressPostName = (report) => {
  if (!report || typeof report !== 'object') return '';
  const woId = String(report.woId || '').trim();
  const contractorId = String(report.contractorId || '').trim();
  const day = String(report.at || '').slice(0, 10);
  if (!woId || !contractorId || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  return `progress|${woId}|${contractorId}|${day}`;
};
/* The names of the daily progress reports the office holds, and the report each
   one was saved under. The first report with a name is the one the office keeps. */
const progressNamesOf = (reports) => {
  const names = new Map();
  for (const row of Array.isArray(reports) ? reports : []) {
    const report = row && row.data ? row.data : row;
    if (!report || !report.id) continue;
    const name = progressPostName(report);
    if (name && !names.has(name)) names.set(name, String(report.id));
  }
  return names;
};
/* The office's lock on daily progress reports. A new report with the same job,
   crew phone and day as one the office already holds under another id is
   refused, and the save answers with the report the office kept. A report saved
   again under the id the office already holds is the same report being changed,
   not a second copy. Only the reports the office held before the save are
   refused, so a save that carries several old reports of one name at once is
   not locked against itself. */
const lockProgressNames = (heldNames, incomingReports) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const report of Array.isArray(incomingReports) ? incomingReports : []) {
    const id = String((report && report.id) || '');
    if (!id) { keep.push(report); continue; }
    const name = progressPostName(report);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(report);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), report: null, oldReport: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(report);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's daily progress reports and the
   list a save carries. A refused report is left out, the report the office
   kept is put back when the save did not carry it, and the office's own copy of
   a refused correction is kept, so a save cannot drop a report. */
const lockProgressPosts = (heldReports, incomingReports) => {
  const held = Array.isArray(heldReports) ? heldReports : [];
  const incoming = Array.isArray(incomingReports) ? incomingReports : [];
  const result = lockProgressNames(progressNamesOf(held), incoming);
  if (!result.locked.length) return { progress: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const report = row && row.data ? row.data : row;
    if (report && report.id) byId.set(String(report.id), report);
  }
  for (const entry of result.locked) {
    entry.report = byId.get(String(entry.heldId)) || null;
    entry.oldReport = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    for (const kept of [entry.oldReport, entry.report]) {
      if (!kept) continue;
      const id = String(kept.id || '');
      if (!id || seen.has(id)) continue;
      out.push(kept);
      seen.add(id);
    }
  }
  return { progress: out, locked: result.locked };
};
/* The name a roofing quote carries at the office: the estimate it belongs to.
   An estimate carries one quote, so two phones that turn the same estimate
   into a quote send the same name, whatever quote number the phone gave it.
   A quote with no estimate on it has no name and is never locked. */
const quotePostName = (quote) => {
  if (!quote || typeof quote !== 'object') return '';
  const estimate = String(quote.estimateId || '').trim();
  if (!estimate) return '';
  return `estimate:${estimate}`;
};
/* The names of the quotes the office holds, and the row each one was saved
   under. The first row with a name is the one the office keeps. */
const quoteNamesOf = (quotes) => {
  const names = new Map();
  for (const row of Array.isArray(quotes) ? quotes : []) {
    const quote = row && row.data ? row.data : row;
    if (!quote || !quote.id) continue;
    const name = quotePostName(quote);
    if (name && !names.has(name)) names.set(name, String(quote.id));
  }
  return names;
};
/* The office's lock on roofing quote posts. A quote whose estimate the office
   already holds a quote for under another id is refused, and the save answers
   with the quote the office kept. A quote saved again under the id the office
   already holds is the same quote being changed, not a second copy. Only the
   quotes the office held before the save are refused, so a save that carries
   many old quotes at once (an office moving its history into rows) is not
   locked against itself. */
const lockQuoteNames = (heldNames, incomingQuotes) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const quote of Array.isArray(incomingQuotes) ? incomingQuotes : []) {
    const id = String((quote && quote.id) || '');
    const name = quotePostName(quote);
    if (!id || !name) { keep.push(quote); continue; }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), quote: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(quote);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's quotes and the list a save
   carries. A refused quote is left out, and the quote the office kept is put
   back when the save did not carry it, so a save cannot drop a quote. */
const lockQuotePosts = (heldQuotes, incomingQuotes) => {
  const held = Array.isArray(heldQuotes) ? heldQuotes : [];
  const incoming = Array.isArray(incomingQuotes) ? incomingQuotes : [];
  const result = lockQuoteNames(quoteNamesOf(held), incoming);
  if (!result.locked.length) return { quotes: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const quote = row && row.data ? row.data : row;
    if (quote && quote.id) byId.set(String(quote.id), quote);
  }
  for (const entry of result.locked) entry.quote = byId.get(String(entry.heldId)) || null;
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.quote) continue;
    const id = String(entry.quote.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.quote);
    seen.add(id);
  }
  return { quotes: out, locked: result.locked };
};
/* The name a purchase order carries at the office: the job and the supplier
   the order goes to. A job carries one order per supplier, so two phones that
   raise the same supplier order send the same name, whatever order number the
   phone gave it. An order with no job or no supplier on it has no name and is
   never locked. */
const poPostName = (po) => {
  if (!po || typeof po !== 'object') return '';
  const job = String(po.woId || '').trim();
  const supplier = String(po.supplier || '').trim().toLowerCase();
  if (!job || !supplier) return '';
  const city = String(po.supplierCity || '').trim().toLowerCase();
  return `job:${job}|supplier:${supplier}${city ? `|${city}` : ''}`;
};
/* The names of the purchase orders the office holds, and the row each one was
   saved under. The first row with a name is the one the office keeps. */
const poNamesOf = (orders) => {
  const names = new Map();
  for (const row of Array.isArray(orders) ? orders : []) {
    const po = row && row.data ? row.data : row;
    if (!po || !po.id) continue;
    const name = poPostName(po);
    if (name && !names.has(name)) names.set(name, String(po.id));
  }
  return names;
};
/* The office's lock on purchase order posts. An order whose job and supplier
   the office already holds under another id is refused, and the save answers
   with the order the office kept. An order saved again under the id the office
   already holds is the same order being changed, not a second copy. Only the
   names the office held before the save are refused, so a save that carries
   many old orders at once (an office moving its history into rows) is not
   locked against itself. */
const lockPoNames = (heldNames, incomingOrders) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const po of Array.isArray(incomingOrders) ? incomingOrders : []) {
    const id = String((po && po.id) || '');
    const name = poPostName(po);
    if (!id || !name) { keep.push(po); continue; }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), po: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(po);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's purchase orders and the list a
   save carries. A refused order is left out, and the order the office kept is
   put back when the save did not carry it, so a save cannot drop an order. */
const lockPoPosts = (heldOrders, incomingOrders) => {
  const held = Array.isArray(heldOrders) ? heldOrders : [];
  const incoming = Array.isArray(incomingOrders) ? incomingOrders : [];
  const result = lockPoNames(poNamesOf(held), incoming);
  if (!result.locked.length) return { orders: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const po = row && row.data ? row.data : row;
    if (po && po.id) byId.set(String(po.id), po);
  }
  for (const entry of result.locked) entry.po = byId.get(String(entry.heldId)) || null;
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.po) continue;
    const id = String(entry.po.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.po);
    seen.add(id);
  }
  return { orders: out, locked: result.locked };
};
/* The name an escrow record carries at the office: the invoice it holds the
   customer's money for. An invoice carries one live escrow, so two phones that
   opened escrow for the same invoice send the same name, whatever id the phone
   gave the record. A released escrow is closed and holds no name; a record
   with no invoice on it has no name and is never locked. */
const escrowPostName = (escrow) => {
  if (!escrow || typeof escrow !== 'object' || escrow.status === 'released') return '';
  const invoice = String(escrow.invoiceId || '').trim();
  if (!invoice) return '';
  return `invoice:${invoice}`;
};
/* The names of the live escrow records the office holds, and the row each one
   was saved under. The first row with a name is the one the office keeps. */
const escrowNamesOf = (escrows) => {
  const names = new Map();
  for (const row of Array.isArray(escrows) ? escrows : []) {
    const escrow = row && row.data ? row.data : row;
    if (!escrow || !escrow.id) continue;
    const name = escrowPostName(escrow);
    if (name && !names.has(name)) names.set(name, String(escrow.id));
  }
  return names;
};
/* The office's lock on escrow records. A live escrow whose invoice the office
   already holds a live escrow for under another id is refused, and the save
   answers with the record the office kept. An escrow saved again under the id
   the office already holds is the same record being changed, not a second
   copy; so is one being released (it frees the invoice). Only the names the
   office held before the save are refused, so a save that carries many old
   escrow records at once (an office moving its history into rows) is not
   locked against itself. */
const lockEscrowNames = (heldNames, incomingEscrows) => {
  const held = new Map(heldNames instanceof Map ? heldNames : Object.entries(heldNames && typeof heldNames === 'object' ? heldNames : {}));
  const names = new Map(held);
  const keep = [];
  const locked = [];
  for (const escrow of Array.isArray(incomingEscrows) ? incomingEscrows : []) {
    const id = String((escrow && escrow.id) || '');
    if (!id) { keep.push(escrow); continue; }
    const name = escrowPostName(escrow);
    if (!name) {
      for (const [heldName, heldFor] of [...names]) if (String(heldFor) === id) names.delete(heldName);
      keep.push(escrow);
      continue;
    }
    const heldId = held.get(name);
    if (heldId && String(heldId) !== id) {
      locked.push({ id, name, heldId: String(heldId), escrow: null, oldEscrow: null });
      continue;
    }
    for (const [heldName, heldFor] of [...names]) if (heldName !== name && String(heldFor) === id) names.delete(heldName);
    if (!names.has(name) || String(names.get(name)) === id) names.set(name, id);
    keep.push(escrow);
  }
  return { names, keep, locked };
};
/* The same lock over two lists: the office's escrow records and the list a
   save carries. A refused record is left out, and the record the office kept
   is put back when the save did not carry it, so a save cannot drop an escrow. */
const lockEscrowPosts = (heldEscrows, incomingEscrows) => {
  const held = Array.isArray(heldEscrows) ? heldEscrows : [];
  const incoming = Array.isArray(incomingEscrows) ? incomingEscrows : [];
  const result = lockEscrowNames(escrowNamesOf(held), incoming);
  if (!result.locked.length) return { escrows: incoming, locked: [] };
  const byId = new Map();
  for (const row of held) {
    const escrow = row && row.data ? row.data : row;
    if (escrow && escrow.id) byId.set(String(escrow.id), escrow);
  }
  for (const entry of result.locked) {
    entry.escrow = byId.get(String(entry.heldId)) || null;
    entry.oldEscrow = byId.get(String(entry.id)) || null;
  }
  const out = result.keep.slice();
  const seen = new Set(out.map((one) => String((one && one.id) || '')));
  for (const entry of result.locked) {
    if (!entry.escrow) continue;
    const id = String(entry.escrow.id || '');
    if (!id || seen.has(id)) continue;
    out.push(entry.escrow);
    seen.add(id);
  }
  return { escrows: out, locked: result.locked };
};
const officeLedgerSums = (invoices, jobs, escrows, payrollRuns, accounting, store, workspace = {}) => {
  const accounts = {};
  /* Every line is posted on the day and from the source the ledger posts it, so
     the cash flow and the GST position are added up by month and by source from
     the same lines the trial balance reads. One ledger, one answer. */
  let at = { when: '', source: '', remit: false };
  const cash = { total: 0, bySource: {}, months: {} };
  const tax = { collected: 0, itc: 0, remitted: { collected: 0, itc: 0 }, months: {} };
  const monthOf = (iso) => {
    const key = String(iso || '').slice(0, 7);
    return /^\d{4}-\d{2}$/.test(key) ? key : '';
  };
  const add = (code, dr, cr) => {
    const key = String(code || '');
    if (!key) return;
    if (!accounts[key]) accounts[key] = { dr: 0, cr: 0 };
    const debit = moneyRound(Number(dr) || 0);
    const credit = moneyRound(Number(cr) || 0);
    if (debit) accounts[key].dr = moneyRound(accounts[key].dr + debit);
    if (credit) accounts[key].cr = moneyRound(accounts[key].cr + credit);
    if (key === '1000') {
      const value = moneyRound(debit - credit);
      if (!value) return;
      const source = at.source || 'office';
      const month = monthOf(at.when);
      cash.total = moneyRound(cash.total + value);
      cash.bySource[source] = moneyRound((cash.bySource[source] || 0) + value);
      if (month) {
        cash.months[month] = cash.months[month] || {};
        cash.months[month][source] = moneyRound((cash.months[month][source] || 0) + value);
      }
      return;
    }
    if (key !== '2100' && key !== '1200') return;
    const month = monthOf(at.when);
    const part = month ? (tax.months[month] = tax.months[month] || { collected: 0, itc: 0, remitCollected: 0, remitItc: 0 }) : null;
    const collectedValue = key === '2100' ? moneyRound(credit - debit) : 0;
    const itcValue = key === '1200' ? moneyRound(debit - credit) : 0;
    if (collectedValue) tax.collected = moneyRound(tax.collected + collectedValue);
    if (itcValue) tax.itc = moneyRound(tax.itc + itcValue);
    if (at.remit) {
      if (collectedValue && !part) tax.remitted.collected = moneyRound(tax.remitted.collected - collectedValue);
      if (itcValue && !part) tax.remitted.itc = moneyRound(tax.remitted.itc - itcValue);
      if (part && collectedValue) {
        tax.remitted.collected = moneyRound(tax.remitted.collected - collectedValue);
        part.remitCollected = moneyRound(part.remitCollected - collectedValue);
      }
      if (part && itcValue) {
        tax.remitted.itc = moneyRound(tax.remitted.itc - itcValue);
        part.remitItc = moneyRound(part.remitItc - itcValue);
      }
      return;
    }
    if (!part) return;
    if (collectedValue) part.collected = moneyRound(part.collected + collectedValue);
    if (itcValue) part.itc = moneyRound(part.itc + itcValue);
  };
  const tradeOf = new Map();
  const jobOf = new Map();
  for (const row of jobs || []) {
    const job = row && row.data ? row.data : row;
    if (job && job.id) {
      tradeOf.set(String(job.id), String(job.trade || 'roofing'));
      jobOf.set(String(job.id), job);
    }
  }
  const issuedOf = new Map();
  const escrowOf = new Map();
  for (const row of escrows || []) {
    const escrow = row && row.data ? row.data : row;
    if (escrow && escrow.invoiceId && !escrowOf.has(String(escrow.invoiceId))) escrowOf.set(String(escrow.invoiceId), escrow);
  }
  let count = 0;
  for (const row of invoices || []) {
    const invoice = row && row.data ? row.data : row;
    if (!invoice) continue;
    count += 1;
    const amount = moneyRound(Number(invoice.amount) || 0);
    const gst = moneyRound(amount * GST_TAX);
    const total = moneyRound(amount + gst);
    const procurement = moneyRound(Math.min(amount, Math.max(0, Number(invoice.procurement) || 0)));
    const office = moneyRound(Math.min(Math.max(0, amount - procurement), Math.max(0, Number(invoice.officeFee) || 0)));
    const tradeRevenue = moneyRound(Math.max(0, amount - procurement - office));
    const trade = tradeOf.get(String(invoice.woId || '')) || 'roofing';
    at = { when: invoice.issued || '', source: 'receipt' };
    add('1100', total, 0);
    add(REVENUE_ACCOUNT[trade] || '4000', 0, tradeRevenue);
    add('4250', 0, procurement);
    add('4270', 0, office);
    add('2100', 0, gst);
    /* The sales commission the invoice carries: 8% of the trade revenue. */
    const commission = moneyRound(tradeRevenue * SALES_COMMISSION);
    if (commission) {
      add('6000', commission, 0);
      add('2300', 0, commission);
    }
    const escrow = escrowOf.get(String(invoice.id));
    for (const event of escrowEventsOf(escrow)) {
      at = { when: String(event.at || event.date || invoice.issued || ''), source: 'escrow' };
      const value = moneyRound(Number(event.amount) || 0);
      if (!(value > 5e-3)) continue;
      const kind = String(event.kind || '');
      if (kind === 'funded' || kind === 'top-up') {
        add('1050', value, 0);
        add('2410', 0, value);
        continue;
      }
      if (kind === 'materials' || kind === 'released') {
        add('2410', value, 0);
        add('1100', 0, value);
        add('1000', value, 0);
        add('1050', 0, value);
        continue;
      }
      /* The customer's savings refund comes out of escrow cash and clears the
         escrow payable; it does not touch the operating account. */
      if (kind === 'refund') {
        add('2410', value, 0);
        add('1050', 0, value);
      }
    }
    const deposit = invoice.depositPaidAt ? moneyRound(Math.min(total, Math.max(0, Number(invoice.depositAmountPaid) || 0))) : 0;
    if (deposit > 5e-3) {
      at = { when: invoice.depositPaidAt || invoice.issued || '', source: 'receipt' };
      add('1000', deposit, 0);
      add('1100', 0, deposit);
    }
    /* A bill paid out of escrow is cleared by the escrow lines, not by another
       payment, exactly as the ledger skips it. */
    if (String(invoice.status) === 'paid' && !(moneyRound(Number(escrow && escrow.funded) || 0) > 5e-3)) {
      const balance = moneyRound(total - deposit);
      if (balance > 5e-3) {
        at = { when: invoice.paidAt || invoice.issued || '', source: 'receipt' };
        add('1000', balance, 0);
        add('1100', 0, balance);
      }
    }
  }
  /* The job cost lines, posted once for each job that carries an invoice: the
     materials bill with the tax on it, and the crew's contract. A job that was
     paid is posted here too, so the whole cost of the job is the office's. */
  const invoiced = new Set();
  for (const row of invoices || []) {
    const invoice = row && row.data ? row.data : row;
    if (invoice && invoice.woId) {
      invoiced.add(String(invoice.woId));
      if (!issuedOf.has(String(invoice.woId))) issuedOf.set(String(invoice.woId), invoice.issued || '');
    }
  }
  const uncosted = new Set();
  let costed = 0;
  for (const [id, job] of jobOf) {
    if (!invoiced.has(id)) continue;
    const cost = jobCostOf(job);
    at = { when: issuedOf.get(id) || '', source: 'purchase' };
    if (cost.measured) {
      costed += 1;
      add('5000', cost.materials, 0);
      if (cost.itc) add('1200', cost.itc, 0);
      add('2050', 0, cost.purchase);
    } else {
      uncosted.add(id);
    }
    if (cost.labourKnown && cost.crew) {
      add('5100', cost.crew, 0);
      add('2000', 0, cost.crew);
    } else if (!cost.labourKnown) {
      uncosted.add(id);
    }
  }
  /* The money a crew was paid, on the day it was paid: the cash handed over and
     any holdback released later. A job paid before it was billed still moves
     cash, so every job is counted here. */
  for (const [id, job] of jobOf) {
    if (!job.contractorPaidAt) continue;
    const cost = jobCostOf(job);
    if (!cost.labourKnown) {
      uncosted.add(id);
      continue;
    }
    if (!cost.crew) continue;
    at = { when: job.contractorPaidAt, source: 'payout' };
    add('2000', cost.crew, 0);
    add('1000', 0, cost.cash);
    if (cost.retained) add('2200', 0, cost.retained);
    if (cost.retained && job.contractorHoldbackReleasedAt) {
      at = { when: job.contractorHoldbackReleasedAt, source: 'payout' };
      add('2200', cost.retained, 0);
      add('1000', 0, cost.retained);
    }
  }
  /* The payroll: every live pay run posts its gross pay and the employer's CPP
     and EI, the income tax held back, the CPP and EI owed to CRA, and the net
     pay that left the bank. A voided run stays on file but pays nothing, so it
     is counted and left out, exactly as the payroll papers leave it out. */
  let payrollCount = 0;
  let payrollVoided = 0;
  for (const row of payrollRuns || []) {
    const run = row && row.data ? row.data : row;
    if (!run || !run.id) continue;
    if (run.voided === true) {
      payrollVoided += 1;
      continue;
    }
    const figures = payrollFiguresOf(run);
    if (!figures.gross) continue;
    payrollCount += 1;
    at = { when: run.payDate || run.periodEnd || '', source: 'payroll' };
    add('6020', figures.gross, 0);
    if (figures.employer) add('6030', figures.employer, 0);
    if (figures.tax) add('2210', 0, figures.tax);
    const cppOwed = moneyRound(figures.cpp + figures.employerCpp);
    if (cppOwed) add('2230', 0, cppOwed);
    const eiOwed = moneyRound(figures.ei + figures.employerEi);
    if (eiOwed) add('2240', 0, eiOwed);
    if (figures.net) add('1000', 0, figures.net);
  }
  /* The expenses, the trips and the overhead the office has posted: the
     expense or trip account with the tax on it, the money out of the bank or
     owed to the person who paid, the month's overhead bills, and the owner
     salary and the 11% income tax set-aside each closed month carries. The
     rules are the ledger's own, line for line. */
  const books = accounting && typeof accounting === 'object' ? accounting : {};
  const expenses = Array.isArray(books.expenses) ? books.expenses : [];
  const trips = Array.isArray(books.trips) ? books.trips : [];
  const overhead = books.overhead && typeof books.overhead === 'object' ? books.overhead : {};
  let expenseCount = 0;
  let tripCount = 0;
  let overheadMonths = 0;
  for (const expense of expenses) {
    const amount = moneyRound(Number(expense && expense.amount) || 0);
    if (!amount) continue;
    expenseCount += 1;
    const gst = expense.gstAmount != null ? moneyRound(Number(expense.gstAmount) || 0) : expense.gst === false ? 0 : moneyRound(amount * GST_TAX);
    const code = expense.deductible === false ? '6900' : EXPENSE_ACCOUNT[expense.category] || '6100';
    const paidFrom = expense.paidBy === 'partner' && expense.partnerId ? '2150' : expense.paidBy === 'associate' ? '2300' : '1000';
    at = { when: expense.at || '', source: 'expense' };
    add(code, amount, 0);
    if (gst) add('1200', gst, 0);
    add(paidFrom, 0, moneyRound(amount + gst));
  }
  for (const trip of trips) {
    const fuel = moneyRound(Number(trip && trip.fuel) || 0);
    const meals = moneyRound(Number(trip && trip.meals) || 0);
    const lodging = moneyRound(Number(trip && trip.lodging) || 0);
    const other = moneyRound(Number(trip && trip.other) || 0);
    const totalTrip = moneyRound(fuel + meals + lodging + other);
    if (!totalTrip) continue;
    tripCount += 1;
    const gstPaid = moneyRound((fuel + lodging + meals) * GST_TAX);
    const gst = moneyRound((fuel + lodging + meals * 0.5) * GST_TAX);
    const deductible = trip.deductible === false ? 0 : moneyRound(fuel + lodging + other + meals * 0.5);
    at = { when: trip.at || '', source: 'trip' };
    add('6400', deductible, 0);
    add('6900', moneyRound(totalTrip - deductible + (gstPaid - gst)), 0);
    if (gst) add('1200', gst, 0);
    add('1000', 0, moneyRound(totalTrip + gstPaid));
  }
  const bills = Array.isArray(overhead.bills) ? overhead.bills : [];
  for (const key of Object.keys(overhead.months || {})) {
    overheadMonths += 1;
    at = { when: monthClosing(key), source: 'office' };
    for (const bill of bills) {
      if (!bill || bill.active === false) continue;
      const gross = moneyRound(Number(bill.amount) || 0);
      if (!gross) continue;
      const gst = bill.gst === false ? 0 : moneyRound(gross - moneyRound(gross / (1 + GST_TAX)));
      add(bill.code || '6100', moneyRound(gross - gst), 0);
      if (gst) add('1200', gst, 0);
      add('1000', 0, gross);
    }
  }
  for (const key of Object.keys(overhead.salary || {})) {
    const amount = moneyRound(Number(overhead.salary[key] && overhead.salary[key].amount) || 0);
    if (!amount) continue;
    at = { when: monthClosing(key), source: 'Owner' };
    add('6010', amount, 0);
    add('1000', 0, amount);
  }
  for (const key of Object.keys(overhead.cra || {})) {
    const amount = moneyRound(Number(overhead.cra[key] && overhead.cra[key].amount) || 0);
    if (!amount) continue;
    at = { when: monthClosing(key), source: 'Tax account' };
    add('6910', amount, 0);
    add('2220', 0, amount);
    add('1010', amount, 0);
    add('1000', 0, amount);
    add('2220', amount, 0);
    add('1010', 0, amount);
  }
  /* The last four kinds of entry: the loans, the bank activity, the GST
     remittances and the manual journal entries. Each is the ledger's own entry,
     so a phone posts none of them twice. */
  const closing = closingLedgerOf(accounting, store, workspace);
  for (const entry of closing.entries) {
    at = { when: entry.when || '', source: entry.source || 'office', remit: Boolean(entry.remit) };
    for (const one of entry.lines) add(one.code, one.dr, one.cr);
  }
  /* The opening asset balances, the assets bought since and every month's
     depreciation, from the owned list the office holds. */
  const assetEntries = assetLedgerOf(accounting, store);
  for (const entry of assetEntries.entries) {
    at = { when: entry.when || '', source: 'asset' };
    for (const one of entry.lines) add(one.code, one.dr, one.cr);
  }
  /* The cash the books opened with: the money in the bank the office holds,
     less every cash movement its own ledger explains. The office works it out
     from the whole record, so a page on a phone can never set it, and the
     closing cash of the cash flow is the bank balance. A site with no bank
     figure posts no opening line. */
  const funds = moneyRound(Number((store && store.funds) != null ? store.funds : (books && books.store && books.store.funds)) || 0);
  if (funds > 0) {
    const openingValue = moneyRound(funds - cash.total);
    if (Math.abs(openingValue) > 5e-3) {
      at = { when: String(books.openedAt || '').slice(0, 10), source: 'opening' };
      add('1000', openingValue > 0 ? openingValue : 0, openingValue < 0 ? -openingValue : 0);
      add('3100', openingValue < 0 ? -openingValue : 0, openingValue > 0 ? openingValue : 0);
    }
  }
  /* The office holds the opening line, even when it is zero, so a device
     leaves its own copy out. */
  closing.keys.push('opening');
  return {
    count,
    accounts,
    jobCosts: true,
    costed,
    uncosted: uncosted.size,
    payroll: true,
    payrollRuns: payrollCount,
    payrollVoided,
    costs: true,
    expenses: expenseCount,
    trips: tripCount,
    overheadMonths,
    closing: true,
    loans: closing.counted.loans,
    bankLines: closing.counted.bankLines,
    gstPeriods: closing.counted.gstPeriods,
    manual: closing.counted.manual,
    reversals: closing.counted.reversals,
    openingLine: closing.counted.opening,
    feedLines: closing.counted.feed,
    salesPays: closing.counted.salesPays,
    salesExpenses: closing.counted.salesExpenses,
    credits: closing.counted.credits,
    paybacks: closing.counted.paybacks,
    /* The keys the office posted of the kinds a device used to post alone, so a
       device leaves out exactly the entries the office holds. */
    posted: closing.keys || [],
    /* The cash movement by source and by month, and the tax by month, added up
       from the same lines the trial balance reads. */
    cash: { total: cash.total, bySource: cash.bySource, months: cash.months },
    gst: { collected: tax.collected, itc: tax.itc, remitted: tax.remitted, months: tax.months },
    assets: true,
    assetCount: assetEntries.count,
    depreciationMonths: assetEntries.months,
    assetOpening: assetEntries.opening,
  };
};
/* The thirteen-week cash forecast, worked out on the office from every invoice,
   job, loan and GST period it holds, and from the balances the office ledger
   carries. The same rules the device used: money in by each invoice's due date
   with the statutory holdback shown when its lien period closes, money out for
   the supplier bills, the crew contracts and the sales commission still owed,
   the GST remittance of the period, the monthly bills on their billing day and
   each loan's next payments. A phone that has read one page therefore shows the
   whole thirteen weeks. */
const officeCashForecast = (invoices, jobs, ledger, accounting, store) => {
  const DAY = 864e5;
  const today = new Date().toISOString().slice(0, 10);
  const start = new Date(`${today}T12:00:00.000Z`);
  const monday = new Date(start.getTime() - ((start.getUTCDay() + 6) % 7) * DAY);
  const isoOf = (at) => new Date(at).toISOString().slice(0, 10);
  const plusDays = (day, days) => {
    const at = new Date(`${String(day || today).slice(0, 10)}T12:00:00.000Z`);
    if (Number.isNaN(at.getTime())) return today;
    return isoOf(at.getTime() + Number(days || 0) * DAY);
  };
  const weeks = Array.from({ length: 13 }, (unused, index) => ({
    index,
    start: isoOf(monday.getTime() + index * 7 * DAY),
    end: isoOf(monday.getTime() + (index * 7 + 6) * DAY),
    inflow: 0,
    outflow: 0,
    items: [],
  }));
  const weekOf = (day) => {
    const at = new Date(`${String(day || today).slice(0, 10)}T12:00:00.000Z`).getTime();
    if (!Number.isFinite(at)) return 0;
    const index = Math.floor((at - monday.getTime()) / (7 * DAY));
    return index < 0 ? 0 : index > 12 ? -1 : index;
  };
  const add = (kind, day, label, amount, source) => {
    const value = moneyRound(amount);
    if (value <= 5e-3) return;
    const index = weekOf(day);
    if (index < 0) return;
    const week = weeks[index];
    if (kind === 'in') week.inflow = moneyRound(week.inflow + value);
    else week.outflow = moneyRound(week.outflow + value);
    week.items.push({ label, amount: value, kind, source, date: String(day || '').slice(0, 10) });
  };
  /* The job each bill belongs to, for the holdback clock and its trade. */
  const jobOf = new Map();
  for (const row of jobs || []) {
    const job = row && row.data ? row.data : row;
    if (job && job.id) jobOf.set(String(job.id), job);
  }
  /* The money billed on each job before GST: the holdback is 10% of it, and a
     job may be billed in progress claims. */
  const billedOf = new Map();
  let bills = 0;
  for (const row of invoices || []) {
    const invoice = row && row.data ? row.data : row;
    if (!invoice) continue;
    bills += 1;
    if (!invoice.woId) continue;
    const key = String(invoice.woId);
    billedOf.set(key, moneyRound((billedOf.get(key) || 0) + (Number(invoice.amount) || 0)));
  }
  const todayIso = /^\d{4}-\d{2}-\d{2}/;
  let held = 0;
  for (const row of invoices || []) {
    const invoice = row && row.data ? row.data : row;
    if (!invoice) continue;
    const amount = moneyRound(Number(invoice.amount) || 0);
    const total = moneyRound(Number(invoice.total) || moneyRound(amount + moneyRound(amount * GST_TAX)));
    const deposit = invoice.depositPaidAt ? moneyRound(Math.min(total, Math.max(0, Number(invoice.depositAmountPaid) || 0))) : 0;
    const paid = Math.min(total, Number(invoice.amountPaid) || 0);
    const owed = moneyRound(Math.max(0, total - Math.max(paid, deposit)));
    if (owed <= 5e-3) continue;
    const due = todayIso.test(String(invoice.due || '')) ? String(invoice.due).slice(0, 10) : plusDays(invoice.issued || today, 30);
    const job = jobOf.get(String(invoice.woId || ''));
    const holdback = job ? moneyRound((billedOf.get(String(job.id)) || 0) * 0.1) : 0;
    const kept = holdback > 5e-3 ? moneyRound(Math.min(owed, holdback)) : 0;
    add('in', due, `Invoice ${invoice.id || ''}${invoice.customer ? ` \xB7 ${invoice.customer}` : ''}`.trim(), moneyRound(owed - kept), 'customer');
    if (kept > 5e-3) {
      const base = String(job.completedAt || invoice.issued || today).slice(0, 10);
      const release = plusDays(base, String(job.trade || 'roofing') === 'concrete' ? 90 : 60);
      add('in', release, `Holdback released \xB7 ${invoice.id || ''}`.trim(), kept, 'customer');
      held += 1;
    }
  }
  /* What the ledger still owes: the materials payable, the balance of each crew
     contract, and the sales commission. The office's own balances, so the
     forecast and the trial balance cannot part. */
  const owed = (code) => {
    const row = (ledger && ledger.accounts && ledger.accounts[code]) || {};
    return moneyRound((Number(row.cr) || 0) - (Number(row.dr) || 0));
  };
  let payables = 0;
  const materialOwed = owed('2050');
  const crewOwed = owed('2000');
  const commissionOwed = owed('2300');
  if (materialOwed > 5e-3) { add('out', today, 'Supplier bills \xB7 materials', materialOwed, 'supplier'); payables += 1; }
  if (crewOwed > 5e-3) { add('out', today, 'Contractor payouts', crewOwed, 'contractor'); payables += 1; }
  if (commissionOwed > 5e-3) { add('out', today, 'Sales commissions payable', commissionOwed, 'sales'); payables += 1; }
  /* The tax the period owes: what the office collected less the credits it
     claimed, on the day the return is due. A remittance already filed clears the
     tax of the month it clears, so it is not owed twice. */
  const now = new Date();
  const year = now.getUTCFullYear();
  const period = Math.floor(now.getUTCMonth() / 2) + 1;
  const key = `${year}-P${period}`;
  const periodMonths = [0, 1].map((step) => `${year}-${String((period - 1) * 2 + step + 1).padStart(2, '0')}`);
  let gstOwed = 0;
  const taxMonths = (ledger && ledger.gst && ledger.gst.months) || {};
  for (const month of periodMonths) {
    const part = taxMonths[month] || {};
    gstOwed = moneyRound(gstOwed + (Number(part.collected) || 0) - (Number(part.remitCollected) || 0) - (Number(part.itc) || 0) + (Number(part.remitItc) || 0));
  }
  const endMonthIndex = (period - 1) * 2 + 1;
  const gstDue = new Date(Date.UTC(year, endMonthIndex + 3, 0)).toISOString().slice(0, 10);
  if (gstOwed > 5e-3) add('out', gstDue, `GST remittance \xB7 ${key}`, gstOwed, 'tax');
  /* The monthly bills, on their billing day, for the months that fall inside
     the thirteen weeks. */
  const books = accounting && typeof accounting === 'object' ? accounting : {};
  const overhead = books.overhead && typeof books.overhead === 'object' ? books.overhead : {};
  const billsList = Array.isArray(overhead.bills) ? overhead.bills.filter((one) => one && one.active !== false) : [];
  for (let step = 0; step < 4; step += 1) {
    const month = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + step, 1, 12));
    const monthYear = month.getUTCFullYear();
    const monthNo = month.getUTCMonth();
    const lastDay = new Date(Date.UTC(monthYear, monthNo + 1, 0)).getUTCDate();
    for (const bill of billsList) {
      const day = Math.min(Math.max(1, Number(bill.day) || 1), lastDay);
      const at = `${monthYear}-${String(monthNo + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (at < today) continue;
      add('out', at, `${bill.label || 'Overhead'} \xB7 ${bill.vendor || 'office'}`, Number(bill.amount) || 0, 'office');
    }
  }
  /* Each loan's next payments, 30 days apart, as the ledger books them. */
  for (const loan of Array.isArray(books.loans) ? books.loans : []) {
    if (!loan || !loan.id) continue;
    const schedule = loanScheduleOf(loan);
    const paid = Math.min(Number(loan.paid) || 0, schedule.length);
    if (paid >= schedule.length) continue;
    let at = addDaysIso(String(loan.openedAt || today).slice(0, 10), (paid + 1) * 30);
    if (at < today) at = today;
    for (let step = 0; paid + step < schedule.length && at <= weeks[12].end; step += 1) {
      add('out', at, `Loan payment \xB7 ${loan.name || loan.lender || 'loan'}`, schedule[paid + step].payment, 'bank');
      at = addDaysIso(at, 30);
    }
  }
  let running = moneyRound(Number(store && store.funds) || 0);
  const opening = running;
  const rows = weeks.map((week) => {
    const net = moneyRound(week.inflow - week.outflow);
    running = moneyRound(running + net);
    return { ...week, net, closing: running };
  });
  const low = rows.reduce((one, row) => row.closing < one.closing ? row : one, rows[0]);
  const short = rows.find((row) => row.closing < -5e-3) || null;
  const inflow = moneyRound(rows.reduce((sum, row) => sum + row.inflow, 0));
  const outflow = moneyRound(rows.reduce((sum, row) => sum + row.outflow, 0));
  return {
    office: true,
    today,
    weeks: rows,
    opening,
    closing: running,
    low,
    short,
    inflow,
    outflow,
    net: moneyRound(inflow - outflow),
    counts: { invoices: bills, holdback: held, payables, gstPeriod: gstOwed > 5e-3 ? key : '', gstOwed },
  };
};
const officeMoneySums = async (rows, rev, workspace = null) => {
  const key = String(rev);
  const kept = SUMS_KEPT.get(key);
  if (kept) return kept;
  const out = {
    invoices: { count: 0, received: 0, outstanding: 0, deposit: 0, overdue: 0, overdueCount: 0, over30: 0, over30Count: 0, paidCount: 0, unpaidCount: 0 },
    /* The owed money by how long the invoice has been out, on the invoice date.
       Every bucket adds up to the outstanding figure above. */
    aging: { current: 0, days31: 0, days61: 0, days90: 0, currentCount: 0, days31Count: 0, days61Count: 0, days90Count: 0 },
    contractors: { total: 0, main: 0, listed: 0 },
    /* The partner response table: every partner the office holds, with the bids
       they placed and the jobs they won. */
    partners: { total: 0, rows: [] },
    estimates: { count: 0, pipeline: 0 },
    /* The jobs at risk: the count, and the cards for the ones that need a look.
       The cards name the job address and the customer, so only the office gets
       them, and `sumsFor` empties the list for every other role. */
    jobs: { count: 0, won: 0, inProgress: 0, completed: 0, auctionOpen: 0, value: 0, atRisk: 0, riskRows: [] },
    payroll: { employees: 0, activeEmployees: 0, runs: 0, liveRuns: 0, gross: 0, net: 0, cpp: 0, ei: 0, tax: 0 },
    /* The books of the whole office: revenue, materials, crew labour and the
       sales commission, by month and for the whole book. */
    books: { total: booksBlank(), months: {}, noCost: 0 },
    /* The procurement and office fees, by invoice month and the month the money
       came in, for the owner dashboard's fee card. */
    fees: { month: '', year: '', months: {} },
    /* The invoice side of the ledger: the debit and credit each account carries
       from every invoice, receipt, deposit and escrow the office holds. */
    ledger: { count: 0, accounts: {} },
  };
  if (rows) {
    let invoiceRows = [];
    let jobRows = [];
    let payrollRows = [];
    try {
      const invoices = await rows.readCollection('invoices');
      invoiceRows = invoices || [];
      let received = 0;
      let outstanding = 0;
      let deposit = 0;
      let overdue = 0;
      let overdueCount = 0;
      let over30 = 0;
      let over30Count = 0;
      let paidCount = 0;
      let unpaidCount = 0;
      let current = 0;
      let days31 = 0;
      let days61 = 0;
      let days90 = 0;
      let currentCount = 0;
      let days31Count = 0;
      let days61Count = 0;
      let days90Count = 0;
      const nowMs = Date.now();
      const day = new Date().toISOString().slice(0, 10);
      const day30 = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
      for (const row of invoices || []) {
        /* A row from the office carries its record in `data`. */
        const invoice = row && row.data ? row.data : row;
        if (!invoice) continue;
        const paid = moneyPaid(invoice);
        const balance = Math.max(0, moneyValue(invoice) - paid);
        received += paid;
        /* The age of the money is counted from the invoice date, the same way the
           aged listing counts it. A bill with nothing left to pay is not aged. */
        if (balance > 0.005) {
          const issuedMs = Date.parse(String(invoice.issued || ''));
          const age = Number.isFinite(issuedMs) ? Math.max(0, Math.floor((nowMs - issuedMs) / 86400000)) : 0;
          if (age <= 30) {
            current += balance;
            currentCount += 1;
          } else if (age <= 60) {
            days31 += balance;
            days31Count += 1;
          } else if (age <= 90) {
            days61 += balance;
            days61Count += 1;
          } else {
            days90 += balance;
            days90Count += 1;
          }
        }
        if (invoice.status === 'paid') paidCount += 1;
        else {
          unpaidCount += 1;
          outstanding += balance;
          if (Number(invoice.depositPct) > 0 && !invoice.depositPaidAt && paid === 0) deposit += balance;
          /* A bill is overdue when its date has gone by and money is still owed. */
          if (invoice.due && String(invoice.due) < day && balance > 0) {
            overdueCount += 1;
            overdue += balance;
          }
          /* A bill whose date has gone by more than 30 days: the oldest money. */
          if (invoice.due && String(invoice.due) < day30 && balance > 0) {
            over30Count += 1;
            over30 += balance;
          }
        }
      }
      out.invoices = {
        count: (invoices || []).length,
        received: moneyRound(received),
        outstanding: moneyRound(outstanding),
        deposit: moneyRound(deposit),
        overdue: moneyRound(overdue),
        overdueCount,
        over30: moneyRound(over30),
        over30Count,
        paidCount,
        unpaidCount,
      };
      /* The fee card reads the same invoice rows, so the office reads nothing
         twice for it. */
      out.fees = officeFeeSums(invoiceRows);
      out.aging = {
        current: moneyRound(current),
        days31: moneyRound(days31),
        days61: moneyRound(days61),
        days90: moneyRound(days90),
        currentCount,
        days31Count,
        days61Count,
        days90Count,
      };
    } catch {
      /* a list that cannot be read leaves the sums at zero, and the screen falls
         back to the page it holds */
    }
    try {
      const estimates = await rows.readCollection('roofingEstimates');
      let pipeline = 0;
      let count = 0;
      /* The dashboard's quote conversion: a quote that reached a customer, how
         many of those were signed, how long the signature took, and the money on
         the quotes still out. The days are added up here, so a device that has
         read a page still averages over every quote. */
      let quoted = 0;
      let signed = 0;
      let acceptDays = 0;
      let pipelineSigning = 0;
      const dayGap = (from, to) => {
        const first = Date.parse(String(from || ''));
        const last = Date.parse(String(to || ''));
        if (!Number.isFinite(first) || !Number.isFinite(last)) return 0;
        return Math.max(0, Math.round((last - first) / 86400000));
      };
      for (const row of estimates || []) {
        const estimate = row && row.data ? row.data : row;
        if (!estimate) continue;
        count += 1;
        /* A quote with a customer and no signature is money still to come. */
        if (estimate.quoteId && !estimate.signedAt && !estimate.quoteAcceptedAt) pipeline += Number(estimate.estimate || 0);
        if (!(estimate.sentAt || estimate.quoteId)) continue;
        quoted += 1;
        if (estimate.signedAt) {
          signed += 1;
          acceptDays += dayGap(estimate.sentAt || estimate.createdAt || estimate.signedAt, estimate.signedAt);
        } else {
          pipelineSigning += (Number(estimate.estimate) || 0) * GST_TAX + (Number(estimate.estimate) || 0);
        }
      }
      out.estimates = {
        count,
        pipeline: moneyRound(pipeline),
        quoted,
        signed,
        acceptDays,
        pipelineSigning: moneyRound(pipelineSigning),
      };
    } catch {
      /* nothing to add up */
    }
    try {
      const jobs = await rows.readCollection('workOrders');
      jobRows = jobs || [];
      let won = 0;
      let inProgress = 0;
      let completed = 0;
      let auctionOpen = 0;
      let value = 0;
      let count = 0;
      const now = Date.now();
      /* The job revenue on the dashboard is the amount on the job's invoice, and
         the estimate when no invoice is on file. The invoices were read above,
         so the office reads nothing twice for it. */
      const invoiceForJob = new Map();
      const unpaidForJob = new Map();
      for (const row of invoiceRows) {
        const invoice = row && row.data ? row.data : row;
        if (!invoice || !invoice.woId) continue;
        const key = String(invoice.woId);
        if (!invoiceForJob.has(key)) invoiceForJob.set(key, invoice);
        if (!unpaidForJob.has(key) && invoice.status !== 'paid' && !invoice.paidAt) unpaidForJob.set(key, invoice);
      }
      /* The jobs at risk count: an open job that waited too long for a partner,
         waited too long for its payout, or carries an unpaid invoice older than 30
         days. The dashboard's own three rules, counted over every job and the
         invoices already read above. */
      const RISK_PARTNER_DAYS = 3;
      const RISK_PAYOUT_DAYS = 21;
      const RISK_INVOICE_DAYS = 30;
      const daysSince = (iso) => {
        const at = Date.parse(String(iso || ''));
        return Number.isFinite(at) ? Math.max(0, Math.round((now - at) / 86400000)) : 0;
      };
      const riskRows = [];
      /* A settled job is one with a profit and a crew payment on file: the two
         figures the dashboard's trade table adds up. */
      const settled = { count: 0, revenue: 0, labour: 0, profit: 0, byTrade: {} };
      for (const row of jobs || []) {
        const job = row && row.data ? row.data : row;
        if (!job || !job.id) continue;
        count += 1;
        if (job.jobProfit != null && job.contractorPaidAmount != null) {
          const invoice = invoiceForJob.get(String(job.id));
          const revenue = moneyRound(Number(invoice && invoice.amount) || Number(job.estimate) || 0);
          const labourPaid = moneyRound(Number(job.contractorPaidAmount) || 0);
          const profit = moneyRound(Number(job.jobProfit) || 0);
          settled.count += 1;
          settled.revenue = moneyRound(settled.revenue + revenue);
          settled.labour = moneyRound(settled.labour + labourPaid);
          settled.profit = moneyRound(settled.profit + profit);
          const trade = String(job.trade || 'roofing');
          const part = settled.byTrade[trade] || { jobs: 0, revenue: 0, labour: 0, profit: 0 };
          part.jobs += 1;
          part.revenue = moneyRound(part.revenue + revenue);
          part.labour = moneyRound(part.labour + labourPaid);
          part.profit = moneyRound(part.profit + profit);
          settled.byTrade[trade] = part;
        }
        const status = String(job.status || '').toLowerCase();
        const closed = Array.isArray(job.auction?.bids) || job.auction?.status === 'closed' || job.auction?.winnerId;
        if (['awarded', 'completed', 'closed'].includes(status) || closed) {
          won += 1;
          if (status !== 'completed') inProgress += 1;
        }
        if (status === 'completed') completed += 1;
        if (job.auction?.status === 'open' && (!job.auction.endsAt || new Date(job.auction.endsAt).getTime() > now)) auctionOpen += 1;
        if (!['draft', 'archived', 'cancelled'].includes(status)) value += Number(job.estimate || 0);
        /* A closed or archived job is not at risk, and the three rules only look
           at the first unpaid invoice on the job. */
        if (!job.completedAt && !job.archivedAt) {
          const accepted = job.quoteAcceptedAt ? daysSince(job.quoteAcceptedAt) : 0;
          const auction = job.auction || {};
          const flags = [];
          if (!auction.winnerId && accepted >= RISK_PARTNER_DAYS) flags.push(`No partner after ${accepted} days`);
          if (auction.winnerId && !job.contractorPaidAt && accepted >= RISK_PAYOUT_DAYS) flags.push(`Open ${accepted} days`);
          const invoice = unpaidForJob.get(String(job.id));
          const invoiceAge = invoice ? daysSince(invoice.issued || invoice.createdAt) : 0;
          if (invoiceAge > RISK_INVOICE_DAYS) flags.push(`Invoice ${invoiceAge} days old`);
          if (flags.length) {
            riskRows.push({ id: job.id, address: job.address || '', customer: job.customer || '', flags });
          }
        }
      }
      /* The jobs with the most flags first, so the six on the card are the worst. */
      riskRows.sort((a, b) => b.flags.length - a.flags.length || String(a.id).localeCompare(String(b.id)));
      out.jobs = { count, won, inProgress, completed, auctionOpen, value: moneyRound(value), settled, atRisk: riskRows.length, riskRows };
    } catch {
      /* a list that cannot be read leaves the job figures at zero */
    }
    try {
      const people = await rows.readCollection('payrollEmployees');
      let employees = 0;
      let activeEmployees = 0;
      for (const row of people || []) {
        const person = row && row.data ? row.data : row;
        if (!person || !person.id) continue;
        employees += 1;
        if (person.active !== false) activeEmployees += 1;
      }
      const runs = await rows.readCollection('payrollRuns');
      payrollRows = runs || [];
      let liveRuns = 0;
      let gross = 0;
      let net = 0;
      let cpp = 0;
      let ei = 0;
      let tax = 0;
      let count = 0;
      for (const row of runs || []) {
        const run = row && row.data ? row.data : row;
        if (!run || !run.id) continue;
        count += 1;
        /* A voided run stays on file but pays nothing, so it is left out. */
        if (run.voided === true) continue;
        liveRuns += 1;
        const totals = run.totals || {};
        gross += Number(totals.gross) || 0;
        net += Number(totals.net) || 0;
        cpp += (Number(totals.cpp) || 0) + (Number(totals.cpp2) || 0);
        ei += Number(totals.ei) || 0;
        tax += (Number(totals.federalTax) || 0) + (Number(totals.albertaTax) || 0);
      }
      out.payroll = {
        employees,
        activeEmployees,
        runs: count,
        liveRuns,
        gross: moneyRound(gross),
        net: moneyRound(net),
        cpp: moneyRound(cpp),
        ei: moneyRound(ei),
        tax: moneyRound(tax),
      };
    } catch {
      /* a list that cannot be read leaves the payroll figures at zero */
    }
    try {
      const crew = await rows.readCollection('roofingContractors');
      let total = 0;
      let main = 0;
      for (const row of crew || []) {
        const partner = row && row.data ? row.data : row;
        if (!partner || !partner.id) continue;
        total += 1;
        if (partner.mainPartner && partner.mainPartner.active) main += 1;
      }
      out.contractors = { total, main, listed: Math.max(0, total - main) };
      /* The partner response table: every bid a partner placed and every job they
         won, counted over every job the office holds, with the name and city from
         the office's own partner list. The jobs were read above, so the office
         reads nothing twice for it, and a device that has read a page still sees
         the whole table. */
      const byPartner = {};
      const slot = (id) => {
        const key = String(id || '');
        if (!key) return null;
        if (!byPartner[key]) byPartner[key] = { id: key, name: '', city: '', bids: 0, wins: 0 };
        return byPartner[key];
      };
      for (const row of crew || []) {
        const partner = row && row.data ? row.data : row;
        if (!partner || !partner.id) continue;
        const one = slot(partner.id);
        one.name = String(partner.company || partner.name || partner.id);
        one.city = String(partner.city || '');
      }
      for (const row of jobRows) {
        const job = row && row.data ? row.data : row;
        if (!job) continue;
        const auction = job.auction || {};
        for (const bid of Array.isArray(auction.bids) ? auction.bids : []) {
          const one = bid && slot(bid.contractorId);
          if (one) one.bids += 1;
        }
        if (auction.winnerId) {
          const one = slot(auction.winnerId);
          if (one) one.wins += 1;
        }
      }
      out.partners = {
        total: Object.keys(byPartner).length,
        rows: Object.values(byPartner).sort((a, b) => b.bids - a.bids || b.wins - a.wins || String(a.name).localeCompare(String(b.name))),
      };
    } catch {
      /* a list that cannot be read leaves the partner counts at zero */
    }
    try {
      /* The books use the invoice and job rows already read above, so the office
         reads nothing twice for them. */
      out.books = officeBookSums(invoiceRows, jobRows, payrollRows, workspace && workspace.accounting, workspace && workspace.store, workspace);
    } catch {
      /* a list that cannot be read leaves the books at zero, and the screen falls
         back to the entries on the device */
    }
    try {
      /* The invoice side of the ledger. Escrows are read here because the ledger
         posts them beside their invoice; the escrow portal is not paged, so this
         read costs one list. */
      const escrows = await rows.readCollection('escrows');
      out.ledger = officeLedgerSums(invoiceRows, jobRows, escrows || [], payrollRows, workspace && workspace.accounting, workspace && workspace.store, workspace);
    } catch {
      /* no escrow list leaves the invoice side out, and the screen falls back to
         the entries on the device */
    }
    try {
      /* The thirteen-week forecast, worked out from every bill and job above and
         the office ledger's own balances, so a page on a phone shows the whole
         thirteen weeks. */
      out.forecast = officeCashForecast(invoiceRows, jobRows, out.ledger, workspace && workspace.accounting, workspace && workspace.store);
    } catch {
      /* a forecast that cannot be built leaves the device to work it out */
    }
    try {
      /* The statement lines the office holds, by name, so a second phone does not
         post a line the first phone posted. */
      out.feed = officeStatementFeed(workspace && workspace.accounting);
    } catch {
      /* a feed that cannot be read leaves the phone with the list it saved */
    }
  }
  if (SUMS_KEPT.size > 40) SUMS_KEPT.clear();
  SUMS_KEPT.set(key, out);
  return out;
};

const json = (status, body, cookies = []) => {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const cookie of cookies) headers.append('set-cookie', cookieHeader(cookie));
  headers.append('vary', 'Cookie');
  return new Response(JSON.stringify(body), { status, headers });
};

const readJson = async (request) => {
  const text = await request.text().catch(() => '');
  if (!text || text.length > MAX_BODY) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
};

/* ---------- customer safety helpers ---------- */

const MARKET_FEE = 0.05;
const MARKET_CATEGORIES = ['Tools', 'Materials', 'Equipment', 'Vehicles', 'Safety gear', 'Other'];
const MARKET_CONDITIONS = ['New', 'Like new', 'Used', 'For parts'];
const listOf = (value) => (Array.isArray(value) ? value : []);
const lower = (value) => String(value || '').trim().toLowerCase();
const sameEmail = (a, b) => Boolean(lower(a)) && lower(a) === lower(b);
const normAddress = (value) => lower(value).replace(/[^a-z0-9]/g, '');
const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const safeText = (value, max) => String(value || '').trim().slice(0, max);
const safeId = (value, prefix) =>
  /^[A-Za-z0-9_-]{3,48}$/.test(String(value || '')) ? String(value) : `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

const customerRecord = (workspace, email) => listOf(workspace?.customers).find((c) => c && sameEmail(c.email, email)) || null;

const customerJobs = (workspace, who) => {
  const email = lower(who?.email);
  const record = customerRecord(workspace, email);
  const name = lower(record?.name || who?.name);
  const address = normAddress(record?.address || who?.address);
  return listOf(workspace?.roofing?.workOrders).filter((w) => {
    if (!w) return false;
    if (String(w.customerEmail || '').trim()) return sameEmail(w.customerEmail, email);
    return Boolean((name && lower(w.customer) === name) || (address && normAddress(w.address) === address));
  });
};

const customerOwned = (record, item) => {
  if (!record || !item) return false;
  if (String(item.customerEmail || '').trim()) return sameEmail(item.customerEmail, record.email);
  const address = normAddress(record.address);
  return Boolean((address && normAddress(item.address) === address) || (record.name && lower(item.customer) === lower(record.name)));
};

/* A first sign-in may only create an account for somebody the office already
   knows about. The role always comes from that record, never from the browser. */
const staffCandidate = (db, email) => {
  const app = listOf(db?.applications).find((a) => a && sameEmail(a.email, email));
  const workspace = db?.workspace || {};
  if (app) return { role: app.role === 'sales' ? 'sales' : 'contractor', status: app.status === 'hired' ? 'hired' : 'in_review', name: app.name || app.contact || '' };
  const staff = listOf(workspace.staffAccounts).find((a) => a && sameEmail(a.email, email));
  if (staff && ['sales', 'contractor', 'worker'].includes(staff.role)) return { role: staff.role, status: 'hired', name: staff.name || '' };
  const partner = listOf(workspace.roofing?.contractors).find((c) => c && sameEmail(c.email, email));
  if (partner) return { role: 'contractor', status: 'hired', name: partner.name || '' };
  const sales = listOf(workspace.roofing?.salesStaff).find((s) => s && sameEmail(s.email, email));
  if (sales) return { role: 'sales', status: 'hired', name: sales.name || '' };
  return null;
};

const CUSTOMER_WORK_ORDER_FIELDS = [
  'id', 'trade', 'title', 'address', 'city', 'postal', 'customer', 'customerEmail', 'product', 'colour',
  'bundles', 'pitch', 'status', 'createdAt', 'installed', 'counts', 'crewSize', 'estimate', 'quoteTyped',
  'contract', 'reviewedAt', 'reviewStars', 'reviewBy', 'quoteAcceptedAt',
  'quoteAcceptedBy', 'startedAt', 'completedAt', 'scheduledFor', 'photos', 'progressPhotos', 'scope',
  'quoteScope', 'roof', 'areaSqft', 'squares', 'roofType', 'warranty', 'materialOrderAt',
];

const customerWorkOrder = (work) => {
  if (!work || typeof work !== 'object') return null;
  const out = {};
  for (const key of CUSTOMER_WORK_ORDER_FIELDS) if (work[key] !== undefined) out[key] = work[key];
  if (work.ticket && typeof work.ticket === 'object' && work.ticket.steps && typeof work.ticket.steps === 'object') {
    const steps = {};
    for (const [id, rec] of Object.entries(work.ticket.steps)) {
      if (!rec || typeof rec !== 'object' || !rec.at) continue;
      steps[id] = { at: rec.at, by: safeText(rec.by, 120), auto: Boolean(rec.auto), ...rec.skipped ? { skipped: true } : {} };
    }
    if (Object.keys(steps).length) out.ticket = { steps };
  }
  if (work.contractorContract && typeof work.contractorContract === 'object' && work.contractorContract.signedAt) {
    out.contractorContract = {};
    for (const key of ['signedAt', 'signedBy', 'company', 'contractorId']) {
      if (work.contractorContract[key] !== undefined) out.contractorContract[key] = work.contractorContract[key];
    }
  }
  if (work.auction && typeof work.auction === 'object') {
    out.auction = {};
    for (const key of ['status', 'winnerId', 'winnerName', 'winnerCompany', 'endsAt', 'postedAt', 'awardedAt', 'pricingUnit', 'listedPerBundle', 'listedPrice', 'bidsCount', 'startedAt']) {
      if (work.auction[key] !== undefined) out.auction[key] = work.auction[key];
    }
    /* The customer sees how many partners are bidding, never what they bid. */
    if (Array.isArray(work.auction.bids)) {
      out.auction.bids = work.auction.bids
        .map((bid) => (bid && typeof bid === 'object' ? { contractorId: bid.contractorId, at: bid.at } : null))
        .filter(Boolean);
    }
  }
  return out;
};

const publicContractor = (c) => {
  if (!c || typeof c !== 'object') return null;
  const out = {};
  for (const key of ['id', 'name', 'company', 'city', 'trade', 'rating', 'reviews', 'jobsDone', 'onTime', 'safety', 'crew', 'foreman', 'logo', 'about', 'joined', 'badges']) {
    if (c[key] !== undefined) out[key] = c[key];
  }
  return out;
};

const publicSales = (s) => {
  if (!s || typeof s !== 'object') return null;
  const out = {};
  for (const key of ['id', 'name', 'email', 'phone', 'region', 'role', 'avatar']) if (s[key] !== undefined) out[key] = s[key];
  return out;
};

const publicReview = (r) => {
  if (!r || typeof r !== 'object') return null;
  const out = {};
  for (const key of ['id', 'at', 'stars', 'title', 'body', 'customer', 'city', 'trade', 'woId', 'contractorId', 'contractorCompany', 'reply', 'byCustomer']) {
    if (r[key] !== undefined) out[key] = r[key];
  }
  return out;
};

/* A listing as the signed-in customer may see it: fees, payouts and buyer
   details belong to the two people in the sale and the office, nobody else. */
const marketFor = (listing, who) => {
  if (!listing || typeof listing !== 'object') return null;
  const mine = sameEmail(listing.sellerEmail, who?.email);
  const buyer = sameEmail(listing.buyerEmail, who?.email);
  const out = {
    id: listing.id,
    title: listing.title,
    price: listing.price,
    floorPrice: listing.floorPrice,
    floorBoost: listing.floorBoost,
    auctionEndsAt: listing.auctionEndsAt,
    category: listing.category,
    condition: listing.condition,
    city: listing.city,
    note: listing.note,
    photo: listing.photo,
    sellerName: listing.sellerName,
    sellerRole: listing.sellerRole,
    at: listing.at,
    status: listing.status,
    lastBidAt: listing.lastBidAt || '',
    highestBid: listing.highestBid,
    bidCount: Number(listing.bidCount) || listOf(listing.bids).length,
    round: Number(listing.round) || 0,
  };
  const viewerEmail = lower(who && who.email);
  const listingBids = listOf(listing.bids).filter(Boolean);
  const bidVisible = (b) => mine || sameEmail(b && b.bidderEmail, viewerEmail);
  out.bids = listingBids.map((b) => {
    const row = {
      id: b.id, at: b.at, listingId: b.listingId || listing.id, bidderName: b.bidderName, bidderRole: b.bidderRole,
      amount: b.amount, baseAmount: b.baseAmount, boost: b.boost, tier: b.tier, tierRank: b.tierRank,
      fee: b.fee, feeLabel: b.feeLabel, feeXp: b.feeXp, feeSuperXp: b.feeSuperXp, feeTokens: b.feeTokens,
      feeMoney: b.feeMoney, feeMoneyBase: b.feeMoneyBase, feeMoneyGst: b.feeMoneyGst,
      feeMethod: b.feeMethod, stripeSessionId: b.stripeSessionId, feePayment: b.feePayment,
      bidderRewardXp: b.bidderRewardXp, bidderRewardSuperXp: b.bidderRewardSuperXp,
      tigerProfitXp: b.tigerProfitXp, tigerProfitSuperXp: b.tigerProfitSuperXp, tigerProfitMoney: b.tigerProfitMoney,
      xpKind: b.xpKind, xpPartnerId: b.xpPartnerId, xpCrew: b.xpCrew, status: b.status,
      ...(b.extendedClock ? { extendedClock: true } : {}),
    };
    if (bidVisible(b)) row.bidderEmail = b.bidderEmail;
    return row;
  });
  if (listing.status === 'sold') {
    out.soldAt = listing.soldAt;
    out.salePrice = listing.salePrice;
    out.saleType = listing.saleType;
    out.buyerPays = listing.buyerPays;
    out.winningBidId = listing.winningBidId;
    out.winningTier = listing.winningTier;
    out.xpDiscount = listing.xpDiscount;
    out.xpCovered = listing.xpCovered;
    out.xpSpent = listing.xpSpent;
    out.xpSpentBy = listing.xpSpentBy;
    out.xpSpendId = listing.xpSpendId;
    out.xpPct = listing.xpPct;
    out.xpSuperUpgrade = listing.xpSuperUpgrade;
    out.superTokens = listing.superTokens;
    out.superXpSpent = listing.superXpSpent;
    out.superUpgradeId = listing.superUpgradeId;
    out.sellerPremium = listing.sellerPremium;
    out.buyerXpEarned = listing.buyerXpEarned;
    out.buyerXpEarnId = listing.buyerXpEarnId;
    out.sellerXpEarned = listing.sellerXpEarned;
    out.sellerXpEarnId = listing.sellerXpEarnId;
  }
  if (mine) {
    Object.assign(out, {
      sellerEmail: listing.sellerEmail,
      soldAt: listing.soldAt,
      salePrice: listing.salePrice,
      fee: listing.fee,
      net: listing.net,
      buyerName: listing.buyerName,
      buyerEmail: listing.buyerEmail,
      stock: listing.stock === undefined ? null : listing.stock,
      stockUpdatedAt: listing.stockUpdatedAt || '',
      stockUpdatedBy: listing.stockUpdatedBy || '',
    });
  } else if (buyer) {
    out.sellerEmail = listing.sellerEmail;
  }
  const officeViewer = ['admin', 'sales'].includes(lower(who && who.role));
  if (viewerEmail && (listing.status !== 'sold' || mine || buyer || officeViewer)) {
    out.chat = marketChatCleanList(listing.chat).slice(-100).map((m) => ({
      id: m.id, byName: m.byName, byRole: m.byRole, at: m.at, text: m.text,
    }));
  }
  if (listing.status === 'sold' && (mine || buyer || officeViewer)) {
    const dv = marketDeliveryView(listing);
    if (dv) out.delivery = dv;
  }
  if (buyer) out.buyerName = listing.buyerName;
  const questions = listOf(listing.questions).filter((q) => q && (mine || sameEmail(q.byEmail, who?.email)));
  if (questions.length) {
    out.questions = questions.map((q) => ({
      id: q.id,
      byName: q.byName,
      at: q.at,
      text: q.text,
      reply: q.reply,
      replyAt: q.replyAt,
      ...(sameEmail(q.byEmail, who?.email) ? { byEmail: q.byEmail } : {}),
    }));
  }
  return out;
};

/* What any visitor may see of the market, store and pawn shop: the live
   listings, the store shelf and the pawn shop stock, with no emails, orders,
   carts, questions or account details. Read only. */
const publicShowcaseData = (workspace) => {
  const ws = workspace && typeof workspace === 'object' ? workspace : {};
  const listings = listOf(ws.market && ws.market.listings)
    .filter((l) => l && l.status !== 'sold')
    .map((l) => {
      const out = marketFor(l, null);
      if (!out) return null;
      out.bids = listOf(l.bids)
        .filter(Boolean)
        .map((b) => ({
          id: b.id,
          at: b.at,
          amount: b.amount,
          bidderName: b.bidderName,
          tier: b.tier,
          tierRank: b.tierRank,
          status: b.status,
        }));
      return out;
    })
    .filter(Boolean);
  const items = listOf(ws.tigerStore && ws.tigerStore.items)
    .filter((item) => item && item.active !== false)
    .map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      description: item.description,
      specs: item.specs,
      price: item.price,
      xp: item.xp,
      photo: item.photo,
      photos: item.photos,
      sizeGroups: item.sizeGroups,
      stock: item.stock,
      active: true,
      addedAt: item.addedAt,
    }));
  const shop = listOf(ws.pawns && ws.pawns.shop)
    .filter(Boolean)
    .map((item) => ({
      id: item.id,
      title: item.title,
      category: item.category,
      condition: item.condition,
      price: item.price,
      photo: item.photo,
      note: item.note,
      status: item.status,
      at: item.at,
    }));
  return { market: { listings }, store: { items }, pawns: { shop } };
};

/* ---------- Tool Delivery, TIGERS PAW-N and Tiger Store role scopes ----------
   These three flows start in a customer, partner or crew account and end on the
   office desk. Each role reads only its own rows (plus open driver jobs for an
   approved driver and the public shop/shelf), and its save is merged into the
   office copy row by row so office-only fields cannot be overwritten. */
const tdRequestOwnedBy = (r, who, cid) => {
  if (!r || typeof r !== 'object') return false;
  const email = lower(who && who.email);
  if (email && [r.email, r.requestedByEmail, r.contactEmail].some((x) => sameEmail(x, email))) return true;
  return Boolean(cid && r.contractorId && String(r.contractorId) === String(cid));
};
const tdOpenRequestForDriver = (r) => Boolean(r && !r.driverId && r.status !== 'Cancelled' && r.status !== 'Completed' && !(r.pickup && r.pickup.buyerSignedAt));
const tdActiveDriverFor = (tl, who) => {
  const email = lower(who && who.email);
  if (!email) return null;
  return listOf(tl && tl.applications).find((a) => a && a.status === 'Active' && sameEmail(a.email, email)) || null;
};
const toolDeliveryScope = (ws, who, cid) => {
  const raw = ws && ws.toolDelivery && typeof ws.toolDelivery === 'object' ? ws.toolDelivery : {};
  const email = lower(who && who.email);
  const apps = listOf(raw.applications);
  const active = tdActiveDriverFor(raw, who);
  const own = (r) => tdRequestOwnedBy(r, who, cid);
  const requests = listOf(raw.requests).filter((r) => r && (own(r) || (active && (tdOpenRequestForDriver(r) || r.driverId === active.id))));
  const requestIds = new Set(requests.map((r) => String(r.id || '')));
  const mineApps = apps.filter((a) => a && sameEmail(a.email, email));
  const appIds = new Set(mineApps.map((a) => String(a.id || '')));
  const publicApp = (a) => {
    if (!a || typeof a !== 'object') return a;
    if (sameEmail(a.email, email)) return cloneJson(a);
    return { id: a.id, name: a.name, company: a.company, city: a.city, status: a.status, email: '' };
  };
  const applications = apps
    .filter((a) => a && (sameEmail(a.email, email) || (active && a.status === 'Active')))
    .map(publicApp);
  const documents = listOf(raw.documents).filter((d) => d && (
    (d.refId && (requestIds.has(String(d.refId)) || appIds.has(String(d.refId))))
    || (d.requestId && requestIds.has(String(d.requestId)))
    || (d.appId && appIds.has(String(d.appId)))
    || (d.applicationId && appIds.has(String(d.applicationId)))
    || sameEmail(d.email || d.byEmail, email)
  ));
  return {
    applications,
    requests: requests.map(cloneJson),
    documents: documents.map(cloneJson),
    counters: cloneJson(raw.counters && typeof raw.counters === 'object' ? raw.counters : {}),
    driverViewId: '',
  };
};
const pawnsScope = (ws, who) => {
  const raw = ws && ws.pawns && typeof ws.pawns === 'object' && !Array.isArray(ws.pawns) ? ws.pawns : {};
  const email = lower(who && who.email);
  return {
    submissions: listOf(raw.submissions).filter((s) => s && sameEmail(s.sellerEmail, email)).map(cloneJson),
    layaways: listOf(raw.layaways).filter((l) => l && sameEmail(l.buyerEmail, email)).map(cloneJson),
    shop: listOf(raw.shop).map((item) => {
      const row = cloneJson(item);
      if (row && typeof row === 'object') {
        delete row.buyerEmail;
        delete row.buyerName;
      }
      return row;
    }),
    seq: cloneJson(raw.seq && typeof raw.seq === 'object' ? raw.seq : {}),
    seeded: true,
  };
};
const tigerStoreCustomerScope = (ws, who, record) => {
  const ts = ws && ws.tigerStore && typeof ws.tigerStore === 'object' ? ws.tigerStore : {};
  const email = lower(who && who.email);
  const rid = String((record && record.id) || '');
  const ownOrder = (o) => Boolean(o && (sameEmail(o.buyerEmail, email) || (rid && String(o.buyerId || '') === rid)));
  const ownGift = (g) => Boolean(g && (sameEmail(g.buyerEmail, email) || sameEmail(g.recipientEmail, email)));
  const ownKey = (key) => lower(key) === email || (rid && String(key) === rid);
  const carts = {};
  const rawCarts = ts.carts && typeof ts.carts === 'object' && !Array.isArray(ts.carts) ? ts.carts : {};
  for (const key of Object.keys(rawCarts)) if (ownKey(key)) carts[key] = cloneJson(rawCarts[key]);
  const cartCodes = {};
  const rawCodes = ts.cartCodes && typeof ts.cartCodes === 'object' && !Array.isArray(ts.cartCodes) ? ts.cartCodes : {};
  for (const key of Object.keys(rawCodes)) if (ownKey(key)) cartCodes[key] = String(rawCodes[key] || '');
  return {
    items: listOf(ts.items).map(cloneJson),
    orders: listOf(ts.orders).filter(ownOrder).map(cloneJson),
    carts,
    cartCodes,
    ads: listOf(ts.ads).filter((a) => a && (sameEmail(a.advertiserEmail, email) || (rid && String(a.contractorId || '') === rid))),
    adPayments: listOf(ts.adPayments).filter((p) => p && (sameEmail(p.advertiserEmail, email) || (rid && String(p.contractorId || '') === rid))),
    giftCards: listOf(ts.giftCards).filter(ownGift).map(cloneJson),
    savedAddresses: listOf(ts.savedAddresses).filter((a) => a && sameEmail(a.email, email)),
  };
};
const tsApplyOrderStock = (liveItems, addedOrders) => {
  const items = listOf(liveItems).map(cloneJson);
  for (const o of addedOrders) {
    if (!o || typeof o !== 'object') continue;
    const qty = Math.max(1, Math.round(Number(o.qty) || 1));
    const item = items.find((it) => it && String(it.id) === String(o.itemId));
    if (!item) continue;
    const stockNum = item.stock === null || item.stock === undefined || item.stock === '' ? null : Number(item.stock);
    if (stockNum !== null && Number.isFinite(stockNum) && stockNum >= 0) {
      o.stockBeforeSale = stockNum;
      o.stockCountedAtSale = true;
      item.stock = Math.max(0, stockNum - qty);
    } else {
      o.stockBeforeSale = null;
      o.stockCountedAtSale = false;
    }
  }
  return items;
};

/* What a customer session may read: their own file, their own jobs, quotes,
   reviews and the public market. Never the office books or anyone else's file. */
const customerWorkspace = (workspace, who) => {
  const ws = workspace && typeof workspace === 'object' ? workspace : {};
  const email = lower(who?.email);
  const stored = customerRecord(ws, email);
  const record = stored || {
    id: safeId('', 'C'),
    name: who?.name || email,
    email,
    phone: who?.phone || '',
    address: who?.address || '',
    city: who?.city || 'Calgary',
    since: String(new Date().getFullYear()),
  };
  const jobs = customerJobs(ws, who);
  const jobIds = new Set(jobs.map((w) => w.id));
  const roofing = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
  const estimates = listOf(roofing.estimates).filter((e) => e && customerOwned(record, e));
  const estimateIds = new Set(estimates.map((e) => e.id));
  const chats = ws.salesChats && typeof ws.salesChats === 'object' ? ws.salesChats : {};
  const myChats = {};
  Object.entries(chats).forEach(([key, thread]) => {
    if (thread && sameEmail(thread.customerEmail, email)) myChats[key] = thread;
  });
  return {
    version: ws.version,
    cleanSlate: ws.cleanSlate,
    resetEpoch: ws.resetEpoch,
    role: 'customer',
    store: { funds: 0, city: '', owned: [] },
    customers: [record],
    invoices: listOf(ws.invoices).filter((i) => i && jobIds.has(i.woId)),
    referrals: listOf(ws.referrals).filter((r) => r && sameEmail(r.owner, email)),
    alerts: listOf(ws.alerts).filter((a) => a && (sameEmail(a.customerEmail, email) || (Array.isArray(a.roles) && a.roles.includes('customer')))),
    salesChats: myChats,
    supportTiers: Array.isArray(ws.supportTiers) ? JSON.parse(JSON.stringify(ws.supportTiers)) : [],
    supportRequests: listOf(ws.supportRequests).filter((r) => r && sameEmail(r.byEmail, email)).slice(0, 50),
    market: { listings: listOf(ws.market?.listings).map((l) => marketFor(l, who)).filter(Boolean) },
    tigerStore: tigerStoreCustomerScope(ws, who, record),
    pawns: pawnsScope(ws, who),
    toolDelivery: toolDeliveryScope(ws, who, ''),
    premium: premiumForRole(ws, email),
    roofing: {
      workOrders: jobs.map(customerWorkOrder).filter(Boolean),
      contractors: listOf(roofing.contractors).map(publicContractor).filter(Boolean),
      salesStaff: listOf(roofing.salesStaff).map(publicSales).filter(Boolean),
      reviews: listOf(roofing.reviews).map(publicReview).filter(Boolean),
      emails: listOf(roofing.emails).filter((m) => m && sameEmail(m.to, email)),
      estimates,
      quotes: listOf(roofing.quotes).filter((q) => q && estimateIds.has(q.estimateId)),
      receipts: listOf(roofing.receipts).filter((r) => r && jobIds.has(r.jobId)),
      dailyProgress: listOf(roofing.dailyProgress).filter((r) => r && jobIds.has(r.woId)),
      disputes: listOf(roofing.disputes).filter((d) => d && (sameEmail(d.customerEmail, email) || (record?.name && lower(d.customer) === lower(record.name)))),
      quoteRequests: listOf(roofing.quoteRequests).filter((q) => q && (sameEmail(q.email, email) || (record?.id && q.customerId === record.id))),
      xpWheel: { spins: wheelSpinsFor(roofing, who) },
      xpEarn: [],
      xpSpend: [],
      superWallets: wheelList(roofing.superWallets).filter((row) => superWalletIsMine(row, who)),
    },
    audit: ownWheelAudit(ws, who, wheelSpinsOf(roofing)),
  };
};

const cleanNewListing = (raw, who) => {
  const title = safeText(raw.title, 90);
  const price = round2(Number(raw.price) || 0);
  if (title.length < 3) return { ok: false, error: 'A listing needs a name.' };
  if (!(price > 0) || price > 100000) return { ok: false, error: 'A listing needs a price under $100,000.' };
  const stockCheck = storeMarketStock(raw.stock);
  if (!stockCheck.ok) return { ok: false, error: 'A stock count is a whole number from 0 to 9999, or blank.' };
  const photo = typeof raw.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(raw.photo) && raw.photo.length <= 2_000_000 ? raw.photo : '';
  const now = Date.now();
  const sellerRole = ['sales', 'contractor', 'worker', 'admin', 'customer'].includes(String(who.role || '')) ? String(who.role) : 'customer';
  return {
    ok: true,
    listing: {
      id: safeId(raw.id, 'MK'),
      title,
      price,
      floorPrice: price,
      category: MARKET_CATEGORIES.includes(raw.category) ? raw.category : 'Other',
      condition: MARKET_CONDITIONS.includes(raw.condition) ? raw.condition : 'Used',
      stock: stockCheck.value,
      city: safeText(raw.city, 40),
      note: safeText(raw.note, 400),
      photo,
      sellerEmail: lower(who.email),
      sellerName: safeText(who.name || 'Customer', 80),
      sellerRole,
      at: new Date(now).toISOString(),
      auctionEndsAt: new Date(now + 24 * 3600 * 1000).toISOString(),
      bids: [],
      status: 'live',
    },
  };
};

const cleanQuestion = (raw, who) => {
  const text = safeText(raw?.text, 400);
  if (text.length < 4) return null;
  return {
    id: safeId(raw?.id, 'MQ'),
    byEmail: lower(who.email),
    byName: safeText(who.name || 'Customer', 80),
    at: new Date().toISOString(),
    text,
    reply: '',
    replyAt: '',
  };
};

/* Tiger Market auction rules, repeated on the server so a browser copy cannot
   skip them: a bid must beat the floor or the top bid, a boost follows the
   published table, the seller may raise the floor once before any bid, and a
   paid sale must match a real bid or a buy-now price. */
const MARKET_BID_TIER_RULES = {
  xp: { tier: 1, cost: 250, payWith: 'xp', label: 'XP bid', costLabel: '250 XP', rewardXp: 50, rewardSuperXp: 0, profitXp: 200, profitSuperXp: 0, profitMoney: 0 },
  super: { tier: 2, cost: 425, payWith: 'super', label: 'Super XP bid', costLabel: '425 Super XP', rewardXp: 0, rewardSuperXp: 75, profitXp: 0, profitSuperXp: 350, profitMoney: 0 },
  token: { tier: 3, cost: 850, payWith: 'token', label: 'Token bid', costLabel: '1 super token', rewardXp: 0, rewardSuperXp: 150, profitXp: 0, profitSuperXp: 700, profitMoney: 0 },
  money: { tier: 4, cost: 5.25, base: 5, gst: 0.25, payWith: 'money', label: 'Money bid', costLabel: '$5.25 CAD', rewardXp: 0, rewardSuperXp: 0, profitXp: 0, profitSuperXp: 0, profitMoney: 5 },
};
const MARKET_FLOOR_BOOST_RULES = {
  'floor-xp': { pct: 0.03, cost: 250, payWith: 'xp', tokens: 0, costLabel: '250 XP', label: 'XP floor boost' },
  'floor-super': { pct: 0.055, cost: 425, payWith: 'super', tokens: 0, costLabel: '425 Super XP', label: 'Super XP floor boost' },
  'floor-token': { pct: 0.08, cost: 850, payWith: 'token', tokens: 1, maxBase: 2000, costLabel: '1 super token', label: 'Token max floor boost' },
};
const MARKET_BID_BOOST_RULES = {
  'bid-xp': { pct: 0.03, cost: 250, payWith: 'xp', tokens: 1, costLabel: '250 XP', label: 'XP bid boost' },
  'bid-super': { pct: 0.055, cost: 425, payWith: 'super', tokens: 1, costLabel: '425 Super XP', label: 'Super XP bid boost' },
  'bid-token': { pct: 0.08, cost: 1700, payWith: 'token', tokens: 2, maxBase: 2000, costLabel: '2 super tokens', label: '2-token bid boost' },
};
const marketFloorOf = (l) => round2(Number(l && l.floorPrice !== undefined ? l.floorPrice : l && l.price) || 0);
const marketLeadOf = (l) => {
  const bids = listOf(l && l.bids).filter(Boolean);
  return bids.slice().sort((a, b) => round2(Number(b.amount) || 0) - round2(Number(a.amount) || 0)
    || (Number(b.tierRank) || 0) - (Number(a.tierRank) || 0)
    || Date.parse(a.at || 0) - Date.parse(b.at || 0))[0] || null;
};
const marketBoostClean = (live, raw, who, now) => {
  if (!live || !raw || typeof raw !== 'object') return null;
  if (String(live.status || 'live') === 'sold') return null;
  if (!sameEmail(live.sellerEmail, who && who.email)) return null;
  if (listOf(live.bids).length || live.floorBoost) return null;
  const b = raw.floorBoost && typeof raw.floorBoost === 'object' ? raw.floorBoost : null;
  const rule = b ? MARKET_FLOOR_BOOST_RULES[String(b.id || '')] : null;
  if (!rule) return null;
  const base = marketFloorOf(live);
  if (!(base > 0) || (rule.maxBase && base >= rule.maxBase)) return null;
  const add = round2(base * rule.pct);
  const expected = round2(base + add);
  const wanted = round2(Number(raw.floorPrice !== undefined ? raw.floorPrice : raw.price) || 0);
  if (!(wanted > base) || wanted > 100000 || wanted !== expected) return null;
  if (round2(Number(raw.price) || 0) !== wanted) return null;
  if (Number(b.pct) !== rule.pct || round2(Number(b.add) || 0) !== add || round2(Number(b.before) || 0) !== base || round2(Number(b.after) || 0) !== expected) return null;
  const at = Number.isFinite(Date.parse(b.at || '')) ? new Date(b.at).toISOString() : new Date(now).toISOString();
  return {
    price: wanted, floorPrice: wanted,
    floorBoost: {
      id: String(b.id), label: rule.label, pct: rule.pct, before: base, after: expected, add, cost: rule.cost,
      costLabel: rule.costLabel, payWith: rule.payWith, tokens: rule.tokens, by: lower(who.email), byName: safeText(who.name || b.byName || 'Seller', 80), at,
    },
  };
};
const marketBidClean = (live, raw, who, now) => {
  if (!live || !raw || typeof raw !== 'object') return null;
  if (String(live.status || 'live') === 'sold') return null;
  const email = lower(who && who.email);
  if (!email || !sameEmail(raw.bidderEmail, email) || sameEmail(live.sellerEmail, email)) return null;
  const id = String(raw.id || '');
  if (!storeIdOk(id)) return null;
  const tier = MARKET_BID_TIER_RULES[String(raw.tier || '')];
  if (!tier) return null;
  const base = round2(Number(raw.baseAmount !== undefined ? raw.baseAmount : raw.amount) || 0);
  const amount = round2(Number(raw.amount) || 0);
  if (!(base > 0) || base > 100000 || !(amount > 0) || amount > 100000) return null;
  const lead = marketLeadOf(live);
  const floor = marketFloorOf(live);
  if (!lead && base < floor - 1e-6) return null;
  if (lead) {
    const hi = round2(Number(lead.amount) || 0);
    if (base < hi - 0.004) return null;
    if (Math.abs(base - hi) <= 0.004 && tier.tier <= (Number(lead.tierRank) || 0)) return null;
    if (sameEmail(lead.bidderEmail, email)) return null;
  }
  const rawMethod = String(raw.feeMethod || '').toLowerCase();
  if (tier.payWith === 'money' && !['etransfer', 'stripe'].includes(rawMethod)) return null;
  if (tier.payWith === 'money' && rawMethod === 'stripe' && !/^cs_[A-Za-z0-9_]{6,200}$/.test(String(raw.stripeSessionId || ''))) return null;
  let boostOut = null;
  const rb = raw.boost && typeof raw.boost === 'object' ? raw.boost : null;
  if (rb) {
    if (tier.payWith === 'money') return null;
    const br = MARKET_BID_BOOST_RULES[String(rb.id || '')];
    if (!br || !lead) return null;
    if (br.maxBase && base >= br.maxBase) return null;
    const add = round2(base * br.pct);
    if (Number(rb.pct) !== br.pct || round2(Number(rb.add) || 0) !== add) return null;
    if (amount !== round2(base + add) || amount > 100000) return null;
    boostOut = {
      id: String(rb.id), label: br.label, pct: br.pct, add, cost: br.cost, costLabel: br.costLabel,
      payWith: br.payWith, tokens: br.tokens,
    };
  } else if (amount !== base) return null;
  const at = Number.isFinite(Date.parse(raw.at || '')) ? new Date(raw.at).toISOString() : new Date(now).toISOString();
  return {
    id, at, listingId: String(live.id || ''), bidderEmail: email, bidderName: safeText(who.name || raw.bidderName || 'Bidder', 80),
    bidderRole: storeText(raw.bidderRole, 20), amount, baseAmount: base, boost: boostOut,
    tier: String(raw.tier), tierRank: tier.tier, fee: tier.cost, feeLabel: tier.costLabel,
    feeXp: tier.payWith === 'xp' ? tier.cost : 0,
    feeSuperXp: tier.payWith === 'xp' || tier.payWith === 'money' ? 0 : tier.cost,
    feeTokens: tier.payWith === 'token' ? 1 : 0,
    feeMoney: tier.payWith === 'money' ? tier.cost : 0,
    feeMoneyBase: tier.payWith === 'money' ? tier.base : 0,
    feeMoneyGst: tier.payWith === 'money' ? tier.gst : 0,
    feeMethod: tier.payWith === 'money' ? rawMethod : '',
    stripeSessionId: tier.payWith === 'money' && rawMethod === 'stripe' ? String(raw.stripeSessionId || '') : '',
    feePayment: tier.payWith === 'money' ? {
      method: rawMethod, amount: tier.cost, base: tier.base, gst: tier.gst, currency: 'CAD',
      status: rawMethod === 'stripe' ? 'paid' : 'recorded', at,
      ...(rawMethod === 'stripe' ? { stripeSessionId: String(raw.stripeSessionId || '') } : {}),
    } : null,
    bidderRewardXp: tier.rewardXp, bidderRewardSuperXp: tier.rewardSuperXp,
    tigerProfitXp: tier.profitXp, tigerProfitSuperXp: tier.profitSuperXp, tigerProfitMoney: tier.profitMoney,
    xpKind: storeText(raw.xpKind, 20), xpPartnerId: storeText(raw.xpPartnerId, 80), xpCrew: storeText(raw.xpCrew, 80),
    status: 'leading', ...(raw.extendedClock ? { extendedClock: true } : {}),
  };
};
const marketSettleClean = (live, inc, who, now, office = false) => {
  if (!live || !inc || typeof inc !== 'object') return null;
  if (String(live.status || 'live') === 'sold' || String(inc.status || '') !== 'sold') return null;
  const email = lower(who && who.email);
  if (!email) return null;
  const seller = sameEmail(live.sellerEmail, email);
  const nowIso = new Date(now).toISOString();
  const bids = listOf(live.bids).filter(Boolean);
  const lead = marketLeadOf(live);
  if (lead) {
    if (!(seller || office)) return null;
    if (!sameEmail(inc.buyerEmail, lead.bidderEmail)) return null;
    const price = round2(Number(lead.amount) || 0);
    if (!(price > 0) || price > 100000) return null;
    if (round2(Number(inc.salePrice) || 0) !== price || String(inc.winningBidId || '') !== String(lead.id || '')) return null;
    const fee = round2(Number(inc.fee) || 0);
    const net = round2(Number(inc.net) || 0);
    const fee5 = round2(price * 0.05), fee3 = round2(price * 0.03);
    if (!(fee === fee5 || fee === fee3) || net !== round2(price - fee)) return null;
    const soldAt = Number.isFinite(Date.parse(inc.soldAt || '')) ? new Date(inc.soldAt).toISOString() : nowIso;
    return {
      status: 'sold', soldAt, saleType: 'auction', buyerEmail: lower(lead.bidderEmail),
      buyerName: safeText(lead.bidderName || inc.buyerName || 'Bidder', 80), salePrice: price, buyerPays: price,
      xpDiscount: 0, xpCovered: 0, xpSpent: 0, xpSpentBy: '', xpSpendId: '', xpPct: 0, xpSuperUpgrade: false,
      superTokens: 0, superXpSpent: 0, superUpgradeId: '', fee, net, winningBidId: String(lead.id || ''),
      winningTier: String(lead.tier || ''), bidCount: bids.length, sellerPremium: Boolean(inc.sellerPremium),
      buyerXpEarned: Math.max(0, Number(inc.buyerXpEarned) || 0), buyerXpEarnId: storeText(inc.buyerXpEarnId, 80),
      sellerXpEarned: Math.max(0, Number(inc.sellerXpEarned) || 0), sellerXpEarnId: storeText(inc.sellerXpEarnId, 80),
    };
  }
  if (seller) return null;
  if (!sameEmail(inc.buyerEmail, email)) return null;
  const price = round2(Number(live.price) || 0);
  if (!(price > 0) || price > 100000) return null;
  const fee = round2(Number(inc.fee) || 0);
  const net = round2(Number(inc.net) || 0);
  const buyerPaysRaw = inc.buyerPays === undefined ? price : round2(Number(inc.buyerPays) || 0);
  const buyerPays = Math.min(price, Math.max(0, buyerPaysRaw));
  const discount = round2(price - buyerPays);
  const fee5 = round2(price * 0.05), fee3 = round2(price * 0.03);
  const okFee = fee === 0 ? discount >= 0 && discount <= price : ((fee === fee5 || fee === fee3) && discount === 0);
  if (!okFee || net !== round2(price - fee)) return null;
  return {
    status: 'sold', soldAt: nowIso, saleType: 'buy-now', buyerEmail: email,
    buyerName: safeText(who.name || inc.buyerName || 'Customer', 80), salePrice: price, buyerPays,
    xpDiscount: discount, xpCovered: discount, xpSpent: Math.max(0, Number(inc.xpSpent) || 0), xpSpentBy: storeText(inc.xpSpentBy, 80),
    xpSpendId: storeText(inc.xpSpendId, 80), xpPct: Math.max(0, Number(inc.xpPct) || 0), xpSuperUpgrade: Boolean(inc.xpSuperUpgrade),
    superTokens: Math.max(0, Number(inc.superTokens) || 0), superXpSpent: Math.max(0, Number(inc.superXpSpent) || 0), superUpgradeId: storeText(inc.superUpgradeId, 80),
    fee, net, sellerPremium: Boolean(inc.sellerPremium), bidCount: bids.length,
    buyerXpEarned: Math.max(0, Number(inc.buyerXpEarned) || 0), buyerXpEarnId: storeText(inc.buyerXpEarnId, 80),
    sellerXpEarned: Math.max(0, Number(inc.sellerXpEarned) || 0), sellerXpEarnId: storeText(inc.sellerXpEarnId, 80),
  };
};

/* ---------- Tiger Market live auction chat and sale/delivery contract ----------
   A live auction carries a chat thread. Messages are short, tied to the signed-in
   author and kept on the listing so every account and the office see the same
   thread. Once an item is sold, only the buyer, seller and office can see the
   delivery record: both names and addresses, the chosen handover or Canada Post
   option, the TBD shipping price, and each party's own typed signature. */
const MARKET_DELIVERY_RULES = {
  pickup: { label: 'Pickup in person', priceLabel: 'No shipping charge' },
  dropoff: { label: 'Drop off in person', priceLabel: 'No shipping charge' },
  cp_regular: { label: 'Canada Post Regular Parcel', priceLabel: 'TBD via Canada Post' },
  cp_xpress: { label: 'Canada Post Xpresspost', priceLabel: 'TBD via Canada Post' },
};
const MARKET_DELIVERY_AGREEMENT = 'TSM-BSD-2026-12';
const marketDeliveryRule = (id) => MARKET_DELIVERY_RULES[String(id || '')] || null;
const marketDeliveryParty = (raw, fallbackName = '') => {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    name: safeText(p.name || fallbackName, 80),
    address: safeText(p.address, 160),
    city: safeText(p.city, 80),
    province: safeText(p.province || 'Alberta', 40) || 'Alberta',
    postal: safeText(p.postal, 20).toUpperCase(),
    phone: safeText(p.phone, 40),
  };
};
const marketDeliveryPartyReady = (p, needPostal) => Boolean(
  p && p.name.length >= 2 && p.address.length >= 4 && p.city.length >= 2
  && (!needPostal || /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(String(p.postal || ''))),
);
const marketDeliveryReady = (delivery) => {
  const rule = marketDeliveryRule(delivery && delivery.method);
  if (!rule) return false;
  const needPostal = String(delivery.method).startsWith('cp_');
  return marketDeliveryPartyReady(delivery.seller, needPostal) && marketDeliveryPartyReady(delivery.buyer, needPostal);
};
const marketDeliveryView = (listing) => {
  const d = listing && listing.delivery && typeof listing.delivery === 'object' && !Array.isArray(listing.delivery) ? listing.delivery : null;
  if (!d) return null;
  const rule = marketDeliveryRule(d.method);
  const cleanSig = (sig) => {
    if (!sig || typeof sig !== 'object' || !safeText(sig.name, 80)) return null;
    return {
      name: safeText(sig.name, 80),
      at: storeText(sig.at, 40) || '',
      agreement: MARKET_DELIVERY_AGREEMENT,
    };
  };
  return {
    method: rule ? String(d.method) : '',
    methodLabel: rule ? rule.label : '',
    priceLabel: rule ? rule.priceLabel : 'Choose a delivery option',
    shippingCost: null,
    seller: marketDeliveryParty(d.seller, listing.sellerName || ''),
    buyer: marketDeliveryParty(d.buyer, listing.buyerName || ''),
    buyerSigned: cleanSig(d.buyerSigned),
    sellerSigned: cleanSig(d.sellerSigned),
    updatedAt: storeText(d.updatedAt, 40) || '',
    updatedBy: storeText(d.updatedBy, 120) || '',
  };
};
const marketDeliveryMerge = (live, incoming, who, now, office = false) => {
  if (!live || String(live.status || 'live') !== 'sold') return marketDeliveryView(live);
  const email = lower(who && who.email);
  const isSeller = sameEmail(live.sellerEmail, email);
  const isBuyer = sameEmail(live.buyerEmail, email);
  if (!isSeller && !isBuyer && !office) return marketDeliveryView(live);
  const hasExisting = Boolean(live.delivery && typeof live.delivery === 'object');
  const hasIncoming = Boolean(incoming && typeof incoming === 'object' && !Array.isArray(incoming));
  if (!hasExisting && !hasIncoming) return null;
  const nowIso = new Date(now).toISOString();
  const existing = marketDeliveryView(live) || {
    method: '', methodLabel: '', priceLabel: 'Choose a delivery option', shippingCost: null,
    seller: marketDeliveryParty(null, live.sellerName || ''), buyer: marketDeliveryParty(null, live.buyerName || ''),
    buyerSigned: null, sellerSigned: null, updatedAt: '', updatedBy: '',
  };
  const inc = hasIncoming ? incoming : {};
  const out = cloneJson(existing);
  if (inc.method !== undefined) {
    const rule = marketDeliveryRule(inc.method);
    if (rule) {
      out.method = String(inc.method);
      out.methodLabel = rule.label;
      out.priceLabel = rule.priceLabel;
    }
  }
  if (inc.seller && typeof inc.seller === 'object' && (isSeller || office)) out.seller = marketDeliveryParty(inc.seller, live.sellerName || '');
  if (inc.buyer && typeof inc.buyer === 'object' && (isBuyer || office)) out.buyer = marketDeliveryParty(inc.buyer, live.buyerName || '');
  out.shippingCost = null;
  const materialChanged = JSON.stringify(existing.method) !== JSON.stringify(out.method)
    || JSON.stringify(existing.seller) !== JSON.stringify(out.seller)
    || JSON.stringify(existing.buyer) !== JSON.stringify(out.buyer);
  const prevBuyerSig = existing.buyerSigned;
  const prevSellerSig = existing.sellerSigned;
  if (materialChanged) {
    out.buyerSigned = null;
    out.sellerSigned = null;
  }
  const acceptSig = (rawSig, prevSig, allow) => {
    if (!allow || !rawSig || typeof rawSig !== 'object' || !marketDeliveryReady(out)) return null;
    const name = safeText(rawSig.name, 80);
    if (name.length < 2) return null;
    const incomingAt = storeText(rawSig.at, 40);
    /* A stale copy of the signature the office already holds is not a new
       signing. Only a fresh signature can sign or re-sign the contract. */
    if (prevSig && prevSig.name === name && (!incomingAt || incomingAt === prevSig.at)) return null;
    return { name, at: nowIso, agreement: MARKET_DELIVERY_AGREEMENT };
  };
  const newBuyerSig = acceptSig(inc.buyerSigned, prevBuyerSig, isBuyer);
  if (newBuyerSig) out.buyerSigned = newBuyerSig;
  const newSellerSig = acceptSig(inc.sellerSigned, prevSellerSig, isSeller);
  if (newSellerSig) out.sellerSigned = newSellerSig;
  if (materialChanged || newBuyerSig || newSellerSig) {
    out.updatedAt = nowIso;
    out.updatedBy = safeText((who && (who.name || who.email)) || 'Member', 120);
  }
  return (out.method || out.seller.name || out.seller.address || out.buyer.name || out.buyer.address || out.buyerSigned || out.sellerSigned) ? out : null;
};
const marketChatCleanList = (rows) => listOf(rows).filter((r) => r && typeof r === 'object' && r.id && safeText(r.text, 500)).map((r) => ({
  id: safeId(r.id, 'MC'),
  byEmail: lower(r.byEmail),
  byName: safeText(r.byName || 'Member', 60) || 'Member',
  byRole: ['seller', 'buyer', 'office', 'member'].includes(String(r.byRole || '')) ? String(r.byRole) : 'member',
  at: storeText(r.at, 40),
  text: safeText(r.text, 500),
})).filter((r) => r.text.length >= 1);
const marketChatRoleFor = (live, who) => {
  if (sameEmail(live.sellerEmail, who && who.email)) return 'seller';
  if (sameEmail(live.buyerEmail, who && who.email)) return 'buyer';
  if (['admin', 'sales'].includes(lower(who && who.role))) return 'office';
  return 'member';
};
const marketChatMerge = (live, incoming, who, now, allow = true) => {
  const existing = marketChatCleanList(live && live.chat).slice(-200);
  const email = lower(who && who.email);
  if (!email || !allow || String((live && live.status) || 'live') === 'sold') return existing;
  const seen = new Set(existing.map((m) => m.id));
  const out = existing.slice();
  for (const raw of listOf(incoming)) {
    if (!raw || typeof raw !== 'object' || out.length >= 200) continue;
    const text = safeText(raw.text, 500);
    if (text.length < 1) continue;
    const id = safeId(raw.id, 'MC');
    if (seen.has(id)) continue;
    if (raw.byEmail && !sameEmail(raw.byEmail, email)) continue;
    out.push({
      id, byEmail: email, byName: safeText(who.name || raw.byName || 'Member', 60) || 'Member',
      byRole: marketChatRoleFor(live, who), at: new Date(now).toISOString(), text,
    });
    seen.add(id);
  }
  return out;
};

/* Only a sale by the caller, a question from the caller, or an answer from the
   seller is applied. Everything else in a stale browser copy is ignored, so a
   customer can never rewrite somebody else's listing or its money. */
const applyListingAction = (server, incoming, who) => {
  const email = lower(who.email);
  const mine = sameEmail(server.sellerEmail, email);
  if (!incoming || typeof incoming !== 'object') return;
  const wasLive = server.status !== 'sold';
  const nowMs = Date.now();
  if (wasLive && mine && incoming.stock !== undefined) {
    const wanted = storeMarketStock(incoming.stock);
    const current = server.stock === undefined ? null : server.stock;
    if (wanted.ok && wanted.value !== current) {
      server.stock = wanted.value;
      server.stockUpdatedAt = new Date(nowMs).toISOString();
      server.stockUpdatedBy = safeText(who.name || who.email || 'Seller', 80);
    }
  }
  if (wasLive && mine) {
    const boost = marketBoostClean(server, incoming, who, nowMs);
    if (boost) Object.assign(server, boost);
  } else if (wasLive) {
    const liveBids = listOf(server.bids).filter(Boolean);
    let bidsChanged = false;
    const nextBids = liveBids.map(cloneJson);
    for (const raw of listOf(incoming.bids)) {
      if (!raw || !raw.id || !sameEmail(raw.bidderEmail, email)) continue;
      if (liveBids.some((b) => b && String(b.id) === String(raw.id)) || nextBids.some((b) => String(b.id) === String(raw.id))) continue;
      const cleanBid = marketBidClean(server, raw, who, nowMs);
      if (!cleanBid) continue;
      nextBids.push(cleanBid);
      bidsChanged = true;
    }
    if (bidsChanged) {
      const lead = marketLeadOf({ bids: nextBids });
      server.bids = nextBids.map((b) => ({ ...b, status: lead && String(b.id) === String(lead.id) ? 'leading' : 'outbid' }));
      server.bidCount = nextBids.length;
      if (lead) {
        server.lastBidAt = lead.at || new Date(nowMs).toISOString();
        server.highestBid = round2(Number(lead.amount) || 0);
      }
      const incEnd = Date.parse(incoming.auctionEndsAt || '');
      const liveEnd = Date.parse(server.auctionEndsAt || '');
      if (Number.isFinite(incEnd) && incEnd > (Number.isFinite(liveEnd) ? liveEnd : 0) && incEnd > nowMs && incEnd <= nowMs + 48 * 3600 * 1000) {
        server.auctionEndsAt = new Date(incEnd).toISOString();
      }
    }
  }
  const settle = wasLive ? marketSettleClean(server, incoming, who, nowMs, false) : null;
  if (settle) {
    Object.assign(server, settle);
    if (Array.isArray(server.bids)) {
      server.bids = server.bids.map((b) => (b ? { ...b, status: String(b.id) === String(server.winningBidId) ? 'won' : (b.status === 'won' ? 'outbid' : b.status) } : b));
    }
  }
  if (wasLive && incoming.chat !== undefined) {
    const mergedChat = marketChatMerge(server, incoming.chat, who, nowMs, true);
    if (mergedChat.length || Array.isArray(server.chat)) server.chat = mergedChat;
  }
  if (wasLive) {
    const serverQuestions = listOf(server.questions);
    const incomingQuestions = listOf(incoming.questions);
    const known = new Set(serverQuestions.map((q) => q?.id));
    let added = 0;
    incomingQuestions.forEach((q) => {
      if (!q || known.has(q.id)) return;
      if (serverQuestions.length + added >= 100) return;
      if (mine || added >= 5) return;
      const clean = cleanQuestion(q, who);
      if (!clean) return;
      serverQuestions.push(clean);
      known.add(clean.id);
      added += 1;
    });
    if (mine) {
      incomingQuestions.forEach((q) => {
        const target = serverQuestions.find((x) => x.id === q?.id);
        if (!target) return;
        const reply = safeText(q.reply, 400);
        if (reply.length < 2 || reply === String(target.reply || '')) return;
        target.reply = reply;
        target.replyAt = new Date().toISOString();
      });
    }
    if (serverQuestions.length) server.questions = serverQuestions;
  }
  if (incoming.delivery !== undefined) {
    const delivery = marketDeliveryMerge(server, incoming.delivery, who, nowMs, false);
    if (delivery) server.delivery = delivery;
  }
};

const mergeCustomerMarket = (workspace, incoming, who) => {
  const serverMarket = workspace.market && typeof workspace.market === 'object' ? workspace.market : {};
  const serverList = listOf(serverMarket.listings);
  const incomingList = listOf(incoming?.listings);
  if (!incomingList.length && serverList.length) return { ok: false, error: 'A listing cannot be cleared from here.' };
  const email = lower(who.email);
  const byId = new Map(serverList.map((l) => [l?.id, l]));
  const incomingIds = new Set(incomingList.map((l) => l?.id));
  const next = serverList.filter((l) => !(sameEmail(l.sellerEmail, email) && !incomingIds.has(l.id)));
  for (const listing of serverList) {
    if (incomingIds.has(listing.id) || !sameEmail(listing.sellerEmail, email)) continue;
    if (listing.status === 'sold') return { ok: false, error: 'A sold sale stays on the books.' };
  }
  for (const raw of incomingList) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'That listing is not readable.' };
    const known = byId.get(raw.id);
    if (known) {
      applyListingAction(known, raw, who);
      continue;
    }
    const clean = cleanNewListing(raw, who);
    if (!clean.ok) return clean;
    if (next.some((l) => l.id === clean.listing.id)) return { ok: false, error: 'That listing already exists.' };
    next.unshift(clean.listing);
  }
  return { ok: true, market: { ...serverMarket, listings: next } };
};

/* Tool Delivery role merge: the office copy plus this account's own requests,
   own driver application and (for an approved driver) jobs taken on the desk.
   Office approval fields and money fields stay on the office copy. */
const mergeToolDeliveryRole = (liveTl, incTl, who, cid) => {
  if (!incTl || typeof incTl !== 'object') return liveTl;
  const live = liveTl && typeof liveTl === 'object' ? liveTl : { applications: [], requests: [], documents: [], counters: {} };
  const out = {
    applications: listOf(live.applications).map(cloneJson),
    requests: listOf(live.requests).map(cloneJson),
    documents: listOf(live.documents).map(cloneJson),
    counters: { ...(live.counters && typeof live.counters === 'object' ? live.counters : {}) },
    driverViewId: '',
  };
  const email = lower(who && who.email);
  if (!email && !cid) return live;
  const activeDriver = tdActiveDriverFor(live, who);
  let changed = false;

  /* Applications: only the caller's own application can be added. The caller
     may update their own screening details and sign the driver agreement, but
     never set their own status, office signature or decline note. */
  const appDirty = [];
  const appFields = ['name', 'company', 'phone', 'city', 'licenceClass', 'licenceNumber', 'licenceExpiry', 'vehicle', 'plate', 'plateClass', 'cityLicence', 'insurer', 'liability', 'autoExpiry', 'cargoPolicy', 'cargoAmount', 'cargoExpiry', 'wcbClearance', 'wcbDate', 'crcDate', 'crcResult', 'crcRef', 'crcFile', 'abstractDate', 'abstractDemerits', 'abstractSuspensions', 'abstractConvictions', 'abstractRef', 'abstractFile', 'lift75', 'liftCapacity', 'consent', 'ownVehicle', 'noHumans', 'truth'];
  for (const raw of listOf(incTl.applications)) {
    if (!raw || !raw.id) continue;
    const id = safeId(raw.id, 'TDD');
    const liveRow = out.applications.find((a) => a && String(a.id) === String(raw.id));
    if (!liveRow) {
      if (!sameEmail(raw.email, email)) continue;
      const clean = cloneJson(raw);
      clean.id = id;
      clean.email = email;
      clean.status = 'Screening';
      clean.agreement = null;
      clean.officeSignature = null;
      clean.declineNote = '';
      clean.docId = '';
      clean.at = clean.at || new Date().toISOString();
      out.applications.unshift(clean);
      changed = true;
      continue;
    }
    if (!sameEmail(liveRow.email, email)) continue;
    if (JSON.stringify(raw) === JSON.stringify(liveRow)) continue;
    const merged = cloneJson(liveRow);
    for (const key of appFields) {
      if (raw[key] !== undefined && JSON.stringify(raw[key]) !== JSON.stringify(liveRow[key])) merged[key] = cloneJson(raw[key]);
    }
    if (raw.agreement && typeof raw.agreement === 'object' && raw.agreement.driverSignedAt && !(liveRow.agreement && liveRow.agreement.driverSignedAt)) {
      merged.agreement = {
        driverSignedName: safeText(raw.agreement.driverSignedName || liveRow.name, 120),
        driverSignedAt: safeText(raw.agreement.driverSignedAt, 40) || new Date().toISOString(),
        version: safeText(raw.agreement.version, 40),
        role: String(raw.agreement.role || 'driver'),
      };
      if (['Screening', 'Awaiting office'].includes(String(liveRow.status || 'Screening'))) merged.status = 'Awaiting office';
    }
    if (JSON.stringify(merged) !== JSON.stringify(liveRow)) {
      out.applications = out.applications.map((a) => (a && String(a.id) === String(raw.id) ? merged : a));
      changed = true;
    }
  }
  void appDirty;

  /* Requests: add the caller's new request; update jobs assigned to the active
     driver (accept, pickup/drop-off, check-ins, trip) or the requester's own
     buyer signatures. The office copy keeps rate, driver assignment and payout
     fields unless the active driver takes an open job or signs a stage. */
  for (const raw of listOf(incTl.requests)) {
    if (!raw || !raw.id) continue;
    const id = String(raw.id);
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) continue;
    const liveRow = out.requests.find((r) => r && String(r.id) === id);
    if (!liveRow) {
      if (!tdRequestOwnedBy(raw, who, cid)) continue;
      const clean = cloneJson(raw);
      clean.id = id;
      clean.requestedByEmail = email || lower(clean.requestedByEmail);
      clean.email = email || lower(clean.email);
      clean.contactEmail = clean.contactEmail || clean.email;
      if (cid) clean.contractorId = cid;
      clean.driverId = null;
      clean.driverName = '';
      clean.status = 'Open';
      clean.payoutStatus = 'Pending';
      clean.kmStatus = 'pending';
      clean.kmApprovedBy = '';
      clean.kmApprovedAt = '';
      clean.kmConfirmedByRole = '';
      clean.kmChanged = false;
      if (clean.flat === true) {
        clean.kmStatus = 'accepted';
        clean.kmApprovedBy = 'Same-city flat rate';
        clean.kmApprovedAt = clean.at || new Date().toISOString();
        clean.rate = tdFlatRateClean(clean.rate, clean.flatRate);
        clean.customerTotal = Number(clean.rate.customerTotal) || 105;
      }
      clean.pickup = { ...(clean.pickup && typeof clean.pickup === 'object' ? clean.pickup : {}), buyerSignedAt: '', buyerSignedName: '', driverSignedAt: '', driverSignedName: '' };
      clean.dropoff = { ...(clean.dropoff && typeof clean.dropoff === 'object' ? clean.dropoff : {}), buyerSignedAt: '', buyerSignedName: '', driverSignedAt: '', driverSignedName: '', driverNote: '', buyerCondition: '', buyerNote: '' };
      clean.checkIns = [];
      clean.checkinOverrides = [];
      clean.trip = null;
      clean.tripHistory = [];
      clean.route = clean.route && typeof clean.route === 'object' ? clean.route : null;
      clean.routeStatus = clean.route ? 'saved' : (clean.routeStatus || 'pending');
      clean.at = clean.at || new Date().toISOString();
      if (out.requests.length >= 400) continue;
      out.requests.unshift(clean);
      changed = true;
      continue;
    }
    if (JSON.stringify(raw) === JSON.stringify(liveRow)) continue;
    const own = tdRequestOwnedBy(liveRow, who, cid);
    const assignedDriver = Boolean(activeDriver && liveRow.driverId && String(liveRow.driverId) === String(activeDriver.id));
    const openForDriver = Boolean(activeDriver && tdOpenRequestForDriver(liveRow));
    if (!own && !assignedDriver && !openForDriver) continue;
    let merged = cloneJson(liveRow);
    if (assignedDriver || openForDriver) {
      for (const key of ['driverId', 'driverName', 'pickup', 'dropoff', 'route', 'routeStatus', 'status', 'kmStatus', 'kmApprovedBy', 'kmApprovedAt', 'kmConfirmedByRole', 'kmChanged', 'kmRequested', 'distanceKm', 'rate', 'checkIns', 'checkinOverrides', 'trip', 'tripHistory', 'tracking', 'driverTracking', 'progress', 'jobDocId']) {
        if (raw[key] !== undefined && JSON.stringify(raw[key]) !== JSON.stringify(liveRow[key])) merged[key] = cloneJson(raw[key]);
      }
      if (liveRow.flat === true && liveRow.rate) merged.rate = cloneJson(liveRow.rate);
      if (merged.driverId && !assignedDriver) {
        if (!activeDriver || String(merged.driverId) !== String(activeDriver.id)) {
          merged.driverId = liveRow.driverId;
          merged.driverName = liveRow.driverName;
        } else merged.driverName = activeDriver.name;
      }
      if (liveRow.status === 'Cancelled' || (liveRow.status === 'Completed' && !assignedDriver)) merged.status = liveRow.status;
    } else {
      /* Requester side: buyer terms, buyer signatures, cancel while no driver
         has the job, and route updates before pickup. */
      if (raw.buyerTerms && JSON.stringify(raw.buyerTerms) !== JSON.stringify(liveRow.buyerTerms)) merged.buyerTerms = cloneJson(raw.buyerTerms);
      for (const sideKey of ['pickup', 'dropoff']) {
        const side = raw[sideKey] && typeof raw[sideKey] === 'object' ? raw[sideKey] : null;
        if (!side) continue;
        const cur = merged[sideKey] && typeof merged[sideKey] === 'object' ? { ...merged[sideKey] } : {};
        for (const f of ['buyerSignedAt', 'buyerSignedName', 'buyerCondition', 'buyerNote']) {
          if (side[f] !== undefined && JSON.stringify(side[f]) !== JSON.stringify((liveRow[sideKey] || {})[f])) cur[f] = cloneJson(side[f]);
        }
        merged[sideKey] = cur;
      }
      if (String(raw.status) === 'Cancelled' && !liveRow.driverId && !['Completed', 'Cancelled'].includes(String(liveRow.status || ''))) merged.status = 'Cancelled';
      if (raw.route && typeof raw.route === 'object' && JSON.stringify(raw.route) !== JSON.stringify(liveRow.route) && !liveRow.driverId) {
        merged.route = cloneJson(raw.route);
        merged.routeStatus = 'saved';
      }
      if (raw.buyerDocId && !liveRow.buyerDocId) merged.buyerDocId = safeText(raw.buyerDocId, 80);
      merged.driverId = liveRow.driverId;
      merged.driverName = liveRow.driverName;
      merged.rate = liveRow.rate;
      merged.payoutStatus = liveRow.payoutStatus;
      merged.status = liveRow.status === 'Cancelled' ? liveRow.status : merged.status;
    }
    if (JSON.stringify(merged) !== JSON.stringify(liveRow)) {
      out.requests = out.requests.map((r) => (r && String(r.id) === id ? merged : r));
      changed = true;
    }
  }

  /* Contract documents tied to the caller's requests or application. */
  const reqIds = new Set(out.requests.map((r) => String(r.id || '')));
  const appIds = new Set(out.applications.filter((a) => sameEmail(a.email, email)).map((a) => String(a.id || '')));
  const docIds = new Set(out.documents.map((d) => String((d && d.id) || '')));
  for (const raw of listOf(incTl.documents)) {
    if (!raw || !raw.id || docIds.has(String(raw.id))) continue;
    const tied = (raw.refId && (reqIds.has(String(raw.refId)) || appIds.has(String(raw.refId))))
      || (raw.requestId && reqIds.has(String(raw.requestId)))
      || (raw.appId && appIds.has(String(raw.appId)))
      || (raw.applicationId && appIds.has(String(raw.applicationId)));
    if (!tied) continue;
    out.documents.unshift(cloneJson(raw));
    docIds.add(String(raw.id));
    changed = true;
  }
  if (out.documents.length > 240) out.documents = out.documents.slice(0, 240);
  return changed ? out : live;
};
const tdFlatRateClean = (rate, flatRate) => ({
  flat: true,
  baseFare: 100,
  gstRate: 0.05,
  gst: 5,
  customerTotal: 105,
  tigerFee: 20,
  tigerKeeps: 20,
  driverPay: 80,
  driverGets: 80,
  cityKey: safeText(rate && rate.cityKey, 40) || 'calgary',
  cityName: safeText(rate && rate.cityName, 60) || 'Calgary',
  ratePerKm: 0,
  distanceKm: 0,
  distanceCharge: 0,
  pickupFee: 0,
  dropoffFee: 0,
  driverFees: 0,
  tigerDistanceFee: 0,
  tigerLabourFee: 0,
  tigerFeeFull: 20,
  premiumDiscount: 0,
  premium: false,
  authority: 'Same-city flat Tool Delivery rate',
  capType: 'Flat rate $100 + GST $5 = $105',
  ...(flatRate && typeof flatRate === 'object' ? { flatRate: cloneJson(flatRate) } : {}),
});

/* TIGERS PAW-N role merge: own submissions and layaways, plus the shop item
   status that moves with a buy or layaway. Offers, funding and loan statuses
   stay on the office copy. */
const mergePawnsRole = (liveP, incP, who) => {
  if (!incP || typeof incP !== 'object') return liveP;
  const live = liveP && typeof liveP === 'object' && !Array.isArray(liveP) ? liveP : {};
  const email = lower(who && who.email);
  if (!email) return live;
  let liveSubs = listOf(live.submissions).map(cloneJson);
  let liveLays = listOf(live.layaways).map(cloneJson);
  const liveShop = listOf(live.shop).map(cloneJson);
  let changed = false;

  for (const raw of listOf(incP.submissions)) {
    if (!raw || !raw.id) continue;
    const id = String(raw.id);
    const liveRow = liveSubs.find((s) => s && String(s.id) === id);
    if (!liveRow) {
      if (!sameEmail(raw.sellerEmail, email)) continue;
      const clean = cloneJson(raw);
      clean.id = safeId(raw.id, 'TP');
      clean.sellerEmail = email;
      clean.adminStatus = 'pending';
      clean.at = clean.at || new Date().toISOString();
      delete clean.contract;
      delete clean.docId;
      liveSubs.unshift(clean);
      changed = true;
      continue;
    }
    if (!sameEmail(liveRow.sellerEmail, email)) continue;
    if (JSON.stringify(raw) === JSON.stringify(liveRow)) continue;
    const merged = cloneJson(liveRow);
    const lc = liveRow.contract && typeof liveRow.contract === 'object' ? liveRow.contract : null;
    const rc = raw.contract && typeof raw.contract === 'object' ? raw.contract : null;
    if (lc && rc) {
      const statusAllowed = (from, to) => (from === 'sent' && ['declined', 'signed'].includes(to)) || (from === 'signed' && to === 'in_transit') || from === to;
      if (rc.status && rc.status !== lc.status && statusAllowed(String(lc.status || ''), String(rc.status || ''))) merged.contract.status = rc.status;
      for (const key of ['acceptedAt', 'signedAt', 'declinedAt', 'termsVersion', 'signature', 'deliveryMethod', 'sellerCity', 'flatDelivery', 'toolDelivery']) {
        if (rc[key] !== undefined && JSON.stringify(rc[key]) !== JSON.stringify(lc[key])) merged.contract[key] = cloneJson(rc[key]);
      }
      if (rc.shipping && typeof rc.shipping === 'object' && ['signed', 'in_transit'].includes(String(lc.status || ''))) merged.contract.shipping = cloneJson(rc.shipping);
    }
    if (JSON.stringify(merged) !== JSON.stringify(liveRow)) {
      liveSubs = liveSubs.map((s) => (s && String(s.id) === id ? merged : s));
      changed = true;
    }
  }

  for (const raw of listOf(incP.layaways)) {
    if (!raw || !raw.id) continue;
    const id = String(raw.id);
    const liveRow = liveLays.find((l) => l && String(l.id) === id);
    if (!liveRow) {
      if (!sameEmail(raw.buyerEmail, email)) continue;
      const item = liveShop.find((s) => s && String(s.id) === String(raw.itemId));
      if (!item || String(item.status || 'available') !== 'available') continue;
      const clean = cloneJson(raw);
      clean.id = safeId(raw.id, 'TPL');
      clean.buyerEmail = email;
      clean.status = 'active';
      clean.at = clean.at || new Date().toISOString();
      clean.payments = [{ kind: 'deposit', amount: round2(Number(clean.down) || 0), at: clean.at }];
      liveLays.unshift(clean);
      changed = true;
      continue;
    }
    if (!sameEmail(liveRow.buyerEmail, email)) continue;
    if (JSON.stringify(raw) === JSON.stringify(liveRow)) continue;
    const merged = cloneJson(liveRow);
    if (String(liveRow.status) === 'active' && ['paid', 'cancelled'].includes(String(raw.status))) {
      merged.status = raw.status;
      if (raw.status === 'paid') {
        merged.paidAt = new Date().toISOString();
        merged.payments = listOf(liveRow.payments).concat([{ kind: 'balance', amount: round2(Number(liveRow.balance) || 0), at: merged.paidAt }]);
      } else merged.cancelledAt = new Date().toISOString();
    }
    if (JSON.stringify(merged) !== JSON.stringify(liveRow)) {
      liveLays = liveLays.map((l) => (l && String(l.id) === id ? merged : l));
      changed = true;
    }
  }

  /* Shop status moves only for the item the caller bought, is holding on
     layaway, or paid off. Price and description stay on the office shelf. */
  let nextShop = liveShop;
  for (const raw of listOf(incP.shop)) {
    if (!raw || !raw.id) continue;
    const liveItem = liveShop.find((s) => s && String(s.id) === String(raw.id));
    if (!liveItem) continue;
    if (JSON.stringify(raw) === JSON.stringify(liveItem)) continue;
    const myLay = liveLays.find((l) => l && String(l.itemId) === String(raw.id) && sameEmail(l.buyerEmail, email));
    const allowed = Boolean(
      (myLay && (['layaway', 'sold', 'available'].includes(String(raw.status)) || String(raw.layawayId || '') === String(myLay.id)))
      || (sameEmail(liveItem.buyerEmail, email) && String(liveItem.status) === 'sold')
      || (String(liveItem.status || 'available') === 'available' && String(raw.status) === 'sold' && sameEmail(raw.buyerEmail, email))
    );
    if (!allowed) continue;
    const merged = cloneJson(liveItem);
    for (const key of ['status', 'soldAt', 'buyerEmail', 'buyerName', 'salePrice', 'saleType', 'layawayId']) {
      if (raw[key] !== undefined) merged[key] = cloneJson(raw[key]);
    }
    if (sameEmail(raw.buyerEmail, email)) merged.buyerEmail = email;
    if (String(merged.status) === 'sold' && String(liveItem.status || 'available') === 'available') merged.soldAt = merged.soldAt || new Date().toISOString();
    if (String(merged.status) === 'available') { merged.buyerEmail = ''; merged.buyerName = ''; }
    if (JSON.stringify(merged) !== JSON.stringify(liveItem)) changed = true;
    nextShop = nextShop.map((s) => (s && String(s.id) === String(raw.id) ? merged : s));
  }
  if (!changed) return live;
  const seq = live.seq && typeof live.seq === 'object' ? { ...live.seq } : {};
  const incSeq = incP.seq && typeof incP.seq === 'object' ? incP.seq : {};
  for (const key of ['submission', 'contract', 'layaway', 'shop']) {
    seq[key] = Math.max(Number(seq[key]) || 0, Number(incSeq[key]) || 0);
  }
  return { ...live, submissions: liveSubs, layaways: liveLays, shop: nextShop, seq, seeded: true };
};

/* Tiger Store role merge for a customer: own orders, carts, gift cards and
   saved addresses, plus the shelf stock that drops when an own order is added.
   Ads and ad payments are handled by the caller beside this merge. */
const mergeTigerStoreCustomer = (liveTs, incTs, who, record) => {
  if (!incTs || typeof incTs !== 'object') return liveTs;
  const live = liveTs && typeof liveTs === 'object' ? liveTs : {};
  const email = lower(who && who.email);
  if (!email) return live;
  const rid = String((record && record.id) || '');
  const ownOrder = (o) => Boolean(o && (sameEmail(o.buyerEmail, email) || (rid && String(o.buyerId || '') === rid)));
  const ownGift = (g) => Boolean(g && (sameEmail(g.buyerEmail, email) || sameEmail(g.recipientEmail, email)));
  const liveOrders = listOf(live.orders);
  const knownIds = new Set(liveOrders.map((o) => String((o && o.id) || '')));
  const addedOrders = [];
  for (const raw of listOf(incTs.orders)) {
    if (!raw || !raw.id || knownIds.has(String(raw.id)) || !sameEmail(raw.buyerEmail, email)) continue;
    const clean = cloneJson(raw);
    clean.id = safeId(raw.id, 'TSO');
    clean.buyerEmail = email;
    clean.buyerRole = 'customer';
    if (rid) clean.buyerId = rid;
    clean.qty = Math.max(1, Math.min(20, Math.round(Number(clean.qty) || 1)));
    clean.amountDue = Math.max(0, round2(Number(clean.amountDue) || 0));
    clean.subtotal = Math.max(0, round2(Number(clean.subtotal) || 0));
    clean.creditUsed = Math.max(0, round2(Number(clean.creditUsed) || 0));
    clean.at = clean.at || new Date().toISOString();
    if (!clean.shipTo || typeof clean.shipTo !== 'object') clean.shipTo = {};
    addedOrders.push(clean);
    knownIds.add(String(clean.id));
  }
  let out = { ...live };
  if (addedOrders.length) {
    const items = tsApplyOrderStock(live.items, addedOrders);
    out.items = items;
    out.orders = [...addedOrders, ...liveOrders];
  }
  const ownKey = (key) => lower(key) === email || (rid && String(key) === rid);
  const liveCarts = live.carts && typeof live.carts === 'object' && !Array.isArray(live.carts) ? { ...live.carts } : {};
  const incCarts = incTs.carts && typeof incTs.carts === 'object' && !Array.isArray(incTs.carts) ? incTs.carts : {};
  let cartChanged = false;
  for (const key of Object.keys(incCarts)) {
    if (!ownKey(key)) continue;
    const rows = listOf(incCarts[key]).filter((row) => row && row.itemId).map((row) => ({
      itemId: String(row.itemId),
      gender: String(row.gender || 'Male'),
      size: String(row.size || ''),
      pay: row.pay === 'xp' ? 'xp' : 'cash',
      qty: Math.max(1, Math.min(20, Math.round(Number(row.qty) || 1))),
    })).slice(0, 60);
    if (JSON.stringify(rows) !== JSON.stringify(liveCarts[key] || [])) {
      if (rows.length) liveCarts[key] = rows;
      else delete liveCarts[key];
      cartChanged = true;
    }
  }
  for (const key of Object.keys(liveCarts)) {
    if (ownKey(key) && !(key in incCarts)) {
      delete liveCarts[key];
      cartChanged = true;
    }
  }
  if (cartChanged) out.carts = liveCarts;
  const liveGifts = listOf(live.giftCards);
  const giftIds = new Set(liveGifts.map((g) => String((g && g.id) || '')));
  const addedGifts = [];
  for (const raw of listOf(incTs.giftCards)) {
    if (!raw || !raw.id || giftIds.has(String(raw.id)) || !ownGift(raw) || !sameEmail(raw.buyerEmail, email)) continue;
    const clean = cloneJson(raw);
    clean.id = safeId(raw.id, 'TSG');
    clean.buyerEmail = email;
    addedGifts.push(clean);
    giftIds.add(String(clean.id));
  }
  if (addedGifts.length) out.giftCards = [...addedGifts, ...liveGifts];
  return out;
};

/* A customer save is merged into the office copy piece by piece. The office
   books, staff lists and other people's records are never taken from the
   browser; only the customer's own file, market actions, signatures, reviews
   and messages are applied. */
const mergeCustomerWorkspace = (workspace, incoming, who) => {
  if (!incoming || typeof incoming !== 'object') return { ok: false, error: 'Nothing to save.' };
  const ws = JSON.parse(JSON.stringify(workspace && typeof workspace === 'object' ? workspace : {}));
  const email = lower(who.email);
  const record = customerRecord(ws, email);
  const jobs = customerJobs(ws, who);
  const jobIds = new Set(jobs.map((w) => w.id));
  const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : (ws.roofing = {});
  const estimates = listOf(roof.estimates).filter((e) => e && customerOwned(record, e));

  if (record) {
    const mine = listOf(incoming.customers).find((c) => c && sameEmail(c.email, email));
    if (mine) {
      /* Contact details only. The name and property address decide which jobs a
         customer can see, so the office keeps those. */
      for (const key of ['phone', 'city']) {
        if (mine[key] === undefined) continue;
        const value = safeText(mine[key], 160);
        if (value) record[key] = value;
      }
      /* Review request texts need the customer's own yes. Save the customer's
         choice on their file and on every linked job, so the office and the
         closed-job review sweep both see it. */
      if (typeof mine.reviewTextOptIn === 'boolean') {
        record.reviewTextOptIn = mine.reviewTextOptIn;
        for (const job of jobs) if (job) job.reviewTextOptIn = mine.reviewTextOptIn;
      }
    }
  }

  const refs = listOf(ws.referrals);
  const refIds = new Set(refs.map((r) => r?.id));
  listOf(incoming.referrals)
    .filter((r) => r && sameEmail(r.owner, email) && !refIds.has(r.id))
    .slice(0, 20)
    .forEach((r) => {
      refs.unshift({
        id: safeId(r.id, 'REF'),
        owner: email,
        email: lower(r.email),
        name: safeText(r.name, 90),
        code: safeText(r.code, 40),
        at: new Date().toISOString(),
        status: 'Quote requested',
        reward: 250,
        note: 'Sent from the customer portal',
      });
    });
  ws.referrals = refs;

  /* A customer may record a payment against their own invoice, as the customer
     portal has always allowed. Other people's invoices and the totals stay
     exactly as the office saved them. */
  const invoices = listOf(ws.invoices);
  for (const raw of listOf(incoming.invoices)) {
    const target = invoices.find((i) => i && i.id === raw?.id && jobIds.has(i.woId));
    if (!target) continue;
    /* Invoices are stored before tax and without a total until the office
       settles them, so fall back to the same 5% GST total the portal shows. */
    const total = round2(Math.max(Number(target.total) || 0, (Number(target.amount) || 0) * 1.05));
    const beforePaid = round2(Number(target.amountPaid) || 0);
    let received = 0;
    let depositNow = false;
    if (raw.depositPaidAt && !target.depositPaidAt) {
      const pct = Number(target.depositPct) || 0;
      /* The deposit is a percentage of the invoice, never a number typed by the
         browser. The invoice's own subtotal and GST decide the amount. */
      const depositTotal = pct > 0 ? round2((Number(target.amount) || 0) * pct / 100 * 1.05) : round2(Number(raw.depositAmountPaid) || 0);
      if (depositTotal > 0) {
        depositNow = true;
        target.depositPaidAt = new Date().toISOString();
        target.depositMethod = safeText(raw.depositMethod || raw.method, 60);
        target.depositAmountPaid = depositTotal;
        target.amountPaid = round2(Math.min(total, Math.max(beforePaid, depositTotal)));
        received = round2(Math.max(0, target.amountPaid - beforePaid));
      }
    }
    const paid = Math.max(beforePaid, Number(raw.amountPaid) || 0);
    if (!depositNow && paid > 0) target.amountPaid = round2(total > 0 ? Math.min(paid, total) : paid);
    const settling = total > 0 && target.amountPaid >= total - 0.005;
    if (settling && raw.paidAt) {
      const firstTime = target.status !== 'paid';
      target.status = 'paid';
      target.paidAt = target.paidAt || new Date().toISOString();
      target.method = safeText(raw.method || target.method, 60);
      if (firstTime) {
        received = Math.max(received, round2(total - beforePaid));
        ws.alerts = listOf(ws.alerts);
        ws.alerts.unshift({
          tone: 'ok',
          title: 'Customer payment recorded',
          body: `${target.id} \xB7 ${record?.name || who.name || 'Customer'} \xB7 ${target.address || 'their property'} \xB7 the customer recorded it in their portal.`,
          icon: 'wallet',
          link: `#/job/${target.woId}`,
          at: new Date().toISOString(),
        });
      }
    }
    if (received > 0) {
      const at = new Date().toISOString();
      ws.store = ws.store && typeof ws.store === 'object' ? ws.store : { funds: 0, city: 'Calgary', owned: [] };
      ws.store.funds = round2((Number(ws.store.funds) || 0) + received);
      ws.transactions = listOf(ws.transactions);
      ws.transactions.unshift({
        id: safeId('', 'TX'),
        at,
        merchant: `Customer payment \u2014 ${target.customer || record?.name || 'Customer'}`,
        category: 'Income',
        amount: received,
        channel: 'card',
        status: 'posted',
        note: `Invoice ${target.id} \xB7 ${depositNow ? `payment on signing ${target.depositPct}%` : 'balance'} \xB7 $${received.toLocaleString('en-CA')} incl GST`,
      });
      ws.auditSeq = (Number(ws.auditSeq) || 1042) + 1;
      ws.audit = listOf(ws.audit);
      ws.audit.unshift({
        ref: `AUD-${ws.auditSeq}`,
        at,
        actor: record?.name || who.name || 'Customer',
        actorEmail: email,
        actorRole: 'customer',
        viaAdmin: null,
        action: depositNow ? 'Payment on signing received' : 'Customer payment received',
        subject: target.id,
        outcome: `$${received.toLocaleString('en-CA')} incl GST \xB7 ${target.customer || record?.name || 'Customer'} \xB7 ${target.address || 'their property'}`,
      });
      roof.emails = listOf(roof.emails);
      const receiptKey = `${target.id}|${depositNow ? 'deposit' : 'payment'}-receipt`;
      if (!roof.emails.some((m) => m && m.key === receiptKey)) {
        roof.emails.unshift({
          id: safeId('', 'MAIL'),
          key: receiptKey,
          woId: target.woId,
          step: depositNow ? 'deposit-receipt' : 'payment-receipt',
          stepLabel: depositNow ? 'Payment on signing receipt' : 'Payment receipt',
          to: email,
          customer: record?.name || who.name || 'Homeowner',
          subject: `Receipt for your payment \u2014 ${target.id}`,
          body: [
            `Hello ${record?.name || who.name || 'there'},`,
            '',
            `We received $${received.toLocaleString('en-CA')} including GST against ${target.id}${target.address ? ` at ${target.address}` : ''}.`,
            depositNow ? `That is the ${target.depositPct}% payment on signing. The balance follows when the work is finished.` : 'That payment is recorded against your invoice.',
            '',
            'The receipt is in your documents.',
            '',
            'Tiger Striped',
          ].join('\n'),
          at,
          auto: false,
          by: 'Tiger Striped',
          simulated: true,
        });
      }
    }
  }

  const market = mergeCustomerMarket(ws, incoming.market, who);
  if (!market.ok) return market;
  ws.market = market.market;

  /* Tiger Premium: a customer may add their own membership payment and their
     own store review. Other people's rows are never touched. */
  const mergedPremium = mergePremiumRole(ws.premium, incoming.premium, who);
  if (mergedPremium) ws.premium = mergedPremium;

  /* A customer advertiser keeps their own campaign and tier payment on the
     office record. Only their own ad is merged; every ad still passes through
     the server ad checks before it is stored. */
  const incomingTs = incoming.tigerStore && typeof incoming.tigerStore === 'object' ? incoming.tigerStore : null;
  if (incomingTs) {
    const serverTs = ws.tigerStore && typeof ws.tigerStore === 'object' ? ws.tigerStore : (ws.tigerStore = {});
    const serverAds = Array.isArray(serverTs.ads) ? serverTs.ads : [];
    const incomingCustomer = listOf(incoming.customers).find((c) => c && sameEmail(c.email, email)) || null;
    const myId = String((record && record.id) || (incomingCustomer && incomingCustomer.id) || '');
    if (myId) {
      const mineAds = listOf(incomingTs.ads).filter((a) => a && String(a.contractorId || '') === myId && (sameEmail(a.advertiserEmail, email) || !a.advertiserEmail));
      for (const ad of mineAds) {
        const at = serverAds.findIndex((row) => row && (String(row.id || '') === String(ad.id || '') || String(row.contractorId || '') === myId));
        if (at >= 0) serverAds[at] = ad;
        else serverAds.push(ad);
      }
      serverTs.ads = serverAds;
    }
    if (Array.isArray(incomingTs.savedAddresses)) {
      const keep = listOf(serverTs.savedAddresses).filter((a) => a && !sameEmail(a.email, email));
      serverTs.savedAddresses = [...keep, ...cleanSavedAddressList(incomingTs.savedAddresses, email)];
    }
    ws.tigerStore = mergeTigerStoreCustomer(serverTs, incomingTs, who, record);
  }

  /* Tool Delivery requests and driver applications from this customer account,
     plus TIGERS PAW-N submissions, layaways and shop buys. */
  const mergedTl = mergeToolDeliveryRole(ws.toolDelivery, incoming.toolDelivery, who, '');
  if (mergedTl !== ws.toolDelivery) ws.toolDelivery = mergedTl;
  const mergedPawns = mergePawnsRole(ws.pawns, incoming.pawns, who);
  if (mergedPawns !== ws.pawns) ws.pawns = mergedPawns;

  const inRoof = incoming.roofing && typeof incoming.roofing === 'object' ? incoming.roofing : {};

  for (const est of listOf(inRoof.estimates)) {
    const target = estimates.find((e) => e.id === est?.id);
    if (!target || target.signedAt || !est?.signedAt) continue;
    const name = safeText(est.signedBy || est.signature, 120);
    if (name.length < 3) continue;
    target.signedAt = new Date().toISOString();
    target.signedBy = name;
    target.signature = safeText(est.signature || name, 120);
    target.signedEmail = email;
    target.status = 'signed';
    const quote = listOf(roof.quotes).find((q) => q && q.estimateId === target.id);
    if (quote) {
      quote.status = 'accepted';
      quote.acceptedAt = target.signedAt;
      quote.signedAt = target.signedAt;
      quote.signedBy = name;
    }
    const job = jobs.find((w) => w.id === target.woId);
    if (job) {
      job.quoteAcceptedAt = target.signedAt;
      job.quoteAcceptedBy = name;
    }
    ws.alerts = listOf(ws.alerts);
    ws.alerts.unshift({
      tone: 'ok',
      title: 'Quote accepted',
      body: `${record?.name || who.name || 'Customer'} accepted ${target.quoteId || target.id} for ${target.estimate ? `$${round2(target.estimate).toLocaleString('en-CA')}` : 'the quote'} at ${target.address || 'their property'}.`,
      icon: 'file',
      link: '#/work-orders',
      at: target.signedAt,
    });
    ws.auditSeq = (Number(ws.auditSeq) || 1042) + 1;
    ws.audit = listOf(ws.audit);
    ws.audit.unshift({
      ref: `AUD-${ws.auditSeq}`,
      at: target.signedAt,
      actor: record?.name || who.name || 'Customer',
      actorEmail: email,
      actorRole: 'customer',
      viaAdmin: null,
      action: 'Customer quote accepted',
      subject: target.quoteId || target.id,
      outcome: `${name} \xB7 ${target.estimate ? `$${round2(target.estimate).toLocaleString('en-CA')}` : 'quote'} \xB7 ${target.address || 'property'}, ${target.city || ''}${target.woId ? ` \xB7 work order ${target.woId}` : ''}`,
    });
    /* The customer portal keeps a copy of every email sent to that homeowner.
       Acceptance is confirmed here on the server so the confirmation survives
       a reload instead of living only in the browser that signed it. */
    roof.emails = listOf(roof.emails);
    const mailKey = `${target.id}|quote-accepted`;
    if (!roof.emails.some((m) => m && m.key === mailKey)) {
      roof.emails.unshift({
        id: safeId('', 'MAIL'),
        key: mailKey,
        woId: target.woId || '',
        step: 'quote-accepted',
        stepLabel: 'Quote accepted',
        to: email,
        customer: record?.name || who.name || 'Homeowner',
        subject: `Quote accepted \u2014 ${target.quoteId || target.id}`,
        body: [
          `Hello ${record?.name || who.name || 'there'},`,
          '',
          `Thank you. We have your acceptance for ${target.quoteId || target.id} at ${target.address || 'your property'}, ${target.city || ''}.`,
          `Signed by ${name}.`,
          target.estimate ? `Price: $${round2(target.estimate).toLocaleString('en-CA')} CAD plus fees and GST.` : '',
          '',
          'The office has been notified and your draft work order is in the portal. Nothing is charged by accepting the quote.',
          '',
          'Tiger Striped',
        ].join('\n'),
        at: target.signedAt,
        auto: false,
        by: 'Tiger Striped',
        simulated: true,
      });
    }
  }

  /* The customer signs the contract in their portal. Keep the signature on the
     office copy so it survives a reload, and file the signed copy, the audit
     entry and the confirmation email from the server's own job record rather
     than trusting the browser's copy of the price. The invoice itself is issued
     at award, when the full bill goes into escrow. */
  for (const raw of listOf(inRoof.workOrders)) {
    const job = jobs.find((w) => w && w.id === raw?.id);
    if (!job || job.contract?.signedAt) continue;
    const incoming = raw?.contract;
    if (!incoming || !incoming.signedAt) continue;
    const name = safeText(incoming.signedBy, 120);
    if (name.length < 3) continue;
    const dataUrl = typeof incoming.dataUrl === 'string' && /^data:text\/plain;base64,/.test(incoming.dataUrl) && incoming.dataUrl.length <= 400_000 ? incoming.dataUrl : '';
    if (!dataUrl) continue;
    const signedAt = new Date().toISOString();
    const price = round2(Number(job.estimate) || 0);
    job.contract = {
      ...(job.contract && typeof job.contract === 'object' ? job.contract : {}),
      signedBy: name,
      signedAt,
      signedEmail: email,
      price,
      docId: `CTR-${job.id}`,
      dataUrl,
    };
    roof.documents = listOf(roof.documents).filter((d) => d && d.id !== `CTR-${job.id}`);
    roof.documents.unshift({
      id: `CTR-${job.id}`,
      kind: 'contract',
      name: `${job.id} \u2014 signed customer contract`,
      fileName: `${job.id}-signed-contract.txt`,
      mime: 'text/plain',
      dataUrl,
      bytes: dataUrl.length,
      typeLabel: 'Signed contract',
      woId: job.id,
      job: `${job.address}, ${job.city}`,
      customer: record?.name || who.name || job.customer || '\u2014',
      by: name,
      at: signedAt,
      size: `${Math.max(1, Math.round(dataUrl.length / 1024))} KB`,
      note: `Signed by ${name} \xB7 ${price ? `$${price.toLocaleString('en-CA')}` : 'contract'}`,
    });
    roof.emails = listOf(roof.emails);
    const mailKey = `${job.id}|contract-signed`;
    if (!roof.emails.some((m) => m && m.key === mailKey)) {
      roof.emails.unshift({
        id: safeId('', 'MAIL'),
        key: mailKey,
        woId: job.id,
        step: 'contract-signed',
        stepLabel: 'Contract signed',
        to: email,
        customer: record?.name || who.name || 'Homeowner',
        subject: `Signed contract \u2014 ${job.id} \xB7 ${job.address}`,
        body: [
          `Hello ${record?.name || who.name || 'there'},`,
          '',
          `Your signed contract for ${job.id} at ${job.address}, ${job.city} is saved in your portal.`,
          `Signed by ${name}.`,
          price ? `Contract price: $${price.toLocaleString('en-CA')} CAD plus GST.` : '',
          'The signed quote price, including GST, is paid into escrow after the auction before work starts. No deposit is collected.',
          '',
          'Tiger Striped',
        ].join('\n'),
        at: signedAt,
        auto: false,
        by: 'Tiger Striped',
        simulated: true,
      });
    }
    ws.auditSeq = (Number(ws.auditSeq) || 1042) + 1;
    ws.audit = listOf(ws.audit);
    ws.audit.unshift({
      ref: `AUD-${ws.auditSeq}`,
      at: signedAt,
      actor: record?.name || who.name || 'Customer',
      actorEmail: email,
      actorRole: 'customer',
      viaAdmin: null,
      action: 'Customer contract signed',
      subject: job.id,
      outcome: `${name} \xB7 ${price ? `$${price.toLocaleString('en-CA')}` : 'contract'} \xB7 filed as CTR-${job.id}`,
    });
    ws.alerts = listOf(ws.alerts);
    ws.alerts.unshift({
      tone: 'ok',
      title: 'Contract signed',
      body: `${job.address}: ${name} signed the contract for ${price ? `$${price.toLocaleString('en-CA')}` : 'the job'}. The signed quote price, including GST, is paid into escrow after the auction before work starts.`,
      icon: 'file',
      link: `#/job/${job.id}`,
      at: signedAt,
    });
  }

  const reviews = listOf(roof.reviews);
  const reviewByJob = new Map(reviews.filter((r) => r?.byCustomer && r.woId).map((r) => [r.woId, r]));
  for (const raw of listOf(inRoof.reviews)) {
    if (!raw || !raw.byCustomer || !jobIds.has(raw.woId)) continue;
    const stars = Math.round(Number(raw.stars));
    const title = safeText(raw.title, 90);
    const body = safeText(raw.body, 1000);
    if (stars < 1 || stars > 5 || title.length < 4 || body.length < 20) continue;
    const existing = reviewByJob.get(raw.woId);
    if (existing) {
      existing.title = title;
      existing.body = body;
      continue;
    }
    const job = jobs.find((w) => w.id === raw.woId);
    const contractorId = job?.auction?.winnerId || raw.contractorId || null;
    const contractor = listOf(roof.contractors).find((c) => c && c.id === contractorId) || null;
    const review = {
      id: safeId(raw.id, 'REV'),
      at: new Date().toISOString(),
      stars,
      title,
      body,
      customer: record?.name || who.name || 'Customer',
      city: job?.city || '',
      trade: job?.trade || 'roofing',
      woId: job?.id || raw.woId,
      contractorId: contractor?.id || null,
      contractorCompany: contractor?.company || 'the crew',
      reply: null,
      byCustomer: true,
    };
    reviews.unshift(review);
    reviewByJob.set(review.woId, review);
    if (job) {
      job.reviewedAt = review.at;
      job.reviewStars = stars;
      job.reviewBy = review.customer;
    }
    if (contractor) {
      const weight = Math.min(10, Math.max(1, Number(contractor.reviews) || 0));
      contractor.rating = round2(((Number(contractor.rating) || 4.5) * weight + stars) / (weight + 1));
      contractor.reviews = (Number(contractor.reviews) || 0) + 1;
      contractor.lastReview = { stars, at: review.at, woId: review.woId };
    }
  }
  roof.reviews = reviews;

  const disputes = listOf(roof.disputes);
  const disputeIds = new Set(disputes.map((d) => d?.id));
  for (const raw of listOf(inRoof.disputes)) {
    if (!raw || disputeIds.has(raw.id) || !jobIds.has(raw.woId)) continue;
    const detail = safeText(raw.detail || raw.body || raw.text, 2000);
    if (detail.length < 10) continue;
    disputes.unshift({
      id: safeId(raw.id, 'DSP'),
      woId: raw.woId,
      customer: record?.name || who.name || 'Customer',
      customerEmail: email,
      openedAt: new Date().toISOString(),
      at: new Date().toISOString(),
      subject: safeText(raw.subject || raw.title, 120) || 'Question about the work',
      detail,
      status: 'Open',
      messages: [],
    });
  }
  roof.disputes = disputes;

  const requests = listOf(roof.quoteRequests);
  const requestIds = new Set(requests.map((r) => r?.id));
  for (const raw of listOf(inRoof.quoteRequests)) {
    if (!raw || requestIds.has(raw.id)) continue;
    requests.unshift({ ...raw, id: safeId(raw.id, 'QR'), customerId: record?.id || raw.customerId, customer: record?.name || who.name || 'Customer', email, at: new Date().toISOString(), status: 'new' });
  }
  roof.quoteRequests = requests;

  const chats = ws.salesChats && typeof ws.salesChats === 'object' ? ws.salesChats : (ws.salesChats = {});
  const serverThread = Object.values(chats).find((t) => t && sameEmail(t.customerEmail, email)) || null;
  const incomingThreads = incoming.salesChats && typeof incoming.salesChats === 'object' ? incoming.salesChats : {};
  const incomingThread = Object.values(incomingThreads).find((t) => t && sameEmail(t.customerEmail, email)) || null;
  if (incomingThread) {
    const key = record?.id || record?.email || email;
    const thread = serverThread || (chats[key] = {
      id: safeId('', 'CCHAT'),
      customerId: record?.id || '',
      customerEmail: email,
      salesId: record?.salesId || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    });
    const seen = new Set(listOf(thread.messages).map((m) => m?.id));
    for (const msg of listOf(incomingThread.messages)) {
      if (!msg || msg.from !== 'customer' || seen.has(msg.id)) continue;
      const body = safeText(msg.body, 2000);
      if (!body) continue;
      thread.messages.push({
        id: safeId(msg.id, 'CM'),
        from: 'customer',
        at: new Date().toISOString(),
        body,
        author: record?.name || who.name || 'Customer',
        channel: safeText(msg.channel, 40) || 'Messenger',
      });
      seen.add(msg.id);
    }
    thread.updatedAt = new Date().toISOString();
  }

  /* Wheel spins, the customer's own Super XP wallet and their spin audit lines.
     Only the customer's own new rows are taken; every other spin and wallet
     stays as the office holds it. */
  const liveWheelSpins = wheelSpinsOf(roof);
  const customerSpins = inRoof.xpWheel && typeof inRoof.xpWheel === 'object' ? inRoof.xpWheel.spins : [];
  const nextWheelSpins = mergeWheelSpins(liveWheelSpins, customerSpins, who);
  roof.xpWheel = { ...(roof.xpWheel && typeof roof.xpWheel === 'object' ? roof.xpWheel : {}), spins: nextWheelSpins };
  roof.superWallets = mergeSuperWallet(roof.superWallets, inRoof.superWallets, who);
  const newSpinIds = new Set(nextWheelSpins.filter((spin) => wheelSpinIsMine(spin, who) && !liveWheelSpins.some((old) => String(old.id || '') === String(spin.id || ''))).map((spin) => String(spin.id || '')));
  const liveAudit = listOf(ws.audit);
  const liveAuditIds = new Set(liveAudit.map((line) => String((line && (line.id || line.ref)) || '')));
  const addedWheelAudit = wheelAuditLines(incoming).filter((line) => {
    if (!line || !(line.id || line.ref) || liveAuditIds.has(String(line.id || line.ref))) return false;
    if (sameEmail(line.actorEmail, email)) return true;
    return [...newSpinIds].some((id) => String(line.outcome || '').includes(id));
  });
  if (addedWheelAudit.length) {
    ws.auditSeq = Math.max(Number(ws.auditSeq) || 1042, ...addedWheelAudit.map((line) => { const m = String(line.ref || '').match(/^AUD-(\d+)/); return m ? Number(m[1]) : 0; })) + 1;
    ws.audit = [...addedWheelAudit.map(cloneJson), ...liveAudit];
  }

  return { ok: true, workspace: ws };
};

/* ---------- role-scoped staff workspaces ----------
   A contractor partner and a crew member work on their own jobs, bids, safety
   papers, messages, store and market. The office workspace holds payroll,
   accounting, every customer and every partner's pay, so it never travels to
   them whole. Sales is office-side, but partner pay is redacted from what the
   browser receives and restored from the office copy on save. */
const cloneJson = (value) => {
  try { return JSON.parse(JSON.stringify(value)); } catch { return value; }
};
const PARTNER_PAY_FIELDS = [
  'walletBalance', 'walletTxns', 'payouts', 'payRate', 'contractRate', 'lifetimePaid',
  'totalPaid', 'paidOut', 'ytdPaid', 'bankName', 'bankTransit', 'bankAccount',
  'bankInstitution', 'bankLast4', 'payoutEmail', 'etransferEmail', 'wcbClearance',
  'holdbackRate', 'stripeAccountId',
];
const JOB_PARTNER_PAY_FIELDS = [
  'contractorPaidAt', 'contractorPaidAmount', 'contractorPaidCash', 'contractorHoldback',
  'contractorHoldbackReleasedAt', 'contractorHoldbackRelease', 'contractorRate',
  'contractorPayoutId', 'contractorPaidBy', 'contractorPaidMethod', 'contractorInvoiceId',
];
const PARTNER_TRAIL_HIDDEN = /contractor paid|contractor payment|holdback|payout|partner subcontractor agreement|payment receipt|job profit recorded|auction awarded|partner funds|receipt logged/i;
const SALES_HIDDEN_DOC = (d) => Boolean(d) && (d.kind === 'payout' || d.kind === 'award' || /contractor agreement|contractor payment|holdback release|partner subcontractor/i.test(`${d.typeLabel || ''} ${d.name || ''}`));
const salePartnerPayAlert = (a) => /^(holdback released|contractor paid|subcontractor payment|partner subcontractor agreement signed)/i.test(String(a?.title || ''));
const officeMoneyAlert = (a) => {
  if (salePartnerPayAlert(a)) return false;
  return /escrow|customer paid|contract signed|invoice|material|refund|supplier|purchase order|job complete|sold price|profit|commission/i.test(String(a?.title || '')) || /escrow|customer (paid|signed|contract)|refund|sold price|profit|margin/i.test(String(a?.body || ''));
};
const staffAccountFor = (ws, who) => listOf(ws?.staffAccounts).find((a) => a && sameEmail(a.email, who?.email)) || null;
const contractorIdFor = (ws, who) => {
  const list = listOf(ws?.roofing?.contractors);
  const acct = staffAccountFor(ws, who);
  const byAcct = acct?.refId ? list.find((c) => c && String(c.id) === String(acct.refId)) : null;
  const byRef = who?.refId ? list.find((c) => c && String(c.id) === String(who.refId)) : null;
  const byMail = list.find((c) => c && sameEmail(c.email, who?.email));
  return String((byAcct || byRef || byMail || {}).id || '');
};
const salesIdFor = (ws, who) => {
  const list = listOf(ws?.roofing?.salesStaff);
  const acct = staffAccountFor(ws, who);
  const byAcct = acct?.refId ? list.find((s) => s && String(s.id) === String(acct.refId)) : null;
  const byMail = list.find((s) => s && sameEmail(s.email, who?.email));
  return String((byAcct || byMail || {}).id || '');
};
const salesAlertVisible = (a, who, salesId) => {
  if (!a || typeof a !== 'object') return false;
  if (Array.isArray(a.roles) && !a.roles.includes('sales')) return false;
  if (salePartnerPayAlert(a)) return false;
  if (a.customerEmail || a.contractorId) return false;
  if (a.salesId || a.salesEmail) {
    if (a.salesId && salesId && String(a.salesId) === salesId) return true;
    return sameEmail(a.salesEmail, who?.email);
  }
  return true;
};
const jobOwned = (w, cid) => Boolean(cid && w && String(w?.auction?.winnerId || '') === cid);
const jobOpenForBid = (w) => Boolean(w && w.auction && w.auction.status === 'open' && !['draft', 'archived', 'cancelled'].includes(String(w.status || '')));
const jobHasBid = (w, cid) => Boolean(cid && w && listOf(w?.auction?.bids).some((b) => b && String(b.contractorId) === cid));
const jobContactMatches = (c, w) => Boolean(c && w && (
  (c.email && w.customerEmail && sameEmail(c.email, w.customerEmail))
  || (c.address && w.address && normAddress(c.address) === normAddress(w.address) && w.address)
  || (c.name && w.customer && lower(c.name) === lower(w.customer))
));
/* ---------- XP spin wheel and Super XP records that travel with a role ----
   Spins, XP earn and spend rows, wheel-only Super XP wallets and the spin
audit lines live in the office workspace. Each role reads its own rows and a
safe copy of every spin (for the wheel's office-wide totals). A role save can
add its own rows but never rewrite or remove the office's. */
const WHEEL_AUDIT_ACTIONS = ['XP wheel spin', 'Super XP bought with XP', 'Super XP upgrade', 'Super token spent', 'Super XP bought'];
const WHEEL_ROSTER_FIELDS = ['superXp', 'superXpHistory', 'superTokensUsed', 'superUpgradesUsed'];
const wheelList = (value) => (Array.isArray(value) ? value.filter((row) => row && typeof row === 'object') : []);
const wheelSpinsOf = (roof) => wheelList(roof && roof.xpWheel && roof.xpWheel.spins);
const wheelAuditLines = (ws) => wheelList(ws && ws.audit).filter((row) => WHEEL_AUDIT_ACTIONS.includes(String(row.action || '')));
const wheelOwnKey = (who) => `${lower(who && who.role)}:${lower(who && who.email)}`;
const wheelSpinIsMine = (spin, who) => {
  if (!spin || typeof spin !== 'object') return false;
  const key = wheelOwnKey(who);
  if (String(spin.accountKey || '') === key) return true;
  const mail = lower(who && who.email);
  return Boolean(mail && !spin.accountKey && sameEmail(spin.email, mail));
};
/* Another account's spin without their name, email, account key or record ids. */
const wheelSpinSafe = (spin) => ({
  id: String(spin.id || ''), at: String(spin.at || ''), sliceId: String(spin.sliceId || ''), label: String(spin.label || ''),
  type: String(spin.type || ''), xp: Math.max(0, Number(spin.xp) || 0), superXp: Math.max(0, Number(spin.superXp) || 0),
  tokens: Math.max(0, Number(spin.tokens) || 0), paid: String(spin.paid) === 'xp' ? 'xp' : 'free', costXp: Math.max(0, Number(spin.costXp) || 0),
  role: String(spin.role || ''), kind: String(spin.kind || ''), accountKey: '', walletKey: '', partnerId: '', crew: '', email: '', name: '',
  spendId: '', earnId: '', superAwarded: false, auditRef: '',
});
const wheelSpinsFor = (roof, who) => wheelSpinsOf(roof).map((spin) => (wheelSpinIsMine(spin, who) ? cloneJson(spin) : wheelSpinSafe(spin)));
const xpRowIsMine = (row, who, ws) => {
  if (!row || typeof row !== 'object') return false;
  const role = String((who && who.role) || '').toLowerCase();
  const kind = String(row.kind || '');
  const pid = String(row.partnerId || '');
  if (role === 'contractor') {
    const cid = contractorIdFor(ws, who);
    return Boolean(cid) && kind === 'partner' && pid === cid;
  }
  if (role === 'worker') {
    const cid = contractorIdFor(ws, who);
    if (!cid || kind !== 'crew' || pid !== cid) return false;
    const acct = staffAccountFor(ws, who);
    const crew = String((acct && acct.crew) || (who && who.crew) || '').trim().toLowerCase();
    if (!crew) return false;
    return String(row.crewKey || '').toLowerCase() === crew || String(row.crew || '').trim().toLowerCase() === crew;
  }
  if (role === 'sales') {
    const sid = salesIdFor(ws, who);
    return Boolean(sid) && kind === 'sales' && pid === sid;
  }
  return false;
};
const superWalletIsMine = (wallet, who) => {
  if (!wallet || typeof wallet !== 'object') return false;
  const role = String((who && who.role) || '').toLowerCase();
  const kind = String(wallet.kind || '');
  const mail = lower(who && who.email);
  const key = lower(wallet.key || '');
  if (role === 'customer') return kind === 'customer' && Boolean(mail) && (sameEmail(wallet.email, mail) || key === mail);
  if (role === 'worker') return kind === 'worker' && Boolean(mail) && (sameEmail(wallet.email, mail) || key === mail);
  if (role === 'admin') return kind === 'admin' && ((Boolean(mail) && (sameEmail(wallet.email, mail) || key === mail)) || (!mail && key === 'owner'));
  return false;
};
const ownWheelRows = (roof, who, ws) => ({
  xpEarn: wheelList(roof && roof.xpEarn).filter((row) => xpRowIsMine(row, who, ws)),
  xpSpend: wheelList(roof && roof.xpSpend).filter((row) => xpRowIsMine(row, who, ws)),
  superWallets: wheelList(roof && roof.superWallets).filter((row) => superWalletIsMine(row, who)),
});
const ownWheelAudit = (ws, who, spins) => {
  const mail = lower(who && who.email);
  const refs = new Set(spins.filter((s) => wheelSpinIsMine(s, who)).map((s) => String(s.auditRef || '')).filter(Boolean));
  return wheelAuditLines(ws).filter((line) => {
    if (line.actorEmail && mail && sameEmail(line.actorEmail, mail)) return true;
    return refs.has(String(line.ref || ''));
  });
};
/* Office copy + the caller's new spins only. A spin the office holds stays as
it is; another phone's copy can neither change it nor remove it. */
const mergeWheelSpins = (liveSpins, incSpins, who) => {
  const live = wheelList(liveSpins).map(cloneJson);
  const seen = new Set(live.map((spin) => String(spin.id || '')));
  const added = wheelList(incSpins).filter((spin) => spin && spin.id && !seen.has(String(spin.id)) && wheelSpinIsMine(spin, who)).map(cloneJson);
  return added.length ? [...added, ...live].slice(0, 500) : live;
};
const mergeWheelRows = (liveRows, incRows, who, ws) => {
  const live = wheelList(liveRows).map(cloneJson);
  const seen = new Set(live.map((row) => String(row.id || '')));
  const added = wheelList(incRows).filter((row) => row && row.id && !seen.has(String(row.id)) && xpRowIsMine(row, who, ws)).map(cloneJson);
  let out = [...added, ...live];
  /* Only the undo flag of an existing own row can move (a reward undo). */
  const byId = new Map(out.map((row) => [String(row.id || ''), row]));
  let touched = false;
  for (const row of wheelList(incRows)) {
    if (!row || !row.id || !xpRowIsMine(row, who, ws) || !row.undoneAt) continue;
    const held = byId.get(String(row.id));
    if (!held || held.undoneAt) continue;
    if (!touched) { out = out.map((one) => ({ ...one })); touched = true; }
    const target = out.find((one) => String(one.id || '') === String(row.id));
    if (target) target.undoneAt = row.undoneAt;
  }
  return out;
};
const superHistoryAdded = (liveHist, incHist) => {
  const held = wheelList(liveHist);
  const ids = new Set(held.map((row) => String(row.id || '')).filter(Boolean));
  return wheelList(incHist).filter((row) => row && row.id && !ids.has(String(row.id))).map(cloneJson);
};
/* Add new Super XP history rows to the office record. The balance and the
   counters move by the rows' own amounts, so a stale browser copy can never
   set a balance or remove a row the office already holds. */
const applySuperHistory = (liveRec, rows) => {
  if (!liveRec || !rows.length) return liveRec;
  const out = { ...liveRec };
  out.superXp = Math.max(0, (Number(liveRec.superXp) || 0) + rows.reduce((sum, row) => sum + (Number(row.superXp) || 0), 0));
  out.superXpHistory = [...rows, ...wheelList(liveRec.superXpHistory)].slice(0, 200);
  out.superTokensUsed = Math.max(0, (Number(liveRec.superTokensUsed) || 0) + rows.filter((row) => String(row.type || '') === 'bid' && (Number(row.tokens) || 0) < 0).length);
  out.superUpgradesUsed = Math.max(0, (Number(liveRec.superUpgradesUsed) || 0) + rows.filter((row) => String(row.type || '') === 'upgrade').length);
  out.superBidsUsed = Math.max(0, (Number(liveRec.superBidsUsed) || 0) + rows.filter((row) => String(row.type || '') === 'bid').length);
  return out;
};
const mergeSuperWallet = (liveList, incList, who) => {
  const live = wheelList(liveList).map(cloneJson);
  const inc = wheelList(incList).find((row) => superWalletIsMine(row, who));
  if (!inc) return live;
  const liveRow = live.find((row) => superWalletIsMine(row, who)) || null;
  if (!liveRow) {
    const rows = wheelList(inc.superXpHistory).filter((row) => row && row.id).map(cloneJson).slice(0, 200);
    if (!rows.length) return live;
    const fresh = cloneJson(inc);
    fresh.id = String(fresh.id || `SW-${Date.now().toString(36).toUpperCase()}`);
    fresh.superXp = 0;
    fresh.superXpHistory = [];
    fresh.superTokensUsed = 0;
    fresh.superUpgradesUsed = 0;
    fresh.superBidsUsed = 0;
    live.push(applySuperHistory(fresh, rows));
    return live;
  }
  const added = superHistoryAdded(liveRow.superXpHistory, inc.superXpHistory);
  if (!added.length) return live;
  const idx = live.findIndex((row) => row === liveRow);
  if (idx >= 0) live[idx] = applySuperHistory(liveRow, added);
  return live;
};
const staffJobView = (w, cid, role) => {
  const copy = cloneJson(w);
  if (!copy || typeof copy !== 'object') return null;
  const own = jobOwned(copy, cid);
  if (copy.auction && typeof copy.auction === 'object') {
    copy.auction.bids = listOf(copy.auction.bids).map((b) => {
      if (!b) return null;
      if (String(b.contractorId) === cid) return b;
      return { id: b.id, contractorId: b.contractorId, at: b.at, ...(b.status ? { status: b.status } : {}) };
    }).filter(Boolean);
    for (const mapKey of ['autoCutOptIn', 'autoBidAt', 'bidLocks']) {
      if (copy.auction[mapKey] && typeof copy.auction[mapKey] === 'object') {
        const one = copy.auction[mapKey][cid];
        copy.auction[mapKey] = one === undefined ? {} : { [cid]: one };
      } else delete copy.auction[mapKey];
    }
  }
  if (!own) {
    for (const key of ['customer', 'customerEmail', 'customerPhone', 'customerContact', 'contract', 'contractorContract', 'estimate', 'notes', 'quoteTyped', 'takeoff', 'pricing', 'invoiceId', 'invoiceIds', 'createdBy', 'salesId', 'sellerId', 'dispute', 'materialOrderPos', 'materialOrders', 'purchaseOrders']) delete copy[key];
    return copy;
  }
  if (copy.contract && typeof copy.contract === 'object') {
    copy.contract = { signedAt: copy.contract.signedAt, signedBy: copy.contract.signedBy, acceptedAt: copy.contract.acceptedAt };
  }
  if (role === 'worker') {
    for (const key of JOB_PARTNER_PAY_FIELDS) delete copy[key];
    delete copy.estimate;
    if (copy.contractorContract && typeof copy.contractorContract === 'object') {
      copy.contractorContract = { signedAt: copy.contractorContract.signedAt, signedBy: copy.contractorContract.signedBy, company: copy.contractorContract.company, contractorId: copy.contractorContract.contractorId };
    }
  }
  return copy;
};
const staffAlertVisible = (a, role, cid) => {
  if (!a || typeof a !== 'object') return false;
  if (role === 'worker') return Boolean(Array.isArray(a.roles) && a.roles.includes('worker') && (!a.contractorId || String(a.contractorId) === cid));
  if (a.contractorId) return String(a.contractorId) === cid;
  if (a.customerEmail || a.salesId || a.salesEmail) return false;
  if (Array.isArray(a.roles) && !a.roles.includes(role)) return false;
  if (officeMoneyAlert(a)) return false;
  return true;
};
const staffTigerStore = (ws, who, cid, role) => {
  const ts = ws?.tigerStore && typeof ws.tigerStore === 'object' ? ws.tigerStore : {};
  const email = lower(who?.email);
  const ownAd = (a) => role !== 'worker' && Boolean(a && ((cid && String(a.contractorId || '') === cid) || sameEmail(a.advertiserEmail, email)));
  const ownOrder = (o) => Boolean(o && (sameEmail(o.buyerEmail, email) || (cid && String(o.buyerId || '') === cid) || (cid && String(o.contractorId || '') === cid)));
  const ownGift = (g) => Boolean(g && (sameEmail(g.buyerEmail, email) || sameEmail(g.recipientEmail, email)));
  const carts = {};
  const rawCarts = ts.carts && typeof ts.carts === 'object' ? ts.carts : {};
  for (const key of Object.keys(rawCarts)) {
    const k = lower(key);
    if (k === email || (who?.id && String(key) === String(who.id)) || (cid && String(key) === cid)) carts[key] = rawCarts[key];
  }
  const ads = listOf(ts.ads).map((a) => {
    if (!a || typeof a !== 'object') return a;
    if (ownAd(a)) return a;
    const out = { ...a };
    delete out.metrics;
    delete out.advertiserEmail;
    return out;
  });
  return {
    items: listOf(ts.items),
    orders: listOf(ts.orders).filter(ownOrder),
    carts,
    ads,
    adPayments: listOf(ts.adPayments).filter(ownAd),
    giftCards: listOf(ts.giftCards).filter(ownGift),
    savedAddresses: listOf(ts.savedAddresses).filter((a) => a && sameEmail(a.email, email)),
  };
};
const staffWorkspace = (workspace, who, role) => {
  const ws = workspace && typeof workspace === 'object' ? workspace : {};
  const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
  const cid = contractorIdFor(ws, who);
  const isWorker = role === 'worker';
  const ownRaw = listOf(roof.workOrders).filter((w) => jobOwned(w, cid));
  const visibleRaw = cid ? listOf(roof.workOrders).filter((w) => w && (jobOwned(w, cid) || jobHasBid(w, cid) || jobOpenForBid(w))) : [];
  const ownJobIds = new Set(ownRaw.map((w) => w && w.id).filter(Boolean));
  const visibleJobIds = new Set(visibleRaw.map((w) => w && w.id).filter(Boolean));
  const workOrders = visibleRaw.map((w) => staffJobView(w, cid, role)).filter(Boolean);
  const ownCustomers = listOf(ws.customers).filter((c) => ownRaw.some((w) => jobContactMatches(c, w))).map((c) => ({
    id: c.id, name: c.name, email: c.email, phone: c.phone, address: c.address, city: c.city, postal: c.postal,
  }));
  const docAllowed = (d) => {
    if (!d || !ownJobIds.has(d.woId)) return false;
    if (SALES_HIDDEN_DOC(d)) return !isWorker && d.kind !== 'contractor payment';
    if (['invoice', 'receipt', 'quote', 'estimate', 'contract', 'escrow', 'statement', 'customer'].includes(String(d.kind || ''))) return false;
    if (/invoice|receipt|estimate|quote|customer contract|escrow|statement/i.test(`${d.kind || ''} ${d.typeLabel || ''} ${d.name || ''}`) && !/payout|award|partner subcontractor|contractor payment|holdback/i.test(`${d.kind || ''} ${d.typeLabel || ''} ${d.name || ''}`)) return false;
    return true;
  };
  const contractors = listOf(roof.contractors).map((c) => {
    if (!c || typeof c !== 'object') return c;
    if (String(c.id) !== cid) return publicContractor(c);
    const out = cloneJson(c);
    if (isWorker) {
      for (const key of PARTNER_PAY_FIELDS) delete out[key];
      delete out.payouts;
      delete out.bidCredit;
      delete out.superXp;
      delete out.superXpHistory;
      delete out.superTokensUsed;
    }
    return out;
  });
  const payouts = isWorker ? [] : listOf(roof.payouts).filter((p) => p && String(p.contractorId || '') === cid);
  const subs = roof.subscriptions && typeof roof.subscriptions === 'object' ? roof.subscriptions : {};
  const seatPayments = listOf(subs.seatPayments).filter((p) => p && String(p.contractorId || '') === cid);
  const schedule = roof.schedule && typeof roof.schedule === 'object' ? roof.schedule : { tasks: [], imports: [], settings: {} };
  const schedTasks = listOf(schedule.tasks).filter((t) => t && ((t.woId && ownJobIds.has(t.woId)) || (t.contractorId && String(t.contractorId) === cid)));
  const ownStaff = listOf(ws.staffAccounts).filter((a) => a && (sameEmail(a.email, who?.email) || (!isWorker && a.role === 'worker' && String(a.refId || '') === cid))).map((a) => ({
    email: a.email, role: a.role, refId: a.refId, name: a.name, company: a.company, crew: a.crew, created: a.created, simulation: a.simulation,
  }));
  const threads = listOf(ws.messenger?.threads).filter((t) => t && t.partyType === 'contractor' && String(t.partyId || '') === cid);
  const wheelOwn = ownWheelRows(roof, who, ws);
  const outRoof = {
    contractors,
    salesStaff: listOf(roof.salesStaff).map(publicSales).filter(Boolean),
    workOrders,
    estimates: [],
    quotes: [],
    receipts: [],
    quoteRequests: [],
    settledHistory: [],
    disputes: [],
    callLog: [],
    texts: [],
    xpSpend: wheelOwn.xpSpend,
    xpEarn: wheelOwn.xpEarn,
    xpWheel: { spins: wheelSpinsFor(roof, who) },
    superWallets: wheelOwn.superWallets,
    payouts,
    reviews: listOf(roof.reviews).map(publicReview).filter(Boolean),
    companyReviews: listOf(roof.companyReviews).map(publicReview).filter(Boolean),
    crewReviews: listOf(roof.crewReviews).map(publicReview).filter(Boolean),
    outsidePartnerReviews: listOf(roof.outsidePartnerReviews).map(publicReview).filter(Boolean),
    outsidePartners: listOf(roof.outsidePartners).map(publicContractor).filter(Boolean),
    dailyProgress: listOf(roof.dailyProgress).filter((r) => r && ownJobIds.has(r.woId)),
    safetySignoffs: listOf(roof.safetySignoffs).filter((r) => r && ownJobIds.has(r.woId)),
    crewLog: listOf(roof.crewLog).filter((r) => r && ownJobIds.has(r.woId)),
    crewStatsNotes: listOf(roof.crewStatsNotes).filter((r) => r && String(r.partnerId || '') === cid),
    documents: listOf(roof.documents).filter(docAllowed),
    emails: listOf(roof.emails).filter((m) => m && ownJobIds.has(m.woId) && (sameEmail(m.to, who?.email) || sameEmail(m.from, who?.email))),
    subscriptions: {
      perSeat: subs.perSeat, perSalesSeat: subs.perSalesSeat, perMainPartner: subs.perMainPartner, perOutsidePartner: subs.perOutsidePartner,
      seatPayments: isWorker ? [] : seatPayments,
    },
    schedule: { tasks: schedTasks, imports: [], settings: schedule.settings || {} },
    weather: roof.weather,
    weatherCity: roof.weatherCity,
    weatherTowns: roof.weatherTowns,
    liveWeather: roof.liveWeather,
    geoCache: roof.geoCache,
    series: roof.series,
    bidFee: roof.bidFee,
    feeTiers: roof.feeTiers,
    bidFeeEpoch: roof.bidFeeEpoch,
    workerSeats: roof.workerSeats,
    salesSeats: roof.salesSeats,
    outsideSeats: roof.outsideSeats,
    woSeq: roof.woSeq,
    quoteSeq: roof.quoteSeq,
    lifetimeBundles: roof.lifetimeBundles,
    watchlist: listOf(roof.watchlist).filter((id) => visibleJobIds.has(id)),
    passed: listOf(roof.passed).filter((id) => visibleJobIds.has(id)),
    savedWorkOrders: [],
    autoSent: {},
  };
  const listings = listOf(ws.market?.listings).map((l) => marketFor(l, who)).filter(Boolean);
  const book = ws.tradesbook && typeof ws.tradesbook === 'object' ? { ...ws.tradesbook, posts: listOf(ws.tradesbook.posts) } : { posts: [] };
  return {
    version: ws.version,
    cleanSlate: ws.cleanSlate,
    resetEpoch: ws.resetEpoch,
    sampleMode: ws.sampleMode,
    appMode: ws.appMode,
    bidFreeUntil: ws.bidFreeUntil,
    ownerEmail: ws.ownerEmail,
    ownerName: ws.ownerName,
    adminEpoch: ws.adminEpoch,
    customFields: customFieldsOf(ws),
    role,
    permissions: ws.permissions && typeof ws.permissions === 'object' ? { roles: ws.permissions.roles || {}, people: {} } : { roles: {}, people: {} },
    roofing: outRoof,
    customers: ownCustomers,
    invoices: [],
    escrows: [],
    purchaseOrders: [],
    documents: [],
    audit: ownWheelAudit(ws, who, wheelSpinsOf(roof)),
    payroll: { employees: [], runs: [] },
    accounting: {},
    store: { funds: 0, city: '', owned: [] },
    staffAccounts: ownStaff,
    contractorApplications: [],
    applications: [],
    alerts: listOf(ws.alerts).filter((a) => staffAlertVisible(a, role, cid)),
    messenger: { ...(ws.messenger && typeof ws.messenger === 'object' ? ws.messenger : {}), threads },
    market: { listings },
    tigerStore: staffTigerStore(ws, who, cid, role),
    pawns: pawnsScope(ws, who),
    toolDelivery: toolDeliveryScope(ws, who, cid),
    premium: premiumForRole(ws, who.email),
    tradesbook: book,
    salesChats: {},
    supportTiers: Array.isArray(ws.supportTiers) ? JSON.parse(JSON.stringify(ws.supportTiers)) : [],
    supportRequests: listOf(ws.supportRequests).filter((r) => r && sameEmail(r.byEmail, who?.email)).slice(0, 50),
    receiptScans: isWorker ? [] : listOf(ws.receiptScans).filter((r) => r && String(r.personId || '') === cid),
  };
};
const salesWorkspace = (workspace, who) => {
  const ws = workspace && typeof workspace === 'object' ? workspace : {};
  const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
  const salesId = salesIdFor(ws, who);
  const outRoof = { ...roof };
  outRoof.payouts = [];
  outRoof.contractors = listOf(roof.contractors).map((c) => {
    if (!c || typeof c !== 'object') return c;
    const out = { ...c };
    for (const key of PARTNER_PAY_FIELDS) delete out[key];
    return out;
  });
  outRoof.workOrders = listOf(roof.workOrders).map((w) => {
    if (!w || typeof w !== 'object') return w;
    const out = { ...w };
    for (const key of JOB_PARTNER_PAY_FIELDS) delete out[key];
    return out;
  });
  outRoof.documents = listOf(roof.documents).filter((d) => !SALES_HIDDEN_DOC(d));
  if (roof.subscriptions && typeof roof.subscriptions === 'object') {
    const mine = listOf(roof.subscriptions.seatPayments).filter((p) => p && p.role === 'Sales' && ((salesId && String(p.salesId || '') === salesId) || sameEmail(p.salesEmail, who?.email)));
    outRoof.subscriptions = { ...roof.subscriptions, seatPayments: mine };
  }
  const copy = { ...ws, roofing: outRoof };
  copy.supportTiers = Array.isArray(ws.supportTiers) ? JSON.parse(JSON.stringify(ws.supportTiers)) : [];
  copy.supportRequests = listOf(ws.supportRequests).slice(0, 200).map(cloneJson);
  if (Array.isArray(ws.audit)) copy.audit = ws.audit.filter((line) => !PARTNER_TRAIL_HIDDEN.test(`${line?.action || ''} ${line?.outcome || ''}`));
  if (Array.isArray(ws.alerts)) copy.alerts = ws.alerts.filter((a) => salesAlertVisible(a, who, salesId));
  if (ws.messenger && typeof ws.messenger === 'object' && Array.isArray(ws.messenger.threads)) {
    copy.messenger = { ...ws.messenger, threads: ws.messenger.threads.filter((t) => t && t.partyType === 'sales' && String(t.partyId || '') === salesId) };
  }
  if (ws.salesChats && typeof ws.salesChats === 'object') {
    const mine = {};
    for (const [key, thread] of Object.entries(ws.salesChats)) {
      if (thread && (!thread.salesId || String(thread.salesId) === salesId)) mine[key] = thread;
    }
    copy.salesChats = mine;
  }
  if (ws.payroll && typeof ws.payroll === 'object') copy.payroll = { ...ws.payroll, employees: [], runs: [] };
  return copy;
};
const restoreSalesHidden = (live, workspace, who) => {
  if (!workspace || typeof workspace !== 'object') return workspace;
  const salesId = salesIdFor(live, who);
  const liveRoof = live?.roofing && typeof live.roofing === 'object' ? live.roofing : {};
  const roof = workspace.roofing && typeof workspace.roofing === 'object' ? { ...workspace.roofing } : { ...liveRoof };
  roof.payouts = liveRoof.payouts || [];
  roof.contractors = listOf(roof.contractors).map((c) => {
    const held = listOf(liveRoof.contractors).find((x) => x && c && String(x.id) === String(c.id));
    if (!held) return c;
    const out = { ...c };
    for (const key of [...PARTNER_PAY_FIELDS, ...WHEEL_ROSTER_FIELDS]) {
      if (held[key] !== undefined) out[key] = held[key];
      else delete out[key];
    }
    return out;
  });
  roof.workOrders = listOf(roof.workOrders).map((w) => {
    const held = listOf(liveRoof.workOrders).find((x) => x && w && String(x.id) === String(w.id));
    if (!held) return w;
    const out = { ...w };
    for (const key of JOB_PARTNER_PAY_FIELDS) {
      if (held[key] !== undefined) out[key] = held[key];
      else delete out[key];
    }
    return out;
  });
  const hiddenDocs = listOf(liveRoof.documents).filter(SALES_HIDDEN_DOC);
  if (hiddenDocs.length) {
    const ids = new Set(listOf(roof.documents).map((d) => d && d.id));
    roof.documents = [...hiddenDocs.filter((d) => d && !ids.has(d.id)), ...listOf(roof.documents)];
  }
  /* A sales associate may add a seat payment for their own sales account. Every
     other seat payment and the seat state of other associates stay as the office
     holds them; the associate's own paid state moves only together with a new
     payment row written against their sales account id and email. */
  const liveSeats = listOf(liveRoof.subscriptions && liveRoof.subscriptions.seatPayments);
  const givenSeats = listOf(roof.subscriptions && roof.subscriptions.seatPayments);
  const newOwnSeats = givenSeats.filter((p) => p && p.id && p.role === 'Sales' && salesId && String(p.salesId || '') === salesId && sameEmail(p.salesEmail, who?.email) && !liveSeats.some((x) => x && String(x.id) === String(p.id)));
  if (liveRoof.subscriptions && typeof liveRoof.subscriptions === 'object') {
    roof.subscriptions = { ...(roof.subscriptions && typeof roof.subscriptions === 'object' ? roof.subscriptions : {}), seatPayments: [...liveSeats, ...newOwnSeats.map(cloneJson)] };
  }
  const liveSales = listOf(liveRoof.salesStaff);
  roof.salesStaff = listOf(roof.salesStaff).map((a) => {
    const held = liveSales.find((x) => x && a && String(x.id) === String(a.id));
    if (!held) return a;
    const out = { ...held };
    if (salesId && String(a.id) === salesId && newOwnSeats.length) {
      for (const key of ['seatPaidMonth', 'seatPaidAt', 'seatPaidAmount', 'seatSeats', 'seatMethod', 'subscription']) {
        if (a[key] !== undefined) out[key] = a[key];
      }
    }
    /* A sales associate's own Super XP balance and token history move with
       their own save; another associate's record stays as the office holds it,
       and an office change made after this device read it is not overwritten. */
    if (salesId && String(a.id) === salesId) {
      const newSuper = superHistoryAdded(held.superXpHistory, a.superXpHistory);
      if (newSuper.length) {
        const nextSuper = applySuperHistory(held, newSuper);
        for (const key of [...WHEEL_ROSTER_FIELDS, 'superBidsUsed']) {
          if (nextSuper[key] !== undefined) out[key] = nextSuper[key];
        }
      }
    }
    return out;
  });
  /* Wheel spins, XP rows and Super XP wallets stay in step with the office. */
  roof.xpWheel = { ...(liveRoof.xpWheel && typeof liveRoof.xpWheel === 'object' ? liveRoof.xpWheel : {}), spins: mergeWheelSpins(liveRoof.xpWheel && liveRoof.xpWheel.spins, roof.xpWheel && roof.xpWheel.spins, who) };
  roof.xpEarn = mergeWheelRows(liveRoof.xpEarn, roof.xpEarn, who, live);
  roof.xpSpend = mergeWheelRows(liveRoof.xpSpend, roof.xpSpend, who, live);
  roof.superWallets = mergeSuperWallet(liveRoof.superWallets, roof.superWallets, who);
  workspace.roofing = roof;
  if (live.payroll) workspace.payroll = live.payroll;
  if (Array.isArray(live.audit)) {
    const kept = listOf(workspace.audit);
    const ids = new Set(kept.map((line) => String(line?.id || line?.ref || '')));
    const hidden = live.audit.filter((line) => line && PARTNER_TRAIL_HIDDEN.test(`${line?.action || ''} ${line?.outcome || ''}`) && !ids.has(String(line?.id || line?.ref || '')));
    if (hidden.length) workspace.audit = [...kept, ...hidden];
  }
  if (Array.isArray(live.alerts)) {
    const kept = listOf(workspace.alerts);
    const ids = new Set(kept.map((a) => a && a.id));
    const hiddenAlerts = live.alerts.filter((a) => a && !salesAlertVisible(a, who, salesId) && !ids.has(a.id));
    workspace.alerts = [...hiddenAlerts, ...kept];
  }
  if (live.messenger && typeof live.messenger === 'object') {
    const kept = workspace.messenger && typeof workspace.messenger === 'object' ? workspace.messenger : live.messenger;
    const keptThreads = listOf(kept.threads);
    const ids = new Set(keptThreads.map((t) => t && t.id));
    const hiddenThreads = listOf(live.messenger.threads).filter((t) => t && !(t.partyType === 'sales' && String(t.partyId || '') === salesId) && !ids.has(t.id));
    workspace.messenger = { ...live.messenger, ...kept, threads: [...hiddenThreads, ...keptThreads] };
  }
  return workspace;
};
const mergeRoleList = (liveList, baseList, incList, canAdd, canUpdate) => {
  const out = [...listOf(liveList)];
  const baseMap = new Map(listOf(baseList).map((x) => [x && x.id, JSON.stringify(x)]));
  const liveMap = new Map(out.map((x) => [x && x.id, x]));
  for (const row of listOf(incList)) {
    if (!row || !row.id) continue;
    const id = String(row.id);
    const liveRow = liveMap.get(id);
    const bStr = baseMap.get(id);
    const iStr = JSON.stringify(row);
    if (liveRow) {
      if (bStr !== undefined && bStr !== iStr && canUpdate && canUpdate(liveRow, row)) {
        const idx = out.findIndex((x) => x && String(x.id) === id);
        if (idx >= 0) { out[idx] = cloneJson(row); liveMap.set(id, row); }
      }
    } else if (bStr === undefined && canAdd && canAdd(row)) {
      out.unshift(cloneJson(row));
      liveMap.set(id, row);
    }
  }
  return out;
};
const mergeTradesbook = (liveBook, baseBook, incBook, who) => {
  if (!incBook || typeof incBook !== 'object') return liveBook;
  const basePosts = listOf(baseBook?.posts);
  const incPosts = listOf(incBook.posts);
  const livePosts = listOf(liveBook?.posts);
  const myName = lower(who?.name);
  const myEmail = lower(who?.email);
  const nameOf = (p) => lower(p?.author?.name || p?.author || '');
  const mine = (p) => Boolean(p && ((myName && nameOf(p) === myName) || (myEmail && sameEmail(p.authorEmail || p.author?.email, myEmail))));
  const baseMap = new Map(basePosts.map((p) => [p && p.id, JSON.stringify(p)]));
  const liveMap = new Map(livePosts.map((p) => [p && p.id, p]));
  let out = [...livePosts];
  for (const p of incPosts) {
    if (!p || !p.id) continue;
    const liveP = liveMap.get(p.id);
    const bStr = baseMap.get(p.id);
    if (!liveP) {
      if (bStr === undefined && mine(p)) out.unshift(cloneJson(p));
      continue;
    }
    if (mine(liveP)) {
      if (bStr !== JSON.stringify(p)) out = out.map((x) => x && x.id === p.id ? cloneJson(p) : x);
      continue;
    }
    const merged = cloneJson(liveP);
    const baseP = basePosts.find((x) => x && x.id === p.id) || {};
    const incQs = listOf(p.comments);
    const baseQs = listOf(baseP.comments);
    let qs = [...listOf(liveP.comments)];
    for (const q of incQs) {
      if (!q || !q.id) continue;
      const qMine = lower(q?.author?.name || q?.author || '') === myName || sameEmail(q?.author?.email, myEmail);
      if (!qMine) continue;
      if (!qs.some((x) => x && x.id === q.id) && !baseQs.some((x) => x && x.id === q.id)) qs.push(cloneJson(q));
      else if (qs.some((x) => x && x.id === q.id) && !baseQs.some((x) => x && x.id === q.id && JSON.stringify(x) === JSON.stringify(q))) qs = qs.map((x) => x && x.id === q.id ? cloneJson(q) : x);
    }
    for (const b of baseQs) {
      if (b && b.id && (lower(b?.author?.name || b?.author || '') === myName || sameEmail(b?.author?.email, myEmail)) && !incQs.some((q) => q && q.id === b.id)) qs = qs.filter((x) => !x || x.id !== b.id);
    }
    merged.comments = qs;
    for (const side of ['up', 'down']) {
      const liveV = listOf(liveP.votes?.[side]).filter((v) => !(lower(v?.name) === myName && myName));
      const incV = listOf(p.votes?.[side]).filter((v) => lower(v?.name) === myName && myName);
      const baseV = listOf(baseP.votes?.[side]).filter((v) => lower(v?.name) === myName && myName);
      if (JSON.stringify(baseV) !== JSON.stringify(incV)) merged.votes = { ...(liveP.votes || {}), [side]: [...liveV, ...incV] };
    }
    if (liveP.poll && p.poll) {
      const livePoll = { ...liveP.poll };
      const votes = { ...(liveP.poll.votes || {}) };
      let pvChanged = false;
      for (const key of Object.keys({ ...(baseP.poll?.votes || {}), ...(p.poll.votes || {}) })) {
        const bv = listOf(baseP.poll?.votes?.[key]).filter((v) => lower(v?.name) === myName && myName);
        const iv = listOf(p.poll.votes?.[key]).filter((v) => lower(v?.name) === myName && myName);
        if (JSON.stringify(bv) !== JSON.stringify(iv)) {
          votes[key] = [...listOf(liveP.poll.votes?.[key]).filter((v) => !(lower(v?.name) === myName && myName)), ...iv];
          pvChanged = true;
        }
      }
      if (pvChanged) { livePoll.votes = votes; merged.poll = livePoll; }
    }
    if (JSON.stringify(merged) !== JSON.stringify(liveP)) out = out.map((x) => x && x.id === p.id ? merged : x);
  }
  const incIds = new Set(incPosts.map((p) => p && p.id));
  for (const b of basePosts) {
    if (b && b.id && mine(b) && !incIds.has(b.id) && liveMap.has(b.id)) out = out.filter((x) => !x || x.id !== b.id);
  }
  return { ...incBook, posts: out };
};
const mergeMarketRole = (liveMarket, baseMarket, incMarket, who) => {
  if (!incMarket || typeof incMarket !== 'object') return liveMarket;
  if (JSON.stringify(incMarket) === JSON.stringify(baseMarket)) return liveMarket;
  const email = lower(who?.email);
  const baseList = listOf(baseMarket?.listings);
  const incList = listOf(incMarket.listings);
  const liveList = listOf(liveMarket?.listings);
  const baseMap = new Map(baseList.map((l) => [l && l.id, JSON.stringify(l)]));
  const liveMap = new Map(liveList.map((l) => [l && l.id, l]));
  let out = [...liveList];
  let changed = false;
  for (const l of incList) {
    if (!l || !l.id) continue;
    const liveL = liveMap.get(l.id);
    const bStr = baseMap.get(l.id);
    if (!liveL) {
      if (bStr === undefined && sameEmail(l.sellerEmail, email)) { out.unshift(cloneJson(l)); changed = true; }
      continue;
    }
    const wasLive = String(liveL.status || 'live') !== 'sold';
    if (sameEmail(liveL.sellerEmail, email)) {
      if (bStr !== JSON.stringify(l)) {
        const nowMs = Date.now();
        const nextL = cloneJson(l);
        const mergedChat = marketChatMerge(liveL, l.chat, who, nowMs, true);
        if (mergedChat.length) nextL.chat = mergedChat; else delete nextL.chat;
        const mergedDelivery = marketDeliveryMerge(liveL, l.delivery, who, nowMs, false);
        if (mergedDelivery) nextL.delivery = mergedDelivery; else delete nextL.delivery;
        out = out.map((x) => x && x.id === l.id ? nextL : x);
        changed = true;
      }
      continue;
    }
    const baseL = baseList.find((x) => x && x.id === l.id) || {};
    const merged = cloneJson(liveL);
    const nowMs = Date.now();
    const settle = marketSettleClean(liveL, l, who, nowMs, false);
    if (settle) {
      Object.assign(merged, settle);
    } else {
      if (!liveL.buyerEmail || sameEmail(liveL.buyerEmail, email)) {
        for (const k of ['buyerEmail', 'buyerName', 'status', 'soldAt', 'salePrice', 'fee', 'net', 'xpCovered', 'sellerXpEarned']) {
          if (JSON.stringify(l[k]) !== JSON.stringify(baseL[k])) merged[k] = cloneJson(l[k]);
        }
      }
      const liveBids = listOf(liveL.bids).filter(Boolean);
      const nextBids = liveBids.map(cloneJson);
      let bidsAdded = false;
      const nowMs = Date.now();
      for (const raw of listOf(l.bids)) {
        if (!raw || !raw.id || !sameEmail(raw.bidderEmail, email)) continue;
        if (nextBids.some((b) => b && String(b.id) === String(raw.id))) continue;
        const cleanBid = marketBidClean(liveL, raw, who, nowMs);
        if (!cleanBid) continue;
        nextBids.push(cleanBid);
        bidsAdded = true;
      }
      if (bidsAdded) {
        const lead = marketLeadOf({ bids: nextBids });
        merged.bids = nextBids.map((b) => ({ ...b, status: lead && String(b.id) === String(lead.id) ? 'leading' : 'outbid' }));
        merged.bidCount = nextBids.length;
        if (lead) {
          merged.lastBidAt = lead.at || new Date(nowMs).toISOString();
          merged.highestBid = round2(Number(lead.amount) || 0);
        }
        const incEnd = Date.parse(l.auctionEndsAt || '');
        const liveEnd = Date.parse(liveL.auctionEndsAt || '');
        if (Number.isFinite(incEnd) && incEnd > (Number.isFinite(liveEnd) ? liveEnd : 0) && incEnd > nowMs && incEnd <= nowMs + 48 * 3600 * 1000) {
          merged.auctionEndsAt = new Date(incEnd).toISOString();
        }
      }
    }
    let qs = [...listOf(liveL.questions)];
    const incQs = listOf(l.questions);
    const baseQs = listOf(baseL.questions);
    for (const q of incQs) {
      if (!q || !q.id || !sameEmail(q.byEmail, email)) continue;
      if (!qs.some((x) => x && x.id === q.id) && !baseQs.some((x) => x && x.id === q.id)) qs.push(cloneJson(q));
      else if (qs.some((x) => x && x.id === q.id)) qs = qs.map((x) => x && x.id === q.id ? cloneJson(q) : x);
    }
    for (const b of baseQs) {
      if (b && b.id && sameEmail(b.byEmail, email) && !incQs.some((q) => q && q.id === b.id)) qs = qs.filter((x) => !x || x.id !== b.id);
    }
    merged.questions = qs;
    if (wasLive && l.chat !== undefined) {
      const mergedChat = marketChatMerge(liveL, l.chat, who, nowMs, true);
      if (mergedChat.length) merged.chat = mergedChat; else delete merged.chat;
    }
    if (l.delivery !== undefined) {
      const mergedDelivery = marketDeliveryMerge(merged, l.delivery, who, nowMs, false);
      if (mergedDelivery) merged.delivery = mergedDelivery;
    }
    if (JSON.stringify(merged) !== JSON.stringify(liveL)) { out = out.map((x) => x && x.id === l.id ? merged : x); changed = true; }
  }
  const incIds = new Set(incList.map((l) => l && l.id));
  for (const b of baseList) {
    if (b && b.id && sameEmail(b.sellerEmail, email) && !incIds.has(b.id) && liveMap.has(b.id)) { out = out.filter((x) => !x || x.id !== b.id); changed = true; }
  }
  return changed ? { ...(liveMarket && typeof liveMarket === 'object' ? liveMarket : {}), listings: out } : liveMarket;
};
/* ---------- Tiger Premium ----------
   A membership, its payments and the store reviews. A signed-in customer,
   partner or crew member may add only their own membership payment and their
   own review. The price is worked out again here from the chosen preset, so a
   stale or edited browser copy cannot set the amount. */
const PREMIUM_PLANS_SERVER = {
  month: { id: 'month', label: 'Monthly', days: 30, base: 19.99 },
  quarter: { id: 'quarter', label: 'Quarterly', days: 90, base: 49.99 },
};
const premiumRound2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const premiumPlanOf = (id) => PREMIUM_PLANS_SERVER[id === 'quarter' ? 'quarter' : 'month'];
const premiumServerTotals = (plan) => {
  const base = premiumRound2(plan.base);
  const gst = premiumRound2(base * 0.05);
  return { base, gst, total: premiumRound2(base + gst) };
};
const premiumAddDays = (day, days) => {
  const d = new Date(`${String(day || '').slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
};
const premiumToday = () => new Date().toISOString().slice(0, 10);
const premiumEndsOn = (row) => {
  const day = String(row && row.expiresAt || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T23:59:59Z`).getTime() : 0;
};
const premiumForRole = (ws, email) => {
  const held = ws && ws.premium && typeof ws.premium === 'object' ? ws.premium : null;
  if (!held) return null;
  const key = lower(email);
  const members = {};
  const rawMembers = held.members && typeof held.members === 'object' && !Array.isArray(held.members) ? held.members : {};
  for (const k of Object.keys(rawMembers)) {
    const row = rawMembers[k];
    if (row && typeof row === 'object' && (lower(k) === key || sameEmail(row.email, key))) members[key] = cloneJson(row);
  }
  return {
    plan: held.plan === 'quarter' ? 'quarter' : 'month',
    members,
    reviews: listOf(held.reviews).map(cloneJson),
    payments: listOf(held.payments).filter((p) => p && sameEmail(p.email, email)).map(cloneJson),
    seedVersion: Math.max(1, Number(held.seedVersion) || 0),
  };
};
const cleanPremiumReview = (r, email) => {
  if (!r || typeof r !== 'object') return null;
  const body = safeText(r.body, 1200);
  const rating = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
  if (!body || !rating) return null;
  const own = Boolean(lower(r.email) && sameEmail(r.email, email));
  return {
    id: safeId(r.id, 'PRV'),
    name: safeText(r.name || 'Store customer', 60) || 'Store customer',
    email: own ? lower(email) : '',
    role: safeText(r.role, 60),
    rating,
    title: safeText(r.title || 'Store review', 100) || 'Store review',
    body,
    at: typeof r.at === 'string' && r.at ? r.at.slice(0, 40) : new Date().toISOString(),
  };
};
const mergePremiumRole = (livePremium, incPremium, who, basePremium) => {
  const email = lower(who && who.email);
  if (!email) return null;
  if (incPremium === undefined) return livePremium;
  if (basePremium !== undefined && JSON.stringify(incPremium) === JSON.stringify(basePremium)) return livePremium;
  const held = livePremium && typeof livePremium === 'object' ? livePremium : {};
  const inc = incPremium && typeof incPremium === 'object' ? incPremium : {};
  const out = {
    plan: held.plan === 'quarter' ? 'quarter' : 'month',
    members: held.members && typeof held.members === 'object' && !Array.isArray(held.members) ? { ...held.members } : {},
    reviews: listOf(held.reviews).map(cloneJson),
    payments: listOf(held.payments).map(cloneJson),
    seedVersion: Math.max(1, Number(held.seedVersion) || 0),
  };
  const reviewIds = new Set(out.reviews.map((r) => r && String(r.id)));
  const baseReviews = listOf(basePremium && basePremium.reviews);
  const baseReviewIds = new Set(baseReviews.map((r) => r && String(r.id)));
  const baseReviewStr = new Map(baseReviews.filter((r) => r && r.id).map((r) => [String(r.id), JSON.stringify(r)]));
  for (const raw of listOf(inc.reviews)) {
    const clean = cleanPremiumReview(raw, email);
    if (!clean) continue;
    const own = Boolean(lower(raw.email) && sameEmail(raw.email, email));
    const seed = !lower(raw.email) || String(raw.id || '').startsWith('PRV-SEED');
    if (!own && !seed) continue;
    const id = String(clean.id);
    if (!reviewIds.has(id) && !baseReviewIds.has(id)) {
      out.reviews.unshift(clean);
      reviewIds.add(id);
    } else if (own && reviewIds.has(id) && baseReviewStr.get(id) && baseReviewStr.get(id) !== JSON.stringify(raw)) {
      const at = out.reviews.findIndex((r) => r && String(r.id) === id);
      if (at >= 0) out.reviews[at] = clean;
    }
  }
  out.reviews = out.reviews.slice(0, 1000);
  const payIds = new Set(out.payments.map((p) => p && String(p.id)));
  const basePayIds = new Set(listOf(basePremium && basePremium.payments).map((p) => p && String(p.id)));
  const takePayment = (row) => {
    if (!row || typeof row !== 'object') return;
    const plan = premiumPlanOf(row.planId);
    const totals = premiumServerTotals(plan);
    const myPay = listOf(inc.payments).find((p) => {
      if (!p || !p.email || !sameEmail(p.email, email)) return false;
      const pid = String(p.id || '');
      if (!pid || payIds.has(pid) || basePayIds.has(pid)) return false;
      return pid === String(row.paymentId || '') && premiumPlanOf(p.planId).label === plan.label;
    });
    if (!myPay) return;
    const pid = safeId(myPay.id, 'PRMP');
    if (!pid || payIds.has(pid)) return;
    const now = new Date().toISOString();
    const liveKey = Object.keys(out.members).find((k) => out.members[k] && (lower(k) === email || sameEmail(out.members[k].email, email))) || email;
    const liveRow = out.members[liveKey] || null;
    const liveEnd = liveRow && liveRow.status !== 'cancelled' && premiumEndsOn(liveRow) > Date.now() ? String(liveRow.expiresAt).slice(0, 10) : '';
    const expiresAt = premiumAddDays(liveEnd || premiumToday(), plan.days);
    if (!expiresAt) return;
    const method = row.method === 'store-credit' ? 'store-credit' : 'etransfer';
    out.payments.push({
      id: pid,
      at: now,
      email,
      name: safeText(myPay.name || who.name || '', 80),
      planId: plan.id,
      planLabel: plan.label,
      base: totals.base,
      gst: totals.gst,
      total: totals.total,
      method,
      status: 'paid',
      reference: safeText(myPay.reference, 60) || pid,
      renewedFrom: liveEnd || '',
    });
    if (out.payments.length > 500) out.payments.splice(0, out.payments.length - 500);
    payIds.add(pid);
    for (const k of Object.keys(out.members)) {
      if (out.members[k] && (lower(k) === email || sameEmail(out.members[k].email, email))) delete out.members[k];
    }
    out.members[email] = {
      email,
      name: safeText(row.name || who.name || '', 80),
      planId: plan.id,
      startedAt: liveRow && liveRow.startedAt ? String(liveRow.startedAt).slice(0, 40) : now,
      expiresAt,
      paymentId: pid,
      method,
      status: 'active',
    };
  };
  const incMembers = inc.members && typeof inc.members === 'object' && !Array.isArray(inc.members) ? inc.members : {};
  for (const k of Object.keys(incMembers)) {
    const row = incMembers[k];
    if (row && typeof row === 'object' && (lower(k) === email || sameEmail(row.email, email))) takePayment(row);
  }
  return out;
};
const cleanSavedAddressList = (rows, email) => {
  const who = lower(email);
  if (!who) return [];
  const seen = new Set();
  const out = [];
  for (const row of listOf(rows)) {
    if (!row || typeof row !== 'object' || !sameEmail(row.email, who)) continue;
    const street = safeText(row.street, 120);
    if (!street) continue;
    const clean = {
      id: safeId(row.id, 'TSA'),
      email: who,
      label: safeText(row.label, 40),
      name: safeText(row.name, 80),
      street,
      city: safeText(row.city, 80),
      province: safeText(row.province || 'Alberta', 40) || 'Alberta',
      postal: safeText(row.postal, 20),
      phone: safeText(row.phone, 40),
      at: typeof row.at === 'string' ? row.at.slice(0, 40) : '',
    };
    const key = [clean.name, clean.street, clean.city, clean.province, clean.postal].join('|').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out.slice(0, 10);
};
const mergeSavedAddressesRole = (liveList, incList, baseList, email) => {
  if (JSON.stringify(incList) === JSON.stringify(baseList)) return listOf(liveList);
  const keep = listOf(liveList).filter((a) => a && !sameEmail(a.email, email));
  return [...keep, ...cleanSavedAddressList(incList, email)];
};
const mergeTigerStoreRole = (liveTs, baseTs, incTs, who, cid) => {
  if (!incTs || typeof incTs !== 'object') return liveTs;
  if (JSON.stringify(incTs) === JSON.stringify(baseTs)) return liveTs;
  const email = lower(who?.email);
  const live = liveTs && typeof liveTs === 'object' ? liveTs : {};
  const base = baseTs && typeof baseTs === 'object' ? baseTs : {};
  const ownAd = (a) => Boolean(a && ((cid && String(a.contractorId || '') === cid) || sameEmail(a.advertiserEmail, email)));
  const ownOrder = (o) => Boolean(o && (sameEmail(o.buyerEmail, email) || (cid && (String(o.buyerId || '') === cid || String(o.contractorId || '') === cid))));
  const ownGift = (g) => Boolean(g && (sameEmail(g.buyerEmail, email) || sameEmail(g.recipientEmail, email)));
  const out = { ...live };
  out.ads = mergeRoleList(live.ads, base.ads, incTs.ads, (row) => ownAd(row), (liveRow, row) => ownAd(liveRow) || ownAd(row));
  out.adPayments = mergeRoleList(live.adPayments, base.adPayments, incTs.adPayments, (row) => ownAd(row), (liveRow, row) => ownAd(liveRow) || ownAd(row));
  const liveOrders = listOf(live.orders);
  const baseOrders = listOf(base.orders);
  const addedOrders = listOf(incTs.orders)
    .filter((row) => row && row.id && ownOrder(row) && !liveOrders.some((o) => o && String(o.id) === String(row.id)) && !baseOrders.some((o) => o && String(o.id) === String(row.id)))
    .map((row) => {
      const clean = cloneJson(row);
      clean.id = safeId(row.id, 'TSO');
      clean.qty = Math.max(1, Math.min(20, Math.round(Number(clean.qty) || 1)));
      clean.amountDue = Math.max(0, round2(Number(clean.amountDue) || 0));
      clean.subtotal = Math.max(0, round2(Number(clean.subtotal) || 0));
      clean.creditUsed = Math.max(0, round2(Number(clean.creditUsed) || 0));
      clean.at = clean.at || new Date().toISOString();
      return clean;
    });
  if (addedOrders.length) {
    out.items = tsApplyOrderStock(live.items, addedOrders);
    out.orders = [...addedOrders, ...liveOrders];
  } else {
    out.orders = liveOrders;
  }
  out.giftCards = mergeRoleList(live.giftCards, base.giftCards, incTs.giftCards, (row) => ownGift(row), (liveRow, row) => ownGift(liveRow) || ownGift(row));
  const ownCartKey = (key) => lower(key) === email || (who?.id && String(key) === String(who.id)) || (cid && String(key) === cid);
  const liveCarts = live.carts && typeof live.carts === 'object' ? { ...live.carts } : {};
  const incCarts = incTs.carts && typeof incTs.carts === 'object' ? incTs.carts : {};
  const baseCarts = base.carts && typeof base.carts === 'object' ? base.carts : {};
  for (const key of Object.keys(incCarts)) if (ownCartKey(key)) {
    if (JSON.stringify(incCarts[key]) !== JSON.stringify(baseCarts[key])) liveCarts[key] = cloneJson(incCarts[key]);
  }
  for (const key of Object.keys(baseCarts)) if (ownCartKey(key) && !(key in incCarts)) delete liveCarts[key];
  out.carts = liveCarts;
  out.savedAddresses = mergeSavedAddressesRole(live.savedAddresses, incTs.savedAddresses, base.savedAddresses, email);
  return out;
};
const mergeStaffWorkspace = (live, payload, who) => {
  const role = who.role;
  const base = staffWorkspace(live, who, role);
  const cid = contractorIdFor(live, who);
  if (!cid) return { ok: false, error: 'That account is not linked to a partner yet. Ask the office to check your partner record.' };
  const incomingRaw = payload && payload.data && typeof payload.data === 'object' ? payload.data : {};
  const inc = { ...base };
  for (const key of Object.keys(incomingRaw)) inc[key] = incomingRaw[key];
  const liveRoof = live.roofing && typeof live.roofing === 'object' ? live.roofing : {};
  const baseRoof = base.roofing || {};
  const incRoof = inc.roofing && typeof inc.roofing === 'object' ? inc.roofing : baseRoof;
  const ownJobIds = new Set(listOf(baseRoof.workOrders).filter((w) => jobOwned(w, cid)).map((w) => w && w.id).filter(Boolean));
  const ws = { ...live, roofing: { ...liveRoof } };
  if (JSON.stringify(incRoof) !== JSON.stringify(baseRoof)) {
    const outRoof = { ...ws.roofing };
    const liveJobs = listOf(liveRoof.workOrders);
    const baseJobs = listOf(baseRoof.workOrders);
    const incJobs = listOf(incRoof.workOrders);
    const liveById = new Map(liveJobs.map((w) => [w && w.id, w]));
    let jobsChanged = false;
    const nextJobs = [...liveJobs];
    const STAFF_JOB_FIELDS = ['status', 'installed', 'crewInstalled', 'counts', 'progressPct', 'photos', 'progressPhotos', 'sitePhotos', 'dailyReports', 'reportedPct', 'reportedAt', 'completedAt', 'completedBy', 'completedPct', 'completionNote', 'completionSignature', 'completionPhotos', 'warrantyRegistered', 'contractorContract', 'ticket', 'siteCheckins', 'checkIns', 'crewStart', 'crewStartDate', 'crewArrival'];
    const WORKER_JOB_FIELDS = ['siteCheckins', 'checkIns', 'ticket', 'crewArrival', 'crewInstalled', 'installed'];
    const arrivalRows = [];
    for (const incJob of incJobs) {
      if (!incJob || !incJob.id) continue;
      const liveJob = liveById.get(incJob.id);
      if (!liveJob) continue;
      const own = jobOwned(liveJob, cid);
      const baseJob = baseJobs.find((x) => x && x.id === incJob.id) || {};
      if (JSON.stringify(incJob) === JSON.stringify(baseJob)) continue;
      if (own) {
        if (!liveJob.crewArrival && incJob.crewArrival) arrivalRows.push({ jobId: incJob.id, ...cloneJson(incJob.crewArrival) });
        const fields = role === 'worker' ? WORKER_JOB_FIELDS : STAFF_JOB_FIELDS;
        let merged = null;
        for (const key of fields) {
          if (JSON.stringify(incJob[key]) === JSON.stringify(baseJob[key])) continue;
          if (!merged) merged = cloneJson(liveJob);
          if (incJob[key] === undefined) delete merged[key];
          else if (key === 'status' && !['awarded', 'progress', 'in progress', 'completed', 'open'].includes(String(incJob[key]))) continue;
          else merged[key] = cloneJson(incJob[key]);
        }
        if (merged) {
          const idx = nextJobs.findIndex((w) => w && w.id === incJob.id);
          if (idx >= 0) { nextJobs[idx] = merged; jobsChanged = true; }
        }
        continue;
      }
      const liveA = liveJob.auction && typeof liveJob.auction === 'object' ? liveJob.auction : {};
      const baseA = baseJob.auction && typeof baseJob.auction === 'object' ? baseJob.auction : {};
      const incA = incJob.auction && typeof incJob.auction === 'object' ? incJob.auction : {};
      let merged = null;
      const ensureMerged = () => { if (!merged) merged = cloneJson(liveJob); return merged; };
      const baseOwnBids = listOf(baseA.bids).filter((b) => b && String(b.contractorId) === cid);
      const incOwnBids = listOf(incA.bids).filter((b) => b && String(b.contractorId) === cid);
      if (JSON.stringify(baseOwnBids) !== JSON.stringify(incOwnBids)) {
        const m = ensureMerged();
        const au = m.auction && typeof m.auction === 'object' ? { ...m.auction } : {};
        au.bids = [...listOf(au.bids).filter((b) => b && String(b.contractorId) !== cid), ...incOwnBids.map(cloneJson)];
        au.bidsCount = au.bids.length;
        m.auction = au;
      }
      for (const mapKey of ['autoCutOptIn', 'autoBidAt', 'bidLocks']) {
        const bv = baseA[mapKey] && typeof baseA[mapKey] === 'object' ? baseA[mapKey][cid] : undefined;
        const iv = incA[mapKey] && typeof incA[mapKey] === 'object' ? incA[mapKey][cid] : undefined;
        if (JSON.stringify(bv) !== JSON.stringify(iv)) {
          const m = ensureMerged();
          const au = m.auction && typeof m.auction === 'object' ? { ...m.auction } : {};
          const map = au[mapKey] && typeof au[mapKey] === 'object' ? { ...au[mapKey] } : {};
          if (iv === undefined) delete map[cid];
          else map[cid] = cloneJson(iv);
          au[mapKey] = map;
          m.auction = au;
        }
      }
      if (merged) {
        const idx = nextJobs.findIndex((w) => w && w.id === incJob.id);
        if (idx >= 0) { nextJobs[idx] = merged; jobsChanged = true; }
      }
    }
    if (jobsChanged) outRoof.workOrders = nextJobs;
    const baseOwnC = listOf(baseRoof.contractors).find((c) => c && String(c.id) === cid);
    const incOwnC = listOf(incRoof.contractors).find((c) => c && String(c.id) === cid);
    if (baseOwnC && incOwnC && JSON.stringify(baseOwnC) !== JSON.stringify(incOwnC)) {
      const liveC = listOf(ws.roofing.contractors).find((c) => c && String(c.id) === cid);
      if (liveC) {
        const allowed = role === 'worker'
          ? ['jobsDone', 'bundlesDay', 'bundlesWeek', 'bundlesMonth']
          : ['walletBalance', 'walletTxns', 'gstRegistered', 'jobsDone', 'bundlesDay', 'bundlesWeek', 'bundlesMonth', 'seatPaidMonth', 'seatPaidAt', 'seatPaidAmount', 'seatSeats', 'seatMethod', 'subscription', 'onTime', 'arrivalStats', 'arrivalLog'];
        let mergedC = null;
        for (const key of allowed) {
          if (JSON.stringify(baseOwnC[key]) === JSON.stringify(incOwnC[key])) continue;
          if (!mergedC) mergedC = cloneJson(liveC);
          if (incOwnC[key] === undefined) delete mergedC[key];
          else mergedC[key] = cloneJson(incOwnC[key]);
        }
        /* Super XP moves only by the new history rows this account wrote. */
        if (role !== 'worker') {
          const newSuper = superHistoryAdded(liveC.superXpHistory, incOwnC.superXpHistory);
          if (newSuper.length) {
            if (!mergedC) mergedC = cloneJson(liveC);
            const nextSuper = applySuperHistory(liveC, newSuper);
            for (const key of [...WHEEL_ROSTER_FIELDS, 'superBidsUsed']) {
              if (nextSuper[key] !== undefined) mergedC[key] = nextSuper[key];
            }
          }
        }
        if (mergedC) outRoof.contractors = listOf(ws.roofing.contractors).map((c) => c && String(c.id) === cid ? mergedC : c);
      }
    }
    /* A worker check-in sets the job's first arrival. Roll it into the partner's
       on-time stat on the office copy so partner cards and customer stats follow. */
    if (arrivalRows.length) {
      const liveC = listOf(outRoof.contractors).find((c) => c && String(c.id) === cid);
      if (liveC) {
        const mergedC = cloneJson(liveC);
        if (!mergedC.arrivalStats || typeof mergedC.arrivalStats !== 'object') {
          const baseTotal = Math.max(5, Math.min(50, Number(mergedC.jobsDone) || 20));
          const pct0 = Math.min(100, Math.max(0, Number(mergedC.onTime) || 0));
          mergedC.arrivalStats = { onTime: Math.round(pct0 * baseTotal / 100), total: baseTotal, logged: 0, lateMinutes: 0 };
        }
        const stat = mergedC.arrivalStats;
        for (const row of arrivalRows) {
          stat.total = (Number(stat.total) || 0) + 1;
          stat.onTime = Number(stat.onTime) || 0;
          if (row.onTime) stat.onTime += 1;
          else stat.lateMinutes = (Number(stat.lateMinutes) || 0) + (Number(row.lateMinutes) || 0);
          stat.logged = (Number(stat.logged) || 0) + 1;
          mergedC.onTime = Math.round(100 * stat.onTime / Math.max(1, stat.total));
          mergedC.arrivalLog = Array.isArray(mergedC.arrivalLog) ? mergedC.arrivalLog : [];
          mergedC.arrivalLog.unshift({ jobId: row.jobId, at: row.at || '', onTime: Boolean(row.onTime), lateMinutes: Number(row.lateMinutes) || 0, scheduledDate: row.scheduledDate || '', scheduledTime: row.scheduledTime || '', by: row.by || '' });
          mergedC.arrivalLog = mergedC.arrivalLog.slice(0, 50);
        }
        outRoof.contractors = listOf(outRoof.contractors).map((c) => c && String(c.id) === cid ? mergedC : c);
      }
    }
    const ownJobAllowed = (row) => Boolean(row && ownJobIds.has(row.woId));
    if (JSON.stringify(incRoof.dailyProgress) !== JSON.stringify(baseRoof.dailyProgress)) {
      outRoof.dailyProgress = mergeRoleList(liveRoof.dailyProgress, baseRoof.dailyProgress, incRoof.dailyProgress, (row) => ownJobAllowed(row), (liveRow, row) => ownJobAllowed(liveRow) && ownJobAllowed(row));
    }
    if (JSON.stringify(incRoof.safetySignoffs) !== JSON.stringify(baseRoof.safetySignoffs)) {
      outRoof.safetySignoffs = mergeRoleList(liveRoof.safetySignoffs, baseRoof.safetySignoffs, incRoof.safetySignoffs, (row) => ownJobAllowed(row), null);
    }
    if (JSON.stringify(incRoof.crewLog) !== JSON.stringify(baseRoof.crewLog)) {
      outRoof.crewLog = mergeRoleList(liveRoof.crewLog, baseRoof.crewLog, incRoof.crewLog, (row) => ownJobAllowed(row), null);
    }
    if (JSON.stringify(incRoof.crewStatsNotes) !== JSON.stringify(baseRoof.crewStatsNotes)) {
      const ownNote = (row) => Boolean(row && String(row.partnerId || '') === cid);
      outRoof.crewStatsNotes = mergeRoleList(liveRoof.crewStatsNotes, baseRoof.crewStatsNotes, incRoof.crewStatsNotes, ownNote, (liveRow, row) => ownNote(liveRow) && ownNote(row));
    }
    if (JSON.stringify(incRoof.documents) !== JSON.stringify(baseRoof.documents)) {
      const docCanAdd = (row) => {
        if (!ownJobAllowed(row)) return false;
        if (SALES_HIDDEN_DOC(row)) return role !== 'worker' && row.kind !== 'contractor payment';
        if (['invoice', 'receipt', 'quote', 'estimate', 'contract', 'escrow', 'statement', 'customer'].includes(String(row.kind || ''))) return false;
        const label = `${row.kind || ''} ${row.typeLabel || ''} ${row.name || ''}`;
        return !(/invoice|receipt|estimate|quote|customer contract|escrow|statement/i.test(label) && !/payout|award|partner subcontractor|contractor payment|holdback/i.test(label));
      };
      outRoof.documents = mergeRoleList(liveRoof.documents, baseRoof.documents, incRoof.documents, docCanAdd, null);
    }
    if (JSON.stringify(incRoof.emails) !== JSON.stringify(baseRoof.emails)) {
      outRoof.emails = mergeRoleList(liveRoof.emails, baseRoof.emails, incRoof.emails, (row) => Boolean(row && ownJobIds.has(row.woId) && String(row.to || '').trim().length > 3), null);
    }
    /* Wheel spins, XP earn and spend rows and wheel-only Super XP wallets:
       the office copy plus this account's own new rows. */
    outRoof.xpWheel = { ...(liveRoof.xpWheel && typeof liveRoof.xpWheel === 'object' ? liveRoof.xpWheel : {}), spins: mergeWheelSpins(liveRoof.xpWheel && liveRoof.xpWheel.spins, incRoof.xpWheel && incRoof.xpWheel.spins, who) };
    outRoof.xpEarn = mergeWheelRows(liveRoof.xpEarn, incRoof.xpEarn, who, ws);
    outRoof.xpSpend = mergeWheelRows(liveRoof.xpSpend, incRoof.xpSpend, who, ws);
    outRoof.superWallets = mergeSuperWallet(liveRoof.superWallets, incRoof.superWallets, who);
    const seatBase = listOf(baseRoof.subscriptions?.seatPayments).filter((p) => p && String(p.contractorId || '') === cid);
    const seatInc = listOf(incRoof.subscriptions?.seatPayments).filter((p) => p && String(p.contractorId || '') === cid);
    if (JSON.stringify(seatBase) !== JSON.stringify(seatInc)) {
      const liveSeats = listOf(liveRoof.subscriptions?.seatPayments);
      const added = seatInc.filter((p) => p && !liveSeats.some((x) => x && String(x.id) === String(p.id)) && !seatBase.some((x) => x && String(x.id) === String(p.id)));
      if (added.length) outRoof.subscriptions = { ...(liveRoof.subscriptions && typeof liveRoof.subscriptions === 'object' ? liveRoof.subscriptions : {}), seatPayments: [...liveSeats, ...added.filter(cloneJson)] };
    }
    ws.roofing = outRoof;
  }
  /* This account's new wheel and Super XP audit lines go into the office trail. */
  if (JSON.stringify(inc.audit) !== JSON.stringify(base.audit)) {
    const heldAudit = listOf(ws.audit);
    const heldAuditIds = new Set(heldAudit.map((line) => String((line && (line.id || line.ref)) || '')));
    const ownSpinRefs = new Set(wheelSpinsOf(incRoof).filter((spin) => wheelSpinIsMine(spin, who)).map((spin) => String(spin.auditRef || '')).filter(Boolean));
    const addedAudit = wheelAuditLines(inc).filter((line) => line && (line.id || line.ref) && !heldAuditIds.has(String(line.id || line.ref))
      && ((line.actorEmail && sameEmail(line.actorEmail, who?.email)) || ownSpinRefs.has(String(line.ref || ''))));
    if (addedAudit.length) {
      ws.auditSeq = Math.max(Number(ws.auditSeq) || 1042, ...addedAudit.map((line) => { const m = String(line.ref || '').match(/^AUD-(\d+)/); return m ? Number(m[1]) : 0; })) + 1;
      ws.audit = [...addedAudit.map(cloneJson), ...heldAudit];
    }
  }
  if (JSON.stringify(inc.alerts) !== JSON.stringify(base.alerts)) {
    const liveAlerts = listOf(ws.alerts);
    const baseMap = new Map(listOf(base.alerts).map((a) => [a && a.id, JSON.stringify(a)]));
    const liveMap = new Map(liveAlerts.map((a) => [a && a.id, a]));
    const outAlerts = [...liveAlerts];
    for (const a of listOf(inc.alerts)) {
      if (!a || !a.id) continue;
      const liveA = liveMap.get(a.id);
      const bStr = baseMap.get(a.id);
      if (!liveA) {
        if (bStr === undefined) { outAlerts.unshift(cloneJson(a)); liveMap.set(a.id, a); }
      } else if (bStr !== JSON.stringify(a) && staffAlertVisible(liveA, role, cid)) {
        const idx = outAlerts.findIndex((x) => x && x.id === a.id);
        if (idx >= 0) outAlerts[idx] = { ...liveA, read: Boolean(a.read) };
      }
    }
    ws.alerts = outAlerts.slice(0, 2000);
  }
  if (JSON.stringify(inc.messenger) !== JSON.stringify(base.messenger)) {
    const liveBox = ws.messenger && typeof ws.messenger === 'object' ? ws.messenger : { threads: [] };
    const liveThreads = listOf(liveBox.threads);
    const incThreads = listOf(inc.messenger?.threads);
    let changed = false;
    const nextThreads = liveThreads.map((t) => {
      if (!t || t.partyType !== 'contractor' || String(t.partyId || '') !== cid) return t;
      const incT = incThreads.find((x) => x && x.id === t.id);
      if (!incT) return t;
      const seen = new Set(listOf(t.messages).map((m) => m && m.id));
      const added = listOf(incT.messages).filter((m) => m && m.id && !seen.has(m.id) && m.from === 'party' && safeText(m.body, 2000));
      if (!added.length) return t;
      changed = true;
      return { ...t, messages: [...listOf(t.messages), ...added.map((m) => ({ id: safeId(m.id, 'MM'), from: 'party', at: new Date().toISOString(), body: safeText(m.body, 2000), author: safeText(m.author, 120), photo: typeof m.photo === 'string' ? m.photo.slice(0, 2500000) : '' }))], updatedAt: new Date().toISOString() };
    });
    if (changed) ws.messenger = { ...liveBox, threads: nextThreads };
  }
  if (JSON.stringify(inc.market) !== JSON.stringify(base.market)) {
    const mergedMarket = mergeMarketRole(ws.market, base.market, inc.market, who);
    if (mergedMarket !== ws.market) ws.market = mergedMarket;
  }
  if (JSON.stringify(inc.tigerStore) !== JSON.stringify(base.tigerStore)) {
    const mergedTs = mergeTigerStoreRole(ws.tigerStore, base.tigerStore, inc.tigerStore, who, cid);
    if (mergedTs !== ws.tigerStore) ws.tigerStore = mergedTs;
  }
  if (JSON.stringify(inc.toolDelivery) !== JSON.stringify(base.toolDelivery)) {
    const mergedTl = mergeToolDeliveryRole(ws.toolDelivery, inc.toolDelivery, who, cid);
    if (mergedTl !== ws.toolDelivery) ws.toolDelivery = mergedTl;
  }
  if (JSON.stringify(inc.pawns) !== JSON.stringify(base.pawns)) {
    const mergedPawns = mergePawnsRole(ws.pawns, inc.pawns, who);
    if (mergedPawns !== ws.pawns) ws.pawns = mergedPawns;
  }
  if (JSON.stringify(inc.tradesbook) !== JSON.stringify(base.tradesbook)) {
    const mergedBook = mergeTradesbook(ws.tradesbook, base.tradesbook, inc.tradesbook, who);
    if (mergedBook !== ws.tradesbook) ws.tradesbook = mergedBook;
  }
  if (role === 'contractor' && JSON.stringify(inc.receiptScans) !== JSON.stringify(base.receiptScans)) {
    const liveScans = listOf(ws.receiptScans);
    const liveIds = new Set(liveScans.map((r) => r && r.id));
    const added = listOf(inc.receiptScans).filter((r) => r && r.id && !liveIds.has(r.id) && String(r.personId || '') === cid && !listOf(base.receiptScans).some((b) => b && b.id === r.id));
    if (added.length) {
      ws.receiptScans = [...added.map(cloneJson), ...liveScans];
      const addedIds = new Set(added.map((r) => String(r.id)));
      const liveAccounting = ws.accounting && typeof ws.accounting === 'object' ? ws.accounting : {};
      const liveExpenses = listOf(liveAccounting.expenses);
      const incExpenses = listOf(inc.accounting?.expenses);
      const newExpenses = incExpenses.filter((e) => e && addedIds.has(String(e.receiptId || '').replace(/^PRX-/, '')) && String(e.partnerId || '') === cid && !liveExpenses.some((x) => x && String(x.id) === String(e.id)));
      if (newExpenses.length) ws.accounting = { ...liveAccounting, expenses: [...newExpenses.map(cloneJson), ...liveExpenses] };
    }
  }
  if (inc.premium !== undefined && JSON.stringify(inc.premium) !== JSON.stringify(base.premium)) {
    const mergedPremium = mergePremiumRole(ws.premium, inc.premium, who, base.premium);
    if (mergedPremium) ws.premium = mergedPremium;
  }
  return { ok: true, workspace: ws };
};


/* ---------- ad tracking ---------- */
/* Live cards count views, clicks, button presses and video plays at the server.
   The counts live in the office record and are saved by one small serialized
   write per event. The client never increments these numbers; a save from a
   phone keeps the office's numbers and gives a new ad zeroes. */
const AD_TRACK_PAGES = ['store', 'welcome', 'partners', 'auctions', 'customer'];
const AD_TRACK_TYPES = ['impression', 'click', 'cta', 'video_play'];
const AD_TRACK_LIMITS = {
  minuteMs: 60_000,
  hourMs: 60 * 60_000,
  ipMinute: 30,
  ipHour: 300,
  adMinute: 12,
  adHour: 120,
  impressionMs: 30 * 60_000,
  videoMs: 10 * 60_000,
};
const adTrackCount = (value) => {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 1_000_000_000) : 0;
};
const adTrackZero = () => ({ impressions: 0, clicks: 0, ctaClicks: 0, videoPlays: 0 });
const adTrackBucket = (raw) => ({
  impressions: adTrackCount(raw && (raw.impressions ?? raw.views)),
  clicks: adTrackCount(raw && raw.clicks),
  ctaClicks: adTrackCount(raw && raw.ctaClicks),
  videoPlays: adTrackCount(raw && raw.videoPlays),
});
const adTrackEmpty = () => ({
  impressions: 0,
  clicks: 0,
  ctaClicks: 0,
  videoPlays: 0,
  byPage: {},
  byVariant: { A: adTrackZero(), B: adTrackZero() },
  daily: {},
  updatedAt: '',
});
const adTrackNorm = (raw) => {
  const m = raw && typeof raw === 'object' ? raw : {};
  const out = {
    impressions: adTrackCount(m.impressions ?? m.views),
    clicks: adTrackCount(m.clicks),
    ctaClicks: adTrackCount(m.ctaClicks),
    videoPlays: adTrackCount(m.videoPlays),
    byPage: {},
    byVariant: {
      A: adTrackBucket(m.byVariant && m.byVariant.A),
      B: adTrackBucket(m.byVariant && m.byVariant.B),
    },
    daily: {},
    updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt.slice(0, 40) : '',
  };
  if (m.byPage && typeof m.byPage === 'object' && !Array.isArray(m.byPage)) {
    for (const page of Object.keys(m.byPage)) {
      if (AD_TRACK_PAGES.includes(page)) out.byPage[page] = adTrackBucket(m.byPage[page]);
    }
  }
  if (m.daily && typeof m.daily === 'object' && !Array.isArray(m.daily)) {
    for (const day of Object.keys(m.daily).filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key)).sort().slice(-60)) {
      out.daily[day] = adTrackBucket(m.daily[day]);
    }
  }
  return out;
};
const adTrackBump = (bucket, type) => {
  if (type === 'impression') bucket.impressions += 1;
  else if (type === 'click') bucket.clicks += 1;
  else if (type === 'cta') { bucket.clicks += 1; bucket.ctaClicks += 1; }
  else if (type === 'video_play') bucket.videoPlays += 1;
  return bucket;
};
const adTrackIncrement = (raw, type, page, variant, now) => {
  const m = adTrackNorm(raw);
  if (type === 'impression') m.impressions += 1;
  else if (type === 'click') m.clicks += 1;
  else if (type === 'cta') { m.clicks += 1; m.ctaClicks += 1; }
  else if (type === 'video_play') m.videoPlays += 1;
  m.byVariant[variant] = adTrackBump(adTrackBucket(m.byVariant[variant]), type);
  m.byPage[page] = adTrackBump(adTrackBucket(m.byPage[page]), type);
  const day = new Date(now).toISOString().slice(0, 10);
  m.daily[day] = adTrackBump(adTrackBucket(m.daily[day]), type);
  const days = Object.keys(m.daily).sort();
  if (days.length > 60) for (const old of days.slice(0, days.length - 60)) delete m.daily[old];
  m.updatedAt = new Date(now).toISOString();
  return m;
};
const adTrackIsLive = (ad, page, now) => {
  if (!ad || typeof ad !== 'object') return false;
  if (String(ad.status || '') !== 'approved' || ad.active === false) return false;
  if (adGuardCopyUnsafe(ad) || !adGuardMediaOk(ad)) return false;
  if (Array.isArray(ad.pages) && !ad.pages.includes(page)) return false;
  if (ad.expiresAt) {
    const exp = new Date(ad.expiresAt).getTime();
    if (!Number.isFinite(exp) || exp <= now) return false;
  }
  const today = new Date(now).toISOString().slice(0, 10);
  const sch = ad.schedule && typeof ad.schedule === 'object' ? ad.schedule : null;
  if (sch && /^\d{4}-\d{2}-\d{2}$/.test(String(sch.startDate || '')) && today < String(sch.startDate)) return false;
  if (sch && /^\d{4}-\d{2}-\d{2}$/.test(String(sch.endDate || '')) && today > String(sch.endDate)) return false;
  return true;
};
/* Public online booking: the page sends one request without an account. The
   office reads it in the quote inbox as a new lead with the day and time the
   customer picked. */
const BOOKING_SERVICES = [
  'Roofing', 'Siding', 'Masonry stone', 'Solar PV', 'Heating & cooling', 'Electrical',
  'Plumbing', 'Steamfitting', 'Carpentry', 'Drywall', 'Welding', 'Windows & doors',
  'Eavestrough', 'Painting', 'Insulation & air sealing', 'Concrete flatwork',
];
const BOOKING_SLOTS = ['8:00 AM \u2013 10:00 AM', '10:00 AM \u2013 12:00 PM', '12:00 PM \u2013 2:00 PM', '2:00 PM \u2013 4:00 PM', '4:00 PM \u2013 6:00 PM'];
const BOOKING_DAYS_AHEAD = 90;
const BOOKING_IP_HOUR = 8;
const BOOKING_HOUR_MS = 60 * 60 * 1000;
const bookingText = (value, max) => String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const bookingAlbertaToday = (now = Date.now()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
const bookingDateOk = (date, today) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) return false;
  const day = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date) return false;
  const max = new Date(`${today}T12:00:00Z`);
  max.setUTCDate(max.getUTCDate() + BOOKING_DAYS_AHEAD);
  return day.getTime() <= max.getTime();
};
const bookingDayText = (date) => {
  const day = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(day.getTime()) ? String(date || '') : new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(day);
};
const bookingSmsText = (b) => `Tiger Striped: Your ${b.trade || 'service'} visit on ${bookingDayText(b.preferredDate)} at ${b.preferredSlot || 'the requested time'} is confirmed. Reply STOP to opt out.`;
const bookingCityOf = (address) => {
  const text = String(address || '').toLowerCase();
  return ['Calgary', 'Edmonton', 'Red Deer', 'Lethbridge', 'Airdrie', 'Cochrane', 'Okotoks', 'Spruce Grove', 'St. Albert', 'Grande Prairie', 'Medicine Hat', 'Brooks', 'Camrose', 'Whitecourt', 'Stettler', 'Sylvan Lake', 'Fort McMurray']
    .find((city) => text.includes(city.toLowerCase())) || 'Calgary';
};
const bookingRateAllow = (track, ip, now) => {
  const rows = track && typeof track === 'object' ? track : {};
  const key = `ip:${ip}`;
  const row = rows[key];
  const fresh = !row || now - Number(row.start) >= BOOKING_HOUR_MS;
  if (!fresh && Number(row.count) >= BOOKING_IP_HOUR) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((Number(row.start) + BOOKING_HOUR_MS - now) / 1000)) };
  }
  if (fresh) rows[key] = { start: now, count: 1 };
  else rows[key].count = Number(row.count) + 1;
  const keys = Object.keys(rows);
  if (keys.length > 500) {
    keys.sort((a, b) => Number(rows[a].start) - Number(rows[b].start));
    keys.slice(0, keys.length - 500).forEach((old) => { delete rows[old]; });
  }
  return { ok: true, rows };
};

/* An online booking waits for the office to confirm it. When it is still open
   after two hours, the office gets a reminder email; then one reminder every
   twelve hours, at most three times, until the booking is confirmed or closed. */
const BOOKING_REMIND_FIRST_MS = 2 * BOOKING_HOUR_MS;
const BOOKING_REMIND_GAP_MS = 12 * BOOKING_HOUR_MS;
const BOOKING_REMIND_MAX = 3;
const bookingLinkBase = (origin) => String(origin || '').replace(/\/+$/, '');
const bookingConfirmLink = (origin, id) => {
  const base = bookingLinkBase(origin);
  return base ? `${base}/#/quotes?confirm=${encodeURIComponent(id)}` : '';
};
const bookingOpen = (q) => Boolean(q && q.booking && !q.bookingConfirmed
  && !['closed', 'withdrawn'].includes(String(q.status || '').toLowerCase()));
const bookingReminderLines = (q, origin) => {
  const base = bookingLinkBase(origin);
  const lines = [
    `Online booking ${q.id} is still waiting for the office to confirm it.`,
    '',
    `Reference: ${q.id}`,
    `Name: ${q.name || ''}`,
    `Phone: ${q.phone || ''}`,
    `Text message when confirmed: ${q.textOptIn === true ? `Yes, to ${q.phone || ''}` : 'No'}`,
    `Email: ${q.email || 'Not given'}`,
    `Service: ${q.trade || 'Service'}`,
    `Address: ${q.address || ''}${q.city ? `, ${q.city}` : ''}`,
    `Preferred day: ${bookingDayText(q.preferredDate)}`,
    `Preferred time: ${q.preferredSlot || ''}`,
    `Notes: ${q.description || 'None'}`,
    '',
    'This is a request, not a confirmed time. The customer waits for a call to confirm the visit.',
  ];
  const confirmLink = bookingConfirmLink(origin, q.id);
  if (confirmLink) {
    lines.push(
      '',
      `Confirm this booking: ${confirmLink}`,
      "The link opens the office quote inbox. Sign in if asked. The link confirms the booking and sends the customer's text message if they asked for one.",
    );
  }
  if (base) lines.push('', `Open the office quote inbox: ${base}/#/quotes`);
  return lines.join('\n');
};
/* Send the reminder emails that are due. The reminder record lastAt keeps a
   double scan from emailing twice, and a confirmed or closed booking is never
   reminded. Only the booking reminder record changes; the office workspace and
   its revision stay as they are. */
export async function sweepBookingReminders({ store, email, appOrigin = '', ownerEmail = '', now = Date.now(), db = null } = {}) {
  if (!store || !email) return { reminded: [] };
  const today = bookingAlbertaToday(now);
  const collect = (doc) => {
    const ws = doc && doc.workspace && typeof doc.workspace === 'object' ? doc.workspace : {};
    const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
    const list = Array.isArray(roof.quoteRequests) ? roof.quoteRequests : [];
    const sent = doc && doc.booking && doc.booking.remind && typeof doc.booking.remind === 'object' ? doc.booking.remind : {};
    const confirmed = doc && doc.booking && doc.booking.confirm && typeof doc.booking.confirm === 'object' ? doc.booking.confirm : {};
    const out = [];
    for (const q of list) {
      if (!bookingOpen(q) || confirmed[q.id]) continue;
      if (q.preferredDate && String(q.preferredDate) < today) continue;
      const created = Date.parse(q.at || '');
      if (!Number.isFinite(created) || now - created < BOOKING_REMIND_FIRST_MS) continue;
      const prev = sent[q.id] && typeof sent[q.id] === 'object' ? sent[q.id] : {};
      const count = Number(prev.count) || 0;
      if (count >= BOOKING_REMIND_MAX) continue;
      const last = Date.parse(prev.lastAt || '');
      if (count > 0 && Number.isFinite(last) && now - last < BOOKING_REMIND_GAP_MS) continue;
      out.push({ id: q.id, count: count + 1, booking: { ...q } });
    }
    return { out, ws };
  };
  const first = collect(db || await store.read());
  if (!first.out.length) return { reminded: [] };
  const inboxOf = (ws) => String((ws && ws.ownerEmail) || (ws && ws.profile && ws.profile.contactEmail) || ownerEmail || '').trim().toLowerCase();
  if (!inboxOf(first.ws)) return { reminded: [] };
  const claimed = [];
  let inbox = '';
  await store.update((doc) => {
    const due = collect(doc);
    inbox = inboxOf(due.ws);
    if (!due.out.length || !inbox) return;
    doc.booking = doc.booking && typeof doc.booking === 'object' && !Array.isArray(doc.booking) ? doc.booking : {};
    doc.booking.remind = doc.booking.remind && typeof doc.booking.remind === 'object' && !Array.isArray(doc.booking.remind) ? doc.booking.remind : {};
    const at = new Date(now).toISOString();
    for (const item of due.out) {
      const prev = doc.booking.remind[item.id] && typeof doc.booking.remind[item.id] === 'object' ? doc.booking.remind[item.id] : {};
      doc.booking.remind[item.id] = { count: item.count, firstAt: prev.firstAt || at, lastAt: at };
      claimed.push(item.booking);
    }
  });
  for (const q of claimed) {
    try {
      await email.send({
        to: inbox,
        subject: `Reminder: online booking ${q.id} still needs confirmation`,
        text: bookingReminderLines(q, appOrigin),
      });
    } catch (err) {
      /* The office still sees the waiting booking in the app; try again later. */
    }
  }
  return { reminded: claimed.map((q) => q.id) };
}
/* A closed job earns one short message asking the customer for a Google review.
   The Google review link lives in the office settings (roofing.googleReviewUrl).
   The email goes to the customer address on file. A
   text goes only when the office recorded that the customer agreed to review
   texts (reviewTextOptIn on the job or the customer file), because a customer
   who agreed to a confirmation text did not agree to this one. Each job is
   asked once; a failed try is tried again up to three times, twelve hours
   apart. The send record lives in doc.reviewAsk, so the office workspace and
   its revision stay as they are. */
const REVIEW_ASK_MAX_TRIES = 3;
const REVIEW_ASK_GAP_MS = 12 * BOOKING_HOUR_MS;
const REVIEW_ASK_LINK = /^https?:\/\/[^\s]+$/i;
const reviewAskLink = (ws) => {
  const raw = String((ws && ws.roofing && ws.roofing.googleReviewUrl) || '').trim();
  return REVIEW_ASK_LINK.test(raw) ? raw : '';
};
const reviewAskOf = (db) => (db && db.reviewAsk && typeof db.reviewAsk === 'object' && !Array.isArray(db.reviewAsk) ? db.reviewAsk : {});
const reviewAskDone = (w) => Boolean(w && w.id && !w.erasedAt && !w.archivedAt
  && ['completed', 'complete'].includes(String(w.status || '').toLowerCase()));
const reviewAskEmailText = ({ name, link, jobId, business }) => [
  `Hello ${name || 'there'},`,
  '',
  `Thank you for choosing ${business}. Your job${jobId ? ` (${jobId})` : ''} is closed.`,
  '',
  'Would you take a minute to leave us a Google review? A short, honest note helps our crew and helps the next homeowner know who to trust.',
  '',
  `Leave a review here: ${link}`,
  '',
  'If anything about the work is not right, call the office first so we can fix it.',
  '',
  business,
].join('\n');
const reviewAskSmsText = ({ link, business }) =>
  `${business}: Thanks for choosing us. Would you leave us a short Google review? It takes a minute: ${link} Reply STOP to opt out.`;
const reviewAskContact = (ws, w) => {
  const customers = Array.isArray(ws && ws.customers) ? ws.customers : [];
  const requests = ws && ws.roofing && Array.isArray(ws.roofing.quoteRequests) ? ws.roofing.quoteRequests : [];
  const lower = (value) => String(value || '').trim().toLowerCase();
  const flat = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const customer = customers.find((c) => c && c.email && w.customerEmail && lower(c.email) === lower(w.customerEmail))
    || customers.find((c) => c && c.address && w.address && flat(c.address) === flat(w.address))
    || customers.find((c) => c && c.name && w.customer && lower(c.name) === lower(w.customer)) || null;
  const request = requests.find((q) => q && ((customer && q.email && lower(q.email) === lower(customer.email))
    || (q.address && w.address && flat(q.address) === flat(w.address))
    || (q.name && w.customer && lower(q.name) === lower(w.customer)))) || null;
  const email = String((customer && customer.email) || (request && request.email) || w.customerEmail || '').trim();
  const phone = String((customer && customer.phone) || (request && request.phone) || w.customerPhone || '').trim();
  const textOptIn = (customer && customer.reviewTextOptIn === true) || w.reviewTextOptIn === true;
  return {
    name: String(w.customer || (customer && customer.name) || (request && request.name) || 'Homeowner').trim(),
    email: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email) ? email : '',
    phone: phone.replace(/\D/g, '').length >= 10 ? phone : '',
    textOptIn,
  };
};
export async function sweepReviewRequests({ store, email = null, sms = null, rows = null, workspace = null, db = null, now = Date.now() } = {}) {
  if (!store) return { asked: [], map: {} };
  const workspaceOf = async (doc) => {
    if (workspace) return workspace;
    if (rows) {
      const tables = await rows.readAll().catch(() => null);
      if (tables) return assemble((doc && doc.workspace) || {}, tables);
    }
    return (doc && doc.workspace) || (db && db.workspace) || {};
  };
  const collect = (doc, ws) => {
    const link = reviewAskLink(ws);
    if (!link) return [];
    const asked = reviewAskOf(doc);
    const list = ws && ws.roofing && Array.isArray(ws.roofing.workOrders) ? ws.roofing.workOrders : [];
    const business = String((ws.profile && ws.profile.name) || ws.ownerName || 'Tiger Striped').trim() || 'Tiger Striped';
    const out = [];
    for (const w of list) {
      if (!reviewAskDone(w)) continue;
      const prev = asked[w.id] && typeof asked[w.id] === 'object' ? asked[w.id] : null;
      if (prev && (prev.ok === true || Number(prev.tries) >= REVIEW_ASK_MAX_TRIES)) continue;
      if (prev && Number(prev.tries) > 0) {
        const last = Date.parse(prev.lastAt || prev.at || '');
        if (Number.isFinite(last) && now - last < REVIEW_ASK_GAP_MS) continue;
      }
      const contact = reviewAskContact(ws, w);
      if (!contact.email && !(contact.phone && contact.textOptIn)) continue;
      out.push({
        id: String(w.id),
        contact,
        link,
        business,
        tries: (prev ? Number(prev.tries) || 0 : 0) + 1,
        firstAt: (prev && prev.firstAt) || new Date(now).toISOString(),
      });
    }
    return out;
  };
  const firstDoc = db || await store.read();
  const firstWs = await workspaceOf(firstDoc);
  if (!collect(firstDoc, firstWs).length) return { asked: [], map: reviewAskOf(firstDoc) };
  /* Claim each job before sending, so a double scan cannot message twice. */
  const claimed = [];
  await store.update(async (doc) => {
    const ws = await workspaceOf(doc);
    const due = collect(doc, ws);
    if (!due.length) return;
    doc.reviewAsk = doc.reviewAsk && typeof doc.reviewAsk === 'object' && !Array.isArray(doc.reviewAsk) ? doc.reviewAsk : {};
    const at = new Date(now).toISOString();
    for (const item of due) {
      const prev = doc.reviewAsk[item.id] && typeof doc.reviewAsk[item.id] === 'object' ? doc.reviewAsk[item.id] : {};
      doc.reviewAsk[item.id] = { ...prev, jobId: item.id, at, lastAt: at, firstAt: item.firstAt, tries: item.tries, ok: false, pending: true, email: prev.email || null, text: prev.text || null };
      claimed.push(item);
    }
  });
  const asked = [];
  for (const item of claimed) {
    const record = { email: null, text: null };
    if (item.contact.email) {
      if (!email) record.email = { to: item.contact.email, ok: false, error: 'Email is not set up on this site.' };
      else {
        try {
          await email.send({
            to: item.contact.email,
            subject: `How did we do? A quick Google review for ${item.business}`,
            text: reviewAskEmailText({ name: item.contact.name, link: item.link, jobId: item.id, business: item.business }),
          });
          record.email = { to: item.contact.email, ok: true, error: '' };
        } catch (err) {
          record.email = { to: item.contact.email, ok: false, error: String(err && err.message || err) || 'The email could not be sent.' };
        }
      }
    }
    if (item.contact.phone && item.contact.textOptIn) {
      if (!sms) record.text = { to: item.contact.phone, ok: false, error: 'Text messages are not set up on this site.' };
      else {
        try {
          const result = await sms.send({ to: item.contact.phone, text: reviewAskSmsText({ link: item.link, business: item.business }) });
          record.text = { to: item.contact.phone, ok: Boolean(result && result.ok), mode: String(result && result.mode || ''), error: result && result.ok ? '' : String(result && result.error || 'The text could not be sent.') };
        } catch (err) {
          record.text = { to: item.contact.phone, ok: false, error: String(err && err.message || err) || 'The text could not be sent.' };
        }
      }
    }
    const ok = Boolean((record.email && record.email.ok) || (record.text && record.text.ok));
    const at = new Date(now).toISOString();
    await store.update((doc) => {
      doc.reviewAsk = doc.reviewAsk && typeof doc.reviewAsk === 'object' && !Array.isArray(doc.reviewAsk) ? doc.reviewAsk : {};
      const prev = doc.reviewAsk[item.id] && typeof doc.reviewAsk[item.id] === 'object' ? doc.reviewAsk[item.id] : {};
      doc.reviewAsk[item.id] = { ...prev, jobId: item.id, at, lastAt: at, firstAt: item.firstAt, tries: item.tries, ok, pending: false, email: record.email, text: record.text };
    });
    asked.push({ id: item.id, ok, email: Boolean(record.email && record.email.ok), text: Boolean(record.text && record.text.ok) });
  }
  const last = await store.read().catch(() => null);
  return { asked, map: reviewAskOf(last) };
}
const adTrackPrune = (map, now, maxAgeMs, maxKeys) => {
  if (!map || typeof map !== 'object') return;
  for (const key of Object.keys(map)) {
    const row = map[key];
    const at = Number(row && typeof row === 'object' ? row.start : row);
    if (!Number.isFinite(at) || now - at > maxAgeMs) delete map[key];
  }
  const keys = Object.keys(map);
  if (keys.length <= maxKeys) return;
  keys.sort((a, b) => {
    const av = map[a], bv = map[b];
    return Number(av && typeof av === 'object' ? av.start : av) - Number(bv && typeof bv === 'object' ? bv.start : bv);
  });
  for (const key of keys.slice(0, keys.length - maxKeys)) delete map[key];
};
/* Count one tracking attempt against the short and long windows for the caller
   and the ad. Every accepted or refused attempt spends a slot, so a burst stops
   even when the requests name an ad that is not there. */
const adTrackAllow = (track, ip, adId, now) => {
  const rows = track.rate;
  const checks = [
    [`ip:${ip}:m`, AD_TRACK_LIMITS.ipMinute, AD_TRACK_LIMITS.minuteMs],
    [`ip:${ip}:h`, AD_TRACK_LIMITS.ipHour, AD_TRACK_LIMITS.hourMs],
    [`ad:${ip}|${adId}:m`, AD_TRACK_LIMITS.adMinute, AD_TRACK_LIMITS.minuteMs],
    [`ad:${ip}|${adId}:h`, AD_TRACK_LIMITS.adHour, AD_TRACK_LIMITS.hourMs],
  ];
  let retryAfter = 0;
  for (const [key, limit, windowMs] of checks) {
    const row = rows[key];
    const fresh = !row || now - Number(row.start) >= windowMs;
    if (!fresh && Number(row.count) >= limit) {
      retryAfter = Math.max(retryAfter, Math.ceil((Number(row.start) + windowMs - now) / 1000));
    }
  }
  if (retryAfter > 0) return { ok: false, retryAfter: Math.max(1, retryAfter) };
  for (const [key, , windowMs] of checks) {
    const row = rows[key];
    const fresh = !row || now - Number(row.start) >= windowMs;
    rows[key] = fresh ? { start: now, count: 1 } : { start: Number(row.start), count: Number(row.count) + 1 };
  }
  adTrackPrune(rows, now, AD_TRACK_LIMITS.hourMs, 2000);
  return { ok: true };
};
/* Server-side ad checks. Every workspace save that carries ads passes through
   here before it is stored. The same rules the browser uses are enforced again:
   safe media types and sizes, allowed pages, formats, fonts, colours and dates,
   no HTML or script in the ad words, office-only approval, ownership checks and
   server-owned result counts. A draft may still hold unsafe words so the partner
   can see the warning, but it can never go live. */
const AD_GUARD_PAGES = ['store', 'welcome', 'partners', 'auctions', 'customer'];
const AD_GUARD_FORMATS = ['feed', 'story', 'short', 'search', 'banner', 'email'];
const AD_GUARD_FONTS = ['Arial', 'Georgia', 'Trebuchet MS', 'Impact', 'Courier New', 'Verdana'];
const AD_GUARD_UNSAFE = /<\s*\/?\s*(script|iframe|object|embed|svg|img|link|style|form|input|button|meta|video|audio|source)\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|\bon[a-z]+\s*=/i;
const adGuardStr = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';
const adGuardColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value).toLowerCase() : fallback;
const adGuardMedia = (value, kinds, max) => {
  const text = typeof value === 'string' ? value : '';
  if (!text || text.length > max) return '';
  const rules = {
    image: /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i,
    video: /^data:video\/(mp4|webm|ogg|quicktime);base64,[A-Za-z0-9+/=]+$/i,
    audio: /^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4|m4a|x-m4a|aac|webm);base64,[A-Za-z0-9+/=]+$/i,
  };
  if (kinds.some((kind) => rules[kind] && rules[kind].test(text))) return text;
  if (/^(\.\/)?photos\/[\w.-]+\.(jpg|jpeg|png|webp|gif|webm|mp4|ogv|ogg|mov|mp3|wav|m4a|aac)$/i.test(text)) return text;
  if (/^\/api\/photo\/p-[a-f0-9]{24}\.(jpg|jpeg|png|webp|gif|mp4|webm|ogv|ogg|mov|mp3|wav|m4a|aac)$/i.test(text)) return text;
  return '';
};
const adGuardCopyUnsafe = (ad) => AD_GUARD_UNSAFE.test([
  ad && ad.business, ad && ad.headline, ad && ad.text, ad && ad.cta,
  ad && ad.abTest && ad.abTest.headlineB,
  ad && ad.goal && ad.goal.offer,
  ad && ad.audience && ad.audience.area,
].join('\n'));
const adGuardMediaOk = (ad) => [
  [ad && ad.image, ['image'], 2500000],
  [ad && ad.video, ['video'], 8600000],
  [ad && ad.videoPoster, ['image'], 2500000],
  [ad && ad.audio, ['audio'], 4200000],
  [ad && ad.abTest && ad.abTest.imageB, ['image'], 2500000],
  [ad && ad.abTest && ad.abTest.videoB, ['video'], 8600000],
  [ad && ad.abTest && ad.abTest.videoPosterB, ['image'], 2500000],
].every(([value, kinds, max]) => !value || Boolean(adGuardMedia(value, kinds, max)));
const adGuardSignature = (ad) => JSON.stringify({
  contractorId: String(ad && ad.contractorId || ''),
  advertiserEmail: String(ad && ad.advertiserEmail || '').toLowerCase(),
  business: String(ad && ad.business || ''),
  headline: String(ad && ad.headline || ''),
  text: String(ad && ad.text || ''),
  cta: String(ad && ad.cta || ''),
  font: String(ad && ad.font || ''),
  bg: String(ad && ad.bg || ''),
  ink: String(ad && ad.ink || ''),
  accent: String(ad && ad.accent || ''),
  image: String(ad && ad.image || ''),
  video: String(ad && ad.video || ''),
  videoPoster: String(ad && ad.videoPoster || ''),
  audio: String(ad && ad.audio || ''),
  pages: Array.isArray(ad && ad.pages) ? ad.pages : [],
  goal: ad && ad.goal || {},
  audience: ad && ad.audience || {},
  schedule: ad && ad.schedule || {},
  formats: Array.isArray(ad && ad.formats) ? ad.formats : [],
  abTest: ad && ad.abTest || {},
});
const adGuardTierActive = (account, ad, now) => {
  const tier = account && account.adTier && typeof account.adTier === 'object' ? account.adTier : null;
  const main = account && account.mainPartner && account.mainPartner.active === true;
  const adExp = new Date((ad && ad.expiresAt) || 0).getTime();
  if (!Number.isFinite(adExp) || adExp <= now) return false;
  if (tier) {
    if (tier.active !== true) return false;
    const tierExp = new Date(tier.expiresAt || 0).getTime();
    return Number.isFinite(tierExp) && tierExp > now;
  }
  return Boolean(main && account && account.advertiserKind !== 'customer');
};
const adGuardHistory = (raw, prev) => {
  const list = Array.isArray(raw) ? raw : (Array.isArray(prev && prev.history) ? prev.history : []);
  return list.slice(-10).map((h) => ({
    version: Math.max(1, Math.trunc(Number(h && h.version) || 1)),
    at: adGuardStr(h && h.at, 40),
    by: adGuardStr(h && h.by, 120),
    headline: adGuardStr(h && h.headline, 120),
    pages: (Array.isArray(h && h.pages) ? h.pages : []).map(String).filter((v, i, arr) => AD_GUARD_PAGES.includes(v) && arr.indexOf(v) === i).slice(0, 5),
    status: ['Paused', 'Draft', 'In review', 'Rejected', 'Active'].includes(h && h.status) ? h.status : 'Active',
    snapshot: h && h.snapshot && typeof h.snapshot === 'object' ? {
      headline: adGuardStr(h.snapshot.headline, 120),
      text: adGuardStr(h.snapshot.text, 800),
      cta: adGuardStr(h.snapshot.cta, 60),
      font: AD_GUARD_FONTS.includes(h.snapshot.font) ? h.snapshot.font : 'Arial',
      bg: adGuardColor(h.snapshot.bg, '#fff4e6'),
      ink: adGuardColor(h.snapshot.ink, '#23150c'),
      accent: adGuardColor(h.snapshot.accent, '#ff6b1a'),
      pages: (Array.isArray(h.snapshot.pages) ? h.snapshot.pages : []).map(String).filter((v, i, arr) => AD_GUARD_PAGES.includes(v) && arr.indexOf(v) === i).slice(0, 5),
      goal: { objective: adGuardStr(h.snapshot.goal && h.snapshot.goal.objective, 60), offer: adGuardStr(h.snapshot.goal && h.snapshot.goal.offer, 160) },
      audience: { group: adGuardStr(h.snapshot.audience && h.snapshot.audience.group, 60), area: adGuardStr(h.snapshot.audience && h.snapshot.audience.area, 120) },
      schedule: {
        startDate: /^\d{4}-\d{2}-\d{2}$/.test(String(h.snapshot.schedule && h.snapshot.schedule.startDate || '')) ? String(h.snapshot.schedule.startDate) : '',
        endDate: /^\d{4}-\d{2}-\d{2}$/.test(String(h.snapshot.schedule && h.snapshot.schedule.endDate || '')) ? String(h.snapshot.schedule.endDate) : '',
        quietStart: /^\d{2}:\d{2}$/.test(String(h.snapshot.schedule && h.snapshot.schedule.quietStart || '')) ? String(h.snapshot.schedule.quietStart) : '22:00',
        quietEnd: /^\d{2}:\d{2}$/.test(String(h.snapshot.schedule && h.snapshot.schedule.quietEnd || '')) ? String(h.snapshot.schedule.quietEnd) : '06:00',
      },
      formats: (Array.isArray(h.snapshot.formats) ? h.snapshot.formats : []).map(String).filter((v, i, arr) => AD_GUARD_FORMATS.includes(v) && arr.indexOf(v) === i),
      abTest: { enabled: Boolean(h.snapshot.abTest && h.snapshot.abTest.enabled === true), headlineB: adGuardStr(h.snapshot.abTest && h.snapshot.abTest.headlineB, 120) },
    } : null,
  }));
};
const adGuardSanitizeAd = (raw, prev, office, who, account, now) => {
  const id = String(raw && raw.id || '');
  if (!/^[A-Za-z0-9_-]{2,64}$/.test(id)) return null;
  const pages = (Array.isArray(raw.pages) ? raw.pages : []).map(String).filter((v, i, arr) => AD_GUARD_PAGES.includes(v) && arr.indexOf(v) === i).slice(0, 5);
  if (!pages.length) return null;
  const formatsRaw = (Array.isArray(raw.formats) ? raw.formats : []).map(String).filter((v, i, arr) => AD_GUARD_FORMATS.includes(v) && arr.indexOf(v) === i);
  const schedule = raw.schedule && typeof raw.schedule === 'object' ? raw.schedule : {};
  const clean = {
    id,
    contractorId: String((account && account.id) || raw.contractorId || (prev && prev.contractorId) || ''),
    advertiserKind: (account && account.advertiserKind === 'customer') || raw.advertiserKind === 'customer' ? 'customer' : 'partner',
    business: adGuardStr(raw.business || (account && (account.businessName || account.company || account.name)), 120),
    advertiserEmail: adGuardStr((account && account.email) || raw.advertiserEmail, 120).toLowerCase(),
    headline: adGuardStr(raw.headline, 120),
    text: adGuardStr(raw.text, 800),
    cta: adGuardStr(raw.cta, 60),
    font: AD_GUARD_FONTS.includes(raw.font) ? raw.font : 'Arial',
    bg: adGuardColor(raw.bg, '#fff4e6'),
    ink: adGuardColor(raw.ink, '#23150c'),
    accent: adGuardColor(raw.accent, '#ff6b1a'),
    image: adGuardMedia(raw.image, ['image'], 2500000),
    imageName: adGuardStr(raw.imageName, 120),
    video: adGuardMedia(raw.video, ['video'], 8600000),
    videoName: adGuardStr(raw.videoName, 120),
    videoPoster: adGuardMedia(raw.videoPoster, ['image'], 2500000),
    videoPosterAt: Number.isFinite(Number(raw.videoPosterAt)) && Number(raw.videoPosterAt) >= 0 ? Math.min(300, Number(raw.videoPosterAt)) : 0,
    audio: adGuardMedia(raw.audio, ['audio'], 4200000),
    audioName: adGuardStr(raw.audioName, 120),
    pages,
    version: Math.max(1, Math.trunc(Number(raw.version) || (prev ? Number(prev.version) || 1 : 1))),
    updatedBy: adGuardStr((who && who.email) || raw.updatedBy, 120),
    goal: { objective: adGuardStr(raw.goal && raw.goal.objective || 'More leads', 60), offer: adGuardStr(raw.goal && raw.goal.offer, 160) },
    audience: { group: adGuardStr(raw.audience && raw.audience.group || 'Homeowners', 60), area: adGuardStr(raw.audience && raw.audience.area, 120) },
    schedule: {
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(String(schedule.startDate || '')) ? String(schedule.startDate) : '',
      endDate: /^\d{4}-\d{2}-\d{2}$/.test(String(schedule.endDate || '')) ? String(schedule.endDate) : '',
      quietStart: /^\d{2}:\d{2}$/.test(String(schedule.quietStart || '')) ? String(schedule.quietStart) : '22:00',
      quietEnd: /^\d{2}:\d{2}$/.test(String(schedule.quietEnd || '')) ? String(schedule.quietEnd) : '06:00',
    },
    formats: formatsRaw.length ? formatsRaw : AD_GUARD_FORMATS.slice(),
    submittedAt: adGuardStr(raw.submittedAt, 40),
    approvedAt: adGuardStr(raw.approvedAt, 40),
    approvedBy: adGuardStr(raw.approvedBy, 120),
    rejectedAt: adGuardStr(raw.rejectedAt, 40),
    rejectionReason: adGuardStr(raw.rejectionReason, 500),
    reviewComment: adGuardStr(raw.reviewComment, 500),
    abTest: {
      enabled: Boolean(raw.abTest && raw.abTest.enabled === true),
      headlineB: adGuardStr(raw.abTest && raw.abTest.headlineB, 120),
      imageB: adGuardMedia(raw.abTest && raw.abTest.imageB, ['image'], 2500000),
      imageBName: adGuardStr(raw.abTest && raw.abTest.imageBName, 120),
      videoB: adGuardMedia(raw.abTest && raw.abTest.videoB, ['video'], 8600000),
      videoBName: adGuardStr(raw.abTest && raw.abTest.videoBName, 120),
      videoPosterB: adGuardMedia(raw.abTest && raw.abTest.videoPosterB, ['image'], 2500000),
      videoPosterBAt: Number.isFinite(Number(raw.abTest && raw.abTest.videoPosterBAt)) && Number(raw.abTest.videoPosterBAt) >= 0 ? Math.min(300, Number(raw.abTest.videoPosterBAt)) : 0,
    },
    history: adGuardHistory(raw.history, prev),
    createdAt: adGuardStr(raw.createdAt || (prev && prev.createdAt), 40),
    updatedAt: new Date(now).toISOString(),
    expiresAt: adGuardStr((account && account.adTier && account.adTier.expiresAt) || (prev && prev.expiresAt) || raw.expiresAt, 40),
  };
  /* The paid term comes from the office record, never a longer date typed in
     the browser. A main partner with no ad tier gets a standard 365-day term. */
  if (account && account.adTier && account.adTier.expiresAt) {
    clean.expiresAt = adGuardStr(account.adTier.expiresAt, 40);
  } else if (office) {
    clean.expiresAt = adGuardStr((prev && prev.expiresAt) || raw.expiresAt, 40);
  } else if (prev && prev.expiresAt) {
    clean.expiresAt = adGuardStr(prev.expiresAt, 40);
  } else if (account && account.mainPartner && account.mainPartner.active === true) {
    clean.expiresAt = new Date(now + 365 * 24 * 60 * 60 * 1000).toISOString();
  } else {
    clean.expiresAt = '';
  }
  let status = ['draft', 'in review', 'approved', 'rejected'].includes(raw.status) ? raw.status : ((prev && prev.status) || 'draft');
  let active = raw.active !== false;
  let approvedAt = clean.approvedAt;
  let approvedBy = clean.approvedBy;
  let rejectedAt = clean.rejectedAt;
  let rejectionReason = clean.rejectionReason;
  let reviewComment = clean.reviewComment;
  const unsafe = adGuardCopyUnsafe(clean);
  if (unsafe) {
    status = raw.status === 'draft' ? 'draft' : 'in review';
    active = false;
    approvedAt = '';
    approvedBy = '';
    rejectedAt = '';
    rejectionReason = '';
    reviewComment = 'Blocked by server: remove HTML tags, scripts or event code from the ad words.';
  }
  if ((status === 'in review' || status === 'approved') && (!clean.headline.trim() || !clean.text.trim())) {
    status = 'draft';
    active = false;
    approvedAt = '';
    approvedBy = '';
    rejectedAt = '';
    rejectionReason = '';
    reviewComment = 'Blocked by server: add a headline and ad text before sending for approval.';
  }
  if (status === 'approved' && !adGuardTierActive(account, clean, now)) {
    status = 'in review';
    active = false;
    approvedAt = '';
    approvedBy = '';
  }
  if (!office) {
    if (status === 'approved') {
      const sameApproved = prev && prev.status === 'approved' && adGuardSignature(prev) === adGuardSignature(clean);
      if (!sameApproved) {
        status = 'in review';
        active = false;
        approvedAt = '';
        approvedBy = '';
      } else {
        approvedAt = adGuardStr(prev.approvedAt, 40);
        approvedBy = adGuardStr(prev.approvedBy, 120);
        rejectedAt = '';
        rejectionReason = '';
        reviewComment = adGuardStr(prev.reviewComment, 500);
      }
    } else if (status === 'rejected') {
      status = 'in review';
      active = false;
      approvedAt = '';
      approvedBy = '';
      rejectedAt = '';
      rejectionReason = '';
    } else {
      active = false;
      approvedAt = '';
      approvedBy = '';
      rejectedAt = '';
      rejectionReason = '';
    }
    if (prev && prev.expiresAt) clean.expiresAt = adGuardStr(prev.expiresAt, 40);
  } else {
    if (status === 'approved') {
      const advEmail = String(clean.advertiserEmail || '').toLowerCase();
      const accountEmail = String((account && account.email) || '').toLowerCase();
      if (!approvedBy || approvedBy.toLowerCase() === advEmail || approvedBy.toLowerCase() === accountEmail) {
        approvedBy = String((who && who.email) || 'office');
      }
      approvedAt = approvedAt || new Date(now).toISOString();
      rejectedAt = '';
      rejectionReason = '';
    } else if (status === 'rejected') {
      active = false;
      approvedAt = '';
      approvedBy = '';
      rejectedAt = rejectedAt || new Date(now).toISOString();
      rejectionReason = rejectionReason || reviewComment || 'Rejected by the office.';
      reviewComment = rejectionReason;
    } else {
      active = false;
      approvedAt = '';
      approvedBy = '';
    }
  }
  clean.status = status;
  clean.active = active;
  clean.approvedAt = approvedAt;
  clean.approvedBy = approvedBy;
  clean.rejectedAt = rejectedAt;
  clean.rejectionReason = rejectionReason;
  clean.reviewComment = reviewComment;
  return clean;
};
/* Advertising tier activation lives on the server only. Stripe verify, the
   Stripe webhook and the e-Transfer endpoint call this helper. A workspace save
   from a phone cannot turn a tier on, extend it or add a payment. */
const AD_TIER_PRICE = 2500;
const AD_TIER_GST = 125;
const AD_TIER_TOTAL = 2625;
const AD_TIER_DAYS = 365;
const adTierApply = (workspace, session, method = 'card') => {
  if (!workspace || typeof workspace !== 'object') return { ok: false, error: 'The office record is not ready.' };
  const id = String((session && session.contractorId) || '').trim();
  const email = String((session && session.advertiserEmail) || '').toLowerCase();
  const kind = session && session.advertiserKind === 'customer' ? 'customer' : 'partner';
  if (!id || !email) return { ok: false, error: 'The advertising account is missing.' };
  const customers = Array.isArray(workspace.customers) ? workspace.customers : [];
  const contractors = Array.isArray(workspace.roofing && workspace.roofing.contractors) ? workspace.roofing.contractors : [];
  const account = kind === 'customer'
    ? customers.find((c) => c && String(c.id) === id && String(c.email || '').toLowerCase() === email)
    : contractors.find((c) => c && String(c.id) === id && String(c.email || '').toLowerCase() === email);
  if (!account) return { ok: false, error: 'The advertising account was not found for this login.' };
  const paidMs = session && session.paidAt ? new Date(session.paidAt).getTime() : Date.now();
  const paidAt = new Date(Number.isFinite(paidMs) ? paidMs : Date.now()).toISOString();
  const expMs = session && session.expiresAt ? new Date(session.expiresAt).getTime() : new Date(paidAt).getTime() + AD_TIER_DAYS * 864e5;
  const expiresAt = new Date(Number.isFinite(expMs) ? expMs : new Date(paidAt).getTime() + AD_TIER_DAYS * 864e5).toISOString();
  const businessName = String((session && session.businessName) || account.businessName || account.company || account.name || 'Business').trim().slice(0, 80) || 'Business';
  const payMethod = method === 'etransfer' ? 'etransfer' : 'card';
  const sessionId = String((session && session.id) || '').trim();
  const paymentId = String((session && session.paymentId) || (sessionId ? `ADPAY-${sessionId.replace(/[^A-Za-z0-9]/g, '').slice(-18).toUpperCase()}` : `ADPAY-${Date.now().toString(36).toUpperCase()}`));
  const payment = { id: paymentId, at: paidAt, contractorId: id, business: businessName, amount: AD_TIER_TOTAL, monthly: AD_TIER_PRICE, gst: AD_TIER_GST, method: payMethod, periodDays: AD_TIER_DAYS, expiresAt };
  if (sessionId && payMethod === 'card') {
    payment.processor = 'stripe';
    payment.stripeSessionId = sessionId;
    if (session && session.paymentIntent) payment.stripePaymentId = String(session.paymentIntent);
  }
  account.adTier = { active: true, monthly: AD_TIER_PRICE, gst: AD_TIER_GST, total: AD_TIER_TOTAL, paidAt, expiresAt, periodDays: AD_TIER_DAYS, pagesLimit: 5, method: payMethod, paymentId, ...(sessionId && payMethod === 'card' ? { processor: 'stripe', stripeSessionId: sessionId } : {}) };
  if (kind === 'customer') {
    account.advertiserKind = 'customer';
    account.businessName = businessName;
  } else {
    const prior = account.mainPartner && typeof account.mainPartner === 'object' ? account.mainPartner : {};
    account.mainPartner = {
      ...prior,
      active: true,
      trade: prior.trade || account.trade || 'roofing',
      headline: prior.headline || `${businessName} · Tiger Striped partner`,
      story: prior.story || '',
      serviceArea: prior.serviceArea || `${account.city || 'Alberta'} and surrounding area`,
      specialties: Array.isArray(prior.specialties) ? prior.specialties : [],
      appointedAt: prior.appointedAt || paidAt,
      appointedBy: prior.appointedBy || `${businessName} (advertising tier)`,
      updatedAt: paidAt,
      revokedAt: null,
    };
  }
  workspace.tigerStore = workspace.tigerStore && typeof workspace.tigerStore === 'object' && !Array.isArray(workspace.tigerStore) ? workspace.tigerStore : {};
  const ts = workspace.tigerStore;
  const pays = Array.isArray(ts.adPayments) ? ts.adPayments : (ts.adPayments = []);
  const duplicate = pays.some((p) => p && (String(p.id || '') === paymentId || (payment.stripeSessionId && String(p.stripeSessionId || '') === payment.stripeSessionId)));
  if (!duplicate) {
    pays.push(payment);
    workspace.store = workspace.store && typeof workspace.store === 'object' ? workspace.store : { funds: 0, city: 'Calgary', owned: [] };
    workspace.store.funds = Math.round(((Number(workspace.store.funds) || 0) + AD_TIER_TOTAL) * 100) / 100;
    workspace.store.ledger = Array.isArray(workspace.store.ledger) ? workspace.store.ledger : [];
    workspace.store.ledger.unshift({ at: paidAt, amount: AD_TIER_TOTAL, note: `Advertising tier · ${businessName} · 365 days`, kind: 'ad-charge', base: AD_TIER_PRICE, gst: AD_TIER_GST });
    if (workspace.store.ledger.length > 4000) workspace.store.ledger.length = 4000;
  }
  const ads = Array.isArray(ts.ads) ? ts.ads : [];
  for (const ad of ads) if (ad && String(ad.contractorId || '') === id) ad.expiresAt = expiresAt;
  return { ok: true, payment, tier: account.adTier, accountId: id, businessName };
};

/* Apply a paid tier to the office record, whether the big lists are still in
   the record or already moved to rows of their own. */
const adTierApplyInDb = async (db, rows, session, method = 'card') => {
  const tables = rows ? await rows.readAll().catch(() => null) : null;
  const moved = hasRows(tables);
  const whole = moved ? assemble(db.workspace, tables) : JSON.parse(JSON.stringify(db.workspace || {}));
  const applied = adTierApply(whole, session, method);
  if (!applied.ok) return applied;
  if (moved) {
    const collection = session && session.advertiserKind === 'customer' ? 'customers' : 'roofingContractors';
    const list = collection === 'customers' ? (whole.customers || []) : ((whole.roofing && whole.roofing.contractors) || []);
    const account = list.find((c) => c && String(c.id) === String(session.contractorId));
    if (account) {
      const existing = (tables[collection] || []).find((r) => r && String(r.id) === String(account.id));
      const index = list.findIndex((c) => c && String(c.id) === String(account.id));
      await rows.writeRow(collection, String(account.id), account, (Number(existing && existing.v) || 0) + 1, index);
    }
    const parts = split(whole);
    db.workspace = parts.rest;
    db.rowIndex = null;
  } else {
    db.workspace = whole;
  }
  return applied;
};

/* A signed-in advertiser can only start or record a payment for their own
   account, never for another partner or customer id. */
const adTierOwnAccount = (workspace, who, contractorId) => {
  const id = String(contractorId || '').trim();
  const email = String((who && who.email) || '').toLowerCase();
  if (!id || !email || !who) return null;
  if (who.role === 'customer') {
    return listOf(workspace && workspace.customers).find((c) => c && String(c.id) === id && String(c.email || '').toLowerCase() === email) || null;
  }
  return listOf(workspace && workspace.roofing && workspace.roofing.contractors).find((c) => c && String(c.id) === id && String(c.email || '').toLowerCase() === email) || null;
};

/* Tier changes are server-owned. A workspace save keeps the tier and payment
   list the server already holds. A partner also cannot make themselves a main
   partner to gain the tier; the office can still appoint main partners. */
const adGuardTierWorkspace = (incoming, previous, who) => {
  if (!incoming || typeof incoming !== 'object') return incoming;
  const prev = previous && typeof previous === 'object' ? previous : {};
  const office = Boolean(who && (who.role === 'admin' || who.role === 'sales'));
  const clone = (value) => (value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value);
  const lockList = (list, prevList, lockMain) => {
    if (!Array.isArray(list)) return list;
    const byId = new Map();
    const byEmail = new Map();
    for (const p of Array.isArray(prevList) ? prevList : []) {
      if (!p || typeof p !== 'object') continue;
      if (p.id) byId.set(String(p.id), p);
      if (p.email) byEmail.set(String(p.email).toLowerCase(), p);
    }
    return list.map((acc) => {
      if (!acc || typeof acc !== 'object') return acc;
      const prevAcc = (acc.id && byId.get(String(acc.id))) || (acc.email && byEmail.get(String(acc.email).toLowerCase())) || null;
      const copy = { ...acc };
      if (prevAcc && prevAcc.adTier && typeof prevAcc.adTier === 'object') copy.adTier = clone(prevAcc.adTier);
      else delete copy.adTier;
      if (lockMain) {
        if (prevAcc && prevAcc.mainPartner && typeof prevAcc.mainPartner === 'object') copy.mainPartner = clone(prevAcc.mainPartner);
        else delete copy.mainPartner;
      }
      return copy;
    });
  };
  const out = { ...incoming };
  if (Array.isArray(incoming.customers)) out.customers = lockList(incoming.customers, prev.customers, false);
  if (incoming.roofing && typeof incoming.roofing === 'object') {
    const roof = { ...incoming.roofing };
    if (Array.isArray(incoming.roofing.contractors)) roof.contractors = lockList(incoming.roofing.contractors, prev.roofing && prev.roofing.contractors, !office);
    out.roofing = roof;
  }
  const prevTs = prev.tigerStore && typeof prev.tigerStore === 'object' ? prev.tigerStore : {};
  const prevPays = Array.isArray(prevTs.adPayments) ? clone(prevTs.adPayments) : [];
  if (incoming.tigerStore && typeof incoming.tigerStore === 'object' && !Array.isArray(incoming.tigerStore)) {
    out.tigerStore = { ...incoming.tigerStore, adPayments: prevPays };
  } else if (prevPays.length) {
    out.tigerStore = { ...(out.tigerStore || {}), adPayments: prevPays };
  }
  return out;
};

/* Keep the office metric numbers when a phone saves its copy. Incoming ad rows
   take the server's counts (or zeroes for a new ad), so editing the copy on a
   phone can never raise the views or clicks the office holds. */
const adGuardWorkspace = (incoming, previous, who) => {
  if (!incoming || typeof incoming !== 'object') return incoming;
  const locked = adGuardTierWorkspace(incoming, previous, who);
  const ts = locked.tigerStore;
  if (!ts || typeof ts !== 'object' || Array.isArray(ts) || !Array.isArray(ts.ads)) return locked;
  const prevTs = previous && previous.tigerStore && typeof previous.tigerStore === 'object' ? previous.tigerStore : {};
  const prevAds = Array.isArray(prevTs.ads) ? prevTs.ads : [];
  const prevById = new Map();
  for (const ad of prevAds) if (ad && typeof ad === 'object' && typeof ad.id === 'string') prevById.set(ad.id, ad);
  const office = Boolean(who && (who.role === 'admin' || who.role === 'sales'));
  const email = String((who && who.email) || '').toLowerCase();
  const contractors = Array.isArray(locked.roofing && locked.roofing.contractors) ? locked.roofing.contractors : [];
  const customers = Array.isArray(locked.customers) ? locked.customers : [];
  const ownContractor = contractors.find((c) => c && String(c.email || '').toLowerCase() === email) || null;
  const ownCustomer = customers.find((c) => c && String(c.email || '').toLowerCase() === email) || null;
  const own = who && who.role === 'customer' ? ownCustomer : ownContractor;
  const accountById = (id) => contractors.find((c) => c && String(c.id) === String(id)) || customers.find((c) => c && String(c.id) === String(id)) || null;
  const now = Date.now();
  const out = [];
  const seen = new Set();
  for (const raw of ts.ads) {
    if (!raw || typeof raw !== 'object') continue;
    const id = String(raw.id || '');
    if (!/^[A-Za-z0-9_-]{2,64}$/.test(id) || seen.has(id)) continue;
    const prev = prevById.get(id) || null;
    let account = null;
    if (office) {
      account = accountById(raw.contractorId) || (prev ? accountById(prev.contractorId) : null);
      if (!account && raw.advertiserKind === 'customer' && raw.advertiserEmail) {
        account = { id: raw.contractorId, email: raw.advertiserEmail, advertiserKind: 'customer', adTier: { active: true, expiresAt: raw.expiresAt } };
      }
    } else {
      account = own;
      if (!account && who && who.role === 'customer' && raw.advertiserKind === 'customer' && String(raw.advertiserEmail || '').toLowerCase() === email) {
        account = { id: raw.contractorId, email, advertiserKind: 'customer', adTier: { active: true, expiresAt: raw.expiresAt } };
      }
      if (!account) continue;
      if (String(raw.contractorId || '') !== String(account.id)) continue;
      if (prev && String(prev.contractorId || '') !== String(account.id)) continue;
    }
    const clean = adGuardSanitizeAd(raw, prev, office, who, account, now);
    if (!clean) {
      if (prev) out.push({ ...prev, metrics: adTrackNorm(prev.metrics) });
      continue;
    }
    clean.metrics = prev ? adTrackNorm(prev.metrics) : adTrackEmpty();
    seen.add(id);
    out.push(clean);
  }
  for (const prev of prevAds) {
    if (prev && typeof prev === 'object' && typeof prev.id === 'string' && !seen.has(prev.id)) {
      out.push({ ...prev, metrics: adTrackNorm(prev.metrics) });
    }
  }
  return { ...locked, tigerStore: { ...ts, ads: out } };
};

/* Daily safety rules, repeated on the server so a browser cannot skip them.
   - Sign-offs are append-only: a save cannot erase, backdate or edit one the
     office already holds.
   - A new sign-off needs a real job with the partner agreement signed, a date
     of today (Alberta or UTC day), a name and a role. Several crew can sign the
     same job on the same day; the same name twice on the same day is kept once.
   - A new daily progress or crew log row for a job in field work needs a
     sign-off dated today for that job. Rows the office already holds are left
     alone, and rows for a job number not in the office are left alone too. */
const safetyAlbertaDay = (ms) => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Edmonton', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
    const get = (type) => (parts.find((p) => p.type === type) || {}).value || '';
    const day = `${get('year')}-${get('month')}-${get('day')}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
  } catch {}
  return new Date(ms).toISOString().slice(0, 10);
};
const safetyGuardWorkspace = (incoming, previous, who, now = Date.now()) => {
  if (!incoming || typeof incoming !== 'object') return incoming;
  const incRoof = incoming.roofing;
  if (!incRoof || typeof incRoof !== 'object' || Array.isArray(incRoof)) return incoming;
  const prev = previous && typeof previous === 'object' ? previous : {};
  const prevRoof = prev.roofing && typeof prev.roofing === 'object' && !Array.isArray(prev.roofing) ? prev.roofing : {};
  const clone = (value) => (value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value);
  const prevSigns = (Array.isArray(prevRoof.safetySignoffs) ? prevRoof.safetySignoffs : []).filter((row) => row && typeof row === 'object');
  const incSigns = Array.isArray(incRoof.safetySignoffs) ? incRoof.safetySignoffs : [];
  const jobs = new Map();
  for (const list of [Array.isArray(prevRoof.workOrders) ? prevRoof.workOrders : [], Array.isArray(incRoof.workOrders) ? incRoof.workOrders : []]) {
    for (const job of list) if (job && typeof job === 'object' && job.id) jobs.set(String(job.id), job);
  }
  const albertaToday = safetyAlbertaDay(now);
  const today = new Set([albertaToday]);
  const staff = Boolean(who && ['admin', 'sales', 'contractor', 'worker'].includes(who.role));
  const office = Boolean(who && (who.role === 'admin' || who.role === 'sales'));
  const signKey = (row) => `${String(row.woId || '').trim()}|${String(row.date || '').trim()}|${String(row.name || '').trim().toLowerCase()}`;
  const outSigns = [];
  const seenIds = new Set();
  const seenKeys = new Set();
  for (const row of prevSigns) {
    outSigns.push(clone(row));
    const id = String(row.id || '').trim();
    if (id) seenIds.add(id);
    seenKeys.add(signKey(row));
  }
  for (const raw of incSigns) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const id = String(raw.id || '').trim();
    const woId = String(raw.woId || '').trim();
    const date = String(raw.date || '').trim();
    const name = String(raw.name || '').trim();
    const role = String(raw.role || '').trim();
    const signature = String(raw.signature || name).trim();
    if (!staff || !id || !woId || !name || !role || !signature) continue;
    if (id.length > 80 || woId.length > 80 || name.length > 120 || role.length > 80 || signature.length > 120) continue;
    if (seenIds.has(id)) continue;
    /* Crew can only sign for today. The office may also file an older sheet it
       already holds on paper; a future date is never accepted. */
    if (!today.has(date) && !(office && date < albertaToday && /^\d{4}-\d{2}-\d{2}$/.test(date))) continue;
    const job = jobs.get(woId);
    if (!job || !job.contractorContract || !job.contractorContract.signedAt) continue;
    const key = signKey({ woId, date, name });
    if (seenKeys.has(key)) continue;
    outSigns.push({ ...clone(raw), id, woId, date, name, role, signature });
    seenIds.add(id);
    seenKeys.add(key);
  }
  const signedToday = new Set(outSigns.filter((row) => row && today.has(String(row.date || '').trim())).map((row) => String(row.woId || '').trim()));
  const idsOf = (list) => new Set((Array.isArray(list) ? list : []).filter((row) => row && typeof row === 'object').map((row) => String(row.id || '')));
  const guardRows = (list, existingIds) => {
    if (!Array.isArray(list)) return list;
    return list.filter((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) return true;
      const id = String(row.id || '');
      if (id && existingIds.has(id)) return true;
      const woId = String(row.woId || '').trim();
      const job = woId ? jobs.get(woId) : null;
      /* Only jobs that are in field work need today's sheet. Unknown job
         numbers and jobs before the partner agreement stay as they are. */
      if (!job || !job.contractorContract || !job.contractorContract.signedAt) return true;
      return signedToday.has(woId);
    });
  };
  const outProgress = guardRows(incRoof.dailyProgress, idsOf(prevRoof.dailyProgress));
  const outCrew = guardRows(incRoof.crewLog, idsOf(prevRoof.crewLog));
  const roof = { ...incRoof };
  if (prevSigns.length || Array.isArray(incRoof.safetySignoffs)) roof.safetySignoffs = outSigns;
  if (Array.isArray(incRoof.dailyProgress)) roof.dailyProgress = outProgress;
  if (Array.isArray(incRoof.crewLog)) roof.crewLog = outCrew;
  return { ...incoming, roofing: roof };
};

/* ---------- Store and advertising rules, repeated on the server ----------
   These are the same rules the browser uses for the XP Spin Wheel, Super XP,
   Tiger Market stock, sales seats and live ads. A save that skips the browser
   checks still cannot mint wheel prizes, Super XP, stock counts, paid seats or
   an approved ad the rules do not allow. */
const STORE_WHEEL_SLICES = [
  { id: 'xp-5a', type: 'xp', xp: 5, label: '5 XP' },
  { id: 'xp-10a', type: 'xp', xp: 10, label: '10 XP' },
  { id: 'xp-25a', type: 'xp', xp: 25, label: '25 XP' },
  { id: 'xp-50a', type: 'xp', xp: 50, label: '50 XP' },
  { id: 'super', type: 'super', xp: 0, superXp: 100, label: 'SUPER XP' },
  { id: 'xp-15a', type: 'xp', xp: 15, label: '15 XP' },
  { id: 'xp-30a', type: 'xp', xp: 30, label: '30 XP' },
  { id: 'xp-75a', type: 'xp', xp: 75, label: '75 XP' },
  { id: 'xp-5b', type: 'xp', xp: 5, label: '5 XP' },
  { id: 'xp-100a', type: 'xp', xp: 100, label: '100 XP' },
  { id: 'xp-20a', type: 'xp', xp: 20, label: '20 XP' },
  { id: 'xp-150a', type: 'xp', xp: 150, label: '150 XP' },
  { id: 'xp-10b', type: 'xp', xp: 10, label: '10 XP' },
  { id: 'xp-40a', type: 'xp', xp: 40, label: '40 XP' },
  { id: 'xp-60a', type: 'xp', xp: 60, label: '60 XP' },
  { id: 'xp-200a', type: 'xp', xp: 200, label: '200 XP' },
  { id: 'xp-25b', type: 'xp', xp: 25, label: '25 XP' },
  { id: 'xp-50b', type: 'xp', xp: 50, label: '50 XP' },
  { id: 'xp-125a', type: 'xp', xp: 125, label: '125 XP' },
  { id: 'token', type: 'token', xp: 0, superXp: 850, tokens: 1, label: 'TOKEN' },
];
const STORE_WHEEL_FREE = 2;
const STORE_WHEEL_COST = 250;
const STORE_WHEEL_WINDOW = 24 * 60 * 60 * 1000;
const STORE_SUPER_TOKEN_XP = 850;
const STORE_SUPER_TOKEN_PRICE = 4.25;
const STORE_SUPER_TOKEN_XP_PRICE = 1000;
const STORE_SALES_SEAT_BASE = 400;
const STORE_SALES_SEAT_GST = 20;
const STORE_SALES_SEAT_TOTAL = 420;
const storeRound2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const storeText = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
const storeIdOk = (value) => /^[A-Za-z0-9_-]{3,80}$/.test(String(value || ''));
const storeSuperPrice = (tokens) => {
  const n = Math.max(0, Math.trunc(Number(tokens) || 0));
  const base = storeRound2(n * STORE_SUPER_TOKEN_PRICE);
  const gst = storeRound2(base * 0.05);
  return { tokens: n, xp: n * STORE_SUPER_TOKEN_XP, base, gst, total: storeRound2(base + gst) };
};
const storeMarketStock = (value) => {
  if (value === null) return { ok: true, value: null };
  if (value === undefined) return { ok: true, value: null };
  const raw = typeof value === 'string' ? value.trim() : value;
  if (raw === '') return { ok: true, value: null };
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || Math.round(n) !== n || n > 9999) return { ok: false, value: null };
  return { ok: true, value: n };
};

/* Validate the new Super XP history rows a save carries. The allowed row types
   and their amounts come from the store rules: 850 Super XP per super token,
   $4.25 + GST a token, 1,000 XP a token, 425 Super XP a bid (75 back), 850 a
   token bid (150 back), 1,700 for a two-token boost, and 850 an upgrade. */
const storeGuardSuperRows = ({ liveRows, incRows, group, owner, liveBalance, acceptedSpins, spendsById, now }) => {
  const live = wheelList(liveRows);
  const ids = new Set(live.map((row) => String(row.id || '')));
  const newIds = new Set();
  const rawNew = wheelList(incRows).filter((row) => row && row.id && !ids.has(String(row.id)));
  const spinList = wheelList(acceptedSpins);
  const spinFind = (id) => spinList.find((spin) => String(spin.id || '') === String(id || '')) || null;
  const spinOwned = (spin) => {
    if (!spin) return false;
    if (group === 'partner') return spin.kind === 'partner' && String(spin.partnerId || '') === String(owner.id || '');
    if (group === 'sales') return spin.kind === 'sales' && String(spin.partnerId || '') === String(owner.id || '');
    const mail = lower(owner.email);
    return Boolean(mail) && (sameEmail(spin.email, mail) || String(spin.accountKey || '').toLowerCase() === `${lower(spin.role)}:${mail}`);
  };
  const usedSpendIds = new Set();
  const accepted = [];
  let balance = Math.max(0, Math.floor(Number(liveBalance) || 0));
  let openRewards = { 75: 0, 150: 0 };
  const ordered = rawNew.slice().reverse();
  for (const raw of ordered) {
    if (!raw || typeof raw !== 'object') continue;
    const id = String(raw.id || '');
    if (!storeIdOk(id) || ids.has(id) || newIds.has(id)) continue;
    const type = String(raw.type || '');
    const at = String(raw.at || '');
    let clean = null;
    if (type === 'wheel') {
      const spin = spinFind(raw.wheelSpinId);
      const slice = spin ? STORE_WHEEL_SLICES.find((s) => s.id === spin.sliceId) : null;
      if (!spin || !slice || !spinOwned(spin) || !(Number(slice.superXp) > 0)) continue;
      if (Number(raw.superXp) !== Number(slice.superXp) || Number(raw.tokens ?? 0) !== Number(slice.tokens ?? 0)) continue;
      clean = {
        id, at: at || new Date(now).toISOString(), type: 'wheel', tokens: Number(slice.tokens) || 0, superXp: Number(slice.superXp) || 0,
        amount: 0, paidWith: 'wheel', wheelSpinId: String(spin.id), label: storeText(raw.label, 160) || 'XP Spin Wheel win',
        by: storeText(raw.by, 120),
      };
    } else if (type === 'buy') {
      if (Number(raw.tokens) !== Math.trunc(Number(raw.tokens)) || !(Number(raw.tokens) >= 1) || Number(raw.tokens) > 100) continue;
      const tokens = Number(raw.tokens);
      const price = storeSuperPrice(tokens);
      if (Number(raw.superXp) !== price.xp) continue;
      const paidWith = String(raw.paidWith || '');
      const margin = tokens * (STORE_SUPER_TOKEN_XP_PRICE - STORE_SUPER_TOKEN_XP);
      if (paidWith === 'xp') {
        if (group === 'wallet') continue;
        if (Number(raw.amount) !== 0 || Number(raw.xpSpent) !== tokens * STORE_SUPER_TOKEN_XP_PRICE) continue;
        if (Number(raw.marginXp ?? margin) !== margin) continue;
        const spend = spendsById.get(String(raw.xpSpendId || ''));
        if (!spend) continue;
        if (String(spend.area || '') !== 'super-xp' || String(spend.rewardId || '') !== 'super-xp') continue;
        if (Number(spend.cost) !== tokens * STORE_SUPER_TOKEN_XP_PRICE) continue;
        if (Number(spend.tokens) !== tokens || Number(spend.superXp) !== price.xp) continue;
        if (String(spend.kind || '') !== (group === 'sales' ? 'sales' : 'partner') || String(spend.partnerId || '') !== String(owner.id || '')) continue;
        usedSpendIds.add(String(spend.id));
        clean = {
          id, at: at || new Date(now).toISOString(), type: 'buy', tokens, superXp: price.xp, amount: 0, paidWith: 'xp',
          xpSpent: tokens * STORE_SUPER_TOKEN_XP_PRICE, marginXp: margin,
          xpSpendId: String(spend.id), label: storeText(raw.label, 160) || `Bought ${tokens} super tokens with XP`, by: storeText(raw.by, 120),
        };
      } else {
        if (group === 'sales') continue;
        if (group === 'wallet') {
          if (!['card', 'etransfer'].includes(paidWith)) continue;
        } else if (paidWith && !['funds', 'card', 'etransfer'].includes(paidWith)) continue;
        if (Number(raw.amount) !== price.total || Number(raw.base) !== price.base || Number(raw.gst) !== price.gst) continue;
        clean = {
          id, at: at || new Date(now).toISOString(), type: 'buy', tokens, superXp: price.xp, amount: price.total, base: price.base, gst: price.gst,
          ...(paidWith ? { paidWith } : {}), method: storeText(raw.method, 80), ref: storeText(raw.ref, 120),
          label: storeText(raw.label, 160) || `Bought ${tokens} super tokens`, by: storeText(raw.by, 120),
        };
      }
    } else if (type === 'bid') {
      const tokens = Number(raw.tokens || 0);
      const superXp = Number(raw.superXp || 0);
      const pairOk = (tokens === 0 && superXp === -425) || (tokens === -1 && superXp === -850) || (tokens === -2 && superXp === -1700);
      const area = String(raw.area || '');
      const jobBid = (area === '' || area === 'auction') && tokens === -1 && superXp === -850 && Boolean(storeText(raw.woId, 80));
      if (!pairOk || !(area === 'market' || jobBid)) continue;
      clean = {
        id, at: at || new Date(now).toISOString(), type: 'bid', tokens, superXp, area: jobBid ? 'auction' : 'market', itemId: storeText(raw.itemId, 80),
        refId: storeText(raw.refId, 80), label: storeText(raw.label, 200), by: storeText(raw.by, 120),
        bidTier: storeText(raw.bidTier, 20), bidAmount: Number(raw.bidAmount) || 0,
        ...(jobBid ? { woId: storeText(raw.woId, 80), address: storeText(raw.address, 200), value: Number(raw.value) || 0 } : {}),
      };
      if (!jobBid) {
        if (tokens === 0) openRewards[75] += 1;
        if (tokens === -1) openRewards[150] += 1;
      }
    } else if (type === 'bid-reward') {
      const superXp = Number(raw.superXp);
      if (String(raw.area || '') !== 'market' || Number(raw.tokens || 0) !== 0 || ![75, 150].includes(superXp)) continue;
      if (!(openRewards[superXp] > 0)) continue;
      openRewards[superXp] -= 1;
      clean = {
        id, at: at || new Date(now).toISOString(), type: 'bid-reward', tokens: 0, superXp, area: 'market', itemId: storeText(raw.itemId, 80),
        refId: storeText(raw.refId, 80), label: storeText(raw.label, 200), by: storeText(raw.by, 120),
        bidTier: storeText(raw.bidTier, 20), bidAmount: Number(raw.bidAmount) || 0,
      };
    } else if (type === 'upgrade') {
      if (Number(raw.tokens) !== -1 || Number(raw.superXp) !== -STORE_SUPER_TOKEN_XP) continue;
      if (!['market', 'tradesbook', 'store', ''].includes(String(raw.area || ''))) continue;
      clean = {
        id, at: at || new Date(now).toISOString(), type: 'upgrade', tokens: -1, superXp: -STORE_SUPER_TOKEN_XP,
        area: String(raw.area || ''), itemId: storeText(raw.itemId, 80), refId: storeText(raw.refId, 80),
        label: storeText(raw.label, 200) || 'Super XP upgrade', by: storeText(raw.by, 120),
      };
    }
    if (!clean) continue;
    if (balance + Number(clean.superXp) < 0) continue;
    balance += Number(clean.superXp);
    accepted.unshift(clean);
    newIds.add(id);
  }
  return { accepted, usedSpendIds };
};

const storeGuardWorkspace = (incoming, previous, who, now = Date.now()) => {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return incoming;
  if (!who || typeof who !== 'object') return incoming;
  const inc = incoming;
  const prev = previous && typeof previous === 'object' ? previous : {};
  const incRoof = inc.roofing && typeof inc.roofing === 'object' && !Array.isArray(inc.roofing) ? inc.roofing : null;
  const prevRoof = prev.roofing && typeof prev.roofing === 'object' && !Array.isArray(prev.roofing) ? prev.roofing : {};
  const roof = incRoof ? { ...incRoof } : null;
  const role = lower(who.role);
  const office = role === 'admin' || role === 'sales';
  const nowIso = new Date(now).toISOString();
  const clone = (value) => (value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value);
  const ownKey = wheelOwnKey(who);
  const cid = contractorIdFor(prev, who);
  const liveSpins = wheelSpinsOf(prevRoof);
  const liveSpend = wheelList(prevRoof.xpSpend);
  const liveEarn = wheelList(prevRoof.xpEarn);
  const liveWallets = wheelList(prevRoof.superWallets);
  const acceptedNewSpinsChron = [];
  let roofChanged = false;
  const usedSuperSpendIds = new Set();

  if (roof) {
    const incSpins = wheelSpinsOf(roof);
    const incSpend = wheelList(roof.xpSpend);
    const incEarn = wheelList(roof.xpEarn);
    const liveSpinIds = new Set(liveSpins.map((spin) => String(spin.id || '')));
    const liveSpendIds = new Set(liveSpend.map((row) => String(row.id || '')));
    const liveEarnIds = new Set(liveEarn.map((row) => String(row.id || '')));
    const candidateSpends = new Map();
    for (const row of incSpend) {
      if (!row || !row.id || liveSpendIds.has(String(row.id))) continue;
      if (!xpRowIsMine(row, who, prev)) continue;
      if (!candidateSpends.has(String(row.id))) candidateSpends.set(String(row.id), row);
    }
    const candidateEarns = new Map();
    for (const row of incEarn) {
      if (!row || !row.id || liveEarnIds.has(String(row.id))) continue;
      if (!xpRowIsMine(row, who, prev)) continue;
      if (!candidateEarns.has(String(row.id))) candidateEarns.set(String(row.id), row);
    }
    let wantKind = 'admin';
    let wantPid = '';
    if (role === 'contractor' && cid) { wantKind = 'partner'; wantPid = String(cid); }
    else if (role === 'sales') { wantKind = 'sales'; wantPid = String(salesIdFor(prev, who) || ''); }
    else if (role === 'worker') {
      const acct = staffAccountFor(prev, who);
      const crew = String((acct && acct.crew) || who.crew || '').trim();
      if (cid && crew) { wantKind = 'crew'; wantPid = String(cid); } else wantKind = 'worker';
    }
    else if (role === 'customer') wantKind = 'customer';
    const wheelOnly = wantKind === 'admin' || wantKind === 'customer' || wantKind === 'worker';
    const ownSpins = () => [...acceptedNewSpinsChron, ...liveSpins].filter((spin) => wheelSpinIsMine(spin, who) || String(spin.accountKey || '') === ownKey);
    let wheelOnlyBalance = 0;
    for (const spin of ownSpins()) wheelOnlyBalance += Math.max(0, Number(spin.xp) || 0) - Math.max(0, Number(spin.costXp) || 0);
    const freeUsed = () => {
      let count = 0;
      for (const spin of ownSpins()) {
        if (String(spin.paid || '') !== 'free') continue;
        const t = Date.parse(spin.at || '');
        if (!Number.isFinite(t)) continue;
        if (now - t < STORE_WHEEL_WINDOW && now - t >= -60000) count += 1;
      }
      return count;
    };
    const newSpinsRaw = incSpins.filter((spin) => spin && spin.id && !liveSpinIds.has(String(spin.id)));
    const seenNewSpinIds = new Set();
    for (const raw of newSpinsRaw.slice().reverse()) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
      const id = String(raw.id || '');
      if (!storeIdOk(id) || seenNewSpinIds.has(id) || liveSpinIds.has(id)) continue;
      if (raw.accountKey && String(raw.accountKey) !== ownKey) continue;
      if (!raw.accountKey && !sameEmail(raw.email, who.email)) continue;
      const slice = STORE_WHEEL_SLICES.find((s) => s.id === String(raw.sliceId || ''));
      if (!slice) continue;
      if (String(raw.type || '') !== slice.type || String(raw.label || '') !== slice.label) continue;
      if (Number(raw.xp || 0) !== Number(slice.xp || 0) || Number(raw.superXp || 0) !== Number(slice.superXp || 0) || Number(raw.tokens || 0) !== Number(slice.tokens || 0)) continue;
      if (String(raw.kind || '') !== wantKind) continue;
      if (wantPid && String(raw.partnerId || '') !== wantPid) continue;
      if (wantKind === 'crew') {
        const acct = staffAccountFor(prev, who);
        const crew = lower(String((acct && acct.crew) || who.crew || '').trim());
        if (!crew || lower(String(raw.crew || '').trim()) !== crew) continue;
      }
      const paid = String(raw.paid || '');
      if (!['free', 'xp'].includes(paid)) continue;
      const cost = paid === 'xp' ? STORE_WHEEL_COST : 0;
      if (Number(raw.costXp || 0) !== cost) continue;
      if (paid === 'free') {
        if (freeUsed() >= STORE_WHEEL_FREE) continue;
      } else if (wheelOnly) {
        if (wheelOnlyBalance < STORE_WHEEL_COST) continue;
      }
      let spendId = '';
      let earnId = '';
      if (!wheelOnly) {
        if (paid === 'xp') {
          const spend = candidateSpends.get(String(raw.spendId || ''));
          if (!spend || String(spend.area || '') !== 'wheel' || String(spend.rewardId || '') !== 'wheel-spin') continue;
          if (Number(spend.cost) !== STORE_WHEEL_COST || String(spend.spinId || '') !== id || String(spend.kind || '') !== wantKind) continue;
          if (wantPid && String(spend.partnerId || '') !== wantPid) continue;
          spendId = String(spend.id);
        }
        if (Number(slice.xp) > 0) {
          const earn = candidateEarns.get(String(raw.earnId || ''));
          if (!earn || String(earn.area || '') !== 'wheel' || String(earn.action || '') !== 'spin') continue;
          if (Number(earn.xp) !== Number(slice.xp) || Number(earn.amount || 0) !== 0 || String(earn.spinId || '') !== id) continue;
          if (String(earn.kind || '') !== wantKind) continue;
          if (wantPid && String(earn.partnerId || '') !== wantPid) continue;
          earnId = String(earn.id);
        }
      }
      const cleanSpin = {
        id, at: nowIso, accountKey: ownKey, walletKey: storeText(raw.walletKey, 120), role, kind: wantKind,
        partnerId: wantPid, crew: storeText(raw.crew, 80), email: lower(who.email || ''), name: storeText(raw.name, 120),
        sliceId: slice.id, label: slice.label, type: slice.type, xp: Number(slice.xp) || 0, superXp: Number(slice.superXp) || 0,
        tokens: Number(slice.tokens) || 0, paid, costXp: cost, spendId, earnId, superAwarded: Boolean(Number(slice.superXp) > 0),
        auditRef: storeText(raw.auditRef, 80),
      };
      acceptedNewSpinsChron.push(cleanSpin);
      seenNewSpinIds.add(id);
      wheelOnlyBalance += Number(slice.xp || 0) - (paid === 'xp' ? STORE_WHEEL_COST : 0);
    }
    const acceptedWheelSpendIds = new Set(acceptedNewSpinsChron.map((spin) => spin.spendId).filter(Boolean));
    const acceptedWheelEarnIds = new Set(acceptedNewSpinsChron.map((spin) => spin.earnId).filter(Boolean));

    /* Validate Super XP history on the two record types that hold it, plus the
       wheel-only wallets. Only valid new rows are added to the office copy. */
    const spinOwnedWalletSpin = (spin, email) => Boolean(email) && (sameEmail(spin.email, email) || String(spin.accountKey || '').toLowerCase() === `${lower(spin.role)}:${lower(email)}`);
    const superSpinsFor = (kind, id, email) => {
      const out = [...liveSpins, ...acceptedNewSpinsChron];
      if (kind === 'partner') return out.filter((spin) => spin.kind === 'partner' && String(spin.partnerId || '') === String(id || ''));
      if (kind === 'sales') return out.filter((spin) => spin.kind === 'sales' && String(spin.partnerId || '') === String(id || ''));
      return out.filter((spin) => spinOwnedWalletSpin(spin, email));
    };
    const applyRecSuper = (liveRec, incRec, group, id) => {
      if (!incRec || typeof incRec !== 'object') return incRec;
      const baseRec = liveRec || { superXp: 0, superXpHistory: [], superTokensUsed: 0, superUpgradesUsed: 0, superBidsUsed: 0 };
      const res = storeGuardSuperRows({
        liveRows: baseRec.superXpHistory, incRows: incRec.superXpHistory,
        group, owner: { id, email: incRec.email || baseRec.email || '' },
        liveBalance: baseRec.superXp, acceptedSpins: superSpinsFor(group, id, incRec.email || baseRec.email || ''),
        spendsById: candidateSpends, now,
      });
      for (const sid of res.usedSpendIds) usedSuperSpendIds.add(String(sid));
      const out = { ...clone(incRec) };
      if (res.accepted.length) {
        const next = applySuperHistory(clone(baseRec), res.accepted);
        for (const key of [...WHEEL_ROSTER_FIELDS, 'superBidsUsed']) if (next[key] !== undefined) out[key] = next[key];
        if (Array.isArray(next.superXpHistory)) out.superXpHistory = next.superXpHistory;
      } else {
        for (const key of [...WHEEL_ROSTER_FIELDS, 'superBidsUsed']) {
          if (baseRec[key] !== undefined) out[key] = clone(baseRec[key]);
          else delete out[key];
        }
      }
      return out;
    };

    if (Array.isArray(roof.contractors)) {
      const liveCs = listOf(prevRoof.contractors);
      roof.contractors = roof.contractors.map((c) => {
        if (!c || typeof c !== 'object' || !c.id) return c;
        const live = liveCs.find((x) => x && String(x.id) === String(c.id)) || null;
        return applyRecSuper(live, c, 'partner', c.id);
      });
      roofChanged = true;
    }
    if (Array.isArray(roof.salesStaff)) {
      const liveSs = listOf(prevRoof.salesStaff);
      roof.salesStaff = roof.salesStaff.map((a) => {
        if (!a || typeof a !== 'object' || !a.id) return a;
        const live = liveSs.find((x) => x && String(x.id) === String(a.id)) || null;
        return applyRecSuper(live, a, 'sales', a.id);
      });
      roofChanged = true;
    }
    if (Array.isArray(roof.superWallets) || liveWallets.length) {
      const incWallets = wheelList(roof.superWallets);
      const outWallets = liveWallets.map(cloneJson);
      for (let i = 0; i < outWallets.length; i += 1) {
        const liveW = outWallets[i];
        if (!superWalletIsMine(liveW, who)) continue;
        const incW = incWallets.find((w) => superWalletIsMine(w, who) && String(w.key || '').toLowerCase() === String(liveW.key || '').toLowerCase()) || null;
        if (!incW) continue;
        const res = storeGuardSuperRows({
          liveRows: liveW.superXpHistory, incRows: incW.superXpHistory, group: 'wallet',
          owner: { email: liveW.email || who.email || '' }, liveBalance: liveW.superXp,
          acceptedSpins: superSpinsFor('wallet', '', liveW.email || who.email || ''), spendsById: candidateSpends, now,
        });
        if (!res.accepted.length) continue;
        const next = applySuperHistory(clone(liveW), res.accepted);
        for (const key of [...WHEEL_ROSTER_FIELDS, 'superBidsUsed']) if (next[key] !== undefined) outWallets[i][key] = next[key];
        if (Array.isArray(next.superXpHistory)) outWallets[i].superXpHistory = next.superXpHistory;
      }
      const liveKeys = new Set(outWallets.map((w) => `${String(w.kind || '')}|${String(w.key || '').toLowerCase()}`));
      for (const incW of incWallets) {
        if (!incW || typeof incW !== 'object' || !superWalletIsMine(incW, who)) continue;
        const mk = `${String(incW.kind || '')}|${String(incW.key || '').toLowerCase()}`;
        if (liveKeys.has(mk) || !incW.kind || !incW.key) continue;
        const meta = { kind: storeText(incW.kind, 20), key: storeText(incW.key, 160), email: lower(who.email || ''), name: storeText(incW.name, 120), company: storeText(incW.company, 120), partnerId: storeText(incW.partnerId, 80), crew: storeText(incW.crew, 80) };
        if (!['worker', 'customer', 'admin'].includes(meta.kind)) continue;
        const res = storeGuardSuperRows({
          liveRows: [], incRows: incW.superXpHistory, group: 'wallet', owner: { email: meta.email }, liveBalance: 0,
          acceptedSpins: superSpinsFor('wallet', '', meta.email), spendsById: candidateSpends, now,
        });
        if (!res.accepted.length) continue;
        const baseRec = {
          id: storeIdOk(incW.id) ? String(incW.id) : `SW-${now.toString(36).toUpperCase()}`, kind: meta.kind, key: meta.key, email: meta.email,
          name: meta.name, company: meta.company, partnerId: meta.partnerId, crew: meta.crew, roleLabel: storeText(incW.roleLabel, 60),
          superXp: 0, superXpHistory: [], superTokensUsed: 0, superUpgradesUsed: 0, superBidsUsed: 0, at: nowIso,
        };
        outWallets.push(applySuperHistory(baseRec, res.accepted));
        liveKeys.add(mk);
      }
      roof.superWallets = outWallets;
      roofChanged = true;
    }

    /* Rebuild the XP rows the office holds plus this account's valid new rows. */
    if (Array.isArray(roof.xpSpend) || Array.isArray(roof.xpEarn) || Array.isArray(roof.xpWheel?.spins)) {
      const nextSpend = liveSpend.map(cloneJson);
      for (const row of liveSpend) {
        if (!xpRowIsMine(row, who, prev)) continue;
        const incomingRow = incSpend.find((x) => x && String(x.id || '') === String(row.id || ''));
        if (incomingRow && incomingRow.undoneAt && !row.undoneAt) {
          const target = nextSpend.find((x) => x && String(x.id || '') === String(row.id || ''));
          if (target) target.undoneAt = incomingRow.undoneAt;
        }
      }
      for (const row of incSpend) {
        if (!row || !row.id || liveSpendIds.has(String(row.id))) continue;
        if (!candidateSpends.has(String(row.id))) continue;
        const area = String(row.area || '');
        const id = String(row.id);
        if (area === 'wheel') {
          if (!acceptedWheelSpendIds.has(id)) continue;
        } else if (area === 'super-xp') {
          if (!usedSuperSpendIds.has(id)) continue;
        }
        nextSpend.unshift(cloneJson(row));
      }
      const nextEarn = liveEarn.map(cloneJson);
      for (const row of liveEarn) {
        if (!xpRowIsMine(row, who, prev)) continue;
        const incomingRow = incEarn.find((x) => x && String(x.id || '') === String(row.id || ''));
        if (incomingRow && incomingRow.undoneAt && !row.undoneAt) {
          const target = nextEarn.find((x) => x && String(x.id || '') === String(row.id || ''));
          if (target) target.undoneAt = incomingRow.undoneAt;
        }
      }
      for (const row of incEarn) {
        if (!row || !row.id || liveEarnIds.has(String(row.id))) continue;
        if (!candidateEarns.has(String(row.id))) continue;
        const area = String(row.area || '');
        const id = String(row.id);
        if (area === 'wheel' && !acceptedWheelEarnIds.has(id)) continue;
        nextEarn.unshift(cloneJson(row));
      }
      if (Array.isArray(roof.xpSpend) || Array.isArray(prevRoof.xpSpend)) roof.xpSpend = nextSpend;
      if (Array.isArray(roof.xpEarn) || Array.isArray(prevRoof.xpEarn)) roof.xpEarn = nextEarn;
      if (Array.isArray(roof.xpWheel?.spins) || liveSpins.length) {
        const acceptedNewest = acceptedNewSpinsChron.slice().reverse();
        roof.xpWheel = { ...(roof.xpWheel && typeof roof.xpWheel === 'object' ? roof.xpWheel : {}), spins: [...acceptedNewest, ...liveSpins.map(cloneJson)].slice(0, 500) };
      }
      roofChanged = true;
    }

    /* Sales seats follow the team plan: 1 salesman = 1 seat at $400 + GST,
       2 salesmen = 2 seats at $800 + GST, 3+ salesmen = 3 seats at $2,500 + GST.
       One team payment covers every sales account on the roster for the month.
       Paid state needs that payment row. */
    const incSubs = roof.subscriptions && typeof roof.subscriptions === 'object' ? roof.subscriptions : null;
    const liveSubs = prevRoof.subscriptions && typeof prevRoof.subscriptions === 'object' ? prevRoof.subscriptions : null;
    const liveSeats = listOf(liveSubs?.seatPayments);
    if ((incSubs && Array.isArray(incSubs.seatPayments)) || liveSeats.length) {
      const incSeats = listOf(incSubs?.seatPayments);
      const liveSeatIds = new Set(liveSeats.map((p) => String(p?.id || '')));
      const monthKeyNow = safetyAlbertaDay(now).slice(0, 7);
      const liveRoster = listOf(prevRoof.salesStaff);
      const incRoster = listOf(roof.salesStaff);
      const usedMonths = new Set();
      const usedTeamMonths = new Set();
      for (const p of liveSeats) {
        if (!(p && p.role === 'Sales')) continue;
        if (p.salesId) usedMonths.add(`${String(p.salesId)}|${String(p.month || '')}`);
        if (p.salesTeam) usedTeamMonths.add(String(p.month || ''));
      }
      const salesRosterForPlan = incRoster.filter((a) => a && a.id).length >= liveRoster.filter((a) => a && a.id).length ? incRoster : liveRoster;
      const salesTeamCount = salesRosterForPlan.filter((a) => a && a.id).length;
      const salesPlanForServer = salesTeamCount <= 1
        ? { seats: 1, base: 400, gst: 20 }
        : salesTeamCount === 2
          ? { seats: 2, base: 800, gst: 40 }
          : { seats: 3, base: 2500, gst: 125 };
      const usedPartnerMonths = new Set();
      for (const p of liveSeats) if (p && p.contractorId && String(p.role || '') !== 'Sales') usedPartnerMonths.add(`${String(p.contractorId)}|${String(p.month || '')}`);
      const liveContractors = listOf(prevRoof.contractors);
      const incContractors = listOf(roof.contractors);
      const acceptedSeats = [];
      for (const raw of incSeats) {
        if (!raw || typeof raw !== 'object' || !raw.id) continue;
        const id = String(raw.id);
        if (liveSeatIds.has(id) || !storeIdOk(id)) continue;
        if (String(raw.role || '') === 'Sales' || raw.salesId) {
          if (String(raw.role || '') !== 'Sales') continue;
          const salesId = String(raw.salesId || '');
          const rosterRec = incRoster.find((a) => a && String(a.id) === salesId) || liveRoster.find((a) => a && String(a.id) === salesId) || null;
          if (!rosterRec || !sameEmail(rosterRec.email, raw.salesEmail)) continue;
          if (role === 'sales') {
            if (String(salesIdFor(prev, who) || '') !== salesId || !sameEmail(who.email, rosterRec.email)) continue;
          } else if (!office) continue;
          if (String(raw.month || '') !== monthKeyNow) continue;
          const isTeamPayment = Boolean(raw.salesTeam) || salesPlanForServer.seats > 1;
          if (isTeamPayment ? usedTeamMonths.has(monthKeyNow) : usedMonths.has(`${salesId}|${monthKeyNow}`)) continue;
          if (Number(raw.amount) !== Number((salesPlanForServer.base + salesPlanForServer.gst).toFixed(2)) || Number(raw.base) !== salesPlanForServer.base || Number(raw.gst) !== salesPlanForServer.gst) continue;
          if (Number(raw.seats ?? salesPlanForServer.seats) !== salesPlanForServer.seats) continue;
          const at = nowIso;
          usedMonths.add(`${salesId}|${monthKeyNow}`);
          usedTeamMonths.add(monthKeyNow);
          acceptedSeats.push({
            id, at, amount: Number((salesPlanForServer.base + salesPlanForServer.gst).toFixed(2)), base: salesPlanForServer.base, gst: salesPlanForServer.gst,
            salesId, salesEmail: lower(rosterRec.email || ''), salesName: storeText(rosterRec.name, 120), role: 'Sales', contractorId: null,
            salesTeam: isTeamPayment, month: monthKeyNow, seats: salesPlanForServer.seats,
            label: storeText(raw.label, 160) || (isTeamPayment ? `Sales team · ${salesTeamCount} salesman${salesTeamCount === 1 ? '' : 'en'} · ${salesPlanForServer.seats} seat${salesPlanForServer.seats === 1 ? '' : 's'} · ${monthKeyNow}` : `${rosterRec.name || rosterRec.email || salesId} · sales seat · ${monthKeyNow}`),
          });
          continue;
        }
        const contractorId = String(raw.contractorId || '');
        if (!contractorId) continue;
        const partnerRec = incContractors.find((c) => c && String(c.id) === contractorId) || liveContractors.find((c) => c && String(c.id) === contractorId) || null;
        if (!partnerRec) continue;
        if (role === 'contractor' || role === 'worker') {
          if (String(cid || '') !== contractorId) continue;
        } else if (!office) continue;
        if (String(raw.month || '') !== monthKeyNow) continue;
        if (usedPartnerMonths.has(`${contractorId}|${monthKeyNow}`)) continue;
        const partnerMain = Boolean(partnerRec.mainPartner && partnerRec.mainPartner.active);
        const partnerWorkers = Math.max(0, Math.round(Number(partnerRec.crew) || 0));
        const partnerSeatPlan = partnerMain ? { seats: 1, fee: 2500 } : partnerWorkers <= 4 ? { seats: 1, fee: 400 } : partnerWorkers <= 8 ? { seats: 2, fee: 800 } : { seats: 3, fee: 2500 };
        const partnerBase = Math.round(partnerSeatPlan.fee * 100) / 100;
        const partnerGst = Math.round(partnerBase * 0.05 * 100) / 100;
        const partnerTotal = Math.round((partnerBase + partnerGst) * 100) / 100;
        if (Number(raw.amount) !== partnerTotal || Number(raw.base) !== partnerBase || Number(raw.gst) !== partnerGst) continue;
        if (Number(raw.seats ?? partnerSeatPlan.seats) !== partnerSeatPlan.seats) continue;
        usedPartnerMonths.add(`${contractorId}|${monthKeyNow}`);
        acceptedSeats.push({
          id, at: nowIso, amount: partnerTotal, base: partnerBase, gst: partnerGst, contractorId,
          month: monthKeyNow, seats: partnerSeatPlan.seats,
          label: storeText(raw.label, 160) || `${partnerRec.company || partnerRec.name || contractorId} · partner subscription · ${monthKeyNow}`,
        });
      }
      const outSeats = [...liveSeats.map(cloneJson), ...acceptedSeats];
      roof.subscriptions = { ...(incSubs && typeof incSubs === 'object' ? incSubs : {}), seatPayments: outSeats };
      if (Array.isArray(roof.salesStaff)) {
        roof.salesStaff = listOf(roof.salesStaff).map((a) => {
          if (!a || typeof a !== 'object' || !a.id) return a;
          const held = liveRoster.find((x) => x && String(x.id) === String(a.id));
          if (!held) return a;
          const out = { ...clone(a) };
          const paidRow = acceptedSeats.find((p) => p.role === 'Sales' && (p.salesTeam || String(p.salesId) === String(a.id)));
          if (paidRow) {
            out.seatPaidMonth = paidRow.month;
            out.seatPaidAt = paidRow.at;
            out.seatPaidAmount = paidRow.amount;
            out.seatSeats = paidRow.seats;
            out.seatMethod = storeText(a.seatMethod, 80) || 'Interac e-Transfer';
            out.subscription = 'active';
          } else {
            for (const key of ['seatPaidMonth', 'seatPaidAt', 'seatPaidAmount', 'seatSeats', 'seatMethod', 'subscription']) {
              if (held[key] === undefined) delete out[key];
              else out[key] = clone(held[key]);
            }
          }
          return out;
        });
      }
      if (Array.isArray(roof.contractors)) {
        roof.contractors = listOf(roof.contractors).map((a) => {
          if (!a || typeof a !== 'object' || !a.id) return a;
          const held = liveContractors.find((x) => x && String(x.id) === String(a.id));
          if (!held) return a;
          const out = { ...clone(a) };
          const paidRow = acceptedSeats.find((p) => !p.role && String(p.contractorId) === String(a.id));
          if (paidRow) {
            out.seatPaidMonth = paidRow.month;
            out.seatPaidAt = paidRow.at;
            out.seatPaidAmount = paidRow.amount;
            out.seatSeats = paidRow.seats;
            out.seatMethod = storeText(a.seatMethod, 80) || 'Interac e-Transfer';
            out.subscription = 'active';
          } else {
            for (const key of ['seatPaidMonth', 'seatPaidAt', 'seatPaidAmount', 'seatSeats', 'seatMethod', 'subscription']) {
              if (held[key] === undefined) delete out[key];
              else out[key] = clone(held[key]);
            }
          }
          return out;
        });
      }
      roofChanged = true;
    }
    if (roofChanged) inc.roofing = roof;
  }

  /* Tiger Market: stock is the seller's or office's whole number 0 to 9999
     (blank means not counted). Nothing else can change stock, and a new
     listing starts as a live auction with the rules the browser uses. */
  const prevMarket = prev.market && typeof prev.market === 'object' ? prev.market : {};
  const incMarket = inc.market && typeof inc.market === 'object' ? inc.market : null;
  const liveListings = listOf(prevMarket.listings);
  if (incMarket && (Array.isArray(incMarket.listings) || liveListings.length)) {
    const incListings = listOf(incMarket.listings);
    const liveById = new Map(liveListings.map((l) => [String(l?.id || ''), l]));
    const out = [];
    for (const live of liveListings) {
      if (!live || !live.id) continue;
      const incL = incListings.find((l) => l && String(l.id || '') === String(live.id));
      if (!incL) {
        const seller = sameEmail(live.sellerEmail, who.email);
        const bids = listOf(live.bids).length;
        const canRemove = (seller || office) && live.status !== 'sold' && bids === 0;
        if (!canRemove) out.push(clone(live));
        continue;
      }
      const next = clone(live);
      const seller = sameEmail(live.sellerEmail, who.email);
      const wasLive = String(live.status || 'live') !== 'sold';
      const curStock = live.stock === undefined ? null : live.stock;
      const wanted = storeMarketStock(incL.stock === undefined ? curStock : incL.stock);
      if ((seller || office) && wanted.ok && wanted.value !== curStock) {
        next.stock = wanted.value;
        next.stockUpdatedAt = nowIso;
        next.stockUpdatedBy = storeText(who.name || who.email, 120);
      } else {
        next.stock = curStock;
        if (live.stockUpdatedAt === undefined) delete next.stockUpdatedAt; else next.stockUpdatedAt = live.stockUpdatedAt;
        if (live.stockUpdatedBy === undefined) delete next.stockUpdatedBy; else next.stockUpdatedBy = live.stockUpdatedBy;
      }
      if (wasLive) {
        if (seller) {
          const boost = marketBoostClean(live, incL, who, now);
          if (boost) {
            next.price = boost.price;
            next.floorPrice = boost.floorPrice;
            next.floorBoost = boost.floorBoost;
          }
        }
        const liveBids = listOf(live.bids).filter(Boolean);
        const nextBids = liveBids.map(cloneJson);
        let bidsAdded = false;
        for (const raw of listOf(incL.bids)) {
          if (!raw || !raw.id) continue;
          const bidId = String(raw.id);
          if (liveBids.some((b) => b && String(b.id) === bidId) || nextBids.some((b) => String(b.id) === bidId)) continue;
          const cleanBid = marketBidClean(live, raw, who, now);
          if (!cleanBid) continue;
          nextBids.push(cleanBid);
          bidsAdded = true;
        }
        if (bidsAdded) {
          const lead = marketLeadOf({ bids: nextBids });
          next.bids = nextBids.map((b) => ({ ...b, status: lead && String(b.id) === String(lead.id) ? 'leading' : 'outbid' }));
          next.bidCount = nextBids.length;
          if (lead) {
            next.lastBidAt = lead.at || nowIso;
            next.highestBid = round2(Number(lead.amount) || 0);
          }
          const incEnd = Date.parse(incL.auctionEndsAt || '');
          const liveEnd = Date.parse(live.auctionEndsAt || '');
          if (Number.isFinite(incEnd) && incEnd > (Number.isFinite(liveEnd) ? liveEnd : 0) && incEnd > now && incEnd <= now + 48 * 3600 * 1000) {
            next.auctionEndsAt = new Date(incEnd).toISOString();
          }
        } else if (!liveBids.length) {
          const incEnd = Date.parse(incL.auctionEndsAt || '');
          const liveEnd = Date.parse(live.auctionEndsAt || '');
          if (Number.isFinite(incEnd) && incEnd > (Number.isFinite(liveEnd) ? liveEnd : 0) && incEnd > now && incEnd <= now + 25 * 3600 * 1000) {
            next.auctionEndsAt = new Date(incEnd).toISOString();
            if (Number(incL.round) === (Number(live.round) || 0) + 1) next.round = Number(incL.round);
          }
        }
        const settle = marketSettleClean(live, incL, who, now, office);
        if (settle) {
          Object.assign(next, settle);
          const wonId = String(settle.winningBidId || '');
          if (Array.isArray(next.bids)) {
            next.bids = next.bids.map((b) => (b ? { ...b, status: wonId && String(b.id) === wonId ? 'won' : (b.status === 'won' ? 'outbid' : b.status) } : b));
          }
        }
      }
      if (wasLive && incL.chat !== undefined) {
        const mergedChat = marketChatMerge(live, incL.chat, who, now, true);
        if (mergedChat.length) next.chat = mergedChat; else delete next.chat;
      }
      if (incL.questions !== undefined) next.questions = clone(incL.questions);
      if (incL.delivery !== undefined) {
        const mergedDelivery = marketDeliveryMerge(next, incL.delivery, who, now, office);
        if (mergedDelivery) next.delivery = mergedDelivery;
      }
      out.push(next);
    }
    for (const raw of incListings) {
      if (!raw || typeof raw !== 'object' || !raw.id) continue;
      if (liveById.has(String(raw.id))) continue;
      const sellerEmail = lower(raw.sellerEmail || '');
      if (!sameEmail(sellerEmail, who.email) && !office) continue;
      const sameSeller = sellerEmail === lower(who.email);
      const clean = cleanNewListing(raw, { ...who, role: sameSeller ? who.role : (raw.sellerRole || who.role), name: sameSeller ? who.name : (raw.sellerName || who.name) });
      if (!clean.ok) continue;
      if (!sameSeller && office) {
        clean.listing.sellerEmail = sellerEmail;
        clean.listing.sellerName = storeText(raw.sellerName || 'Partner', 80);
        clean.listing.sellerRole = ['sales', 'contractor', 'worker', 'admin', 'customer'].includes(String(raw.sellerRole || '')) ? String(raw.sellerRole) : 'contractor';
      }
      const newChat = marketChatMerge({ ...clean.listing, status: 'live' }, raw.chat, who, now, true);
      if (newChat.length) clean.listing.chat = newChat;
      out.push(clean.listing);
    }
    inc.market = { ...incMarket, listings: out };
  }
  return inc;
};

/* Read-only count of open sign-ins across every account. New sign-ins live in
   separate rows (sessions.listAll); older ones still live in the office record.
   Removed accounts and expired sign-ins do not count. */
async function activeSignIns(db, sessions, now = Date.now()) {
  const rows = [];
  if (sessions && typeof sessions.listAll === 'function') {
    try {
      const list = await sessions.listAll();
      if (Array.isArray(list)) rows.push(...list.filter((row) => row && row.email));
    } catch (err) {
      /* count what the office record holds */
    }
  }
  const legacy = db && db.sessions && typeof db.sessions === 'object' ? db.sessions : {};
  for (const [sid, entry] of Object.entries(legacy)) {
    if (entry && entry.email) rows.push({ sid, ...entry });
  }
  const seen = new Set();
  const byEmail = new Map();
  let devices = 0;
  for (const row of rows) {
    const email = String(row.email || '').trim().toLowerCase();
    const user = db && db.users ? db.users[email] : null;
    if (!email || !user || user.removed || user.scimDisabled) continue;
    const end = row.exp ? Date.parse(row.exp) : NaN;
    if (Number.isFinite(end) && end < now) continue;
    const sid = String(row.sid || '');
    if (sid) {
      if (seen.has(sid)) continue;
      seen.add(sid);
    }
    devices += 1;
    byEmail.set(email, (byEmail.get(email) || 0) + 1);
  }
  return { devices, accounts: byEmail.size, byEmail };
}

export async function handleApi({ request, url, store, auth, sessions = null, shares, email, realtime, appOrigin, sms = null, ownerSetupToken = '', backups = null, rows = null, photos = null, usageSize = null, usageDays = null, storePayments = null, startedAt = 0, environmentOverride = '', offsiteEnv = {}, waitUntil = null }) {
  const method = request.method || 'GET';
  const parts = url.pathname.split('/').filter(Boolean).slice(1);
  const [first, second, third] = parts;
  const cookies = cookieReader(request.headers.get('cookie'));
  /* The person behind this request, unless they are an administrator signing in
     from a network the owner has not allowed. A blocked administrator is treated
     as signed out on every office route, so an open session from another place
     does not keep administrator access. */
  /* Who the session cookie belongs to, read once per request. The rate limit
     knows the account from this, and the route reuses the same answer. */
  let personPromise = null;
  const personOfCookie = () => {
    if (!personPromise) personPromise = auth.currentPerson(cookies);
    return personPromise;
  };
  const signedIn = async () => {
    const who = await personOfCookie();
    if (!who) return null;
    if (who.role === 'admin') {
      const held = await store.read().catch(() => null);
      if (held && adminIpBlocked(held.workspace, adTrackIp(request), who)) return null;
    }
    return who;
  };
  /* Every door has a budget. Public doors count by network address; signed-in
     work counts by account, so one office network can hold many people without
     one person's work holding back the rest. */
  const doorIp = adTrackIp(request);
  const publicDoor = publicDoorClass(first, second, third, method);
  let gate;
  if (publicDoor) {
    gate = doorLimit({ cls: publicDoor, key: `ip:${doorIp}` });
  } else {
    const caller = await personOfCookie();
    gate = caller
      ? doorLimit({ cls: officeDoorClass(first, second, method), key: `account:${lower(caller.email)}` })
      : doorLimit({ cls: 'publicDefault', key: `ip:${doorIp}` });
  }
  if (!gate.ok) {
    const limited = json(429, { ok: false, error: 'Too many requests. Try again shortly.', retryAfter: gate.retryAfter });
    limited.headers.set('retry-after', String(gate.retryAfter));
    return limited;
  }
  /* The office can require two-factor from everyone. The setting lives in the
     office record, so it travels with the office and is read where the office is
     read. A read is not counted against the plan's write allowance. */
  /* A line the office writes itself is sealed the same way a saved line is: it
     takes the fingerprint of the newest line already in the trail, so the chain
     has no gap in it. */
  const writeAuditLine = async (id, line) => {
    if (!rows) return;
    const held = await rows.readCollection('audit').catch(() => []);
    const existing = held.filter((row) => row && row.data).map((row) => row.data);
    const { stamped } = await sealAuditLines([...existing, { ...line, id }]);
    const sealed = stamped.get(String(id)) || line;
    await rows.writeRow('audit', id, sealed, 1, 0).catch(() => null);
    /* Keep the new line's id in the office's row list, so a later request that
       reads the trail finds it instead of only the ids it knew before. */
    if (store && typeof store.update === 'function') {
      const liveRows = await rows.readAll().catch(() => null);
      if (liveRows) {
        const held = rowIndexOf(rows.versions(liveRows));
        await store.update((next) => {
          const kept = next.rowIndex && typeof next.rowIndex === 'object' ? next.rowIndex : {};
          const together = {};
          for (const collection of rows.COLLECTIONS) {
            const ids = new Set([...(Array.isArray(kept[collection]) ? kept[collection] : []), ...(held[collection] || [])]);
            together[collection] = [...ids];
          }
          next.rowIndex = together;
        }).catch(() => null);
      }
    }
  };

  /* Webhook deliveries run after the answer is built: on Cloudflare through the
     request's waitUntil, and on the laptop server as a background promise. */
  const runWebhookFlush = () => {
    const work = flushWebhooks({ store, auth }).catch(() => null);
    if (typeof waitUntil === 'function') {
      try {
        waitUntil(work);
      } catch (err) {
        /* the next save or the owner's screen tries again */
      }
    }
    return work;
  };

  /* API keys and webhooks belong to the owner alone: an administrator account
     that is not the owner address is turned away. */
  const ownerOnly = async () => {
    const who = await signedIn();
    if (!who) return { error: json(401, { ok: false, error: 'Sign in as the owner to manage API keys and webhooks.' }) };
    const isOwner = who.role === 'admin' && lower(who.email) === lower(auth.ownerEmail);
    if (!isOwner) return { error: json(403, { ok: false, error: 'Only the owner can manage API keys and webhooks.' }) };
    if (who.via !== 'sso' && !who.twoFactor && (await officeNeedsTwoFactor())) {
      return { error: json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to manage API keys and webhooks.' }) };
    }
    return { who };
  };

  /* One audit line for an owner change, sealed and shaped like every other line. */
  const officeAudit = async (who, action, subject, outcome) => {
    const at = new Date().toISOString();
    const heldDb = await store.read();
    const seq = Math.max(Number(heldDb.workspace && heldDb.workspace.auditSeq) || 0, 1042) + 1;
    const line = {
      id: `AUD-${randomId(4)}`,
      ref: `AUD-${seq}`,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action,
      subject,
      outcome,
    };
    if (rows) {
      await writeAuditLine(line.id, line);
      const liveRows = await rows.readAll().catch(() => null);
      if (liveRows) {
        const held = rowIndexOf(rows.versions(liveRows));
        await store.update((next) => {
          const kept = next.rowIndex && typeof next.rowIndex === 'object' ? next.rowIndex : {};
          const together = {};
          for (const collection of rows.COLLECTIONS) {
            const ids = new Set([...(Array.isArray(kept[collection]) ? kept[collection] : []), ...(held[collection] || [])]);
            together[collection] = [...ids];
          }
          next.rowIndex = together;
        }).catch(() => null);
      }
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        ws.auditSeq = Math.max(Number(ws.auditSeq) || 0, seq);
      });
    } else {
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        ws.audit = [line, ...(Array.isArray(ws.audit) ? ws.audit : [])];
        ws.auditSeq = Math.max(Number(ws.auditSeq) || 0, seq);
      });
    }
    return line;
  };

  const officeNeedsTwoFactor = async () => {
    try {
      const db = await store.read();
      return Boolean(db.workspace && db.workspace.security && db.workspace.security.requireTwoFactor);
    } catch (err) {
      return false;
    }
  };
  /* A person who must set up two-factor first can still sign in, read who they
     are and set it up. Everything else waits until the code is on. */
  const twoFactorGate = async (who) => {
    /* A sign-in through the company provider already carries the provider's
       own check. It does not ask the same person for a local six-digit code. */
    if (!who || who.role === 'customer' || who.twoFactor || who.via === 'sso') return false;
    try {
      const db = await store.read();
      return Boolean(db.workspace && db.workspace.security && db.workspace.security.requireTwoFactor);
    } catch (err) {
      return false;
    }
  };

  /* ---------- Single sign-on (OpenID Connect) ----------
     The office keeps the provider settings outside the office workspace, so a
     client secret is never sent to a screen. Microsoft, Google and Okta all
     speak OpenID Connect: the same code covers each one. */
  const ssoOrigin = () => String(appOrigin || url.origin || '').replace(/\/+$/, '');
  const ssoConfigOf = (db) => {
    const held = db && db.sso && typeof db.sso === 'object' ? db.sso : {};
    return {
      enabled: Boolean(held.enabled),
      label: String(held.label || 'Company account').slice(0, 60),
      issuer: String(held.issuer || ''),
      clientId: String(held.clientId || ''),
      secret: String(held.secret || ''),
      domains: Array.isArray(held.domains) ? held.domains.map(String) : [],
      at: held.at || '',
      by: held.by || '',
    };
  };
  const ssoPublicOf = (cfg) => ({
    enabled: Boolean(cfg && cfg.enabled && cfg.issuer && cfg.clientId && cfg.secret),
    label: String(cfg && cfg.label || 'Company account').slice(0, 60),
  });
  const ssoConfigView = (cfg) => ({
    enabled: Boolean(cfg.enabled),
    label: cfg.label,
    issuer: cfg.issuer,
    clientId: cfg.clientId,
    domains: cfg.domains,
    hasSecret: Boolean(cfg.secret),
    sealed: Boolean(auth.sealed),
    redirectUri: `${ssoOrigin()}/api/sso/callback`,
    at: cfg.at || '',
    by: cfg.by || '',
  });
  const ssoClearCookie = () => cookieHeader({ name: 'tsf_sso', value: '', maxAge: 0, httpOnly: true });
  const ssoFail = (message) => {
    const headers = new Headers({
      location: `${ssoOrigin()}/#/signin?sso=error&sso_msg=${encodeURIComponent(String(message || 'Single sign-on did not finish.').slice(0, 240))}`,
      'cache-control': 'no-store',
    });
    headers.append('set-cookie', ssoClearCookie());
    return new Response(null, { status: 302, headers });
  };

  if (first === 'sso' && second === 'status' && method === 'GET') {
    const cfg = ssoConfigOf(await store.read());
    return json(200, { ok: true, ...ssoPublicOf(cfg) });
  }

  if (first === 'sso' && second === 'config') {
    const who = await signedIn();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can change single sign-on.' });
    const cfg = ssoConfigOf(await store.read());
    if (method === 'GET') return json(200, { ok: true, ...ssoConfigView(cfg) });
    if (method === 'POST') {
      const payload = await readJson(request);
      let label = payload.label !== undefined ? String(payload.label || '').trim().slice(0, 60) : cfg.label;
      if (!label) label = 'Company account';
      let issuer = cfg.issuer;
      if (payload.issuer !== undefined) {
        try {
          issuer = cleanIssuer(payload.issuer);
        } catch (err) {
          return json(400, { ok: false, error: err.message });
        }
      }
      const clientId = payload.clientId !== undefined ? String(payload.clientId || '').trim().slice(0, 400) : cfg.clientId;
      let domains = cfg.domains;
      if (payload.domains !== undefined) {
        const parts = Array.isArray(payload.domains) ? payload.domains : String(payload.domains || '').split(/[\s,;]+/);
        domains = [];
        for (const part of parts) {
          const clean = String(part || '').trim().toLowerCase().replace(/^@/, '');
          if (!clean) continue;
          if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(clean)) {
            return json(400, { ok: false, error: `"${clean}" is not an email domain. Use a form like company.ca.` });
          }
          if (!domains.includes(clean)) domains.push(clean);
        }
      }
      let secret = cfg.secret;
      if (payload.clientSecret !== undefined && String(payload.clientSecret || '').trim()) {
        secret = await auth.seal(String(payload.clientSecret).trim().slice(0, 2000));
      }
      const enabled = payload.enabled !== undefined ? payload.enabled === true : cfg.enabled;
      if (enabled && (!issuer || !clientId || !secret)) {
        return json(400, { ok: false, error: 'To turn on single sign-on, enter the issuer address, the client ID and the client secret.' });
      }
      if (enabled && issuer) {
        try {
          await discoverProvider(issuer);
        } catch (err) {
          return json(400, { ok: false, error: err.message });
        }
      }
      const next = { enabled, label, issuer, clientId, secret, domains, at: new Date().toISOString(), by: String(who.email || '') };
      await store.update((db) => {
        db.sso = next;
      });
      return json(200, { ok: true, ...ssoConfigView(ssoConfigOf(await store.read())) });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  if (first === 'sso' && second === 'start' && method === 'GET') {
    let cfg;
    let provider;
    try {
      cfg = ssoConfigOf(await store.read());
      if (!ssoPublicOf(cfg).enabled) return ssoFail('Single sign-on is not switched on for this office.');
      provider = await discoverProvider(cfg.issuer);
    } catch (err) {
      return ssoFail(err && err.message || 'The sign-in provider could not be reached.');
    }
    const redirectUri = `${ssoOrigin()}/api/sso/callback`;
    const state = randomToken(24);
    const nonce = randomToken(24);
    const verifier = randomToken(32);
    const challenge = await pkceChallenge(verifier);
    await store.update((db) => {
      db.ssoPending = db.ssoPending && typeof db.ssoPending === 'object' ? db.ssoPending : {};
      const now = Date.now();
      for (const [key, row] of Object.entries(db.ssoPending)) {
        if (!row || Number(row.exp) < now) delete db.ssoPending[key];
      }
      const keys = Object.keys(db.ssoPending);
      if (keys.length >= 200) for (const key of keys.slice(0, keys.length - 199)) delete db.ssoPending[key];
      db.ssoPending[state] = { exp: now + 10 * 60_000, codeVerifier: verifier, nonce, redirectUri };
    });
    const target = await authorizationUrl({
      provider,
      clientId: cfg.clientId,
      redirectUri,
      state,
      nonce,
      codeChallenge: challenge,
    });
    const headers = new Headers({ location: target, 'cache-control': 'no-store' });
    headers.append('set-cookie', cookieHeader({ name: 'tsf_sso', value: state, maxAge: 600, httpOnly: true }));
    return new Response(null, { status: 302, headers });
  }

  if (first === 'sso' && second === 'callback' && method === 'GET') {
    const state = String(url.searchParams.get('state') || '');
    const cookieState = String(cookies.get('tsf_sso') || '');
    if (url.searchParams.get('error')) {
      const desc = String(url.searchParams.get('error_description') || url.searchParams.get('error') || '').slice(0, 160);
      return ssoFail(`The sign-in provider refused the sign-in${desc ? `: ${desc}` : '.'}`);
    }
    if (!state || !cookieState || state !== cookieState) {
      return ssoFail('The sign-in response did not match this browser. Try again.');
    }
    const db0 = await store.read();
    const pending = db0.ssoPending && typeof db0.ssoPending === 'object' ? db0.ssoPending[state] : null;
    await store.update((db) => {
      if (db.ssoPending && typeof db.ssoPending === 'object') delete db.ssoPending[state];
    }).catch(() => null);
    if (!pending || Number(pending.exp) < Date.now()) return ssoFail('That sign-in took too long or was already used. Try again.');
    const cfg = ssoConfigOf(db0);
    if (!ssoPublicOf(cfg).enabled) return ssoFail('Single sign-on is not switched on for this office.');
    const code = String(url.searchParams.get('code') || '');
    if (!code) return ssoFail('The sign-in provider did not send a code.');
    let claims;
    try {
      const provider = await discoverProvider(cfg.issuer);
      const secret = await auth.open(cfg.secret);
      const tokens = await exchangeCode({
        provider,
        code,
        redirectUri: pending.redirectUri || `${ssoOrigin()}/api/sso/callback`,
        clientId: cfg.clientId,
        clientSecret: secret,
        codeVerifier: pending.codeVerifier,
      });
      claims = await verifyIdToken(tokens.id_token, {
        issuer: cfg.issuer,
        clientId: cfg.clientId,
        nonce: pending.nonce,
        jwksUri: provider.jwks_uri,
      });
    } catch (err) {
      return ssoFail(err && err.message || 'The sign-in provider answer could not be checked.');
    }
    const email = String(claims.email || '').trim().toLowerCase();
    if (!domainAllowed(email, cfg.domains)) {
      return ssoFail(`${email} is not on the email domains this office allows for single sign-on.`);
    }
    const user = db0.users && db0.users[email];
    if (!user || user.removed || user.scimDisabled) {
      return ssoFail(`The company sign-in worked, but this office has no account for ${email}, or the account is closed. Ask an administrator to add or reopen the person first.`);
    }
    const who = auth.person(user);
    if (adminIpBlocked(db0.workspace, adTrackIp(request), who)) return ssoFail(ADMIN_IP_MESSAGE);
    const started = await auth.startSession(who, { via: 'sso' });
    const headers = new Headers({ location: `${ssoOrigin()}/#/welcome`, 'cache-control': 'no-store' });
    headers.append('set-cookie', cookieHeader(auth.sessionCookie(started.sid, started.maxAge)));
    headers.append('set-cookie', ssoClearCookie());
    const auditId = `AUD-SSO-${Date.now().toString(36).toUpperCase()}-${randomId(3).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at: new Date().toISOString(),
      actor: who.name || email,
      actorEmail: email,
      actorRole: who.role,
      action: 'Signed in with single sign-on',
      subject: cfg.label || 'Company account',
      outcome: `Provider ${cfg.issuer}`,
    };
    if (rows) await writeAuditLine(auditId, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    return new Response(null, { status: 302, headers });
  }

  /* ---------- Automatic user setup (SCIM 2.0) ----------
     A company directory (Okta, Microsoft Entra ID, Google Workspace and others)
     can add, update and close office accounts with a bearer token. The token is
     stored as a hash; the plain token is shown once, when it is made. */
  const scimOrigin = () => String(appOrigin || url.origin || '').replace(/\/+$/, '');
  const scimResponse = (status, body, extra = {}) => {
    const headers = new Headers({ 'content-type': 'application/scim+json; charset=utf-8', 'cache-control': 'no-store' });
    for (const [key, value] of Object.entries(extra || {})) headers.set(key, value);
    return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
  };
  const scimConfigOf = (db) => {
    const held = db && db.scim && typeof db.scim === 'object' ? db.scim : {};
    return {
      enabled: Boolean(held.enabled),
      defaultRole: ['worker', 'sales'].includes(held.defaultRole) ? held.defaultRole : 'worker',
      tokenHash: String(held.tokenHash || ''),
      tokenTail: String(held.tokenTail || ''),
      tokenAt: held.tokenAt || '',
      at: held.at || '',
      by: held.by || '',
      lastSeenAt: held.lastSeenAt || '',
      lastAction: held.lastAction || '',
    };
  };
  const scimConfigView = (cfg) => ({
    ok: true,
    enabled: cfg.enabled,
    defaultRole: cfg.defaultRole,
    baseUrl: `${scimOrigin()}/api/scim/v2`,
    hasToken: Boolean(cfg.tokenHash),
    tokenTail: cfg.tokenTail,
    tokenAt: cfg.tokenAt,
    at: cfg.at,
    by: cfg.by,
    lastSeenAt: cfg.lastSeenAt,
    lastAction: cfg.lastAction,
  });
  const scimAudit = async (action, subject, outcome) => {
    const id = `AUD-SCIM-${Date.now().toString(36).toUpperCase()}-${randomId(3).toUpperCase()}`;
    const line = {
      id,
      ref: id,
      at: new Date().toISOString(),
      actor: 'Company directory',
      actorEmail: 'scim',
      actorRole: 'directory',
      action,
      subject,
      outcome,
    };
    if (rows) await writeAuditLine(id, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
  };
  const scimFind = (db, key) => {
    const clean = String(key || '').trim().toLowerCase();
    if (!clean || !db || !db.users) return null;
    if (db.users[clean]) return { email: clean, user: db.users[clean] };
    for (const [email, user] of Object.entries(db.users)) {
      if (!user) continue;
      if (String(user.id || '').toLowerCase() === clean || String(user.scimExternalId || '').toLowerCase() === clean) return { email, user };
    }
    return null;
  };

  if (first === 'scim' && second === 'config') {
    const who = await signedIn();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can change automatic user setup.' });
    if (method === 'GET') return json(200, scimConfigView(scimConfigOf(await store.read())));
    if (method === 'POST') {
      const payload = await readJson(request);
      const db = await store.read();
      const cur = scimConfigOf(db);
      const enabled = payload.enabled !== undefined ? payload.enabled === true : cur.enabled;
      let defaultRole = cur.defaultRole;
      if (payload.defaultRole !== undefined) {
        const role = String(payload.defaultRole || '');
        if (!['worker', 'sales'].includes(role)) return json(400, { ok: false, error: 'Choose crew member or sales associate as the starting role.' });
        defaultRole = role;
      }
      let tokenHash = cur.tokenHash;
      let tokenTail = cur.tokenTail;
      let tokenAt = cur.tokenAt;
      let token = '';
      if (payload.rotateToken === true) {
        token = `scim_${randomId(24)}`;
        tokenHash = await scimTokenHash(token);
        tokenTail = token.slice(-6);
        tokenAt = new Date().toISOString();
      }
      if (enabled && !tokenHash) return json(400, { ok: false, error: 'Generate a SCIM token first, then turn automatic user setup on.' });
      await store.update((next) => {
        next.scim = { ...(next.scim && typeof next.scim === 'object' ? next.scim : {}), enabled, defaultRole, tokenHash, tokenTail, tokenAt, at: new Date().toISOString(), by: String(who.email || '') };
      });
      return json(200, { ...scimConfigView(scimConfigOf(await store.read())), ...(token ? { token } : {}) });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  if (first === 'scim' && second === 'v2' && ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const db0 = await store.read();
    const cfg = scimConfigOf(db0);
    const authHeader = String(request.headers.get('authorization') || '');
    const bearer = (authHeader.match(/^Bearer\s+(.+)$/i) || [])[1] || '';
    if (!cfg.enabled || !cfg.tokenHash) return scimResponse(403, scimErrorBody(403, 'SCIM is not switched on for this office.'));
    if (!bearer) return scimResponse(401, scimErrorBody(401, 'A bearer token is needed.'), { 'www-authenticate': 'Bearer' });
    const givenHash = await scimTokenHash(bearer.trim());
    if (!scimTokenMatches(givenHash, cfg.tokenHash)) return scimResponse(401, scimErrorBody(401, 'That bearer token is not right.'), { 'www-authenticate': 'Bearer' });
    const resource = String(parts[2] || '');
    let idPart = '';
    try {
      idPart = parts[3] ? decodeURIComponent(String(parts[3])) : '';
    } catch (err) {
      idPart = String(parts[3] || '');
    }
    const noteAction = async (message) => {
      await store.update((next) => {
        next.scim = { ...(next.scim && typeof next.scim === 'object' ? next.scim : {}), lastSeenAt: new Date().toISOString(), lastAction: String(message || '').slice(0, 200) };
      }).catch(() => null);
    };

    if (resource === 'ServiceProviderConfig' && method === 'GET') {
      return scimResponse(200, {
        schemas: ['urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig'],
        documentationUri: `${scimOrigin()}/#/security`,
        patch: { supported: true },
        bulk: { supported: false, maxOperations: 0, maxPayloadSize: 0 },
        filter: { supported: true, maxResults: 200 },
        changePassword: { supported: false },
        sort: { supported: false },
        etag: { supported: false },
        authenticationSchemes: [{ type: 'oauthbearer', name: 'Bearer token', description: 'Office SCIM bearer token', primary: true }],
      });
    }
    if (resource === 'ResourceTypes' && method === 'GET') {
      return scimResponse(200, {
        schemas: [SCIM_LIST_SCHEMA],
        totalResults: 1,
        startIndex: 1,
        itemsPerPage: 1,
        Resources: [{ schemas: ['urn:ietf:params:scim:schemas:core:2.0:ResourceType'], id: 'User', name: 'User', endpoint: '/Users', schema: SCIM_USER_SCHEMA }],
      });
    }
    if (resource === 'Schemas' && method === 'GET') {
      return scimResponse(200, {
        schemas: [SCIM_LIST_SCHEMA],
        totalResults: 1,
        startIndex: 1,
        itemsPerPage: 1,
        Resources: [{ schemas: ['urn:ietf:params:scim:schemas:core:2.0:Schema'], id: SCIM_USER_SCHEMA, name: 'User', description: 'Office account' }],
      });
    }
    if (resource === 'Groups' && method === 'GET') {
      return scimResponse(200, { schemas: [SCIM_LIST_SCHEMA], totalResults: 0, startIndex: 1, itemsPerPage: 0, Resources: [] });
    }

    if (resource === 'Users') {
      if (method === 'GET' && !idPart) {
        let people = Object.values(db0.users || {}).filter((user) => user && user.email && !user.removed);
        const filterText = String(url.searchParams.get('filter') || '').trim();
        if (filterText) {
          const match = filterText.match(/^\s*([A-Za-z.]+)\s+eq\s+"([^"]*)"\s*$/i);
          if (!match) return scimResponse(400, scimErrorBody(400, 'Only simple "eq" filters on userName, displayName, externalId or emails.value are supported.', 'invalidFilter'));
          const attr = match[1].toLowerCase();
          const val = match[2].toLowerCase();
          if (!['username', 'displayname', 'externalid', 'emails.value'].includes(attr)) return scimResponse(400, scimErrorBody(400, 'That filter is not supported.', 'invalidFilter'));
          people = people.filter((user) => attr === 'username' || attr === 'emails.value'
            ? user.email.toLowerCase() === val
            : attr === 'displayname'
            ? String(user.name || '').toLowerCase() === val
            : String(user.scimExternalId || '').toLowerCase() === val);
        }
        people.sort((a, b) => String(a.email).localeCompare(String(b.email)));
        const startIndex = Math.max(1, Number(url.searchParams.get('startIndex')) || 1);
        const countParam = url.searchParams.get('count');
        const countNum = Number(countParam);
        const count = countParam !== null && Number.isFinite(countNum) ? Math.max(0, Math.min(200, Math.round(countNum))) : 100;
        const page = people.slice(startIndex - 1, startIndex - 1 + count);
        return scimResponse(200, {
          schemas: [SCIM_LIST_SCHEMA],
          totalResults: people.length,
          startIndex,
          itemsPerPage: page.length,
          Resources: page.map((user) => scimUserOf(user, scimOrigin())),
        });
      }
      if (method === 'GET' && idPart) {
        const found = scimFind(db0, idPart);
        if (!found || found.user.removed) return scimResponse(404, scimErrorBody(404, 'No user with that id.'));
        return scimResponse(200, scimUserOf(found.user, scimOrigin()));
      }
      if (method === 'POST' && !idPart) {
        const payload = await readJson(request);
        const email = scimEmailOf(payload);
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return scimResponse(400, scimErrorBody(400, 'userName must be an email address.', 'invalidValue'));
        const profile = scimProfileOf(payload);
        const activeWanted = payload.active !== false && payload.active !== 'false';
        let made = null;
        const conflict = await store.update((next) => {
          next.users = next.users && typeof next.users === 'object' ? next.users : {};
          const existing = next.users[email];
          if (existing && !existing.removed) return { conflict: true };
          const nowIso = new Date().toISOString();
          const baseRole = existing && existing.role && existing.role !== 'removed' && ['worker', 'sales'].includes(existing.role) ? existing.role : cfg.defaultRole;
          const user = {
            ...(existing && !existing.removed ? existing : {}),
            id: (existing && existing.id) || randomId(8),
            email,
            name: profile.name || (existing && existing.name) || email,
            role: baseRole,
            status: 'hired',
            scimManaged: true,
            scimExternalId: profile.externalId || (existing && existing.scimExternalId) || '',
            scimTitle: profile.title || (existing && existing.scimTitle) || '',
            scimUpdatedAt: nowIso,
            created: (existing && existing.created) || nowIso,
          };
          delete user.removed;
          delete user.removedAt;
          delete user.removedBy;
          delete user.scimDisabled;
          if (!activeWanted) user.scimDisabled = true;
          next.users[email] = user;
          next.scim = { ...(next.scim && typeof next.scim === 'object' ? next.scim : {}), lastSeenAt: nowIso, lastAction: `Added ${email}` };
          made = user;
          return { user };
        });
        if (conflict && conflict.conflict) return scimResponse(409, scimErrorBody(409, 'A user with that userName already exists.', 'uniqueness'));
        await scimAudit(activeWanted ? 'Directory added a person' : 'Directory added a closed person', email, `Role ${(made && made.role) || cfg.defaultRole} · ${activeWanted ? 'active' : 'closed'}`);
        return scimResponse(201, scimUserOf(made, scimOrigin()), { location: `${scimOrigin()}/api/scim/v2/Users/${encodeURIComponent(made.id || email)}` });
      }
      if ((method === 'PUT' || method === 'PATCH') && idPart) {
        const found = scimFind(db0, idPart);
        if (!found || found.user.removed) return scimResponse(404, scimErrorBody(404, 'No user with that id.'));
        const email = found.email;
        const previous = found.user;
        const payload = await readJson(request);
        let active = !previous.scimDisabled;
        let nextName = previous.name || email;
        let nextTitle = previous.scimTitle || '';
        let nextExternal = previous.scimExternalId || '';
        let nameChanged = false;
        let titleChanged = false;
        let externalChanged = false;
        if (method === 'PUT') {
          const putEmail = scimEmailOf(payload);
          if (putEmail && putEmail !== email) return scimResponse(400, scimErrorBody(400, 'Changing userName is not supported. Close this account and add a new one.', 'mutability'));
          active = payload.active !== false && payload.active !== 'false';
          const profile = scimProfileOf(payload);
          if (profile.name) { nextName = profile.name; nameChanged = true; }
          if (payload.title !== undefined) { nextTitle = profile.title; titleChanged = true; }
          if (payload.externalId !== undefined) { nextExternal = profile.externalId; externalChanged = true; }
        } else {
          const ops = Array.isArray(payload.Operations) ? payload.Operations : [];
          if (!ops.length) return scimResponse(400, scimErrorBody(400, 'PATCH needs at least one operation.', 'invalidSyntax'));
          const trueValue = (value) => value === true || value === 'true' || value === 'True';
          for (const op of ops) {
            if (!op || typeof op !== 'object') continue;
            const opName = String(op.op || '').toLowerCase();
            const path = String(op.path || '').trim();
            const lower = path.toLowerCase();
            const value = op.value;
            if (lower === 'active') {
              active = opName === 'remove' ? false : trueValue(value);
            } else if (!lower && value && typeof value === 'object') {
              if ('active' in value) active = trueValue(value.active);
              if ('displayName' in value) { nextName = String(value.displayName || '').trim().slice(0, 120) || nextName; nameChanged = true; }
              if ('title' in value) { nextTitle = String(value.title || '').trim().slice(0, 120); titleChanged = true; }
              if ('externalId' in value) { nextExternal = String(value.externalId || '').trim().slice(0, 200); externalChanged = true; }
            } else if (lower === 'displayname') {
              nextName = String(value || '').trim().slice(0, 120) || nextName;
              nameChanged = true;
            } else if (lower === 'title') {
              nextTitle = String(value || '').trim().slice(0, 120);
              titleChanged = true;
            } else if (lower === 'externalid') {
              nextExternal = String(value || '').trim().slice(0, 200);
              externalChanged = true;
            } else if (lower === 'username' || lower === 'emails[type eq "work"].value') {
              const wanted = String(value || '').trim().toLowerCase();
              if (wanted && wanted !== email) return scimResponse(400, scimErrorBody(400, 'Changing userName is not supported. Close this account and add a new one.', 'mutability'));
            }
          }
        }
        if (email === auth.ownerEmail && !active) return scimResponse(403, scimErrorBody(403, 'The owner account cannot be closed by the directory.'));
        const wasActive = !previous.scimDisabled;
        let updated = null;
        await store.update((next) => {
          const user = next.users && next.users[email];
          if (!user) return;
          if (nameChanged) user.name = nextName;
          if (titleChanged) user.scimTitle = nextTitle;
          if (externalChanged) user.scimExternalId = nextExternal;
          if (active) delete user.scimDisabled;
          else user.scimDisabled = true;
          user.scimUpdatedAt = new Date().toISOString();
          next.scim = { ...(next.scim && typeof next.scim === 'object' ? next.scim : {}), lastSeenAt: user.scimUpdatedAt, lastAction: active ? `Updated ${email}` : `Closed ${email}` };
          updated = user;
        });
        if (!active) await auth.removeSessions(email);
        if (wasActive !== active) {
          await scimAudit(active ? 'Directory reopened a person' : 'Directory closed a person', email, active ? 'Account open again' : 'Account closed and every session ended');
        } else {
          await scimAudit('Directory updated a person', email, nameChanged || titleChanged ? 'Profile changed' : 'Account details updated');
        }
        return scimResponse(200, scimUserOf(updated, scimOrigin()));
      }
      if (method === 'DELETE' && idPart) {
        const found = scimFind(db0, idPart);
        if (!found || found.user.removed) return scimResponse(404, scimErrorBody(404, 'No user with that id.'));
        if (found.email === auth.ownerEmail) return scimResponse(403, scimErrorBody(403, 'The owner account cannot be closed by the directory.'));
        const out = await auth.deleteUser(found.email, 'Company directory (SCIM)');
        if (!out) return scimResponse(403, scimErrorBody(403, 'This account cannot be closed by the directory.'));
        await noteAction(`Removed ${found.email}`);
        await scimAudit('Directory removed a person', found.email, `Account removed · ${out.sessions || 0} session${out.sessions === 1 ? '' : 's'} closed`);
        return scimResponse(204, null);
      }
      return scimResponse(405, scimErrorBody(405, 'Method not allowed on Users.'));
    }
    return scimResponse(404, scimErrorBody(404, 'That SCIM resource is not available.'));
  }

  if (first === 'integrity' && method === 'GET') {
    /* A safe production check: counts and broken-reference totals only. It never
       returns a name, an email, an address, a note or a dollar figure, so the
       result can be read without opening anybody's customer file. */
    const db = await store.read();
    /* The big lists live in rows of their own, so they are put back first. */
    const whole = rows ? assemble(db.workspace, await rows.readAll()) : db.workspace;
    const ws = whole && typeof whole === 'object' ? whole : {};
    const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
    const books = ws.accounting && typeof ws.accounting === 'object' ? ws.accounting : {};
    const jobs = listOf(roof.workOrders);
    const invoices = listOf(ws.invoices);
    const escrows = [...listOf(ws.escrows), ...listOf(roof.escrows)];
    const payments = listOf(books.supplierPayments);
    const receipts = listOf(roof.receipts);
    const customers = listOf(ws.customers);
    const staff = listOf(ws.staffAccounts);
    const jobIds = new Set(jobs.map((job) => job && job.id).filter(Boolean));
    const invoiceIds = new Set(invoices.map((invoice) => invoice && invoice.id).filter(Boolean));
    const emails = customers.map((customer) => lower(customer && customer.email)).filter(Boolean);
    const jobIdList = jobs.map((job) => job && job.id).filter(Boolean);
    const invoiceIdList = invoices.map((invoice) => invoice && invoice.id).filter(Boolean);
    const finite = (value) => value === undefined || value === null || value === '' || Number.isFinite(Number(value));
    const moneyBroken = [...invoices, ...escrows, ...payments, ...receipts].filter((row) => {
      if (!row || typeof row !== 'object') return false;
      return !['total', 'amount', 'funded', 'materialReleased'].every((key) => finite(row[key]));
    }).length;
    return json(200, {
      ok: true,
      safe: true,
      readOnly: true,
      rev: Number(db.rev) || 0,
      updatedAt: db.updatedAt || null,
      counts: {
        customers: customers.length,
        staffAccounts: staff.length,
        jobs: jobs.length,
        invoices: invoices.length,
        escrows: escrows.length,
        supplierPayments: payments.length,
        receipts: receipts.length,
      },
      checks: {
        duplicateCustomerEmails: emails.length - new Set(emails).size,
        duplicateJobIds: jobIdList.length - new Set(jobIdList).size,
        duplicateInvoiceIds: invoiceIdList.length - new Set(invoiceIdList).size,
        invoicesWithoutJob: invoices.filter((invoice) => invoice && invoice.woId && !jobIds.has(invoice.woId)).length,
        escrowsWithoutInvoice: escrows.filter((escrow) => escrow && escrow.invoiceId && !invoiceIds.has(escrow.invoiceId)).length,
        paymentsWithoutJob: payments.filter((payment) => payment && payment.woId && !jobIds.has(payment.woId)).length,
        receiptsWithoutJob: receipts.filter((receipt) => receipt && receipt.jobId && !jobIds.has(receipt.jobId)).length,
        nonFiniteMoneyRows: moneyBroken,
      },
    });
  }

  /* Texting status: a read-only look at the texting service and its remaining
     texts. It never sends a message, so it is safe to open at any time. */
  if (first === 'sms' && second === 'status' && method === 'GET') {
    if (!sms) return json(503, { ok: false, configured: false, error: 'Text messages are not set up on this site.' });
    const state = await sms.status();
    return json(state.ok ? 200 : 502, { ...state, sent: false });
  }

  /* The data processing agreement draft and subprocessor list: a public paper
     for a buyer and their lawyer, with a plain text download. No sign-in and no
     office data are read. */
  if (first === 'dpa' && method === 'GET' && !second) {
    return json(200, {
      ok: true,
      status: DPA_STATUS,
      version: DPA_VERSION,
      updated: DPA_UPDATED,
      sections: DPA_SECTIONS,
      subprocessors: SUBPROCESSORS,
      text: dpaText(),
      at: new Date().toISOString(),
    });
  }
  if (first === 'dpa.txt' && method === 'GET') {
    return new Response(dpaText(), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-data-agreement-${DPA_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* The data location note (draft): a public page and plain text download that
     say where the office's data sits on the hosting platform and mark the
     storage country and governing law as decisions still to make. No sign-in
     and no office data are read. */
  if (first === 'location' && method === 'GET' && !second) {
    return json(200, {
      ok: true,
      status: LOCATION_STATUS,
      version: LOCATION_VERSION,
      updated: LOCATION_UPDATED,
      facts: LOCATION_FACTS,
      sections: LOCATION_SECTIONS,
      decisions: LOCATION_DECISIONS,
      text: locationText(),
      at: new Date().toISOString(),
    });
  }
  if (first === 'location.txt' && method === 'GET') {
    return new Response(locationText(), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-data-location-${LOCATION_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* The vendor list: every outside service that can touch company data, with
     the last review the owner recorded. A public read; the reviews are small
     office notes, not customer records, and no sign-in is needed. */
  const vendorReviewsOf = (db) => db && db.workspace && db.workspace.vendorReviews && typeof db.workspace.vendorReviews === 'object' && !Array.isArray(db.workspace.vendorReviews) ? db.workspace.vendorReviews : {};
  if (first === 'vendors' && method === 'GET' && !second) {
    const db = await store.read();
    const vendors = vendorList(vendorReviewsOf(db));
    return json(200, {
      ok: true,
      version: VENDORS_VERSION,
      updated: VENDORS_UPDATED,
      statuses: VENDOR_REVIEW_STATUSES,
      allStatuses: VENDOR_STATUSES,
      summary: vendorSummary(vendors),
      vendors,
      at: new Date().toISOString(),
    });
  }
  if (first === 'vendors.txt' && method === 'GET') {
    const db = await store.read();
    return new Response(vendorsText(vendorList(vendorReviewsOf(db))), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-vendor-list-${VENDORS_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* Software and patch watch: the direct libraries this build uses, the patch
     plan, the watch methods and the checks the owner recorded. A public read of
     small office notes, no customer records and no secrets. */
  const dependencyChecksOf = (db) => db && db.workspace && Array.isArray(db.workspace.dependencyChecks) ? db.workspace.dependencyChecks : [];
  if (first === 'dependencies' && method === 'GET' && !second) {
    const db = await store.read();
    return json(200, { ok: true, ...dependencyPayload(dependencyChecksOf(db)), at: new Date().toISOString() });
  }
  if (first === 'dependencies.txt' && method === 'GET') {
    const db = await store.read();
    return new Response(dependenciesText(dependencyChecksOf(db)), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-dependency-watch-${DEPENDENCIES_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* PCI answer (E11): the public answer, the twelve requirements one by one,
     the gaps and the owner's yearly sign-off. No customer records, no card
     data and no secrets. */
  const pciAttestationsOf = (db) => (db && db.workspace && Array.isArray(db.workspace.pciAttestations) ? db.workspace.pciAttestations : []);
  if (first === 'pci' && method === 'GET' && !second) {
    const db = await store.read();
    return json(200, { ok: true, ...pciPayload(pciAttestationsOf(db)), at: new Date().toISOString() });
  }
  if (first === 'pci.txt' && method === 'GET' && !second) {
    const db = await store.read();
    return new Response(pciText(pciAttestationsOf(db)), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-pci-answer-${PCI_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* GDPR and PIPEDA pack (E12): the privacy notice, breach plan, records of
     processing, data rights, gaps and the owner's yearly review. Public and
     read-only; no customer records and no secrets. */
  const gdprAttestationsOf = (db) => (db && db.workspace && Array.isArray(db.workspace.gdprAttestations) ? db.workspace.gdprAttestations : []);
  if (first === 'gdpr' && method === 'GET' && !second) {
    const db = await store.read();
    return json(200, { ok: true, ...gdprPayload(gdprAttestationsOf(db)), at: new Date().toISOString() });
  }
  if (first === 'gdpr.txt' && method === 'GET' && !second) {
    const db = await store.read();
    return new Response(gdprText(gdprAttestationsOf(db)), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-gdpr-pipeda-pack-${GDPR_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* Written policies (E3) and the HIPAA decision (E13): the six signed policies
     and the recorded decision, public and read-only. No customer records and
     no secrets. */
  const policySignoffsOf = (db) => (db && db.workspace && db.workspace.policySignoffs && typeof db.workspace.policySignoffs === 'object' ? db.workspace.policySignoffs : {});
  const hipaaRecordOf = (db) => (db && db.workspace && db.workspace.hipaaDecision && typeof db.workspace.hipaaDecision === 'object' ? db.workspace.hipaaDecision : null);
  if (first === 'policies' && method === 'GET' && !second) {
    const db = await store.read();
    return json(200, { ok: true, ...policiesPayload(policySignoffsOf(db), hipaaRecordOf(db)), at: new Date().toISOString() });
  }
  if (first === 'policies.txt' && method === 'GET' && !second) {
    const db = await store.read();
    return new Response(policiesText(policySignoffsOf(db), hipaaRecordOf(db)), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-written-policies-${POLICIES_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* Encryption statement (E9): what is encrypted, by whom and with what, the
     live status of two-factor sealing and the off-site copy, and the gaps.
     Public and read-only; no customer records and no secret values. */
  if (first === 'encryption' && method === 'GET' && !second) {
    return json(200, {
      ok: true,
      ...encryptionPayload({
        twoFactorSealed: Boolean(auth.sealed),
        offsiteConfigured: Boolean(offsiteConfig(offsiteEnv).configured),
        checkedAt: new Date().toISOString(),
      }),
      at: new Date().toISOString(),
    });
  }
  if (first === 'encryption.txt' && method === 'GET' && !second) {
    const liveStatus = {
      twoFactorSealed: Boolean(auth.sealed),
      offsiteConfigured: Boolean(offsiteConfig(offsiteEnv).configured),
      checkedAt: new Date().toISOString(),
    };
    return new Response(encryptionText(encryptionPayload(liveStatus)), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-encryption-statement-${ENCRYPTION_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* Audit trail retention and read rule (E10): the written rule, public and
     read-only. No customer records and no secrets. */
  if (first === 'audit' && second === 'retention' && method === 'GET' && !third) {
    return json(200, { ...auditPolicyPayload(), at: new Date().toISOString() });
  }
  if (first === 'audit' && second === 'retention.txt' && method === 'GET' && !third) {
    return new Response(auditPolicyText(), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-audit-retention-${AUDIT_POLICY_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* The trust page: one public page that answers the six buyer questions
     with links to the evidence held in this build and the gaps named. It reads
     no customer records; only the count of named services is added. */
  if (first === 'trust' && method === 'GET' && !second) {
    return json(200, {
      ok: true,
      version: TRUST_VERSION,
      updated: TRUST_UPDATED,
      vendorsTotal: SUBPROCESSORS.length,
      questionnaireTotal: QUESTIONNAIRE_QUESTIONS.length,
      questions: TRUST_QUESTIONS,
      text: trustText(),
      at: new Date().toISOString(),
    });
  }
  if (first === 'trust.txt' && method === 'GET') {
    return new Response(trustText(), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-trust-page-${TRUST_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  /* The security questionnaire pack: 100 buyer questions answered once from
     the facts this build holds, with evidence links and gaps named. Public
     reads only; no customer records are read or changed. */
  if (first === 'questionnaire' && method === 'GET' && !second) {
    return json(200, {
      ok: true,
      version: QUESTIONNAIRE_VERSION,
      updated: QUESTIONNAIRE_UPDATED,
      summary: questionnaireSummary(),
      sections: questionnaireSections(),
      questions: QUESTIONNAIRE_QUESTIONS,
      at: new Date().toISOString(),
    });
  }
  if (first === 'questionnaire.txt' && method === 'GET') {
    return new Response(questionnaireText(), {
      status: 200,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-security-questionnaire-${QUESTIONNAIRE_UPDATED}.txt"`,
        'cache-control': 'no-store',
      },
    });
  }
  if (first === 'questionnaire.csv' && method === 'GET') {
    return new Response(questionnaireCsv(), {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-security-questionnaire-${QUESTIONNAIRE_UPDATED}.csv"`,
        'cache-control': 'no-store',
      },
    });
  }
  if (first === 'health') {
    const db = await store.read();
    return json(200, {
      ok: true,
      db: true,
      storage: realtime?.storageName || 'store',
      rev: db.rev,
      mail: email.mode(),
      realtime: realtime ? 'on' : 'off',
      ...environmentInfo(url.hostname, environmentOverride),
    });
  }


  /* ---------- live ad tracking endpoint ---------- */
  if (first === 'ads' && second === 'track' && method === 'POST') {
    const raw = await request.text().catch(() => '');
    if (raw.length > 2048) return json(413, { ok: false, error: 'That ad event is too large.' });
    let payload = {};
    try { payload = raw ? JSON.parse(raw) : {}; } catch { return json(400, { ok: false, error: 'That ad event is not valid.' }); }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return json(400, { ok: false, error: 'That ad event is not valid.' });
    const adId = String(payload.adId || '').trim();
    const type = String(payload.type || '');
    const page = String(payload.page || '');
    const variant = payload.variant === 'B' ? 'B' : payload.variant === 'A' ? 'A' : '';
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(adId) || !AD_TRACK_TYPES.includes(type) || !AD_TRACK_PAGES.includes(page) || !variant) {
      return json(400, { ok: false, error: 'That ad event is not valid.' });
    }
    const ip = adTrackIp(request);
    const now = Date.now();
    const result = await store.update((db) => {
      db.adTrack = db.adTrack && typeof db.adTrack === 'object' && !Array.isArray(db.adTrack) ? db.adTrack : {};
      const track = db.adTrack;
      track.rate = track.rate && typeof track.rate === 'object' && !Array.isArray(track.rate) ? track.rate : {};
      track.seen = track.seen && typeof track.seen === 'object' && !Array.isArray(track.seen) ? track.seen : {};
      const allowed = adTrackAllow(track, ip, adId, now);
      if (!allowed.ok) return { status: 429, retryAfter: allowed.retryAfter };
      const ws = db.workspace && typeof db.workspace === 'object' ? db.workspace : null;
      const ts = ws && ws.tigerStore && typeof ws.tigerStore === 'object' ? ws.tigerStore : null;
      const ads = ts && Array.isArray(ts.ads) ? ts.ads : [];
      const ad = ads.find((row) => row && typeof row === 'object' && String(row.id) === adId);
      if (!ad || !adTrackIsLive(ad, page, now)) return { status: 404 };
      const dedupeMs = type === 'impression' ? AD_TRACK_LIMITS.impressionMs : type === 'video_play' ? AD_TRACK_LIMITS.videoMs : 0;
      if (dedupeMs) {
        const key = `${type}:${ip}|${adId}|${page}|${variant}`;
        if (now - Number(track.seen[key] || 0) < dedupeMs) {
          return { status: 200, body: { ok: true, counted: false, duplicate: true, metrics: adTrackNorm(ad.metrics) } };
        }
        track.seen[key] = now;
        adTrackPrune(track.seen, now, AD_TRACK_LIMITS.impressionMs, 3000);
      }
      ad.metrics = adTrackIncrement(ad.metrics, type, page, variant, now);
      return { status: 200, body: { ok: true, counted: true, metrics: adTrackNorm(ad.metrics) } };
    });
    if (result.status === 429) {
      const limited = json(429, { ok: false, error: 'Too many ad tracking requests. Try again shortly.', retryAfter: result.retryAfter });
      limited.headers.set('retry-after', String(result.retryAfter));
      return limited;
    }
    if (result.status === 404) return json(404, { ok: false, error: 'That ad is not live.' });
    return json(200, result.body);
  }

  const personNow = async () => {
    const who = await signedIn();
    if (!who) return null;
    if (who.role !== 'contractor') return who;
    const db = await store.read();
    const email = lower(who.email);
    if (!customerRecord(db.workspace, email) || staffCandidate(db, email)) return who;
    return auth.upsertUser({ email, name: who.name, role: 'customer', status: 'active' });
  };
  /* What a signed-in person may read of the office. */
  const dataForRole = (workspace, who) => {
    if (!who) return null;
    let view = workspace;
    if (who.role === 'customer') view = customerWorkspace(workspace, who);
    else if (who.role === 'sales') view = salesWorkspace(workspace, who);
    else if (who.role === 'contractor' || who.role === 'worker') view = staffWorkspace(workspace, who, who.role);
    /* A named screen role narrows the answer on the office side: lists tied to
       screens the role does not open are left out here, not only in the menu. */
    return screenView(view, roleOf(workspace, who));
  };

  /* ---------- Partner books ----------
     One fresh bookkeeping book per partner company, held outside the office
     workspace in doc.partnerBooks (keyed by partner id). Only a signed-in
     partner account linked to that contractor can open it. Tiger Striped's
     workspace.accounting and office workspace are never read or returned here. */
  const partnerForCaller = async (caller) => {
    if (!caller) return { ok: false, status: 401, error: 'Sign in to open partner books.' };
    if (caller.role !== 'contractor') {
      return { ok: false, status: 403, error: 'Only a signed-in partner account can open partner books. Tiger Striped office accounts cannot read a partner book.' };
    }
    const db = await store.read();
    const ws = db.workspace && typeof db.workspace === 'object' ? db.workspace : {};
    const table = rows ? await rows.readCollection('roofingContractors').catch(() => []) : [];
    const contractors = table.length ? table.map((row) => row && row.data).filter(Boolean) : listOf(ws.roofing && ws.roofing.contractors);
    const lookupWs = { ...ws, roofing: { ...(ws.roofing || {}), contractors } };
    const cid = contractorIdFor(lookupWs, caller);
    const partner = contractors.find((c) => c && String(c.id) === String(cid) && !c.removedAt) || null;
    if (!partner) return { ok: false, status: 403, error: 'This account is not linked to a partner company yet.' };
    return { ok: true, partner };
  };
  const ensurePartnerBook = async (partner) => {
    const db = await store.read();
    const held = db.partnerBooks && typeof db.partnerBooks === 'object' ? db.partnerBooks[String(partner.id)] : null;
    if (held && typeof held === 'object') return held;
    return store.update((doc) => {
      doc.partnerBooks = doc.partnerBooks && typeof doc.partnerBooks === 'object' ? doc.partnerBooks : {};
      const key = String(partner.id);
      if (!doc.partnerBooks[key]) doc.partnerBooks[key] = freshPartnerBook(partner);
      return doc.partnerBooks[key];
    });
  };
  if (first === 'books') {
    if (method === 'GET' && second === 'me') {
      const caller = await personNow();
      const found = await partnerForCaller(caller);
      if (!found.ok) return json(found.status, { ok: false, allowed: false, entitled: false, error: found.error });
      if (await twoFactorGate(caller)) return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to open partner books.' });
      const gate = partnerBooksEntitlement(found.partner);
      if (!gate.allowed) return json(403, { ok: false, allowed: false, entitled: false, plan: gate.plan, planLabel: gate.planLabel, code: gate.code, error: gate.error });
      const range = partnerReportRange(url.searchParams.get('from'), url.searchParams.get('to'));
      if (!range.ok) return json(400, { ok: false, code: range.code, error: range.error });
      const book = await ensurePartnerBook(found.partner);
      return json(200, { ok: true, allowed: true, entitled: true, plan: gate.plan, planLabel: gate.planLabel, book: partnerBookSummary(book, { from: range.from, to: range.to }) });
    }
    if ((method === 'GET' && (second === 'accounts' || second === 'entries')) || (method === 'POST' && (second === 'entries' || second === 'receipts'))) {
      const caller = await personNow();
      const found = await partnerForCaller(caller);
      if (!found.ok) return json(found.status, { ok: false, allowed: false, entitled: false, error: found.error });
      if (await twoFactorGate(caller)) return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to open partner books.' });
      const gate = partnerBooksEntitlement(found.partner);
      if (!gate.allowed) return json(403, { ok: false, allowed: false, entitled: false, plan: gate.plan, planLabel: gate.planLabel, code: gate.code, error: gate.error });
      /* A receipt filed by the partner also lands in the partner's own book as
         its own entry. Tiger Striped's books are kept by the office save; this
         route touches only doc.partnerBooks. One receipt id posts once. */
      if (method === 'POST' && second === 'receipts') {
        const payload = await request.json().catch(() => ({}));
        const before = await ensurePartnerBook(found.partner);
        const firstPass = buildPartnerReceiptEntry(before, payload, caller);
        if (!firstPass.ok) return json(firstPass.status || 400, { ok: false, code: firstPass.code || 'invalid_receipt', error: firstPass.error, rev: Number(before.rev) || 0 });
        if (firstPass.duplicate) {
          return json(200, { ok: true, duplicate: true, allowed: true, entitled: true, plan: gate.plan, planLabel: gate.planLabel, entry: firstPass.entry, rev: Number(before.rev) || 0, book: partnerBookSummary(before) });
        }
        let result = null;
        await store.update((doc) => {
          doc.partnerBooks = doc.partnerBooks && typeof doc.partnerBooks === 'object' ? doc.partnerBooks : {};
          const key = String(found.partner.id);
          if (!doc.partnerBooks[key]) doc.partnerBooks[key] = freshPartnerBook(found.partner);
          const book = doc.partnerBooks[key];
          const built = buildPartnerReceiptEntry(book, payload, caller);
          if (!built.ok) {
            result = { ok: false, status: built.status || 400, code: built.code || 'invalid_receipt', error: built.error, rev: Number(book.rev) || 0 };
            return;
          }
          if (built.duplicate) {
            result = { ok: true, duplicate: true, entry: built.entry, rev: Number(book.rev) || 0, summary: partnerBookSummary(book) };
            return;
          }
          book.journal = listOf(book.journal);
          book.journal.push(built.entry);
          book.seq = built.seq;
          book.rev = (Number(book.rev) || 0) + 1;
          book.updatedAt = new Date().toISOString();
          book.updatedBy = String(caller.email || '').toLowerCase();
          book.company = String(found.partner.company || found.partner.name || book.company || found.partner.id);
          result = { ok: true, entry: built.entry, rev: book.rev, summary: partnerBookSummary(book) };
        });
        if (!result) return json(500, { ok: false, error: 'The partner book could not be saved.' });
        if (!result.ok) return json(result.status || 400, { ok: false, code: result.code || 'invalid_receipt', error: result.error, rev: result.rev });
        return json(result.duplicate ? 200 : 201, { ok: true, duplicate: Boolean(result.duplicate), allowed: true, entitled: true, plan: gate.plan, planLabel: gate.planLabel, entry: result.entry, rev: result.rev, book: result.summary });
      }
      if (method === 'GET' && second === 'accounts') {
        const book = await ensurePartnerBook(found.partner);
        const summary = partnerBookSummary(book);
        return json(200, { ok: true, allowed: true, entitled: true, plan: gate.plan, planLabel: gate.planLabel, bookId: summary.bookId, rev: summary.rev, accounts: summary.accounts, totals: summary.totals });
      }
      if (method === 'GET' && second === 'entries') {
        const book = await ensurePartnerBook(found.partner);
        const all = listOf(book.journal).slice().reverse();
        const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 100));
        const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
        return json(200, { ok: true, allowed: true, entitled: true, plan: gate.plan, planLabel: gate.planLabel, bookId: book.bookId, rev: Number(book.rev) || 0, total: all.length, entries: all.slice(offset, offset + limit) });
      }
      const payload = await request.json().catch(() => ({}));
      const before = await ensurePartnerBook(found.partner);
      const firstPass = buildPartnerJournalEntry(before, payload, caller);
      if (!firstPass.ok) return json(firstPass.status || 400, { ok: false, code: firstPass.code || 'invalid_entry', error: firstPass.error, rev: firstPass.rev !== undefined ? firstPass.rev : Number(before.rev) || 0 });
      let result = null;
      await store.update((doc) => {
        doc.partnerBooks = doc.partnerBooks && typeof doc.partnerBooks === 'object' ? doc.partnerBooks : {};
        const key = String(found.partner.id);
        if (!doc.partnerBooks[key]) doc.partnerBooks[key] = freshPartnerBook(found.partner);
        const book = doc.partnerBooks[key];
        const built = buildPartnerJournalEntry(book, payload, caller);
        if (!built.ok) {
          result = { ok: false, status: built.status || 400, code: built.code || 'invalid_entry', error: built.error, rev: built.rev !== undefined ? built.rev : Number(book.rev) || 0 };
          return;
        }
        book.journal = listOf(book.journal);
        book.journal.push(built.entry);
        book.seq = built.seq;
        book.rev = (Number(book.rev) || 0) + 1;
        book.updatedAt = new Date().toISOString();
        book.updatedBy = String(caller.email || '').toLowerCase();
        book.company = String(found.partner.company || found.partner.name || book.company || found.partner.id);
        result = { ok: true, entry: built.entry, rev: book.rev, summary: partnerBookSummary(book) };
      });
      if (!result) return json(500, { ok: false, error: 'The partner book could not be saved.' });
      if (!result.ok) return json(result.status || 400, { ok: false, code: result.code || 'invalid_entry', error: result.error, rev: result.rev });
      return json(201, { ok: true, allowed: true, entitled: true, plan: gate.plan, planLabel: gate.planLabel, entry: result.entry, rev: result.rev, book: result.summary });
    }
    return json(405, { ok: false, error: 'That partner books action is not supported.' });
  }

  /* ---------- Material Buy Back ----------
     Partners sell leftover roofing material from their own finished work order
     back to Tiger Striped at 50% of new cost. The partner drives it to a yard.
     After the office confirms drop-off, Stripe pays the partner and the stock
     ledger, filing register, partner book and Tiger Striped books all record
     the same transaction. Buy-back data lives in doc.buyback; office accounting
     lines post into doc.workspace.accounting.journal. */
  if (first === 'buyback') {
    const bbRound2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
    const buybackPartners = async (ws) => {
      const held = rows ? await rows.readCollection('roofingContractors').catch(() => []) : [];
      const map = new Map(listOf(ws.roofing && ws.roofing.contractors).map((c) => [String(c.id), c]));
      for (const row of held) { const c = row && row.data; if (c && c.id) map.set(String(c.id), c); }
      return [...map.values()];
    };
    const buybackWorkOrders = async (ws) => {
      const held = rows ? await rows.readCollection('workOrders').catch(() => []) : [];
      const map = new Map(listOf(ws.roofing && ws.roofing.workOrders).map((w) => [String(w.id), w]));
      for (const row of held) { const w = row && row.data; if (w && w.id) map.set(String(w.id), w); }
      return [...map.values()];
    };
    const liveWorkspaceOf = async (db) => {
      if (!rows) return (db && db.workspace) || {};
      const tables = await rows.readAll().catch(() => null);
      return tables && hasRows(tables) ? assemble((db && db.workspace) || {}, tables) : ((db && db.workspace) || {});
    };
    const publicDoc = (d) => {
      if (!d || typeof d !== 'object') return null;
      const { pdfBase64, ...meta } = d;
      return { ...meta, hasPdf: Boolean(pdfBase64) };
    };
    const buybackDocs = (bb, office, partnerId) => listOf(bb.documents)
      .filter((d) => d && (office || String(d.partnerId) === String(partnerId)))
      .slice()
      .reverse()
      .map(publicDoc);
    const payPartnerByStripe = async (req, partner) => {
      if (!storePayments || typeof storePayments.buybackPayout !== 'function') return { ok: false, error: 'Stripe is not set up yet.' };
      const stripeAccountId = String(partner && partner.stripeAccountId || '').trim();
      if (!stripeAccountId) return { ok: false, error: 'This partner has no Stripe payout account on file.' };
      return storePayments.buybackPayout({
        amount: req.totalPayout,
        requestId: req.id,
        partnerId: req.partnerId,
        stripeAccountId,
        email: req.partnerEmail,
        description: `Tiger Striped Material Buy Back ${req.id}`,
      });
    };
    const postOfficeEntry = (doc, { key, date, at, memo, ref, lines }) => {
      doc.workspace = doc.workspace && typeof doc.workspace === 'object' ? doc.workspace : {};
      const acct = doc.workspace.accounting = doc.workspace.accounting && typeof doc.workspace.accounting === 'object' ? doc.workspace.accounting : {};
      acct.journal = Array.isArray(acct.journal) ? acct.journal : [];
      const existing = acct.journal.find((e) => e && e.key === key);
      if (existing) return existing;
      const clean = lines.map((l) => ({ code: String(l.code), dr: bbRound2(l.dr), cr: bbRound2(l.cr) })).filter((l) => l.dr || l.cr);
      acct.seq = (Number(acct.seq) || 0) + 1;
      const entry = { id: `JE-${String(acct.seq).padStart(4, '0')}`, key, date, at, memo, ref, source: 'buyback', lines: clean, total: bbRound2(clean.reduce((n, l) => n + l.dr, 0)) };
      acct.journal.unshift(entry);
      return entry;
    };
    const postPartnerBuybackEntry = (doc, partner, payload, who, at) => {
      const gate = partnerBooksEntitlement(partner);
      if (!gate.allowed) return { ok: false, skipped: true, reason: gate.code || 'partner_books_plan' };
      doc.partnerBooks = doc.partnerBooks && typeof doc.partnerBooks === 'object' ? doc.partnerBooks : {};
      const key = String(partner.id);
      if (!doc.partnerBooks[key]) doc.partnerBooks[key] = freshPartnerBook(partner);
      const book = doc.partnerBooks[key];
      const built = buildPartnerJournalEntry(book, payload, who, new Date(at));
      if (!built.ok) return { ok: false, error: built.error };
      if (payload && payload.source) built.entry.source = String(payload.source);
      book.journal = listOf(book.journal);
      book.journal.push(built.entry);
      book.seq = built.seq;
      book.rev = (Number(book.rev) || 0) + 1;
      book.updatedAt = at;
      book.updatedBy = String(partner.email || '').toLowerCase();
      book.company = String(partner.company || partner.name || book.company || partner.id);
      return { ok: true, entry: built.entry };
    };

    const settleBuybackFee = async (id, opts = {}) => {
      let result = null;
      await store.update((doc) => {
        doc.buyback = doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
        const live = doc.buyback;
        live.requests = listOf(live.requests);
        const req = live.requests.find((r) => r && String(r.id) === String(id)) || null;
        if (!req) { result = { ok: false, status: 404, code: 'not_found', error: `Buy-back request ${id} was not found.` }; return; }
        if (req.deliveryMethod !== 'tool_delivery') { result = { ok: false, status: 400, code: 'no_fee', error: 'This request has no delivery fee.' }; return; }
        if (req.deliveryFee && req.deliveryFee.status === 'paid') { result = { ok: true, already: true, request: req }; return; }
        if (req.status === 'rejected') { result = { ok: false, status: 409, code: 'declined', error: 'Tiger Striped declined this request. No fee is due.' }; return; }
        if (!['accepted', 'ready'].includes(req.status)) { result = { ok: false, status: 409, code: 'not_accepted', error: 'Tiger Striped must accept the materials before the $105 delivery fee is due.' }; return; }
        const now = new Date();
        const at = now.toISOString();
        const date = at.slice(0, 10);
        const officeEntry = postOfficeEntry(doc, {
          key: `buyback:${req.id}:fee`,
          date,
          at,
          memo: `Partner paid $100 + GST $5 = $105 Material Buy Back delivery fee · ${req.id} · ${req.woId}`,
          ref: req.id,
          lines: [
            { code: '1000', dr: 105, cr: 0 },
            { code: '4000', dr: 0, cr: 20 },
            { code: '2200', dr: 0, cr: 5 },
            { code: '2000', dr: 0, cr: 80 },
          ],
        });
        req.deliveryFee = {
          ...(req.deliveryFee && typeof req.deliveryFee === 'object' ? req.deliveryFee : {}),
          status: 'paid',
          payer: 'partner',
          base: 100,
          gst: 5,
          total: 105,
          tigerStripedKeeps: 20,
          driverGets: 80,
          paidAt: at,
          method: String(opts.method || 'stripe'),
          ref: String(opts.ref || ''),
          sessionId: String(opts.sessionId || ''),
          recordedBy: String(opts.callerEmail || ''),
          note: String(opts.note || '').slice(0, 240),
        };
        req.status = 'ready';
        req.accounting = { ...(req.accounting || {}), feeEntryId: officeEntry ? officeEntry.id : '' };
        result = { ok: true, already: false, request: req, officeEntry };
      });
      if (!result) return { ok: false, status: 500, error: 'The delivery fee could not be saved.' };
      return result;
    };

    if (method === 'GET' && second === 'catalog') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to open Material Buy Back.' });
      if (!['admin', 'sales', 'contractor'].includes(caller.role)) return json(403, { ok: false, error: 'Material Buy Back is open to partners and the Tiger Striped office.' });
      return json(200, { ok: true, ...buybackCatalog() });
    }

    if (method === 'GET' && second === 'requests') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to open Material Buy Back.' });
      const office = ['admin', 'sales'].includes(caller.role);
      let partner = null;
      if (!office) {
        if (caller.role !== 'contractor') return json(403, { ok: false, error: 'Material Buy Back is open to partners and the Tiger Striped office.' });
        const found = await partnerForCaller(caller);
        if (!found.ok) return json(found.status, { ok: false, error: found.error });
        partner = found.partner;
      }
      const db = await store.read();
      const bb = buybackOf(db);
      const isMine = (r) => r && String(r.partnerId) === String(partner.id);
      const requests = (bb.requests || []).filter((r) => office || isMine(r)).slice().reverse().map(publicBuybackRequest);
      const filings = (bb.filings || []).filter((f) => office || String(f.partnerId) === String(partner.id)).slice().reverse();
      if (office) {
        const stock = stockSummary(bb.stock || []);
        const paid = (bb.requests || []).filter((r) => r && r.status === 'paid');
        const pending = (bb.requests || []).filter((r) => r && r.status === 'dropped_off');
        const review = (bb.requests || []).filter((r) => r && r.status === 'submitted');
        const feeDue = (bb.requests || []).filter((r) => r && r.status === 'accepted');
        return json(200, {
          ok: true,
          office: true,
          requests,
          documents: buybackDocs(bb, true, ''),
          stock,
          movements: listOf(bb.movements).slice().reverse().slice(0, 250),
          filings,
          summary: {
            requests: (bb.requests || []).length,
            reviewCount: review.length,
            feeDueCount: feeDue.length,
            paidCount: paid.length,
            paidTotal: bbRound2(paid.reduce((n, r) => n + (Number(r.totalPayout) || 0), 0)),
            pendingCount: pending.length,
            pendingTotal: bbRound2(pending.reduce((n, r) => n + (Number(r.totalPayout) || 0), 0)),
            buybackValue: bbRound2((bb.requests || []).filter((r) => r && r.status !== 'rejected').reduce((n, r) => n + (Number(r.buybackValue) || 0), 0)),
            stockLines: stock.lines,
            stockValueNew: stock.valueNew,
            stockValueBuyback: stock.valueBuyback,
          },
        });
      }
      const ws = await liveWorkspaceOf(db);
      const workOrders = (await buybackWorkOrders(ws))
        .filter((w) => w && jobOwned(w, partner.id))
        .map((w) => ({
          id: String(w.id),
          address: String(w.address || ''),
          city: String(w.city || ''),
          product: String(w.product || ''),
          colour: String(w.colour || ''),
          status: String(w.status || ''),
          matQty: w.matQty && typeof w.matQty === 'object' ? w.matQty : {},
          matCost: w.matCost && typeof w.matCost === 'object' ? w.matCost : {},
        }));
      const mine = (bb.requests || []).filter((r) => r && String(r.partnerId) === String(partner.id));
      const myPaid = mine.filter((r) => r.status === 'paid');
      const myPending = mine.filter((r) => r.status === 'dropped_off');
      const myOpen = mine.filter((r) => ['submitted', 'accepted', 'ready'].includes(r.status));
      const myFeeDue = mine.filter((r) => r.status === 'accepted' && r.deliveryFee && r.deliveryFee.status !== 'paid');
      const myLive = mine.filter((r) => r.status !== 'rejected');
      return json(200, {
        ok: true,
        office: false,
        partner: { id: partner.id, company: partner.company || partner.name || partner.id, phone: partner.phone || '', email: partner.email || '', stripeReady: Boolean(partner.stripeAccountId) },
        requests,
        documents: buybackDocs(bb, false, partner.id),
        workOrders,
        stock: { rows: [], lines: 0, qtyTotal: 0, valueNew: 0, valueBuyback: 0 },
        movements: [],
        filings,
        summary: {
          requests: mine.length,
          paidCount: myPaid.length,
          paidTotal: bbRound2(myPaid.reduce((n, r) => n + (Number(r.totalPayout) || 0), 0)),
          pendingCount: myPending.length,
          pendingTotal: bbRound2(myPending.reduce((n, r) => n + (Number(r.totalPayout) || 0), 0)),
          feeDueCount: myFeeDue.length,
          openCount: myOpen.length,
          buybackValue: bbRound2(myLive.reduce((n, r) => n + (Number(r.buybackValue) || 0), 0)),
          qtyReturned: bbRound2(myLive.reduce((n, r) => n + (r.lines || []).reduce((m, l) => m + (Number(l.qty) || 0), 0), 0)),
        },
      });
    }

    if (method === 'POST' && second === 'requests' && !third) {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to sell materials back.' });
      if (caller.role !== 'contractor') return json(403, { ok: false, error: 'Only a signed-in partner account can sell materials back.' });
      if (await twoFactorGate(caller)) return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to open Material Buy Back.' });
      const found = await partnerForCaller(caller);
      if (!found.ok) return json(found.status, { ok: false, error: found.error });
      const payload = await readJson(request);
      const db = await store.read();
      const ws = await liveWorkspaceOf(db);
      const wos = await buybackWorkOrders(ws);
      const woId = String(payload && payload.woId || '').trim();
      const wo = wos.find((w) => w && String(w.id) === woId) || null;
      if (!wo) return json(404, { ok: false, code: 'wo_not_found', error: `Work order ${woId || '(blank)'} was not found.` });
      if (!jobOwned(wo, found.partner.id)) return json(403, { ok: false, code: 'wo_not_yours', error: 'That work order is not yours. Pick a work order your partner company completed.' });
      const before = buybackOf(db);
      const firstPass = buildBuybackRequest(before, payload, found.partner, wo, caller);
      if (!firstPass.ok) return json(firstPass.status || 400, { ok: false, code: firstPass.code || 'invalid_request', error: firstPass.error });
      /* Move condition photos out of the request record into the photo store. */
      if (photos && typeof photos.extract === 'function') await photos.extract(firstPass.request).catch(() => null);
      let result = null;
      await store.update((doc) => {
        doc.buyback = doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
        const bb = doc.buyback;
        if ((Number(bb.seq) || 0) + 1 !== firstPass.seq) {
          result = { ok: false, status: 409, code: 'seq_changed', error: 'That request changed while saving. Please send it again.' };
          return;
        }
        bb.requests = listOf(bb.requests);
        bb.requests.push(firstPass.request);
        bb.seq = firstPass.seq;
        result = { ok: true, request: firstPass.request };
      });
      if (!result) return json(500, { ok: false, error: 'The buy-back request could not be saved.' });
      if (!result.ok) return json(result.status || 400, { ok: false, code: result.code, error: result.error });
      return json(201, { ok: true, request: publicBuybackRequest(result.request) });
    }

    if (method === 'POST' && second === 'requests' && third && parts[3] === 'review') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to review a buy-back request.' });
      if (!['admin', 'sales'].includes(caller.role)) return json(403, { ok: false, error: 'Only the Tiger Striped office can accept or decline buy-back materials.' });
      const id = String(third).trim();
      const payload = await readJson(request);
      const decision = String(payload && payload.decision || '').toLowerCase() === 'decline' ? 'decline' : 'accept';
      const note = String(payload && payload.note || '').trim().slice(0, 400);
      const acceptedMap = payload && payload.accepted && typeof payload.accepted === 'object' ? payload.accepted : null;
      let result = null;
      await store.update((doc) => {
        doc.buyback = doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
        const live = doc.buyback;
        live.requests = listOf(live.requests);
        const req = live.requests.find((r) => r && String(r.id) === id) || null;
        if (!req) { result = { ok: false, status: 404, code: 'not_found', error: `Buy-back request ${id} was not found.` }; return; }
        if (req.status !== 'submitted') { result = { ok: false, status: 409, code: 'already_reviewed', error: `${id} was already reviewed.` }; return; }
        const now = new Date();
        const at = now.toISOString();
        if (decision === 'decline') {
          req.status = 'rejected';
          req.review = { decision: 'declined', note, by: String(caller.email || '').toLowerCase(), at };
          result = { ok: true, request: req };
          return;
        }
        const nextLines = [];
        let newCents = 0;
        let buyCents = 0;
        for (const line of req.lines || []) {
          const matId = String(line.materialId || '');
          const requestedQty = Number(line.qty) || 0;
          const asked = acceptedMap && Object.prototype.hasOwnProperty.call(acceptedMap, matId) ? Number(acceptedMap[matId]) : requestedQty;
          if (!Number.isFinite(asked) || asked <= 0) continue;
          const qty = Math.round(Math.min(requestedQty, asked) * 10) / 10;
          if (qty <= 0) continue;
          const lineNewCents = Math.round((Number(line.newCost) || 0) * 100 * qty);
          const lineBuyCents = Math.round(lineNewCents * 0.5);
          newCents += lineNewCents;
          buyCents += lineBuyCents;
          nextLines.push({
            ...line,
            qty,
            lineNewCost: bbRound2(lineNewCents / 100),
            rate: 0.5,
            buyback: bbRound2(lineBuyCents / 100),
          });
        }
        if (!nextLines.length) { result = { ok: false, status: 400, code: 'accepted_empty', error: 'Accept at least one material line, or decline the request.' }; return; }
        const buybackValue = bbRound2(buyCents / 100);
        const gst = bbRound2((buyCents * 0.05) / 100);
        const totalPayout = bbRound2(buybackValue + gst);
        req.lines = nextLines;
        req.totalNewCost = bbRound2(newCents / 100);
        req.buybackValue = buybackValue;
        req.gst = gst;
        req.totalPayout = totalPayout;
        req.payout = { ...(req.payout && typeof req.payout === 'object' ? req.payout : {}), status: 'unpaid', provider: 'stripe', amount: totalPayout, transferId: '', paidAt: '', error: '', attempts: 0 };
        req.status = req.deliveryMethod === 'tool_delivery' ? 'accepted' : 'ready';
        req.review = { decision: 'accepted', note, by: String(caller.email || '').toLowerCase(), at };
        result = { ok: true, request: req };
      });
      if (!result) return json(500, { ok: false, error: 'The review could not be saved.' });
      if (!result.ok) return json(result.status || 400, { ok: false, code: result.code, error: result.error });
      return json(200, { ok: true, request: publicBuybackRequest(result.request) });
    }

    if (method === 'POST' && second === 'requests' && third && parts[3] === 'fee') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to pay the delivery fee.' });
      const id = String(third).trim();
      const payload = await readJson(request);
      const office = ['admin', 'sales'].includes(caller.role);
      if (office && payload && payload.officeRecord === true) {
        const settled = await settleBuybackFee(id, {
          method: String(payload.method || 'cash or e-transfer'),
          ref: `OFFICE-${String(caller.email || '').toLowerCase()}`,
          callerEmail: caller.email,
          note: payload.note,
        });
        if (!settled.ok) return json(settled.status || 400, { ok: false, code: settled.code, error: settled.error });
        return json(200, { ok: true, already: Boolean(settled.already), request: publicBuybackRequest(settled.request), officeEntry: settled.officeEntry || null });
      }
      if (caller.role !== 'contractor') return json(403, { ok: false, error: 'Only the partner who sent the request can pay the delivery fee.' });
      const found = await partnerForCaller(caller);
      if (!found.ok) return json(found.status, { ok: false, error: found.error });
      const db = await store.read();
      const bb = buybackOf(db);
      const held = (bb.requests || []).find((r) => r && String(r.id) === id) || null;
      if (!held) return json(404, { ok: false, code: 'not_found', error: `Buy-back request ${id} was not found.` });
      if (String(held.partnerId) !== String(found.partner.id)) return json(403, { ok: false, error: 'That buy-back request is not yours.' });
      if (held.deliveryMethod !== 'tool_delivery') return json(400, { ok: false, code: 'no_fee', error: 'This request has no delivery fee.' });
      if (held.deliveryFee && held.deliveryFee.status === 'paid') return json(200, { ok: true, already: true, request: publicBuybackRequest(held) });
      if (held.status === 'rejected') return json(409, { ok: false, code: 'declined', error: 'Tiger Striped declined this request. No fee is due.' });
      if (held.status !== 'accepted') return json(409, { ok: false, code: 'not_accepted', error: 'Tiger Striped must accept the materials before the $105 delivery fee is due.' });
      if (!storePayments || typeof storePayments.startBuybackFee !== 'function') return json(503, { ok: false, error: 'Stripe card payment is not set up yet.' });
      const started = await storePayments.startBuybackFee({
        requestId: held.id,
        email: found.partner.email || held.partnerEmail || caller.email || '',
        origin: appOrigin || url.origin,
      });
      if (!started.ok) return json(502, { ok: false, error: started.error || 'Stripe could not start the card payment.' });
      return json(200, { ok: true, url: started.url, id: started.id || '', provider: 'stripe', amount: 105 });
    }

    if (method === 'POST' && second === 'requests' && third && parts[3] === 'fee-verify') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to finish paying the delivery fee.' });
      const id = String(third).trim();
      const payload = await readJson(request);
      const db = await store.read();
      const bb = buybackOf(db);
      const held = (bb.requests || []).find((r) => r && String(r.id) === id) || null;
      if (!held) return json(404, { ok: false, code: 'not_found', error: `Buy-back request ${id} was not found.` });
      const office = ['admin', 'sales'].includes(caller.role);
      if (!office) {
        if (caller.role !== 'contractor') return json(403, { ok: false, error: 'Only the partner who sent the request can pay the delivery fee.' });
        const found = await partnerForCaller(caller);
        if (!found.ok) return json(found.status, { ok: false, error: found.error });
        if (String(held.partnerId) !== String(found.partner.id)) return json(403, { ok: false, error: 'That buy-back request is not yours.' });
      }
      if (held.deliveryMethod !== 'tool_delivery') return json(400, { ok: false, code: 'no_fee', error: 'This request has no delivery fee.' });
      if (held.deliveryFee && held.deliveryFee.status === 'paid') return json(200, { ok: true, already: true, request: publicBuybackRequest(held), stripePaid: true });
      if (held.status !== 'accepted') return json(409, { ok: false, code: 'not_accepted', error: 'Tiger Striped must accept the materials before the $105 delivery fee is due.' });
      if (!storePayments || typeof storePayments.verifyBuybackFee !== 'function') return json(503, { ok: false, error: 'Stripe is not set up yet.' });
      const sessionId = String(payload && payload.sessionId || '').trim();
      const checked = await storePayments.verifyBuybackFee({ sessionId });
      if (!checked.ok) return json(402, { ok: false, code: 'stripe_fee_unverified', error: checked.error || 'Stripe has not marked the $105 fee as paid.' });
      if (String(checked.session.requestId || '') !== held.id) return json(400, { ok: false, code: 'wrong_request', error: 'That Stripe payment belongs to a different buy-back request.' });
      const settled = await settleBuybackFee(id, {
        method: 'stripe',
        ref: String(checked.session.paymentIntent || checked.session.id || sessionId),
        sessionId: String(checked.session.id || sessionId),
        callerEmail: caller.email,
      });
      if (!settled.ok) return json(settled.status || 400, { ok: false, code: settled.code, error: settled.error });
      return json(200, { ok: true, already: Boolean(settled.already), request: publicBuybackRequest(settled.request), officeEntry: settled.officeEntry || null, stripePaid: true });
    }

    if (method === 'POST' && second === 'documents' && !third) {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to send an invoice or receipt.' });
      if (caller.role !== 'contractor') return json(403, { ok: false, error: 'Only a signed-in partner account can send invoices and receipts to Tiger Striped.' });
      const found = await partnerForCaller(caller);
      if (!found.ok) return json(found.status, { ok: false, error: found.error });
      const payload = await readJson(request);
      const kind = String(payload && payload.kind || '').toLowerCase() === 'receipt' ? 'receipt' : 'invoice';
      const category = String(payload && payload.category || '').toLowerCase() === 'work' ? 'work' : String(payload && payload.category || '').toLowerCase() === 'delivery_fee' ? 'delivery_fee' : 'buyback';
      const number = String(payload && payload.number || '').trim().slice(0, 60) || `${kind === 'invoice' ? 'INV' : 'REC'}-${Date.now()}`;
      const woId = String(payload && payload.woId || '').trim().slice(0, 80);
      const requestId = String(payload && payload.requestId || '').trim().slice(0, 80);
      const note = String(payload && payload.note || '').trim().slice(0, 500);
      const amount = bbRound2(Number(payload && payload.amount) || 0);
      const gst = bbRound2(Number(payload && payload.gst) || 0);
      const total = bbRound2(Number(payload && payload.total) || amount + gst);
      const filename = (String(payload && payload.filename || '').trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || `Tiger-Striped-${kind === 'invoice' ? 'Invoice' : 'Receipt'}-${number}.pdf`).slice(0, 120);
      const pdfBase64 = String(payload && payload.pdfBase64 || '').replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
      if (pdfBase64.length < 100 || pdfBase64.length > 6000000) return json(400, { ok: false, code: 'invalid_pdf', error: 'The PDF is missing or too large.' });
      let head = '';
      try { head = atob(pdfBase64.slice(0, 12)); } catch { return json(400, { ok: false, code: 'invalid_pdf', error: 'The PDF is not valid.' }); }
      if (!head.startsWith('%PDF')) return json(400, { ok: false, code: 'invalid_pdf', error: 'The attachment must be a PDF file.' });
      const db = await store.read();
      if (requestId) {
        const req = (buybackOf(db).requests || []).find((r) => r && String(r.id) === requestId) || null;
        if (!req) return json(404, { ok: false, code: 'not_found', error: `Buy-back request ${requestId} was not found.` });
        if (String(req.partnerId) !== String(found.partner.id)) return json(403, { ok: false, error: 'That buy-back request is not yours.' });
      }
      if (woId) {
        const wos = await buybackWorkOrders(await liveWorkspaceOf(db));
        const wo = wos.find((w) => w && String(w.id) === woId) || null;
        if (!wo) return json(404, { ok: false, code: 'wo_not_found', error: `Work order ${woId} was not found.` });
        if (!jobOwned(wo, found.partner.id)) return json(403, { ok: false, code: 'wo_not_yours', error: 'That work order is not yours.' });
      }
      let savedDoc = null;
      await store.update((doc) => {
        doc.buyback = doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
        const live = doc.buyback;
        live.documents = listOf(live.documents);
        const seq = (Number(live.docSeq) || 0) + 1;
        live.docSeq = seq;
        const at = new Date().toISOString();
        savedDoc = {
          id: `MBB-DOC-${String(seq).padStart(4, '0')}`,
          at,
          kind,
          category,
          partnerId: String(found.partner.id),
          partnerCompany: String(found.partner.company || found.partner.name || found.partner.id),
          partnerEmail: String(found.partner.email || caller.email || '').toLowerCase(),
          woId,
          requestId,
          number,
          filename,
          amount,
          gst,
          total,
          note,
          createdBy: String(caller.email || '').toLowerCase(),
          pdfBase64,
          email: null,
        };
        live.documents.push(savedDoc);
      });
      if (!savedDoc) return json(500, { ok: false, error: 'The document could not be saved.' });
      const freshDb = await store.read();
      const ws = await liveWorkspaceOf(freshDb);
      const recipients = [];
      const addRecipient = (value) => {
        const address = String(value || '').trim().toLowerCase();
        if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) && !recipients.includes(address)) recipients.push(address);
      };
      addRecipient('gutterwatermouse@gmail.com');
      addRecipient(auth && auth.ownerEmail);
      addRecipient(ws && ws.ownerEmail);
      addRecipient(ws && ws.profile && ws.profile.contactEmail);
      listOf(ws && ws.staffAccounts).filter((s) => s && s.role === 'admin' && s.active !== false).forEach((s) => addRecipient(s.email));
      const results = [];
      if (email && typeof email.send === 'function' && recipients.length) {
        const label = kind === 'invoice' ? 'Partner invoice' : 'Partner receipt';
        const categoryLabel = category === 'work' ? 'Finished work' : category === 'delivery_fee' ? 'Delivery fee receipt' : 'Material Buy Back';
        const subject = `${label} · ${savedDoc.partnerCompany} · ${number} · $${total.toFixed(2)}`;
        const text = [
          `${label} from ${savedDoc.partnerCompany} (${savedDoc.partnerEmail})`,
          '',
          `Document: ${number}`,
          `Type: ${categoryLabel}`,
          woId ? `Work order: ${woId}` : '',
          requestId ? `Buy-back request: ${requestId}` : '',
          `Amount: $${amount.toFixed(2)}`,
          gst ? `GST: $${gst.toFixed(2)}` : '',
          `Total: $${total.toFixed(2)}`,
          note ? `Partner note: ${note}` : '',
          '',
          'The PDF is attached. Open Material Buy Back in the office portal to see the owner notification and download the PDF.',
          '',
          'Tiger Striped',
        ].filter((line) => line !== '').join('\n');
        for (const to of recipients) {
          try {
            const sent = await email.send({ to, subject, text, attachments: [{ filename: savedDoc.filename, content: pdfBase64, contentType: 'application/pdf' }] });
            results.push({ to, ok: true, id: sent && sent.id || '', mode: email.mode ? email.mode() : '' });
          } catch (err) {
            results.push({ to, ok: false, error: String(err && err.message || err) });
          }
        }
      }
      const emailSummary = { recipients: results, sent: results.filter((x) => x.ok).length, failed: results.filter((x) => !x.ok).length, at: new Date().toISOString() };
      await store.update((doc) => {
        doc.buyback = doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
        const liveDoc = listOf(doc.buyback.documents).find((d) => d && d.id === savedDoc.id);
        if (liveDoc) liveDoc.email = emailSummary;
      });
      savedDoc.email = emailSummary;
      return json(201, { ok: true, document: publicDoc(savedDoc), email: emailSummary });
    }

    if (method === 'GET' && second === 'documents' && third && parts[3] === 'pdf') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to open a PDF.' });
      const id = String(third).trim();
      const db = await store.read();
      const docRec = listOf(buybackOf(db).documents).find((d) => d && String(d.id) === id) || null;
      if (!docRec) return json(404, { ok: false, error: 'That document was not found.' });
      const office = ['admin', 'sales'].includes(caller.role);
      if (!office) {
        if (caller.role !== 'contractor') return json(403, { ok: false, error: 'That document belongs to the office and the partner who sent it.' });
        const found = await partnerForCaller(caller);
        if (!found.ok) return json(found.status, { ok: false, error: found.error });
        if (String(docRec.partnerId) !== String(found.partner.id)) return json(403, { ok: false, error: 'That document is not yours.' });
      }
      return json(200, { ok: true, id: docRec.id, filename: docRec.filename, pdfBase64: docRec.pdfBase64 });
    }

    if (method === 'POST' && second === 'requests' && third && parts[3] === 'dropoff') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to confirm a drop-off.' });
      if (!['admin', 'sales'].includes(caller.role)) return json(403, { ok: false, error: 'Only the Tiger Striped office can confirm a buy-back drop-off.' });
      const id = String(third).trim();
      const payload = await readJson(request);
      const db = await store.read();
      const bb = buybackOf(db);
      const held = (bb.requests || []).find((r) => r && String(r.id) === id) || null;
      if (!held) return json(404, { ok: false, code: 'not_found', error: `Buy-back request ${id} was not found.` });
      if (held.status === 'dropped_off' || held.status === 'paid') {
        return json(200, { ok: true, already: true, request: publicBuybackRequest(held), stock: stockSummary(bb.stock || []) });
      }
      if (held.status === 'rejected') return json(409, { ok: false, code: 'declined', error: 'Tiger Striped declined this request. It cannot be dropped off.' });
      if (held.status === 'submitted') return json(409, { ok: false, code: 'review_required', error: 'Tiger Striped must accept or decline the materials before drop-off.' });
      if (held.status === 'accepted') return json(409, { ok: false, code: 'fee_required', error: 'The partner must pay the $105 delivery fee before the driver takes the materials.' });
      if (held.status !== 'ready') return json(409, { ok: false, code: 'not_ready', error: 'This buy-back is not ready for drop-off.' });
      const ws = await liveWorkspaceOf(db);
      const partners = await buybackPartners(ws);
      const partner = partners.find((c) => c && String(c.id) === String(held.partnerId)) || { id: held.partnerId, company: held.partnerCompany, email: held.partnerEmail };
      const payoutAttempt = await payPartnerByStripe(held, partner);
      const locationNote = String(payload && payload.note || '').trim().slice(0, 240);
      let result = null;
      await store.update((doc) => {
        doc.buyback = doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
        const live = doc.buyback;
        live.requests = listOf(live.requests);
        const req = live.requests.find((r) => r && String(r.id) === id);
        if (!req) { result = { ok: false, status: 404, code: 'not_found', error: `Buy-back request ${id} was not found.` }; return; }
        if (req.status !== 'ready') { result = { ok: false, status: 409, code: 'not_ready', error: 'Tiger Striped must accept the materials and the partner must pay the $105 delivery fee before drop-off.' }; return; }
        const now = new Date();
        const at = now.toISOString();
        const date = at.slice(0, 10);
        const paid = payoutAttempt.ok === true;
        const settled = stockIn(live, req, now);
        live.stock = settled.stock;
        live.movements = listOf(live.movements).concat(settled.movements);
        const filing = {
          id: `FIL-${req.id}`,
          requestId: req.id,
          woId: req.woId,
          woAddress: req.woAddress,
          partnerId: req.partnerId,
          partnerCompany: req.partnerCompany,
          filedAt: at,
          filedBy: String(caller.email || '').toLowerCase(),
          path: `BuyBack/${req.woId}/${req.id}`,
          status: 'filed',
          lines: req.lines,
          totalNewCost: req.totalNewCost,
          buybackValue: req.buybackValue,
          gst: req.gst,
          totalPayout: req.totalPayout,
          deliveryFee: req.deliveryFee || null,
          load: req.load || null,
          photos: req.photos || [],
          notes: req.notes || '',
        };
        live.filings = listOf(live.filings).filter((f) => f && f.id !== filing.id);
        live.filings.push(filing);
        const lineText = (req.lines || []).map((l) => `${l.qty} ${l.unit} ${l.label} (${l.brand}, ${l.colour})`).join('; ');
        const officeEntry = postOfficeEntry(doc, {
          key: `buyback:${req.id}:intake`,
          date,
          at,
          memo: `Material buy-back ${req.id} \xB7 ${req.woId} \xB7 ${lineText}`.slice(0, 240),
          ref: req.id,
          lines: [
            { code: '1300', dr: req.buybackValue, cr: 0 },
            ...(req.gst > 0 ? [{ code: '1200', dr: req.gst, cr: 0 }] : []),
            { code: paid ? '1000' : '2000', dr: 0, cr: req.totalPayout },
          ],
        });
        const partnerWho = { email: partner.email || req.partnerEmail, name: partner.company || partner.name || req.partnerCompany };
        const partnerPost = postPartnerBuybackEntry(doc, partner, {
          date,
          source: 'buyback',
          memo: `Material buy-back ${req.id} \xB7 ${req.woId} \xB7 ${lineText}`.slice(0, 240),
          ref: req.id,
          lines: [
            { code: paid ? '1000' : '1100', debit: req.totalPayout },
            { code: '4000', credit: req.buybackValue },
            ...(req.gst > 0 ? [{ code: '2100', credit: req.gst }] : []),
          ],
        }, partnerWho, at);
        req.status = paid ? 'paid' : 'dropped_off';
        req.payout = {
          status: paid ? 'paid' : 'pending',
          provider: 'stripe',
          amount: req.totalPayout,
          transferId: paid ? String(payoutAttempt.id || '') : '',
          paidAt: paid ? at : '',
          error: paid ? '' : String(payoutAttempt.error || 'Stripe payout did not complete.'),
          attempts: 1,
          destination: paid ? String(payoutAttempt.destination || '') : '',
        };
        req.droppedOffAt = at;
        req.receivedBy = String(caller.email || '').toLowerCase();
        req.receivedNote = locationNote;
        req.filingId = filing.id;
        req.stockFiled = true;
        req.accounting = {
          partnerBook: Boolean(partnerPost && partnerPost.ok),
          partnerEntryId: partnerPost && partnerPost.ok ? partnerPost.entry.id : '',
          partnerSettlementEntryId: '',
          officeEntryId: officeEntry ? officeEntry.id : '',
          officeSettlementEntryId: '',
        };
        if (partnerPost && !partnerPost.ok && !partnerPost.skipped) req.accounting.partnerBookError = partnerPost.error || '';
        result = { ok: true, request: req, officeEntry, partnerEntry: partnerPost && partnerPost.ok ? partnerPost.entry : null, payoutAttempt };
      });
      if (!result) return json(500, { ok: false, error: 'The drop-off could not be saved.' });
      if (!result.ok) return json(result.status || 400, { ok: false, code: result.code, error: result.error });
      const freshDb = await store.read();
      const freshBb = buybackOf(freshDb);
      return json(200, {
        ok: true,
        already: Boolean(result.already),
        request: publicBuybackRequest(result.request),
        stock: stockSummary(freshBb.stock || []),
        officeEntry: result.officeEntry || null,
        partnerEntry: result.partnerEntry || null,
        stripePaid: result.request.payout && result.request.payout.status === 'paid',
        stripeError: result.request.payout && result.request.payout.status !== 'paid' ? result.request.payout.error : '',
      });
    }

    if (method === 'POST' && second === 'requests' && third && parts[3] === 'payout') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to send a buy-back payout.' });
      if (!['admin', 'sales'].includes(caller.role)) return json(403, { ok: false, error: 'Only the Tiger Striped office can send a buy-back payout.' });
      const id = String(third).trim();
      const db = await store.read();
      const bb = buybackOf(db);
      const held = (bb.requests || []).find((r) => r && String(r.id) === id) || null;
      if (!held) return json(404, { ok: false, code: 'not_found', error: `Buy-back request ${id} was not found.` });
      if (held.status === 'paid') return json(200, { ok: true, already: true, request: publicBuybackRequest(held) });
      if (held.status !== 'dropped_off') return json(409, { ok: false, code: 'not_dropped_off', error: 'Confirm the drop-off before sending the payout.' });
      const ws = await liveWorkspaceOf(db);
      const partners = await buybackPartners(ws);
      const partner = partners.find((c) => c && String(c.id) === String(held.partnerId)) || { id: held.partnerId, company: held.partnerCompany, email: held.partnerEmail };
      const payoutAttempt = await payPartnerByStripe(held, partner);
      if (!payoutAttempt.ok) return json(402, { ok: false, code: 'stripe_payout_failed', error: payoutAttempt.error || 'Stripe could not send the payout.', request: publicBuybackRequest(held) });
      let result = null;
      await store.update((doc) => {
        doc.buyback = doc.buyback && typeof doc.buyback === 'object' && !Array.isArray(doc.buyback) ? doc.buyback : freshBuyback();
        const live = doc.buyback;
        live.requests = listOf(live.requests);
        const req = live.requests.find((r) => r && String(r.id) === id);
        if (!req) { result = { ok: false, status: 404, code: 'not_found', error: `Buy-back request ${id} was not found.` }; return; }
        if (req.status === 'paid') { result = { ok: true, already: true, request: req }; return; }
        if (req.status !== 'dropped_off') { result = { ok: false, status: 409, code: 'not_dropped_off', error: 'Confirm the drop-off before sending the payout.' }; return; }
        const now = new Date();
        const at = now.toISOString();
        const date = at.slice(0, 10);
        const officeEntry = postOfficeEntry(doc, {
          key: `buyback:${req.id}:settle`,
          date,
          at,
          memo: `Stripe payout ${req.id} \xB7 ${req.woId} \xB7 Material Buy Back`,
          ref: req.id,
          lines: [{ code: '2000', dr: req.totalPayout, cr: 0 }, { code: '1000', dr: 0, cr: req.totalPayout }],
        });
        const partnerWho = { email: partner.email || req.partnerEmail, name: partner.company || partner.name || req.partnerCompany };
        const partnerPost = postPartnerBuybackEntry(doc, partner, {
          date,
          source: 'buyback-payout',
          memo: `Stripe payout ${req.id} \xB7 Material Buy Back ${req.woId}`,
          ref: req.id,
          lines: [{ code: '1000', debit: req.totalPayout }, { code: '1100', credit: req.totalPayout }],
        }, partnerWho, at);
        req.status = 'paid';
        const prior = req.payout && typeof req.payout === 'object' ? req.payout : {};
        req.payout = {
          ...prior,
          status: 'paid',
          provider: 'stripe',
          amount: req.totalPayout,
          transferId: String(payoutAttempt.id || ''),
          paidAt: at,
          error: '',
          attempts: (Number(prior.attempts) || 0) + 1,
          destination: String(payoutAttempt.destination || ''),
        };
        req.accounting = {
          ...(req.accounting || {}),
          partnerSettlementEntryId: partnerPost && partnerPost.ok ? partnerPost.entry.id : '',
          officeSettlementEntryId: officeEntry ? officeEntry.id : '',
        };
        result = { ok: true, request: req, officeEntry, partnerEntry: partnerPost && partnerPost.ok ? partnerPost.entry : null };
      });
      if (!result) return json(500, { ok: false, error: 'The payout could not be saved.' });
      if (!result.ok) return json(result.status || 400, { ok: false, code: result.code, error: result.error });
      return json(200, { ok: true, already: Boolean(result.already), request: publicBuybackRequest(result.request), officeEntry: result.officeEntry || null, partnerEntry: result.partnerEntry || null });
    }

    return json(405, { ok: false, error: 'That Material Buy Back action is not supported.' });
  }

  /* When the office requires two-factor, a signed-in staff account without a code
     can only read who it is, set up its code or sign out. Every other route waits
     for the code, so the rule covers the whole office rather than one screen. */
  const twoFactorExempt = (first, second, method) =>
    first === 'me'
    || first === '2fa'
    || (first === 'logout' && method === 'POST')
    || first === 'login'
    || (first === 'auth' && second === 'code')
    || (first === 'signup' && method === 'POST')
    || (first === 'owner' && second === 'setup')
    || (first === 'password' && second === 'reset')
    || (first === 'status' && method === 'GET')
    || (first === 'errors' && method === 'POST')
    || (first === 'watch' && second === 'report' && method === 'POST')
    || first === 'public'
    || (first === 'share' && method === 'GET')
    || (first === 'share' && method === 'POST' && Boolean(second) && third === 'paid')
    || (first === 'payments' && second === 'config')
    || (first === 'email' && second === 'webhook' && method === 'POST')
    || (first === 'quote-accept' && method === 'POST')
    || (first === 'quote-pick' && method === 'POST')
    || (first === 'sso' && (second === 'status' || second === 'start' || second === 'callback'))
    || (first === 'booking' && !second && method === 'POST');
  if (!twoFactorExempt(first, second, method)) {
    const held = await personNow().catch(() => null);
    if (held && held.role !== 'customer' && held.via !== 'sso' && !held.twoFactor && (await officeNeedsTwoFactor())) {
      return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to continue.' });
    }
  }

  /* Tiger Striped Store card payments. The status is read-only and safe to open:
     it says which providers have keys on the server. Starting a payment asks the
     provider for a secure checkout link; no card details pass through this app. */
  if (first === 'store' && second === 'payments' && third === 'status' && method === 'GET') {
    if (!storePayments) return json(200, { ok: true, stripe: { configured: false }, paypal: { configured: false }, delivery: { configured: true } });
    return json(200, storePayments.status());
  }
  if (first === 'store' && second === 'payments' && third === 'start' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to pay for a store order.' });
    if (!storePayments) return json(503, { ok: false, error: 'Card payments are not set up yet.' });
    const payload = await readJson(request);
    const provider = String(payload?.provider || '').toLowerCase();
    const amount = Number(payload?.amount);
    if (!['stripe', 'paypal'].includes(provider)) return json(400, { ok: false, error: 'Pick Stripe or PayPal.' });
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) return json(400, { ok: false, error: 'The payment amount is not valid.' });
    const orderIds = Array.isArray(payload?.orderIds) ? payload.orderIds.map((id) => String(id || '').slice(0, 80)).filter(Boolean).slice(0, 20) : [];
    if (!orderIds.length) return json(400, { ok: false, error: 'The store order is missing.' });
    const started = await storePayments.start({
      provider,
      amount,
      orderIds,
      description: String(payload?.description || 'Tiger Striped Store order').slice(0, 200),
      email: String(who.email || payload?.email || '').slice(0, 160),
      origin: appOrigin || url.origin,
    });
    if (!started.ok) return json(started.error && /not set up/i.test(started.error) ? 503 : 502, { ok: false, error: started.error || 'The payment could not start.' });
    return json(200, { ok: true, url: started.url, id: started.id || '', provider });
  }

  /* Tiger Market money bid fee. The server holds the fixed $5.25 CAD price, asks
     Stripe for a Checkout Session, then checks the paid session on return before
     the browser places the bid. The listing must be live and not the bidder's own. */
  if (first === 'market' && second === 'payments' && third === 'start' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to pay for a Tiger Market bid.' });
    if (!storePayments || typeof storePayments.startMarketBid !== 'function') return json(503, { ok: false, error: 'Stripe is not set up yet.' });
    const payload = await readJson(request);
    const listingId = String(payload?.listingId || '').trim();
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(listingId)) return json(400, { ok: false, error: 'The market listing is missing.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const whole = hasRows(tables) ? assemble(db.workspace, tables) : db.workspace;
    const listing = listOf(whole.market && whole.market.listings).find((l) => l && String(l.id || '') === listingId);
    if (!listing) return json(404, { ok: false, error: 'That Tiger Market listing was not found.' });
    if (String(listing.status || 'live') === 'sold') return json(409, { ok: false, error: 'That auction has already closed.' });
    if (sameEmail(listing.sellerEmail, who.email)) return json(403, { ok: false, error: 'You cannot bid on your own listing.' });
    const started = await storePayments.startMarketBid({
      listingId,
      listingTitle: String(listing.title || payload?.listingTitle || 'Tiger Market item'),
      email: String(who.email || ''),
      origin: appOrigin || url.origin,
    });
    if (!started.ok) return json(started.error && /not set up/i.test(started.error) ? 503 : 502, { ok: false, error: started.error || 'Stripe could not start the card payment.' });
    return json(200, { ok: true, url: started.url, id: started.id || '', provider: 'stripe', amount: 5.25 });
  }
  if (first === 'market' && second === 'payments' && third === 'verify' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to finish checking the Tiger Market payment.' });
    if (!storePayments || typeof storePayments.verifyMarketBid !== 'function') return json(503, { ok: false, error: 'Stripe is not set up yet.' });
    const payload = await readJson(request);
    const sessionId = String(payload?.sessionId || '').trim();
    if (!/^cs_[A-Za-z0-9_]{6,200}$/.test(sessionId)) return json(400, { ok: false, error: 'The Stripe payment reference is not valid.' });
    const checked = await storePayments.verifyMarketBid({ sessionId });
    if (!checked.ok) return json(402, { ok: false, error: checked.error || 'Stripe could not confirm that payment.' });
    const sess = checked.session || {};
    if (lower(sess.bidderEmail) !== lower(who.email)) return json(403, { ok: false, error: 'That Stripe payment is for another login.' });
    return json(200, { ok: true, verified: true, session: sess });
  }

  /* Advertising tier Stripe check. The server holds the fixed price, asks Stripe
     for a Checkout Session, then asks Stripe again on return before the browser
     turns on the tier. A session works once and only for its own account. */
  if (first === 'ads' && second === 'tier' && third === 'status' && method === 'GET') {
    if (!storePayments || typeof storePayments.adTierStatus !== 'function') {
      return json(200, { ok: true, stripe: { configured: false }, webhook: { configured: false }, monthly: 2500, gst: 125, total: 2625, currency: 'cad', periodDays: 365, pagesLimit: 5 });
    }
    return json(200, storePayments.adTierStatus());
  }
  if (first === 'ads' && second === 'tier' && third === 'start' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to pay for the advertising tier.' });
    if (!['customer', 'contractor'].includes(who.role)) return json(403, { ok: false, error: 'Business advertisers only.' });
    if (!storePayments || typeof storePayments.startAdTier !== 'function') return json(503, { ok: false, error: 'Stripe is not set up yet.' });
    const payload = await readJson(request);
    const contractorId = String(payload?.contractorId || '').trim();
    if (!/^[A-Za-z0-9_-]{2,64}$/.test(contractorId)) return json(400, { ok: false, error: 'The advertising account is missing.' });
    const businessName = String(payload?.businessName || who.name || 'Business').trim().slice(0, 80);
    if (businessName.length < 2) return json(400, { ok: false, error: 'Enter the business name shown on your ad.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const whole = hasRows(tables) ? assemble(db.workspace, tables) : db.workspace;
    if (!adTierOwnAccount(whole, who, contractorId)) return json(403, { ok: false, error: 'That advertising account is not yours.' });
    const started = await storePayments.startAdTier({
      contractorId,
      email: String(who.email || ''),
      businessName,
      advertiserKind: who.role === 'customer' ? 'customer' : 'partner',
      origin: appOrigin || url.origin,
    });
    if (!started.ok) return json(started.error && /not set up/i.test(started.error) ? 503 : 502, { ok: false, error: started.error || 'Stripe could not start the card payment.' });
    return json(200, { ok: true, url: started.url, id: started.id || '', provider: 'stripe', amount: 2625 });
  }
  if (first === 'ads' && second === 'tier' && third === 'verify' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to finish the Stripe payment check.' });
    if (!['customer', 'contractor'].includes(who.role)) return json(403, { ok: false, error: 'Business advertisers only.' });
    if (!storePayments || typeof storePayments.verifyAdTier !== 'function') return json(503, { ok: false, error: 'Stripe is not set up yet.' });
    const payload = await readJson(request);
    const sessionId = String(payload?.sessionId || '').trim();
    const contractorId = String(payload?.contractorId || '').trim();
    if (!sessionId || sessionId.length > 200 || !/^[A-Za-z0-9_]+$/.test(sessionId)) return json(400, { ok: false, error: 'The Stripe payment reference is not valid.' });
    if (!/^[A-Za-z0-9_-]{2,64}$/.test(contractorId)) return json(400, { ok: false, error: 'The advertising account is missing.' });
    const checked = await storePayments.verifyAdTier({ sessionId });
    if (!checked.ok) return json(402, { ok: false, error: checked.error || 'Stripe could not confirm that payment.' });
    const sess = checked.session || {};
    if (String(sess.contractorId || '') !== contractorId) return json(403, { ok: false, error: 'That Stripe payment is for another advertising account.' });
    if (lower(String(sess.advertiserEmail || '')) !== lower(String(who.email || ''))) return json(403, { ok: false, error: 'That Stripe payment is for another login.' });
    if (!['customer', 'partner'].includes(sess.advertiserKind)) return json(400, { ok: false, error: 'The advertising account type is not valid.' });
    let result = null;
    await store.update(async (db2) => {
      db2.adTierChecks = db2.adTierChecks && typeof db2.adTierChecks === 'object' && !Array.isArray(db2.adTierChecks) ? db2.adTierChecks : {};
      const held = db2.adTierChecks[sess.id];
      if (held && held.contractorId && String(held.contractorId) !== contractorId) {
        result = { status: 409, body: { ok: false, error: 'That Stripe payment was already used for another advertising account.' } };
        return;
      }
      const base = held && held.session ? held.session : { ...sess, verifiedAt: new Date().toISOString(), verifiedBy: String(who.email || '').toLowerCase() };
      const applied = await adTierApplyInDb(db2, rows, base, 'card');
      if (!applied.ok) {
        result = { status: 409, body: { ok: false, error: applied.error || 'The advertising account could not be turned on.' } };
        return;
      }
      const saved = { ...base, paymentId: applied.payment.id, expiresAt: applied.tier.expiresAt };
      if (!held) {
        db2.adTierChecks[sess.id] = { contractorId, verifiedAt: saved.verifiedAt, session: saved };
        const keys = Object.keys(db2.adTierChecks);
        if (keys.length > 2000) keys.slice(0, keys.length - 2000).forEach((key) => { delete db2.adTierChecks[key]; });
      } else if (db2.adTierChecks[sess.id]) {
        db2.adTierChecks[sess.id].session = saved;
      }
      result = { status: 200, body: { ok: true, verified: true, alreadyVerified: Boolean(held), session: saved } };
    });
    return json(result.status, result.body);
  }
  if (first === 'ads' && second === 'tier' && third === 'etransfer' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to pay for the advertising tier.' });
    if (!['customer', 'contractor'].includes(who.role)) return json(403, { ok: false, error: 'Business advertisers only.' });
    const payload = await readJson(request);
    const contractorId = String(payload?.contractorId || '').trim();
    if (!/^[A-Za-z0-9_-]{2,64}$/.test(contractorId)) return json(400, { ok: false, error: 'The advertising account is missing.' });
    const businessName = String(payload?.businessName || who.name || 'Business').trim().slice(0, 80);
    if (businessName.length < 2) return json(400, { ok: false, error: 'Enter the business name shown on your ad.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const whole = hasRows(tables) ? assemble(db.workspace, tables) : db.workspace;
    if (!adTierOwnAccount(whole, who, contractorId)) return json(403, { ok: false, error: 'That advertising account is not yours.' });
    const sess = {
      id: `et_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
      paymentIntent: '',
      paidAt: new Date().toISOString(),
      amountTotal: 2625,
      currency: 'cad',
      contractorId,
      advertiserKind: who.role === 'customer' ? 'customer' : 'partner',
      businessName,
      advertiserEmail: lower(who.email),
      method: 'etransfer',
    };
    let result = null;
    await store.update(async (db2) => {
      const applied = await adTierApplyInDb(db2, rows, sess, 'etransfer');
      if (!applied.ok) {
        result = { status: 409, body: { ok: false, error: applied.error || 'The advertising account could not be turned on.' } };
        return;
      }
      const saved = { ...sess, paymentId: applied.payment.id, expiresAt: applied.tier.expiresAt };
      result = { status: 200, body: { ok: true, verified: true, session: saved } };
    });
    return json(result.status, result.body);
  }
  if (first === 'ads' && second === 'tier' && third === 'webhook' && method === 'POST') {
    if (!storePayments || typeof storePayments.verifyWebhookSignature !== 'function' || typeof storePayments.adTierSession !== 'function') {
      return json(503, { ok: false, error: 'Stripe webhook is not set up yet.' });
    }
    const raw = await request.text();
    const signature = request.headers.get('stripe-signature') || '';
    const check = await storePayments.verifyWebhookSignature({ payload: raw, header: signature });
    if (!check.ok) return json(400, { ok: false, error: check.error || 'The Stripe signature is not valid.' });
    let event = null;
    try { event = JSON.parse(raw); } catch (err) { return json(400, { ok: false, error: 'The Stripe event is not valid JSON.' }); }
    const type = String((event && event.type) || '');
    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(type)) {
      return json(200, { ok: true, received: true, ignored: true, type });
    }
    const object = event && event.data && event.data.object ? event.data.object : {};
    const parsed = storePayments.adTierSession(object);
    if (!parsed.ok) return json(200, { ok: true, received: true, ignored: true, reason: parsed.error });
    const sess = parsed.session;
    if (!sess.contractorId || !sess.advertiserEmail) return json(200, { ok: true, received: true, ignored: true, reason: 'The advertising account is missing.' });
    let result = null;
    await store.update(async (db2) => {
      db2.adTierChecks = db2.adTierChecks && typeof db2.adTierChecks === 'object' && !Array.isArray(db2.adTierChecks) ? db2.adTierChecks : {};
      const held = db2.adTierChecks[sess.id];
      if (held && held.contractorId && String(held.contractorId) !== String(sess.contractorId)) {
        result = { status: 409, body: { ok: false, error: 'That Stripe payment was already used for another advertising account.' } };
        return;
      }
      const base = held && held.session ? held.session : { ...sess, verifiedAt: new Date().toISOString(), verifiedBy: 'stripe-webhook' };
      const applied = await adTierApplyInDb(db2, rows, base, 'card');
      if (!applied.ok) {
        result = { status: 200, body: { ok: true, received: true, ignored: true, reason: applied.error || 'The advertising account was not found.' } };
        return;
      }
      const saved = { ...base, paymentId: applied.payment.id, expiresAt: applied.tier.expiresAt };
      if (!held) {
        db2.adTierChecks[sess.id] = { contractorId: sess.contractorId, verifiedAt: saved.verifiedAt, session: saved };
        const keys = Object.keys(db2.adTierChecks);
        if (keys.length > 2000) keys.slice(0, keys.length - 2000).forEach((key) => { delete db2.adTierChecks[key]; });
      } else if (db2.adTierChecks[sess.id]) {
        db2.adTierChecks[sess.id].session = saved;
      }
      result = { status: 200, body: { ok: true, received: true, verified: true, alreadyVerified: Boolean(held), session: saved } };
    });
    return json(result.status, result.body);
  }

  if (first === 'me') {
    const who = await personNow();
    let ssoInfo = { enabled: false, label: 'Company account' };
    let usageWarn = null;
    try {
      const db = await store.read();
      ssoInfo = ssoPublicOf(ssoConfigOf(db));
      if (who && who.role !== 'customer') {
        const warn = db.usage && db.usage.warn ? db.usage.warn : null;
        if (warn && warn.day === new Date().toISOString().slice(0, 10)) usageWarn = warn;
      }
    } catch (err) {
      /* no office answer still lets a signed-out page open */
    }
    if (!who) {
      /* A signed-out answer still says when an administrator session is held
         back because this address is not on the office network list. */
      let blocked = false;
      try {
        const current = await auth.currentPerson(cookies);
        if (current && current.role === 'admin') {
          const ipDb = await store.read();
          blocked = adminIpBlocked(ipDb.workspace, adTrackIp(request), current);
        }
      } catch (err) {
        blocked = false;
      }
      return json(200, { ok: true, signedIn: false, sso: ssoInfo, ...(blocked ? { ipBlocked: true, error: ADMIN_IP_MESSAGE } : {}) });
    }
    /* A person who must set up two-factor hears it on the account answer, so the
       app can hold them on the setup screen before anything else loads. A person
       signed in through the company provider already passed its check. */
    const needsTwoFactor = who.role !== 'customer' && !who.twoFactor && who.via !== 'sso' && (await officeNeedsTwoFactor());
    return json(200, { ok: true, signedIn: true, person: who, application: null, sso: ssoInfo, ...(usageWarn ? { usageWarn } : {}), ...(needsTwoFactor ? { twoFactorRequired: true } : {}) });
  }

  /* A one-time code for changing a password. The person picks text or email; the
     code is hashed at rest, lasts ten minutes and works once. It is sent to the
     address on the account or to the mobile number they give, never shown on the
     page, so knowing the email alone is not enough to replace the password. */
  /* How full the photo store is, for the office that pays for it. */
  if (first === 'storage' && second === 'photos') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can see the photo storage.' });
    const photo = photos && typeof photos.stats === 'function'
      ? await photos.stats()
      : { used: 0, quota: 0, percent: 0, warn: false, full: false };
    return json(200, { ok: true, photo, usedText: sizeText(photo.used), quotaText: sizeText(photo.quota) });
  }

  /* How much of the hosting allowance the office has used: requests, server
     time, live events and stored bytes, against the plan. */
  if (first === 'usage' && method === 'GET') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to read the office usage.' });
    if (who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can see the office usage.' });
    const out = await usageReport(store, { size: usageSize, days: usageDays, flushNow: true });
    return json(200, out);
  }

  /* The file of audit lines older than two years, written before the trail let
     them go. The newest file comes back unless one is named. */
  if (first === 'audit' && second === 'export') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can take the audit file.' });
    const names = rows && typeof rows.listExports === 'function' ? (await rows.listExports().catch(() => [])).sort() : [];
    const asked = String(url.searchParams.get('key') || '');
    const picked = names.includes(asked) ? asked : names[names.length - 1];
    if (!picked) return json(404, { ok: false, error: 'No audit file has been written yet.' });
    const text = await rows.readExport(picked).catch(() => null);
    if (!text) return json(404, { ok: false, error: 'That audit file is not there.' });
    return new Response(text, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="${picked}.csv"`,
        'cache-control': 'no-store',
      },
    });
  }

  /* The office sets a staff password on the server, hashed, so a sales associate
     or a crew member signs in on any device and the office checks the password,
     not the copy on one phone. Before, the password lived only in the device that
     typed it, and a new device signed in with a password the app itself knew. */
  if (first === 'team' && second === 'password' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in first.' });
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    const password = String(payload.password || '');
    if (!email) return json(400, { ok: false, error: 'An email address is needed.' });
    if (email === String(auth.ownerEmail || '').toLowerCase()) {
      return json(400, { ok: false, error: 'The owner password is set with the reset code, not here.' });
    }
    if (password.length < 8) return json(400, { ok: false, error: 'Use at least 8 characters.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const ws = tables && hasRows(tables) ? assemble(db.workspace, tables) : (db.workspace && typeof db.workspace === 'object' ? db.workspace : {});
    const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
    const staff = [...listOf(ws.staffAccounts), ...listOf(roof.salesStaff), ...listOf(roof.contractors)]
      .find((a) => a && String(a.email || '').toLowerCase() === email);
    /* A partner boss sets the password only for a worker they hired: the worker
       account must carry this partner's id as its boss. The owner keeps the
       whole staff list. */
    if (who.role !== 'admin') {
      const bossId = who.role === 'contractor' ? contractorIdFor(ws, who) : '';
      const ownWorker = Boolean(staff && staff.role === 'worker' && bossId && String(staff.refId || '') === bossId);
      if (!ownWorker) return json(403, { ok: false, error: 'Only the owner or the worker\u2019s partner boss can set this worker\u2019s password.' });
    }
    /* The role comes from the office staff list. A person who is being added this
       minute may not be on the list yet, so the administrator's call may name the
       role. It is one of four working roles and nothing else. */
    const roles = ['admin', 'sales', 'contractor', 'worker'];
    const asked = String(payload.role || '').toLowerCase();
    const role = staff && roles.includes(staff.role) ? staff.role : (roles.includes(asked) ? asked : 'sales');
    const name = String((staff && staff.name) || payload.name || email).slice(0, 90);
    const next = await auth.upsertUser({ email, name, password, role, status: (staff && staff.status) || 'hired', refId: (staff && staff.refId) || null });
    return json(200, { ok: true, person: next });
  }

  /* A partner boss creates the worker portal sign-in for a worker they hired.
     One account per hire. The office records the worker role and the boss's
     partner id, so the worker lands in the Worker portal with only that boss's
     work. A partner can never create a partner, sales or owner sign-in here. */
  if (first === 'team' && second === 'worker' && method === 'POST') {
    const who = await personNow();
    if (!who || (who.role !== 'contractor' && who.role !== 'admin')) return json(403, { ok: false, error: 'Only a partner boss can create a worker account.' });
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    const password = String(payload.password || '');
    const name = String(payload.name || '').trim().slice(0, 90);
    const crew = String(payload.crew || '').trim().slice(0, 60);
    const askedBoss = String(payload.partnerId || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(400, { ok: false, error: 'That does not look like an email address.' });
    if (name.length < 2) return json(400, { ok: false, error: 'Enter the worker\u2019s name.' });
    if (password.length < 12 || !/[a-z]/i.test(password) || !/[0-9]/.test(password)) {
      return json(400, { ok: false, error: 'Use at least 12 characters with a letter and a number.' });
    }
    if (email === String(auth.ownerEmail || '').toLowerCase()) return json(400, { ok: false, error: 'That address belongs to the owner.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const ws = tables && hasRows(tables) ? assemble(db.workspace, tables) : (db.workspace && typeof db.workspace === 'object' ? db.workspace : {});
    const roster = listOf(ws.roofing && ws.roofing.contractors);
    const bossId = who.role === 'admin' ? askedBoss : contractorIdFor(ws, who);
    if (who.role === 'admin' && !roster.some((c) => c && String(c.id) === bossId)) return json(400, { ok: false, error: 'Choose the partner boss who hired this worker.' });
    if (!bossId) return json(403, { ok: false, error: 'Your partner account is not on the roster.' });
    const heldAcct = listOf(ws.staffAccounts).find((a) => a && sameEmail(a.email, email));
    if (heldAcct && !(heldAcct.role === 'worker' && String(heldAcct.refId || '') === bossId)) {
      return json(409, { ok: false, error: 'That email already has a login. Use the worker\u2019s own email.' });
    }
    const heldUser = db.users && db.users[email];
    if (heldUser && !heldUser.removed && !(heldAcct && heldAcct.role === 'worker' && String(heldAcct.refId || '') === bossId)) {
      return json(409, { ok: false, error: 'That email already has a sign-in. Use the worker\u2019s own email.' });
    }
    const partner = roster.find((c) => c && String(c.id) === bossId) || {};
    const company = String(partner.company || partner.name || '').slice(0, 90);
    const next = await auth.upsertUser({
      email,
      name,
      password,
      role: 'worker',
      status: 'hired',
      refId: bossId,
      company,
    });
    /* One worker record per hire on the office staff list, owned by the boss.
       The partner's browser also keeps a copy, but the office copy is what
       lets the boss reset or remove this sign-in on any device later. */
    await store.update((doc) => {
      const w = doc.workspace && typeof doc.workspace === 'object' ? doc.workspace : (doc.workspace = {});
      const list = Array.isArray(w.staffAccounts) ? w.staffAccounts : [];
      const already = list.find((a) => a && sameEmail(a.email, email));
      const row = {
        ...(already || {}),
        id: (already && already.id) || `STAFF-W-${Date.now().toString(36).toUpperCase()}`,
        email,
        role: 'worker',
        portal: 'worker',
        managedBy: bossId,
        bossName: String(partner.name || ''),
        refId: bossId,
        crew,
        name,
        company,
        created: (already && already.created) || new Date().toISOString(),
        status: 'active',
        active: true,
      };
      w.staffAccounts = already ? list.map((a) => a === already ? row : a) : [...list, row];
    });
    return json(200, { ok: true, person: next, crew });
  }

  /* The audit read log (E10): who opened the Audit trail screen and who exported
     the trail, with the office time. Kept beside the office settings in
     workspace.auditReads; a device save keeps the office copy. The same person
     doing the same thing twice inside two minutes is one read. */
  const auditReadsOfDb = (db) => (db && db.workspace && Array.isArray(db.workspace.auditReads) ? db.workspace.auditReads : []);
  const noteAuditRead = async (who, action, detail = '', source = 'screen') => {
    if (!who) return { recorded: false };
    const at = new Date().toISOString();
    let recorded = false;
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      const held = Array.isArray(ws.auditReads) ? ws.auditReads : [];
      const last = held[0];
      if (last && String(last.byEmail || '') === String(who.email || '') && last.action === action
        && Date.parse(at) - Date.parse(String(last.at || '')) < 120000) return;
      const entry = {
        at,
        by: String(who.name || who.email || 'Office'),
        byEmail: String(who.email || ''),
        role: String(who.role || ''),
        action,
        detail: String(detail || '').slice(0, 180),
        source,
      };
      ws.auditReads = [entry, ...held].slice(0, AUDIT_POLICY_READ_LOG_KEEP);
      recorded = true;
    });
    return { recorded, at };
  };
  /* The office clock (E10): the office answers with its own time, never the
     phone's, so a screen can compare the device clock with the office. */
  if (first === 'audit' && second === 'clock' && method === 'GET' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can read the office clock for the trail.' });
    const now = new Date();
    return json(200, {
      ok: true,
      at: now.toISOString(),
      epochMs: now.getTime(),
      timeZone: 'America/Edmonton',
      label: 'Office time (America/Edmonton)',
      toleranceMs: 120000,
    });
  }
  /* The read log: the last reads of the trail, newest first. An administrator
     asks. Reading the log is not itself written into the log. */
  if (first === 'audit' && second === 'reads' && method === 'GET' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can read who read the trail.' });
    const db = await store.read();
    const reads = auditReadsOfDb(db);
    return json(200, { ok: true, reads, count: reads.length, limit: AUDIT_POLICY_READ_LOG_KEEP, at: new Date().toISOString() });
  }
  /* Opening the Audit trail screen is recorded once, with office time. The
     screen asks for this when it opens; two asks inside two minutes count once. */
  if (first === 'audit' && second === 'opened' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can record an audit trail read.' });
    const result = await noteAuditRead(who, 'Trail opened', 'Audit trail screen opened', 'screen');
    const db = await store.read();
    return json(200, { ok: true, recorded: result.recorded, reads: auditReadsOfDb(db), at: result.at || new Date().toISOString() });
  }

  /* The check on the trail: walk every line from the oldest and compare each
     fingerprint with the one it should have. An administrator asks. */
  if (first === 'audit' && second === 'verify' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can check the trail.' });
    if (!rows) return json(200, { ok: true, lines: 0, good: 0, firstBad: '', why: '', at: new Date().toISOString() });
    const held = await rows.readCollection('audit');
    const list = held.filter((row) => row && row.data).map((row) => row.data);
    const result = await verifyAuditChain(list);
    const db = await store.read();
    const seal = db.auditFreeze && typeof db.auditFreeze === 'object' ? db.auditFreeze : null;
    /* The seal says how many lines there were and the fingerprint of the newest.
       A trail that lost a line, or gained one at the end, no longer matches it. */
    let sealOk = true;
    if (seal && seal.at) {
      /* The newest sealed line must still be in the trail. A line written after
         the seal is fine, and so is a line that arrives with an older time. A
         line removed or changed before the sealed one breaks the chain, and the
         chain check names it. */
      sealOk = list.some((row) => String(row.hash) === String(seal.lastHash));
    }
    return json(200, {
      ...result,
      ...(sealOk ? {} : { ok: false, why: result.ok ? 'seal' : result.why }),
      frozen: seal,
      sealOk,
      at: new Date().toISOString(),
    });
  }

  /* Repair a trail that is intact but out of time order. New lines are stamped
     after the newest sealed line now, but older data can still hold lines that
     were added with an old time and split the chain. Only a line out of place is
     repaired; a changed or missing fingerprint is refused, because re-sealing it
     would hide a real change. No line text or time is changed. */
  if (first === 'audit' && second === 'repair' && method === 'POST') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can repair the trail.' });
    if (!rows) return json(409, { ok: false, error: 'This office does not use row storage, so there is no chain to repair.' });
    const held = await rows.readCollection('audit').catch(() => []);
    const list = held.filter((row) => row && row.data).map((row) => row.data);
    if (!list.length) return json(409, { ok: false, error: 'There is no audit line to repair yet.' });
    const before = await verifyAuditChain(list);
    if (before.ok) return json(200, { ok: true, repaired: false, relinked: 0, before, after: before });
    if (before.why !== 'out of place') {
      return json(409, { ...before, ok: false, repaired: false, error: `The trail has a line that is ${before.why || 'not valid'}, not only a line out of place. It was not re-sealed.` });
    }
    if (!(await auditRepairSafe(list))) {
      return json(409, { ...before, ok: false, repaired: false, error: 'A line is missing or was changed in the split, not only reordered. It was not re-sealed.' });
    }
    const resealed = await resealAuditLines(list);
    const byId = new Map(held.map((row) => [String(row.id), row]));
    let relinked = 0;
    for (const line of resealed) {
      const id = String(line.id || line.ref || '');
      const row = byId.get(id);
      if (!row || !row.data) continue;
      const same = String(row.data.prev || '') === String(line.prev || '')
        && String(row.data.hash || '') === String(line.hash || '')
        && String(row.data.at || '') === String(line.at || '')
        && (row.data.occ === undefined || Number(row.data.occ) === Number(line.occ));
      if (same) continue;
      await rows.writeRow('audit', id, line, Number(row.v) + 1, 0);
      relinked += 1;
    }
    const at = new Date().toISOString();
    const repairId = `AUD-REPAIR-${randomId(4).toUpperCase()}`;
    await writeAuditLine(repairId, {
      id: repairId,
      ref: repairId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'Audit trail repaired',
      subject: 'The record of changes',
      outcome: `Re-sealed ${resealed.length} lines in time order. ${relinked} earlier fingerprints were re-linked because lines had been added out of time order. No line text or time was changed.`,
    });
    const afterRows = await rows.readCollection('audit').catch(() => []);
    const afterLines = afterRows.filter((row) => row && row.data).map((row) => row.data);
    const after = await verifyAuditChain(afterLines);
    if (after.ok) {
      const orderedAfter = auditOrder(afterLines);
      const newest = orderedAfter.length ? orderedAfter[orderedAfter.length - 1] : null;
      await store.update((next) => {
        const prevSeal = next.auditFreeze && typeof next.auditFreeze === 'object' ? next.auditFreeze : {};
        next.auditFreeze = {
          at,
          lines: after.lines,
          lastHash: String(newest?.hash || ''),
          by: 'the office',
          auto: true,
          times: (Number(prevSeal.times) || 0) + 1,
          since: String(prevSeal.since || prevSeal.at || at),
        };
      });
    }
    trailCache = { rev: -1, at: 0, state: '', detail: '' };
    const db = await store.read();
    const seal = db.auditFreeze && typeof db.auditFreeze === 'object' ? db.auditFreeze : null;
    return json(after.ok ? 200 : 500, {
      ok: after.ok,
      repaired: after.ok,
      relinked,
      before,
      after,
      frozen: seal,
      at,
    });
  }

  /* Freezing the trail. Once the office is frozen, the lines it held at that
     moment cannot be changed or removed by a save: the seal records how many
     lines there were and the fingerprint of the newest. A line written after the
     freeze is free, because the trail still has to grow. */
  if (first === 'audit' && second === 'freeze') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can see or freeze the trail.' });
    if (method === 'GET') {
      const db = await store.read();
      const seal = db.auditFreeze && typeof db.auditFreeze === 'object' ? db.auditFreeze : null;
      /* How many lines the office holds, so a screen can say the real number
         instead of the number of lines this phone happens to have read. */
      const held = rows ? await rows.readCollection('audit').catch(() => []) : [];
      const lines = held.filter((row) => row && row.data).map((row) => row.data);
      /* The office answers with its own day, not the phone's. A line counts for
         today when its local day is the office's local day, so a phone whose
         clock is off still reads the office's number. */
      const localDay = (iso) => {
        const d = new Date(iso);
        return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA', { timeZone: 'America/Edmonton' });
      };
      const day = localDay(new Date().toISOString());
      const today = lines.filter((row) => localDay(row.at) === day).length;
      /* The newest line the office holds, in the order the chain reads, so a
         screen can name it even when this phone has read only a page. */
      const ordered = auditOrder(lines);
      const newest = ordered.length ? ordered[ordered.length - 1] : null;
      return json(200, {
        ok: true,
        frozen: seal,
        count: lines.length,
        today,
        lastRef: String((newest && (newest.ref || newest.id)) || ''),
        lastAt: String((newest && newest.at) || ''),
      });
    }
    if (method === 'POST') {
      if (!rows) return json(400, { ok: false, error: 'The trail is not on this office yet.' });
      const db = await store.read();
      /* An automatic seal is a starting point: the owner's freeze may replace it,
         and then it covers every line written since. A seal the owner made is
         final. */
      if (db.auditFreeze && db.auditFreeze.at && !db.auditFreeze.auto) return json(409, { ok: false, error: 'The trail is already frozen.', frozen: db.auditFreeze });
      const held = await rows.readCollection('audit').catch(() => []);
      const lines = held.filter((row) => row && row.data).map((row) => row.data);
      if (!lines.length) return json(400, { ok: false, error: 'There is no line to freeze yet.' });
      const result = await verifyAuditChain(lines);
      if (!result || !result.ok) return json(409, { ok: false, error: 'The trail does not match, so it cannot be frozen. Check the trail first.', ...result });
      const at = new Date().toISOString();
      /* The newest line is the last one in the chain, which is the order the
         check reads. Sorting by time would pick a different line when two lines
         share a second. */
      const newest = lines[lines.length - 1];
      const before = db.auditFreeze && db.auditFreeze.at ? db.auditFreeze : null;
      const seal = {
        at,
        lines: Number(result.lines) || lines.length,
        lastHash: String((newest && newest.hash) || ''),
        by: who.email,
        auto: false,
        times: (Number(before && before.times) || 0) + 1,
        since: String((before && before.since) || (before && before.at) || at),
      };
      await store.update((next) => {
        next.auditFreeze = seal;
        next.rev = Number(next.rev) + 1;
        next.updatedAt = at;
        next.updatedBy = who.email;
      });
      return json(200, { ok: true, frozen: seal });
    }
  }

  /* The incident plan: who checks, who writes to the customer, and the one promise
     the office makes. The promise is public, through the status page; the names stay
     with the office. */
  if (first === 'incident') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can read the incident plan.' });
    if (method === 'GET') {
      const db = await store.read();
      const plan = db.incident && typeof db.incident === 'object' ? db.incident : null;
      return json(200, { ok: true, plan: plan || null });
    }
    if (method === 'POST') {
      const payload = await readJson(request);
      const onCall = safeText(payload.onCall, 120);
      const writer = safeText(payload.writer, 120);
      const promise = safeText(payload.promise, 120);
      if (!onCall || !writer || !promise) return json(400, { ok: false, error: 'Two names and the promise are needed.' });
      const at = new Date().toISOString();
      await store.update((next) => {
        next.incident = { onCall, writer, promise, at, by: who.email };
        next.rev = Number(next.rev) + 1;
        next.updatedAt = at;
        next.updatedBy = who.email;
      });
      return json(200, { ok: true, plan: { onCall, writer, promise, at, by: who.email } });
    }
  }

  /* The public status page. It answers without a sign-in, because a customer who
     cannot get in has to be able to read it. It holds three checks and one note,
     and nothing else: no name, no amount, no fault message. The note is set by the
     owner when something is being fixed, and cleared when it is done. */
  if (first === 'status') {
    if (method === 'GET') {
      const db = await store.read();
      const now = Date.now();
      const at = new Date().toISOString();
      const checks = [];
      checks.push({ key: 'office', label: 'The office answers', state: 'ok', detail: 'This page came back from the office just now.' });
      const savedAt = db.updatedAt ? new Date(db.updatedAt).getTime() : 0;
      const saveHours = savedAt ? (now - savedAt) / 3600000 : null;
      checks.push({
        key: 'save',
        label: 'Records are being saved',
        state: saveHours === null ? 'warn' : saveHours <= 26 ? 'ok' : saveHours <= 96 ? 'warn' : 'fail',
        detail: saveHours === null ? 'The office has not been saved yet.' : saveHours < 1 ? 'The last save was in the last hour.' : saveHours < 48 ? `The last save was ${Math.round(saveHours)} hours ago.` : `The last save was ${Math.round(saveHours / 24)} days ago.`,
      });
      const kept = backupWhen(db);
      let newestBackup = kept.at;
      let backupCount = kept.count;
      if (!newestBackup && !backupCount && backups) {
        /* An office saved before this build holds no note of its copies yet. It is
           listed once here, and the next copy writes the note. */
        const list = await backups.list().catch(() => []);
        backupCount = list.length;
        for (const row of list) {
          const t = backupKeyAt(row && row.key);
          if (t > newestBackup) newestBackup = t;
        }
      }
      const backupHours = newestBackup ? Math.max(0, (now - newestBackup) / 3600000) : null;
      checks.push({
        key: 'backup',
        label: 'A copy is kept',
        state: !backupCount ? 'fail' : backupHours === null ? 'warn' : backupHours <= 26 ? 'ok' : backupHours <= 76 ? 'warn' : 'fail',
        detail: !backupCount ? 'No copy has been taken yet.' : backupHours === null ? `${backupCount} copies are kept.` : backupHours < 1 ? 'A copy was taken in the last hour.' : backupHours < 48 ? `A copy was taken ${Math.round(backupHours)} hours ago.` : `A copy was taken ${Math.round(backupHours / 24)} days ago.`,
      });
      /* The record of changes, in public and in three words: whole or not. No
         line, no name and no amount leaves this check. The answer is kept for
         thirty seconds, because walking a long trail costs more than a status
         page should. */
      const seal = db.auditFreeze && typeof db.auditFreeze === 'object' ? db.auditFreeze : null;
      if (!trailCache.at || Date.now() - trailCache.at > 3e4 || trailCache.rev !== Number(db.rev)) {
        let state = 'warn';
        let detail = 'No line has been written yet.';
        try {
          const held = rows ? await rows.readCollection('audit') : [];
          const lines = held.filter((row) => row && row.data).map((row) => row.data);
          const result = lines.length ? await verifyAuditChain(lines) : null;
          if (lines.length && result && result.ok) {
            state = 'ok';
            detail = 'Every line links to the one before it.';
          } else if (lines.length) {
            state = 'fail';
            detail = 'A line does not match the one before it.';
          }
        } catch (err) {
          state = 'warn';
          detail = 'The record could not be read just now.';
        }
        trailCache = { rev: Number(db.rev), at: Date.now(), state, detail };
      }
      checks.push({
        key: 'trail',
        label: 'The record of changes is whole',
        state: trailCache.state,
        detail: seal && seal.at
          ? `${trailCache.detail} Sealed on ${new Date(seal.at).toLocaleDateString('en-CA')}${seal.auto === false ? '.' : ', and again after every save.'}`
          : trailCache.detail,
      });
      const note = db.status && typeof db.status === 'object' ? db.status : null;
      const state = note && note.note ? 'fault' : checks.some((c) => c.state === 'fail') ? 'warn' : 'good';
      return json(200, {
        ok: true,
        at,
        state,
        note: note && note.note ? String(note.note).slice(0, 200) : '',
        noteAt: note && note.at ? String(note.at) : '',
        noteBy: note && note.by ? String(note.by) : '',
        promise: db.incident && db.incident.promise ? String(db.incident.promise).slice(0, 120) : '',
        checks,
      });
    }
    if (method === 'POST') {
      const who = await personNow();
      if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can set the status page.' });
      const payload = await readJson(request);
      const note = safeText(payload.note, 200);
      const at = new Date().toISOString();
      await store.update((next) => {
        next.status = note ? { note, at, by: who.email } : null;
        next.rev = Number(next.rev) + 1;
        next.updatedAt = at;
        next.updatedBy = who.email;
      });
      return json(200, { ok: true, state: note ? 'fault' : 'good', note, at: note ? at : '' });
    }
  }

  /* The outside watch reports in. It runs on another machine (the GitHub Actions
     job in scripts/watch.mjs), so when the office is reachable it leaves its last
     answer here for the Monitor screen. Only three public check lines, a time and
     fine or fault are kept: no customer detail and no password. A report can only
     land while the office answers; the alarm itself is the email the runner sends
     when two passes fail. */
  if (first === 'watch' && second === 'report' && method === 'POST') {
    const payload = await readJson(request);
    const at = new Date().toISOString();
    const stateOf = (value) => (value === 'ok' || value === 'fail' || value === 'skip' ? value : 'skip');
    const cleanChecks = (Array.isArray(payload.checks) ? payload.checks : []).slice(0, 6).map((c) => ({
      key: safeText(c && c.key, 24),
      label: safeText(c && c.label, 60),
      state: stateOf(c && c.state),
      detail: safeText(c && c.detail, 160),
      ms: Math.max(0, Math.min(99999, Math.round(Number(c && c.ms) || 0))),
    })).filter((c) => c.key);
    const ok = payload.ok === true;
    const blip = payload.blip === true;
    const passes = Math.max(1, Math.min(2, Math.round(Number(payload.passes) || 1)));
    const failed = cleanChecks.filter((c) => c.state === 'fail').length;
    const summary = ok ? (blip ? 'One pass failed, the next was fine: a blip' : 'All checks fine') : `${failed || cleanChecks.length || 1} failed twice in a row`;
    const entry = { at, ok, blip, passes, failed, summary };
    await store.update((next) => {
      next.outsideWatch = { at, ok, blip, passes, summary, checks: cleanChecks };
      const log = Array.isArray(next.outsideWatchLog) ? next.outsideWatchLog : [];
      log.unshift(entry);
      if (log.length > 12) log.length = 12;
      next.outsideWatchLog = log;
    });
    return json(200, { ok: true, at, report: entry, checks: cleanChecks.length });
  }

  /* The office looks at itself and says what it sees: a save that has gone
     quiet, a backup that is overdue, a trail that does not match, faults on a
     phone, space running out. It is a check the office makes about itself, and
     the separate outside watch reports in when it runs. */
  if (first === 'monitor' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can read the monitor.' });
    const db = await store.read();
    const at = new Date().toISOString();
    const now = Date.now();
    const checks = [];
    const minutes = Math.max(0, Math.round((now - (Number(startedAt) || now)) / 60000));
    checks.push({
      key: 'office',
      label: 'The office answers',
      state: 'ok',
      detail: minutes < 60 ? `This answer came back. The office has been up ${minutes} min.` : `This answer came back. The office has been up ${Math.round(minutes / 60)} h.`,
      hint: '',
    });
    const savedAt = db.updatedAt ? new Date(db.updatedAt).getTime() : 0;
    const saveHours = savedAt ? (now - savedAt) / 3600000 : Infinity;
    checks.push({
      key: 'save',
      label: 'Last save',
      state: !savedAt ? 'warn' : saveHours <= 26 ? 'ok' : saveHours <= 96 ? 'warn' : 'fail',
      detail: !savedAt ? 'The office has not been saved yet.' : saveHours < 1 ? `Saved ${Math.max(1, Math.round(saveHours * 60))} min ago.` : `Saved ${Math.round(saveHours)} h ago.`,
      hint: !savedAt || saveHours <= 26 ? '' : 'A quiet office is normal on a weekend. If people worked and nothing saved, open one screen and save it.',
    });
    /* When the newest copy was taken, from the record's own note: the monitor does
       not list the copy folder. */
    const kept = backupWhen(db);
    let newestBackup = kept.at;
    let backupCount = kept.count;
    if (!newestBackup && !backupCount && backups) {
      const list = await backups.list().catch(() => []);
      backupCount = list.length;
      for (const row of list) {
        const t = backupKeyAt(row && row.key);
        if (Number.isFinite(t) && t > newestBackup) newestBackup = t;
      }
    }
    const backupHours = newestBackup ? Math.max(0, (now - newestBackup) / 3600000) : null;
    const backupAge = backupHours === null ? '' : backupHours < 1 ? 'from this hour' : backupHours < 2 ? 'from an hour ago' : backupHours < 48 ? `from ${Math.round(backupHours)} h ago` : `from ${Math.round(backupHours / 24)} days ago`;
    checks.push({
      key: 'backup',
      label: 'Last backup',
      state: !backups ? 'warn' : !backupCount ? 'fail' : backupHours === null ? 'warn' : backupHours <= 26 ? 'ok' : backupHours <= 76 ? 'warn' : 'fail',
      detail: !backups ? 'Backups are not set up on this server.' : !backupCount ? 'No copy has been taken yet.' : backupAge ? `A copy is held ${backupAge}. ${backupCount} copies are kept.` : `${backupCount} copies are kept.`,
      hint: backupCount ? '' : 'Press Save on any screen, or Back up now on Company setup, to take the first copy.',
    });
    let trailState = 'warn';
    let trailDetail = 'The trail was not read.';
    if (rows) {
      const held = await rows.readCollection('audit').catch(() => []);
      const lines = held.filter((row) => row && row.data).map((row) => row.data);
      if (!lines.length) {
        trailState = 'warn';
        trailDetail = 'No line has been written yet.';
      } else {
        const result = await verifyAuditChain(lines).catch(() => null);
        if (result && result.firstBad) {
          trailState = 'fail';
          trailDetail = `${lines.length} lines, and line ${result.firstBad} does not match the one before it.`;
        } else {
          trailState = 'ok';
          const heldSeal = db.auditFreeze && db.auditFreeze.at ? db.auditFreeze : null;
            trailDetail = `${lines.length} lines, each matching the one before it.${heldSeal ? (heldSeal.auto === false ? ` Sealed on ${new Date(heldSeal.at).toLocaleDateString('en-CA')} by hand; ${heldSeal.lines} of them cannot change.` : ` Sealed on ${new Date(heldSeal.at).toLocaleDateString('en-CA')}, and re-sealed after every save; ${heldSeal.times || 1} seals so far.`) : ''}`;
        }
      }
    }
    checks.push({ key: 'audit', label: 'Audit trail', state: trailState, detail: trailDetail, hint: trailState === 'fail' ? 'Open the audit trail and check the line named. A changed line is the one thing this screen cannot fix for you.' : '' });
    const list = Array.isArray(db.errors) ? db.errors : [];
    const dayAgo = now - 86400000;
    const recent = list.filter((row) => row && new Date(row.at || 0).getTime() >= dayAgo);
    const times = recent.reduce((sum, row) => sum + Number(row.hits || 1), 0);
    checks.push({
      key: 'faults',
      label: 'Faults in the last day',
      state: times === 0 ? 'ok' : times <= 5 ? 'warn' : 'fail',
      detail: times === 0 ? 'No device reported a fault.' : `${times} fault${times === 1 ? '' : 's'} on ${recent.length} line${recent.length === 1 ? '' : 's'}.`,
      hint: times ? 'Open Errors to read what broke and on which screen.' : '',
    });
    const sessions = Array.isArray(db.sessions) ? db.sessions.length : 0;
    checks.push({
      key: 'devices',
      label: 'Devices signed in',
      state: sessions <= 12 ? 'ok' : 'warn',
      detail: sessions === 0 ? 'No device holds a sign-in.' : `${sessions} sign-in${sessions === 1 ? '' : 's'} on file.`,
      hint: sessions > 12 ? 'Open Access review or Privacy & account to end a sign-in that should not be there.' : '',
    });
    let bytes = 0;
    if (typeof usageSize === 'function') bytes = Number(await usageSize().catch(() => 0)) || 0;
    checks.push({
      key: 'storage',
      label: 'Space used',
      state: 'ok',
      detail: bytes ? `${(bytes / 1048576).toFixed(1)} MB held by the office.` : 'Space is counted by the host, not by this office.',
      hint: '',
    });
    const summary = { pass: checks.filter((c) => c.state === 'ok').length, warn: checks.filter((c) => c.state === 'warn').length, fail: checks.filter((c) => c.state === 'fail').length };
    const watchLast = db.outsideWatch && typeof db.outsideWatch === 'object' ? db.outsideWatch : null;
    const watchRecent = Array.isArray(db.outsideWatchLog) ? db.outsideWatchLog.slice(0, 12) : [];
    return json(200, { ok: true, at, checks, summary, watch: { last: watchLast, recent: watchRecent } });
  }

  /* What broke on a device. A screen that throws on someone's phone is written
     down and fixed, instead of living in a console nobody opens. The list is
     short on purpose: fifty lines, the same message counted, not copied. */
  if (first === 'errors') {
    if (method === 'POST') {
      const payload = await readJson(request);
      const message = safeText(payload.message, 200);
      if (!message) return json(400, { ok: false, error: 'What went wrong?' });
      const where = safeText(payload.where, 120) || 'somewhere';
      const kind = safeText(payload.kind, 20) || 'script';
      /* The line names the browser, not the whole agent string: a phone screen
         has no room for it, and the name is all a person reads anyway. */
      const rawAgent = safeText(payload.agent, 160);
      const browserName = /Edg\//i.test(rawAgent) ? 'Edge'
        : /OPR\/|Opera/i.test(rawAgent) ? 'Opera'
        : /Firefox\//i.test(rawAgent) ? 'Firefox'
        : /Chrome\//i.test(rawAgent) ? 'Chrome'
        : /Safari\//i.test(rawAgent) ? 'Safari'
        : (rawAgent ? 'Other browser' : '');
      const who = await personNow().catch(() => null);
      const at = new Date().toISOString();
      const day = at.slice(0, 10);
      let row = null;
      await store.update((next) => {
        const list = Array.isArray(next.errors) ? next.errors : (next.errors = []);
        const found = list.find((one) => one && one.message === message && one.where === where);
        if (found) {
          const before = Number(found.hits || 1);
          const prevDay = String(found.at || '').slice(0, 10);
          if (!found.firstAt) found.firstAt = found.at || at;
          /* Lines saved before the weekly summary have no day counts yet: count
             the hits already held on the day they were last seen, then add today. */
          if (!found.days || typeof found.days !== 'object' || Array.isArray(found.days)) {
            found.days = prevDay ? { [prevDay]: before } : {};
          }
          found.hits = before + 1;
          found.at = at;
          found.days[day] = Number(found.days[day] || 0) + 1;
          if (who) {
            found.who = who.email || '';
            found.role = who.role || 'signed out';
          }
          if (browserName) found.agent = browserName;
          if (kind) found.kind = kind;
          row = found;
          return;
        }
        row = {
          id: `ERR-${randomId(4)}`,
          message,
          where,
          kind,
          at,
          firstAt: at,
          hits: 1,
          days: { [day]: 1 },
          who: who ? who.email : '',
          role: who ? who.role : 'signed out',
          agent: browserName,
        };
        list.unshift(row);
        if (list.length > 50) list.length = 50;
      });
      return json(200, { ok: true, id: row.id, hits: row.hits });
    }
    if (method === 'GET') {
      const who = await personNow();
      if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can read the error list.' });
      const db = await store.read();
      const list = (Array.isArray(db.errors) ? db.errors : []).slice(0, 50);
      /* The weekly summary: the last seven days (UTC days, today last) beside
         the seven before, from the lines the office still holds. */
      const DAY = 86400000;
      const nowMs = Date.now();
      const today = new Date(nowMs);
      const todayStart = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
      const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
      const weekDays = Array.from({ length: 7 }, (_, i) => dayKey(todayStart - (6 - i) * DAY));
      const priorDays = Array.from({ length: 7 }, (_, i) => dayKey(todayStart - (13 - i) * DAY));
      const weekSet = new Set(weekDays);
      const priorSet = new Set(priorDays);
      const dayCounts = Object.fromEntries(weekDays.map((key) => [key, 0]));
      const screens = Object.create(null);
      let week = 0;
      let prior = 0;
      let weekLines = 0;
      let newLines = 0;
      let total = 0;
      for (const row of list) {
        if (!row) continue;
        const hits = Number(row.hits) || 1;
        total += hits;
        const held = row.days && typeof row.days === 'object' && !Array.isArray(row.days) ? row.days : null;
        const byDay = held || { [String(row.at || '').slice(0, 10)]: hits };
        let inWeek = 0;
        for (const [key, count] of Object.entries(byDay)) {
          const n = Number(count) || 0;
          if (!n) continue;
          if (weekSet.has(key)) {
            inWeek += n;
            dayCounts[key] += n;
          } else if (priorSet.has(key)) {
            prior += n;
          }
        }
        if (inWeek > 0) {
          week += inWeek;
          weekLines += 1;
          const screen = String(row.where || 'somewhere');
          screens[screen] = (screens[screen] || 0) + inWeek;
        }
        const firstDay = String(row.firstAt || row.at || '').slice(0, 10);
        if (weekSet.has(firstDay)) newLines += 1;
      }
      const topScreens = Object.entries(screens)
        .map(([where, hits]) => ({ where, hits }))
        .sort((a, b) => b.hits - a.hits || a.where.localeCompare(b.where))
        .slice(0, 5);
      const summary = {
        windowDays: 7,
        week,
        prior,
        delta: week - prior,
        lines: weekLines,
        newLines,
        total,
        screens: topScreens,
        days: weekDays.map((key) => ({ day: key, hits: dayCounts[key] })),
      };
      return json(200, { ok: true, errors: list, summary, at: new Date().toISOString() });
    }
  }

  /* The customers the erasure desk may work on. The office answers, because the
     desk must not work from the copy on one device: a customer added on another
     machine has to be on the list. */
  if (first === 'erase' && second === 'list' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can open the erasure desk.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll() : null;
    const ws = tables && hasRows(tables) ? assemble(db.workspace, tables) : (db.workspace || {});
    const people = listOf(ws.customers)
      .filter((c) => c && c.email && !String(c.email).includes('@tiger-striped.invalid'))
      .map((c) => ({ id: String(c.id || ''), name: String(c.name || 'Customer'), email: String(c.email).toLowerCase(), city: String(c.city || '') }))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 500);
    return json(200, { ok: true, customers: people, at: new Date().toISOString() });
  }

  /* A deletion request, before anything is erased: the office finds every record
     held about the customer and shows what will go and what will stay. This is
     the same lookup the erasure uses, so the preview is the truth. */
  if (first === 'erase' && second === 'preview' && method === 'POST') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can open a deletion request.' });
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    if (!email) return json(400, { ok: false, error: 'Which customer?' });
    const db = await store.read();
    const tables = rows ? await rows.readAll() : null;
    const ws = tables && hasRows(tables) ? assemble(db.workspace, tables) : (db.workspace || {});
    const match = findCustomerRecords(ws, email);
    if (!match.found) return json(404, { ok: false, error: 'That address is not on the customer list.' });
    const dayOf = (row, fields) => {
      for (const field of fields) {
        const value = String(row && row[field] != null ? row[field] : '').trim();
        if (value) return value.slice(0, 10);
      }
      return '';
    };
    return json(200, {
      ok: true,
      email,
      name: match.name,
      customer: {
        id: String(match.customer.id || ''),
        name: match.name,
        email,
        phone: String(match.customer.phone || ''),
        address: String(match.customer.address || ''),
        city: String(match.customer.city || ''),
      },
      counts: {
        erase: { customers: 1, jobs: match.jobs.length, documents: match.documents.length, photos: match.photos.length },
        keep: { jobs: match.jobs.length, invoices: match.invoices.length },
      },
      records: {
        jobs: match.jobs.slice(0, 100).map((job) => ({
          id: String(job.id || ''),
          status: String(job.status || ''),
          total: Number(job.total) || 0,
          date: dayOf(job, ['date', 'createdAt', 'at', 'completedAt', 'scheduledFor']),
        })),
        documents: match.documents.slice(0, 100).map((doc) => ({
          id: String(doc.id || ''),
          name: String(doc.name || doc.title || doc.kind || 'Document'),
        })),
        invoices: match.invoices.slice(0, 100).map((inv) => ({
          id: String(inv.id || ''),
          number: String(inv.number || inv.invoiceNumber || inv.id || ''),
          total: Number(inv.total || inv.amount) || 0,
          date: dayOf(inv, ['date', 'at', 'issued', 'createdAt']),
        })),
        photos: match.photos,
      },
      at: new Date().toISOString(),
    });
  }

  /* A customer asks the office to erase what is held about them. The office erases
     the person, not the money: a name, an address, a phone, a note and a photo go;
     the invoices that the tax office may ask for stay, with no name on it. The
     receipt says exactly what went and what stayed. */
  if (first === 'erase' && !second && method === 'POST') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can erase a customer.' });
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    const typed = String(payload.confirm || '').trim().toLowerCase();
    if (!email) return json(400, { ok: false, error: 'Which customer?' });
    if (typed !== email) return json(400, { ok: false, error: 'Type the customer email to confirm. Nothing was erased.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll() : null;
    const ws = tables && hasRows(tables) ? assemble(db.workspace, tables) : (db.workspace || {});
    const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
    const match = findCustomerRecords(ws, email);
    if (!match.found) return json(404, { ok: false, error: 'That address is not on the customer list.' });
    const found = match.customer;
    const emails = match.emails;
    const mine = match.jobs;
    const docIds = match.documents.map((doc) => String(doc.id || '')).filter(Boolean);
    const keySet = new Set(match.photos);
    const ref = `ERA-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomId(3).toUpperCase()}`;
    const at = new Date().toISOString();
    const jobIds = new Set(mine.map((job) => String(job.id || '')));
    const mark = (row) => scrubPhotoRefs({ ...row, customer: 'Erased customer', customerEmail: '', address: '', erasedAt: at, erasedRef: ref }, keySet)
      || { ...row, customer: 'Erased customer', customerEmail: '', address: '', erasedAt: at, erasedRef: ref };

    /* The person. */
    const rawCustomer = {
      ...found,
      name: 'Erased customer',
      email: `erased+${ref.toLowerCase()}@tiger-striped.invalid`,
      phone: '',
      address: '',
      city: '',
      company: '',
      notes: '',
      erasedAt: at,
      erasedRef: ref,
    };
    const newCustomer = scrubPhotoRefs(rawCustomer, keySet) || rawCustomer;
    /* Their jobs: the person and the place go, the work and the money stay. */
    const newJobs = mine.map((job) => {
      const kept = { ...mark(job), customerPhone: '', city: '', notes: '' };
      delete kept.photos;
      delete kept.photo;
      delete kept.customerName;
      return scrubPhotoRefs(kept, keySet) || kept;
    });
    /* Their documents go with them. An invoice stays, with no name on it. */
    const newInvoices = match.invoices.map((inv) => mark(inv));

    if (rows && tables && hasRows(tables)) {
      const versionOf = (collection, id) => {
        const row = (tables[collection] || []).find((one) => one && String(one.id) === String(id));
        return row ? Number(row.v) + 1 : 1;
      };
      /* A list that still lives in the office record must not be hidden by the one
         row this erasure writes: once a list has any row, the rows are the truth.
         Every record in the list gets its row first, so no other customer, job or
         invoice disappears from the office because of this erasure. */
      const haveRow = (collection, id) => (tables[collection] || []).some((one) => one && String(one.id) === String(id));
      for (const one of listOf(ws.customers)) {
        if (!one || !one.id || haveRow('customers', one.id)) continue;
        await rows.writeRow('customers', String(one.id), one, 1, 0).catch(() => null);
      }
      for (const one of listOf(roof.workOrders)) {
        if (!one || !one.id || haveRow('workOrders', one.id)) continue;
        await rows.writeRow('workOrders', String(one.id), one, 1, 0).catch(() => null);
      }
      for (const one of listOf(ws.invoices)) {
        if (!one || !one.id || haveRow('invoices', one.id)) continue;
        await rows.writeRow('invoices', String(one.id), one, 1, 0).catch(() => null);
      }
      for (const one of listOf(ws.documents)) {
        if (!one || !one.id || haveRow('documents', one.id)) continue;
        await rows.writeRow('documents', String(one.id), one, 1, 0).catch(() => null);
      }
      await rows.writeRow('customers', String(found.id || found.email), newCustomer, versionOf('customers', found.id), 0).catch(() => null);
      for (const job of newJobs) await rows.writeRow('workOrders', String(job.id), job, versionOf('workOrders', job.id), 0).catch(() => null);
      for (const inv of newInvoices) await rows.writeRow('invoices', String(inv.id), inv, versionOf('invoices', inv.id), 0).catch(() => null);
      for (const id of docIds) await rows.dropRow('documents', id).catch(() => null);
      /* A copy of the list can also sit in the office record from an older save.
         The row is gone; the record must not put it back. */
      if (docIds.length) {
        await store.update((next) => {
          const nextWs = next.workspace && typeof next.workspace === 'object' ? next.workspace : null;
          if (nextWs && Array.isArray(nextWs.documents)) nextWs.documents = nextWs.documents.filter((doc) => !doc || !docIds.includes(String(doc.id || '')));
          if (nextWs && nextWs.roofing && typeof nextWs.roofing === 'object' && Array.isArray(nextWs.roofing.documents)) {
            nextWs.roofing.documents = nextWs.roofing.documents.filter((doc) => !doc || !docIds.includes(String(doc.id || '')));
          }
        });
      }
    } else {
      await store.update((next) => {
        const nextWs = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        const nextRoof = nextWs.roofing && typeof nextWs.roofing === 'object' ? nextWs.roofing : (nextWs.roofing = {});
        nextWs.customers = listOf(nextWs.customers).map((c) => (c && sameEmail(c.email, email) ? newCustomer : c));
        nextRoof.workOrders = listOf(nextRoof.workOrders).map((job) => newJobs.find((one) => String(one.id) === String(job && job.id)) || job);
        nextWs.documents = listOf(nextWs.documents).filter((doc) => !doc || !docIds.includes(String(doc.id || '')));
        if (Array.isArray(nextRoof.documents)) nextRoof.documents = nextRoof.documents.filter((doc) => !doc || !docIds.includes(String(doc.id || '')));
        nextWs.invoices = listOf(nextWs.invoices).map((inv) => newInvoices.find((one) => String(one.id) === String(inv && inv.id)) || inv);
        next.rev = Number(next.rev) + 1;
        next.updatedAt = at;
        next.updatedBy = who.email;
      });
    }
    const line = {
      id: `AUD-${randomId(4)}`,
      ref: `AUD-${(Number(ws.auditSeq) || 1042) + 1}`,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'Customer details erased',
      subject: ref,
      outcome: `${newJobs.length} job${newJobs.length === 1 ? '' : 's'} · ${docIds.length} document${docIds.length === 1 ? '' : 's'} · ${match.photos.length} photo file${match.photos.length === 1 ? '' : 's'} · ${newInvoices.length} invoice${newInvoices.length === 1 ? '' : 's'} kept without a name · asked by ${who.email}`,
    };
    await writeAuditLine(line.id, line);
    /* The rows written above are the office now, and the record keeps the list of
       their ids so a read never lists the folder again. Without this the audit
       line written a moment ago is invisible: the record still lists the ids it
       knew before the erasure. */
    if (rows) {
      const live = await rows.readAll().catch(() => null);
      if (live) {
        const held = rowIndexOf(rows.versions(live));
        await store.update((next) => {
          const kept = next.rowIndex && typeof next.rowIndex === 'object' ? next.rowIndex : {};
          const together = {};
          for (const collection of rows.COLLECTIONS) {
            const ids = new Set([...(Array.isArray(kept[collection]) ? kept[collection] : []), ...(held[collection] || [])]);
            together[collection] = [...ids];
          }
          next.rowIndex = together;
        }).catch(() => null);
      }
    }
    /* The picture files go with the person: remove them from the photo store.
       Links inside the kept records were already cleared above. */
    let removedPhotos = 0;
    if (photos && typeof photos.remove === 'function') {
      for (const key of match.photos) {
        const gone = await photos.remove(key).catch(() => false);
        if (gone) removedPhotos += 1;
      }
    }
    return json(200, {
      ok: true,
      ref,
      at,
      mode: 'details',
      erased: { customers: 1, jobs: newJobs.length, documents: docIds.length, photos: removedPhotos },
      kept: { jobs: newJobs.length, invoices: newInvoices.length },
      by: who.email,
    });
  }

  /* The whole office in one file, for the owner who wants a copy, or for a
     customer who asks what is held about them. An administrator asks. The file
     holds every record the office keeps, the counts, and a note about the photo
     files, which are listed by name and size but not carried inside the file. */
  if (first === 'export' && second === 'office' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can take a copy of the office.' });
    const db = await store.read();
    const whole = rows ? assemble(db.workspace, await rows.readAll()) : db.workspace;
    const data = whole && typeof whole === 'object' ? whole : {};
    const listOf2 = (value) => (Array.isArray(value) ? value : []);
    const roof = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
    const counts = {
      customers: listOf2(data.customers).length,
      workOrders: listOf2(roof.workOrders).length,
      invoices: listOf2(data.invoices).length,
      staffAccounts: listOf2(data.staffAccounts).length,
      contractors: listOf2(roof.contractors).length,
      audit: listOf2(data.audit).length,
      documents: listOf2(data.documents).length,
      photos: 0,
    };
    let photoNote = 'Photo files are not carried inside this file.';
    if (photos && typeof photos.stats === 'function') {
      const held = await photos.stats().catch(() => null);
      if (held) {
        counts.photos = Number(held.count) || 0;
        photoNote = `Photo files are not carried inside this file. The photo store holds ${counts.photos} file${counts.photos === 1 ? '' : 's'} (${sizeText(held.used || 0)}). Ask the office for the photo files themselves.`;
      }
    }
    const body = {
      format: 'tiger-striped-office-export',
      version: 1,
      at: new Date().toISOString(),
      by: String(who.email || ''),
      office: { rev: Number(db.rev) || 0, updatedAt: db.updatedAt || null },
      counts,
      note: photoNote,
      data,
    };
    const day = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify(body, null, 2), {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-office-${day}.json"`,
        'cache-control': 'no-store',
      },
    });
  }

  /* The whole office in one zip: every record (office.json), the main lists as
     spreadsheets, the audit trail, and every photo file. Administrator only. */
  if (first === 'export' && second === 'office.zip' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can take a copy of the office.' });
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const whole = rows && tables ? assemble(db.workspace, tables) : (db.workspace && typeof db.workspace === 'object' ? db.workspace : {});
    const data = whole && typeof whole === 'object' ? whole : {};
    const photoKeys = photos && typeof photos.list === 'function' ? await photos.list().catch(() => []) : [];
    let photoBytes = 0;
    if (photos && typeof photos.stats === 'function') {
      const held = await photos.stats().catch(() => null);
      photoBytes = Number(held && held.used) || 0;
    }
    if (photoBytes > ZIP_MAX_BYTES) {
      return json(413, { ok: false, error: `The photo store holds ${sizeText(photoBytes)}, which is more than one zip file can carry (about 3.5 GB). Ask for the photos in parts.` });
    }
    const at = new Date().toISOString();
    const parts = buildOfficeExport({ data, db, who, at, photoKeys });
    const stream = officeZipStream(parts, (key) => (photos && typeof photos.get === 'function' ? photos.get(key) : null), { now: new Date(at) });
    return new Response(stream, {
      status: 200,
      headers: {
        'content-type': 'application/zip',
        'content-disposition': `attachment; filename="${parts.filename}"`,
        'cache-control': 'no-store',
      },
    });
  }

  /* One accounting export for QuickBooks Online or Xero: invoices.csv,
     payments.csv, payroll.csv and a short README in one zip. The rows come
     from the same invoices, receipts and live pay runs the books use. */
  if (first === 'export' && second === 'accounting' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can download the accounting export.' });
    const system = String(url.searchParams.get('system') || '').trim().toLowerCase();
    const from = String(url.searchParams.get('from') || '').trim();
    const to = String(url.searchParams.get('to') || '').trim();
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const whole = rows && tables ? assemble(db.workspace, tables) : (db.workspace && typeof db.workspace === 'object' ? db.workspace : {});
    const at = new Date().toISOString();
    const parts = buildAccountingExport({ workspace: whole, system, from, to, who, at });
    if (parts.error) return json(400, { ok: false, error: parts.error });
    await officeAudit(who, 'Accounting export downloaded', parts.systemLabel, `${parts.counts.invoices} invoices, ${parts.counts.payments} payments, ${parts.counts.payroll} payroll lines · ${parts.periodLabel} · ${parts.filename}`);
    return new Response(accountingZipStream(parts, { now: new Date(at) }), {
      status: 200,
      headers: {
        'content-type': 'application/zip',
        'content-disposition': `attachment; filename="${parts.filename}"`,
        'cache-control': 'no-store',
        'x-tiger-counts': JSON.stringify(parts.counts),
        'x-tiger-system': parts.system,
      },
    });
  }

  /* How long each kind of record is kept. The owner sets the days; the daily
     sweep (and the Run now button) removes records older than the rule. */
  if (first === 'retention') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can change how long records are kept.' });
    if (method === 'GET' && !second) {
      const db = await store.read();
      const tables = rows ? await rows.readAll().catch(() => null) : null;
      const whole = tables ? assemble(db.workspace, tables) : (db.workspace && typeof db.workspace === 'object' ? db.workspace : {});
      const meta = retentionMetaOf(whole);
      const photoFiles = photos && typeof photos.files === 'function' ? await photos.files().catch(() => []) : [];
      const plan = planRetention({ workspace: whole, now: Date.now(), photoFiles });
      return json(200, {
        ok: true,
        days: plan.days,
        types: RETENTION_TYPES.map(({ key, label, minimum, what, note }) => ({ key, label, minimum, what, note: note || '' })),
        counts: plan.held,
        expired: plan.counts,
        totalNow: plan.total,
        lastRunAt: meta.lastRunAt,
        lastRun: meta.lastRun,
        updatedAt: meta.updatedAt,
        updatedBy: meta.updatedBy,
      });
    }
    if (method === 'POST' && !second) {
      const payload = await readJson(request);
      const cleaned = cleanRetentionInput(payload && payload.rules !== undefined ? payload.rules : payload);
      if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
      const at = new Date().toISOString();
      await store.update((next) => {
        const held = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        const cur = held.retention && typeof held.retention === 'object' ? held.retention : {};
        held.retention = { ...cur, days: cleaned.days, updatedAt: at, updatedBy: String(who.email || 'office') };
      });
      const auditId = `AUD-RET-${randomId(4).toUpperCase()}`;
      await writeAuditLine(auditId, {
        id: auditId,
        ref: auditId,
        at,
        actor: who.name || who.email,
        actorEmail: who.email,
        actorRole: who.role,
        action: 'Retention rules changed',
        subject: 'How long records are kept',
        outcome: summarizeRetention(cleaned.days),
      });
      return json(200, { ok: true, days: cleaned.days });
    }
    if (method === 'POST' && second === 'run') {
      const done = await applyRetention({ store, rows, photos, now: Date.now(), actor: who, force: true });
      return json(200, { ok: true, ...done });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  /* Recording a vendor review belongs to the administrator: choose a service
     from the vendor list, say what the check found, and add an optional short
     note. The review is kept beside the office settings and one audit line is
     written. A save never changes customer records or bumps the office rev. */
  if (first === 'vendors' && second === 'review' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can record a vendor review.' });
    const payload = await readJson(request);
    const id = String(payload && payload.id || '').trim();
    const status = String(payload && payload.status || '').trim();
    const note = String(payload && payload.note || '').replace(/\s+/g, ' ').trim().slice(0, 240);
    const known = vendorList({});
    const vendor = known.find((one) => one.id === id);
    if (!vendor) return json(400, { ok: false, error: 'Choose a service from the vendor list.' });
    if (!VENDOR_REVIEW_STATUSES.some((one) => one.id === status)) {
      return json(400, { ok: false, error: 'Choose No change, Watch or Action needed.' });
    }
    const at = new Date().toISOString();
    const review = {
      at,
      by: String(who.name || who.email || 'Office'),
      byEmail: String(who.email || ''),
      status,
      note,
    };
    let saved = null;
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      const held = ws.vendorReviews && typeof ws.vendorReviews === 'object' && !Array.isArray(ws.vendorReviews) ? ws.vendorReviews : {};
      saved = { ...held, [id]: review };
      ws.vendorReviews = saved;
    });
    const statusLabel = (VENDOR_REVIEW_STATUSES.find((one) => one.id === status) || {}).label || status;
    const auditId = `AUD-VEN-${randomId(4).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'Vendor review recorded',
      subject: 'Vendor list',
      outcome: `${vendor.name}: ${statusLabel}${note ? ` - ${note}` : ''}`,
    };
    if (rows) await writeAuditLine(auditId, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    const vendors = vendorList(saved);
    return json(200, {
      ok: true,
      review: { ...review, id },
      version: VENDORS_VERSION,
      updated: VENDORS_UPDATED,
      statuses: VENDOR_REVIEW_STATUSES,
      allStatuses: VENDOR_STATUSES,
      summary: vendorSummary(vendors),
      vendors,
      at,
    });
  }

  /* Recording a dependency check belongs to the administrator: the open
     finding counts from a real check and an optional short note. The check is
     kept beside the office settings and one audit line is written. A save never
     changes customer records or bumps the office rev. */
  if (first === 'dependencies' && second === 'check' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can record a dependency check.' });
    const payload = await readJson(request);
    const cleaned = cleanDependencyCheck(payload);
    if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
    const at = new Date().toISOString();
    const check = {
      at,
      by: String(who.name || who.email || 'Office'),
      byEmail: String(who.email || ''),
      ...cleaned.value,
    };
    let saved = [];
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      const held = Array.isArray(ws.dependencyChecks) ? ws.dependencyChecks : [];
      saved = [check, ...held].slice(0, CHECK_LIMITS.keepChecks);
      ws.dependencyChecks = saved;
    });
    const after = dependencyPayload(saved);
    const auditId = `AUD-DEP-${randomId(4).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'Dependency check recorded',
      subject: 'Software and patch watch',
      outcome: `Critical ${check.critical}, High ${check.high}, Moderate ${check.moderate}, Low ${check.low} - ${after.latestStatus.label}${check.note ? ` - ${check.note}` : ''}`,
    };
    if (rows) await writeAuditLine(auditId, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    return json(200, {
      ok: true,
      check: { ...check, id: auditId, status: after.latestStatus },
      version: DEPENDENCIES_VERSION,
      updated: DEPENDENCIES_UPDATED,
      statuses: after.statuses,
      summary: dependencySummary(saved),
      latest: after.latest,
      latestStatus: after.latestStatus,
      checks: saved,
      at,
    });
  }

  /* The yearly PCI answer sign-off belongs to the administrator. The owner
     types their name, ticks the confirmation box and may record the date or
     reference of Stripe's attestation letter. The signature is kept beside the
     office settings, one per year, and one audit line is written. A save never
     changes customer records or bumps the office rev. */
  if (first === 'pci' && second === 'sign' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can sign the PCI answer.' });
    const payload = await readJson(request);
    const cleaned = cleanPciAttestation(payload);
    if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
    const at = new Date().toISOString();
    const record = {
      ...cleaned.value,
      at,
      by: String(who.name || who.email || 'Office'),
      byEmail: String(who.email || ''),
      byRole: String(who.role || 'admin'),
    };
    let saved = [];
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      const held = Array.isArray(ws.pciAttestations) ? ws.pciAttestations : [];
      saved = cleanPciAttestations([record, ...held.filter((one) => one && Number(one.year) !== record.year)]).slice(0, PCI_LIMITS.keepAttestations);
      ws.pciAttestations = saved;
    });
    const auditId = `AUD-PCI-${randomId(4).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'PCI answer signed',
      subject: 'PCI answer (SAQ A)',
      outcome: `Year ${record.year} · signed by ${record.signedBy}${record.letterRef ? ` · Stripe letter: ${record.letterRef}` : ' · no Stripe letter recorded'}`,
    };
    if (rows) await writeAuditLine(auditId, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    const after = pciPayload(saved);
    return json(200, {
      ok: true,
      ...after,
      attestation: { ...record, id: auditId },
      version: PCI_VERSION,
      updated: PCI_UPDATED,
      at,
    });
  }

  /* The yearly review sign-off for the GDPR and PIPEDA pack belongs to the
     administrator. The owner types their name, ticks the confirmation box and
     may record the lawyer's name or review date. The signature is kept beside
     the office settings, one per year, and one audit line is written. It never
     changes customer records or bumps the office rev. */
  if (first === 'gdpr' && second === 'sign' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can sign the GDPR and PIPEDA pack.' });
    const payload = await readJson(request);
    const cleaned = cleanGdprAttestation(payload);
    if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
    const at = new Date().toISOString();
    const record = {
      ...cleaned.value,
      at,
      by: String(who.name || who.email || 'Office'),
      byEmail: String(who.email || ''),
      byRole: String(who.role || 'admin'),
    };
    let saved = [];
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      const held = Array.isArray(ws.gdprAttestations) ? ws.gdprAttestations : [];
      saved = cleanGdprAttestations([record, ...held.filter((one) => one && Number(one.year) !== record.year)]).slice(0, GDPR_LIMITS.keepAttestations);
      ws.gdprAttestations = saved;
    });
    const auditId = `AUD-GDPR-${randomId(4).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'GDPR and PIPEDA pack signed',
      subject: 'GDPR and PIPEDA pack',
      outcome: `Year ${record.year} · signed by ${record.signedBy}${record.lawyerNote ? ` · lawyer note: ${record.lawyerNote}` : ' · no lawyer note recorded'}`,
    };
    if (rows) await writeAuditLine(auditId, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    const after = gdprPayload(saved);
    return json(200, {
      ok: true,
      ...after,
      attestation: { ...record, id: auditId },
      version: GDPR_VERSION,
      updated: GDPR_UPDATED,
      at,
    });
  }

  /* Signing one written policy belongs to the administrator. The owner types
     their name, ticks the confirmation box and may add a review note. One
     signature is kept per policy, replaced when signed again, and one audit
     line is written. It never changes customer records or bumps the office rev. */
  if (first === 'policies' && second === 'sign' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can sign a written policy.' });
    const payload = await readJson(request);
    const cleaned = cleanPolicySignoff(payload);
    if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
    const at = new Date().toISOString();
    const record = {
      ...cleaned.value,
      at,
      by: String(who.name || who.email || 'Office'),
      byEmail: String(who.email || ''),
      byRole: String(who.role || 'admin'),
    };
    let saved = {};
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      const held = cleanPolicySignoffs(ws.policySignoffs);
      saved = cleanPolicySignoffs({ ...held, [record.policyId]: record });
      ws.policySignoffs = saved;
    });
    const policy = policyById(record.policyId);
    const auditId = `AUD-POL-${randomId(4).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'Policy signed',
      subject: policy ? policy.title : 'Written policies',
      outcome: `Year ${record.year} · signed by ${record.signedBy}${record.note ? ` · note: ${record.note}` : ''}`,
    };
    if (rows) await writeAuditLine(auditId, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    const after = policiesPayload(saved, hipaaRecordOf(await store.read()));
    return json(200, {
      ok: true,
      ...after,
      signature: { ...record, id: auditId },
      version: POLICIES_VERSION,
      updated: POLICIES_UPDATED,
      at,
    });
  }

  /* Recording the HIPAA decision belongs to the administrator. Only the
     decision that the office holds no health information is accepted; holding
     health information needs a HIPAA-ready host first. One audit line is written
     and the office rev is not changed. */
  if (first === 'policies' && second === 'hipaa' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can record the HIPAA decision.' });
    const payload = await readJson(request);
    const cleaned = cleanHipaaDecision(payload);
    if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
    const at = new Date().toISOString();
    const record = {
      ...cleaned.value,
      at,
      by: String(who.name || who.email || 'Office'),
      byEmail: String(who.email || ''),
      byRole: String(who.role || 'admin'),
    };
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      ws.hipaaDecision = record;
    });
    const auditId = `AUD-HIP-${randomId(4).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: 'HIPAA decision recorded',
      subject: 'HIPAA decision',
      outcome: `No health information held · no HIPAA business associate agreement · recorded by ${record.signedBy}${record.note ? ` · note: ${record.note}` : ''}`,
    };
    if (rows) await writeAuditLine(auditId, line).catch(() => null);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    const fresh = await store.read();
    const after = policiesPayload(policySignoffsOf(fresh), cleanHipaaRecord(record));
    return json(200, {
      ok: true,
      ...after,
      decision: { ...record, id: auditId },
      version: POLICIES_VERSION,
      updated: POLICIES_UPDATED,
      at,
    });
  }

  /* The office switch: everyone must use two-factor. An administrator sets it,
     and the setting is written into the office record so every copy of the app
     reads the same answer. */
  if (first === 'security') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can change the office security.' });
    if (method === 'GET') {
      const db = await store.read();
      const held = (db.workspace && db.workspace.security) || {};
      const hours = Number(held.sessionHours);
      const devices = Number(held.maxDevices);
      return json(200, {
        ok: true,
        requireTwoFactor: Boolean(held.requireTwoFactor),
        sessionHours: Number.isFinite(hours) && hours >= 1 ? Math.min(24, Math.round(hours)) : 12,
        maxDevices: Number.isFinite(devices) && devices >= 1 ? Math.min(10, Math.round(devices)) : 5,
        adminAllowlist: adminAllowlistOf(db.workspace),
        yourIp: adTrackIp(request),
        at: held.at || '',
        by: held.by || '',
      });
    }
    if (method === 'POST') {
      const payload = await readJson(request);
      const updates = {};
      if (payload.requireTwoFactor !== undefined) updates.requireTwoFactor = payload.requireTwoFactor === true;
      if (payload.sessionHours !== undefined) {
        const hours = Number(payload.sessionHours);
        if (!Number.isInteger(hours) || hours < 1 || hours > 24) {
          return json(400, { ok: false, error: 'Choose a session length from 1 to 24 whole hours.' });
        }
        updates.sessionHours = hours;
      }
      if (payload.maxDevices !== undefined) {
        const devices = Number(payload.maxDevices);
        if (!Number.isInteger(devices) || devices < 1 || devices > 10) {
          return json(400, { ok: false, error: 'Choose a device limit from 1 to 10 devices.' });
        }
        updates.maxDevices = devices;
      }
      /* Administrator networks. An empty list turns the rule off. A list that
         leaves out the caller's own address needs an explicit confirmation, so a
         slip of the keyboard does not lock the owner out by accident. */
      if (payload.adminAllowlist !== undefined) {
        const cleaned = cleanAllowlist(payload.adminAllowlist);
        if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
        if (cleaned.list.length && !ipInList(adTrackIp(request), cleaned.list) && payload.confirmLockout !== true) {
          return json(400, {
            ok: false,
            code: 'lockout_confirm',
            error: `Your current address (${adTrackIp(request)}) is not on this list. Add it, or tick the confirmation to save anyway.`,
          });
        }
        updates.adminAllowlist = cleaned.list;
      }
      let result = { requireTwoFactor: false, sessionHours: 12, maxDevices: 5, adminAllowlist: [] };
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        const held = ws.security && typeof ws.security === 'object' ? ws.security : {};
        const sec = { ...held, ...updates, at: new Date().toISOString(), by: String(who.email || '') };
        if (!Number.isInteger(Number(sec.sessionHours)) || Number(sec.sessionHours) < 1) sec.sessionHours = 12;
        if (!Number.isInteger(Number(sec.maxDevices)) || Number(sec.maxDevices) < 1) sec.maxDevices = 5;
        ws.security = sec;
        result = {
          requireTwoFactor: Boolean(sec.requireTwoFactor),
          sessionHours: Number(sec.sessionHours),
          maxDevices: Number(sec.maxDevices),
          adminAllowlist: adminAllowlistOf(ws),
        };
      });
      /* A change to the administrator network list goes into the audit trail
         from the office side, so the record does not depend on the screen. */
      if (updates.adminAllowlist !== undefined) {
        const atLine = new Date().toISOString();
        const auditId = `AUD-NET-${Date.now().toString(36).toUpperCase()}-${randomId(3).toUpperCase()}`;
        const line = {
          id: auditId,
          ref: auditId,
          at: atLine,
          actor: who.name || who.email,
          actorEmail: who.email,
          actorRole: who.role,
          action: 'Administrator network list changed',
          subject: 'Office security',
          outcome: result.adminAllowlist.length ? `Administrator access allowed from ${result.adminAllowlist.join(', ')}` : 'Off: administrators may sign in from any network',
        };
        if (rows) await writeAuditLine(auditId, line).catch(() => null);
        else await store.update((next) => {
          const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
          if (!Array.isArray(ws.audit)) ws.audit = [];
          ws.audit.unshift(line);
        }).catch(() => null);
      }
      return json(200, { ok: true, ...result });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  /* A small read-only counter for the owner: how many accounts are on file and
     how many devices hold an open sign-in right now. It adds nothing. */
  if (first === 'owner' && second === 'counts' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can read the owner counter.' });
    const db = await store.read();
    const active = await activeSignIns(db, sessions);
    const users = Object.values(db.users || {}).filter((user) => user && user.email);
    const ssoOn = ssoPublicOf(ssoConfigOf(db)).enabled;
    return json(200, {
      ok: true,
      at: new Date().toISOString(),
      accounts: users.length,
      canSignIn: users.filter((user) => (Boolean(user.hash) || ssoOn) && !user.removed && !user.scimDisabled).length,
      devicesSignedIn: active.devices,
      accountsSignedIn: active.accounts,
    });
  }

  /* The access review: everyone who can sign in, as the office holds them. Only
     the office knows who has a password, who turned two-factor on and who was
     removed, so the list is built here and read by an administrator. It writes
     nothing: a review is a reading, and the screen records that it was taken. */
  if (first === 'access' && second === 'review' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can take the access review.' });
    const db = await store.read();
    const ssoOn = ssoPublicOf(ssoConfigOf(db)).enabled;
    const active = await activeSignIns(db, sessions);
    const people = Object.values(db.users || {})
      .filter((user) => user && user.email)
      .map((user) => {
        const email = String(user.email || '').toLowerCase();
        return {
          name: user.name || '',
          email,
          role: user.role || '',
          roleName: user.roleName || '',
          status: user.removed || user.scimDisabled ? 'removed' : (user.status || 'active'),
          canSignIn: (Boolean(user.hash) || ssoOn) && !user.removed && !user.scimDisabled,
          twoFactor: Boolean(user.totpOn && user.totpSecret),
          mustChange: Boolean(user.mustChange),
          created: user.created || '',
          devices: active.byEmail.get(email) || 0,
        };
      })
      .sort((a, b) => {
        const rank = (p) => (p.role === 'admin' ? 0 : p.role === 'sales' ? 1 : p.role === 'customer' ? 3 : 2);
        return rank(a) - rank(b) || a.email.localeCompare(b.email);
      });
    return json(200, {
      ok: true,
      at: new Date().toISOString(),
      /* Whether the two-factor keys on this office are sealed. The owner can see
         it here, so the security page does not have to guess. */
      sealed: Boolean(auth.sealed),
      people,
      totals: {
        accounts: people.length,
        canSignIn: people.filter((p) => p.canSignIn).length,
        admins: people.filter((p) => p.canSignIn && p.role === 'admin').length,
        noTwoFactor: people.filter((p) => p.canSignIn && !p.twoFactor).length,
        devicesSignedIn: active.devices,
        accountsSignedIn: active.accounts,
      },
    });
  }

  /* The whole trail in one file, for an auditor: every line the office holds,
     oldest first, in a form a spreadsheet reads. An administrator asks. The
     lines older than the two-year rule sit in office files of their own, and
     they come first, so one file holds the whole history. */
  if (first === 'audit' && second === 'trail' && method === 'GET') {
    const who = await personNow();
    if (!who || who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can take the audit file.' });
    await noteAuditRead(who, 'Trail exported', 'Whole trail CSV taken', 'export').catch(() => null);
    const db = await store.read();
    const whole = rows ? assemble(db.workspace, await rows.readAll()) : db.workspace;
    const live = Array.isArray(whole && whole.audit) ? whole.audit : [];
    const archive = rows && typeof rows.listExports === 'function'
      ? (await rows.listExports().catch(() => [])).sort()
      : [];
    const older = [];
    for (const name of archive) {
      const text = await rows.readExport(name).catch(() => '');
      if (!text) continue;
      /* Each office file carries its own header line; only the first is kept. */
      older.push(...String(text).split('\n').filter((line) => line.trim() && !/^"?reference"?/i.test(line)));
    }
    const cell = (value) => {
      const text = value === undefined || value === null ? '' : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const head = 'reference,at,actor,actor_email,actor_role,action,subject,outcome';
    const lines = live.map((line) => [line.ref, line.at, line.actor, line.actorEmail, line.actorRole, line.action, line.subject, line.outcome].map(cell).join(','));
    const body = [head, ...older, ...lines].join('\n');
    const day = new Date().toISOString().slice(0, 10);
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="tiger-striped-audit-${day}.csv"`,
        'cache-control': 'no-store',
      },
    });
  }

  if (first === 'auth' && second === 'code' && method === 'POST') {
    const payload = await readJson(request);
    const address = lower(payload.email);
    const channel = payload.channel === 'text' ? 'text' : 'email';
    if (!address) return json(400, { ok: false, error: 'Enter the email on the account.' });
    const db = await store.read();
    const isOwner = address === auth.ownerEmail;
    const known = db.users[address];
    if (!isOwner && (!known || known.removed)) {
      /* Do not reveal whether an email has an account. The answer looks the same
         as a code being sent, but nothing goes out for an unknown address. */
      return json(200, {
        ok: true,
        channel,
        delivery: {
          channel: channel === 'text' ? 'text' : 'email',
          sent: true,
          mode: 'queued',
          sentTo: channel === 'text' ? 'that number' : 'that address',
        },
        expiresInMin: 10,
      });
    }
    const phone = String(payload.phone || known?.phone || '').trim();
    if (channel === 'text' && !phone) {
      return json(400, { ok: false, error: 'Add the mobile number the text should go to.' });
    }
    /* Resend's shared test sender only reaches the inbox on the Resend account
       itself. Saying so here keeps a seat from seeing a raw provider refusal;
       the office's own mailbox (SMTP) has no such limit. */
    const sender = String(email.address || '');
    if (channel === 'email' && email.mode() === 'resend' && /resend\.dev/i.test(sender) && address !== lower(auth.ownerEmail)) {
      return json(503, {
        ok: false,
        channel: 'email',
        error: 'This site still sends through the shared Resend test sender, which only reaches the office owner\'s inbox. Ask the office to verify the company domain at resend.com/domains, or connect the office mailbox, then ask for a code again.',
      });
    }
    const recent = db.codes?.[address];
    if (recent?.at && Date.now() - Date.parse(recent.at) < 20_000) {
      return json(429, { ok: false, error: 'A code went out a moment ago. Wait 20 seconds before asking for another.' });
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const salt = randomId(16);
    const hash = await hashPassword(code, salt);
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    await store.update((next) => {
      next.codes = next.codes && typeof next.codes === 'object' ? next.codes : {};
      next.codes[address] = { hash, salt, channel, phone: channel === 'text' ? phone : '', at: new Date().toISOString(), expiresAt, tries: 0 };
    });
    let delivery;
    try {
      if (channel === 'email') {
        await email.send({
          to: address,
          subject: 'Your Tiger Striped password code',
          text: `Your Tiger Striped code is ${code}. It lasts ten minutes and works once. If you did not ask for it, someone has your email address: do not share the code, and tell the office.`,
        });
        delivery = { channel: 'email', sent: true, mode: email.mode(), sentTo: address };
      } else {
        delivery = await (sms ? sms.send({ to: phone, text: `Tiger Striped: your password code is ${code}. It lasts ten minutes and works once.` }) : { ok: false, channel: 'text', configured: false, error: 'Text messages are not set up on this site yet. Choose email, or ask the office to connect a texting provider.' });
        if (!delivery.ok) return json(delivery.configured === false ? 503 : 502, { ok: false, channel: 'text', error: delivery.error || 'The text could not be sent.' });
        const tail = phone.replace(/\D/g, '').slice(-4);
        delivery = { channel: 'text', sent: true, mode: delivery.mode || 'twilio', sentTo: tail ? `the number ending ${tail}` : 'your phone', ...(delivery.quotaRemaining != null ? { quotaRemaining: delivery.quotaRemaining } : {}) };
      }
    } catch (err) {
      return json(502, { ok: false, channel, error: String(err?.message || err) || 'The code could not be sent.' });
    }
    return json(200, { ok: true, channel, delivery, expiresInMin: 10 });
  }

  /* A code is good for one password change and then it is gone. Five wrong
     tries burn it, so a six-digit code cannot be guessed at leisure. */
  const verifyLoginCode = async (email, code) => {
    const clean = String(code || '').replace(/[\s-]/g, '');
    if (!clean) return false;
    const db = await store.read();
    const record = (db.codes || {})[email];
    if (!record?.hash) return false;
    if (Date.parse(record.expiresAt) < Date.now()) {
      await store.update((next) => { if (next.codes) delete next.codes[email]; });
      return false;
    }
    const attempt = await hashPassword(clean, record.salt);
    if (attempt !== record.hash) {
      await store.update((next) => {
        const held = next.codes?.[email];
        if (!held) return;
        held.tries = Number(held.tries || 0) + 1;
        if (held.tries >= 5) delete next.codes[email];
      });
      return false;
    }
    await store.update((next) => { if (next.codes) delete next.codes[email]; });
    return true;
  };

  if (first === 'login' && !second && method === 'POST') {
    const payload = await readJson(request);
    const db = await store.read();
    const email = String(payload.email || '').trim().toLowerCase();
    /* An account that has had five wrong passwords in a quarter of an hour rests
       for a quarter of an hour before another try is checked. */
    const restMinutes = email ? lockMinutesLeft(db, email) : 0;
    if (restMinutes) {
      return json(429, {
        ok: false,
        error: `Too many wrong passwords. Try again in ${restMinutes} minute${restMinutes === 1 ? '' : 's'}, or ask the owner to reset the password.`,
      });
    }
    // The owner address is the administrator account. It is created as an
    // administrator the first time it signs in, and an older record of it saved
    // as an ordinary account is promoted rather than refused.
    const isOwner = Boolean(email) && email === auth.ownerEmail;
    let known = db.users[email];
    let who = null;
    // A removed sign-in stays removed: sign-in does not silently re-create it.
    // If the address is back on the staff list, the office has put the person
    // back, so the tombstone is cleared and a fresh account may be created.
    if (known?.removed && !isOwner) {
      const listed = Array.isArray(db.workspace?.staffAccounts) && db.workspace.staffAccounts.some((a) => String(a?.email || '').toLowerCase() === email);
      if (!listed) return json(403, { ok: false, error: 'That sign-in was removed by the office. Ask them to add you back.' });
      await auth.clearRemoved(email);
      known = void 0;
    }
    if (known?.hash) {
      who = await auth.verifyPassword(payload.email, payload.password);
      if (!who) return wrongPassword(store, email);
      if (isOwner && who.role !== 'admin') {
        who = await auth.upsertUser({ email, name: who.name, role: 'admin', status: 'hired' });
      }
    } else if (known && !isOwner) {
      // A record with no password of its own cannot be signed into by typing one.
      return wrongPassword(store, email);
    } else if (isOwner) {
      /* The owner account is never created by typing a password at the ordinary
         sign-in box. It is created through the reset code, so knowing the owner
         email alone is not enough to become the administrator. */
      return json(401, { ok: false, error: 'That password does not match this address. Use the administrator reset code to set a password.' });
    } else {
      /* A first sign-in may create an account only for somebody the office has
         hired from an application it read. A name that is already on the sales,
         partner or crew roster is a working account whose password the office
         issued: typing a new password here never claims that seat. The role
         comes from the hired application, never from the browser. */
      const candidate = staffCandidate(db, email);
      const application = listOf(db.applications).find((a) => a && sameEmail(a.email, email));
      const invited = application && application.status === 'hired' && application.hiredAt;
      if (!candidate || !invited) {
        // A wrong address is counted like a wrong password, so guessing addresses
        // is slowed the same way.
        return wrongPassword(store, email);
      }
      who = await auth.upsertUser({
        email,
        name: candidate.name || payload.name,
        password: payload.password,
        role: candidate.role,
        status: candidate.status,
        company: payload.company,
      });
    }
    if (who && who.role === 'contractor' && !staffCandidate(db, email) && (payload.kind === 'customer' || customerRecord(db.workspace, email))) {
      who = await auth.upsertUser({ email, name: who.name, role: 'customer', status: 'active' });
      const loginTables = rows ? await rows.readAll().catch(() => null) : null;
      const madeCustomer = {
        id: safeId('', 'C'),
        name: safeText(who.name, 90) || email,
        email,
        phone: safeText(payload.phone, 40),
        address: safeText(payload.address, 160),
        city: safeText(payload.city, 60) || 'Calgary',
        since: String(new Date().getFullYear()),
        remote: true,
      };
      if (loginTables && (loginTables.customers || []).length) {
        const whole = assemble(db.workspace, loginTables);
        const list = listOf(whole.customers);
        if (!list.some((c) => c && sameEmail(c.email, email))) {
          const created = { ...madeCustomer, id: safeId('', 'C') };
          whole.customers = [created, ...list];
          await rows.writeRow('customers', String(created.id), created, 1, 0).catch(() => null);
          await store.update((next) => {
            next.workspace = split(whole).rest;
            next.rowIndex = null;
            next.rowCounts = null;
            next.rev = Number(next.rev) + 1;
            next.updatedAt = new Date().toISOString();
            next.updatedBy = email;
          });
        }
      } else {
        await store.update((next) => {
          const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
          ws.customers = listOf(ws.customers);
          if (!ws.customers.some((c) => c && sameEmail(c.email, email))) {
            ws.customers.unshift(madeCustomer);
            next.rev = Number(next.rev) + 1;
            next.updatedAt = new Date().toISOString();
            next.updatedBy = email;
          }
        });
      }
    }
    /* An administrator may sign in only from an allowed network while the list
       is on. Other roles are never stopped by this rule. */
    if (who && adminIpBlocked(db.workspace, adTrackIp(request), who)) {
      return json(403, { ok: false, ipBlocked: true, error: ADMIN_IP_MESSAGE });
    }
    /* An account with two-factor on stops here until the six-digit code arrives,
       so a stolen password alone is not enough. */
    const account = email ? db.users[email] : null;
    if (who && account && account.totpOn && account.totpSecret) {
      const pending = randomId(18);
      await store.update((next) => {
        next.pendingLogins = next.pendingLogins && typeof next.pendingLogins === 'object' ? next.pendingLogins : {};
        const now = Date.now();
        for (const [key, row] of Object.entries(next.pendingLogins)) {
          if (!row || Number(row.exp) < now) delete next.pendingLogins[key];
        }
        next.pendingLogins[pending] = { email, exp: now + PENDING_LOGIN_MS };
      });
      return json(200, { ok: true, twoFactor: true, pending });
    }
    await clearWrongPasswords(store, email);
    const started = await auth.startSession(who);
    /* An office that requires two-factor tells the app at sign-in, so the wall is
       up before the first screen is drawn. */
    const needsTwoFactor = who.role !== 'customer' && !who.twoFactor && (await officeNeedsTwoFactor());
    return json(200, { ok: true, person: who, application: null, ...(needsTwoFactor ? { twoFactorRequired: true } : {}) }, [auth.sessionCookie(started.sid, started.maxAge)]);
  }

  /* The second step of a sign-in: the six-digit code from the authenticator app,
     or one of the one-time codes kept for a lost phone. */
  if (first === 'login' && second === '2fa' && method === 'POST') {
    const payload = await readJson(request);
    const db = await store.read();
    const pending = String(payload.pending || '');
    const row = db.pendingLogins && typeof db.pendingLogins === 'object' ? db.pendingLogins[pending] : null;
    if (!row || !row.email || Number(row.exp) < Date.now()) {
      return json(401, { ok: false, error: 'That sign-in ran out. Type your password again.', twoFactor: false });
    }
    const email = String(row.email).toLowerCase();
    const restMinutes = lockMinutesLeft(db, email);
    if (restMinutes) {
      return json(429, { ok: false, error: `Too many wrong codes. Try again in ${restMinutes} minute${restMinutes === 1 ? '' : 's'}.` });
    }
    const user = db.users[email];
    if (!user || !user.totpSecret) return json(401, { ok: false, error: 'That sign-in ran out. Type your password again.', twoFactor: false });
    const opened = await auth.open(user.totpSecret);
    if (!opened) return json(401, { ok: false, error: 'That sign-in ran out. Type your password again.', twoFactor: false });
    /* A secret set up before the server held a key is plain text. Once the code
       is checked, seal it in place so the old readable copy does not stay. */
    if (auth.sealed && !String(user.totpSecret).startsWith('enc:v1:')) {
      const resealed = await auth.seal(opened);
      if (resealed && resealed.startsWith('enc:v1:')) {
        await store.update((next) => {
          const record = next.users[email];
          if (record && record.totpSecret === user.totpSecret) record.totpSecret = resealed;
        });
      }
    }
    let good = await verifyTotp(opened, payload.code);
    if (!good) {
      const hash = await hashRecoveryCode(payload.code);
      const list = Array.isArray(user.recovery) ? user.recovery : [];
      if (list.includes(hash)) {
        good = true;
        await store.update((next) => {
          const record = next.users[email];
          if (record) record.recovery = (record.recovery || []).filter((one) => one !== hash);
        });
      }
    }
    if (!good) return wrongPassword(store, email);
    await store.update((next) => {
      if (next.pendingLogins) delete next.pendingLogins[pending];
    });
    await clearWrongPasswords(store, email);
    const person = auth.person(user);
    if (adminIpBlocked(db.workspace, adTrackIp(request), person)) {
      return json(403, { ok: false, ipBlocked: true, error: ADMIN_IP_MESSAGE });
    }
    const started = await auth.startSession(person);
    return json(200, { ok: true, person, application: null }, [auth.sessionCookie(started.sid, started.maxAge)]);
  }

  /* Quiet renewal: a browser that is in use keeps its session without asking for
     the password again. */
  if (first === 'session' && second === 'renew' && method === 'POST') {
    const kept = await auth.renewSession(cookies);
    if (!kept || !kept.ok) return json(401, { ok: false, error: 'That session ended. Sign in again.' }, auth.clearCookies());
    const current = typeof auth.currentPerson === 'function' ? await auth.currentPerson(cookies).catch(() => null) : null;
    if (current && current.role === 'admin') {
      const renewDb = await store.read().catch(() => null);
      if (renewDb && adminIpBlocked(renewDb.workspace, adTrackIp(request), current)) {
        return json(403, { ok: false, ipBlocked: true, error: ADMIN_IP_MESSAGE }, auth.clearCookies());
      }
    }
    return json(200, { ok: true }, [auth.sessionCookie(cookies.get('tsf_sid'), kept.maxAge)]);
  }

  /* Two-factor for the owner and the administrators. The office turns it on from
     its own screen: the secret is shown once, then every sign-in needs a code. */
  if (first === '2fa') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in again to change two-factor.' });
    /* Anyone who can sign in may turn two-factor on: an office that requires it
       needs every person to be able to set it up, not only the administrators. */
    if (second === 'off' && (await officeNeedsTwoFactor())) {
      return json(403, { ok: false, error: 'Your office requires two-factor, so it cannot be turned off here. Ask the owner to change the office rule first.' });
    }
    const email = String(who.email).toLowerCase();
    if (second === 'start' && method === 'POST') {
      const secret = newTotpSecret();
      const kept = await auth.seal(secret);
      await store.update((next) => {
        const user = next.users[email];
        if (user) user.totpPending = kept;
      });
      return json(200, { ok: true, secret, url: otpauthUrl({ secret, email }) });
    }
    if (second === 'confirm' && method === 'POST') {
      const payload = await readJson(request);
      const db = await store.read();
      const user = db.users[email];
      const secret = user && user.totpPending ? await auth.open(user.totpPending) : '';
      if (!secret) return json(400, { ok: false, error: 'Start again from the two-factor card.' });
      if (!(await verifyTotp(secret, payload.code))) {
        return json(401, { ok: false, error: 'That code is not right. Try the number your app shows now.' });
      }
      const codes = newRecoveryCodes(10);
      const hashes = [];
      for (const code of codes) hashes.push(await hashRecoveryCode(code));
      const sealedSecret = await auth.seal(secret);
      await store.update((next) => {
        const record = next.users[email];
        if (!record) return;
        record.totpSecret = sealedSecret;
        record.totpOn = new Date().toISOString();
        record.recovery = hashes;
        delete record.totpPending;
      });
      return json(200, { ok: true, codes });
    }
    if (second === 'off' && method === 'POST') {
      const payload = await readJson(request);
      const db = await store.read();
      const user = db.users[email];
      if (!user) return json(400, { ok: false, error: 'That account is not on this office.' });
      const password = String(payload.password || '');
      if (!password || !(await auth.verifyPassword(email, password))) return wrongPassword(store, email);
      await store.update((next) => {
        const record = next.users[email];
        if (!record) return;
        delete record.totpSecret;
        delete record.totpOn;
        delete record.totpPending;
        delete record.recovery;
      });
      return json(200, { ok: true });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  if (first === 'signup' && method === 'POST') {
    const payload = await readJson(request);
    const email = lower(payload.email);
    if (!email || !payload.password) return json(400, { ok: false, error: 'An email address and a password are needed.' });
    if (String(payload.password).length < 8) return json(400, { ok: false, error: 'Use at least 8 characters for the password.' });
    const db = await store.read();
    if (email === auth.ownerEmail || db.users[email]) {
      return json(409, { ok: false, error: 'An account with that email already exists. Sign in instead.' });
    }
    /* Signing up is always a customer account. The browser cannot ask for a role. */
    const who = await auth.upsertUser({
      name: payload.name,
      email,
      password: payload.password,
      company: payload.company,
      address: payload.address,
      city: payload.city,
      phone: payload.phone,
      role: 'customer',
      status: 'active',
    });
    /* The account and the customer file arrive together, so a customer who
       signs in on a new device always has their own record to open. */
    const newCustomerRecord = () => ({
      id: safeId('', 'C'),
      name: safeText(payload.name, 90) || email,
      email,
      phone: safeText(payload.phone, 40),
      address: safeText(payload.address, 160),
      city: safeText(payload.city, 60) || 'Calgary',
      since: String(new Date().getFullYear()),
      reviewTextOptIn: payload.reviewTextOptIn === true,
      remote: true,
    });
    /* Once the customer list lives in rows, the rows are the office's copy.
       Read the whole office first, so a customer the office already holds is
       found by email, and put a new sign-up (with its review text opt-in)
       into the customer row straight away. */
    const signupTables = rows ? await rows.readAll().catch(() => null) : null;
    if (signupTables && (signupTables.customers || []).length) {
      const whole = assemble(db.workspace, signupTables);
      const list = listOf(whole.customers);
      const existing = list.find((c) => c && sameEmail(c.email, email));
      let createdCustomer = null;
      let updatedCustomer = null;
      if (existing) {
        if (payload.reviewTextOptIn === true && existing.reviewTextOptIn !== true) {
          existing.reviewTextOptIn = true;
          updatedCustomer = existing;
        }
      } else {
        createdCustomer = newCustomerRecord();
        list.unshift(createdCustomer);
      }
      whole.customers = list;
      if (createdCustomer) {
        await rows.writeRow('customers', String(createdCustomer.id), createdCustomer, 1, 0).catch(() => null);
      } else if (updatedCustomer) {
        const row = (signupTables.customers || []).find((r) => r && String(r.id) === String(updatedCustomer.id));
        if (row) await rows.writeRow('customers', String(updatedCustomer.id), updatedCustomer, Number(row.v) + 1, 0).catch(() => null);
      }
      await store.update((next) => {
        next.workspace = split(whole).rest;
        /* The row ids and counts are rebuilt on the next read, so the office
           sees a sign-up whose row was not in the old id list straight away. */
        next.rowIndex = null;
        next.rowCounts = null;
        next.rev = Number(next.rev) + 1;
        next.updatedAt = new Date().toISOString();
        next.updatedBy = email;
      });
    } else {
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        ws.customers = listOf(ws.customers);
        const existing = ws.customers.find((c) => c && sameEmail(c.email, email));
        if (existing) {
          if (payload.reviewTextOptIn === true) existing.reviewTextOptIn = true;
        } else {
          ws.customers.unshift(newCustomerRecord());
        }
        next.rev = Number(next.rev) + 1;
        next.updatedAt = new Date().toISOString();
        next.updatedBy = email;
      });
    }
    const started = await auth.startSession(who);
    return json(201, { ok: true, person: who, application: null }, [auth.sessionCookie(started.sid, started.maxAge)]);
  }

  if (first === 'logout' && method === 'POST') {
    await auth.endSession(cookies.get('tsf_sid'));
    return json(200, { ok: true }, auth.clearCookies());
  }

  // Self-service reset with a one-time code sent to the person by text or email.
  // It sets a new password on an account that already exists, for any of the four
  // portals: the owner, a sales associate, a partner or a customer. There is no
  // shared code anyone could reuse. It never changes a role or creates a seat.
  /* Creating or replacing the owner account needs the site's private owner
     setup token, a site setting no page can read. The address must be this
     site's own owner address, a new password ends every older owner session,
     and a wrong token changes nothing. */
  if (first === 'owner' && second === 'setup' && method === 'POST') {
    const payload = await readJson(request);
    const token = String(ownerSetupToken || '').trim();
    if (!token) return json(503, { ok: false, error: 'Owner setup is not switched on for this site.' });
    const given = String(payload.code || '').trim();
    if (!given || given.length !== token.length) return json(403, { ok: false, error: 'That setup code is not right.' });
    let apart = 0;
    for (let i = 0; i < token.length; i += 1) apart |= given.charCodeAt(i) ^ token.charCodeAt(i);
    if (apart !== 0) return json(403, { ok: false, error: 'That setup code is not right.' });
    const email = lower(payload.email);
    if (!email || email !== auth.ownerEmail) {
      return json(400, { ok: false, error: "Use this site's owner address. No other address can become the owner." });
    }
    const password = String(payload.password || '');
    if (password.length < 12) return json(400, { ok: false, error: 'Use at least 12 characters for the owner password.' });
    const name = String(payload.name || '').trim().slice(0, 90) || 'Owner';
    const setupDb = await store.read().catch(() => null);
    if (adminIpBlocked(setupDb && setupDb.workspace, adTrackIp(request), { role: 'admin' })) {
      return json(403, { ok: false, ipBlocked: true, error: ADMIN_IP_MESSAGE });
    }
    const who = await auth.upsertUser({ email, name, password, role: 'admin', status: 'hired' });
    await auth.removeSessions(email);
    const started = await auth.startSession(who);
    return json(200, { ok: true, person: who, application: null }, [auth.sessionCookie(started.sid, started.maxAge)]);
  }

  if (first === 'password' && second === 'reset' && method === 'POST') {
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    if (!email) return json(400, { ok: false, error: 'Enter the email address on the account.' });
    const clean = (value) => String(value || '').replace(/[\s-]/g, '').toLowerCase();
    const sentCode = await verifyLoginCode(email, payload.code);
    if (!sentCode) {
      return json(401, { ok: false, error: 'That code is not right, or it has expired. Send a fresh code and use it within ten minutes.' });
    }
    const nextPassword = String(payload.newPassword || '');
    if (nextPassword.length < 8) return json(400, { ok: false, error: 'Use at least 8 characters.' });
    const db = await store.read();
    const isOwner = email === auth.ownerEmail;
    const known = db.users[email];
    if (!isOwner && !known) return json(404, { ok: false, error: 'No account uses that email address.' });
    if (!isOwner && known?.removed) {
      return json(403, { ok: false, error: 'That sign-in was removed by the office. Ask them to add you back.' });
    }
    const targetRole = isOwner ? 'admin' : (known.role || 'customer');
    if (adminIpBlocked(db.workspace, adTrackIp(request), { role: targetRole })) {
      return json(403, { ok: false, ipBlocked: true, error: ADMIN_IP_MESSAGE });
    }
    const who = await auth.upsertUser({
      email,
      name: isOwner ? (payload.name || known?.name || 'Owner') : (known.name || email),
      password: nextPassword,
      role: isOwner ? 'admin' : (known.role || 'customer'),
      status: isOwner ? 'hired' : (known.status || 'active'),
      company: known?.company,
    });
    const started = await auth.startSession(who);
    return json(200, { ok: true, person: who }, [auth.sessionCookie(started.sid, started.maxAge)]);
  }

  if (first === 'password' && method === 'POST') {
    const payload = await readJson(request);
    const who = await signedIn();
    if (!who) return json(401, { ok: false, error: 'Sign in first.' });
    const db = await store.read();
    const known = db.users[who.email];
    if (known?.hash && !(await auth.verifyPassword(who.email, payload.currentPassword))) {
      return json(400, { ok: false, error: 'The current password is not right.' });
    }
    /* A new password always needs the code that was just sent, so a stolen
       session alone cannot lock the owner out of their own account. */
    const sentCode = await verifyLoginCode(who.email, payload.code);
    if (!sentCode) {
      return json(400, { ok: false, error: 'Enter the code sent to you. Ask for a text or an email code first.' });
    }
    if (String(payload.newPassword || '').length < 8) return json(400, { ok: false, error: 'Use at least 8 characters.' });
    const next = await auth.upsertUser({ email: who.email, name: who.name, password: payload.newPassword, role: who.role });
    return json(200, { ok: true, person: next });
  }

  // Removing a staff sign-in. The owner account is never removable, nobody
  // removes themselves, and only an administrator can do it at all.
  if (first === 'team' && second === 'remove' && method === 'POST') {
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    if (!email) return json(400, { ok: false, error: 'An email address is needed.' });
    if (email === auth.ownerEmail) return json(400, { ok: false, error: 'The owner account cannot be removed.' });
    const who = await signedIn();
    if (!who) return json(401, { ok: false, error: 'Sign in first.' });
    if (who.role !== 'admin') {
      /* A partner boss removes only the worker sign-in they hired. */
      if (who.role !== 'contractor') return json(403, { ok: false, error: 'Only an administrator or the worker\u2019s partner boss can remove a worker sign-in.' });
      const db = await store.read();
      const tables = rows ? await rows.readAll().catch(() => null) : null;
      const ws = tables && hasRows(tables) ? assemble(db.workspace, tables) : (db.workspace && typeof db.workspace === 'object' ? db.workspace : {});
      const bossId = contractorIdFor(ws, who);
      const acct = listOf(ws.staffAccounts).find((a) => a && sameEmail(a.email, email));
      if (!bossId || !acct || acct.role !== 'worker' || String(acct.refId || '') !== bossId) {
        return json(403, { ok: false, error: 'Only the worker\u2019s partner boss can remove this worker sign-in.' });
      }
    }
    if (String(who.email || '').toLowerCase() === email) {
      return json(400, { ok: false, error: 'You cannot remove your own sign-in.' });
    }
    const out = await auth.deleteUser(email, who.email || 'office');
    if (!out) return json(500, { ok: false, error: 'The sign-in could not be removed.' });
    /* A removed worker leaves the office staff list too, so the next hire can
       reuse the address and the boss list stays truthful. */
    await store.update((next) => {
      const list = next.workspace && Array.isArray(next.workspace.staffAccounts) ? next.workspace.staffAccounts : null;
      if (list) next.workspace.staffAccounts = list.filter((a) => !(a && a.role === 'worker' && sameEmail(a.email, email)));
    }).catch(() => null);
    /* A sign-in that is gone holds no screen role: the table would otherwise
       show a name nobody can sign in as. */
    if (rows) {
      await store.update((next) => {
        const people = next.workspace && next.workspace.permissions && next.workspace.permissions.people;
        if (people && typeof people === 'object' && people[email]) delete people[email];
      }).catch(() => null);
    }
    return json(200, { ok: true, removed: out.removed, sessions: out.sessions });
  }

  /* Named screen roles, kept by the office. An administrator makes, changes or
     deletes a role here; the office uses the table when it answers a person who
     holds one. A normal office save from anyone else cannot change the table. */
  if (first === 'roles') {
    const who = await signedIn();
    if (!who) return json(401, { ok: false, error: 'Sign in first.' });
    if (who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can change the screen roles.' });
    const db = await store.read();
    const ws0 = db.workspace && typeof db.workspace === 'object' ? db.workspace : {};
    const table = roleTableOf(ws0);
    if (method === 'GET') return json(200, { ok: true, roles: table, people: peopleOf(ws0) });
    if (method === 'POST' && second === 'delete') {
      const payload = await readJson(request);
      const name = String(payload.name || '').trim();
      if (!name || !table[name]) return json(404, { ok: false, error: 'That role is no longer on file.' });
      const heldHere = peopleOf(ws0);
      const holders = [...new Set([
        ...Object.keys(heldHere).filter((email) => heldHere[email] === name),
        ...Object.keys(db.users || {}).filter((email) => db.users[email] && !db.users[email].removed && String(db.users[email].roleName || '') === name),
      ])];
      if (holders.length) return json(400, { ok: false, error: `Somebody still holds this role: ${holders.join(', ')}. Take it away first.` });
      const at = new Date().toISOString();
      const auditId = `AUD-ROLE-${Date.now().toString(36).toUpperCase()}`;
      const line = { id: auditId, ref: auditId, at, actor: who.name || who.email, actorEmail: who.email, actorRole: who.role, action: 'Screen role deleted', subject: name, outcome: 'no screens' };
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        ws.permissions = ws.permissions && typeof ws.permissions === 'object' ? ws.permissions : {};
        ws.permissions.roles = ws.permissions.roles && typeof ws.permissions.roles === 'object' ? ws.permissions.roles : {};
        delete ws.permissions.roles[name];
      });
      if (rows) await writeAuditLine(auditId, line).catch(() => null);
      else await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        if (!Array.isArray(ws.audit)) ws.audit = [];
        ws.audit.unshift(line);
      }).catch(() => null);
      const after = await store.read();
      return json(200, { ok: true, roles: roleTableOf(after.workspace) });
    }
    if (method === 'POST') {
      const payload = await readJson(request);
      const cleaned = cleanRoleInput(payload);
      if (!cleaned.ok) return json(400, { ok: false, error: cleaned.error });
      const role = cleaned.role;
      const original = String(payload.original || '').trim();
      if (original && !table[original]) return json(400, { ok: false, error: 'That role is no longer on file.' });
      if (table[role.label] && role.label !== original) return json(409, { ok: false, error: 'A role with that name is already on file. Open it and edit it instead.' });
      const renamed = Boolean(original) && original !== role.label;
      const at = new Date().toISOString();
      const auditId = `AUD-ROLE-${Date.now().toString(36).toUpperCase()}`;
      const line = {
        id: auditId, ref: auditId, at, actor: who.name || who.email, actorEmail: who.email, actorRole: who.role,
        action: original ? 'Screen role changed' : 'Screen role made',
        subject: role.label,
        outcome: `${role.screens.length} screens \u00B7 base ${role.base}`,
      };
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        ws.permissions = ws.permissions && typeof ws.permissions === 'object' ? ws.permissions : {};
        ws.permissions.roles = ws.permissions.roles && typeof ws.permissions.roles === 'object' ? ws.permissions.roles : {};
        if (renamed) {
          ws.permissions.roles[role.label] = { ...(ws.permissions.roles[original] || {}) };
          delete ws.permissions.roles[original];
          const people = ws.permissions.people && typeof ws.permissions.people === 'object' ? ws.permissions.people : null;
          if (people) Object.keys(people).forEach((email) => { if (people[email] === original) people[email] = role.label; });
        }
        ws.permissions.roles[role.label] = { label: role.label, base: role.base, screens: role.screens, at };
      });
      if (rows) await writeAuditLine(auditId, line).catch(() => null);
      else await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        if (!Array.isArray(ws.audit)) ws.audit = [];
        ws.audit.unshift(line);
      }).catch(() => null);
      if (renamed) {
        for (const [email, user] of Object.entries(db.users || {})) {
          if (user && !user.removed && String(user.roleName || '') === original) {
            await auth.upsertUser({ email, name: user.name, role: user.role, roleName: role.label, status: user.status }).catch(() => null);
          }
        }
      }
      const after = await store.read();
      return json(200, { ok: true, roles: roleTableOf(after.workspace), role });
    }
    return json(405, { ok: false, error: 'That role action is not one the office knows.' });
  }

  /* A screen role for one person. The owner or an administrator gives a named
     list of screens to one sign-in. The base role still decides what that person
     can do; the list decides which screens they open. */
  if (first === 'team' && second === 'role' && method === 'POST') {
    const who = await signedIn();
    if (!who) return json(401, { ok: false, error: 'Sign in first.' });
    if (who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can give out a screen role.' });
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    const wanted = String(payload.roleName || '').trim();
    if (!email) return json(400, { ok: false, error: 'An email address is needed.' });
    if (email === auth.ownerEmail) return json(400, { ok: false, error: 'The owner account keeps every screen.' });
    const db = await store.read();
    const table = db.workspace && db.workspace.permissions && db.workspace.permissions.roles && typeof db.workspace.permissions.roles === 'object' ? db.workspace.permissions.roles : {};
    const role = wanted ? table[wanted] : null;
    if (wanted && !role) return json(400, { ok: false, error: 'That screen role is not on the office record. Save the role first.' });
    const held = db.users[email];
    if (!held) return json(404, { ok: false, error: 'That person has no sign-in on file.' });
    const fixed = ['admin', 'sales', 'contractor', 'worker', 'customer'];
    const base = role && fixed.includes(role.base) ? role.base : held.role;
    if (held.role === 'admin' && base !== 'admin') {
      return json(400, { ok: false, error: 'Remove administrator access first, then give the screen role.' });
    }
    const changed = await auth.upsertUser({ email, name: held.name, role: base, roleName: wanted, status: held.status });
    /* An access change goes into the sealed trail, with the person who made it. */
    const at = new Date().toISOString();
    const auditId = `AUD-ROLE-${Date.now().toString(36).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: wanted ? 'Screen role given' : 'Screen role removed',
      subject: email,
      outcome: wanted ? `${wanted} \u00B7 base ${base}` : `back to the whole ${base} view`,
    };
    if (rows) await writeAuditLine(auditId, line);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    /* The table on the office record says who holds which role. The app keeps
       its own copy, but the server writes it too, so a name is never on the
       table without a sign-in behind it, or missing from it after a change made
       anywhere. */
    if (rows) {
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        ws.permissions = ws.permissions && typeof ws.permissions === 'object' ? ws.permissions : {};
        const people = ws.permissions.people && typeof ws.permissions.people === 'object' ? ws.permissions.people : (ws.permissions.people = {});
        if (wanted) people[email] = wanted;
        else delete people[email];
      }).catch(() => null);
    }
    return json(200, { ok: true, person: changed });
  }

  /* Administrator access for an existing sign-in. Promotion makes the account
     an administrator; removing admin access restores its ordinary staff role.
     The owner account always keeps administrator access. */
  if (first === 'team' && second === 'admin' && method === 'POST') {
    const who = await signedIn();
    if (!who) return json(401, { ok: false, error: 'Sign in first.' });
    if (who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can change administrator access.' });
    const payload = await readJson(request);
    const email = String(payload.email || '').trim().toLowerCase();
    const role = String(payload.role || '').trim().toLowerCase();
    if (!email) return json(400, { ok: false, error: 'An email address is needed.' });
    if (email === auth.ownerEmail) return json(400, { ok: false, error: 'The owner account always keeps administrator access.' });
    if (!['admin', 'sales', 'contractor', 'worker'].includes(role)) {
      return json(400, { ok: false, error: 'Choose admin, sales, contractor or worker access.' });
    }
    if (String(who.email || '').toLowerCase() === email && role !== 'admin') {
      return json(400, { ok: false, error: 'You cannot remove your own administrator access.' });
    }
    const db = await store.read();
    const held = db.users[email];
    if (!held || held.removed) return json(404, { ok: false, error: 'That person has no sign-in on file.' });
    const changed = await auth.upsertUser({ email, name: held.name, role, roleName: held.roleName || '', status: held.status });
    const at = new Date().toISOString();
    const auditId = `AUD-ADMIN-${Date.now().toString(36).toUpperCase()}`;
    const line = {
      id: auditId,
      ref: auditId,
      at,
      actor: who.name || who.email,
      actorEmail: who.email,
      actorRole: who.role,
      action: role === 'admin' ? 'Administrator appointed' : 'Administrator removed',
      subject: email,
      outcome: role === 'admin' ? 'administrator access given' : `back to ${role} access`,
    };
    if (rows) await writeAuditLine(auditId, line);
    else await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(line);
    }).catch(() => null);
    return json(200, { ok: true, person: changed });
  }

  if (first === 'staff' && second === 'login' && method === 'POST') {
    const caller = await signedIn();
    if (!caller || caller.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can add a staff sign-in.' });
    const payload = await readJson(request);
    if (!payload.email) return json(400, { ok: false, error: 'An email address is needed.' });
    const who = await auth.upsertUser({ email: payload.email, name: payload.name, password: payload.password || 'TigerStripe!2026', role: payload.role || 'sales', status: 'hired' });
    const staffDb = await store.read().catch(() => null);
    if (adminIpBlocked(staffDb && staffDb.workspace, adTrackIp(request), who)) {
      return json(403, { ok: false, ipBlocked: true, error: ADMIN_IP_MESSAGE });
    }
    const started = await auth.startSession(who);
    return json(200, { ok: true, staff: who }, [auth.sessionCookie(started.sid, started.maxAge)]);
  }

  if (first === 'apply' && method === 'POST') {
    const payload = await readJson(request);
    const application = { ...payload, id: `APP-${Date.now().toString(36).toUpperCase()}`, status: 'in_review', at: new Date().toISOString() };
    await store.update((db) => {
      db.applications.unshift(application);
    });
    return json(201, { ok: true, application });
  }

  if (first === 'applications') {
    const caller = await signedIn();
    if (!caller || !['admin', 'sales'].includes(caller.role)) return json(403, { ok: false, error: 'The office handles applications.' });
    if (!second) {
      if (method !== 'GET') return json(405, { ok: false, error: 'not-allowed' });
      const db = await store.read();
      return json(200, { ok: true, applications: db.applications });
    }
    if (third === 'hire' && method === 'POST') {
      const hired = await store.update((db) => {
        const found = db.applications.find((a) => a.id === second);
        if (!found) return null;
        found.status = 'hired';
        found.hiredAt = new Date().toISOString();
        return found;
      });
      if (!hired) return json(404, { ok: false, error: 'That application is not here.' });
      return json(200, { ok: true, application: hired });
    }
  }

  const isWorkingStaff = (who) => Boolean(who) && who.role !== 'customer' && ['hired', 'active'].includes(who.status || 'active');

  /* Per-record undo: list the last changed records and put one record back to
     how it was before its latest change, without rolling the office back. Only
     an administrator sees or runs it. Audit lines, payroll runs and payroll
     people are never in the list. */
  if (first === 'undo') {
    const caller = await signedIn();
    if (!caller) return json(401, { ok: false, error: 'Sign in to undo a record change.' });
    if (caller.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can undo a record change.' });
    if (!rows) return json(503, { ok: false, error: 'Row history is not set up on this server.' });
    if (method === 'GET' && second === 'recent') {
      const db = await store.read();
      const entries = (Array.isArray(db.undoLog) ? db.undoLog : [])
        .filter((one) => one && one.key && one.collection && one.id)
        .slice()
        .reverse()
        .map((one) => ({
          key: String(one.key),
          collection: String(one.collection),
          id: String(one.id),
          kind: String(one.kind || 'changed'),
          title: undoTitleOf(one.collection),
          label: String(one.label || one.id),
          fields: Array.isArray(one.fields) ? one.fields.map(String) : [],
          at: String(one.at || ''),
          by: String(one.by || ''),
          rev: Number(one.rev) || 0,
        }));
      return json(200, { ok: true, entries, at: new Date().toISOString() });
    }
    if (method === 'POST' && second === 'run') {
      const payload = await readJson(request);
      const key = String(payload.key || '').trim();
      if (!key) return json(400, { ok: false, error: 'Which change should be undone?' });
      const db = await store.read();
      const list = Array.isArray(db.undoLog) ? db.undoLog : [];
      const entry = list.find((one) => one && String(one.key) === key);
      if (!entry) return json(404, { ok: false, error: 'That change is not in the undo list. It may already be undone, or a restore cleared the list.' });
      const collection = String(entry.collection || '');
      const id = String(entry.id || '');
      if (!rows.COLLECTIONS.includes(collection) || collection === 'audit' || collection === 'payrollRuns' || collection === 'payrollEmployees') {
        return json(400, { ok: false, error: 'That kind of record cannot be undone here.' });
      }
      const current = await rows.readRow(collection, id).catch(() => null);
      const currentHash = current ? rowHash(current.data) : null;
      const expected = entry.afterHash || null;
      if (currentHash !== expected) {
        return json(409, { ok: false, error: 'That record changed again after this change. Undo the newer change first.' });
      }
      const before = entry.before && typeof entry.before === 'object' ? entry.before : null;
      const kind = String(entry.kind || 'changed');
      const oldTables = await rows.readAll();
      const orderOf = (table) => {
        const at = (oldTables[table] || []).findIndex((row) => row && String(row.id) === id);
        return at >= 0 ? at : (oldTables[table] || []).length;
      };
      if (kind === 'created' || (!before && current)) {
        await rows.dropRow(collection, id);
      } else if (before) {
        const nextV = current ? Number(current.v) + 1 : 1;
        await rows.writeRow(collection, id, before, nextV, orderOf(collection));
      } else {
        return json(400, { ok: false, error: 'That change holds no earlier value to put back.' });
      }
      const at = new Date().toISOString();
      const ref = `AUD-${randomId(4)}`;
      const what = kind === 'created' ? 'Removed a record that change added' : kind === 'deleted' ? 'Restored the deleted record' : `Restored the record to before change ${Number(entry.rev) || 0}${(entry.fields || []).length ? ` (${(entry.fields || []).join(', ')})` : ''}`;
      await writeAuditLine(ref, {
        id: ref,
        ref: `AUD-${(Number(db.workspace && db.workspace.auditSeq) || 1042) + 1}`,
        at,
        actor: caller.name || caller.email,
        actorEmail: caller.email,
        actorRole: caller.role,
        action: 'Record change undone',
        subject: `${undoTitleOf(collection)} · ${entry.label || id}`,
        outcome: `${what} · one record only · by ${caller.email}`,
      });
      const live = await rows.readAll();
      const counts = rowCounts(rows.versions(live));
      const index = rowIndexOf(rows.versions(live));
      const postFields = [
        ['customers', 'customerPosts', customerNamesOf], ['roofingContractors', 'contractorPosts', contractorNamesOf],
        ['messengerThreads', 'threadPosts', threadNamesOf], ['roofingReviews', 'reviewPosts', reviewNamesOf],
        ['documents', 'documentPosts', documentNamesOf], ['alerts', 'alertPosts', alertNamesOf],
        ['invoices', 'invoicePosts', invoiceNamesOf], ['payrollRuns', 'payRunPosts', payRunNamesOf],
        ['payrollEmployees', 'employeePosts', employeeNamesOf], ['roofingEstimates', 'estimatePosts', estimateNamesOf],
        ['workOrders', 'jobPosts', jobNamesOf], ['roofingQuotes', 'quotePosts', quoteNamesOf],
        ['purchaseOrders', 'poPosts', poNamesOf], ['escrows', 'escrowPosts', escrowNamesOf],
      ];
      await store.update((next) => {
        next.undoLog = (Array.isArray(next.undoLog) ? next.undoLog : []).filter((one) => one && String(one.key) !== key);
        next.rowCounts = counts;
        next.rowIndex = index;
        next.rowLog = [];
        for (const [table, field, fn] of postFields) next[field] = Object.fromEntries(fn(live[table] || []));
        next.rev = Number(next.rev) + 1;
        next.updatedAt = at;
        next.updatedBy = caller.email || 'office';
      });
      return json(200, {
        ok: true,
        undone: { key, collection, id, kind, title: undoTitleOf(collection), label: String(entry.label || id) },
        at,
      });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  /* Backups of the office record: listed and restored by the owner only. A
     restore puts the customers, jobs, invoices and books back to that copy and
     leaves every sign-in alone, so nobody is locked out by a rollback. */
  if (first === 'backups') {
    const caller = await signedIn();
    if (!caller) return json(401, { ok: false, error: 'Sign in to open the backups.' });
    if (caller.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can open the backups.' });
    if (!backups) return json(503, { ok: false, error: 'Backups are not set up on this server.' });
    if (method === 'GET' && !second) {
      const db = await store.read();
      return json(200, { ok: true, backups: await backups.list(), drill: db.backupDrill || null, offsite: offsiteStatusPublic(offsiteEnv, db.offsiteBackup || null) });
    }
    if (method === 'GET' && second === 'offsite') {
      const db = await store.read();
      return json(200, { ok: true, offsite: offsiteStatusPublic(offsiteEnv, db.offsiteBackup || null) });
    }
    if (method === 'POST' && second === 'offsite' && third === 'restore') {
      if (!offsiteConfig(offsiteEnv).configured) {
        return json(503, { ok: false, error: 'Off-site backup is not connected yet.' });
      }
      let fetched;
      try {
        fetched = await downloadLatestOffsiteBackup({ env: offsiteEnv });
      } catch (err) {
        return json(502, { ok: false, error: String(err && err.message || 'The off-site copy could not be read.') });
      }
      const doc = fetched.doc;
      const parts = split(doc.workspace);
      const rev = Number((await store.read()).rev) + 1;
      let restoredCounts = null;
      let restoredIndex = null;
      if (rows) {
        await rows.replaceAll(parts.tables);
        const restored = await rows.readAll();
        restoredCounts = rowCounts(rows.versions(restored));
        restoredIndex = rowIndexOf(rows.versions(restored));
      }
      await store.update((next) => {
        next.workspace = parts.rest;
        if (restoredCounts) next.rowCounts = restoredCounts;
        if (restoredIndex) next.rowIndex = restoredIndex;
        next.rowLog = [];
        next.undoLog = [];
        if (Array.isArray(doc.applications)) next.applications = doc.applications;
        next.rev = rev;
        next.updatedAt = new Date().toISOString();
        next.updatedBy = caller.email || 'office';
        next.offsiteBackup = { ...(next.offsiteBackup || {}), lastRestore: { at: new Date().toISOString(), key: fetched.key } };
      });
      return json(200, { ok: true, restored: fetched.key, backupKey: fetched.backupKey || '' });
    }
    if (method === 'POST' && second === 'offsite' && !third) {
      const result = await copyOffsiteNow({ env: offsiteEnv, store, rows, backups });
      if (!result.configured) return json(503, { ok: false, error: result.error, offsite: result.offsite });
      if (!result.ok) return json(502, { ok: false, error: result.error, offsite: result.offsite });
      return json(200, { ok: true, offsite: result.offsite });
    }
    if (method === 'GET' && second === 'drill') {
      const db = await store.read();
      return json(200, { ok: true, drill: db.backupDrill || null });
    }
    /* A restore drill, run by the owner: take a fresh backup, read it back,
       rebuild it into a test copy in memory and check the copy against the live
       record. The live rows and office record are never replaced. The time it
       took and the counts come back, are stored on the office record for the
       Backups card, and are written into the audit trail. */
    if (method === 'POST' && second === 'drill') {
      const started = Date.now();
      const db = await store.read();
      const tables = rows ? await rows.readAll().catch(() => null) : null;
      const moved = hasRows(tables);
      const liveWs = moved ? assemble(db.workspace, tables) : (db.workspace || {});
      const copySource = { ...db, workspace: liveWs };
      delete copySource.partnerBooks;
      const copy = await backups.snapshot(copySource, { force: true });
      if (!copy || !copy.key) return json(503, { ok: false, error: 'The backup could not be taken, so the restore drill did not run.' });
      const writeLine = async (action, subject, outcome) => {
        const line = {
          id: `AUD-${randomId(4)}`,
          ref: `AUD-${(Number(liveWs && liveWs.auditSeq) || 1042) + 1}`,
          at: new Date().toISOString(),
          actor: caller.name || caller.email,
          actorEmail: caller.email,
          actorRole: caller.role,
          action,
          subject,
          outcome,
        };
        await writeAuditLine(line.id, line);
      };
      const doc = await backups.read(copy.key);
      if (!doc || !doc.workspace || typeof doc.workspace !== 'object') {
        const ms = Math.max(0, Date.now() - started);
        const at = new Date().toISOString();
        const drill = { at, ms, key: copy.key, passed: false, why: 'The copy could not be read back.', liveUntouched: true };
        await store.update((next) => { next.backupDrill = drill; }).catch(() => null);
        await writeLine('Restore drill failed', copy.key, `The copy could not be read back · ${ms} ms · live data untouched`);
        return json(500, { ok: false, error: drill.why, drill });
      }
      const parts = split(doc.workspace);
      const testWs = assemble(parts.rest, parts.tables);
      const plain = (value) => JSON.parse(JSON.stringify(value === undefined ? null : value));
      const stableText = (value) => {
        if (Array.isArray(value)) return `[${value.map((one) => stableText(one)).join(',')}]`;
        if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableText(value[key])}`).join(',')}}`;
        return JSON.stringify(value);
      };
      const summary = (ws) => {
        const roof = ws && ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : {};
        const list = (value) => (Array.isArray(value) ? value.length : 0);
        const documents = Array.isArray(ws && ws.documents) ? ws.documents : (Array.isArray(roof.documents) ? roof.documents : []);
        return {
          customers: list(ws && ws.customers),
          jobs: list(roof.workOrders),
          invoices: list(ws && ws.invoices),
          documents: documents.length,
          staff: list(ws && ws.staff),
        };
      };
      const liveCounts = summary(liveWs);
      const testCounts = summary(testWs);
      /* The backup holds the live record exactly, and rebuilding it from its
         rows gives the same counts. Both must be true for the drill to pass. */
      const sourceMatches = stableText(plain(doc.workspace)) === stableText(plain(liveWs));
      const countsMatch = Object.keys(liveCounts).every((key) => liveCounts[key] === testCounts[key]);
      const passed = sourceMatches && countsMatch;
      const ms = Math.max(0, Date.now() - started);
      const at = new Date().toISOString();
      const drill = { at, ms, key: copy.key, passed, sourceMatches, countsMatch, counts: testCounts, liveUntouched: true };
      await store.update((next) => {
        next.backupAt = copy.at;
        next.backupCount = Number(copy.count) || 0;
        next.backupHour = String(copy.key || '');
        next.backupDrill = drill;
      }).catch(() => null);
      await writeLine(
        passed ? 'Restore drill passed' : 'Restore drill failed',
        copy.key,
        `${passed ? 'Restored' : 'Could not fully restore'} copy ${copy.key} into a test copy in ${ms} ms · ${testCounts.customers} customers · ${testCounts.jobs} jobs · ${testCounts.invoices} invoices · ${testCounts.documents} documents · counts ${countsMatch ? 'match' : 'do not match'} · live data untouched`,
      );
      return json(200, { ok: true, drill });
    }
    if (method === 'POST' && second === 'now') {
      const db = await store.read();
      /* A copy on demand is the whole office, the rows included, so restoring it
         brings the jobs and customers back with everything else. */
      const tables = rows ? await rows.readAll().catch(() => null) : null;
      const moved = hasRows(tables);
      /* Partner books are each partner's own book, kept apart from Tiger Striped's
         office books, so an office backup copy leaves them out. A restore never
         touches doc.partnerBooks either. */
      const copySource = moved ? { ...db, workspace: assemble(db.workspace, tables) } : { ...db };
      delete copySource.partnerBooks;
      const copy = await backups.snapshot(copySource, { force: true });
      /* The office records when its newest copy was taken and how many it keeps,
         so the status and monitor pages can say so without listing the folder. */
      if (copy && copy.at) {
        await store.update((next) => {
          next.backupAt = copy.at;
          next.backupCount = Number(copy.count) || 0;
          next.backupHour = String(copy.key || '');
        }).catch(() => null);
      }
      return json(200, { ok: true, key: copy && copy.key ? copy.key : null });
    }
    if (method === 'POST' && second === 'restore') {
      const payload = await readJson(request);
      const doc = await backups.read(payload.key);
      if (!doc || !doc.workspace || typeof doc.workspace !== 'object') {
        return json(400, { ok: false, error: 'That backup cannot be read.' });
      }
      const parts = split(doc.workspace);
      const rev = Number((await store.read()).rev) + 1;
      let restoredCounts = null;
      let restoredIndex = null;
      if (rows) {
        await rows.replaceAll(parts.tables);
        const restored = await rows.readAll();
        restoredCounts = rowCounts(rows.versions(restored));
        restoredIndex = rowIndexOf(rows.versions(restored));
      }
      await store.update((next) => {
        next.workspace = parts.rest;
        /* Partner books stay as they are: they are not part of an office backup. */
        if (restoredCounts) next.rowCounts = restoredCounts;
        if (restoredIndex) next.rowIndex = restoredIndex;
        /* A restore rewrites every row, so the change history starts again. */
        next.rowLog = [];
        next.undoLog = [];
        if (Array.isArray(doc.applications)) next.applications = doc.applications;
        next.rev = rev;
        next.updatedAt = new Date().toISOString();
        next.updatedBy = caller.email || 'office';
      });
      return json(200, { ok: true, restored: String(payload.key || '') });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  /* Payroll is worked out by the office, never on the phone: the 2026 CPP, EI
     and tax rules live in shared/payroll.js. The owner only. */
  if (first === 'payroll' && method === 'POST') {
    const caller = await personNow();
    if (!caller) return json(401, { ok: false, error: 'Sign in to run payroll.' });
    if (caller.role !== 'admin') return json(403, { ok: false, error: 'Only the owner can run payroll.' });
    const payload = await readJson(request);
    /* The papers — the T4s, the PD7A, the register, the pack and the checklist —
       are worked out from the office's own people and pay runs, never from the
       page the phone holds. A phone reads one page, so a paper built from it
       would be short. The draft run and the correction still come from the
       phone, because they are the work in hand. */
    const officePay = async () => {
      if (!rows || typeof rows.readCollection !== 'function') return null;
      try {
        const people = (await rows.readCollection('payrollEmployees')).map((row) => row.data).filter((one) => one && one.id);
        const saved = (await rows.readCollection('payrollRuns')).map((row) => row.data).filter((one) => one && one.id);
        if (!people.length && !saved.length) return null;
        return { people, saved };
      } catch {
        return null;
      }
    };
    const office = await officePay();
    const employees = office && office.people.length ? office.people.slice(0, 4000) : listOf(payload.employees).slice(0, 2000);
    const runs = office && office.saved.length ? office.saved.slice(0, 4000) : listOf(payload.runs).slice(0, 2000);
    if (payload.action === 'run') {
      try {
        const run = payRun({
          employees,
          from: safeText(payload.from, 20),
          to: safeText(payload.to, 20),
          payDate: safeText(payload.payDate, 20),
          periods: Number(payload.periods) || 24,
          priorRuns: runs,
        });
        return json(200, { ok: true, run });
      } catch (err) {
        return json(400, { ok: false, error: String(err?.message || err || 'That pay run could not be worked out.') });
      }
    }
    if (payload.action === 'rerun') {
      const given = payload.run && typeof payload.run === 'object' ? payload.run : null;
      if (!given || !given.id) return json(400, { ok: false, error: 'That pay run is not one the office can work out again.' });
      let run = null;
      try {
        run = rerun({
          run: given,
          employees,
          priorRuns: runs,
          hours: payload.hours && typeof payload.hours === 'object' ? payload.hours : {},
          onlyIds: listOf(payload.onlyIds).map((id) => String(id)).slice(0, 2000),
        });
      } catch (err) {
        return json(400, { ok: false, error: String(err?.message || err || 'That pay run could not be worked out again.') });
      }
      if (!run) return json(400, { ok: false, error: 'That pay run is not one the office can work out again.' });
      return json(200, { ok: true, run });
    }
    if (payload.action === 'checklist') {
      return json(200, { ok: true, ...filingChecklist({ year: Number(payload.year) || new Date().getFullYear(), employees, runs, employer: payload.employer || {}, ticks: payload.ticks && typeof payload.ticks === 'object' ? payload.ticks : {} }) });
    }
    if (payload.action === 'pack') {
      return json(200, { ok: true, ...reviewPack({ year: Number(payload.year) || new Date().getFullYear(), employees, runs, employer: payload.employer || {} }) });
    }
    if (payload.action === 'register') {
      return json(200, { ok: true, register: register({ year: Number(payload.year) || new Date().getFullYear(), runs }) });
    }
    if (payload.action === 't4') {
      return json(200, { ok: true, ...t4s({ year: Number(payload.year) || new Date().getFullYear(), employees, runs }) });
    }
    if (payload.action === 'pd7a') {
      return json(200, { ok: true, ...pd7a({ month: safeText(payload.month, 7), runs, employer: payload.employer || {} }) });
    }
    return json(400, { ok: false, error: 'That payroll step is not one the office knows.' });
  }

  /* One page of customers, jobs or invoices, so a phone opening the office
     asks for a page at a time instead of every record in one answer. */
  if (first === 'rows' && method === 'GET') {
    const caller = await personNow();
    if (!caller) return json(401, { ok: false, error: 'Sign in to read the office.' });
    if (!isWorkingStaff(caller)) return json(403, { ok: false, error: 'Only the office can page the records.' });
    if (caller.via !== 'sso' && !caller.twoFactor && (await officeNeedsTwoFactor())) {
      return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to open the office.' });
    }
    if (caller.role !== 'admin' && caller.role !== 'sales') {
      return json(403, { ok: false, error: 'Only the office can page the records.' });
    }
    if (caller.role === 'sales' && ['payrollRuns', 'payrollEmployees'].includes(String(url.searchParams.get('collection') || ''))) {
      return json(403, { ok: false, error: 'That list belongs to the office.' });
    }
    /* A named screen role narrows the paged lists too. */
    if (!screenRowAllowed(roleOf((await store.read().catch(() => null))?.workspace, caller), url.searchParams.get('collection'))) {
      return json(403, { ok: false, error: 'That list belongs to a screen this role does not open.' });
    }
    if (!rows) return json(200, { ok: true, rows: [], next: null });
    const salesOnly = caller.role === 'sales';
    const SALES_ROW_BLOCKED = ['payrollRuns', 'payrollEmployees'];
    const rowsDb = salesOnly ? await store.read().catch(() => null) : null;
    const salesId = salesOnly && rowsDb ? salesIdFor(rowsDb.workspace, caller) : '';
    const rowForCaller = (collection, row) => {
      if (!row || typeof row !== 'object') return row;
      if (salesOnly && SALES_ROW_BLOCKED.includes(collection)) return null;
      if (salesOnly && collection === 'messengerThreads') return row.partyType === 'sales' && String(row.partyId || '') === salesId ? row : null;
      if (salesOnly && collection === 'alerts') return salesAlertVisible(row, caller, salesId) ? row : null;
      if (salesOnly && collection === 'roofingContractors') {
        const out = { ...row };
        for (const key of PARTNER_PAY_FIELDS) delete out[key];
        return out;
      }
      if (salesOnly && collection === 'workOrders') {
        const out = { ...row };
        for (const key of JOB_PARTNER_PAY_FIELDS) delete out[key];
        return out;
      }
      if (salesOnly && collection === 'documents') return SALES_HIDDEN_DOC(row) ? null : row;
      if (salesOnly && collection === 'audit' && PARTNER_TRAIL_HIDDEN.test(`${row.action || ''} ${row.outcome || ''}`)) return null;
      return row;
    };
    const TRAIL_HIDDEN = /contractor paid|contractor payment|holdback|payout|partner subcontractor agreement|payment receipt|job profit recorded|auction awarded|partner funds|receipt logged/i;
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit')) || 200));
    /* What the person typed. A term narrows a page to the records that hold it;
       the database looks for it, so the matches are read and the rest of the
       list is not. */
    const term = String(url.searchParams.get('q') || '').trim().slice(0, 80);
    const holds = (row, needle) => {
      if (!needle) return true;
      try {
        return JSON.stringify(row || {}).toLowerCase().includes(needle.toLowerCase());
      } catch (err) {
        return false;
      }
    };
    /* One page of one list. */
    const pageOf = async (collection, after, want) => {
      if (salesOnly && SALES_ROW_BLOCKED.includes(collection)) return { refused: true };
      /* The trail belongs to the desk, and a sales person never sees what a
         partner is paid, the same rule the audit screen keeps. */
      if (collection === 'audit' && !['admin', 'sales'].includes(caller.role)) {
        return { refused: true };
      }
      /* The trail is read newest first, so its times are needed before a page
         can be picked: it is read whole, as it always was. */
      if (collection === 'audit') {
        /* A search on the trail asks the database for the lines that hold the
           word, so the whole history is not read to find a few. A busy trail
           answers the newest five hundred matches; the screen says so. */
        let source=
          term && typeof rows.search === 'function'
            ? (await rows.search(collection, term, { limit: 500 })).rows
            : await rows.readCollection(collection);
        if (caller.role !== 'admin') {
          source = source.filter((row) => !TRAIL_HIDDEN.test(`${row.data?.action || ''} ${row.data?.outcome || ''}`));
        }
        /* The trail is read whole and filtered here, so the lines a sales person
           may not see are gone before a search can match them. */
        if (term) source = source.filter((row) => holds(row.data, term));
        const all = source.sort((a, b) => String(b.data?.at || '').localeCompare(String(a.data?.at || '')) || String(b.id).localeCompare(String(a.id)));
        const start = after ? all.findIndex((row) => row.id === after) + 1 : 0;
        const slice = all.slice(start, start + want);
        const next = start + want < all.length && slice.length ? slice[slice.length - 1].id : null;
        return { rows: slice.map((row) => rowForCaller('audit', row.data)).filter(Boolean), next };
      }
      /* A page takes its slice from the names first and reads only the records
         it shows: paging the jobs of a busy year reads two hundred records, not
         every record of every list. */
      const names = (await rows.keys(collection)).sort((a, b) => String(a).localeCompare(String(b)));
      const start = after ? Math.max(0, names.findIndex((name) => name === after) + 1) : 0;
      const slice = names.slice(start, start + want);
      const next = start + want < names.length && slice.length ? slice[slice.length - 1] : null;
      const read = [];
      for (const name of slice) {
        const row = await rows.readRow(collection, name);
        if (row) {
          const shown = rowForCaller(collection, row.data);
          if (shown) read.push(shown);
        }
      }
      return { rows: read, next };
    };

    /* Several lists in one answer. A page open asked once for each list, fifteen
       requests for one screen; it asks once now. The answer stays small: the
       rows asked for are shared out across the lists, so a big office gets a
       short first page of each and the rest a page at a time as before. */
    const many = String(url.searchParams.get('collections') || '')
      .split(',')
      .map((name) => name.trim())
      .filter((name) => rows.COLLECTIONS.includes(name));
    if (many.length) {
      const budget = Math.min(2000, Math.max(20, Number(url.searchParams.get('budget')) || 600));
      const each = Math.max(10, Math.min(limit, Math.floor(budget / many.length)));
      const lists = {};
      for (const collection of many) {
        const after = String(url.searchParams.get(`after_${collection}`) || '');
        if (salesOnly && SALES_ROW_BLOCKED.includes(collection)) {
          lists[collection] = { rows: [], next: null, refused: true };
          continue;
        }
        /* A search looks in the office for each list at once: one request finds
           a customer, a job and an invoice, and only the matches travel back. */
        if (term && collection !== 'audit' && typeof rows.search === 'function') {
          const found = await rows.search(collection, term, { after, limit: each });
          if (found) {
            const shownRows = found.rows.map((row) => rowForCaller(collection, row.data)).filter(Boolean);
            lists[collection] = { rows: shownRows, next: found.next || null, total: Number(found.total) || 0 };
            continue;
          }
        }
        const part = await pageOf(collection, after, each);
        if (part.refused) {
          lists[collection] = { rows: [], next: null, refused: true };
          continue;
        }
        lists[collection] = { rows: part.rows, next: part.next };
      }
      return json(200, { ok: true, lists, each, ...(term ? { q: term } : {}) });
    }

    const collection = String(url.searchParams.get('collection') || '');
    if (!rows.COLLECTIONS.includes(collection)) return json(400, { ok: false, error: 'That list is not paged.' });
    const after = String(url.searchParams.get('after') || '');
    /* A search asks the office for the matches and gets a page of them back, with
       how many there are in all. The trail keeps its own order and its own rules,
       so it is paged and filtered as before. */
    if (salesOnly && SALES_ROW_BLOCKED.includes(collection)) return json(403, { ok: false, error: 'That list belongs to the office.' });
    if (term && collection !== 'audit' && typeof rows.search === 'function') {
      const found = await rows.search(collection, term, { after, limit });
      if (found) {
        const shownRows = found.rows.map((row) => rowForCaller(collection, row.data)).filter(Boolean);
        return json(200, { ok: true, collection, q: term, rows: shownRows, next: found.next || null, total: Number(found.total) || 0 });
      }
    }
    const part = await pageOf(collection, after, limit);
    if (part.refused) return json(403, { ok: false, error: salesOnly ? 'That list belongs to the office.' : 'The audit trail belongs to the office desk.' });
    if (term) part.rows = part.rows.filter((row) => holds(row, term));
    return json(200, { ok: true, collection, rows: part.rows, next: part.next, ...(term ? { q: term, total: part.rows.length } : {}) });
  }

  /* A customer opening a quote from a shared link has no account and no company
     file, so the phone sends the acceptance here. The link's own snapshot is
     checked against the office record first, and the write is one update, so the
     signature, the quote, the audit line and the alert all land together. */
  if (first === 'quote-accept' && method === 'POST') {
    const payload = await readJson(request);
    const id = String(payload?.id || '').trim().slice(0, 80);
    const name = String(payload?.name || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!id || name.length < 3) return json(400, { ok: false, error: 'A quote and the full name of the person accepting it are needed.' });
    const packed = String(payload?.q || '').replace(/-/g, '+').replace(/_/g, '/');
    let snap = null;
    try {
      const raw = atob(packed.padEnd(Math.ceil(packed.length / 4) * 4, '='));
      snap = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    } catch (err) {
      snap = null;
    }
    if (!snap || snap.v !== 1 || (String(snap.id || '') !== id && String(snap.quoteId || '') !== id)) {
      return json(400, { ok: false, error: 'That quote link is not one this office sent.' });
    }
    const dollar = (value) => `$${(Number(value) || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const moved = Boolean(rows && (hasRows(tables) || isRowCounts(db.rowCounts) || (db.rowIndex && typeof db.rowIndex === 'object')));
    const whole = moved ? assemble(db.workspace, tables) : JSON.parse(JSON.stringify(db.workspace || {}));
    const ws = whole && typeof whole === 'object' ? whole : {};
    const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : (ws.roofing = {});
    if (!Array.isArray(roof.estimates)) roof.estimates = [];
    const est = roof.estimates.find((row) => row && (String(row.id) === id || String(row.quoteId || '') === id));
    if (!est) return json(404, { ok: false, error: 'That quote link is out of date.' });
    const same = (a, b) => !b || String(a || '').trim().toLowerCase() === String(b).trim().toLowerCase();
    if (!same(est.customer, snap.customer) || !same(est.address, snap.address)) return json(403, { ok: false, error: 'That quote link does not belong to this quote.' });
    if (est.signedAt) return json(200, { ok: true, already: true, signedAt: est.signedAt, signedBy: est.signedBy || '', quoteId: est.quoteId || est.id });
    const snapTier = String(snap.packageTier || '').toLowerCase();
    const linkPicked = ['good', 'better', 'best'].includes(snapTier) && Number(snap.estimate) > 0;
    if (linkPicked) {
      est.packageTier = snapTier;
      est.estimate = Math.round(Number(snap.estimate) * 100) / 100;
      if (snap.product) est.product = String(snap.product).slice(0, 200);
    }
    const at = new Date().toISOString();
    est.signedAt = at;
    est.signedBy = name;
    est.signature = name;
    est.status = 'signed';
    est.signedVia = 'quote link';
    const quote = (Array.isArray(roof.quotes) ? roof.quotes : []).find((row) => row && row.estimateId === est.id);
    if (quote) {
      if (linkPicked) {
        quote.packageTier = snapTier;
        quote.estimate = est.estimate;
        if (snap.product) quote.product = est.product;
      }
      quote.status = 'accepted';
      quote.acceptedAt = at;
      quote.signedAt = at;
      quote.signedBy = name;
    }
    const pickedJob = linkPicked ? { packageTier: est.packageTier, estimate: est.estimate, ...(est.product ? { product: est.product } : {}) } : {};
    const job = est.woId && Array.isArray(roof.workOrders) ? roof.workOrders.find((row) => row && String(row.id) === String(est.woId)) : null;
    if (job && !(job.contract && job.contract.signedAt)) {
      job.quoteAcceptedAt = at;
      job.quoteAcceptedBy = name;
      Object.assign(job, pickedJob);
    }
    ws.auditSeq = (Number(ws.auditSeq) || 1042) + 1;
    const auditId = `AUD-${ws.auditSeq}-${Date.now().toString(36).slice(-5)}`;
    const auditLine = {
      id: auditId,
      ref: `AUD-${ws.auditSeq}`,
      at,
      actor: `${name} (customer)`,
      actorEmail: '',
      actorRole: 'customer',
      viaAdmin: null,
      action: 'Quote accepted from the quote link',
      subject: est.quoteId || est.id,
      outcome: `${name} \u00b7 ${dollar(est.estimate)} \u00b7 ${est.address || ''}${est.city ? `, ${est.city}` : ''}`,
    };
    const alert = {
      id: `AL-${Date.now().toString(36)}`,
      tone: 'ok',
      title: 'Quote accepted',
      body: `${name} accepted ${est.quoteId || est.id} for ${dollar(est.estimate)} at ${est.address || ''}${est.city ? `, ${est.city}` : ''}.`,
      at,
      read: false,
      icon: 'file',
      link: est.woId ? `#/job/${est.woId}` : '',
      roles: null,
      kind: 'quote',
      contractorId: '',
      customerEmail: '',
      salesId: '',
      salesEmail: '',
      action: null,
    };
    if (moved && rows) {
      const metaOf = (collection, rowId) => {
        const list = Array.isArray(tables && tables[collection]) ? tables[collection] : [];
        const row = list.find((one) => one && String(one.id) === String(rowId));
        return { v: (Number(row && row.v) || 0) + 1, o: row && Number.isFinite(Number(row.o)) ? Number(row.o) : 0, found: Boolean(row) };
      };
      const estMeta = metaOf('roofingEstimates', est.id);
      await rows.writeRow('roofingEstimates', String(est.id), est, estMeta.v, estMeta.o).catch(() => null);
      if (quote) {
        const quoteMeta = metaOf('roofingQuotes', quote.id);
        await rows.writeRow('roofingQuotes', String(quote.id), quote, quoteMeta.v, quoteMeta.o).catch(() => null);
      }
      if (job) {
        const jobMeta = metaOf('workOrders', job.id);
        await rows.writeRow('workOrders', String(job.id), job, jobMeta.v, jobMeta.o).catch(() => null);
      }
      await rows.writeRow('alerts', alert.id, alert, 1, 0).catch(() => null);
    } else {
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(auditLine);
      if (!Array.isArray(ws.alerts)) ws.alerts = [];
      ws.alerts.unshift(alert);
    }
    await store.update((next) => {
      if (moved) {
        next.workspace = split(whole).rest;
        next.rowIndex = null;
        next.rowCounts = null;
      } else {
        next.workspace = whole;
      }
      next.rev = (Number(next.rev) || 0) + 1;
      next.updatedAt = at;
      next.updatedBy = `${name} (quote link)`;
    });
    if (moved && rows) await writeAuditLine(auditId, auditLine);
    return json(200, { ok: true, already: false, signedAt: at, signedBy: name, quoteId: est.quoteId || est.id });
  }

  /* A customer choosing Good, Better or Best from a shared quote link has no
     account, so the phone sends the choice here with the signed link snapshot.
     The snapshot is checked against the office record before the quote and its
     work order take the picked package and price. */
  if (first === 'quote-pick' && method === 'POST') {
    const payload = await readJson(request);
    const id = String(payload?.id || '').trim().slice(0, 80);
    const tier = String(payload?.tier || '').trim().toLowerCase();
    if (!id || !['good', 'better', 'best'].includes(tier)) return json(400, { ok: false, error: 'Choose Good, Better or Best.' });
    const packed = String(payload?.q || '').replace(/-/g, '+').replace(/_/g, '/');
    let snap = null;
    try {
      const raw = atob(packed.padEnd(Math.ceil(packed.length / 4) * 4, '='));
      snap = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    } catch (err) {
      snap = null;
    }
    if (!snap || snap.v !== 1 || (String(snap.id || '') !== id && String(snap.quoteId || '') !== id)) {
      return json(400, { ok: false, error: 'That quote link is not one this office sent.' });
    }
    const pickedEstimate = Math.round((Number(snap.estimate) || 0) * 100) / 100;
    if (!(pickedEstimate > 0)) return json(400, { ok: false, error: 'That quote link is out of date.' });
    const dollar = (value) => `$${(Number(value) || 0).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const label = tier[0].toUpperCase() + tier.slice(1);
    const pickedProduct = String(snap.product || '').slice(0, 200);
    const db = await store.read();
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const moved = Boolean(rows && (hasRows(tables) || isRowCounts(db.rowCounts) || (db.rowIndex && typeof db.rowIndex === 'object')));
    const whole = moved ? assemble(db.workspace, tables) : JSON.parse(JSON.stringify(db.workspace || {}));
    const ws = whole && typeof whole === 'object' ? whole : {};
    const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : (ws.roofing = {});
    if (!Array.isArray(roof.estimates)) roof.estimates = [];
    const est = roof.estimates.find((row) => row && (String(row.id) === id || String(row.quoteId || '') === id));
    if (!est) return json(404, { ok: false, error: 'That quote link is out of date.' });
    const same = (a, b) => !b || String(a || '').trim().toLowerCase() === String(b).trim().toLowerCase();
    if (!same(est.customer, snap.customer) || !same(est.address, snap.address)) return json(403, { ok: false, error: 'That quote link does not belong to this quote.' });
    if (est.signedAt) return json(409, { ok: false, error: 'This quote is already accepted. Contact the office for a change order.' });
    const at = new Date().toISOString();
    est.packageTier = tier;
    est.estimate = pickedEstimate;
    if (pickedProduct) est.product = pickedProduct;
    const quote = (Array.isArray(roof.quotes) ? roof.quotes : []).find((row) => row && row.estimateId === est.id);
    if (quote) {
      quote.packageTier = tier;
      quote.estimate = pickedEstimate;
      if (pickedProduct) quote.product = pickedProduct;
      for (const key of ['procurement', 'officeFee', 'subtotal', 'gst', 'total']) {
        if (snap[key] != null && Number.isFinite(Number(snap[key]))) quote[key] = Math.round(Number(snap[key]) * 100) / 100;
      }
    }
    const pickedJob = { packageTier: tier, estimate: pickedEstimate, ...(pickedProduct ? { product: pickedProduct } : {}) };
    const job = est.woId && Array.isArray(roof.workOrders) ? roof.workOrders.find((row) => row && String(row.id) === String(est.woId)) : null;
    if (job && !(job.contract && job.contract.signedAt)) Object.assign(job, pickedJob);
    const inv = (Array.isArray(ws.invoices) ? ws.invoices : []).find((row) => row && est.woId && row.woId === est.woId && row.status !== 'paid' && !row.paidAt);
    if (inv && snap.billPrice != null && snap.total != null) {
      inv.amount = Math.round(Number(snap.billPrice) * 100) / 100;
      inv.gst = Math.round((Number(snap.gst) || 0) * 100) / 100;
      inv.total = Math.round(Number(snap.total) * 100) / 100;
      inv.procurement = Math.round((Number(snap.procurement) || 0) * 100) / 100;
      inv.officeFee = Math.round((Number(snap.officeFee) || 0) * 100) / 100;
    }
    ws.auditSeq = (Number(ws.auditSeq) || 1042) + 1;
    const auditId = `AUD-${ws.auditSeq}-${Date.now().toString(36).slice(-5)}`;
    const auditLine = {
      id: auditId,
      ref: `AUD-${ws.auditSeq}`,
      at,
      actor: 'Customer (quote link)',
      actorEmail: '',
      actorRole: 'customer',
      viaAdmin: null,
      action: 'Customer picked package from the quote link',
      subject: est.quoteId || est.id,
      outcome: `${label} package \u00b7 ${pickedProduct || est.product || ''} \u00b7 ${dollar(pickedEstimate)} \u00b7 ${est.address || ''}${est.city ? `, ${est.city}` : ''}`,
    };
    const alert = {
      id: `AL-${Date.now().toString(36)}`,
      tone: 'ok',
      title: 'Customer picked a package',
      body: `${label} package \u00b7 ${pickedProduct || est.product || ''} \u00b7 ${dollar(pickedEstimate)} for ${est.address || ''}${est.city ? `, ${est.city}` : ''}.`,
      at,
      read: false,
      icon: 'file',
      link: est.woId ? `#/job/${est.woId}` : '',
      roles: null,
      kind: 'quote',
      contractorId: '',
      customerEmail: '',
      salesId: '',
      salesEmail: '',
      action: null,
    };
    if (moved && rows) {
      const metaOf = (collection, rowId) => {
        const list = Array.isArray(tables && tables[collection]) ? tables[collection] : [];
        const row = list.find((one) => one && String(one.id) === String(rowId));
        return { v: (Number(row && row.v) || 0) + 1, o: row && Number.isFinite(Number(row.o)) ? Number(row.o) : 0 };
      };
      const estMeta = metaOf('roofingEstimates', est.id);
      await rows.writeRow('roofingEstimates', String(est.id), est, estMeta.v, estMeta.o).catch(() => null);
      if (quote) {
        const quoteMeta = metaOf('roofingQuotes', quote.id);
        await rows.writeRow('roofingQuotes', String(quote.id), quote, quoteMeta.v, quoteMeta.o).catch(() => null);
      }
      if (job) {
        const jobMeta = metaOf('workOrders', job.id);
        await rows.writeRow('workOrders', String(job.id), job, jobMeta.v, jobMeta.o).catch(() => null);
      }
      if (inv) {
        const invMeta = metaOf('invoices', inv.id);
        await rows.writeRow('invoices', String(inv.id), inv, invMeta.v, invMeta.o).catch(() => null);
      }
      await rows.writeRow('alerts', alert.id, alert, 1, 0).catch(() => null);
    } else {
      if (!Array.isArray(ws.audit)) ws.audit = [];
      ws.audit.unshift(auditLine);
      if (!Array.isArray(ws.alerts)) ws.alerts = [];
      ws.alerts.unshift(alert);
    }
    await store.update((next) => {
      if (moved) {
        next.workspace = split(whole).rest;
        next.rowIndex = null;
        next.rowCounts = null;
      } else {
        next.workspace = whole;
      }
      next.rev = (Number(next.rev) || 0) + 1;
      next.updatedAt = at;
      next.updatedBy = 'Customer (quote link)';
    });
    if (moved && rows) await writeAuditLine(auditId, auditLine);
    return json(200, { ok: true, tier, estimate: pickedEstimate });
  }

  /* Online booking: a public form sends one request. The office reads it in
     the quote inbox as a new lead, with the day and time window the customer
     picked. No sign-in is needed, so the request is checked, limited per IP,
     and written together with its alert and audit line. */
  if (first === 'booking' && !second && method === 'POST') {
    const payload = await readJson(request);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return json(400, { ok: false, error: 'That booking request is not valid.' });
    const name = bookingText(payload.name, 80);
    const phone = bookingText(payload.phone, 40);
    const guestEmail = bookingText(payload.email, 160).toLowerCase();
    const address = bookingText(payload.address, 180);
    const service = bookingText(payload.service, 60);
    const date = bookingText(payload.date, 10);
    const slot = bookingText(payload.slot, 40);
    const notes = bookingText(payload.notes, 600);
    const textOptIn = payload.textOptIn === true || String(payload.textOptIn).toLowerCase() === 'true' || payload.textOptIn === 'on' || payload.textOptIn === 1;
    if (name.length < 2) return json(400, { ok: false, error: 'Enter your name so the office knows who to call.' });
    if (phone.replace(/\D/g, '').length < 10) return json(400, { ok: false, error: 'Enter a phone number with at least 10 digits.' });
    if (guestEmail && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(guestEmail)) return json(400, { ok: false, error: 'Check the email address.' });
    if (!BOOKING_SERVICES.includes(service)) return json(400, { ok: false, error: 'Pick one of the listed services.' });
    if (address.length < 6) return json(400, { ok: false, error: 'Enter the property address, including the town or city.' });
    const today = bookingAlbertaToday();
    if (!bookingDateOk(date, today)) return json(400, { ok: false, error: `Pick a day from today up to ${BOOKING_DAYS_AHEAD} days ahead.` });
    if (!BOOKING_SLOTS.includes(slot)) return json(400, { ok: false, error: 'Pick one of the listed times.' });
    const city = bookingCityOf(address);
    const phoneKey = phone.replace(/\D/g, '');
    const ip = adTrackIp(request);
    const now = Date.now();
    const at = new Date(now).toISOString();
    let pendingAudit = null;
    const out = await store.update(async (doc) => {
      const ws = doc.workspace && typeof doc.workspace === 'object' ? doc.workspace : (doc.workspace = {});
      const roof = ws.roofing && typeof ws.roofing === 'object' ? ws.roofing : (ws.roofing = {});
      if (!Array.isArray(roof.quoteRequests)) roof.quoteRequests = [];
      /* The same phone, day and time twice is one request: a double tap must
         not put two leads in the office inbox. */
      const same = roof.quoteRequests.find((q) => q && q.booking && q.preferredDate === date && q.preferredSlot === slot
        && String(q.phone || '').replace(/\D/g, '') === phoneKey
        && !['closed', 'withdrawn'].includes(String(q.status || '').toLowerCase()));
      if (same) {
        if (textOptIn && same.textOptIn !== true) {
          same.textOptIn = true;
          same.textOptInAt = at;
        }
        return { status: 200, body: { ok: true, already: true, id: same.id, date: same.preferredDate, slot: same.preferredSlot, textOptIn: same.textOptIn === true } };
      }
      doc.booking = doc.booking && typeof doc.booking === 'object' && !Array.isArray(doc.booking) ? doc.booking : {};
      const allowed = bookingRateAllow(doc.booking.rate, ip, now);
      if (!allowed.ok) return { status: 429, body: { ok: false, error: 'Too many booking requests from this address. Try again a little later.', retryAfter: allowed.retryAfter } };
      doc.booking.rate = allowed.rows;
      const year = today.slice(0, 4);
      const taken = new Set(roof.quoteRequests.map((q) => String(q && q.id || '')));
      let n = 1;
      while (taken.has(`BK-${year}-${String(n).padStart(3, '0')}`) && n < 9999) n += 1;
      const id = `BK-${year}-${String(n).padStart(3, '0')}`;
      const booking = {
        id,
        name,
        phone,
        email: guestEmail,
        address,
        city,
        trade: service,
        description: notes,
        preferredDate: date,
        preferredSlot: slot,
        at,
        status: 'New',
        source: 'Online booking',
        booking: true,
        guest: true,
        textOptIn,
      };
      roof.quoteRequests.unshift(booking);
      ws.auditSeq = (Number(ws.auditSeq) || 1042) + 1;
      const auditId = `AUD-${ws.auditSeq}-${now.toString(36).slice(-5)}`;
      const auditLine = {
        id: auditId,
        ref: `AUD-${ws.auditSeq}`,
        at,
        actor: `${name} (online booking)`,
        actorEmail: guestEmail,
        actorRole: 'customer',
        viaAdmin: null,
        action: 'Online booking received',
        subject: id,
        outcome: `${service} \u00b7 ${address}${city ? `, ${city}` : ''} \u00b7 ${date} ${slot} \u00b7 ${phone}`,
      };
      if (rows) pendingAudit = { id: auditId, line: auditLine };
      else {
        if (!Array.isArray(ws.audit)) ws.audit = [];
        ws.audit.unshift(auditLine);
      }
      const alert = {
        id: `AL-BK-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        tone: 'tiger',
        title: `New online booking from ${name}`,
        body: `${service} \u00b7 ${address}${city ? `, ${city}` : ''} \u00b7 ${date} \u00b7 ${slot} \u00b7 ${phone}`,
        at,
        read: false,
        icon: 'calendar',
        link: '#/quotes',
        roles: ['sales', 'admin'],
        kind: 'booking',
        contractorId: '',
        customerEmail: guestEmail,
        salesId: '',
        salesEmail: '',
        action: null,
      };
      if (rows) {
        await rows.writeRow('alerts', alert.id, alert, 1, 0).catch(() => null);
        if (doc.rowCounts && typeof doc.rowCounts === 'object') {
          if (Number.isFinite(Number(doc.rowCounts.alerts))) doc.rowCounts.alerts = Number(doc.rowCounts.alerts) + 1;
          if (Number.isFinite(Number(doc.rowCounts.audit))) doc.rowCounts.audit = Number(doc.rowCounts.audit) + 1;
        }
        /* The office record keeps the list of row ids, so the alert and audit
           rows written above must be added here. Without this the office reads
           the old id list and never sees the new rows. */
        if (doc.rowIndex && typeof doc.rowIndex === 'object') {
          [['alerts', alert.id], ['audit', auditId]].forEach(([collection, rowId]) => {
            const ids = Array.isArray(doc.rowIndex[collection]) ? doc.rowIndex[collection] : (doc.rowIndex[collection] = []);
            if (!ids.includes(String(rowId))) ids.push(String(rowId));
          });
        }
      } else {
        if (!Array.isArray(ws.alerts)) ws.alerts = [];
        ws.alerts.unshift(alert);
      }
      doc.rev = (Number(doc.rev) || 0) + 1;
      doc.updatedAt = at;
      doc.updatedBy = `${name} (online booking)`;
      const officeInbox = String(ws.ownerEmail || (ws.profile && ws.profile.contactEmail) || auth?.ownerEmail || '').trim().toLowerCase();
      return { status: 200, body: { ok: true, id, date, slot, textOptIn }, officeInbox };
    });
    /* Write the audit row after the workspace save gives up its lock; writing it
       inside the save would wait on the same lock and never finish. */
    if (pendingAudit) {
      try { await writeAuditLine(pendingAudit.id, pendingAudit.line); } catch (err) {}
    }
    if (out.status === 429) {
      const limited = json(429, out.body);
      limited.headers.set('retry-after', String(out.body.retryAfter || 60));
      return limited;
    }
    /* The office also gets an email, so staff hear about the request even when
       the app is closed. The booking is already saved: a mail failure must not
       turn a saved request into an error for the customer. */
    if (out.status === 200 && out.body && out.body.ok && !out.body.already && out.officeInbox) {
      try {
        const lines = [
          'A customer sent an online booking request.',
          '',
          `Reference: ${out.body.id}`,
          `Name: ${name}`,
          `Phone: ${phone}`,
          `Text message when confirmed: ${textOptIn ? `Yes, to ${phone}` : 'No'}`,
          `Email: ${guestEmail || 'Not given'}`,
          `Service: ${service}`,
          `Address: ${address}${city ? `, ${city}` : ''}`,
          `Preferred day: ${bookingDayText(date)}`,
          `Preferred time: ${slot}`,
          `Notes: ${notes || 'None'}`,
          '',
          'This is a request, not a confirmed time. Call the customer to confirm the visit.',
        ];
        const confirmLink = bookingConfirmLink(appOrigin, out.body.id);
        if (confirmLink) {
          lines.push(
            '',
            `Confirm this booking: ${confirmLink}`,
            "The link opens the office quote inbox. Sign in if asked. The link confirms the booking and sends the customer's text message if they asked for one.",
          );
        }
        if (appOrigin) lines.push('', `Open the office quote inbox: ${String(appOrigin).replace(/\/+$/, '')}/#/quotes`);
        await email.send({
          to: out.officeInbox,
          subject: `New online booking ${out.body.id}: ${service} from ${name}`,
          text: lines.join('\n'),
        });
      } catch (err) {
        /* The lead and alert are on file; the office will see them in the app. */
      }
    }
    return json(out.status, out.body);
  }

  /* The office confirms an online booking. When the customer chose a text
     message, one text goes to the booking phone and says the visit is confirmed.
     The send is recorded on the server so a double click never texts twice. */
  if (first === 'booking' && second === 'confirm' && method === 'POST') {
    const caller = await personNow();
    if (!caller) return json(401, { ok: false, error: 'Sign in to confirm a booking.' });
    if (caller.role === 'customer' || !['admin', 'sales'].includes(String(caller.role || '')) || !['hired', 'active'].includes(caller.status || 'active')) {
      return json(403, { ok: false, error: 'Only the office can confirm a booking.' });
    }
    const payload = await readJson(request);
    const id = bookingText(payload && payload.id, 40);
    if (!id) return json(400, { ok: false, error: 'Choose the booking to confirm.' });
    const db = await store.read();
    const list = (db.workspace && db.workspace.roofing && Array.isArray(db.workspace.roofing.quoteRequests)) ? db.workspace.roofing.quoteRequests : [];
    const booking = list.find((q) => q && q.id === id && q.booking);
    if (!booking) return json(404, { ok: false, error: 'That online booking is not on file.' });
    const prior = db.booking && db.booking.confirm && db.booking.confirm[id];
    if (prior) {
      return json(200, { ok: true, id, confirmed: true, already: true, textOptIn: Boolean(booking.textOptIn), sent: Boolean(prior.sent), mode: prior.mode || '', error: prior.error || '', at: prior.at || '' });
    }
    const wantsText = booking.textOptIn === true;
    let sent = false;
    let mode = '';
    let error = '';
    if (wantsText) {
      if (!booking.phone || String(booking.phone).replace(/\D/g, '').length < 10) error = 'The booking has no usable phone number.';
      else if (!sms) error = 'Text messages are not set up on this site.';
      else {
        try {
          const result = await sms.send({ to: booking.phone, text: bookingSmsText(booking) });
          sent = Boolean(result && result.ok);
          mode = String(result && result.mode || '');
          if (!sent) error = String(result && result.error || 'The text could not be sent.');
        } catch (err) {
          error = String(err && err.message || err) || 'The text could not be sent.';
        }
      }
    }
    const at = new Date().toISOString();
    await store.update((doc) => {
      doc.booking = doc.booking && typeof doc.booking === 'object' && !Array.isArray(doc.booking) ? doc.booking : {};
      doc.booking.confirm = doc.booking.confirm && typeof doc.booking.confirm === 'object' && !Array.isArray(doc.booking.confirm) ? doc.booking.confirm : {};
      doc.booking.confirm[id] = { at, by: String(caller.email || '').toLowerCase(), sent, mode, error, textOptIn: wantsText };
    });
    return json(200, { ok: true, id, confirmed: true, textOptIn: wantsText, sent, mode, error, at });
  }

  /* ---------- API keys and webhooks (D2) ----------
     The owner creates read-only keys and sets one address for each webhook
     event. A key is shown once; the office keeps only its hash. A webhook
     secret is sealed when the office has a secret key. */
  if (first === 'api-keys') {
    const gate = await ownerOnly();
    if (gate.error) return gate.error;
    const { who } = gate;
    if (method === 'GET' && !second) {
      const db = await store.read();
      const keys = (Array.isArray(db.apiKeys) ? db.apiKeys : []).filter((one) => one && one.id).map(publicKey);
      return json(200, { ok: true, keys });
    }
    if (method === 'POST' && !second) {
      const payload = await readJson(request);
      const name = safeText(payload.name, 60).replace(/[\u0000-\u001f]+/g, ' ').trim();
      if (name.length < 2) return json(400, { ok: false, error: 'Give the key a name, like "Accounting sync".' });
      const db = await store.read();
      if ((Array.isArray(db.apiKeys) ? db.apiKeys : []).filter((one) => one && !one.revokedAt).length >= 20) {
        return json(400, { ok: false, error: 'There are 20 active keys already. Revoke one before making another.' });
      }
      const made = newApiKey();
      const hash = await sha256Hex(made.secret);
      const at = new Date().toISOString();
      const row = { id: made.id, name, prefix: made.prefix, hash, scopes: ['read'], createdAt: at, createdBy: who.email, lastUsedAt: '', revokedAt: '' };
      await store.update((next) => {
        const list = Array.isArray(next.apiKeys) ? next.apiKeys : [];
        list.unshift(row);
        next.apiKeys = list.slice(0, 40);
      });
      const line = await officeAudit(who, 'API key created', name, `Read-only key ${made.id} for customers, jobs and invoices`);
      return json(201, { ok: true, key: publicKey(row), token: made.token, audit: line.ref });
    }
    if (method === 'POST' && second === 'revoke') {
      const payload = await readJson(request);
      const id = String(payload.id || '').trim();
      if (!id) return json(400, { ok: false, error: 'Choose the key to revoke.' });
      const db = await store.read();
      const held = (Array.isArray(db.apiKeys) ? db.apiKeys : []).find((one) => one && one.id === id);
      if (!held) return json(404, { ok: false, error: 'That API key is not on file.' });
      if (held.revokedAt) return json(200, { ok: true, already: true, key: publicKey(held) });
      const at = new Date().toISOString();
      await store.update((next) => {
        const found = (Array.isArray(next.apiKeys) ? next.apiKeys : []).find((one) => one && one.id === id);
        if (found) {
          found.revokedAt = at;
          found.revokedBy = who.email;
        }
      });
      const line = await officeAudit(who, 'API key revoked', held.name || id, `Key ${id} no longer reads the office`);
      return json(200, { ok: true, key: publicKey({ ...held, revokedAt: at }), audit: line.ref });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  if (first === 'webhooks') {
    const gate = await ownerOnly();
    if (gate.error) return gate.error;
    const { who } = gate;
    if (method === 'GET' && !second) {
      const db = await store.read();
      const hooks = [];
      for (const one of WEBHOOK_EVENTS) {
        const held = db.webhooks && typeof db.webhooks === 'object' ? db.webhooks[one.key] : null;
        const secret = held && held.secret ? await auth.open(held.secret).catch(() => '') : '';
        hooks.push({
          event: one.key,
          label: one.label,
          url: held && held.url ? String(held.url) : '',
          secret: held && held.url ? String(secret || '') : '',
          at: held && held.at ? String(held.at) : '',
          by: held && held.by ? String(held.by) : '',
        });
      }
      const pending = (Array.isArray(db.webhookOutbox) ? db.webhookOutbox : [])
        .filter((one) => one && one.id)
        .map((one) => ({ id: one.id, event: one.event, at: one.at, attempts: Number(one.attempts) || 0, nextAt: Number(one.nextAt) || 0 }));
      const deliveries = (Array.isArray(db.webhookLog) ? db.webhookLog : []).slice(0, 30);
      if (pending.some((one) => one.nextAt <= Date.now())) runWebhookFlush();
      return json(200, { ok: true, events: WEBHOOK_EVENTS, webhooks: hooks, deliveries, pending });
    }
    if (method === 'POST' && !second) {
      const payload = await readJson(request);
      const event = String(payload.event || '').trim();
      if (!WEBHOOK_EVENT_KEYS.includes(event)) return json(400, { ok: false, error: 'Choose job created, job updated or invoice paid.' });
      const label = (WEBHOOK_EVENTS.find((one) => one.key === event) || {}).label || event;
      let address;
      try {
        address = cleanWebhookUrl(payload.url);
      } catch (err) {
        return json(400, { ok: false, error: String((err && err.message) || 'That webhook address is not usable.') });
      }
      const at = new Date().toISOString();
      if (!address) {
        const db = await store.read();
        const had = db.webhooks && db.webhooks[event];
        if (had) {
          await store.update((next) => {
            const hooks = next.webhooks && typeof next.webhooks === 'object' ? { ...next.webhooks } : {};
            delete hooks[event];
            next.webhooks = hooks;
            next.webhookOutbox = (Array.isArray(next.webhookOutbox) ? next.webhookOutbox : []).filter((one) => !one || one.event !== event);
          });
          const line = await officeAudit(who, 'Webhook removed', label, `${had.url || 'Address'} no longer receives this event`);
          return json(200, { ok: true, removed: true, event, audit: line.ref });
        }
        return json(200, { ok: true, removed: true, event, already: true });
      }
      const db = await store.read();
      const held = db.webhooks && typeof db.webhooks === 'object' ? db.webhooks[event] : null;
      let plainSecret = held && held.secret ? await auth.open(held.secret).catch(() => '') : '';
      const rotate = payload.rotate === true || !plainSecret;
      if (rotate) plainSecret = newWebhookSecret();
      const sealed = await auth.seal(plainSecret);
      await store.update((next) => {
        const hooks = next.webhooks && typeof next.webhooks === 'object' ? { ...next.webhooks } : {};
        hooks[event] = { url: address, secret: sealed, at, by: who.email };
        next.webhooks = hooks;
        /* An address or secret that just changed does not keep an old retry. */
        next.webhookOutbox = (Array.isArray(next.webhookOutbox) ? next.webhookOutbox : []).filter((one) => !one || one.event !== event);
      });
      const line = await officeAudit(
        who,
        'Webhook set',
        label,
        `${address}${rotate && held ? ' · new signing secret' : ''}`,
      );
      return json(200, {
        ok: true,
        event,
        audit: line.ref,
        webhook: { event, label, url: address, secret: plainSecret, at, by: who.email },
      });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  /* The read-only API for other systems: customers, jobs and invoices. The key
     is a Bearer token; missing, unknown or revoked keys get 401. */
  /* Custom fields for jobs and customers. Any signed-in staff member may read
     the definitions so the forms and job pages show the right fields; only an
     administrator adds, edits, retires or restores a field. */
  if (first === 'custom-fields' && !second) {
    if (method === 'GET') {
      const who = await personNow();
      if (!who) return json(401, { ok: false, error: 'Sign in to read custom fields.' });
      if (who.role === 'customer') return json(403, { ok: false, error: 'Custom fields belong to the office.' });
      const db = await store.read();
      return json(200, {
        ok: true,
        fields: customFieldsOf(db.workspace),
        limits: CUSTOM_FIELD_LIMITS,
        targets: CUSTOM_FIELD_TARGETS,
        types: CUSTOM_FIELD_TYPES,
      });
    }
    if (method === 'POST') {
      const who = await personNow();
      if (!who) return json(401, { ok: false, error: 'Sign in to change custom fields.' });
      if (who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can change custom fields.' });
      let payload;
      try {
        payload = await readJson(request);
      } catch (err) {
        return json(400, { ok: false, error: 'That custom field request is not valid.' });
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return json(400, { ok: false, error: 'That custom field request is not valid.' });
      }
      const at = new Date().toISOString();
      const by = String(who.name || who.email || 'office');
      const newId = `CF-${randomId(3).toUpperCase()}`;
      const result = await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        const planned = planCustomFieldAction(customFieldsOf(ws), payload, { by, at, newId });
        if (planned.error) return planned;
        if (planned.changed) ws.customFields = planned.fields;
        return planned;
      });
      if (result.error) return json(400, { ok: false, error: result.error });
      let audit = '';
      if (result.changed) {
        const line = await officeAudit(who, result.action, result.subject, result.outcome);
        audit = line.ref;
      }
      return json(result.op === 'created' ? 201 : 200, {
        ok: true,
        field: result.field || null,
        fields: result.fields,
        changed: Boolean(result.changed),
        audit,
      });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  /* Invoice approvals (D5): the owner sets the rule and gives or refuses the
     yes. Office staff read the rule and the requests; only an administrator
     changes them. */
  if (first === 'approvals' && !second) {
    if (method === 'GET') {
      const who = await personNow();
      if (!who) return json(401, { ok: false, error: 'Sign in to read invoice approvals.' });
      if (!['admin', 'sales'].includes(who.role)) return json(403, { ok: false, error: 'Invoice approvals belong to the office.' });
      const db = await store.read();
      const held = approvalsOf(db.workspace);
      return json(200, {
        ok: true,
        rule: held.rule,
        items: held.items,
        limits: APPROVAL_LIMITS,
        defaultRule: APPROVAL_DEFAULT_RULE,
      });
    }
    if (method === 'POST') {
      const who = await personNow();
      if (!who) return json(401, { ok: false, error: 'Sign in to change invoice approvals.' });
      if (who.role !== 'admin') return json(403, { ok: false, error: 'Only an administrator can set the rule or decide an invoice approval.' });
      let payload;
      try {
        payload = await readJson(request);
      } catch (err) {
        return json(400, { ok: false, error: 'That approval request is not valid.' });
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return json(400, { ok: false, error: 'That approval request is not valid.' });
      }
      const at = new Date().toISOString();
      const by = String(who.name || who.email || 'office');
      const result = await store.update((next) => {
        const planned = planApprovalAction(next.workspace, payload, { by, at });
        if (planned.error) return planned;
        if (planned.changed) {
          next.workspace = next.workspace && typeof next.workspace === 'object' ? next.workspace : {};
          next.workspace.approvals = planned.approvals;
        }
        return planned;
      });
      if (result.error) return json(400, { ok: false, error: result.error });
      let audit = '';
      if (result.changed) {
        const line = await officeAudit(who, result.action, result.subject, result.outcome);
        audit = line.ref;
      }
      return json(200, {
        ok: true,
        changed: Boolean(result.changed),
        rule: result.rule || null,
        item: result.item || null,
        items: result.items || [],
        approvals: result.approvals || null,
        audit,
      });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  if (first === 'v1') {
    if (method !== 'GET') return json(405, { ok: false, error: 'The API is read-only. Use GET.' });
    const header = String(request.headers.get('authorization') || '').trim();
    const found = /^Bearer\s+(\S+)$/i.exec(header);
    const parsed = found ? parseApiKeyToken(found[1]) : null;
    if (!parsed) return json(401, { ok: false, error: 'Use a valid API key in the Authorization header as a Bearer token.' });
    const db = await store.read();
    const key = (Array.isArray(db.apiKeys) ? db.apiKeys : []).find((one) => one && one.id === parsed.id);
    const givenHash = await sha256Hex(parsed.secret);
    if (!key || key.revokedAt || !sameKeyHash(key.hash, givenHash)) {
      return json(401, { ok: false, error: 'That API key is not valid.' });
    }
    const scopes = Array.isArray(key.scopes) ? key.scopes : ['read'];
    if (!scopes.includes('read')) return json(403, { ok: false, error: 'That key does not have read access.' });
    const keyGate = doorLimit({ cls: 'apiKey', key: `key:${key.id}` });
    if (!keyGate.ok) {
      const limited = json(429, { ok: false, error: 'Too many requests. Try again shortly.', retryAfter: keyGate.retryAfter });
      limited.headers.set('retry-after', String(keyGate.retryAfter));
      return limited;
    }
    if (second === 'me' && !third) {
      return json(200, {
        ok: true,
        key: { id: key.id, name: key.name, scopes },
        resources: API_RESOURCES,
      });
    }
    const resource = API_RESOURCES.find((one) => one === second);
    if (!resource || third) return json(404, { ok: false, error: 'That resource is not part of this API. Use customers, jobs or invoices.' });
    const tables = rows ? await rows.readAll().catch(() => null) : null;
    const live = tables && hasRows(tables) ? assemble(db.workspace, tables) : (db.workspace && typeof db.workspace === 'object' ? db.workspace : {});
    const records = recordFor(live, resource);
    const askedLimit = Math.floor(Number(url.searchParams.get('limit')));
    const limit = Math.min(500, Math.max(1, Number.isFinite(askedLimit) && askedLimit > 0 ? askedLimit : 100));
    const askedCursor = String(url.searchParams.get('cursor') || '');
    if (askedCursor && !/^\d+$/.test(askedCursor)) return json(400, { ok: false, error: 'That cursor is not valid.' });
    const offset = askedCursor ? Number(askedCursor) : 0;
    const page = records.slice(offset, offset + limit);
    const nextCursor = offset + page.length < records.length ? String(offset + page.length) : null;
    const nowMs = Date.now();
    const lastUsed = Date.parse(String(key.lastUsedAt || '')) || 0;
    if (!lastUsed || nowMs - lastUsed > 5 * 60_000) {
      await store.update((next) => {
        const kept = (Array.isArray(next.apiKeys) ? next.apiKeys : []).find((one) => one && one.id === key.id);
        if (kept) kept.lastUsedAt = new Date(nowMs).toISOString();
      }).catch(() => null);
    }
    return json(200, {
      ok: true,
      resource,
      count: page.length,
      total: records.length,
      nextCursor,
      records: page,
    });
  }

  /* Bulk import: a dry run plans the whole file against the office without
     writing anything. The import runs only with the dry-run token, and only if
     the files and the office are still exactly what the dry run saw. */
  if (first === 'bulk-import') {
    const caller = await signedIn();
    if (!caller) return json(401, { ok: false, error: 'Sign in to import customers and jobs.' });
    if (caller.role !== 'admin' && caller.role !== 'sales') {
      return json(403, { ok: false, error: 'Only sales staff and administrators can import records.' });
    }
    if (caller.via !== 'sso' && !caller.twoFactor && (await officeNeedsTwoFactor())) {
      return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to import records.' });
    }
    if (method !== 'POST') return json(405, { ok: false, error: 'not-allowed' });
    if (second !== 'preview' && second !== 'commit') return json(404, { ok: false, error: 'not-found' });
    const payload = await readJson(request);
    const customersCsv = typeof payload.customersCsv === 'string' ? payload.customersCsv : '';
    const jobsCsv = typeof payload.jobsCsv === 'string' ? payload.jobsCsv : '';
    if (!customersCsv.trim() && !jobsCsv.trim()) {
      return json(400, { ok: false, error: 'Choose a customers CSV, a jobs CSV, or both.' });
    }
    const db = await store.read();
    const tables = rows ? await rows.readSome(['customers', 'workOrders']).catch(() => null) : null;
    const moved = Boolean(rows && (hasRows(tables) || isRowCounts(db.rowCounts) || (db.rowIndex && typeof db.rowIndex === 'object')));
    const live = moved ? assemble(db.workspace, tables) : prepareAudit(db.workspace || {});
    const token = second === 'commit' ? String(payload.token || '') : '';
    const held = token && db.bulkImports && typeof db.bulkImports === 'object' ? db.bulkImports[token] : null;
    const plannedAt = new Date().toISOString();
    let planned;
    try {
      planned = await planBulkImport({
        customersCsv,
        jobsCsv,
        live,
        now: second === 'commit' && held && held.now ? held.now : plannedAt,
        actor: caller.name || caller.email || 'Office',
      });
    } catch (err) {
      return json(400, { ok: false, error: String((err && err.message) || 'The CSV files could not be read.') });
    }
    const at = new Date().toISOString();
    const actorEmail = String(caller.email || '').toLowerCase();
    if (second === 'preview') {
      const token = `IMP-${randomId(6).toUpperCase()}`;
      const nowMs = Date.now();
      const expiresAt = nowMs + BULK_IMPORT_PREVIEW_MS;
      await store.update((next) => {
        const kept = {};
        const heldImports = next.bulkImports && typeof next.bulkImports === 'object' ? next.bulkImports : {};
        for (const [key, one] of Object.entries(heldImports)) {
          if (one && Number(one.expiresAt) > nowMs && Object.keys(kept).length < BULK_IMPORT_KEEP - 1) kept[key] = one;
        }
        kept[token] = { at, now: plannedAt, actorEmail, fileHash: planned.fileHash, planHash: planned.planHash, expiresAt, rev: Number(db.rev) || 0 };
        next.bulkImports = kept;
      });
      return json(200, {
        ok: true,
        preview: {
          token,
          at,
          expiresAt,
          summary: planned.summary,
          issues: planned.issues.slice(0, 50),
          issueTotal: planned.issueTotal,
          samples: planned.samples,
        },
      });
    }
    if (!token || !held) return json(409, { ok: false, error: 'Run the dry run again before importing.' });
    if (Number(held.expiresAt) <= Date.now()) {
      return json(409, { ok: false, error: 'That dry run has expired. Run it again before importing.' });
    }
    if (String(held.actorEmail || '') !== actorEmail) {
      return json(403, { ok: false, error: 'Run the dry run with the same account that will import.' });
    }
    if (held.fileHash !== planned.fileHash) {
      return json(409, { ok: false, error: 'The CSV files changed since the dry run. Run the dry run again.' });
    }
    if (held.planHash !== planned.planHash) {
      return json(409, { ok: false, error: 'The office changed since the dry run. Run the dry run again.' });
    }
    if (!planned.summary.totals.write) return json(400, { ok: false, error: 'There is nothing new to import.' });
    const stampAt = new Date().toISOString();
    const seq = Math.max(Number((live && live.auditSeq) || 0), 1042) + 1;
    const auditId = `AUD-IMP-${randomId(4)}`;
    const auditLine = {
      id: auditId,
      ref: `AUD-${seq}`,
      at: stampAt,
      actor: caller.name || caller.email || 'Office',
      actorEmail: caller.email || '',
      actorRole: caller.role,
      viaAdmin: null,
      action: 'Bulk import finished',
      subject: `${planned.summary.totals.write} records`,
      outcome: `${planned.summary.customers.create} customers added \u00B7 ${planned.summary.customers.update} customers updated \u00B7 ${planned.summary.jobs.create} jobs added \u00B7 ${planned.summary.totals.skipped} skipped`,
    };
    let nextRev = Number(db.rev) + 1;
    if (moved && rows && typeof rows.writeMany === 'function') {
      const liveParts = split(live).tables;
      const rowWrites = [];
      for (const [collection, key] of [['customers', 'customers'], ['workOrders', 'jobs']]) {
        const actions = planned.plan[key] || [];
        if (!actions.length) continue;
        const oldRows = tables[collection] || [];
        const oldById = new Map(oldRows.map((row) => [String(row.id), row]));
        const oldData = new Map((liveParts[collection] || []).map((one) => [String(one.id), one]));
        const orders = oldRows.map((row) => Number(row.o)).filter((value) => Number.isFinite(value));
        const minO = orders.length ? Math.min(0, ...orders) : 0;
        const newCount = actions.filter((one) => one.op === 'create').length;
        let addedAt = 0;
        const entries = [];
        for (const action of actions) {
          const id = String(action.id);
          if (action.op === 'update') {
            const old = oldById.get(id) || null;
            const before = oldData.get(id) || null;
            const order = old && Number.isFinite(Number(old.o)) ? Number(old.o) : undefined;
            entries.push({ id, data: action.data, v: (Number(old && old.v) || 0) + 1, o: order });
            rowWrites.push({ collection, id, data: action.data, v: (Number(old && old.v) || 0) + 1, created: false, before });
          } else {
            const order = minO - newCount + addedAt;
            addedAt += 1;
            entries.push({ id, data: action.data, v: 1, o: order });
            rowWrites.push({ collection, id, data: action.data, v: 1, created: true, before: null });
          }
        }
        await rows.writeMany(collection, entries);
      }
      await writeAuditLine(auditId, auditLine);
      let counts = isRowCounts(db.rowCounts) ? { ...db.rowCounts } : null;
      let rowIndex = null;
      if (db.rowIndex && typeof db.rowIndex === 'object' && rows.COLLECTIONS.every((name) => Array.isArray(db.rowIndex[name]))) {
        rowIndex = {};
        for (const name of rows.COLLECTIONS) rowIndex[name] = [...db.rowIndex[name]];
      }
      if (counts) {
        for (const write of rowWrites) {
          if (write.created) counts[write.collection] = (Number(counts[write.collection]) || 0) + 1;
        }
        counts.audit = (Number(counts.audit) || 0) + 1;
      }
      if (rowIndex) {
        for (const write of rowWrites) {
          if (write.created && !rowIndex[write.collection].includes(write.id)) rowIndex[write.collection].push(write.id);
        }
        if (!rowIndex.audit.includes(auditId)) rowIndex.audit.push(auditId);
      }
      const logEntry = {
        rev: nextRev,
        rows: rowWrites.map((write) => [
          write.collection,
          write.id,
          write.v,
          rowHash(write.data),
          write.before ? Number(write.before.v) || 1 : null,
          write.before ? rowHash(write.before) : null,
        ]),
        gone: [],
      };
      await store.update((next) => {
        const nowMs = Date.now();
        const kept = {};
        const heldImports = next.bulkImports && typeof next.bulkImports === 'object' ? next.bulkImports : {};
        for (const [key, one] of Object.entries(heldImports)) {
          if (key !== token && one && Number(one.expiresAt) > nowMs && Object.keys(kept).length < BULK_IMPORT_KEEP - 1) kept[key] = one;
        }
        next.bulkImports = kept;
        next.bulkImportLast = { at: stampAt, by: actorEmail, summary: planned.summary };
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : {};
        ws.auditSeq = Math.max(Number(ws.auditSeq) || 0, seq);
        next.workspace = ws;
        if (counts) next.rowCounts = counts;
        if (rowIndex) next.rowIndex = rowIndex;
        next.rowLog = [...(Array.isArray(db.rowLog) ? db.rowLog : []), logEntry].slice(-64);
        next.rev = nextRev;
        next.updatedAt = stampAt;
        next.updatedBy = caller.email || 'office';
      });
    } else {
      await store.update((next) => {
        const nowMs = Date.now();
        const kept = {};
        const heldImports = next.bulkImports && typeof next.bulkImports === 'object' ? next.bulkImports : {};
        for (const [key, one] of Object.entries(heldImports)) {
          if (key !== token && one && Number(one.expiresAt) > nowMs && Object.keys(kept).length < BULK_IMPORT_KEEP - 1) kept[key] = one;
        }
        next.bulkImports = kept;
        next.bulkImportLast = { at: stampAt, by: actorEmail, summary: planned.summary };
        const ws = next.workspace && typeof next.workspace === 'object' ? { ...next.workspace } : {};
        const updatedCustomers = new Map(planned.plan.customers.filter((one) => one.op === 'update').map((one) => [one.id, one.data]));
        const oldCustomers = Array.isArray(ws.customers) ? ws.customers : [];
        const newCustomers = planned.plan.customers.filter((one) => one.op === 'create').map((one) => one.data);
        ws.customers = [...newCustomers, ...oldCustomers.map((one) => updatedCustomers.get(String(one && one.id)) || one)];
        const roof = ws.roofing && typeof ws.roofing === 'object' ? { ...ws.roofing } : {};
        const oldJobs = Array.isArray(roof.workOrders) ? roof.workOrders : [];
        const newJobs = planned.plan.jobs.filter((one) => one.op === 'create').map((one) => one.data);
        roof.workOrders = [...newJobs, ...oldJobs];
        ws.roofing = roof;
        ws.audit = [auditLine, ...(Array.isArray(ws.audit) ? ws.audit : [])];
        ws.auditSeq = Math.max(Number(ws.auditSeq) || 0, seq);
        next.workspace = ws;
        next.rowLog = [];
        next.rev = nextRev;
        next.updatedAt = stampAt;
        next.updatedBy = caller.email || 'office';
      });
    }
    try {
      await realtime?.publish?.(companyRoom(live, caller.email), 'workspace', { rev: nextRev });
    } catch (err) {
      /* live refresh is best effort */
    }
    return json(200, {
      ok: true,
      summary: planned.summary,
      issues: planned.issues.slice(0, 50),
      issueTotal: planned.issueTotal,
      samples: planned.samples,
      rev: nextRev,
      at: stampAt,
      audit: auditLine.ref,
    });
  }

  /* A signed-in person sends a support request from the Support screen. The
     office keeps it in one list, writes an audit line and posts an office alert.
     A customer or crew member only gets their own requests back on GET /api/state. */
  if (first === 'support' && second === 'request' && method === 'POST' && !third) {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to send a support request.' });
    if (who.role !== 'customer' && !isWorkingStaff(who)) return json(403, { ok: false, error: 'Your account is still with the hiring desk.' });
    if (who.role !== 'customer' && who.via !== 'sso' && !who.twoFactor && (await officeNeedsTwoFactor())) {
      return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to send a support request.' });
    }
    const payload = await readJson(request);
    const topics = ['Account or sign-in', 'Billing or subscription', 'Auction or bid', 'Work order or job', 'Payroll or payout', 'Technical problem', 'Accessibility request', 'Other'];
    const topic = topics.includes(String(payload?.topic || '')) ? String(payload.topic) : 'Other';
    const priority = String(payload?.priority || '') === 'High' ? 'High' : 'Normal';
    const details = safeText(payload?.details, 2000);
    if (details.length < 10) return json(400, { ok: false, error: 'Tell us what you need help with (at least 10 characters).' });
    const email = lower(who.email);
    let saved = null;
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
      const held = listOf(ws.supportRequests);
      const used = held.reduce((max, row) => {
        const match = String(row?.id || '').match(/^SR-(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, Number(ws.supportSeq) || 0);
      const seq = used + 1;
      const at = new Date().toISOString();
      saved = {
        id: `SR-${String(seq).padStart(4, '0')}`,
        at,
        byName: safeText(who.name || email, 80),
        byEmail: email,
        byRole: who.role,
        topic,
        priority,
        details,
        status: 'Open',
      };
      ws.supportSeq = seq;
      ws.supportRequests = [saved, ...held].slice(0, 200);
    });
    const alert = {
      id: `AL-${randomId(4)}`,
      tone: saved.priority === 'High' ? 'warn' : 'info',
      title: 'Support request',
      body: `${saved.id} \u00B7 ${saved.byName || email} \u00B7 ${saved.topic} \u00B7 ${saved.details.slice(0, 100)}`,
      at: saved.at,
      read: false,
      icon: 'chat',
      link: '#/support',
      roles: ['admin', 'sales'],
      kind: 'support_request',
      contractorId: '',
      customerEmail: '',
      salesId: '',
      salesEmail: '',
      action: null,
    };
    if (rows) {
      await rows.writeRow('alerts', alert.id, alert, 1, 0).catch(() => null);
      await store.update((next) => {
        if (next.rowCounts && Number.isFinite(Number(next.rowCounts.alerts))) next.rowCounts.alerts = Number(next.rowCounts.alerts) + 1;
      }).catch(() => null);
    } else {
      await store.update((next) => {
        const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : (next.workspace = {});
        ws.alerts = [alert, ...listOf(ws.alerts)].slice(0, 200);
      }).catch(() => null);
    }
    let auditRef = '';
    try {
      const line = await officeAudit(who, 'Support request sent', saved.id, `${saved.topic} \u00B7 ${saved.priority}`);
      auditRef = line.ref || '';
    } catch (err) {
      /* the request is saved even if the audit write missed */
    }
    return json(200, { ok: true, request: saved, audit: auditRef });
  }

  /* Office resolves or reopens a support request. The request list is written
     only by this route and the send route, so a stale device copy cannot drop
     or rewrite one. */
  if (first === 'support' && second === 'request' && third === 'resolve' && method === 'POST') {
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to update a support request.' });
    if (who.role !== 'admin' && who.role !== 'sales') {
      return json(403, { ok: false, error: 'Only an administrator or sales can resolve support requests.' });
    }
    if (who.via !== 'sso' && !who.twoFactor && (await officeNeedsTwoFactor())) {
      return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to resolve support requests.' });
    }
    const payload = await readJson(request);
    const id = safeText(payload?.id, 40);
    const status = String(payload?.status || '') === 'Open' ? 'Open' : 'Resolved';
    if (!/^SR-\d+$/i.test(id)) return json(400, { ok: false, error: 'Pick a support request to update.' });
    let saved = null;
    await store.update((next) => {
      const ws = next.workspace && typeof next.workspace === 'object' ? next.workspace : null;
      if (!ws) return;
      const held = listOf(ws.supportRequests);
      const at = new Date().toISOString();
      const name = safeText(who.name || who.email || 'Office', 80);
      ws.supportRequests = held.map((row) => {
        if (!row || String(row.id || '').toUpperCase() !== id.toUpperCase()) return row;
        saved = {
          ...row,
          status,
          resolvedAt: status === 'Resolved' ? at : '',
          resolvedBy: status === 'Resolved' ? name : '',
          updatedAt: at,
        };
        return saved;
      });
    });
    if (!saved) return json(404, { ok: false, error: 'That support request is no longer on file.' });
    let auditRef = '';
    try {
      const line = await officeAudit(who, saved.status === 'Resolved' ? 'Support request resolved' : 'Support request reopened', saved.id, `${saved.topic} \u00B7 ${saved.priority}`);
      auditRef = line.ref || '';
    } catch (err) {
      /* the request is updated even if the audit write missed */
    }
    return json(200, { ok: true, request: saved, audit: auditRef });
  }

  if (first === 'state') {
    if (method === 'GET') {
      /* The workspace holds every customer, quote, invoice and receipt. Staff get
         it whole; a customer gets only their own file and the public market. */
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to read the workspace.' });
      if (!isWorkingStaff(caller) && caller.role !== 'customer') return json(403, { ok: false, error: 'Your account is still with the hiring desk.' });
      if (caller.role !== 'customer' && caller.via !== 'sso' && !caller.twoFactor && (await officeNeedsTwoFactor())) {
        return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to open the office.' });
      }
      const db = await store.read();
      /* An office read is also a chance to email the reminder for any online
         booking that has waited too long for confirmation. Nothing is written
         unless a reminder is due. */
      if (caller.role !== 'customer' && email) {
        await sweepBookingReminders({ store, email, appOrigin, ownerEmail: auth?.ownerEmail || '', db }).catch(() => null);
      }
      const scoped = caller.role === 'customer';
      const staffRole = caller.role === 'contractor' || caller.role === 'worker';
      const salesRole = caller.role === 'sales';
      const roleScoped = scoped || staffRole || salesRole;
      /* A phone opening the office without its big lists needs only the three
         lists that travel whole, plus how many records sit in each list. Those
         counts are kept in the office record by every save, so a page open
         reads three lists instead of every row of every list. Only the full
         office reads lean: a scoped role reads its own smaller workspace. */
      const leanWanted = !roleScoped && !roleOf(db.workspace, caller) && Boolean(rows) && url.searchParams.get('lean') === '1';
      const counted = leanWanted && isRowCounts(db.rowCounts);
      const tables = rows ? (counted ? await rows.readSome(KEPT_IN_LEAN) : await rows.readAll()) : null;
      if (counted) {
        const held = db.rowCounts;
        const sums = await officeMoneySums(rows, db.rev, db.workspace);
        return json(200, {
          ok: true,
          lean: true,
          rev: db.rev,
          sums: sumsFor(sums, caller),
          data: leanFrom(db.workspace, tables, held),
          counts: { customers: Number(held.customers) || 0, workOrders: Number(held.workOrders) || 0, invoices: Number(held.invoices) || 0 },
          /* How many records sit in each paged list, so a screen can say "200 of
             250" without reading a row. The three big lists ride in `counts`. */
          totals: Object.fromEntries(
            ['documents', 'escrows', 'purchaseOrders', 'audit', 'payrollRuns', 'payrollEmployees', 'messengerThreads', 'alerts', 'roofingQuotes', 'roofingEstimates', 'roofingContractors', 'roofingReviews'].map((name) => [name, Number(held[name]) || 0]),
          ),
          reviewAsk: reviewAskOf(db),
          updatedBy: db.updatedBy,
        });
      }
      /* The three biggest collections live in rows of their own; the record holds
         the rest. A page reads the same assembled office either way. */
      const moved = hasRows(tables);
      const live = moved ? assemble(db.workspace, tables) : prepareAudit(db.workspace);
      /* A phone opening the office asks for the rest first and the three big
         lists a page at a time after it, so no single answer carries them all.
         The document room, the escrow portal and the orders are not paged, so
         they travel with the rest. */
      if (leanWanted) {
        const parts = split(live);
        const sums = await officeMoneySums(rows, db.rev, db.workspace);
        return json(200, {
          ok: true,
          lean: true,
          rev: db.rev,
          sums: sumsFor(sums, caller),
          data: leanData(db.workspace, tables),
          counts: { customers: parts.tables.customers.length, workOrders: parts.tables.workOrders.length, invoices: parts.tables.invoices.length },
          totals: { documents: parts.tables.documents.length, escrows: parts.tables.escrows.length, purchaseOrders: parts.tables.purchaseOrders.length, audit: parts.tables.audit.length },
          reviewAsk: reviewAskOf(db),
          updatedBy: db.updatedBy,
        });
      }
      return json(200, {
        ok: true,
        rev: db.rev,
        data: dataForRole(live, caller),
        reviewAsk: reviewAskOf(db),
        updatedBy: db.updatedBy,
        ...(roleScoped ? { scoped: staffRole ? caller.role : salesRole ? 'sales' : 'customer' } : {}),
      });
    }
    if (method === 'PUT') {
      const payload = await readJson(request);
      const who = await personNow();
      if (!who) return json(401, { ok: false, error: 'Sign in to save the workspace.' });
      if (!isWorkingStaff(who) && who.role !== 'customer') return json(403, { ok: false, error: 'Your account is still with the hiring desk.' });
      if (who.role !== 'customer' && who.via !== 'sso' && !who.twoFactor && (await officeNeedsTwoFactor())) {
        return json(403, { ok: false, twoFactorRequired: true, error: 'Your office requires two-factor. Set it up to save the office.' });
      }
      const db = await store.read();
      const baseRev = Number(payload.baseRev);
      const scoped = who.role === 'customer';
      const staffScoped = who.role === 'contractor' || who.role === 'worker';
      const salesRole = who.role === 'sales';
      const by = who?.email || 'office';
      const tables = rows ? await rows.readAll() : null;
      const moved = hasRows(tables);
      const live = moved ? assemble(db.workspace, tables) : db.workspace;
      /* A list a phone has only part of (it opens a page at a time and never
         asked for the rest) is left whole: a row the phone never read is not a
         row it deleted. */
      const holding = new Set(
        (Array.isArray(payload.holding) ? payload.holding : []).filter((name) => rows && rows.COLLECTIONS.includes(name)),
      );
      /* The rows this device edited and the rows it removed, list by list. A save
         that names them does not need the whole list: the rows it never read are
         left exactly as they are. */
      const changedRows = payload.changedRows && typeof payload.changedRows === 'object' ? payload.changedRows : null;
      /* A phone can send only the parts of the office that changed since its last
         save; those parts are laid over the office as it is now and everything
         else is left exactly as it is. */
      const partial = payload.partial === true;
      let workspace;
      if (staffScoped) {
        /* A partner or crew save is merged into the office copy by allowlist:
           the scoped copy in the browser never carries the office's private
           lists, so laying it over the office whole would drop them. */
        const roleMerged = mergeStaffWorkspace(live, payload, who);
        if (!roleMerged.ok) return json(403, { ok: false, error: roleMerged.error || 'That change is not allowed.' });
        workspace = roleMerged.workspace;
      } else {
      if (salesRole && Array.isArray(payload.removed)) {
        const hiddenIds = new Set(listOf(live.audit).filter((line) => line && PARTNER_TRAIL_HIDDEN.test(`${line.action || ''} ${line.outcome || ''}`)).map((line) => String(line.id || line.ref || '')));
        payload.removed = payload.removed.filter((key) => {
          const name = String(key);
          if (!name.startsWith('audit/')) return true;
          return !hiddenIds.has(name.slice('audit/'.length));
        });
      }
      let given = payload.data;
      if (partial && given && typeof given === 'object') {
        const merged = { ...live };
        for (const key of Object.keys(given)) {
          /* A list this device holds only a page of is never laid over the office:
             its copy is a page, and laying a page over the whole list would drop
             every record the page did not reach. The audit trail is the one list
             laid over the office when a phone holds only a page of it: the rule
             below puts every live line back, so a new line the phone made is kept
             and no line is lost. */
          if (holding.has(key) && key !== 'audit') continue;
          /* A partial save cannot empty a list. A device that never read the list
             sends it empty, and laying that over the office would delete every
             record in it. A record is removed by name, through `removed`. */
          if (Array.isArray(given[key]) && !given[key].length && Array.isArray(merged[key]) && merged[key].length) continue;
          merged[key] = given[key];
        }
        for (const key of Array.isArray(payload.removed) ? payload.removed : []) {
          /* A whole list is never deleted by a partial save. A device that holds
             only a page of the office has no copy of the list, so it reports the
             list as gone; that is not the office losing every record in it. A
             record is removed by name, one at a time. */
          if (rows && rows.COLLECTIONS.includes(key)) continue;
          delete merged[key];
        }
        given = merged;
      }
      workspace = given;
      if (scoped) {
        const merged = mergeCustomerWorkspace(live, given, who);
        if (!merged.ok) return json(403, { ok: false, error: merged.error || 'That change is not allowed.' });
        workspace = merged.workspace;
      } else if (salesRole) {
        workspace = restoreSalesHidden(live, workspace, who);
      }
      }
      /* Only an administrator changes the role table. Any other save keeps the
         table the office already holds, so a screen role cannot be invented or
         handed out through a normal office save. */
      if (who.role !== 'admin' && workspace && typeof workspace === 'object') {
        const livePerm = live && live.permissions && typeof live.permissions === 'object' ? live.permissions : {};
        const givenPerm = workspace.permissions && typeof workspace.permissions === 'object' ? workspace.permissions : {};
        workspace.permissions = { ...givenPerm, roles: cloneJson(livePerm.roles || {}), people: cloneJson(livePerm.people || {}) };
      }
      /* A person with a custom role never changes, or wipes, the lists their
         screens hide: payroll, money lists and the audit trail stay as the
         office holds them. */
      workspace = restoreScreenHidden(live, workspace, roleOf(live, who));
      /* The retention rules and the last run belong to the office: the owner
         sets them on the retention route. A device save never changes or wipes
         them, so an old copy of the office cannot switch a rule off. */
      if (workspace && typeof workspace === 'object') {
        const heldRetention = live && live.retention && typeof live.retention === 'object' ? live.retention : null;
        if (heldRetention) workspace.retention = cloneJson(heldRetention);
        else delete workspace.retention;
        /* Custom field definitions belong to the office: only the administrator
           route changes them. A device save keeps the definitions the office
           holds, so a form save can never rename, drop or invent a field. */
        const heldFields = live && Array.isArray(live.customFields) ? live.customFields : null;
        if (heldFields) workspace.customFields = cloneJson(heldFields);
        else delete workspace.customFields;
        /* The invoice approval rule and decisions belong to the office: only the
           approvals route changes them. A device save keeps the office copy, so
           a screen save cannot switch the rule off or approve its own invoice. */
        const heldApprovals = live && live.approvals && typeof live.approvals === 'object' && !Array.isArray(live.approvals) ? live.approvals : null;
        if (heldApprovals) workspace.approvals = cloneJson(heldApprovals);
        else delete workspace.approvals;
        /* Vendor reviews belong to the office: only the vendor review route
           changes them. A device save keeps the office copy, so an old copy of
           the office cannot wipe or rewrite the last check dates. */
        const heldVendorReviews = live && live.vendorReviews && typeof live.vendorReviews === 'object' && !Array.isArray(live.vendorReviews) ? live.vendorReviews : null;
        if (heldVendorReviews) workspace.vendorReviews = cloneJson(heldVendorReviews);
        else delete workspace.vendorReviews;
        /* Dependency checks belong to the office: only the dependency check
           route changes them. A device save keeps the office copy, so an old
           copy of the office cannot wipe or rewrite the recorded checks. */
        const heldDependencyChecks = live && Array.isArray(live.dependencyChecks) ? live.dependencyChecks : null;
        if (heldDependencyChecks) workspace.dependencyChecks = cloneJson(heldDependencyChecks);
        else delete workspace.dependencyChecks;
        /* PCI answer signatures belong to the office: only the PCI sign route
           changes them. A device save keeps the office copy, so an old copy of
           the office cannot wipe or rewrite a yearly sign-off. */
        const heldPciAttestations = live && Array.isArray(live.pciAttestations) ? live.pciAttestations : null;
        if (heldPciAttestations) workspace.pciAttestations = cloneJson(heldPciAttestations);
        else delete workspace.pciAttestations;
        /* GDPR and PIPEDA pack signatures belong to the office: only the pack
           sign route changes them. A device save keeps the office copy. */
        const heldGdprAttestations = live && Array.isArray(live.gdprAttestations) ? live.gdprAttestations : null;
        if (heldGdprAttestations) workspace.gdprAttestations = cloneJson(heldGdprAttestations);
        else delete workspace.gdprAttestations;
        /* Written policy signatures and the HIPAA decision belong to the office:
           only their routes change them. A device save keeps the office copy. */
        const heldPolicySignoffs = live && live.policySignoffs && typeof live.policySignoffs === 'object' ? live.policySignoffs : null;
        if (heldPolicySignoffs) workspace.policySignoffs = cloneJson(heldPolicySignoffs);
        else delete workspace.policySignoffs;
        const heldHipaaDecision = live && live.hipaaDecision && typeof live.hipaaDecision === 'object' ? live.hipaaDecision : null;
        if (heldHipaaDecision) workspace.hipaaDecision = cloneJson(heldHipaaDecision);
        else delete workspace.hipaaDecision;
        /* The audit read log belongs to the office: only the audit routes write
           it. A device save keeps the office copy, so an old copy of the office
           cannot wipe or rewrite who read the trail. */
        const heldAuditReads = live && Array.isArray(live.auditReads) ? live.auditReads : null;
        if (heldAuditReads) workspace.auditReads = cloneJson(heldAuditReads);
        else delete workspace.auditReads;
        /* Support tiers are edited by an administrator on the Support screen.
           A save from any other role keeps the tiers the office already holds. */
        const heldTiers = live && Array.isArray(live.supportTiers) ? live.supportTiers : null;
        if (who.role !== 'admin') {
          if (heldTiers) workspace.supportTiers = cloneJson(heldTiers);
          else delete workspace.supportTiers;
        }
        /* Support requests are written only by the support request route. A
           device save keeps the office list so a stale copy cannot drop one. */
        const heldSupportRequests = live && Array.isArray(live.supportRequests) ? live.supportRequests : null;
        if (heldSupportRequests) workspace.supportRequests = cloneJson(heldSupportRequests);
        else delete workspace.supportRequests;
      }
      /* The ad guard runs before any row is written, so a locked tier or a
         cleaned ad is what reaches both the rows and the office record. */
      workspace = adGuardWorkspace(workspace, live, who);
      /* The daily safety rules run here too, so a save made without the
         sign-off sheet cannot add progress or crew log rows for a field job,
         and old sign-offs are never rewritten or removed. */
      workspace = safetyGuardWorkspace(workspace, live, who);
      workspace = storeGuardWorkspace(workspace, live, who);
      /* The trail is append-only: leaving a line out of a save never removes it.
         A device whose copy of the trail is older than the last line sends the
         lines it knows, and the lines written after it read would otherwise be
         dropped. A line is removed only when the save names it, as
         "audit/<id>" in `removed`, so a removal is always deliberate and the
         chain check still names it. */
      if (rows && workspace && typeof workspace === 'object') {
        const names = new Set(
          (Array.isArray(payload.removed) ? payload.removed : [])
            .map((key) => String(key))
            .filter((key) => key.startsWith('audit/'))
            .map((key) => key.slice('audit/'.length)),
        );
        const givenAudit = Array.isArray(workspace.audit) ? workspace.audit : [];
        const given = new Set(givenAudit.map((line) => String((line && (line.id || line.ref)) || '')));
        const keptLines = listOf(live && live.audit).filter((line) => {
          const id = String((line && (line.id || line.ref)) || '');
          if (!id || given.has(id)) return false;
          return !names.has(id);
        });
        if (keptLines.length) workspace.audit = [...givenAudit, ...keptLines];
      }

      /* A frozen line cannot be changed or removed by a save. The lines the office
         held at the freeze are put back exactly as they were; a line written after
         the freeze goes through, because the trail still has to grow. */
      const sealed = db.auditFreeze && db.auditFreeze.at ? db.auditFreeze : null;
      if (rows && sealed && workspace && typeof workspace === 'object') {
        const frozenAt = String(sealed.at);
        const byId = new Map(listOf(live && live.audit).map((line) => [String(line && (line.id || line.ref)), line]));
        const keptLines = new Map();
        for (const line of listOf(workspace.audit)) {
          const id = String(line && (line.id || line.ref));
          if (String((line && line.at) || '') > frozenAt) {
            keptLines.set(id, line);
            continue;
          }
          const officeLine = byId.get(id);
          keptLines.set(id, officeLine ? { ...line, ...officeLine } : line);
        }
        for (const [id, line] of byId) {
          if (String((line && line.at) || '') > frozenAt) continue;
          if (!keptLines.has(id)) keptLines.set(id, line);
        }
        workspace.audit = [...keptLines.values()];
      }

      /* A save that carries no list for a collection cannot be the office losing
         every record in it. A device that holds only a page of the office sends
         no list at all, and the rows it never read stay exactly as they are. */
      if (rows && tables && workspace && typeof workspace === 'object') {
        const incoming = split(workspace).tables;
        for (const collection of rows.COLLECTIONS) {
          if (!(incoming[collection] || []).length && (tables[collection] || []).length) holding.add(collection);
        }
      }
      let puts = [];
      let dels = [];
      let undoEntries = [];
      const keptConflicts = [];
      if (rows) {
        const fresh = Number.isFinite(baseRev) && baseRev === Number(db.rev);
        /* What each row was when this client took its copy. The office record
           keeps the row changes of the last sixty-four saves, each with the
           value the row had before that save, so the old value can be worked
           out without a snapshot object per save. A client older than the log is
           asked to read the office again, the way it was when the snapshots ran
           out: it hears about the delay instead of writing over someone's work. */
        const log = moved && Array.isArray(db.rowLog) ? db.rowLog : [];
        const covered = fresh || (Number.isFinite(baseRev) && log.length > 0 && Number(baseRev) >= Number(db.rev) - log.length);
        const atBase = new Map();
        if (!fresh) {
          /* The earliest change after the client's copy holds that copy's value:
             the log runs oldest first, so the first sighting wins. */
          for (const entry of log) {
            if (Number(entry.rev) <= Number(baseRev || 0)) continue;
            for (const row of entry.rows || []) {
              const key = `${row[0]}/${row[1]}`;
              if (!atBase.has(key)) atBase.set(key, { v: row[4] ?? null, h: row[5] ?? null });
            }
            for (const row of entry.gone || []) {
              const key = `${row[0]}/${row[1]}`;
              if (!atBase.has(key)) atBase.set(key, { v: row[2] ?? null, h: row[3] ?? null });
            }
          }
        }
        /* The row as the client was given it, or null when it did not exist yet. */
        const wasAt = (collection, id, found) => {
          const hit = atBase.get(`${collection}/${id}`);
          if (hit) return hit.v === null ? null : { v: hit.v, h: hit.h };
          return found ? { v: found.v, h: rowHash(found.data) } : null;
        };
        if (!moved && !fresh) {
          return json(409, {
            ok: false,
            error: 'Someone else saved this office first.',
            rev: db.rev,
            data: dataForRole(live, who),
            updatedBy: db.updatedBy,
          });
        }
        if (!covered) {
          return json(409, {
            ok: false,
            error: 'Someone else saved this office first.',
            rev: db.rev,
            data: dataForRole(live, who),
            updatedBy: db.updatedBy,
          });
        }
        const incoming = split(workspace);
        /* A save that names the rows it edited is written from those rows alone.
           The list it carries is a page, not the office's list, so the list is
           held: the rows it never read are not rows it deleted. */
        if (changedRows) {
          for (const [collection, part] of Object.entries(changedRows)) {
            if (!rows.COLLECTIONS.includes(collection)) continue;
            incoming.tables[collection] = (Array.isArray(part && part.rows) ? part.rows : []).filter(
              (row) => row && typeof row.id === 'string',
            );
            holding.add(collection);
          }
        }
        const serverRest = split(live).rest;
        /* Which parts of the record this save changes, and whether someone else
           changed one of them after this device loaded. */
        const partsBefore = db.parts && typeof db.parts === 'object' ? db.parts : {};
        const beforeParts = partMap(serverRest);
        const incomingParts = partMap(incoming.rest);
        const changedParts = [...new Set([...Object.keys(beforeParts), ...Object.keys(incomingParts)])].filter(
          (path) => beforeParts[path] !== incomingParts[path],
        );
        if (!fresh && !scoped && !staffScoped && !salesRole) {
          const stale = changedParts.filter((path) => Number(partsBefore[path] || 0) > Number(baseRev || 0));
          if (stale.length) {
            return json(409, {
              ok: false,
              error: `Someone else changed ${partTitle(stale[0])} first.`,
              part: stale[0],
              rev: db.rev,
              data: dataForRole(live, who),
              updatedBy: db.updatedBy,
            });
          }
        }
        if (!fresh && !partial && JSON.stringify(incoming.rest) !== JSON.stringify(serverRest)) {
          return json(409, {
            ok: false,
            error: 'Someone else changed the office settings first.',
            rev: db.rev,
            data: dataForRole(live, who),
            updatedBy: db.updatedBy,
          });
        }
        if (!moved) {
          /* The first save after this build splits the record's big lists into
             rows, every row once, each with the place it held. */
          for (const collection of rows.COLLECTIONS) {
            const list = incoming.tables[collection] || [];
            for (let index = 0; index < list.length; index += 1) {
              const data = list[index];
              if (!data || typeof data !== 'object' || typeof data.id !== 'string') continue;
              puts.push({ collection, id: data.id, data, v: 1, o: index });
            }
          }
        } else {
          /* A record someone else changed first is not written and not dropped:
             everything else in this save still goes, and the person is told that
             one record was kept as the other person left it. */
          const conflicts = [];
          for (const collection of rows.COLLECTIONS) {
            const liveRows = tables[collection] || [];
            const liveMap = new Map(liveRows.filter((row) => row && row.id).map((row) => [row.id, row]));
            const seen = new Set();
            const ordered = incoming.tables[collection] || [];
            for (let index = 0; index < ordered.length; index += 1) {
              const data = ordered[index];
              if (!data || typeof data !== 'object' || typeof data.id !== 'string') continue;
              seen.add(data.id);
              const found = liveMap.get(data.id);
              const hash = rowHash(data);
              if (found && rowHash(found.data) === hash) continue;
              const was = wasAt(collection, data.id, found);
              /* The client's copy of this row is exactly what it was given, so
                 this person never touched it: a change by someone else is left
                 alone instead of being overwritten. */
              if (was && was.h === hash) continue;
              if (!found) {
                if (was) {
                  conflicts.push({ collection, id: data.id, gone: true });
                  continue;
                }
                puts.push({ collection, id: data.id, data, v: 1, o: index, before: null });
                continue;
              }
              if (!was || was.v === found.v) {
                puts.push({ collection, id: data.id, data, v: found.v + 1, o: index, before: { v: found.v, h: rowHash(found.data) } });
                continue;
              }
              conflicts.push({ collection, id: data.id, row: found.data });
            }
            for (const [id, found] of liveMap) {
              if (seen.has(id)) continue;
              if (holding.has(collection)) continue;
              const was = wasAt(collection, id, found);
              /* A record this device never held was made after it loaded: it is
                 not a record this device dropped, so it stays. */
              if (!was) continue;
              if (was.v === found.v || was.h === rowHash(found.data)) {
                dels.push({ collection, id, before: { v: found.v, h: rowHash(found.data) } });
                continue;
              }
              conflicts.push({ collection, id, row: found.data });
            }
          }
          /* The rows this device removed, named one at a time. A row someone
             else changed first is kept, as everywhere else in this save. */
          if (changedRows) {
            for (const [collection, part] of Object.entries(changedRows)) {
              if (!rows.COLLECTIONS.includes(collection)) continue;
              const liveMap = new Map((tables[collection] || []).filter((row) => row && row.id).map((row) => [row.id, row]));
              for (const name of Array.isArray(part && part.gone) ? part.gone : []) {
                const id = String(name);
                const found = liveMap.get(id);
                if (!found) continue;
                const was = wasAt(collection, id, found);
                if (was && was.v !== found.v && was.h !== rowHash(found.data)) {
                  conflicts.push({ collection, id, row: found.data });
                  continue;
                }
                dels.push({ collection, id, before: { v: found.v, h: rowHash(found.data) } });
              }
            }
          }
          if (conflicts.length) keptConflicts.push(...conflicts);
        }
        /* A save that changes nothing writes nothing. The app sends one when it
           has just read the office, and writing the record back unchanged costs
           two storage calls and a new revision for no reason. A record that has
           no ids for its rows yet is not left as it is: the next save fills
           them in, so every request after that lists nothing. */
        const idsReady = Boolean(db.rowIndex && typeof db.rowIndex === 'object');
        if (!puts.length && !dels.length && !changedParts.length && !keptConflicts.length && moved && idsReady) {
          return json(200, { ok: true, rev: db.rev, updatedBy: db.updatedBy, unchanged: true });
        }
      /* Every save re-seals the trail, so the lines just written are watched too.
         An automatic seal moves with each save; a seal a person made never moves,
         and it is the one a save cannot get past. */
      const sealAfterSave = async () => {
        if (!rows) return;
        const fresh = await store.read();
        const held = fresh.auditFreeze && fresh.auditFreeze.at ? fresh.auditFreeze : null;
        if (held && held.auto === false) return;
        const written = await rows.readCollection('audit').catch(() => []);
        const lines = written.filter((row) => row && row.data).map((row) => row.data);
        if (!lines.length) return;
        const result = await verifyAuditChain(lines).catch(() => null);
        if (!result || !result.ok) return;
        const at = new Date().toISOString();
        const newest = lines[lines.length - 1];
        await store.update((next) => {
          if (next.auditFreeze && next.auditFreeze.at && next.auditFreeze.auto === false) return;
          const before = next.auditFreeze && next.auditFreeze.at ? next.auditFreeze : null;
          next.auditFreeze = {
            at,
            lines: Number(result.lines) || lines.length,
            lastHash: String((newest && newest.hash) || ''),
            by: 'the office',
            auto: true,
            times: (Number(before && before.times) || 0) + 1,
            since: String((before && before.since) || (before && before.at) || at),
          };
        });
        return 1;
      };
        /* A save that carries pictures is checked against the photo store first,
           so a full store stops the save before any of it is written. */
        let photoStore = null;
        if (photos && typeof photos.stats === 'function') {
          const carrying = puts.filter((op) =>
            typeof photos.holdsPicture === 'function' ? photos.holdsPicture(op.data) : true,
          );
          if (carrying.length) {
            photoStore = await photos.stats();
            if (photoStore.full) {
              return json(413, {
                ok: false,
                error: `The photo store is full (${sizeText(photoStore.used)} of ${sizeText(photoStore.quota)}). Remove old pictures, then send this one again.`,
                photo: photoStore,
              });
            }
          }
        }
        let photoBytesAdded = 0;
        for (const op of puts) {
          if (!photos) break;
          const taken = await photos.extract(op.data).catch(() => null);
          if (taken) photoBytesAdded += Number(taken.bytes) || 0;
        }
        /* Every storage write this save makes is counted, so a test can hold the
           office to the number: one for each row, one for the record. */
        let storageWrites = 0;
        /* Customer rows, invoice rows, pay run rows, payroll person rows, job
           rows, roofing quote rows, purchase order rows, escrow rows and audit
           lines are written inside the serialized record write below, so the
           office can take their locks against its own record first. */
        let customerPuts = puts.filter((op) => op.collection === 'customers');
        let contractorPuts = puts.filter((op) => op.collection === 'roofingContractors');
        let threadPuts = puts.filter((op) => op.collection === 'messengerThreads');
        let reviewPuts = puts.filter((op) => op.collection === 'roofingReviews');
        let docPuts = puts.filter((op) => op.collection === 'documents');
        let invoicePuts = puts.filter((op) => op.collection === 'invoices');
        let alertPuts = puts.filter((op) => op.collection === 'alerts');
        let payRunPuts = puts.filter((op) => op.collection === 'payrollRuns');
        let employeePuts = puts.filter((op) => op.collection === 'payrollEmployees');
        let estimatePuts = puts.filter((op) => op.collection === 'roofingEstimates');
        let jobPuts = puts.filter((op) => op.collection === 'workOrders');
        let quotePuts = puts.filter((op) => op.collection === 'roofingQuotes');
        let poPuts = puts.filter((op) => op.collection === 'purchaseOrders');
        let escrowPuts = puts.filter((op) => op.collection === 'escrows');
        let auditPuts = puts.filter((op) => op.collection === 'audit');
        for (const op of puts) {
          if (op.collection === 'customers' || op.collection === 'roofingContractors' || op.collection === 'messengerThreads' || op.collection === 'roofingReviews' || op.collection === 'documents' || op.collection === 'alerts' || op.collection === 'audit' || op.collection === 'invoices' || op.collection === 'payrollRuns' || op.collection === 'payrollEmployees' || op.collection === 'roofingEstimates' || op.collection === 'workOrders' || op.collection === 'roofingQuotes' || op.collection === 'purchaseOrders' || op.collection === 'escrows') continue;
          await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
          storageWrites += 1;
        }
        for (const op of dels) {
          await rows.dropRow(op.collection, op.id);
          storageWrites += 1;
        }
        /* One time for the save and its seal: the two cannot be told apart, so a
           second write cannot be hiding in the gap. */
        const stampAt = new Date().toISOString();
        const rev = Number(db.rev) + 1;
        /* The version of every row after this save, and how many records each
           list holds. The counts ride along in the record write that follows, so
           a phone opening the office is told the counts instead of reading them. */
        const after = {};
        for (const collection of rows.COLLECTIONS) {
          after[collection] = {};
          for (const row of tables && moved ? tables[collection] || [] : []) if (row && row.id) after[collection][row.id] = { v: row.v, h: rowHash(row.data) };
        }
        for (const op of puts) after[op.collection][op.id] = { v: op.v, h: rowHash(op.data) };
        for (const op of dels) delete after[op.collection][op.id];
        /* The counts this request has gathered so far (the rows it just wrote)
           ride in the record write below, so a save costs no meter write of its
           own. The record write that follows is counted by the next request. */
        const metred = typeof usageTake === 'function' ? usageTake() : null;
        /* The record write below is the next call, and the counts are being folded
           into it, so it is counted here too. With that in, the request has put
           all its counts in the save and writes the meter nothing: a save costs
           two calls instead of three. A save that has to be built again on a newer
           record leaves one count waiting, and then the meter is written once, so
           nothing is ever lost. */
        if (metred) {
          /* This request itself is counted here too: the time it has spent so far
             and its one page request, so the caller leaves the end-of-request
             count out (one fold, one signal). A save then costs two counted calls
             instead of three, which is a third less for every save of the day. */
          metred.requests = (Number(metred.requests) || 0) + 1;
          metred.ms = (Number(metred.ms) || 0) + Math.max(0, Date.now() - (Number(startedAt) || Date.now()));
          /* The record write below is counted here, in the counts it carries, and
             the storage is told not to count it again. A save then leaves nothing
             waiting for the meter, so the page view after it writes no meter file
             either: one save, two counted calls, and no third write. */
          metred.writes = (Number(metred.writes) || 0) + 1;
        }
        let statementLocked = [];
        let journalLocked = [];
        let customerLocked = [];
        let contractorLocked = [];
        let threadLocked = [];
        let reviewLocked = [];
        let documentLocked = [];
        let bankLineLocked = [];
        let invoiceLocked = [];
        let heldInvoices = [];
        let alertLocked = [];
        let auditLocked = [];
        let sealNext = null;
        let payRunLocked = [];
        let employeeLocked = [];
        let estimateLocked = [];
        let jobLocked = [];
        let quoteLocked = [];
        let poLocked = [];
        let escrowLocked = [];
        let progressLocked = [];
        try {
        await store.update(async (next) => {
          /* The lock is taken inside this serialized write, against the office's
             own record, so two phones pressing Post in the same second cannot
             both write the same statement line. */
          const lock = lockStatementPosts(next.workspace && next.workspace.accounting, workspace && workspace.accounting);
          statementLocked = lock.locked;
          if (lock.accounting !== (workspace && workspace.accounting)) workspace = { ...workspace, accounting: lock.accounting };
          /* The office's lock on manual journal entries: a typed entry whose day,
             memo and lines the office already holds under another key is refused
             here, inside the write that keeps the record, and the entry the office
             kept is put back when the save did not carry it. */
          const manualLock = lockManualPosts(next.workspace && next.workspace.accounting, workspace && workspace.accounting);
          journalLocked = manualLock.locked;
          if (manualLock.accounting !== (workspace && workspace.accounting)) workspace = { ...workspace, accounting: manualLock.accounting };
          /* The office's lock on typed bank lines: a bank line whose day, memo
             and lines the office already holds under another key is refused
             here, inside the write that keeps the record, and the line the
             office kept is put back when the save did not carry it. */
          const bankLineLock = lockBankLines(next.workspace && next.workspace.accounting, workspace && workspace.accounting);
          bankLineLocked = bankLineLock.locked;
          if (bankLineLock.accounting !== (workspace && workspace.accounting)) workspace = { ...workspace, accounting: bankLineLock.accounting };
          /* The office's lock on customer files: two phones that add the same
             customer keep one record. A customer with the same email address as
             one the office already holds under another number is refused here,
             inside the write that keeps the record, and the phone is told which
             customer the office kept. The refused row is never written. */
          const customerDrops = dels.filter((op) => op.collection === 'customers');
          if (customerPuts.length || customerDrops.length || !next.customerPosts || typeof next.customerPosts !== 'object') {
            const heldNames = next.customerPosts && typeof next.customerPosts === 'object'
              ? new Map(Object.entries(next.customerPosts))
              : customerNamesOf(moved ? (tables.customers || []) : (next.workspace && Array.isArray(next.workspace.customers) ? next.workspace.customers : []));
            const dropped = new Set(customerDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (customerPuts.length) {
              const posts = lockCustomerNames(heldNames, customerPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldCustomer = async (customerId) => {
                if (moved) {
                  const row = (tables.customers || []).find((r) => r && String(r.id) === String(customerId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('customers', String(customerId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && Array.isArray(next.workspace.customers) ? next.workspace.customers : [];
                return list.find((c) => c && String(c.id) === String(customerId)) || null;
              };
              for (const one of posts.locked) {
                one.customer = await heldCustomer(one.heldId);
                one.oldCustomer = await heldCustomer(one.id);
              }
              const refusedNewIds = new Set(posts.locked.filter((one) => !one.oldCustomer).map((one) => String(one.id)));
              if (posts.locked.length) {
                customerLocked = posts.locked;
                if (refusedIds.size) {
                  customerPuts = customerPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'customers' && refusedIds.has(String(op.id))));
                  /* A refused correction leaves the office's own row under the
                     same id in place, so only a refused new row leaves the
                     office's row counts. */
                  for (const id of refusedNewIds) delete after.customers[id];
                }
                /* The first move of an office into rows keeps the customer the
                   office already held when the save did not carry them. */
                if (!moved) {
                  const carried = new Set(customerPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepCustomer = one.customer;
                    if (!keepCustomer || !keepCustomer.id || carried.has(String(keepCustomer.id))) continue;
                    const op = { collection: 'customers', id: String(keepCustomer.id), data: keepCustomer, v: 1, o: customerPuts.length, before: null };
                    customerPuts.push(op);
                    puts.push(op);
                    after.customers[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.customerPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on contractor files: two phones that add the same
             contractor keep one record. A contractor with the same email address
             as one the office already holds under another number is refused here,
             inside the write that keeps the record, and the phone is told which
             contractor the office kept. The refused row is never written. */
          const contractorDrops = dels.filter((op) => op.collection === 'roofingContractors');
          if (contractorPuts.length || contractorDrops.length || !next.contractorPosts || typeof next.contractorPosts !== 'object') {
            const heldNames = next.contractorPosts && typeof next.contractorPosts === 'object'
              ? new Map(Object.entries(next.contractorPosts))
              : contractorNamesOf(moved ? (tables.roofingContractors || []) : (next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.contractors) ? next.workspace.roofing.contractors : []));
            const dropped = new Set(contractorDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (contractorPuts.length) {
              const posts = lockContractorNames(heldNames, contractorPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldContractor = async (contractorId) => {
                if (moved) {
                  const row = (tables.roofingContractors || []).find((r) => r && String(r.id) === String(contractorId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('roofingContractors', String(contractorId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.contractors) ? next.workspace.roofing.contractors : [];
                return list.find((c) => c && String(c.id) === String(contractorId)) || null;
              };
              for (const one of posts.locked) {
                one.contractor = await heldContractor(one.heldId);
                one.oldContractor = await heldContractor(one.id);
              }
              const refusedNewIds = new Set(posts.locked.filter((one) => !one.oldContractor).map((one) => String(one.id)));
              if (posts.locked.length) {
                contractorLocked = posts.locked;
                if (refusedIds.size) {
                  contractorPuts = contractorPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'roofingContractors' && refusedIds.has(String(op.id))));
                  /* A refused correction leaves the office's own row under the
                     same id in place, so only a refused new row leaves the
                     office's row counts. */
                  for (const id of refusedNewIds) delete after.roofingContractors[id];
                }
                /* The first move of an office into rows keeps the contractor the
                   office already held when the save did not carry them. */
                if (!moved) {
                  const carried = new Set(contractorPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepContractor = one.contractor;
                    if (!keepContractor || !keepContractor.id || carried.has(String(keepContractor.id))) continue;
                    const op = { collection: 'roofingContractors', id: String(keepContractor.id), data: keepContractor, v: 1, o: contractorPuts.length, before: null };
                    contractorPuts.push(op);
                    puts.push(op);
                    after.roofingContractors[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.contractorPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on message threads: two phones that start the same
             conversation with the same person keep one thread. A new thread with
             the same party and subject as one the office already holds under
             another number is refused here, inside the write that keeps the
             record, and the phone is told which thread the office kept. */
          const threadDrops = dels.filter((op) => op.collection === 'messengerThreads');
          if (threadPuts.length || threadDrops.length || !next.threadPosts || typeof next.threadPosts !== 'object') {
            const heldNames = next.threadPosts && typeof next.threadPosts === 'object'
              ? new Map(Object.entries(next.threadPosts))
              : threadNamesOf(moved ? (tables.messengerThreads || []) : (next.workspace && next.workspace.messenger && Array.isArray(next.workspace.messenger.threads) ? next.workspace.messenger.threads : []));
            const dropped = new Set(threadDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (threadPuts.length) {
              const posts = lockThreadNames(heldNames, threadPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldThread = async (threadId) => {
                if (moved) {
                  const row = (tables.messengerThreads || []).find((r) => r && String(r.id) === String(threadId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('messengerThreads', String(threadId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.messenger && Array.isArray(next.workspace.messenger.threads) ? next.workspace.messenger.threads : [];
                return list.find((t) => t && String(t.id) === String(threadId)) || null;
              };
              for (const one of posts.locked) {
                one.thread = await heldThread(one.heldId);
                one.oldThread = await heldThread(one.id);
              }
              const refusedNewIds = new Set(posts.locked.filter((one) => !one.oldThread).map((one) => String(one.id)));
              if (posts.locked.length) {
                threadLocked = posts.locked;
                if (refusedIds.size) {
                  threadPuts = threadPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'messengerThreads' && refusedIds.has(String(op.id))));
                  for (const id of refusedNewIds) delete after.messengerThreads[id];
                }
                /* The first move of an office into rows keeps the thread the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(threadPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepThread = one.thread;
                    if (!keepThread || !keepThread.id || carried.has(String(keepThread.id))) continue;
                    const op = { collection: 'messengerThreads', id: String(keepThread.id), data: keepThread, v: 1, o: threadPuts.length, before: null };
                    threadPuts.push(op);
                    puts.push(op);
                    after.messengerThreads[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.threadPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on reviews: two phones that review the same job
             with the same kind of review keep one row. A new review with the
             same job and kind as one the office already holds under another
             number is refused here, inside the write that keeps the record, and
             the phone is told which review the office kept. */
          const reviewDrops = dels.filter((op) => op.collection === 'roofingReviews');
          if (reviewPuts.length || reviewDrops.length || !next.reviewPosts || typeof next.reviewPosts !== 'object') {
            const heldNames = next.reviewPosts && typeof next.reviewPosts === 'object'
              ? new Map(Object.entries(next.reviewPosts))
              : reviewNamesOf(moved ? (tables.roofingReviews || []) : (next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.reviews) ? next.workspace.roofing.reviews : []));
            const dropped = new Set(reviewDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (reviewPuts.length) {
              const posts = lockReviewNames(heldNames, reviewPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldReview = async (reviewId) => {
                if (moved) {
                  const row = (tables.roofingReviews || []).find((r) => r && String(r.id) === String(reviewId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('roofingReviews', String(reviewId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.reviews) ? next.workspace.roofing.reviews : [];
                return list.find((r) => r && String(r.id) === String(reviewId)) || null;
              };
              for (const one of posts.locked) {
                one.review = await heldReview(one.heldId);
                one.oldReview = await heldReview(one.id);
              }
              const refusedNewIds = new Set(posts.locked.filter((one) => !one.oldReview).map((one) => String(one.id)));
              if (posts.locked.length) {
                reviewLocked = posts.locked;
                if (refusedIds.size) {
                  reviewPuts = reviewPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'roofingReviews' && refusedIds.has(String(op.id))));
                  for (const id of refusedNewIds) delete after.roofingReviews[id];
                }
                /* The first move of an office into rows keeps the review the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(reviewPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepReview = one.review;
                    if (!keepReview || !keepReview.id || carried.has(String(keepReview.id))) continue;
                    const op = { collection: 'roofingReviews', id: String(keepReview.id), data: keepReview, v: 1, o: reviewPuts.length, before: null };
                    reviewPuts.push(op);
                    puts.push(op);
                    after.roofingReviews[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.reviewPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on documents: two phones that file the same
             document for the same job keep one row. A new document with the
             same job and name as one the office already holds under another
             number is refused here, inside the write that keeps the record, and
             the phone is told which document the office kept. */
          const docDrops = dels.filter((op) => op.collection === 'documents');
          if (docPuts.length || docDrops.length || !next.documentPosts || typeof next.documentPosts !== 'object') {
            const heldNames = next.documentPosts && typeof next.documentPosts === 'object'
              ? new Map(Object.entries(next.documentPosts))
              : documentNamesOf(moved ? (tables.documents || []) : (next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.documents) ? next.workspace.roofing.documents : []));
            const dropped = new Set(docDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (docPuts.length) {
              const posts = lockDocumentNames(heldNames, docPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldDocument = async (docId) => {
                if (moved) {
                  const row = (tables.documents || []).find((r) => r && String(r.id) === String(docId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('documents', String(docId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.documents) ? next.workspace.roofing.documents : [];
                return list.find((d) => d && String(d.id) === String(docId)) || null;
              };
              for (const one of posts.locked) {
                one.doc = await heldDocument(one.heldId);
                one.oldDoc = await heldDocument(one.id);
              }
              const refusedNewIds = new Set(posts.locked.filter((one) => !one.oldDoc).map((one) => String(one.id)));
              if (posts.locked.length) {
                documentLocked = posts.locked;
                if (refusedIds.size) {
                  docPuts = docPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'documents' && refusedIds.has(String(op.id))));
                  for (const id of refusedNewIds) delete after.documents[id];
                }
                /* The first move of an office into rows keeps the document the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(docPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepDoc = one.doc;
                    if (!keepDoc || !keepDoc.id || carried.has(String(keepDoc.id))) continue;
                    const op = { collection: 'documents', id: String(keepDoc.id), data: keepDoc, v: 1, o: docPuts.length, before: null };
                    docPuts.push(op);
                    puts.push(op);
                    after.documents[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.documentPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on alerts: two phones that raise the same notice
             keep one row. A new alert with the same words, link and audience as
             one the office already holds under another number is refused here,
             inside the write that keeps the record, and the phone is told which
             alert the office kept. */
          const alertDrops = dels.filter((op) => op.collection === 'alerts');
          if (alertPuts.length || alertDrops.length || !next.alertPosts || typeof next.alertPosts !== 'object') {
            const heldNames = next.alertPosts && typeof next.alertPosts === 'object'
              ? new Map(Object.entries(next.alertPosts))
              : alertNamesOf(moved ? (tables.alerts || []) : (next.workspace && Array.isArray(next.workspace.alerts) ? next.workspace.alerts : []));
            const dropped = new Set(alertDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (alertPuts.length) {
              const posts = lockAlertNames(heldNames, alertPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldAlert = async (alertId) => {
                if (moved) {
                  const row = (tables.alerts || []).find((r) => r && String(r.id) === String(alertId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('alerts', String(alertId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && Array.isArray(next.workspace.alerts) ? next.workspace.alerts : [];
                return list.find((a) => a && String(a.id) === String(alertId)) || null;
              };
              for (const one of posts.locked) {
                one.alert = await heldAlert(one.heldId);
                one.oldAlert = await heldAlert(one.id);
              }
              const refusedNewIds = new Set(posts.locked.filter((one) => !one.oldAlert).map((one) => String(one.id)));
              if (posts.locked.length) {
                alertLocked = posts.locked;
                if (refusedIds.size) {
                  alertPuts = alertPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'alerts' && refusedIds.has(String(op.id))));
                  for (const id of refusedNewIds) delete after.alerts[id];
                }
                /* The first move of an office into rows keeps the alert the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(alertPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepAlert = one.alert;
                    if (!keepAlert || !keepAlert.id || carried.has(String(keepAlert.id))) continue;
                    const op = { collection: 'alerts', id: String(keepAlert.id), data: keepAlert, v: 1, o: alertPuts.length, before: null };
                    alertPuts.push(op);
                    puts.push(op);
                    after.alerts[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.alertPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on invoice posts: a new invoice for a job the
             office already has an invoice for is refused here, inside the write
             that keeps the record, and the phone is told which invoice the
             office kept. The refused row is never written. */
          const invoiceDrops = dels.filter((op) => op.collection === 'invoices');
          if (invoicePuts.length || invoiceDrops.length || !next.invoicePosts || typeof next.invoicePosts !== 'object') {
            const heldNames = next.invoicePosts && typeof next.invoicePosts === 'object'
              ? new Map(Object.entries(next.invoicePosts))
              : invoiceNamesOf(moved ? (tables.invoices || []) : (next.workspace && Array.isArray(next.workspace.invoices) ? next.workspace.invoices : []));
            const dropped = new Set(invoiceDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (invoicePuts.length) {
              const posts = lockInvoiceNames(heldNames, invoicePuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              for (const one of posts.locked) {
                let kept = null;
                if (moved) {
                  const row = (tables.invoices || []).find((r) => r && String(r.id) === String(one.heldId));
                  kept = row && row.data ? row.data : null;
                  if (!kept) kept = ((await rows.readRow('invoices', String(one.heldId)).catch(() => null)) || {}).data || null;
                } else {
                  kept = (Array.isArray(next.workspace && next.workspace.invoices) ? next.workspace.invoices : []).find((inv) => inv && String(inv.id) === String(one.heldId)) || null;
                }
                one.invoice = kept;
              }
              if (posts.locked.length) {
                invoiceLocked = posts.locked;
                if (refusedIds.size) {
                  invoicePuts = invoicePuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'invoices' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.invoices[id];
                }
                /* The first move of an office into rows keeps the invoice the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(invoicePuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepInv = one.invoice;
                    if (!keepInv || !keepInv.id || carried.has(String(keepInv.id))) continue;
                    const op = { collection: 'invoices', id: String(keepInv.id), data: keepInv, v: 1, o: invoicePuts.length, before: null };
                    invoicePuts.push(op);
                    puts.push(op);
                    after.invoices[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.invoicePosts = Object.fromEntries(heldNames);
          }
          /* The invoice approval rule (D5): an invoice over the owner's limit is
             held back until an administrator approves that invoice at that
             amount. A held new invoice is never written; a held change keeps the
             office's invoice. One pending request waits on the Approvals screen
             for each held invoice, and its documents go with it. */
          if (invoicePuts.length) {
            const ledgerRows = tables && Array.isArray(tables.invoices) ? tables.invoices : [];
            const liveInvoices = ledgerRows.map((row) => (row && row.data ? row.data : row)).filter(Boolean);
            const gate = planInvoiceGate({
              approvals: approvalsOf(next.workspace),
              incoming: invoicePuts.map((op) => op.data),
              live: liveInvoices,
              by,
              at: stampAt,
              newId: () => `AP-${randomId(3).toUpperCase()}`,
            });
            if (gate.held.length) {
              heldInvoices = gate.held;
              const refusedIds = new Set(gate.held.map((one) => String(one.id)));
              invoicePuts = invoicePuts.filter((op) => !refusedIds.has(String(op.id)));
              puts = puts.filter((op) => !(op.collection === 'invoices' && refusedIds.has(String(op.id))));
              for (const one of gate.held) {
                const rowId = String(one.id);
                const liveRow = ledgerRows.find((row) => row && String(row.id) === rowId);
                if (one.invoice && liveRow && liveRow.data) after.invoices[rowId] = { v: liveRow.v, h: rowHash(liveRow.data) };
                else delete after.invoices[rowId];
              }
              const tiedDocs = docPuts.filter((op) => docBelongsToHeld(op.data, gate.held));
              if (tiedDocs.length) {
                const docIds = new Set(tiedDocs.map((op) => String(op.id)));
                docPuts = docPuts.filter((op) => !docIds.has(String(op.id)));
                puts = puts.filter((op) => !(op.collection === 'documents' && docIds.has(String(op.id))));
                for (const id of docIds) {
                  const liveRow = (tables && Array.isArray(tables.documents) ? tables.documents : []).find((row) => row && String(row.id) === id);
                  if (liveRow && liveRow.data) after.documents[id] = { v: liveRow.v, h: rowHash(liveRow.data) };
                  else delete after.documents[id];
                }
              }
              workspace = { ...(workspace && typeof workspace === 'object' ? workspace : {}), approvals: gate.approvals };
            }
          }
          /* The office's lock on pay runs: two phones that save the same pay
             period keep one run. A refused run is never written, and the phone
             is told which run the office kept. */
          const payRunDrops = dels.filter((op) => op.collection === 'payrollRuns');
          if (payRunPuts.length || payRunDrops.length || !next.payRunPosts || typeof next.payRunPosts !== 'object') {
            const heldNames = next.payRunPosts && typeof next.payRunPosts === 'object'
              ? new Map(Object.entries(next.payRunPosts))
              : payRunNamesOf(moved ? (tables.payrollRuns || []) : (next.workspace && next.workspace.payroll && Array.isArray(next.workspace.payroll.runs) ? next.workspace.payroll.runs : []));
            const dropped = new Set(payRunDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (payRunPuts.length) {
              const posts = lockPayRunNames(heldNames, payRunPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldRun = async (runId) => {
                if (moved) {
                  const row = (tables.payrollRuns || []).find((r) => r && String(r.id) === String(runId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('payrollRuns', String(runId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.payroll && Array.isArray(next.workspace.payroll.runs) ? next.workspace.payroll.runs : [];
                return list.find((run) => run && String(run.id) === String(runId)) || null;
              };
              for (const one of posts.locked) {
                one.run = await heldRun(one.heldId);
                one.oldRun = await heldRun(one.id);
              }
              if (posts.locked.length) {
                payRunLocked = posts.locked;
                if (refusedIds.size) {
                  payRunPuts = payRunPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'payrollRuns' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.payrollRuns[id];
                }
                /* The first move of an office into rows keeps the pay run the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(payRunPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepRun = one.run;
                    if (!keepRun || !keepRun.id || carried.has(String(keepRun.id))) continue;
                    const op = { collection: 'payrollRuns', id: String(keepRun.id), data: keepRun, v: 1, o: payRunPuts.length, before: null };
                    payRunPuts.push(op);
                    puts.push(op);
                    after.payrollRuns[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.payRunPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on payroll people: two phones that add the same
             person keep one record. A refused person is never written, and the
             phone is told which person the office kept. */
          const employeeDrops = dels.filter((op) => op.collection === 'payrollEmployees');
          if (employeePuts.length || employeeDrops.length || !next.employeePosts || typeof next.employeePosts !== 'object') {
            const heldNames = next.employeePosts && typeof next.employeePosts === 'object'
              ? new Map(Object.entries(next.employeePosts))
              : employeeNamesOf(moved ? (tables.payrollEmployees || []) : (next.workspace && next.workspace.payroll && Array.isArray(next.workspace.payroll.employees) ? next.workspace.payroll.employees : []));
            const dropped = new Set(employeeDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (employeePuts.length) {
              const posts = lockEmployeeNames(heldNames, employeePuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldEmployee = async (personId) => {
                if (moved) {
                  const row = (tables.payrollEmployees || []).find((r) => r && String(r.id) === String(personId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('payrollEmployees', String(personId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.payroll && Array.isArray(next.workspace.payroll.employees) ? next.workspace.payroll.employees : [];
                return list.find((person) => person && String(person.id) === String(personId)) || null;
              };
              for (const one of posts.locked) {
                one.employee = await heldEmployee(one.heldId);
                one.oldEmployee = await heldEmployee(one.id);
              }
              if (posts.locked.length) {
                employeeLocked = posts.locked;
                if (refusedIds.size) {
                  employeePuts = employeePuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'payrollEmployees' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.payrollEmployees[id];
                }
                /* The first move of an office into rows keeps the person the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(employeePuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepPerson = one.employee;
                    if (!keepPerson || !keepPerson.id || carried.has(String(keepPerson.id))) continue;
                    const op = { collection: 'payrollEmployees', id: String(keepPerson.id), data: keepPerson, v: 1, o: employeePuts.length, before: null };
                    employeePuts.push(op);
                    puts.push(op);
                    after.payrollEmployees[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.employeePosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on estimates: an estimate started from a quote
             request keeps one record. A refused estimate is never written, and
             the phone is told which estimate the office kept. A new job or quote
             written for a refused estimate in the same save goes with it, so
             the losing phone leaves no stray job or quote behind. */
          const estimateDrops = dels.filter((op) => op.collection === 'roofingEstimates');
          if (estimatePuts.length || estimateDrops.length || !next.estimatePosts || typeof next.estimatePosts !== 'object') {
            const heldNames = next.estimatePosts && typeof next.estimatePosts === 'object'
              ? new Map(Object.entries(next.estimatePosts))
              : estimateNamesOf(moved ? (tables.roofingEstimates || []) : (next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.estimates) ? next.workspace.roofing.estimates : []));
            const dropped = new Set(estimateDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (estimatePuts.length) {
              const posts = lockEstimateNames(heldNames, estimatePuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldEstimate = async (estimateId) => {
                if (moved) {
                  const row = (tables.roofingEstimates || []).find((r) => r && String(r.id) === String(estimateId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('roofingEstimates', String(estimateId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.estimates) ? next.workspace.roofing.estimates : [];
                return list.find((est) => est && String(est.id) === String(estimateId)) || null;
              };
              for (const one of posts.locked) {
                one.estimate = await heldEstimate(one.heldId);
                one.oldEstimate = await heldEstimate(one.id);
              }
              if (posts.locked.length) {
                estimateLocked = posts.locked;
                if (refusedIds.size) {
                  estimatePuts = estimatePuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'roofingEstimates' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.roofingEstimates[id];
                  /* A new job or quote that points at a refused estimate goes with
                     it: the row is never written. */
                  const officeList = (listName) => (moved ? (tables[listName === 'quotes' ? 'roofingQuotes' : listName === 'workOrders' ? 'workOrders' : listName] || []) : (next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing[listName]) ? next.workspace.roofing[listName] : []));
                  const onRefused = (op) => op && op.data && refusedIds.has(String(op.data.estimateId || ''));
                  const heldJobIds = new Set(officeList('workOrders').map((row) => String((row && row.data ? row.data.id : row && row.id) || '')));
                  const droppedJobs = jobPuts.filter((op) => onRefused(op) && !heldJobIds.has(String(op.id)));
                  if (droppedJobs.length) {
                    const dropIds = new Set(droppedJobs.map((op) => String(op.id)));
                    jobPuts = jobPuts.filter((op) => !dropIds.has(String(op.id)));
                    puts = puts.filter((op) => !(op.collection === 'workOrders' && dropIds.has(String(op.id))));
                    for (const id of dropIds) delete after.workOrders[id];
                  }
                  const heldQuoteIds = new Set(officeList('quotes').map((row) => String((row && row.data ? row.data.id : row && row.id) || '')));
                  const droppedQuotes = quotePuts.filter((op) => onRefused(op) && !heldQuoteIds.has(String(op.id)));
                  if (droppedQuotes.length) {
                    const dropIds = new Set(droppedQuotes.map((op) => String(op.id)));
                    quotePuts = quotePuts.filter((op) => !dropIds.has(String(op.id)));
                    puts = puts.filter((op) => !(op.collection === 'roofingQuotes' && dropIds.has(String(op.id))));
                    for (const id of dropIds) delete after.roofingQuotes[id];
                  }
                }
                /* The first move of an office into rows keeps the estimate the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(estimatePuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepEstimate = one.estimate;
                    if (!keepEstimate || !keepEstimate.id || carried.has(String(keepEstimate.id))) continue;
                    const op = { collection: 'roofingEstimates', id: String(keepEstimate.id), data: keepEstimate, v: 1, o: estimatePuts.length, before: null };
                    estimatePuts.push(op);
                    puts.push(op);
                    after.roofingEstimates[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.estimatePosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on jobs: a job started from an estimate, a quote
             request or a sale room keeps one record. A refused job is never
             written, and the phone is told which job the office kept. */
          const jobDrops = dels.filter((op) => op.collection === 'workOrders');
          if (jobPuts.length || jobDrops.length || !next.jobPosts || typeof next.jobPosts !== 'object') {
            const heldNames = next.jobPosts && typeof next.jobPosts === 'object'
              ? new Map(Object.entries(next.jobPosts))
              : jobNamesOf(moved ? (tables.workOrders || []) : (next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.workOrders) ? next.workspace.roofing.workOrders : []));
            const dropped = new Set(jobDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (jobPuts.length) {
              const posts = lockJobNames(heldNames, jobPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldJob = async (jobId) => {
                if (moved) {
                  const row = (tables.workOrders || []).find((r) => r && String(r.id) === String(jobId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('workOrders', String(jobId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.workOrders) ? next.workspace.roofing.workOrders : [];
                return list.find((job) => job && String(job.id) === String(jobId)) || null;
              };
              for (const one of posts.locked) {
                one.job = await heldJob(one.heldId);
                one.oldJob = await heldJob(one.id);
              }
              if (posts.locked.length) {
                jobLocked = posts.locked;
                if (refusedIds.size) {
                  jobPuts = jobPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'workOrders' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.workOrders[id];
                }
                /* The first move of an office into rows keeps the job the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(jobPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepJob = one.job;
                    if (!keepJob || !keepJob.id || carried.has(String(keepJob.id))) continue;
                    const op = { collection: 'workOrders', id: String(keepJob.id), data: keepJob, v: 1, o: jobPuts.length, before: null };
                    jobPuts.push(op);
                    puts.push(op);
                    after.workOrders[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.jobPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on roofing quotes: an estimate carries one quote,
             so two phones that turn the same estimate into a quote keep one.
             The refused row is never written, and the phone is told which
             quote the office kept. */
          const quoteDrops = dels.filter((op) => op.collection === 'roofingQuotes');
          if (quotePuts.length || quoteDrops.length || !next.quotePosts || typeof next.quotePosts !== 'object') {
            const heldNames = next.quotePosts && typeof next.quotePosts === 'object'
              ? new Map(Object.entries(next.quotePosts))
              : quoteNamesOf(moved ? (tables.roofingQuotes || []) : (next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.quotes) ? next.workspace.roofing.quotes : []));
            const dropped = new Set(quoteDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (quotePuts.length) {
              const posts = lockQuoteNames(heldNames, quotePuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              for (const one of posts.locked) {
                let kept = null;
                if (moved) {
                  const row = (tables.roofingQuotes || []).find((r) => r && String(r.id) === String(one.heldId));
                  kept = row && row.data ? row.data : null;
                  if (!kept) kept = ((await rows.readRow('roofingQuotes', String(one.heldId)).catch(() => null)) || {}).data || null;
                } else {
                  kept = (Array.isArray(next.workspace && next.workspace.roofing && next.workspace.roofing.quotes) ? next.workspace.roofing.quotes : []).find((q) => q && String(q.id) === String(one.heldId)) || null;
                }
                one.quote = kept;
              }
              if (posts.locked.length) {
                quoteLocked = posts.locked;
                if (refusedIds.size) {
                  quotePuts = quotePuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'roofingQuotes' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.roofingQuotes[id];
                }
                /* The first move of an office into rows keeps the quote the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(quotePuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepQuote = one.quote;
                    if (!keepQuote || !keepQuote.id || carried.has(String(keepQuote.id))) continue;
                    const op = { collection: 'roofingQuotes', id: String(keepQuote.id), data: keepQuote, v: 1, o: quotePuts.length, before: null };
                    quotePuts.push(op);
                    puts.push(op);
                    after.roofingQuotes[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.quotePosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on purchase orders: a job carries one supplier
             order per supplier, so two phones that raise the same order keep
             one. The refused row is never written, and the phone is told which
             order the office kept. */
          const poDrops = dels.filter((op) => op.collection === 'purchaseOrders');
          if (poPuts.length || poDrops.length || !next.poPosts || typeof next.poPosts !== 'object') {
            const heldNames = next.poPosts && typeof next.poPosts === 'object'
              ? new Map(Object.entries(next.poPosts))
              : poNamesOf(moved ? (tables.purchaseOrders || []) : (next.workspace && Array.isArray(next.workspace.purchaseOrders) ? next.workspace.purchaseOrders : []));
            const dropped = new Set(poDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (poPuts.length) {
              const posts = lockPoNames(heldNames, poPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              for (const one of posts.locked) {
                let kept = null;
                if (moved) {
                  const row = (tables.purchaseOrders || []).find((r) => r && String(r.id) === String(one.heldId));
                  kept = row && row.data ? row.data : null;
                  if (!kept) kept = ((await rows.readRow('purchaseOrders', String(one.heldId)).catch(() => null)) || {}).data || null;
                } else {
                  kept = (Array.isArray(next.workspace && next.workspace.purchaseOrders) ? next.workspace.purchaseOrders : []).find((p) => p && String(p.id) === String(one.heldId)) || null;
                }
                one.po = kept;
              }
              if (posts.locked.length) {
                poLocked = posts.locked;
                if (refusedIds.size) {
                  poPuts = poPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'purchaseOrders' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.purchaseOrders[id];
                }
                /* The first move of an office into rows keeps the order the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(poPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepPo = one.po;
                    if (!keepPo || !keepPo.id || carried.has(String(keepPo.id))) continue;
                    const op = { collection: 'purchaseOrders', id: String(keepPo.id), data: keepPo, v: 1, o: poPuts.length, before: null };
                    poPuts.push(op);
                    puts.push(op);
                    after.purchaseOrders[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.poPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on escrow records: an invoice carries one live
             escrow, so two phones that opened escrow for the same invoice keep
             one record. The refused row is never written, and the phone is told
             which record the office kept. */
          const escrowDrops = dels.filter((op) => op.collection === 'escrows');
          if (escrowPuts.length || escrowDrops.length || !next.escrowPosts || typeof next.escrowPosts !== 'object') {
            const heldNames = next.escrowPosts && typeof next.escrowPosts === 'object'
              ? new Map(Object.entries(next.escrowPosts))
              : escrowNamesOf(moved ? (tables.escrows || []) : (next.workspace && Array.isArray(next.workspace.escrows) ? next.workspace.escrows : []));
            const dropped = new Set(escrowDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (escrowPuts.length) {
              const posts = lockEscrowNames(heldNames, escrowPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldEscrow = async (escrowId) => {
                if (moved) {
                  const row = (tables.escrows || []).find((r) => r && String(r.id) === String(escrowId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('escrows', String(escrowId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && Array.isArray(next.workspace.escrows) ? next.workspace.escrows : [];
                return list.find((e) => e && String(e.id) === String(escrowId)) || null;
              };
              for (const one of posts.locked) {
                one.escrow = await heldEscrow(one.heldId);
                one.oldEscrow = await heldEscrow(one.id);
              }
              if (posts.locked.length) {
                escrowLocked = posts.locked;
                if (refusedIds.size) {
                  escrowPuts = escrowPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'escrows' && refusedIds.has(String(op.id))));
                  for (const id of refusedIds) delete after.escrows[id];
                }
                /* The first move of an office into rows keeps the escrow the
                   office already held when the save did not carry it. */
                if (!moved) {
                  const carried = new Set(escrowPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepEscrow = one.escrow;
                    if (!keepEscrow || !keepEscrow.id || carried.has(String(keepEscrow.id))) continue;
                    const op = { collection: 'escrows', id: String(keepEscrow.id), data: keepEscrow, v: 1, o: escrowPuts.length, before: null };
                    escrowPuts.push(op);
                    puts.push(op);
                    after.escrows[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.escrowPosts = Object.fromEntries(heldNames);
          }
          /* The office's lock on daily progress reports: two phones that log the
             same job for the same crew phone on the same day keep one report.
             A new report with the same job, crew phone and day as one the office
             already holds under another id is refused here, inside the write
             that keeps the record, and the phone is told which report the office
             kept. */
          const progressPosts = lockProgressPosts(
            next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.dailyProgress) ? next.workspace.roofing.dailyProgress : [],
            workspace && workspace.roofing && Array.isArray(workspace.roofing.dailyProgress) ? workspace.roofing.dailyProgress : [],
          );
          if (progressPosts.locked.length) {
            progressLocked = progressPosts.locked;
            workspace = { ...workspace, roofing: { ...(workspace.roofing || {}), dailyProgress: progressPosts.progress } };
          }
          /* The office's lock on audit lines: two phones that record the same
             line under one reference keep one line. A new line with the same
             reference and the same words, actor and role as one the office
             already holds under another id is refused here, inside the write
             that keeps the record, and the phone is told which line the office
             kept. */
          const auditDrops = dels.filter((op) => op.collection === 'audit');
          if (auditPuts.length || auditDrops.length || !next.auditPosts || typeof next.auditPosts !== 'object') {
            const heldNames = next.auditPosts && typeof next.auditPosts === 'object'
              ? new Map(Object.entries(next.auditPosts))
              : auditNamesOf(moved ? (tables.audit || []) : (next.workspace && Array.isArray(next.workspace.audit) ? next.workspace.audit : []));
            const dropped = new Set(auditDrops.map((op) => String(op.id)));
            if (dropped.size) for (const [name, id] of [...heldNames]) if (dropped.has(String(id))) heldNames.delete(name);
            if (auditPuts.length) {
              const posts = lockAuditNames(heldNames, auditPuts.map((op) => op.data));
              heldNames.clear();
              for (const [name, id] of posts.names) heldNames.set(name, id);
              const refusedIds = new Set(posts.locked.map((one) => String(one.id)));
              const heldAuditLine = async (lineId) => {
                if (moved) {
                  const row = (tables.audit || []).find((r) => r && String(r.id) === String(lineId));
                  let found = row && row.data ? row.data : null;
                  if (!found) found = ((await rows.readRow('audit', String(lineId)).catch(() => null)) || {}).data || null;
                  return found;
                }
                const list = next.workspace && Array.isArray(next.workspace.audit) ? next.workspace.audit : [];
                return list.find((line) => line && String(line.id || line.ref || '') === String(lineId)) || null;
              };
              for (const one of posts.locked) {
                one.line = await heldAuditLine(one.heldId);
                one.oldLine = await heldAuditLine(one.id);
              }
              const refusedNewIds = new Set(posts.locked.filter((one) => !one.oldLine).map((one) => String(one.id)));
              if (posts.locked.length) {
                auditLocked = posts.locked;
                if (refusedIds.size) {
                  auditPuts = auditPuts.filter((op) => !refusedIds.has(String(op.id)));
                  puts = puts.filter((op) => !(op.collection === 'audit' && refusedIds.has(String(op.id))));
                  for (const id of refusedNewIds) delete after.audit[id];
                }
                if (!moved) {
                  const carried = new Set(auditPuts.map((op) => String(op.id)));
                  for (const one of posts.locked) {
                    const keepLine = one.line;
                    if (!keepLine || !(keepLine.id || keepLine.ref) || carried.has(String(keepLine.id || keepLine.ref))) continue;
                    const keepId = String(keepLine.id || keepLine.ref);
                    const op = { collection: 'audit', id: keepId, data: keepLine, v: 1, o: auditPuts.length, before: null };
                    auditPuts.push(op);
                    puts.push(op);
                    after.audit[op.id] = { v: 1, h: rowHash(op.data) };
                  }
                }
              }
            }
            next.auditPosts = Object.fromEntries(heldNames);
          }
          /* Every new audit line is sealed by the office after the lock, before
             it is written. The chain is worked out over the whole trail the
             office holds, not only the lines this device sent: a phone sends
             the lines it made, and the chain must still join them to the ones
             already there. A line that already carries a fingerprint keeps it,
             so a changed line shows up at the next check instead of being
             quietly re-sealed. A line the lock refused is left out of the
             chain. */
          const heldAudit = new Map((tables.audit || []).filter((row) => row && row.id).map((row) => [String(row.id), row]));
          const goneAudit = new Set(dels.filter((op) => op.collection === 'audit').map((op) => String(op.id)));
          const refusedAuditIds = new Set(auditLocked.map((one) => String(one.id)));
          const whole = new Map();
          for (const [id, row] of heldAudit) if (!goneAudit.has(id)) whole.set(id, row.data);
          for (const line of incoming.tables.audit || []) {
            if (!line || typeof line !== 'object') continue;
            const id = String(line.id || line.ref || '');
            if (!id || goneAudit.has(id) || refusedAuditIds.has(id)) continue;
            whole.set(id, line);
          }
          const sealedNow = new Map();
          if (whole.size) {
            const { stamped } = await sealAuditLines([...whole.values()]);
            if (stamped.size) {
              for (const [id, sealedLine] of stamped) {
                sealedNow.set(id, sealedLine);
                const op = puts.find((one) => one.collection === 'audit' && String(one.id) === id);
                if (op) {
                  op.data = sealedLine;
                  after.audit[id] = { v: op.v, h: rowHash(sealedLine) };
                  continue;
                }
                const found = heldAudit.get(id);
                if (!found) continue;
                const added = { collection: 'audit', id, data: sealedLine, v: Number(found.v) + 1, o: 0 };
                puts.push(added);
                after.audit[id] = { v: added.v, h: rowHash(sealedLine) };
              }
            }
          }
          for (const op of puts) if (op.collection === 'audit') after.audit[op.id] = { v: op.v, h: rowHash(op.data) };
          auditPuts = puts.filter((op) => op.collection === 'audit');
          /* The automatic seal is cut from the lines this save has just written,
             not read back from storage afterwards. It then rides in the record
             write below, so a save writes the record once instead of twice: one
             storage write less for every save of the day. A seal a person made is
             final and is left where it is. */
          sealNext = null;
          try {
            const lines = [...whole.entries()].map(([id, line]) => sealedNow.get(id) || line);
            if (lines.length) {
              const chain = await verifyAuditChain(lines);
              if (chain && chain.ok) {
                const ordered = auditOrder(lines);
                const newest = ordered[ordered.length - 1];
                sealNext = {
                  lines: Number(chain.lines) || lines.length,
                  lastHash: String((newest && newest.hash) || ''),
                };
              }
            }
          } catch (err) {
            sealNext = null;
          }
          /* Remember the value each changed record had before this save, so one
             wrong change can be undone on its own later. The first move of an
             office into rows is not a person's change, so it is left out. */
          if (moved) {
            const oldByKey = new Map();
            for (const collection of rows.COLLECTIONS) {
              for (const held of tables[collection] || []) {
                if (held && held.id) oldByKey.set(`${collection}/${held.id}`, held.data);
              }
            }
            const undoAt = new Date().toISOString();
            const seenNow = new Set();
            const addUndo = (collection, id, before, afterData, kind) => {
              if (collection === 'audit' || collection === 'payrollRuns' || collection === 'payrollEmployees') return;
              const key = `${collection}/${id}`;
              if (seenNow.has(key)) return;
              seenNow.add(key);
              const afterHash = afterData ? rowHash(afterData) : null;
              undoEntries.push({
                key,
                collection,
                id: String(id),
                kind,
                label: undoLabelOf(collection, afterData || before),
                fields: kind === 'changed' ? undoFieldsOf(before, afterData) : [],
                at: undoAt,
                by,
                rev,
                before: before || null,
                afterHash,
                seq: `${rev}:${undoEntries.length}`,
              });
            };
            for (const op of puts) {
              if (op.collection === 'audit') continue;
              const old = oldByKey.get(`${op.collection}/${op.id}`);
              if (old == null) addUndo(op.collection, op.id, null, op.data, 'created');
              else if (rowHash(old) !== rowHash(op.data)) addUndo(op.collection, op.id, old, op.data, 'changed');
            }
            for (const op of dels) {
              if (op.collection === 'audit') continue;
              const old = oldByKey.get(`${op.collection}/${op.id}`);
              if (old == null) continue;
              addUndo(op.collection, op.id, old, null, 'deleted');
            }
          }
          for (const op of customerPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of contractorPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of threadPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of reviewPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of docPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of alertPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of invoicePuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of payRunPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of employeePuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of estimatePuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of jobPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of quotePuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of poPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of escrowPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          for (const op of auditPuts) {
            await rows.writeRow(op.collection, op.id, op.data, op.v, op.o);
            storageWrites += 1;
          }
          next.workspace = split(workspace).rest;
          if (metred) {
            /* The row writes made inside this serialized write were counted by
               the store too. Take them here, before the record is folded, so the
               save still writes the meter nothing and leaves no count behind
               for the next page view. */
            const lateCounts = typeof usageTake === 'function' ? usageTake() : null;
            if (lateCounts) {
              for (const key of ['requests', 'ms', 'liveEvents', 'writes', 'lists', 'deletes', 'reads']) {
                metred[key] = (Number(metred[key]) || 0) + (Number(lateCounts[key]) || 0);
              }
            }
            usageFold(next, metred);
          }
          const partsAfter = { ...partsBefore };
          for (const path of changedParts) partsAfter[path] = rev;
          next.parts = partsAfter;
          next.rowCounts = rowCounts(after);
          /* The ids of every row ride along, so the next request reads them from
             the record instead of listing the row folder. The ids already on the
             record are kept and this save's are added, so a row another save
             wrote at the same moment is not lost; only the rows this save took
             away are dropped. An id whose row is gone is harmless: the reader
             finds nothing and skips it. A first save that is still moving the
             lists into rows has no full set yet, so it leaves the ids out and
             the next request lists the folder as before. */
          if (moved) {
            const held = rowIndexOf(after);
            const kept = next.rowIndex && typeof next.rowIndex === 'object' ? next.rowIndex : {};
            const together = {};
            for (const collection of rows.COLLECTIONS) {
              const ids = new Set([...(Array.isArray(kept[collection]) ? kept[collection] : []), ...(held[collection] || [])]);
              for (const op of dels) if (op.collection === collection) ids.delete(op.id);
              together[collection] = [...ids];
            }
            next.rowIndex = together;
          } else {
            next.rowIndex = null;
          }
          /* The rows this save changed, for the next save to read. Sixty-four
             saves of history is a few kilobytes, and it rides in this write, so
             a save needs no snapshot object of its own. */
          if (undoEntries.length) {
            const led = new Map();
            for (const one of Array.isArray(next.undoLog) ? next.undoLog : []) {
              if (one && one.key) led.set(String(one.key), one);
            }
            for (const one of undoEntries) led.set(one.key, one);
            next.undoLog = [...led.values()]
              .sort((a, b) => Number(a.rev || 0) - Number(b.rev || 0) || String(a.seq || '').localeCompare(String(b.seq || '')))
              .slice(-UNDO_KEEP);
          }
          if (moved) {
            const entry = {
              rev,
              /* Each row with what it was before this save, so an older copy can
                 still tell "it was already like that" from "this person changed
                 it". A new row keeps a null before. */
              rows: puts.map((op) => [
                op.collection,
                op.id,
                op.v,
                rowHash(op.data),
                op.before ? op.before.v : null,
                op.before ? op.before.h : null,
              ]),
              gone: dels.map((op) => [op.collection, op.id, op.before ? op.before.v : null, op.before ? op.before.h : null]),
            };
            next.rowLog = [...(Array.isArray(next.rowLog) ? next.rowLog : []), entry].slice(-64);
          } else {
            next.rowLog = [];
          }
          if (sealNext) {
            const heldSeal = next.auditFreeze && next.auditFreeze.at ? next.auditFreeze : null;
            if (!heldSeal || heldSeal.auto !== false) {
              next.auditFreeze = {
                at: stampAt,
                lines: sealNext.lines,
                lastHash: sealNext.lastHash,
                by: 'the office',
                auto: true,
                times: (Number(heldSeal && heldSeal.times) || 0) + 1,
                since: String((heldSeal && heldSeal.since) || (heldSeal && heldSeal.at) || stampAt),
              };
            }
          }
          next.rev = rev;
          next.updatedAt = stampAt;
          next.updatedBy = by;
        }, { count: false });
        storageWrites += 1;
        } catch (err) {
          if (metred) {
            metred.requests = Math.max(0, (Number(metred.requests) || 0) - 1);
            metred.ms = 0;
          }
          usageKeepBack(metred);
          throw err;
        }
        /* The save has its counts. The record write that followed is the only
           thing left, and it goes out with the next request: no meter write for
           this one. */
        if (metred) usageSettle();
        await trimAudit({ rows, store }).catch(() => 0);
        /* The counts of what this office used rode in the record write above, so a
           save writes the meter nothing. What came in after that write (the
           record's own put) is written out by the next request. */
        /* Webhooks for this save: a new job, a changed job, or an invoice that
           became paid. Only events with an address set are queued, so a save
           with no webhooks writes nothing extra. */
        const webhookEvents = eventsFromSave({ moved, puts, live });
        if (webhookEvents.length) {
          const queued = await enqueueWebhooks({ store, events: webhookEvents, at: stampAt, rev }).catch(() => 0);
          if (queued) runWebhookFlush();
        }
        if (realtime) {
          /* A job row goes to that job's channel, so only the people on that job
             are woken. Anything else goes to the company room. */
          const changedJobs = [
            ...new Set([
              ...puts.filter((op) => op.collection === 'workOrders').map((op) => op.id),
              ...dels.filter((op) => op.collection === 'workOrders').map((op) => op.id),
            ]),
          ];
          /* Any save wakes the company room, a work order save included: the
             Today, auction portal, crew and desk screens add up their stats
             from the work orders, so a bid, an award or a finished job must
             reach them too. A job save still goes to that job's channel as well. */
          const touchedElsewhere =
            puts.length > 0 ||
            dels.length > 0 ||
            changedParts.length > 0;
          /* Every live event the office sends is counted for the usage panel. */
          noteUsage({ liveEvents: (touchedElsewhere ? 1 : 0) + changedJobs.length });
          if (touchedElsewhere) {
            await realtime.publish?.(companyRoom(db.workspace, by), 'workspace', { rev }).catch(() => null);
          }
          for (const jobId of changedJobs) {
            await realtime.publish?.(jobRoom(db.workspace, by, jobId), 'job', { rev, job: jobId }).catch(() => null);
          }
        }
        /* After pictures were written, the office is told how full the store is,
           so it hears before a save is refused. */
        if (photoStore && photoBytesAdded && typeof photos.stats === 'function') {
          photoStore = await photos.stats();
        }
        /* A job saved as closed earns the customer a review request. The job save
           is already on file: a mail or text failure never fails the save. */
        let reviewAsk = null;
        try {
          const swept = await sweepReviewRequests({ store, email, sms, workspace });
          reviewAsk = swept && swept.map ? swept.map : null;
        } catch (err) {
          /* the next save or the timer tries again */
        }
        return json(200, {
          ok: true,
          rev,
          at: stampAt,
          updatedBy: by,
          writes: storageWrites,
          ...(reviewAsk ? { reviewAsk } : {}),
          ...(keptConflicts.length ? { conflicts: keptConflicts } : {}),
          ...(statementLocked.length ? { locked: statementLocked } : {}),
          ...(journalLocked.length ? { lockedJournal: journalLocked } : {}),
          ...(bankLineLocked.length ? { lockedBankLines: bankLineLocked } : {}),
          ...(invoiceLocked.length ? { lockedInvoices: invoiceLocked } : {}),
          ...(heldInvoices.length ? { heldInvoices } : {}),
          ...(payRunLocked.length ? { lockedRuns: payRunLocked } : {}),
          ...(employeeLocked.length ? { lockedEmployees: employeeLocked } : {}),
          ...(customerLocked.length ? { lockedCustomers: customerLocked } : {}),
          ...(contractorLocked.length ? { lockedContractors: contractorLocked } : {}),
          ...(threadLocked.length ? { lockedThreads: threadLocked } : {}),
          ...(reviewLocked.length ? { lockedReviews: reviewLocked } : {}),
          ...(documentLocked.length ? { lockedDocuments: documentLocked } : {}),
          ...(alertLocked.length ? { lockedAlerts: alertLocked } : {}),
          ...(auditLocked.length ? { lockedAuditLines: auditLocked } : {}),
          ...(progressLocked.length ? { lockedProgress: progressLocked } : {}),
          ...(estimateLocked.length ? { lockedEstimates: estimateLocked } : {}),
          ...(jobLocked.length ? { lockedJobs: jobLocked } : {}),
          ...(quoteLocked.length ? { lockedQuotes: quoteLocked } : {}),
          ...(poLocked.length ? { lockedPurchaseOrders: poLocked } : {}),
          ...(escrowLocked.length ? { lockedEscrows: escrowLocked } : {}),
          ...(scoped ? { scoped: 'customer' } : staffScoped ? { scoped: who.role } : salesRole ? { scoped: 'sales' } : {}),
          ...(photoStore ? { photo: photoStore } : {}),
        });
      }
      if (!partial && Number.isFinite(baseRev) && db.workspace && baseRev !== db.rev) {
        return json(409, {
          ok: false,
          error: 'Someone else saved this workspace first.',
          rev: db.rev,
          data: dataForRole(db.workspace, who),
          updatedBy: db.updatedBy,
        });
      }
      const rev = Number(db.rev) + 1;
      const plainAt = new Date().toISOString();
      const plainLocked = [];
      const plainLockedJournal = [];
      const plainLockedBankLines = [];
      const plainLockedInvoices = [];
      const plainHeldInvoices = [];
      const plainLockedRuns = [];
      const plainLockedEmployees = [];
      const plainLockedCustomers = [];
      const plainLockedContractors = [];
      const plainLockedThreads = [];
      const plainLockedReviews = [];
      const plainLockedDocuments = [];
      const plainLockedAlerts = [];
      const plainLockedAuditLines = [];
      const plainLockedProgress = [];
      const plainLockedEstimates = [];
      const plainLockedJobs = [];
      const plainLockedQuotes = [];
      const plainLockedPos = [];
      const plainLockedEscrows = [];
      await store.update((next) => {
        const lock = lockStatementPosts(next.workspace && next.workspace.accounting, workspace && workspace.accounting);
        plainLocked.push(...lock.locked);
        if (lock.accounting !== (workspace && workspace.accounting)) workspace = { ...workspace, accounting: lock.accounting };
        /* The same manual journal entry lock over the books a plain save carries. */
        const manualLock = lockManualPosts(next.workspace && next.workspace.accounting, workspace && workspace.accounting);
        plainLockedJournal.push(...manualLock.locked);
        if (manualLock.accounting !== (workspace && workspace.accounting)) workspace = { ...workspace, accounting: manualLock.accounting };
        /* The same typed bank line lock over the books a plain save carries. */
        const bankLineLock = lockBankLines(next.workspace && next.workspace.accounting, workspace && workspace.accounting);
        plainLockedBankLines.push(...bankLineLock.locked);
        if (bankLineLock.accounting !== (workspace && workspace.accounting)) workspace = { ...workspace, accounting: bankLineLock.accounting };
        /* The same customer lock over the lists a plain save carries. */
        const heldCustomersPlain = next.workspace && Array.isArray(next.workspace.customers) ? next.workspace.customers : [];
        const incomingCustomersPlain = workspace && Array.isArray(workspace.customers) ? workspace.customers : [];
        const customerPosts = lockCustomerPosts(heldCustomersPlain, incomingCustomersPlain);
        if (customerPosts.locked.length) {
          workspace = { ...workspace, customers: customerPosts.customers };
          plainLockedCustomers.push(...customerPosts.locked);
        }
        /* The same contractor lock over the lists a plain save carries. */
        const heldContractorsPlain = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.contractors) ? next.workspace.roofing.contractors : [];
        const incomingContractorsPlain = workspace && workspace.roofing && Array.isArray(workspace.roofing.contractors) ? workspace.roofing.contractors : [];
        const contractorPosts = lockContractorPosts(heldContractorsPlain, incomingContractorsPlain);
        if (contractorPosts.locked.length) {
          workspace = { ...workspace, roofing: { ...(workspace.roofing || {}), contractors: contractorPosts.contractors } };
          plainLockedContractors.push(...contractorPosts.locked);
        }
        /* The same message thread lock over the lists a plain save carries. */
        const heldThreadsPlain = next.workspace && next.workspace.messenger && Array.isArray(next.workspace.messenger.threads) ? next.workspace.messenger.threads : [];
        const incomingThreadsPlain = workspace && workspace.messenger && Array.isArray(workspace.messenger.threads) ? workspace.messenger.threads : [];
        const threadPosts = lockThreadPosts(heldThreadsPlain, incomingThreadsPlain);
        if (threadPosts.locked.length) {
          workspace = { ...workspace, messenger: { ...(workspace.messenger || {}), threads: threadPosts.threads } };
          plainLockedThreads.push(...threadPosts.locked);
        }
        /* The same review lock over the lists a plain save carries. */
        const heldReviewsPlain = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.reviews) ? next.workspace.roofing.reviews : [];
        const incomingReviewsPlain = workspace && workspace.roofing && Array.isArray(workspace.roofing.reviews) ? workspace.roofing.reviews : [];
        const reviewPosts = lockReviewPosts(heldReviewsPlain, incomingReviewsPlain);
        if (reviewPosts.locked.length) {
          workspace = { ...workspace, roofing: { ...(workspace.roofing || {}), reviews: reviewPosts.reviews } };
          plainLockedReviews.push(...reviewPosts.locked);
        }
        /* The same document lock over the lists a plain save carries. */
        const heldDocumentsPlain = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.documents) ? next.workspace.roofing.documents : [];
        const incomingDocumentsPlain = workspace && workspace.roofing && Array.isArray(workspace.roofing.documents) ? workspace.roofing.documents : [];
        const docPosts = lockDocumentPosts(heldDocumentsPlain, incomingDocumentsPlain);
        if (docPosts.locked.length) {
          workspace = { ...workspace, roofing: { ...(workspace.roofing || {}), documents: docPosts.documents } };
          plainLockedDocuments.push(...docPosts.locked);
        }
        /* The same alert lock over the lists a plain save carries. */
        const heldAlertsPlain = next.workspace && Array.isArray(next.workspace.alerts) ? next.workspace.alerts : [];
        const incomingAlertsPlain = workspace && Array.isArray(workspace.alerts) ? workspace.alerts : [];
        const alertPostsPlain = lockAlertPosts(heldAlertsPlain, incomingAlertsPlain);
        if (alertPostsPlain.locked.length) {
          workspace = { ...workspace, alerts: alertPostsPlain.alerts };
          plainLockedAlerts.push(...alertPostsPlain.locked);
        }
        /* The same invoice lock over the lists a plain save carries. */
        const heldInvoices = next.workspace && Array.isArray(next.workspace.invoices) ? next.workspace.invoices : [];
        const incomingInvoices = workspace && Array.isArray(workspace.invoices) ? workspace.invoices : [];
        const posts = lockInvoicePosts(heldInvoices, incomingInvoices);
        if (posts.locked.length) {
          workspace = { ...workspace, invoices: posts.invoices };
          plainLockedInvoices.push(...posts.locked);
        }
        /* The same invoice approval rule over the list a plain save carries. */
        const approvalInvoices = workspace && Array.isArray(workspace.invoices) ? workspace.invoices : [];
        if (approvalInvoices.length) {
          const gate = planInvoiceGate({
            approvals: approvalsOf(next.workspace),
            incoming: approvalInvoices,
            live: heldInvoices,
            by,
            at: plainAt,
            newId: () => `AP-${randomId(3).toUpperCase()}`,
          });
          if (gate.held.length) {
            const plainDocs = workspace && workspace.roofing && Array.isArray(workspace.roofing.documents) ? workspace.roofing.documents : [];
            workspace = {
              ...workspace,
              invoices: gate.invoices,
              approvals: gate.approvals,
              roofing: {
                ...(workspace && workspace.roofing && typeof workspace.roofing === 'object' ? workspace.roofing : {}),
                documents: plainDocs.filter((doc) => !docBelongsToHeld(doc, gate.held)),
              },
            };
            plainHeldInvoices.push(...gate.held);
          }
        }
        /* The same pay run lock over the lists a plain save carries. */
        const heldRuns = next.workspace && next.workspace.payroll && Array.isArray(next.workspace.payroll.runs) ? next.workspace.payroll.runs : [];
        const incomingRuns = workspace && workspace.payroll && Array.isArray(workspace.payroll.runs) ? workspace.payroll.runs : [];
        const runPosts = lockPayRunPosts(heldRuns, incomingRuns);
        if (runPosts.locked.length) {
          workspace = { ...workspace, payroll: { ...(workspace.payroll || {}), runs: runPosts.runs } };
          plainLockedRuns.push(...runPosts.locked);
        }
        /* The same payroll person lock over the lists a plain save carries. */
        const heldEmployees = next.workspace && next.workspace.payroll && Array.isArray(next.workspace.payroll.employees) ? next.workspace.payroll.employees : [];
        const incomingEmployees = workspace && workspace.payroll && Array.isArray(workspace.payroll.employees) ? workspace.payroll.employees : [];
        const employeePosts = lockEmployeePosts(heldEmployees, incomingEmployees);
        if (employeePosts.locked.length) {
          workspace = { ...workspace, payroll: { ...(workspace.payroll || {}), employees: employeePosts.employees } };
          plainLockedEmployees.push(...employeePosts.locked);
        }
        /* The same estimate lock over the lists a plain save carries. A new job
           or quote written for a refused estimate is dropped with it. */
        const heldEstimates = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.estimates) ? next.workspace.roofing.estimates : [];
        const incomingEstimates = workspace && workspace.roofing && Array.isArray(workspace.roofing.estimates) ? workspace.roofing.estimates : [];
        const estimatePosts = lockEstimatePosts(heldEstimates, incomingEstimates);
        if (estimatePosts.locked.length) {
          const refusedEstimates = new Set(estimatePosts.locked.map((one) => String(one.id)));
          const heldJobIdsPlain = new Set((next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.workOrders) ? next.workspace.roofing.workOrders : []).map((one) => String((one && one.id) || '')));
          const heldQuoteIdsPlain = new Set((next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.quotes) ? next.workspace.roofing.quotes : []).map((one) => String((one && one.id) || '')));
          const onRefusedPlain = (one, heldIds) => one && one.estimateId && refusedEstimates.has(String(one.estimateId)) && !heldIds.has(String(one.id || ''));
          const jobListPlain = workspace && workspace.roofing && Array.isArray(workspace.roofing.workOrders) ? workspace.roofing.workOrders : [];
          const quoteListPlain = workspace && workspace.roofing && Array.isArray(workspace.roofing.quotes) ? workspace.roofing.quotes : [];
          workspace = {
            ...workspace,
            roofing: {
              ...(workspace.roofing || {}),
              estimates: estimatePosts.estimates,
              workOrders: jobListPlain.filter((one) => !onRefusedPlain(one, heldJobIdsPlain)),
              quotes: quoteListPlain.filter((one) => !onRefusedPlain(one, heldQuoteIdsPlain)),
            },
          };
          plainLockedEstimates.push(...estimatePosts.locked);
        }
        /* The same job lock over the lists a plain save carries. */
        const heldJobs = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.workOrders) ? next.workspace.roofing.workOrders : [];
        const incomingJobs = workspace && workspace.roofing && Array.isArray(workspace.roofing.workOrders) ? workspace.roofing.workOrders : [];
        const jobPosts = lockJobPosts(heldJobs, incomingJobs);
        if (jobPosts.locked.length) {
          workspace = { ...workspace, roofing: { ...(workspace.roofing || {}), workOrders: jobPosts.jobs } };
          plainLockedJobs.push(...jobPosts.locked);
        }
        /* The same roofing quote lock over the lists a plain save carries. */
        const heldQuotes = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.quotes) ? next.workspace.roofing.quotes : [];
        const incomingQuotes = workspace && workspace.roofing && Array.isArray(workspace.roofing.quotes) ? workspace.roofing.quotes : [];
        const quotePosts = lockQuotePosts(heldQuotes, incomingQuotes);
        if (quotePosts.locked.length) {
          workspace = { ...workspace, roofing: { ...(workspace.roofing || {}), quotes: quotePosts.quotes } };
          plainLockedQuotes.push(...quotePosts.locked);
        }
        /* The same purchase order lock over the lists a plain save carries. */
        const heldOrders = next.workspace && Array.isArray(next.workspace.purchaseOrders) ? next.workspace.purchaseOrders : [];
        const incomingOrders = workspace && Array.isArray(workspace.purchaseOrders) ? workspace.purchaseOrders : [];
        const poPosts = lockPoPosts(heldOrders, incomingOrders);
        if (poPosts.locked.length) {
          workspace = { ...workspace, purchaseOrders: poPosts.orders };
          plainLockedPos.push(...poPosts.locked);
        }
        /* The same escrow lock over the lists a plain save carries. */
        const heldEscrows = next.workspace && Array.isArray(next.workspace.escrows) ? next.workspace.escrows : [];
        const incomingEscrows = workspace && Array.isArray(workspace.escrows) ? workspace.escrows : [];
        const escrowPosts = lockEscrowPosts(heldEscrows, incomingEscrows);
        if (escrowPosts.locked.length) {
          workspace = { ...workspace, escrows: escrowPosts.escrows };
          plainLockedEscrows.push(...escrowPosts.locked);
        }
        /* The same daily progress report lock over the lists a plain save carries. */
        const heldProgressPlain = next.workspace && next.workspace.roofing && Array.isArray(next.workspace.roofing.dailyProgress) ? next.workspace.roofing.dailyProgress : [];
        const incomingProgressPlain = workspace && workspace.roofing && Array.isArray(workspace.roofing.dailyProgress) ? workspace.roofing.dailyProgress : [];
        const progressPostsPlain = lockProgressPosts(heldProgressPlain, incomingProgressPlain);
        if (progressPostsPlain.locked.length) {
          workspace = { ...workspace, roofing: { ...(workspace.roofing || {}), dailyProgress: progressPostsPlain.progress } };
          plainLockedProgress.push(...progressPostsPlain.locked);
        }
        /* The same audit line lock over the lists a plain save carries. */
        const heldAuditPlain = next.workspace && Array.isArray(next.workspace.audit) ? next.workspace.audit : [];
        const incomingAuditPlain = workspace && Array.isArray(workspace.audit) ? workspace.audit : [];
        const auditPostsPlain = lockAuditPosts(heldAuditPlain, incomingAuditPlain);
        if (auditPostsPlain.locked.length) {
          workspace = { ...workspace, audit: auditPostsPlain.audit };
          plainLockedAuditLines.push(...auditPostsPlain.locked);
        }
        next.workspace = workspace;
        next.rev = rev;
        next.updatedAt = plainAt;
        next.updatedBy = by;
      });
      /* An office with no rows yet has nothing to seal over, and the seal says
         so by writing nothing: one write, the record. */
      const sealWrite = typeof sealAfterSave === 'function' ? await sealAfterSave().catch(() => 0) : 0;
      if (realtime) {
        await realtime.publish?.(companyRoom(db.workspace, by), 'workspace', { rev }).catch(() => null);
      }
      let reviewAsk = null;
      try {
        const swept = await sweepReviewRequests({ store, email, sms, workspace });
        reviewAsk = swept && swept.map ? swept.map : null;
      } catch (err) {
        /* the next save or the timer tries again */
      }
      return json(200, {
        ok: true,
        rev,
        at: plainAt,
        updatedBy: by,
        writes: 1 + (Number(sealWrite) || 0),
        ...(reviewAsk ? { reviewAsk } : {}),
        ...(plainLocked.length ? { locked: plainLocked } : {}),
        ...(plainLockedJournal.length ? { lockedJournal: plainLockedJournal } : {}),
        ...(plainLockedBankLines.length ? { lockedBankLines: plainLockedBankLines } : {}),
        ...(plainLockedInvoices.length ? { lockedInvoices: plainLockedInvoices } : {}),
        ...(plainHeldInvoices.length ? { heldInvoices: plainHeldInvoices } : {}),
        ...(plainLockedRuns.length ? { lockedRuns: plainLockedRuns } : {}),
        ...(plainLockedEmployees.length ? { lockedEmployees: plainLockedEmployees } : {}),
        ...(plainLockedCustomers.length ? { lockedCustomers: plainLockedCustomers } : {}),
        ...(plainLockedContractors.length ? { lockedContractors: plainLockedContractors } : {}),
        ...(plainLockedThreads.length ? { lockedThreads: plainLockedThreads } : {}),
        ...(plainLockedReviews.length ? { lockedReviews: plainLockedReviews } : {}),
        ...(plainLockedDocuments.length ? { lockedDocuments: plainLockedDocuments } : {}),
        ...(plainLockedAlerts.length ? { lockedAlerts: plainLockedAlerts } : {}),
        ...(plainLockedAuditLines.length ? { lockedAuditLines: plainLockedAuditLines } : {}),
        ...(plainLockedProgress.length ? { lockedProgress: plainLockedProgress } : {}),
        ...(plainLockedEstimates.length ? { lockedEstimates: plainLockedEstimates } : {}),
        ...(plainLockedJobs.length ? { lockedJobs: plainLockedJobs } : {}),
        ...(plainLockedQuotes.length ? { lockedQuotes: plainLockedQuotes } : {}),
        ...(plainLockedPos.length ? { lockedPurchaseOrders: plainLockedPos } : {}),
        ...(plainLockedEscrows.length ? { lockedEscrows: plainLockedEscrows } : {}),
        ...(scoped ? { scoped: 'customer' } : {}),
      });
    }
    return json(405, { ok: false, error: 'not-allowed' });
  }

  /* Per-account page data for every portal: assistant memory, estimator draft,
     map view and partner bid costs. A person reads and writes only their own
     bucket; the office workspace, passwords and other accounts are never here. */
  if (first === 'account' && second === 'data') {
    const caller = await personNow();
    if (!caller || !caller.email) return json(401, { ok: false, error: 'Sign in to save your page data.' });
    const email = String(caller.email).toLowerCase();
    const KEY_OK = /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/;
    const MAX_KEYS = 32;
    const MAX_ITEM = 100000;
    const MAX_TOTAL = 160000;
    const bucketOf = (doc) => {
      doc.accountData = doc.accountData && typeof doc.accountData === 'object' && !Array.isArray(doc.accountData) ? doc.accountData : {};
      const held = doc.accountData[email];
      const clean = held && typeof held === 'object' && !Array.isArray(held) ? held : {};
      const items = clean.items && typeof clean.items === 'object' && !Array.isArray(clean.items) ? clean.items : {};
      return { items, updatedAt: String(clean.updatedAt || '') };
    };
    if (method === 'GET' && !third) {
      const db = await store.read();
      const bucket = bucketOf(db);
      const items = {};
      for (const [key, row] of Object.entries(bucket.items)) {
        if (!KEY_OK.test(key) || !row || typeof row !== 'object' || !Object.prototype.hasOwnProperty.call(row, 'value')) continue;
        items[key] = { value: row.value, at: String(row.at || '') };
      }
      return json(200, { ok: true, items, updatedAt: bucket.updatedAt });
    }
    if (method === 'PUT' && !third) {
      const payload = await readJson(request);
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return json(400, { ok: false, error: 'That page data is not valid.' });
      const given = payload.items && typeof payload.items === 'object' && !Array.isArray(payload.items) ? payload.items : {};
      const removed = Array.isArray(payload.removed) ? payload.removed.map((key) => String(key || '')) : [];
      for (const key of [...Object.keys(given), ...removed]) {
        if (!KEY_OK.test(key)) return json(400, { ok: false, error: 'That page data key is not allowed.' });
      }
      const staged = Object.entries(given).map(([key, value]) => [key, JSON.stringify(value === undefined ? null : value)]);
      if (staged.some(([, text]) => text.length > MAX_ITEM)) return json(413, { ok: false, error: 'That page data is too large to save.' });
      let out = null;
      let refusal = '';
      await store.update((doc) => {
        const bucket = bucketOf(doc);
        const nextItems = { ...bucket.items };
        for (const key of removed) delete nextItems[key];
        for (const [key, text] of staged) nextItems[key] = { value: JSON.parse(text), at: new Date().toISOString() };
        const names = Object.keys(nextItems);
        if (names.length > MAX_KEYS) { refusal = 'too_many'; return; }
        const total = names.reduce((sum, key) => sum + JSON.stringify(nextItems[key]).length, 0);
        if (total > MAX_TOTAL) { refusal = 'too_large'; return; }
        const at = new Date().toISOString();
        doc.accountData = { ...(doc.accountData && typeof doc.accountData === 'object' ? doc.accountData : {}), [email]: { items: nextItems, updatedAt: at } };
        out = { items: Object.fromEntries(staged.map(([key]) => [key, { value: nextItems[key].value, at: nextItems[key].at }])), removed: removed.filter((key) => !nextItems[key]), updatedAt: at };
      });
      if (refusal === 'too_many') return json(400, { ok: false, error: 'This account has too many saved page items.' });
      if (refusal === 'too_large') return json(413, { ok: false, error: 'This account page data is too large to save.' });
      if (!out) return json(500, { ok: false, error: 'The page data could not be saved.' });
      return json(200, { ok: true, ...out });
    }
    if (method === 'DELETE' && !third) {
      await store.update((doc) => {
        if (doc.accountData && typeof doc.accountData === 'object') delete doc.accountData[email];
      });
      return json(200, { ok: true });
    }
    return json(405, { ok: false, error: 'That page data action is not supported.' });
  }

  if (first === 'public' && second === 'main-partners') {
    const db = await store.read();
    const whole = rows ? assemble(db.workspace, await rows.readAll()) : db.workspace;
    return json(200, { ok: true, ...publicPartnerData(whole) });
  }

  if (first === 'public' && second === 'showcase') {
    const db = await store.read();
    const whole = rows ? assemble(db.workspace, await rows.readAll()) : db.workspace;
    return json(200, { ok: true, ...publicShowcaseData(whole) });
  }

  if (first === 'share') {
    if (!second && method === 'POST') {
      /* A share link is a public page under the company name, so only the office
         may publish or update one. Without this a stranger could post a fake bill
         or overwrite the amount on a real pay link. */
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to create a share link.' });
      if (!['admin', 'sales'].includes(caller.role)) {
        return json(403, { ok: false, error: 'Only the office can create a share link.' });
      }
      const payload = await readJson(request);
      const kind = String(payload.kind || '');
      const ref = String(payload.ref ?? '').trim().slice(0, 120);
      if (!['pay', 'track'].includes(kind) || !ref) return json(400, { ok: false, error: 'A kind and a reference are needed.' });
      const data = payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data) ? payload.data : {};
      if (JSON.stringify(data).length > 60000) return json(413, { ok: false, error: 'That share page is too large.' });
      const out = await shares.publish(kind, ref, data);
      return json(200, { ok: true, token: out.token, path: out.path });
    }
    if (second && third === 'paid' && method === 'POST') {
      /* The public pay page cannot simply tell the office that money arrived.
         Stripe must confirm the PaymentIntent and its amount first. */
      const share = await shares.get(second);
      if (!share) return json(404, { ok: false, error: 'That link is not here.' });
      if (!storePayments || typeof storePayments.verifyPaymentIntent !== 'function') {
        return json(503, { ok: false, error: 'Card payment is not set up yet.' });
      }
      const payload = await readJson(request);
      const paidSoFar = (Array.isArray(share.payments) ? share.payments : []).reduce((sum8, p) => sum8 + (Number(p.amount) || 0), 0);
      const dueCents = Math.max(0, Math.round((Number(share.data?.amount) || 0) * 100) - paidSoFar);
      if (!dueCents) return json(200, { ok: true, payments: share.payments || [], alreadyPaid: true });
      const verified = await storePayments.verifyPaymentIntent({ id: payload.paymentIntentId, minCents: dueCents });
      if (!verified.ok) {
        return json(/not set up/i.test(verified.error || '') ? 503 : 402, { ok: false, error: verified.error || 'Stripe could not confirm that payment.' });
      }
      const already = (Array.isArray(share.payments) ? share.payments : []).some((p) => p && p.paymentIntentId === verified.id);
      if (already) return json(200, { ok: true, payments: share.payments, alreadyPaid: true });
      const updated = await shares.addPayment(second, { amount: verified.amount, paymentIntentId: verified.id, method: 'Card' });
      return json(200, { ok: true, payments: updated.payments });
    }
    if (second) {
      const share = await shares.get(second);
      if (!share) return json(404, { ok: false, error: 'This link is not live.' });
      return json(200, { ok: true, kind: share.kind, ref: share.ref, data: share.data, payments: share.payments || [], updatedAt: share.updatedAt });
    }
  }

  if (first === 'payments' && second === 'config') {
    return json(200, { ok: true, enabled: false, mode: 'test' });
  }
  /* Card payment on customer invoices is switched off in this build. The browser
     and the public pay page both get a clear answer instead of a missing route. */
  if (first === 'payments' && (second === 'intent' || second === 'record')) {
    return json(503, { ok: false, error: 'Card payment is not switched on for this site.' });
  }

  if (first === 'email') {
    /* Sending and reading correspondence needs a signed-in person; the provider's
       own webhook is the one server-to-server call let through. */
    if (second !== 'webhook') {
      const caller = await personNow();
      if (!caller) return json(401, { ok: false, error: 'Sign in to send or read company email.' });
      if (caller.role === 'customer' || !['hired', 'active'].includes(caller.status || 'active')) {
        return json(403, { ok: false, error: 'Company email belongs to the office.' });
      }
    }
    if (!second && method === 'POST') {
      const payload = await readJson(request);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(payload.to || ''))) return json(400, { ok: false, error: 'That address is not usable.' });
      try {
        const sent = await email.send(payload);
        return json(200, { ok: true, id: sent.id, mode: email.mode() });
      } catch (err) {
        return json(502, { ok: false, error: String(err?.message || err) });
      }
    }
    if (second === 'status') return json(200, await email.status());
    if (second === 'events') {
      const db = await store.read();
      return json(200, { ok: true, events: db.events });
    }
    if (second === 'outbox') {
      const db = await store.read();
      return json(200, { ok: true, mode: email.mode(), messages: db.outbox, events: db.events });
    }
    if (second === 'webhook' && method === 'POST') {
      const payload = await readJson(request);
      const type = String(payload?.type || '');
      const id = payload?.data?.email_id;
      if (type && id) await email.addEvent(id, type);
      return json(200, { ok: true });
    }
  }

  if (first === 'realtime' && second === 'ticket' && method === 'POST') {
    if (!realtime) return json(503, { ok: false, error: 'Live updates are off.' });
    const payload = await readJson(request);
    const who = await personNow();
    if (!who) return json(401, { ok: false, error: 'Sign in to follow the company live.' });
    /* The browser may ask for its company room or for one job channel. The name
       is built here from the office and the job, never taken from the browser. */
    const db = await store.read();
    /* The jobs live in rows of their own, so the office is put back before the
       check that this person may follow the job. */
    const whole = rows ? assemble(db.workspace, await rows.readAll()) : db.workspace;
    const asked = payload && typeof payload.job === 'string' ? payload.job.trim().slice(0, 80) : '';
    if (asked && !mayFollowJob(whole, who, asked)) {
      return json(403, { ok: false, error: 'That job is not on your list.' });
    }
    const room = asked ? jobRoom(db.workspace, who.email, asked) : companyRoom(db.workspace, who.email);
    const ticket = await realtime.ticket({ room, userId: who.email, origin: appOrigin });
    return json(200, { ok: true, room, ...ticket });
  }

  return json(404, { ok: false, error: 'not-found' });
}
