// PCI answer (SAQ A): one public page that answers the card-payment questions
// a buyer asks, the twelve PCI DSS requirements answered one by one, the honest
// gaps, and the owner's yearly sign-off. No card data, no customer records and
// no secrets are held here.

export const PCI_VERSION = '1';
export const PCI_UPDATED = '2027-01-01';

export const PCI_LIMITS = {
  keepAttestations: 10,
  signedByMax: 120,
  letterRefMax: 200,
};

export const PCI_SHORT_ANSWER = 'This office does not take, see, hold or store a card number.';

export const PCI_SCOPE = [
  { id: 'store', question: 'Does the app store, process or transmit cardholder data?', answer: 'No. There is no card number field, no card form and no card payment page in this app.' },
  { id: 'sad', question: 'Does the app store sensitive authentication data (security code, full track)?', answer: 'No. No security code, expiry date or card token is typed into or kept by this app.' },
  { id: 'network', question: 'Does the app share a network with a system that does?', answer: 'No. The app runs on its own host, with its own storage.' },
  { id: 'gateway', question: 'Is the app a payment page or a payment gateway?', answer: 'No. It has no card form. Where checkout is switched on, the card is entered on Stripe\'s or PayPal\'s own hosted page.' },
  { id: 'keys', question: 'Does the app hold a payment provider key?', answer: 'Not for card data. Where checkout is switched on, the server may hold a provider API key to create the hosted payment page; card details are typed on the provider\'s page, never in this app.' },
  { id: 'lastfour', question: 'What card data can appear in the app?', answer: 'The last four digits only, typed by a person as a note on a payment record so a customer can say "the card ending 4021". Four digits cannot take a payment.' },
  { id: 'saq', question: 'Which SAQ would a merchant use?', answer: 'SAQ A, if the merchant takes cards only through Stripe\'s hosted pages or a terminal. This app does not change that answer.' },
];

export const PCI_REQUIREMENTS = [
  {
    num: 1,
    title: 'Install and keep a firewall between card data and untrusted networks',
    status: 'Not applicable to card data',
    tone: 'muted',
    answer: 'The app is served over HTTPS only, and the host\'s network firewall is the host\'s job. No card data is present in the app.',
  },
  {
    num: 2,
    title: 'Do not use vendor defaults for passwords or settings',
    status: 'Done',
    tone: 'ok',
    answer: 'No default password ships. The owner sets a password with a reset code. Staff passwords are set by the office and stored as one-way PBKDF2 codes, never as text.',
  },
  {
    num: 3,
    title: 'Protect stored cardholder data',
    status: 'Not applicable',
    tone: 'muted',
    answer: 'No cardholder data is stored. The one secret the office must read back, the two-factor key, is sealed with AES-GCM when the host holds a key; production reports whether that key is set on the Access review screen. No card data is held either way.',
  },
  {
    num: 4,
    title: 'Encrypt card data in transit over open networks',
    status: 'Not applicable to card data',
    tone: 'muted',
    answer: 'All traffic to the app is HTTPS. No card data is sent to or through the app.',
  },
  {
    num: 5,
    title: 'Protect against malware and keep antivirus current',
    status: 'Host\'s job',
    tone: 'muted',
    answer: 'The app is a web app; nothing is installed on the user\'s device. Device and host protection is the host\'s and the device owner\'s job.',
  },
  {
    num: 6,
    title: 'Build and maintain secure systems and software',
    status: 'Partly done',
    tone: 'warn',
    answer: 'One small codebase, one build per change, a test with each change and no third-party scripts in the page. Direct libraries are listed with a written patch plan on the Software and patch watch page. No outside code review or penetration test yet.',
  },
  {
    num: 7,
    title: 'Restrict access to card data by business need',
    status: 'Done for records',
    tone: 'ok',
    answer: 'Five roles (owner, sales, partner, crew and customer) and custom roles. A crew member never sees partner pay, invoices or the books. Every office route checks the role on the server, not only on the screen.',
  },
  {
    num: 8,
    title: 'Identify and authenticate every person with a computer',
    status: 'Done',
    tone: 'ok',
    answer: 'Every person has their own sign-in. Sessions last 12 hours by default and the owner can shorten them. Five wrong passwords rest the door for 15 minutes. Two-factor can be required from everyone, and the office refuses to answer anyone without a code when it is on. Company sign-in (OpenID Connect) and directory setup (SCIM 2.0) are available.',
  },
  {
    num: 9,
    title: 'Restrict physical access to card data',
    status: 'Not applicable',
    tone: 'muted',
    answer: 'The app holds no card data and the office runs no server of its own.',
  },
  {
    num: 10,
    title: 'Log and monitor all access',
    status: 'Done',
    tone: 'ok',
    answer: 'Every important action writes a line: who, when, what, to which record and the outcome. The trail is chained, each new line carries the office receive time, the last 200 reads of the trail are logged, and the 24-month retention rule is published. A changed or removed line shows up when the trail is checked.',
  },
  {
    num: 11,
    title: 'Test security systems and processes regularly',
    status: 'Partly done',
    tone: 'warn',
    answer: 'Automated checks and a software and patch watch run with every build. No quarterly outside vulnerability scan and no annual penetration test yet.',
  },
  {
    num: 12,
    title: 'Keep a policy for information security',
    status: 'Done',
    tone: 'ok',
    answer: 'Six written policies (information security, access, backup, incident, vendor, staff device) are published at #/policies and signed by the owner once a year; each signature is written into the audit trail. No outside auditor has reviewed them yet.',
  },
];

