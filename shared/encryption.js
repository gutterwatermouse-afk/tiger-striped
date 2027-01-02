// Encryption statement (E9): what is encrypted, by whom and with what, plus the
// gaps that are still open. Public and read-only. No customer records and no
// secrets are held here. The live status (two-factor sealing and off-site copy)
// is passed in by the server so the page never has to guess.

export const ENCRYPTION_VERSION = '1';
export const ENCRYPTION_UPDATED = '2027-01-01';

export const ENCRYPTION_STATEMENT = 'This statement says what Tiger Striped encrypts, by whom and with what, and what it does not encrypt yet. It describes the build and the office that are live today. It is not a certificate, not legal advice, and no outside auditor has tested these controls.';

export const ENCRYPTION_STATUS = {
  done: { id: 'done', label: 'In place', tone: 'ok' },
  host: { id: 'host', label: 'Host-managed', tone: 'muted' },
  partial: { id: 'partial', label: 'Partly in place', tone: 'warn' },
  open: { id: 'open', label: 'Not in place yet', tone: 'warn' },
};

export const ENCRYPTION_SECTIONS = [
  {
    id: 'transit',
    title: 'Data in transit',
    status: 'done',
    who: 'Cloudflare (hosting platform)',
    what: 'HTTPS (TLS) between the browser and the site',
    detail: 'On the hosted site every page, sign-in and request travels over HTTPS. Session cookies are marked so page scripts cannot read them. The installed app refuses to keep its shell on a device over a plain address. On an office computer running the local server, use a secure tunnel or the local network rather than an open public address.',
    limits: ['TLS protects data on the wire. It does not protect data sitting on the server or on a device.'],
  },
  {
    id: 'passwords',
    title: 'Passwords',
    status: 'done',
    who: 'Tiger Striped app',
    what: 'One-way PBKDF2-SHA256 hash (60,000 rounds, random 16-byte salt)',
    detail: 'A password is turned into a one-way code when it is set and is never stored as text. Nobody at Tiger Striped can read the original password back, and a copy of the office record does not give it away.',
    limits: ['A weak or reused password can still be guessed. Five wrong tries rest the account for 15 minutes.'],
  },
  {
    id: 'twofactor',
    title: 'Two-factor secrets',
    status: 'open',
    who: 'Tiger Striped app, under a server secret',
    what: 'AES-GCM (256-bit key) with a random 12-byte IV per secret',
    detail: 'The secret behind a six-digit code has to be read back, so it cannot be hashed. When the server holds a secret key, each two-factor secret is sealed with AES-GCM and stored as enc:v1:<iv>:<ciphertext>. The key is derived from the server secret and kept in the host settings, never in the office record. Without a server secret, or for a secret set up before the key was added, the value is stored as plain text and still works.',
    limits: ['Sealing is real only when the server secret is set. The live status at the top of this page says which mode this office is in.'],
  },
  {
    id: 'host-rest',
    title: 'Stored records, files and photos',
    status: 'host',
    who: 'Cloudflare (hosting platform)',
    what: 'Encryption at rest by the host for D1 database storage and R2 file storage',
    detail: 'On the hosted site the office record, database rows, documents and photos sit in Cloudflare D1 and R2 storage. Cloudflare states that it encrypts stored data at rest; that is the host\'s promise in its terms. The app does not add its own field-level or database-level encryption layer on top for customer records, job notes, invoices or documents. On an office computer running the local server, the data file relies on that computer\'s disk encryption and sign-in.',
    limits: ['The app itself does not encrypt customer records or files before they reach the host.', 'The host\'s disk encryption has not been independently tested by Tiger Striped.'],
  },
  {
    id: 'audit',
    title: 'Audit trail',
    status: 'partial',
    who: 'Tiger Striped app',
    what: 'SHA-256 fingerprint chain (integrity), not encryption',
    detail: 'Every audit line carries a fingerprint of itself and of the line before it. A changed, removed or moved line breaks the chain and the office check names it. The chain protects integrity, not secrecy: the owner, administrators, the host and anyone reading an export can read the line text. Audit exports are plain CSV files.',
    limits: ['The audit trail is chained, not encrypted.', 'The seal lives in the same office record, so a person who can rewrite every line could rebuild the chain.'],
  },
  {
    id: 'backups',
    title: 'Backups and off-site copies',
    status: 'partial',
    who: 'Host storage for local copies; Tiger Striped app for off-site copies',
    what: 'Host storage encryption at rest for local copies; PBKDF2-SHA256 (100,000 rounds) + AES-256-GCM for off-site copies',
    detail: 'The office keeps 24 hourly and 15 daily copies of the whole office inside the host\'s storage, which Cloudflare states is encrypted at rest. When the owner connects a second S3-compatible store, each daily off-site copy is locked before upload with PBKDF2-SHA256 (100,000 rounds) and AES-256-GCM under a passphrase held in server settings. The upload is read back and unlocked to check it matches. The live status at the top of this page says whether an off-site store is connected.',
    limits: ['No off-site copy is sent until the owner adds the store keys in host secrets.', 'A backup copy holds the whole office, so it carries the same record content that the app leaves to host encryption.'],
  },
  {
    id: 'device-copy',
    title: 'Offline copy on a phone or computer',
    status: 'partial',
    who: 'The device browser',
    what: 'No app-level encryption; protected by the device sign-in and storage',
    detail: 'The installed app keeps a copy of the office on the device so it opens without a signal. That copy is held in the browser\'s local storage and is not encrypted by the app. Protect the device with a lock and its own disk encryption, sign out when you finish, and clear the offline copy from Privacy & account if a device is lost or handed on.',
    limits: ['Anyone who can open the device and the browser can read the offline copy.', 'No remote wipe of the offline copy is built.'],
  },
];

