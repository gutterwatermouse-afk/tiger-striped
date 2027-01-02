// GDPR and PIPEDA pack (E12): a plain-English privacy notice, a breach plan,
// the records of processing and the data rights a customer can use. This is a
// draft for a lawyer's read, not legal advice, and no certification is claimed.
// No customer records and no secrets are held here.

export const GDPR_VERSION = '1';
export const GDPR_UPDATED = '2027-01-01';
export const GDPR_STATUS = "Draft for a lawyer's read";

export const GDPR_LIMITS = {
  keepAttestations: 10,
  signedByMax: 120,
  lawyerNoteMax: 200,
};

export const GDPR_SHORT_ANSWER = 'This pack says what personal data this app keeps, why, who else sees it, how long it is kept, how a data breach is handled, and how a person can use their privacy rights. It is a draft for a lawyer\'s read, not legal advice.';

export const GDPR_NOTICE = [
  {
    id: 'who',
    title: '1. Who holds your data',
    body: 'The office you deal with decides why the data is kept. Tiger Striped is the app that office uses, and it stores the records on the office\'s behalf. The owner of the office is the privacy contact.',
  },
  {
    id: 'collect',
    title: '2. What is kept',
    body: 'Your name, email, phone and addresses; the company you work for; your jobs, quotes, invoices, payments and messages; photos and documents you send; sign-in details kept only as one-way PBKDF2 codes; sign-in and session times; and the audit trail of changes.',
  },
  {
    id: 'why',
    title: '3. Why it is kept',
    body: 'To answer your request, quote and do the work, invoice you and record payment, keep the records the tax and record laws require, and keep the office and its records safe. Your data is not sold and is not used for advertising.',
  },
  {
    id: 'basis',
    title: '4. The lawful basis',
    body: 'PIPEDA asks for consent, with limited exceptions for a job or a payment. GDPR uses steps before a contract, the contract itself, a legal obligation (tax and records) and a legitimate interest in keeping the office secure. You can withdraw consent for optional uses at any time.',
  },
  {
    id: 'sharing',
    title: '5. Who else sees it',
    body: 'Only the owner, the staff the owner gives a seat to, and the outside services named on the Vendor list: hosting, email, text messages, card payments, maps, AI answer services and the off-site backup store when the owner connects one. A professional adviser or the tax authority sees records only where the law requires it. No personal data is sold.',
  },
  {
    id: 'transfers',
    title: '6. Where it goes',
    body: 'The app runs on Freebuff Sites / Cloudflare. The storage country and the governing law are not decided yet, as the draft data location note records. A transfer safeguard for EU or UK data, such as standard contractual clauses, is not in place yet and is named as a gap.',
  },
  {
    id: 'keep',
    title: '7. How long it is kept',
    body: 'The owner sets a retention rule for each kind of record: customers, jobs, invoices, documents and photos. Invoices cannot be set below 6 years. Audit lines are kept 24 months, then archived and removed. Backups keep 24 hourly and 15 daily copies, plus 30 daily off-site copies when a store is connected. The device copy stays until it is cleared.',
  },
  {
    id: 'device',
    title: '8. On your phone',
    body: 'The installed app keeps an offline copy in the browser so work is not lost without a signal. It is cleared from Privacy & account. There is no contact list, no continuous location, and no microphone or camera until you open the scanner or a photo tool. Card numbers are typed on Stripe\'s or PayPal\'s hosted page, never in this app.',
  },
  {
    id: 'contact',
    title: '9. How to ask',
    body: 'Ask the office you deal with, or open a support case in the app. A customer can download their own copy and send a deletion request from Privacy & account. No EU or UK representative has been appointed yet; that is named as a gap.',
  },
];

