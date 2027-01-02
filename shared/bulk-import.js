// Bulk import for customers and jobs.
//
// A spreadsheet is read on the server, checked row by row against the office
// copy, and turned into a plan. A dry run returns only the plan's counts and
// issues. The import writes nothing until the same files are sent again with
// the dry-run token, and the office has not changed in between.

const MAX_FILE_CHARS = 12 * 1024 * 1024;
const MAX_TOTAL_CHARS = 20 * 1024 * 1024;
const MAX_ROWS = 60000;
const MAX_ISSUES = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const JOB_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._~%-]{0,119}$/;

const CUSTOMER_EMAIL_KEYS = ['customeremail', 'customeremailaddress', 'email', 'emailaddress'];
const CUSTOMER_ID_KEYS = ['customerid'];
const JOB_TITLE_KEYS = ['title', 'jobtitle', 'job', 'description', 'work'];
const CUSTOMER_NAME_KEYS = ['name', 'customername', 'customer'];
const CUSTOMER_PHONE_KEYS = ['phone', 'phonenumber', 'mobile'];
const CUSTOMER_ADDRESS_KEYS = ['address', 'streetaddress', 'street'];
const CUSTOMER_CITY_KEYS = ['city', 'town'];
const CUSTOMER_COMPANY_KEYS = ['company', 'companyname', 'business'];
const JOB_ADDRESS_KEYS = ['address', 'streetaddress', 'street'];
const JOB_CITY_KEYS = ['city', 'town'];
const JOB_STATUS_KEYS = ['status', 'stage'];
const JOB_TOTAL_KEYS = ['total', 'value', 'amount', 'price'];
const JOB_NOTES_KEYS = ['notes', 'note', 'memo'];
const JOB_TRADE_KEYS = ['trade'];
const JOB_CREATED_KEYS = ['createdat', 'created', 'date'];

export const normalizeHeader = (value) => String(value == null ? '' : value).toLowerCase().replace(/[^a-z0-9]+/g, '');

const cleanText = (value, max = 200) => String(value == null ? '' : value).replace(/\u0000/g, '').trim().slice(0, max);

const pick = (row, keys) => {
  for (const key of keys) {
    const value = row[key];
    if (value != null && String(value).trim() !== '') return String(value).trim();
  }
  return '';
};

const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

async function digest(text) {
  const bytes = new TextEncoder().encode(String(text));
  return hex(await crypto.subtle.digest('SHA-256', bytes));
}

/* Commas usually separate fields, but a spreadsheet can export tabs or
   semicolons. The header line decides which one this file uses. */
const detectDelimiter = (text) => {
  const line = String(text || '').split(/\r?\n/).find((one) => one.trim()) || '';
  let comma = 0;
  let tab = 0;
  let semi = 0;
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') quoted = !quoted;
    else if (!quoted) {
      if (ch === ',') comma += 1;
      else if (ch === '\t') tab += 1;
      else if (ch === ';') semi += 1;
    }
  }
  if (tab > comma && tab >= semi) return '\t';
  if (semi > comma && semi > tab) return ';';
  return ',';
};

/* Read CSV text into records. Quoted commas, quotes and newlines are kept,
   and every record carries the line it started on for the error report. */
export function parseCsvRecords(text) {
  const src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
  if (!src.trim()) return { delimiter: ',', records: [] };
  const delimiter = detectDelimiter(src);
  const records = [];
  let cells = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let startLine = 1;
  let started = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
        if (ch === '\n') line += 1;
      }
    } else if (ch === '"' && cell === '') {
      quoted = true;
      started = true;
    } else if (ch === delimiter) {
      cells.push(cell);
      cell = '';
      started = true;
    } else if (ch === '\n') {
      cells.push(cell);
      if (started || cells.some((one) => one.trim() !== '')) records.push({ line: startLine, cells });
      cells = [];
      cell = '';
      started = false;
      line += 1;
      startLine = line;
    } else if (ch !== '\r') {
      cell += ch;
      started = true;
    }
  }
  if (started || cell !== '' || cells.length) {
    cells.push(cell);
    if (cells.some((one) => one.trim() !== '')) records.push({ line: startLine, cells });
  }
  return { delimiter, records };
}

