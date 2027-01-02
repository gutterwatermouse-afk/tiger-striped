// Trust page: one public page that answers the six questions a buyer asks,
// with links to the evidence held in this build. Every claim here is true of
// the build and the gaps are stated plainly. No customer records are read.

export const TRUST_VERSION = '1';
export const TRUST_UPDATED = '2026-12-31';

export const TRUST_QUESTIONS = [
  {
    id: 'trust-data',
    question: 'Can we trust you with our data?',
    short: 'Security page, data agreement, vendor list, data location note.',
    answer: 'Security controls and outside services are written down in plain words, including the gaps that are still open.',
    points: [
      'Every outside service that can touch company data is named on the vendor list, with what it holds and when it is used. The owner records a review date after checking each service.',
      'The data agreement is a plain-English draft for a customer\'s lawyer, not legal advice. It covers handling, security, subprocessors, breach notice, return and deletion.',
      'Passwords are stored only as one-way PBKDF2 codes. Two-factor keys are sealed with AES-GCM when the host holds a key, so a copy of the office record alone makes no code. The encryption statement says what is encrypted, by whom and with what, and what is not encrypted yet.',
      'No card number reaches this app. Card checkout, where switched on, uses Stripe\'s or PayPal\'s hosted page.',
      'This is not a claim of SOC 2 or an outside penetration test. Both gaps are named on the Security page.',
      'The GDPR and PIPEDA pack is a draft privacy notice, breach plan and records of processing for a lawyer\'s read. No certification is claimed and no lawyer has reviewed it yet.',
    ],
    links: [
      { label: 'Security page', href: '#/security' },
      { label: 'Encryption statement', href: '#/encryption' },
      { label: 'GDPR and PIPEDA pack', href: '#/gdpr' },
      { label: 'PCI answer (SAQ A)', href: '#/pci' },
      { label: 'Data agreement', href: '#/dpa' },
      { label: 'Vendor list', href: '#/vendors' },
      { label: 'Data location note', href: '#/location' },
    ],
  },
  {
    id: 'trust-audit',
    question: 'Can you prove who did what?',
    short: 'Sealed audit trail, audit export, per-record undo and access review.',
    answer: 'Every office change writes a sealed line into the audit trail. The trail is chained, kept 24 months and can be taken out in one file.',
    points: [
      'Each audit line carries the fingerprint of the line before it, so a changed or removed line breaks the chain. The office verifies the chain and seals it again after each save.',
      'An administrator can download the whole trail as one CSV, oldest first, and can freeze a seal by hand.',
      'Per-record undo reverses one wrong change without rolling back the whole office. A restore drill checks a backup in a test copy.',
      'Access review lists everyone who can sign in, their role, two-factor state and last seen time. Each person can be removed from there.',
    ],
    links: [
      { label: 'Security page', href: '#/security' },
      { label: 'Access review (office sign-in)', href: '#/access-review' },
      { label: 'Audit trail (office sign-in)', href: '#/audit' },
    ],
  },
  {
    id: 'trust-uptime',
    question: 'Will it stay up?',
    short: 'Status page, incident plan, backups, rate limits, staging and rollback.',
    answer: 'The app has a public status page, a written incident plan, backup copies, rate limits and an owner-run restore drill.',
    points: [
      'The public status page shows four live checks and any note from the owner. The incident plan names who is on call, who writes to customers and the one promise the office makes.',
      'The office keeps 24 hourly and 15 daily backup copies. An owner can connect an encrypted daily copy to a second S3-compatible store outside the hosting platform.',
      'Every server door has a rate limit. Errors are caught and counted, and a staging copy is checked before a build reaches production.',
      'Honest limit: the status page comes from the office itself, so an outside watch is the one that reports an office outage. No 24-hour telephone line is offered.',
    ],
    links: [
      { label: 'Status page', href: '#/status' },
      { label: 'Security page', href: '#/security' },
      { label: 'Data location note', href: '#/location' },
    ],
  },
  {
    id: 'trust-export',
    question: 'Can we get our data out?',
    short: 'One-button export, accounting export, retention rules and erasure with a receipt.',
    answer: 'The office can take every record out in one zip, export accounting files, set retention rules and erase a customer with a receipt.',
    points: [
      'One-button export gives every record, CSV list, audit line and photo file in one zip. An administrator can run it at any time.',
      'Accounting export makes a zip for QuickBooks Online or Xero with invoices, payments and payroll, for an optional date range.',
      'The owner sets how long each kind of record is kept. Records past the rule are removed on a daily check, and audit lines are archived before they age out.',
      'A deletion request finds every record held about a customer, shows what will go, and writes a receipt when it is done.',
    ],
    links: [
      { label: 'Data agreement', href: '#/dpa' },
      { label: 'Security page', href: '#/security' },
    ],
  },
  {
    id: 'trust-rules',
    question: 'Does it meet our rules?',
    short: 'Single sign-on, automatic user setup, custom roles, enforced two-factor and access review.',
    answer: 'The office supports company sign-in, directory user setup, custom roles and an enforced two-factor rule. It says plainly which standards are not held yet.',
    points: [
      'Single sign-on uses OpenID Connect, which Microsoft, Google and Okta offer. A company directory can add, update and close accounts through SCIM 2.0.',
      'Custom roles set which screens a role can open. The owner can require two-factor for every staff account, set session length and device count, and limit administrator sign-in to office networks.',
      'The audit trail is chained and sealed, and access review shows who can sign in.',
      'Every direct library and exact version is named on the public software and patch watch page, with a written patch plan, a dependency watch script and a weekly GitHub workflow that runs once the project is in a GitHub repository.',
      'Six written policies are published at #/policies (information security, access, backup, incident, vendor and staff device) and the owner signs each one once a year. The HIPAA decision is recorded there: this office holds no health information and offers no HIPAA business associate agreement.',
      'Honest gaps: no SOC 2 report, no outside penetration test, no SAML single sign-on, no group-based roles from the directory, no HIPAA cover, no outside audit of the written policies and no quarterly outside vulnerability scan.',
    ],
    links: [
      { label: 'Security page', href: '#/security' },
      { label: 'Written policies and HIPAA decision', href: '#/policies' },
      { label: 'Software and patch watch', href: '#/dependencies' },
      { label: 'Access review (office sign-in)', href: '#/access-review' },
      { label: 'Data agreement', href: '#/dpa' },
    ],
  },
  {
    id: 'trust-support',
    question: 'Will you support us?',
    short: 'Help in the app, support contact, onboarding and the status page.',
    answer: 'Help, onboarding and a support contact are in the app, with a public status page for outages.',
    points: [
      'In-app Help & training has short guides for the office, crew, partners and customers, plus the first-week onboarding checklist and guided portal tours.',
      'Support tiers are published on the Support screen and the owner can edit them there. Defaults: Standard (included with every paid seat, first reply within 1 business day), Priority ($149 CAD per company per month, 4 business hours) and Enterprise ($399 CAD per company per month, 2 business hours and a named contact). All run in office hours.',
      'The status page and incident plan say what happens when something breaks and who writes to customers.',
      'A signed uptime service level agreement and 24-hour telephone support are not offered today. The owner sets the uptime promise and the two names on the incident plan.',
    ],
    links: [
      { label: 'Support', href: '#/support' },
      { label: 'Status page', href: '#/status' },
      { label: 'Security page', href: '#/security' },
    ],
  },
];

export function trustText() {
  const out = [
    'TIGER STRIPED - TRUST PAGE',
    `Version ${TRUST_VERSION} - last updated ${TRUST_UPDATED}`,
    '',
    'The six questions a buyer asks, answered in plain words with the evidence this build holds. The gaps are stated plainly.',
    '',
  ];
  TRUST_QUESTIONS.forEach((one, index) => {
    out.push(`${index + 1}. ${one.question}`);
    out.push(`   Short answer: ${one.answer}`);
    out.push('   What this build holds:');
    one.points.forEach((point) => out.push(`   - ${point}`));
    out.push(`   Where to read more: ${one.links.map((link) => `${link.label} (${link.href})`).join('; ')}`);
    out.push('');
  });
  out.push('This page describes the build that is live today. It is not a claim of SOC 2, an outside penetration test or legal advice.');
  return `${out.join('\n')}\n`;
}