export const PCI_GAPS = [
  'No SOC 2 report.',
  'No outside penetration test.',
  'No quarterly outside vulnerability scan (an ASV scan, in PCI words).',
  'No outside auditor has reviewed the written policies yet.',
  'No HIPAA cover.',
  'No PCI DSS certificate is claimed. The app is out of scope for card data because it never receives one.',
];

export const PCI_EVIDENCE = [
  { label: 'Security page, printed', href: '#/security' },
  { label: 'Audit trail and Check the trail (office sign-in)', href: '#/audit' },
  { label: 'Access review (office sign-in)', href: '#/access-review' },
  { label: 'Written audit retention rule (plain text)', href: '/api/audit/retention.txt' },
  { label: 'Software and patch watch', href: '#/dependencies' },
  { label: 'Written policies and HIPAA decision', href: '#/policies' },
  { label: 'Change log', href: '#/change-log' },
];

export const PCI_FAQ = [
  { question: 'Do you store card numbers?', answer: 'No. The app has no card number field. The only card detail it can hold is the last four digits, typed by a person as a note.' },
  { question: 'Where does a card payment happen?', answer: 'Outside this app: on Stripe\'s or PayPal\'s hosted page, on a partner\'s terminal, or by bank transfer. The office records that the money arrived.' },
  { question: 'Do you hold a PCI DSS certificate?', answer: 'No, and this app does not need one: it never touches card data. The merchant\'s card handling is covered by their own provider. We will not claim a certificate we do not hold.' },
  { question: 'Who can see our records?', answer: 'The owner and the staff the owner gives a seat to. A crew member sees their own jobs and never the money. A sales associate sees customers and jobs and never what a partner is paid. Every route checks this on the server.' },
  { question: 'How do we know the audit trail was not edited?', answer: 'Each line carries a fingerprint of itself and of the line before it. Check the trail walks the whole trail and names the first line that does not match. A person who can rewrite every line could rebuild the chain; a single changed, removed or moved line is caught.' },
];

const cleanText = (value, limit) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit);

/* Validate the owner's yearly signature. The typed name is the signature; the
   office adds the signed-in account, role and time. A box must be ticked so a
   stray click does not sign the answer. */
export function cleanPciAttestation(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const year = Number(raw.year);
  if (!Number.isInteger(year) || year < 2024 || year > 2100) {
    return { ok: false, error: 'Enter the year as a whole number from 2024 to 2100.' };
  }
  const signedBy = cleanText(raw.signedBy, PCI_LIMITS.signedByMax);
  if (signedBy.length < 2) return { ok: false, error: 'Type your name to sign the PCI answer.' };
  if (raw.confirmed !== true) {
    return { ok: false, error: 'Tick the box to confirm you have read the answer and it is true today.' };
  }
  const letterRef = cleanText(raw.letterRef, PCI_LIMITS.letterRefMax);
  return { ok: true, value: { year, signedBy, letterRef } };
}

