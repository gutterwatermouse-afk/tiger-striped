// Security questionnaire pack: the 100 questions a buyer sends, answered once
// from the facts this build holds, with evidence links and the gaps named.
// Nothing here holds a secret or a customer record.

export const QUESTIONNAIRE_VERSION = '1';
export const QUESTIONNAIRE_UPDATED = '2026-12-31';

export const QUESTIONNAIRE_SECTIONS = [
  { id: 'company', title: 'Company and compliance', lede: 'What Tiger Striped holds, what it does not hold, and how to report a security issue.' },
  { id: 'access', title: 'Access and identity', lede: 'Sign-in, passwords, two-factor, single sign-on, roles and removing access.' },
  { id: 'data', title: 'Data protection and encryption', lede: 'Encryption in transit and at rest, secret handling, keys and file access.' },
  { id: 'hosting', title: 'Hosting and network', lede: 'Where the app runs, how builds reach production, and network limits.' },
  { id: 'backup', title: 'Backups and recovery', lede: 'Copy schedule, restore tests, off-site copies and recovery targets.' },
  { id: 'availability', title: 'Availability and incident response', lede: 'Status page, incident plan, breach notice, failover and support hours.' },
  { id: 'audit', title: 'Audit and logging', lede: 'The sealed audit trail, who can see it, retention and what is not logged.' },
  { id: 'privacy', title: 'Privacy and data rights', lede: 'Ownership, the draft data agreement, export, deletion and retention.' },
  { id: 'vendors', title: 'Vendors, AI and payments', lede: 'The nine named outside services, reviews, card handling and AI data.' },
  { id: 'development', title: 'Development, support and contracts', lede: 'Testing, rollback, support channels, end of service and legal papers.' },
];

const EVIDENCE = {
  trust: { label: 'Trust page', href: '#/trust' },
  security: { label: 'Security page', href: '#/security' },
  dpa: { label: 'Data agreement', href: '#/dpa' },
  vendors: { label: 'Vendor list', href: '#/vendors' },
  dependencies: { label: 'Software and patch watch', href: '#/dependencies' },
  pci: { label: 'PCI answer (SAQ A)', href: '#/pci' },
  gdpr: { label: 'GDPR and PIPEDA pack', href: '#/gdpr' },
  policies: { label: 'Written policies and HIPAA decision', href: '#/policies' },
  encryption: { label: 'Encryption statement', href: '#/encryption' },
  location: { label: 'Data location note', href: '#/location' },
  status: { label: 'Status page', href: '#/status' },
  support: { label: 'Support', href: '#/support' },
  privacy: { label: 'Privacy & account (sign-in)', href: '#/privacy' },
  audit: { label: 'Audit trail (office sign-in)', href: '#/audit' },
  access: { label: 'Access review (office sign-in)', href: '#/access-review' },
  roles: { label: 'Roles (office sign-in)', href: '#/roles' },
  erasure: { label: 'Erasure (office sign-in)', href: '#/erasure' },
};

const ask = (id, section, question, answer, evidence, gap = false) => ({
  id,
  section,
  question,
  answer,
  evidence: evidence.map((key) => EVIDENCE[key]).filter(Boolean),
  gap: Boolean(gap),
});

