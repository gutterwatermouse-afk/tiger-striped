// The whole office in one zip: the records as one JSON file and as spreadsheets,
// the audit trail, and every photo file. This is the copy an owner takes when
// leaving, and the copy a customer can ask for.
import { zipStream } from './zip.js';

/* The zip format used here holds sizes up to 4 GB. Leave headroom for the
   records that sit beside the photos. */
export const ZIP_MAX_BYTES = 3.5 * 1024 ** 3;

const listOf = (value) => (Array.isArray(value) ? value : []);

export const csvCell = (value) => {
  const raw = value && typeof value === 'object' ? JSON.stringify(value) : value == null ? '' : String(value);
  return /[",\r\n]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw;
};

export const csvOf = (rows, columns) => [
  columns.join(','),
  ...listOf(rows).map((row) => columns.map((col) => csvCell(row && row[col] != null ? row[col] : '')).join(',')),
].join('\r\n') + '\r\n';

/* Build the text files and the list of photos for one export. */
export function buildOfficeExport({ data, db, who, at, photoKeys = [] }) {
  const source = data && typeof data === 'object' ? data : {};
  const roof = source.roofing && typeof source.roofing === 'object' ? source.roofing : {};
  const customers = listOf(source.customers);
  const jobs = listOf(roof.workOrders);
  const invoices = listOf(source.invoices);
  const audit = listOf(source.audit);
  const photosHeld = listOf(photoKeys).map((key) => String(key || '')).filter(Boolean);
  const counts = {
    customers: customers.length,
    workOrders: jobs.length,
    invoices: invoices.length,
    staffAccounts: listOf(source.staffAccounts).length,
    contractors: listOf(roof.contractors).length,
    audit: audit.length,
    documents: listOf(source.documents).length,
    photos: photosHeld.length,
  };
  const stamp = String(at || new Date().toISOString());
  const day = stamp.slice(0, 10);
  const folder = `tiger-striped-office-${day}`;
  const note = `Photo files are carried inside this zip under photos/. The office photo store holds ${counts.photos} file${counts.photos === 1 ? '' : 's'}.`;
  const office = {
    format: 'tiger-striped-office-export',
    version: 2,
    packaged: 'zip',
    at: stamp,
    by: String((who && who.email) || ''),
    office: { rev: Number(db && db.rev) || 0, updatedAt: (db && db.updatedAt) || null },
    counts,
    note,
    data: source,
  };
  const readme = [
    'Tiger Striped office export',
    `Taken: ${stamp}`,
    `By: ${office.by || 'office'}`,
    '',
    'This zip holds a copy of everything the office keeps:',
    `- office.json: every record in the office (${counts.customers} customers, ${counts.workOrders} jobs, ${counts.invoices} invoices, ${counts.audit} audit lines, ${counts.photos} photo files).`,
    '- customers.csv, jobs.csv, invoices.csv, audit.csv: the main lists as spreadsheets (columns that exist are filled; blank means the record has no value for that column).',
    '- photos.csv: the name of each photo file in this zip.',
    `- photos/: the original picture files (${counts.photos} file${counts.photos === 1 ? '' : 's'}).`,
    '',
    'The JSON files hold the complete records. The CSV files are for reading in a spreadsheet and do not list every field.',
    '',
  ].join('\r\n');
  const files = [
    { name: 'README.txt', text: readme },
    { name: 'office.json', text: JSON.stringify(office, null, 2) },
    { name: 'customers.csv', text: csvOf(customers, ['id', 'name', 'email', 'phone', 'address', 'city', 'company']) },
    { name: 'jobs.csv', text: csvOf(jobs, ['id', 'customer', 'address', 'city', 'status', 'total', 'createdAt']) },
    { name: 'invoices.csv', text: csvOf(invoices, ['id', 'invoiceNumber', 'number', 'customer', 'amount', 'total', 'status', 'date', 'createdAt']) },
    { name: 'audit.csv', text: csvOf(audit, ['ref', 'id', 'at', 'actor', 'actorEmail', 'actorRole', 'action', 'subject', 'outcome']) },
    { name: 'photos.csv', text: csvOf(photosHeld.map((key) => ({ file: `photos/${key}` })), ['file']) },
  ];
  return { day, folder, filename: `${folder}.zip`, office, counts, files, photoKeys: photosHeld };
}

/* Yield zip entries: the text files first, then one photo at a time so only one
   picture is held in memory. */
export async function* officeExportEntries(parts, photoLoader) {
  for (const file of parts.files) yield { name: `${parts.folder}/${file.name}`, data: file.text };
  for (const key of parts.photoKeys) {
    let found = null;
    try {
      found = typeof photoLoader === 'function' ? await photoLoader(key) : null;
    } catch (err) {
      found = null;
    }
    if (found && found.bytes && found.bytes.length) {
      yield { name: `${parts.folder}/photos/${key}`, data: found.bytes };
    }
  }
}

export function officeZipStream(parts, photoLoader, { now = new Date() } = {}) {
  return zipStream(officeExportEntries(parts, photoLoader), { now });
}