export function cleanPciAttestations(list) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== 'object') continue;
    const year = Number(raw.year);
    if (!Number.isInteger(year) || year < 2024 || year > 2100) continue;
    const signedBy = cleanText(raw.signedBy, PCI_LIMITS.signedByMax);
    if (signedBy.length < 2) continue;
    const key = String(year);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      year,
      signedBy,
      letterRef: cleanText(raw.letterRef, PCI_LIMITS.letterRefMax),
      at: cleanText(raw.at, 40),
      by: cleanText(raw.by, 80),
      byEmail: cleanText(raw.byEmail, 120),
      byRole: cleanText(raw.byRole, 20),
    });
    if (out.length >= PCI_LIMITS.keepAttestations) break;
  }
  return out.sort((a, b) => b.year - a.year);
}

export function pciCurrentYear(now = new Date()) {
  return now.getUTCFullYear();
}

export function pciStatus(attestations, now = new Date()) {
  const list = cleanPciAttestations(attestations);
  const year = pciCurrentYear(now);
  const current = list.find((one) => one.year === year) || null;
  return {
    id: current ? 'signed' : 'due',
    label: current ? `Signed for ${year}` : `Not signed for ${year}`,
    tone: current ? 'ok' : 'warn',
    year,
    current,
  };
}

export function pciPayload(attestations, now = new Date()) {
  const list = cleanPciAttestations(attestations);
  const year = pciCurrentYear(now);
  const current = list.find((one) => one.year === year) || null;
  const status = pciStatus(list, now);
  return {
    version: PCI_VERSION,
    updated: PCI_UPDATED,
    currentYear: year,
    shortAnswer: PCI_SHORT_ANSWER,
    scope: PCI_SCOPE,
    requirements: PCI_REQUIREMENTS,
    gaps: PCI_GAPS,
    evidence: PCI_EVIDENCE,
    faq: PCI_FAQ,
    attestations: list,
    current,
    latest: list[0] || null,
    status,
    summary: {
      years: list.length,
      currentSigned: Boolean(current),
      currentYear: year,
      requirements: PCI_REQUIREMENTS.length,
    },
  };
}

export function pciText(attestations, now = new Date()) {
  const data = pciPayload(attestations, now);
  const out = [];
  out.push('TIGER STRIPED - PCI ANSWER (SAQ A)');
  out.push(`Version ${data.version}, last updated ${data.updated}`);
  out.push('');
  out.push('THE SHORT ANSWER');
  out.push(data.shortAnswer);
  out.push('No card number, security code, expiry date or card token is typed into this app, sent to it or kept by it.');
  out.push('The only card detail the app can hold is the last four digits, typed as a note on a payment record.');
  out.push('');
  out.push('SCOPE, IN THE WORDS AN ASSESSOR USES');
  for (const row of data.scope) out.push(`- ${row.question} ${row.answer}`);
  out.push('');
  out.push('THE TWELVE REQUIREMENTS, ONE BY ONE');
  for (const req of data.requirements) out.push(`${req.num}. ${req.title} [${req.status}] - ${req.answer}`);
  out.push('');
  out.push('WHAT THIS OFFICE DOES NOT HAVE YET');
  for (const gap of data.gaps) out.push(`- ${gap}`);
  out.push('');
  out.push('EVIDENCE TO ATTACH');
  for (const item of data.evidence) out.push(`- ${item.label}: ${item.href}`);
  out.push('');
  out.push('ANNUAL OWNER SIGN-OFF');
  if (data.current) {
    out.push(`${data.current.year}: signed by ${data.current.signedBy} on ${data.current.at || 'date not recorded'}.`);
    out.push(`Stripe letter or note: ${data.current.letterRef || 'none recorded'}.`);
    out.push(`Account: ${data.current.byEmail || data.current.by || 'owner'} (${data.current.byRole || 'admin'}).`);
  } else {
    out.push(`No sign-off recorded for ${data.currentYear} yet.`);
  }
  for (const old of data.attestations.filter((one) => one.year !== data.currentYear)) {
    out.push(`${old.year}: signed by ${old.signedBy} on ${old.at || 'date not recorded'}. Stripe letter or note: ${old.letterRef || 'none recorded'}.`);
  }
  out.push('');
  out.push('This is a factual answer about this app, not a PCI DSS certificate and not legal advice.');
  out.push('');
  return out.join('\n');
}