export const QUESTIONNAIRE_QUESTIONS = [
  // 1. Company and compliance
  ask('Q001', 'company', 'Do you hold a SOC 2 report?', 'No. This build holds no SOC 2 report. The Trust page and Security page state that gap and list the controls that do exist.', ['trust', 'security'], true),
  ask('Q002', 'company', 'Are you certified to ISO 27001?', 'No. No ISO 27001 certificate is held for this build.', ['trust'], true),
  ask('Q003', 'company', 'Has an independent company done a penetration test?', 'No. No outside penetration test report is held.', ['trust', 'security'], true),
  ask('Q004', 'company', 'Can you sign a HIPAA business associate agreement?', 'No. HIPAA is not offered for this build, and the office has recorded the decision on the public Written policies and HIPAA decision page: the office holds no health information and does not offer a HIPAA business associate agreement. Do not use the app to hold patient health information; a HIPAA-ready host would be needed first.', ['policies', 'trust'], true),
  ask('Q005', 'company', 'Do you store card numbers or hold PCI DSS paperwork?', 'The app never stores full card numbers or security codes. Card checkout uses hosted Stripe or PayPal pages. The PCI answer page answers the twelve requirements one by one and records the owner\'s yearly sign-off. The office holds no PCI DSS certificate in this build; we do not claim one.', ['pci', 'dpa', 'security'], true),
  ask('Q006', 'company', 'Do you have a written information-security policy?', 'Yes. Six short written policies are published at #/policies: information security, access, backup, incident, vendor and staff device. The office owner signs each one once a year and the signature is written into the audit trail. No outside auditor has reviewed the policies yet.', ['policies', 'security']),
  ask('Q007', 'company', 'Do you carry cyber insurance?', 'No cyber insurance certificate is attached in this build. Ask the office before a contract requires one.', ['support'], true),
  ask('Q008', 'company', 'How do we report a security problem?', 'Email security@tigerstriped.ca. It goes to the office owner, who aims to answer within two working days. There is no paid bug bounty.', ['security', 'support']),
  ask('Q009', 'company', 'Do you publish a lawyer-reviewed GDPR or PIPEDA pack?', 'No lawyer-reviewed pack is published yet. A public GDPR and PIPEDA pack at #/gdpr holds a plain-English privacy notice, a breach plan, records of processing and data rights, marked as a draft for a lawyer\'s read. It is not legal advice and no certification is claimed.', ['gdpr', 'dpa'], true),
  ask('Q010', 'company', 'Has an outside auditor reviewed your security?', 'No independent security audit is held. Outside checks are limited to automated tests, staging checks and the outside watch workflow.', ['security'], true),

  // 2. Access and identity
  ask('Q011', 'access', 'How do office users sign in?', 'With an email address and password. Passwords are stored only as one-way PBKDF2 hashes. A server session cookie keeps the sign-in.', ['security']),
  ask('Q012', 'access', 'How long does a session last, and does logout end it?', 'The default session is 12 hours. The owner can set 1 to 24 hours. Logout ends the session on the server.', ['security']),
  ask('Q013', 'access', 'Do you support multi-factor sign-in?', 'Yes. TOTP app codes are supported for office accounts, with single-use recovery codes. The owner can require two-factor for every staff account.', ['security']),
  ask('Q014', 'access', 'Do you support hardware security keys or passkeys?', 'No. TOTP app codes are supported; FIDO2/WebAuthn hardware keys and passkeys are not supported in this build.', ['trust'], true),
  ask('Q015', 'access', 'What happens after wrong passwords?', 'Five wrong tries rest the door for 15 minutes. The office can reset a password after verifying the person.', ['security']),
  ask('Q016', 'access', 'Do you support SAML 2.0 single sign-on?', 'No. SAML 2.0 is not supported. OpenID Connect (OIDC) single sign-on is supported with Microsoft, Google or Okta.', ['trust'], true),
  ask('Q017', 'access', 'How does single sign-on work?', 'Office single sign-on uses OpenID Connect with Microsoft, Google or Okta. Each office connects its own identity provider. SAML is not supported.', ['security']),
  ask('Q018', 'access', 'Can accounts be added and removed from your identity provider?', 'Yes. SCIM 2.0 can add, update and close accounts, with one starting role for new accounts. Access changes write audit lines.', ['security', 'audit']),
  ask('Q019', 'access', 'Can roles be limited to selected screens?', 'Yes. Administrators can define roles with the screens each role may open, so a sales person and a payroll person can see different parts of the office.', ['roles', 'security']),
  ask('Q020', 'access', 'How do you review access and remove a person?', 'The Access review screen lists every account, role, two-factor state and signed-in device. Removing a person closes their sessions. An administrator can set an office network allowlist.', ['access', 'security']),

  // 3. Data protection and encryption
  ask('Q021', 'data', 'Is traffic between users and the app encrypted?', 'Yes. Every browser page and request uses HTTPS. Session cookies are not readable by page scripts.', ['security']),
  ask('Q022', 'data', 'Is stored data encrypted at rest?', 'Cloudflare encrypts stored data at rest as the hosting platform. The app does not add its own database-level encryption layer for customer records. Two-factor secrets are sealed with AES-GCM when the server holds a secret key; the public Encryption statement shows the live sealing state and the gaps.', ['security', 'encryption']),
  ask('Q023', 'data', 'How are passwords protected?', 'Passwords are kept only as one-way PBKDF2-SHA256 hashes (60,000 rounds, random salt). Nobody, including the office, can read the original password.', ['security', 'encryption']),
  ask('Q024', 'data', 'How are two-factor secrets protected?', 'When the server holds a secret key, two-factor setup secrets are sealed with AES-GCM under a key derived from it, so a copy of the office record alone makes no code. Without that key the value is stored as plain text. A secret set up before the key was added is sealed automatically the next time that person enters a code. The Encryption statement shows which mode is live; secrets are never shown on public pages or exports.', ['security', 'encryption'], true),
  ask('Q025', 'data', 'How are off-site backup copies protected?', 'When connected, each copy is locked before upload with PBKDF2-SHA256 and AES-256-GCM under a server-held passphrase. The office reads each upload back and unlocks it to prove it matches.', ['location']),
  ask('Q026', 'data', 'Can customers use their own encryption keys?', 'No. Keys are managed through the hosting platform and server settings. Customers cannot bring or rotate their own encryption keys in this build.', ['security'], true),
  ask('Q027', 'data', 'How are service keys and secrets stored?', 'Service keys are held as protected server settings or sealed office fields. They are not shown on public pages and are left out of exports.', ['security']),
  ask('Q028', 'data', 'Can one customer see another customer’s records?', 'No. Records are tied to the customer, job or account. Signed-in users see only what their role and account allow, and customers see only their own jobs, invoices, photos and messages.', ['security']),
  ask('Q029', 'data', 'Is this a shared multi-tenant service?', 'No. One deployment serves one office workspace. A separate company needs its own deployment and data store.', ['location']),
  ask('Q030', 'data', 'How are uploaded pictures and files protected?', 'Uploaded files and photos are held in private Cloudflare R2 storage and served through the office after an access check, not from a public bucket.', ['security']),

  // 4. Hosting and network
  ask('Q031', 'hosting', 'Where is the app hosted?', 'On Freebuff Sites / Cloudflare: Workers for the app, D1 for live records, R2 for files and photos, and Realtime for live updates.', ['location', 'vendors']),
  ask('Q032', 'hosting', 'Which country or region holds the data?', 'The app runs on Cloudflare’s network. No single country or region is pinned in this build. The draft data location note records this as a decision still to make.', ['location'], true),
  ask('Q033', 'hosting', 'Who handles physical security of the servers?', 'No server hardware is kept at Tiger Striped offices. Cloudflare runs the data centers and their physical controls. The office does not hold its own data center audit reports.', ['location', 'vendors']),
  ask('Q034', 'hosting', 'Do you run a firewall or DDoS protection?', 'The site sits on Cloudflare hosting, which provides the platform’s standard edge protection. Tiger Striped does not run a separate firewall appliance or separate DDoS contract.', ['location']),
  ask('Q035', 'hosting', 'Has your network had an independent penetration test?', 'No. No independent network penetration test is held.', ['trust'], true),
  ask('Q036', 'hosting', 'How do you manage vulnerabilities?', 'The public Software and patch watch page lists every direct library and exact version, with a written patch plan: critical findings within 7 days, high findings in a runtime package within 14 days and in a build tool within 30 days, moderate within 30 days and low in the next planned build. A dependency watch script compares the lock file with that page, runs npm audit and fails a build on a high or critical runtime finding and on any critical finding anywhere. A GitHub workflow runs it every Monday and Dependabot asks for weekly updates once the project is in a GitHub repository. The owner records check results on the page. There is no separate quarterly outside vulnerability scan.', ['security', 'dependencies'], true),
  ask('Q037', 'hosting', 'Do you test changes before production?', 'Yes. Each build is previewed on a separate staging site and checked before it is published to production.', ['security']),
  ask('Q038', 'hosting', 'What happens if your hosting platform has an outage?', 'There is no active-active copy on a second host. An outage of the hosting platform takes the office offline. A daily off-site backup copy can be kept if the owner connects a store.', ['location'], true),
  ask('Q039', 'hosting', 'Can we move our data to another host?', 'Yes. An administrator can download a full export archive of records, CSV lists, audit lines and photo files. A ready-made migration tool to another platform is not included.', ['dpa']),
  ask('Q040', 'hosting', 'Do you publish historical uptime numbers?', 'The status page shows current checks from the office. No public historical uptime chart or independent outside uptime monitor is attached.', ['status'], true),

  // 5. Backups and recovery
  ask('Q041', 'backup', 'How often are backups taken?', 'A whole-office copy is taken every hour. The office keeps 24 hourly copies and 15 daily copies on the hosting platform.', ['security', 'location']),
  ask('Q042', 'backup', 'Are backups automatic?', 'Yes. Copies are made automatically, and an owner can list copies and restore from one in the office.', ['status']),
  ask('Q043', 'backup', 'Do you test that backups restore?', 'Yes. A restore drill builds a test copy and checks it without replacing live records. The latest drill result is shown with the backups.', ['security']),
  ask('Q044', 'backup', 'Do you keep an off-site backup copy?', 'An encrypted daily copy can be sent to an owner-chosen S3-compatible store. It is optional and off by default, so no off-site copy exists unless the owner connects a store.', ['location', 'vendors'], true),
  ask('Q045', 'backup', 'How is the off-site copy encrypted?', 'Each daily copy is locked before upload with PBKDF2-SHA256 (100,000 rounds) and AES-256-GCM under a passphrase kept in server settings. The upload is read back and unlocked to verify it.', ['location']),
  ask('Q046', 'backup', 'How long are backups kept?', 'The hosting platform keeps 24 hourly and 15 daily copies. A connected off-site store keeps the newest 30 daily copies.', ['location']),
  ask('Q047', 'backup', 'What are your recovery time and recovery point targets?', 'No signed recovery time or recovery point objective is offered. Copies are hourly on the platform and daily off-site when connected; actual restore time depends on copy size and host.', ['status'], true),
  ask('Q048', 'backup', 'Who can open or restore a backup?', 'Only a signed-in administrator can list copies or run a restore. Off-site store keys and the passphrase stay in hosting secrets, not in office records.', ['security']),
  ask('Q049', 'backup', 'What if someone deletes or changes a record by mistake?', 'Most edits keep an undo entry, so one wrong change can be reversed in the office. A full restore from backup is owner only and leaves sign-ins alone.', ['security']),
  ask('Q050', 'backup', 'Can we take our data out at any time?', 'Yes. One-button export gives records, CSV lists, audit lines and photo files in one zip. Accounting files export for QuickBooks Online or Xero. Backups themselves are restored in place by the owner.', ['dpa', 'trust']),

  // 6. Availability and incident response
  ask('Q051', 'availability', 'Do you offer a signed uptime service level agreement?', 'No. No signed uptime service level agreement or service credit is offered in this build.', ['trust'], true),
  ask('Q052', 'availability', 'What support hours do you offer?', 'Support runs during office hours, Mon–Fri 7am–7pm MT and Sat 8am–4pm MT. The owner can edit the support tiers on the Support screen. Defaults: Standard is included with every paid seat (first reply within 1 business day); Priority ($149 CAD per company per month) adds a first reply within 4 business hours and an onboarding session; Enterprise ($399 CAD per company per month) adds a first reply within 2 business hours, a named contact and crew training. No 24-hour telephone support line is offered.', ['support', 'trust'], true),
  ask('Q053', 'availability', 'Do you have a public status page?', 'Yes. The status page shows four live checks: office answers, last save, backup age and audit chain integrity. The owner can add an incident note and one public promise.', ['status']),
  ask('Q054', 'availability', 'Do you have an incident plan?', 'Yes. The office can record who is on call, who writes updates and one public promise on the status page for staff and customers to follow.', ['status']),
  ask('Q055', 'availability', 'How will you tell us about a data breach?', 'The draft data agreement says the office will tell the customer without undue delay after becoming aware of a breach of their data, with what happened, what data is affected and what was done. The public GDPR and PIPEDA pack sets out the breach plan: contain it, write it down, assess the risk, then tell the people and the regulator where the law requires it (72 hours under GDPR; as soon as possible for a real risk of significant harm under PIPEDA).', ['dpa', 'gdpr']),
  ask('Q056', 'availability', 'What is your disaster recovery plan?', 'Copies are restored from the office backup screen by an owner, and a connected off-site copy can be fetched and restored. No full annual disaster-recovery exercise report is published.', ['status'], true),
  ask('Q057', 'availability', 'Do you run in more than one region?', 'No. There is no multi-region failover or active-active copy. The app runs on one hosting platform.', ['location'], true),
  ask('Q058', 'availability', 'Do you give advance notice for maintenance?', 'There is no fixed maintenance window or guaranteed advance notice for routine updates. Each build reaches production after staging checks, and rollback snapshots keep the last good builds.', ['status'], true),
  ask('Q059', 'availability', 'Can an owner announce an incident in the app?', 'Yes. The status page has an incident note, a time and the promise the office is making. The note is set by a signed-in administrator.', ['status']),
  ask('Q060', 'availability', 'What happens to work if the internet drops?', 'The web app can be installed on a phone or computer and keeps the screens and route map tiles it saved so a crew can work offline. Changes sync when the link returns; live server checks need a link.', ['security']),

  // 7. Audit and logging
  ask('Q061', 'audit', 'Do you keep an audit trail of changes?', 'Yes. Every office change writes a sealed audit line with who did it, when, what action and which record. The trail is kept for 24 months.', ['security', 'audit']),
  ask('Q062', 'audit', 'Can audit lines be changed without notice?', 'Each line carries the fingerprint of the line before it, so changing or removing a line breaks the chain. The office checks the chain and seals it again after each save; a broken chain shows on the status page.', ['status', 'audit']),
  ask('Q063', 'audit', 'Can the audit trail be downloaded?', 'Yes. An administrator can download the whole trail as one CSV file, oldest first, and can freeze a seal by hand.', ['audit']),
  ask('Q064', 'audit', 'How long do you keep audit lines?', 'Audit lines are kept for 24 months. Lines are archived before they age out of the live trail.', ['security']),
  ask('Q065', 'audit', 'Who can open the audit trail?', 'The audit trail opens for an office administrator after sign-in. Custom roles with screen permissions control which office screens each role may open.', ['audit', 'roles']),
  ask('Q066', 'audit', 'Do you log every screen a person reads?', 'No. There is no separate read-access log for every screen view. The trail records changes, sign-ins, security-sensitive actions and access changes.', ['security', 'audit'], true),
  ask('Q067', 'audit', 'Do you log sign-ins?', 'Successful sign-ins and access changes write audit lines. Wrong passwords rest the door for 15 minutes after five tries.', ['security', 'audit']),
  ask('Q068', 'audit', 'Are audit lines included in backups?', 'Yes. Audit lines are part of the whole-office backup. When an off-site store is connected, the encrypted archive includes the audit trail.', ['location', 'dpa']),
  ask('Q069', 'audit', 'Can one wrong change be reversed without a full restore?', 'Yes, for changes that keep an undo entry. Per-record undo reverses one wrong change and writes an audit line.', ['audit', 'security']),
  ask('Q070', 'audit', 'Do you send logs to an outside security system?', 'No. Audit lines and error counts stay with the office on the hosting platform. There is no live forwarding to an outside SIEM or log service.', ['security'], true),

  // 8. Privacy and data rights
  ask('Q071', 'privacy', 'What personal data does the app hold?', 'Customer names, emails, phone numbers, addresses, job and quote notes, invoices, pictures and documents; staff, partner and applicant records; sign-in details; and the audit trail.', ['dpa']),
  ask('Q072', 'privacy', 'Who owns the data in the office?', 'The customer is the controller and decides what data goes in and why. Tiger Striped handles it only to run the office and does not sell it or use it for advertising.', ['dpa']),
  ask('Q073', 'privacy', 'Do you have a data processing agreement?', 'There is a plain-English draft data agreement, Draft 1, dated 2026-12-31, for the customer’s lawyer to review. It is not signed legal advice and has places marked to complete.', ['dpa']),
  ask('Q074', 'privacy', 'How do you tell customers about new subprocessors?', 'The draft data agreement says the provider will give at least 30 days notice before adding or replacing a subprocessor that touches customer data, so the customer can object.', ['dpa', 'vendors']),
  ask('Q075', 'privacy', 'Where is customer data held?', 'On Cloudflare hosting (D1 and R2). A draft data location note lists the platform facts and says the country and governing law are still to be decided.', ['location'], true),
  ask('Q076', 'privacy', 'Can we export all our data?', 'Yes. An administrator can download every record, CSV list, audit line and photo file in one zip, and export accounting files for QuickBooks Online or Xero.', ['dpa', 'trust']),
  ask('Q077', 'privacy', 'Can a customer be erased?', 'Yes. A deletion request finds every record held about a customer, shows what will go, and writes a receipt when the erasure is done.', ['erasure', 'dpa']),
  ask('Q078', 'privacy', 'Can we set retention rules for different records?', 'Yes. The owner sets how long each kind of record is kept, with minimum floors. A daily check removes records past the rule and archives audit lines before they age out.', ['privacy', 'dpa']),
  ask('Q079', 'privacy', 'Where can people read your privacy notice?', 'The Privacy & account screen explains what is held and how to ask for access, correction or deletion. It opens after sign-in and links to the public Trust page and data agreement.', ['privacy', 'trust']),
  ask('Q080', 'privacy', 'Do customers have a self-service privacy portal?', 'No. A customer asks the office to access, correct or erase their data, and the office uses search, export and the erasure receipt. There is no customer-facing self-service privacy portal.', ['privacy', 'support'], true),

  // 9. Vendors, AI and payments
  ask('Q081', 'vendors', 'Do you publish a list of subprocessors?', 'Yes. The public vendor list names all 9 outside services that can touch company data, what each holds, when it is used and the last review. It matches the draft data agreement list.', ['vendors', 'dpa']),
  ask('Q082', 'vendors', 'How often do you review outside services?', 'The owner records a review by hand with a date, name, status and short note. A service with no review shows Not checked yet. There is no automatic calendar reminder in this build.', ['vendors'], true),
  ask('Q083', 'vendors', 'Are outside services bound to the same privacy duties?', 'The draft data agreement says each listed subprocessor is tied to the same confidentiality, security and use-only-for-the-service duties. The office does not hold signed vendor contracts for every service.', ['dpa'], true),
  ask('Q084', 'vendors', 'What does Resend receive?', 'Recipient email address, sender address and message text, only when the office sends email through Resend for sign-in codes, receipts, alerts or review requests.', ['vendors', 'dpa']),
  ask('Q085', 'vendors', 'What does Esri receive?', 'Job or pickup and drop-off addresses, place names and route points sent to load maps, roof satellite views or road routes. No account passwords or payment details are sent.', ['vendors', 'dpa']),
  ask('Q086', 'vendors', 'What do your text message services receive?', 'Mobile number and message text when a text is sent. Twilio is used when a site account is set, otherwise Textbelt with a paid key set by the office. Text messages are off when neither is set; no free shared key is used.', ['vendors', 'dpa']),
  ask('Q087', 'vendors', 'Do you keep card numbers?', 'No. Card numbers stay with Stripe or PayPal on their hosted pages. The app keeps payment status and may note the last four digits; it does not keep full card numbers or security codes. The PCI answer page states the full answer and the gaps.', ['pci', 'dpa', 'vendors']),
  ask('Q088', 'vendors', 'What do company-key AI services receive?', 'When the office adds its own AI key, the question or screen text and the records or pictures needed for that answer go to that provider. Passwords and card numbers are not sent.', ['dpa', 'security']),
  ask('Q089', 'vendors', 'What are the free public AI lanes?', 'OVHcloud AI Endpoints, Kilo AI Gateway, BlockRun and OpenRouter free via Kilo answer AI features when no company key is set and for satellite picture checks. The Security page warns people before they use the feature.', ['dpa', 'security']),
  ask('Q090', 'vendors', 'Can we opt out of AI training?', 'The office holds no training opt-out contract with every AI provider. Free public lanes may keep or learn from what is sent under their terms, so do not send sensitive data through AI when no company key is set.', ['security'], true),

  // 10. Development, support and contracts
  ask('Q091', 'development', 'How do you check changes before they go live?', 'Each change runs through the automated checks gate, gets a staging build, and is checked on desktop and phone before production is published.', ['security']),
  ask('Q092', 'development', 'Can you roll back a bad build?', 'Yes. The release process saves the last three good builds as snapshots so a bad build can be rolled back.', ['security']),
  ask('Q093', 'development', 'How do you check software dependencies for known flaws?', 'Dependencies are pinned in a lockfile and the automated build checks run before publish. There is no separate software composition analysis tool or bug bounty in this build.', ['security'], true),
  ask('Q094', 'development', 'Do you have a separate code-review board or outside code audit?', 'No. Changes are checked against the project checklist and automated gate. A separate signed code-review board or outside code audit is not held.', ['security'], true),
  ask('Q095', 'development', 'Do we have a right to audit your office?', 'The draft data agreement does not include an on-site audit right. Buyers can ask for this questionnaire, the Trust page, Security page, exports and vendor list. Ask the office for contract terms.', ['dpa'], true),
  ask('Q096', 'development', 'What support channels do you offer?', 'Email office@tigerstriped.ca, the office line 1-587-914-6423 during office hours, and the in-app Support screen with a support request form. The owner can edit the published support tiers; defaults are 1 business day (Standard), 4 business hours (Priority) and 2 business hours (Enterprise). There is no dedicated live chat or 24-hour telephone line.', ['support'], true),
  ask('Q097', 'development', 'How do new staff learn the app?', 'The office has a first-week onboarding checklist, short in-app Help & training guides for the office, crew, partners and customers, guided portal tours, Welcome screen and What’s New notes. The office owner trains staff; there is no formal certification course.', ['support', 'trust']),
  ask('Q098', 'development', 'What happens to our data at the end of service?', 'An administrator can take a full export archive before the service ends. The draft data agreement leaves final deletion timing and governing law for the parties’ lawyers to complete.', ['dpa'], true),
  ask('Q099', 'development', 'Is there a phone app on the app stores?', 'No. The app runs in modern browsers and can be installed to a phone home screen as an offline-capable web app. No iOS or Android store app is published.', ['security'], true),
  ask('Q100', 'development', 'Where can we find the full answer pack and evidence?', 'This pack is the 100-question security questionnaire with evidence links. The Trust page answers six buyer questions, the Security page lists controls, the Encryption statement says what is encrypted, the vendor list names outside services, and the status page shows live checks.', ['trust', 'security', 'encryption', 'vendors', 'status']),
];