function readTable(text, label, required) {
  const src = String(text == null ? '' : text);
  if (src.length > MAX_FILE_CHARS) throw new Error(`${label} is larger than ${Math.round(MAX_FILE_CHARS / 1024 / 1024)} MB. Split it into smaller files.`);
  const { records } = parseCsvRecords(src);
  if (!records.length) return { empty: true, headers: [], rows: [] };
  if (records.length > MAX_ROWS + 1) throw new Error(`${label} has more than ${MAX_ROWS} rows. Split it into smaller files.`);
  const rawHeaders = records[0].cells.map((one) => cleanText(one, 80));
  const headers = rawHeaders.map(normalizeHeader);
  if (!headers.some(Boolean)) throw new Error(`${label} needs a header row on line 1.`);
  const seen = new Set();
  for (let i = 0; i < headers.length; i += 1) {
    const header = headers[i];
    if (!header) continue;
    if (seen.has(header)) throw new Error(`${label} repeats the "${rawHeaders[i]}" column in its header row.`);
    seen.add(header);
  }
  required(headers, rawHeaders, label);
  const rows = [];
  for (const record of records.slice(1)) {
    const extra = record.cells.slice(headers.length).some((one) => String(one).trim() !== '');
    const row = {};
    headers.forEach((header, index) => {
      if (header) row[header] = record.cells[index] == null ? '' : record.cells[index];
    });
    rows.push({ line: record.line, row, extra });
  }
  return { empty: false, headers, rows };
}

function checkCustomerHeaders(headers) {
  const hasName = CUSTOMER_NAME_KEYS.some((key) => headers.includes(key));
  const hasEmail = CUSTOMER_EMAIL_KEYS.some((key) => headers.includes(key));
  if (!hasName || !hasEmail) throw new Error('Customers CSV needs a "name" column and an "email" column on line 1.');
}

function checkJobHeaders(headers) {
  const hasCustomer = CUSTOMER_EMAIL_KEYS.some((key) => headers.includes(key)) || CUSTOMER_ID_KEYS.some((key) => headers.includes(key));
  const hasTitle = JOB_TITLE_KEYS.some((key) => headers.includes(key));
  if (!hasCustomer) throw new Error('Jobs CSV needs a "customer_email" column (or "customer_id") on line 1.');
  if (!hasTitle) throw new Error('Jobs CSV needs a "title" column on line 1.');
}

const nextId = (base, used) => {
  let id = base;
  let count = 2;
  while (used.has(id)) {
    id = `${base}-${count}`;
    count += 1;
  }
  used.add(id);
  return id;
};