export const GDPR_RIGHTS = [
  { id: 'access', right: 'See your data', how: 'Ask the office, or download your own copy from Privacy & account. The office can export everything it holds in one zip.' },
  { id: 'correction', right: 'Correct a mistake', how: 'Ask the office to fix it. A change to an important record is written into the audit trail.' },
  { id: 'deletion', right: 'Ask for erasure', how: 'Send a deletion request from Privacy & account or ask the office. The erasure desk finds every record, shows what will go, and erases it with a receipt. Invoices are kept without the name where the law requires it.' },
  { id: 'portability', right: 'Take a copy with you', how: 'A customer can download their own copy. The office can take a one-button export of records, lists, audit lines and photos in one zip.' },
  { id: 'consent', right: 'Withdraw consent', how: 'Tell the office. Withdrawing consent stops optional uses. It does not undo processing that was lawful before you withdrew.' },
  { id: 'complaint', right: 'Make a complaint', how: 'Tell the office first. In Canada you can complain to the Office of the Privacy Commissioner of Canada. In the EU or UK, to your local data protection authority.' },
];

export const GDPR_BREACH_STEPS = [
  { id: 'contain', step: '1. Spot and contain', when: 'At once', who: 'Whoever finds it; the owner on call', what: 'Stop the leak, close the sign-in, remove the key or account, and keep the evidence. Do not delete logs.' },
  { id: 'record', step: '2. Write it down', when: 'Same working day', who: 'Owner', what: 'Write what happened, when it was found, what data and how many people are involved. Keep the record even if no one must be told.' },
  { id: 'assess', step: '3. Assess the risk', when: 'Within 24 hours', who: 'Owner, with a lawyer when needed', what: 'Is there a real risk of significant harm? Is it EU or UK personal data? Which customers are affected?' },
  { id: 'tell-people', step: '4. Tell the customers', when: 'Without undue delay', who: 'Owner', what: 'Tell each affected customer what happened, what data is involved, what was done and what they should do. The draft data agreement promises notice without undue delay after the office becomes aware.' },
  { id: 'tell-regulator', step: '5. Tell the regulator', when: 'GDPR: within 72 hours of becoming aware. PIPEDA: as soon as possible for a real risk of significant harm', who: 'Owner, with a lawyer', what: 'GDPR: report to the supervisory authority unless the breach is unlikely to put people at risk. PIPEDA: report to the Privacy Commissioner and notify affected people, and keep the breach record.' },
  { id: 'fix', step: '6. Fix and review', when: 'Within 30 days', who: 'Owner', what: 'Fix the cause, write the fix into the change log, update the Security page and this plan, and run the next review. The office answers in office hours and has no 24-hour telephone line.' },
];

export const GDPR_RECORDS = [
  { id: 'customers', activity: 'Customer records', data: 'Name, phone, email, addresses, notes, company', purpose: 'To answer requests, quote and do the work', basis: 'Steps before a contract; contract', kept: 'Owner-set retention rule', who: 'Office staff with a seat' },
  { id: 'jobs', activity: 'Jobs, photos and documents', data: 'Job details, photos and files, signed papers, messages', purpose: 'To run the job and prove it was done', basis: 'Contract; legal obligation', kept: 'Owner-set retention rule', who: 'Office staff; assigned crew; the customer\'s own file' },
  { id: 'money', activity: 'Invoices and payments', data: 'Amounts, GST, payment status, last four digits typed as a note', purpose: 'To bill, record payment and keep the books', basis: 'Legal obligation (tax and records)', kept: 'Invoices at least 6 years', who: 'Office; the customer\'s own invoices' },
  { id: 'staff', activity: 'Staff and partner accounts', data: 'Name, email, role, password hash, two-factor setup key, sign-in times', purpose: 'To run the office and control access', basis: 'Contract; legitimate interest', kept: 'While the account is open', who: 'Owner and administrators' },
  { id: 'audit', activity: 'Audit trail', data: 'Who did what, to which record, when, the office receive time and outcome', purpose: 'To prove what changed', basis: 'Legitimate interest; legal obligation', kept: '24 months, then archived and removed', who: 'Administrators' },
  { id: 'reads', activity: 'Audit trail read log', data: 'Who opened or exported the audit trail, and when', purpose: 'To watch who reads the trail', basis: 'Legitimate interest', kept: 'Last 200 reads beside the office settings', who: 'Administrators' },
  { id: 'support', activity: 'Support cases', data: 'Messages, email and pictures attached by the person', purpose: 'To answer the request', basis: 'Contract; legitimate interest', kept: 'While the case is open', who: 'Owner and the person who opened it' },
  { id: 'device', activity: 'Offline copy on a device', data: 'A working copy of the office in this browser', purpose: 'To keep working without a signal', basis: 'Consent through use', kept: 'Until cleared on the device', who: 'That device only' },
];

