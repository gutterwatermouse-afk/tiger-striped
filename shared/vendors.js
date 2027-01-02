// Vendor list: every outside service that can touch company data in this build,
// with the last review the owner recorded. The list of services comes from the
// data agreement's subprocessor list, so both papers always name the same
// services. A review says who checked the service, when, and what they found.
// Nothing here holds a secret or a customer record.

import { SUBPROCESSORS } from './dpa.js';

export const VENDORS_VERSION = '1';
export const VENDORS_UPDATED = '2026-12-31';

/* Statuses an administrator may record. "due" is shown for a service that has
   no review on file yet; it is not a value an administrator can choose. */
export const VENDOR_STATUSES = [
  { id: 'due', label: 'Not checked yet', tone: 'muted' },
  { id: 'ok', label: 'No change', tone: 'ok' },
  { id: 'watch', label: 'Watch', tone: 'warn' },
  { id: 'action', label: 'Action needed', tone: 'bad' },
];
export const VENDOR_REVIEW_STATUSES = VENDOR_STATUSES.filter((one) => one.id !== 'due');
const REVIEW_IDS = new Set(VENDOR_REVIEW_STATUSES.map((one) => one.id));
const STATUS_BY_ID = new Map(VENDOR_STATUSES.map((one) => [one.id, one]));

const cleanText = (value, limit) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit);

const cleanReviews = (reviews) => {
  if (!reviews || typeof reviews !== 'object' || Array.isArray(reviews)) return {};
  const out = {};
  for (const [id, raw] of Object.entries(reviews)) {
    if (!raw || typeof raw !== 'object' || !REVIEW_IDS.has(String(raw.status || ''))) continue;
    const at = cleanText(raw.at, 40);
    if (!at) continue;
    out[String(id)] = {
      at,
      by: cleanText(raw.by, 80),
      status: String(raw.status),
      note: cleanText(raw.note, 240),
    };
  }
  return out;
};

export function vendorList(reviews = {}) {
  const held = cleanReviews(reviews);
  return SUBPROCESSORS.map((vendor) => {
    const review = held[String(vendor.id)] || null;
    const status = review ? review.status : 'due';
    const meta = STATUS_BY_ID.get(status) || STATUS_BY_ID.get('due');
    return {
      id: String(vendor.id),
      name: String(vendor.name || ''),
      purpose: String(vendor.purpose || ''),
      data: String(vendor.data || ''),
      when: String(vendor.when || ''),
      status,
      statusLabel: meta.label,
      reviewed: Boolean(review),
      reviewedAt: review ? review.at : '',
      reviewedBy: review ? review.by : '',
      note: review ? review.note : '',
    };
  });
}

export function vendorSummary(vendors = []) {
  const list = Array.isArray(vendors) ? vendors : [];
  const count = (id) => list.filter((one) => one && one.status === id).length;
  const summary = {
    total: list.length,
    checked: list.filter((one) => one && one.reviewed).length,
    due: count('due'),
    ok: count('ok'),
    watch: count('watch'),
    action: count('action'),
  };
  return summary;
}

export function vendorsText(vendors = []) {
  const list = Array.isArray(vendors) ? vendors : [];
  const summary = vendorSummary(list);
  const out = [
    'TIGER STRIPED - VENDOR LIST',
    `Version ${VENDORS_VERSION} - last updated ${VENDORS_UPDATED}`,
    `Services listed: ${summary.total} - checked: ${summary.checked} - not checked yet: ${summary.due} - watch: ${summary.watch} - action needed: ${summary.action}`,
    '',
    'Every outside service that can touch company data in this build, what it holds and when it is used. The owner records a review after checking each service. This list matches the subprocessor list in the draft data agreement.',
    '',
    'STATUS KEY',
    ...VENDOR_STATUSES.map((one) => `  ${one.label}`),
    '',
  ];
  list.forEach((vendor, index) => {
    out.push(`${index + 1}. ${vendor.name}`);
    out.push(`   Purpose: ${vendor.purpose}`);
    out.push(`   Data it touches: ${vendor.data}`);
    out.push(`   When used: ${vendor.when}`);
    out.push(`   Last checked: ${vendor.reviewedAt ? `${vendor.reviewedAt.slice(0, 10)}${vendor.reviewedBy ? ` by ${vendor.reviewedBy}` : ''}` : 'Not checked yet'}`);
    out.push(`   Status: ${vendor.statusLabel}`);
    if (vendor.note) out.push(`   Note: ${vendor.note}`);
    out.push('');
  });
  out.push('This list covers the services this build uses. A new service must be added to the data agreement and this list before it goes live.');
  return `${out.join('\n')}\n`;
}