const parseMoney = (raw) => {
  const text = String(raw || '').trim();
  if (!text) return { ok: true, value: 0 };
  const cleaned = text.replace(/[$,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return { ok: false, value: 0 };
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return { ok: false, value: 0 };
  return { ok: true, value: Math.round(value * 100) / 100 };
};

/* Build the plan for a dry run or a commit. Nothing in `live` is changed. */
export async function planBulkImport({ customersCsv = '', jobsCsv = '', live = {}, now = new Date().toISOString(), actor = 'Office' } = {}) {
  const customerText = String(customersCsv == null ? '' : customersCsv);
  const jobText = String(jobsCsv == null ? '' : jobsCsv);
  if (customerText.length + jobText.length > MAX_TOTAL_CHARS) {
    throw new Error(`The two files together are larger than ${Math.round(MAX_TOTAL_CHARS / 1024 / 1024)} MB. Split the import into smaller files.`);
  }
  const customerTable = readTable(customerText, 'Customers CSV', checkCustomerHeaders);
  const jobTable = readTable(jobText, 'Jobs CSV', checkJobHeaders);

  const customers = [];
  const jobs = [];
  let issueTotal = 0;
  const issues = [];
  const addIssue = (file, row, message, kind = 'error') => {
    issueTotal += 1;
    if (issues.length < MAX_ISSUES) issues.push({ file, row, message, kind });
  };

  const liveCustomers = Array.isArray(live && live.customers) ? live.customers : [];
  const liveJobs = Array.isArray(live && live.roofing && live.roofing.workOrders) ? live.roofing.workOrders : [];

  const usedCustomerIds = new Set(liveCustomers.filter((c) => c && c.id).map((c) => String(c.id)));
  const customerById = new Map();
  const customerByEmail = new Map();
  for (const customer of liveCustomers) {
    if (!customer || typeof customer !== 'object') continue;
    if (customer.id) customerById.set(String(customer.id), customer);
    const email = String(customer.email || '').trim().toLowerCase();
    if (email) customerByEmail.set(email, customer);
  }

  const customerSummary = { rows: customerTable.rows.length, create: 0, update: 0, unchanged: 0, duplicate: 0, invalid: 0 };
  const seenCustomerEmails = new Map();
  const newCustomers = [];

  for (const record of customerTable.rows) {
    const { row, line } = record;
    if (record.extra) {
      customerSummary.invalid += 1;
      addIssue('customers', line, 'This row has more cells than the header row.');
      continue;
    }
    const name = cleanText(pick(row, CUSTOMER_NAME_KEYS), 120);
    const email = cleanText(pick(row, CUSTOMER_EMAIL_KEYS), 160).toLowerCase();
    const phone = cleanText(pick(row, CUSTOMER_PHONE_KEYS), 40);
    const address = cleanText(pick(row, CUSTOMER_ADDRESS_KEYS), 200);
    const city = cleanText(pick(row, CUSTOMER_CITY_KEYS), 80);
    const company = cleanText(pick(row, CUSTOMER_COMPANY_KEYS), 120);
    if (!name) {
      customerSummary.invalid += 1;
      addIssue('customers', line, 'Missing customer name. This row was skipped.');
      continue;
    }
    if (!email || !EMAIL_RE.test(email)) {
      customerSummary.invalid += 1;
      addIssue('customers', line, `"${email || 'blank'}" is not a usable email address. This row was skipped.`);
      continue;
    }
    if (seenCustomerEmails.has(email)) {
      customerSummary.duplicate += 1;
      addIssue('customers', line, `Email ${email} appears again on row ${seenCustomerEmails.get(email)} of this file. This row was skipped.`, 'skipped');
      continue;
    }
    seenCustomerEmails.set(email, line);

    const existing = customerByEmail.get(email) || null;
    if (existing) {
      const next = { ...existing };
      let changed = false;
      const fields = [['name', name], ['email', email], ['phone', phone], ['address', address], ['city', city], ['company', company]];
      for (const [field, value] of fields) {
        if (!value) continue;
        if (String(next[field] == null ? '' : next[field]) !== value) {
          next[field] = value;
          changed = true;
        }
      }
      if (!changed) {
        customerSummary.unchanged += 1;
        continue;
      }
      next.updatedAt = now;
      customerSummary.update += 1;
      customers.push({ op: 'update', id: String(existing.id), data: next });
      customerByEmail.set(email, next);
      if (next.id) customerById.set(String(next.id), next);
    } else {
      const id = nextId(`CUS-IMP-${(await digest(`customer:${email}`)).slice(0, 10).toUpperCase()}`, usedCustomerIds);
      const created = { id, name, email, createdAt: now, updatedAt: now, source: 'Bulk import' };
      if (phone) created.phone = phone;
      if (address) created.address = address;
      if (city) created.city = city;
      if (company) created.company = company;
      customerSummary.create += 1;
      customers.push({ op: 'create', id, data: created });
      customerByEmail.set(email, created);
      customerById.set(id, created);
      newCustomers.push(created);
    }
  }

  const usedJobIds = new Set(liveJobs.filter((job) => job && job.id).map((job) => String(job.id)));
  const jobById = new Map();
  const jobByImportKey = new Map();
  for (const job of liveJobs) {
    if (!job || typeof job !== 'object') continue;
    if (job.id) jobById.set(String(job.id), job);
    if (job.importKey) jobByImportKey.set(String(job.importKey), job);
  }

  const jobSummary = { rows: jobTable.rows.length, create: 0, duplicate: 0, invalid: 0 };
  const seenJobIds = new Set();
  const seenImportKeys = new Set();
  const newJobs = [];

  for (const record of jobTable.rows) {
    const { row, line } = record;
    if (record.extra) {
      jobSummary.invalid += 1;
      addIssue('jobs', line, 'This row has more cells than the header row.');
      continue;
    }
    const email = cleanText(pick(row, CUSTOMER_EMAIL_KEYS), 160).toLowerCase();
    const customerId = cleanText(pick(row, CUSTOMER_ID_KEYS), 160);
    let customer = email ? customerByEmail.get(email) : null;
    if (!customer && customerId) customer = customerById.get(customerId) || null;
    if (!customer) {
      jobSummary.invalid += 1;
      addIssue('jobs', line, email || customerId
        ? `No customer matches ${email || customerId}. Add the customer to the customers file or the office first. This row was skipped.`
        : 'Missing customer_email (or customer_id). This row was skipped.');
      continue;
    }
    const title = cleanText(pick(row, JOB_TITLE_KEYS), 160);
    if (!title) {
      jobSummary.invalid += 1;
      addIssue('jobs', line, 'Missing job title. This row was skipped.');
      continue;
    }
    const money = parseMoney(pick(row, JOB_TOTAL_KEYS));
    if (!money.ok) {
      jobSummary.invalid += 1;
      addIssue('jobs', line, 'Total is not a positive number. This row was skipped.');
      continue;
    }
    const rawCreated = cleanText(pick(row, JOB_CREATED_KEYS), 60);
    let createdAt = now;
    if (rawCreated) {
      const parsed = Date.parse(rawCreated);
      if (!Number.isFinite(parsed)) {
        jobSummary.invalid += 1;
        addIssue('jobs', line, `"${rawCreated}" is not a date. This row was skipped.`);
        continue;
      }
      createdAt = new Date(parsed).toISOString();
    }
    const givenId = cleanText(row.id, 120);
    if (givenId && !JOB_ID_RE.test(givenId)) {
      jobSummary.invalid += 1;
      addIssue('jobs', line, 'Job id has characters that are not allowed. This row was skipped.');
      continue;
    }
    const address = cleanText(pick(row, JOB_ADDRESS_KEYS), 200);
    const city = cleanText(pick(row, JOB_CITY_KEYS), 80);
    const importKey = (await digest(`job:${customer.id}|${title.toLowerCase()}|${address.toLowerCase()}|${rawCreated}`)).slice(0, 24);
    if ((givenId && (jobById.has(givenId) || seenJobIds.has(givenId))) || jobByImportKey.has(importKey) || seenImportKeys.has(importKey)) {
      jobSummary.duplicate += 1;
      addIssue('jobs', line, `Job "${title}" for ${customer.email} is already in the office or this file. This row was skipped.`, 'skipped');
      continue;
    }
    const id = givenId || nextId(`WO-IMP-${(await digest(`workorder:${importKey}`)).slice(0, 10).toUpperCase()}`, usedJobIds);
    if (givenId) usedJobIds.add(givenId);
    seenJobIds.add(id);
    seenImportKeys.add(importKey);
    const job = {
      id,
      title,
      customer: customer.name || customer.email,
      customerId: String(customer.id),
      customerEmail: customer.email,
      address: address || customer.address || 'Address pending',
      city: city || customer.city || '',
      status: cleanText(pick(row, JOB_STATUS_KEYS), 40) || 'draft',
      trade: cleanText(pick(row, JOB_TRADE_KEYS), 40) || 'roofing',
      total: money.value,
      notes: cleanText(pick(row, JOB_NOTES_KEYS), 2000),
      source: 'Bulk import',
      importKey,
      createdAt,
      updatedAt: now,
      createdBy: cleanText(actor, 90) || 'Office',
    };
    jobSummary.create += 1;
    jobs.push({ op: 'create', id, data: job });
    jobById.set(id, job);
    jobByImportKey.set(importKey, job);
    newJobs.push(job);
  }

  const totals = {
    create: customerSummary.create + customerSummary.update + jobSummary.create,
    records: customerSummary.create + customerSummary.update + jobSummary.create,
    write: customerSummary.create + customerSummary.update + jobSummary.create,
    skipped: customerSummary.duplicate + customerSummary.invalid + jobSummary.duplicate + jobSummary.invalid,
    errors: customerSummary.invalid + jobSummary.invalid,
  };
  const summary = { customers: customerSummary, jobs: jobSummary, totals };
  const samples = {
    customers: newCustomers.slice(0, 5).map((c) => ({ name: c.name, email: c.email, city: c.city || '', company: c.company || '' })),
    jobs: newJobs.slice(0, 5).map((j) => ({ title: j.title, customer: j.customer, address: j.address, status: j.status, total: j.total })),
  };
  const fileHash = await digest(JSON.stringify({ customersCsv: customerText, jobsCsv: jobText }));
  const planHash = await digest(JSON.stringify({
    customers: customers.map((one) => [one.op, one.id, one.data]),
    jobs: jobs.map((one) => [one.op, one.id, one.data]),
  }));
  return { plan: { customers, jobs }, summary, issues, issueTotal, samples, fileHash, planHash };
}