export const GDPR_GAPS = [
  'No lawyer has read this pack yet. It is a draft for a lawyer\'s read, not legal advice.',
  'No EU or UK representative has been appointed. One is needed before serving people in the EU or UK.',
  'The storage country and the governing law are not decided yet.',
  'No transfer safeguard for EU or UK data, such as standard contractual clauses, is in place yet.',
  'The breach plan has not been run in a drill, and the office has no 24-hour telephone line.',
  'There is no timed request log with a countdown for a data request. Requests run through the office inbox and the support case.',
  'No certification is claimed. This pack does not make the office certified under GDPR or PIPEDA.',
];

export const GDPR_EVIDENCE = [
  { label: 'Privacy & account (sign-in)', href: '#/privacy' },
  { label: 'Data agreement (draft)', href: '#/dpa' },
  { label: 'Vendor list', href: '#/vendors' },
  { label: 'Data location note (draft)', href: '#/location' },
  { label: 'Security page', href: '#/security' },
  { label: 'Written policies and HIPAA decision', href: '#/policies' },
  { label: 'Deletion & erasure (office sign-in)', href: '#/erasure' },
  { label: 'Written audit retention rule (plain text)', href: '/api/audit/retention.txt' },
];

export const GDPR_FAQ = [
  { question: 'Do we need this for Canadian customers?', answer: 'PIPEDA applies to commercial activity in Canada, so most of it is expected. GDPR applies when you serve people in the EU or UK. This pack covers both.' },
  { question: 'What should I do if data may have leaked?', answer: 'Tell the office at once. The office starts the breach plan: contain it, write it down, assess the risk, then tell the people and the regulator where the law requires it.' },
  { question: 'How fast is a data request answered?', answer: 'PIPEDA and GDPR ask for an answer within 30 days. The office aims to answer within 30 days. There is no timed request log in the app yet.' },
  { question: 'Do you sell personal data?', answer: 'No. Personal data is not sold and is not used for advertising.' },
  { question: 'Can a person get a copy of their data?', answer: 'Yes. A customer can download their own copy from Privacy & account, and the office can export everything it holds in one zip.' },
];

const cleanText = (value, limit) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit);

/* Validate the owner's yearly review of the pack. The typed name is the
   signature; the office adds the account, role and time. A box must be ticked
   so a stray click does not sign the review. */
export function cleanGdprAttestation(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const year = Number(raw.year);
  if (!Number.isInteger(year) || year < 2024 || year > 2100) {
    return { ok: false, error: 'Enter the year as a whole number from 2024 to 2100.' };
  }
  const signedBy = cleanText(raw.signedBy, GDPR_LIMITS.signedByMax);
  if (signedBy.length < 2) return { ok: false, error: 'Type your name to sign the GDPR and PIPEDA pack.' };
  if (raw.confirmed !== true) {
    return { ok: false, error: 'Tick the box to confirm you have read the pack and it is true today.' };
  }
  const lawyerNote = cleanText(raw.lawyerNote, GDPR_LIMITS.lawyerNoteMax);
  return { ok: true, value: { year, signedBy, lawyerNote } };
}

export function cleanGdprAttestations(list) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== 'object') continue;
    const year = Number(raw.year);
    if (!Number.isInteger(year) || year < 2024 || year > 2100) continue;
    const signedBy = cleanText(raw.signedBy, GDPR_LIMITS.signedByMax);
    if (signedBy.length < 2) continue;
    const key = String(year);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      year,
      signedBy,
      lawyerNote: cleanText(raw.lawyerNote, GDPR_LIMITS.lawyerNoteMax),
      at: cleanText(raw.at, 40),
      by: cleanText(raw.by, 80),
      byEmail: cleanText(raw.byEmail, 120),
      byRole: cleanText(raw.byRole, 20),
    });
    if (out.length >= GDPR_LIMITS.keepAttestations) break;
  }
  return out.sort((a, b) => b.year - a.year);
}