export function questionnaireSummary() {
  const questions = QUESTIONNAIRE_QUESTIONS;
  return {
    total: questions.length,
    sections: QUESTIONNAIRE_SECTIONS.length,
    gaps: questions.filter((one) => one.gap).length,
    answered: questions.filter((one) => !one.gap).length,
  };
}

export function questionnaireSections() {
  return QUESTIONNAIRE_SECTIONS.map((section) => ({
    ...section,
    count: QUESTIONNAIRE_QUESTIONS.filter((one) => one.section === section.id).length,
  }));
}

export function questionnaireText() {
  const summary = questionnaireSummary();
  const out = [
    'TIGER STRIPED - SECURITY QUESTIONNAIRE PACK',
    `Version ${QUESTIONNAIRE_VERSION} - last updated ${QUESTIONNAIRE_UPDATED}`,
    `Questions: ${summary.total} - sections: ${summary.sections} - gaps named: ${summary.gaps}`,
    '',
    'The 100 questions a buyer sends, answered once from the facts this build holds, with links to the evidence. Answers marked [GAP] name something this build does not hold yet. This is not a claim of SOC 2 or an outside penetration test, and it is not legal advice.',
    '',
  ];
  for (const section of questionnaireSections()) {
    out.push(`${section.title.toUpperCase()} (${section.count} questions)`);
    out.push(section.lede);
    out.push('');
    for (const one of QUESTIONNAIRE_QUESTIONS.filter((row) => row.section === section.id)) {
      out.push(`${one.id}. ${one.question}${one.gap ? ' [GAP]' : ''}`);
      out.push(`   Answer: ${one.answer}`);
      out.push(`   Evidence: ${one.evidence.map((link) => `${link.label} (${link.href})`).join('; ')}`);
      out.push('');
    }
  }
  out.push('This pack matches the Trust page, Security page, draft data agreement, vendor list and data location note in this build. A new control or gap must update this pack before the next live publish.');
  return `${out.join('\n')}\n`;
}

const csvCell = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;

export function questionnaireCsv() {
  const rows = [['id', 'section', 'section_title', 'question', 'answer', 'status', 'evidence']];
  const titles = new Map(QUESTIONNAIRE_SECTIONS.map((section) => [section.id, section.title]));
  for (const one of QUESTIONNAIRE_QUESTIONS) {
    rows.push([
      one.id,
      one.section,
      titles.get(one.section) || one.section,
      one.question,
      one.answer,
      one.gap ? 'Gap named' : 'Answered',
      one.evidence.map((link) => `${link.label} ${link.href}`).join(' | '),
    ]);
  }
  return `${rows.map((row) => row.map(csvCell).join(',')).join('\n')}\n`;
}