export const ENCRYPTION_KEYS = [
  { id: 'server-secret', label: 'Server secret', text: 'On the hosted site the secret is a host secret named SECRET_KEY. On a local server it is the setting TSF_SECRET_KEY. The owner sets it in Sites → Secrets (or the server settings) and it is never stored in the office record.' },
  { id: 'derived-key', label: 'Two-factor key', text: 'The AES-GCM key is derived from the server secret with SHA-256. The secret itself is not used directly as the encryption key.' },
  { id: 'offsite-passphrase', label: 'Off-site backup passphrase', text: 'A passphrase kept in host settings (OFFSITE_BACKUP_PASSPHRASE, at least 12 characters) turns each off-site backup into an encrypted archive.' },
  { id: 'vendor-keys', label: 'Service keys', text: 'Other service keys (email, card payments, AI providers, satellite pictures) are held in host settings or sealed office fields. They are left out of exports and not shown on public pages.' },
];

export const ENCRYPTION_TURN_ON = [
  'On the hosted site, open Sites → Secrets and add a long random value named SECRET_KEY. On a local server, set TSF_SECRET_KEY before it starts.',
  'Open this page again. The live check at the top says Sealed once the server secret is in force.',
  'Anyone who set up two-factor before the key was added keeps their old plain-text secret working, and it is sealed automatically the next time they enter a code.',
  'Check the Access review screen: the same sealed state is shown to the owner there. A change of the server secret later means people set two-factor up again.',
];

const cleanStatus = (status) => {
  const raw = status && typeof status === 'object' ? status : {};
  return {
    twoFactorSealed: Boolean(raw.twoFactorSealed),
    offsiteConfigured: Boolean(raw.offsiteConfigured),
    checkedAt: typeof raw.checkedAt === 'string' && raw.checkedAt ? raw.checkedAt.slice(0, 40) : new Date().toISOString(),
  };
};