export function gdprCurrentYear(now = new Date()) {
  return now.getUTCFullYear();
}

export function gdprStatus(attestations, now = new Date()) {
  const list = cleanGdprAttestations(attestations);
  const year = gdprCurrentYear(now);
  const current = list.find((one) => one.year === year) || null;
  return {
    id: current ? 'signed' : 'due',
    label: current ? `Reviewed for ${year}` : `Not signed for ${year}`,
    tone: current ? 'ok' : 'warn',
    year,
    current,
  };
}

export function gdprPayload(attestations, now = new Date()) {
  const list = cleanGdprAttestations(attestations);
  const year = gdprCurrentYear(now);
  const current = list.find((one) => one.year === year) || null;
  const status = gdprStatus(list, now);
  return {
    version: GDPR_VERSION,
    updated: GDPR_UPDATED,
    statusLabel: GDPR_STATUS,
    currentYear: year,
    shortAnswer: GDPR_SHORT_ANSWER,
    notice: GDPR_NOTICE,
    rights: GDPR_RIGHTS,
    breach: GDPR_BREACH_STEPS,
    records: GDPR_RECORDS,
    gaps: GDPR_GAPS,
    evidence: GDPR_EVIDENCE,
    faq: GDPR_FAQ,
    attestations: list,
    current,
    latest: list[0] || null,
    status,
    summary: {
      years: list.length,
      currentSigned: Boolean(current),
      currentYear: year,
      notice: GDPR_NOTICE.length,
      breachSteps: GDPR_BREACH_STEPS.length,
      records: GDPR_RECORDS.length,
    },
  };
}

export function gdprText(attestations, now = new Date()) {
  const data = gdprPayload(attestations, now);
  const out = [];
  out.push('TIGER STRIPED - GDPR AND PIPEDA PACK');
  out.push(`Version ${data.version}, last updated ${data.updated}`);
  out.push(`Status: ${data.statusLabel}`);
  out.push('');
  out.push('WHAT THIS PACK IS');
  out.push(data.shortAnswer);
  out.push('');
  out.push('PRIVACY NOTICE');
  for (const one of data.notice) {
    out.push(one.title);
    out.push(one.body);
    out.push('');
  }
  out.push('THE BREACH PLAN');
  for (const one of data.breach) out.push(`${one.step} (${one.when}; ${one.who}) - ${one.what}`);
  out.push('');
  out.push('RECORDS OF PROCESSING');
  for (const one of data.records) {
    out.push(`- ${one.activity}: data ${one.data}. Why: ${one.purpose}. Basis: ${one.basis}. Kept: ${one.kept}. Who sees it: ${one.who}.`);
  }
  out.push('');
  out.push('DATA RIGHTS');
  for (const one of data.rights) out.push(`- ${one.right}: ${one.how}`);
  out.push('');
  out.push('WHAT THIS OFFICE DOES NOT HAVE YET');
  for (const gap of data.gaps) out.push(`- ${gap}`);
  out.push('');
  out.push('EVIDENCE TO ATTACH');
  for (const item of data.evidence) out.push(`- ${item.label}: ${item.href}`);
  out.push('');
  out.push('YEARLY OWNER REVIEW');
  if (data.current) {
    out.push(`${data.current.year}: signed by ${data.current.signedBy} on ${data.current.at || 'date not recorded'}.`);
    out.push(`Lawyer note: ${data.current.lawyerNote || 'none recorded'}.`);
    out.push(`Account: ${data.current.byEmail || data.current.by || 'owner'} (${data.current.byRole || 'admin'}).`);
  } else {
    out.push(`No sign-off recorded for ${data.currentYear} yet.`);
  }
  for (const old of data.attestations.filter((one) => one.year !== data.currentYear)) {
    out.push(`${old.year}: signed by ${old.signedBy} on ${old.at || 'date not recorded'}. Lawyer note: ${old.lawyerNote || 'none recorded'}.`);
  }
  out.push('');
  out.push('This is a draft for a lawyer\'s read, not legal advice. No certification is claimed.');
  out.push('');
  return out.join('\n');
}