export function encryptionPayload(statusRaw = {}) {
  const live = cleanStatus(statusRaw);
  const sealed = live.twoFactorSealed;
  const sections = ENCRYPTION_SECTIONS.map((one) => {
    if (one.id !== 'twofactor') return { ...one, status: { ...ENCRYPTION_STATUS[one.status] || ENCRYPTION_STATUS.partial } };
    const state = sealed ? ENCRYPTION_STATUS.done : ENCRYPTION_STATUS.open;
    return {
      ...one,
      status: { ...state, label: sealed ? 'In place (sealed)' : 'Not in place yet (no server secret)' },
      detail: `${one.detail} Live on this office: ${sealed ? 'the two-factor secrets are sealed.' : 'no server secret is set, so two-factor secrets are stored as plain text.'}`,
    };
  });
  const gaps = [
    sealed
      ? 'Two-factor secrets set up before the server secret was added are sealed automatically the next time that person enters a code; until then they stay plain text.'
      : 'This office has no server secret set (SECRET_KEY on the host, TSF_SECRET_KEY on a local server), so two-factor secrets set up now are stored as plain text in the office record. The sealing code is built; the key must be added to turn it on.',
    'No key rotation screen and no scheduled key rotation. Changing the server secret means people with two-factor set it up again.',
    'No customer-managed encryption keys. Keys are managed by the office through host settings.',
    'No field-level encryption for customer records, job notes, invoices or documents beyond the host storage encryption.',
    'No hardware security module (HSM) or separate key service; the server secret sits in host settings.',
    'Host storage encryption relies on Cloudflare\'s published terms and has not been independently tested by Tiger Striped.',
    'The offline copy on a phone or computer and a local office data file are not encrypted by the app.',
    'The audit trail is chained for integrity, not encrypted; its lines and CSV exports are readable to the owner, administrators and the host.',
  ];
  return {
    version: ENCRYPTION_VERSION,
    updated: ENCRYPTION_UPDATED,
    statement: ENCRYPTION_STATEMENT,
    sections,
    keys: ENCRYPTION_KEYS,
    turnOn: ENCRYPTION_TURN_ON,
    gaps,
    live,
    summary: {
      sections: sections.length,
      gaps: gaps.length,
      inTransit: true,
      passwordsHashed: true,
      twoFactorSealed: sealed,
      offsiteConfigured: live.offsiteConfigured,
    },
  };
}

export function encryptionText(payload) {
  const data = payload && Array.isArray(payload.sections) ? payload : encryptionPayload({});
  const out = [];
  out.push('TIGER STRIPED - ENCRYPTION STATEMENT');
  out.push(`Version ${data.version}, last updated ${data.updated}`);
  out.push('');
  out.push(data.statement);
  out.push('');
  out.push('LIVE STATUS FOR THIS OFFICE');
  out.push(`Two-factor secrets: ${data.live.twoFactorSealed ? 'sealed with AES-GCM under the server secret.' : 'NOT sealed. No server secret is set, so two-factor secrets are stored as plain text.'}`);
  out.push(`Off-site backup copy: ${data.live.offsiteConfigured ? 'store connected; each daily copy is encrypted before upload.' : 'no off-site store is connected, so no off-site copy is sent.'}`);
  out.push(`Checked at: ${data.live.checkedAt || 'not recorded'}`);
  out.push('');
  for (const section of data.sections) {
    const status = section.status && section.status.label ? section.status.label : '';
    out.push(`${String(section.title || '').toUpperCase()} [${status}]`);
    out.push(`By: ${section.who || ''} - With: ${section.what || ''}`);
    out.push(String(section.detail || ''));
    for (const limit of Array.isArray(section.limits) ? section.limits : []) out.push(`- Limit: ${limit}`);
    out.push('');
  }
  out.push('KEY POLICY');
  for (const key of data.keys) out.push(`- ${key.label}: ${key.text}`);
  out.push('');
  out.push('HOW TO TURN ON TWO-FACTOR SEALING');
  data.turnOn.forEach((step, i) => out.push(`${i + 1}. ${step}`));
  out.push('');
  out.push('GAPS NAMED PLAINLY');
  for (const gap of data.gaps) out.push(`- ${gap}`);
  out.push('');
  out.push('This statement describes the build and the office live today. It is not a certificate, not legal advice, and no outside auditor has tested these controls.');
  out.push('');
  return out.join('\n');
}
