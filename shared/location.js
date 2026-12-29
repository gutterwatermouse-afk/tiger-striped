// Data location note (draft).
//
// One paper that says where the office's data sits and which country's law
// applies. Every fact below is true of this build: the app runs on Freebuff
// Sites / Cloudflare with D1, R2 and Realtime, and no setting pins a country or
// region. The storage country and the governing law need a person's decision,
// so they are marked [to decide] instead of guessed.

export const LOCATION_STATUS = 'Draft data location note: country and governing law to be decided';
export const LOCATION_VERSION = 'Draft 1';
export const LOCATION_UPDATED = '2026-12-29';

export const LOCATION_FACTS = [
  {
    id: 'host',
    label: 'Hosting platform',
    value: 'Freebuff Sites / Cloudflare',
    note: 'The app runs as a Cloudflare Worker on Freebuff Sites and is served over HTTPS.',
  },
  {
    id: 'records',
    label: 'Live records',
    value: 'Cloudflare D1 database',
    note: 'Customers, jobs, invoices, staff and partner accounts, settings and the audit trail sit in the office database.',
  },
  {
    id: 'files',
    label: 'Files and pictures',
    value: 'Cloudflare R2 file store',
    note: 'Uploaded pictures, documents and office export files sit in the R2 file store.',
  },
  {
    id: 'live',
    label: 'Live updates',
    value: 'Cloudflare Realtime',
    note: 'Live updates run on the same hosting platform. No separate service is used.',
  },
  {
    id: 'backups',
    label: 'Backups',
    value: 'Same hosting platform, 24 hourly and 15 daily copies',
    note: 'Copies stay in the same Cloudflare account and storage as the live office. The office can also send one encrypted off-site copy each day, keeping the last 30, to a second S3-compatible store chosen by the owner. No off-site store is connected in this build yet.',
  },
  {
    id: 'keys',
    label: 'Keys and passwords',
    value: 'Server settings and one-way codes',
    note: 'Service keys live in the site settings, not in the office record. Passwords are stored as one-way PBKDF2 codes, and the two-factor key is sealed when an office key is set.',
  },
];

export const LOCATION_SECTIONS = [
  {
    title: '1. What this note answers',
    body: 'This note says where the office\'s data sits and which country\'s law applies to the data agreement. It is a draft: the platform facts are true of this build, and the two things that need a person (the storage country or region, and the governing law) are marked [to decide] instead of guessed.',
  },
  {
    title: '2. Where the live office sits',
    body: 'The app and its storage run on Freebuff Sites / Cloudflare. The office database is Cloudflare D1, uploaded files and pictures sit in Cloudflare R2, and live updates use Cloudflare Realtime. HTTPS protects data in transit, and Cloudflare encrypts storage at rest. Cloudflare runs data centres in many countries and places the database and file store on its own network. No setting in this build or in the office record pins a country or region for D1 or R2.',
  },
  {
    title: '3. Where copies sit',
    body: 'The 24 hourly and 15 daily backup copies stay on the same hosting platform as the live office. The office can also send one encrypted off-site copy each day to a second S3-compatible storage account chosen and paid for by the owner, keeping the last 30 daily copies. The copy is locked on this host before it is uploaded, and the store key and passphrase stay in the server settings. No off-site store is connected in this build yet, so no data goes to a second store until the owner adds one. Older copies are removed under the 24 hourly and 15 daily rule and the 30-day off-site rule. An owner can take the whole office in one zip at any time, and that file goes only where the owner saves it.',
  },
  {
    title: '4. What leaves the site, and where to',
    body: 'Some features send data to an outside service when they are used: email through Resend, texts through Twilio or Textbelt, card checkout through Stripe or PayPal, AI answers through the company-key or free public AI providers, and, once the owner connects one, encrypted off-site backup copies to an owner-chosen S3-compatible store. Each one receives only the data that feature needs. The subprocessor list on the Data agreement page names each service, what it touches and when it is used. Card numbers never reach this app.',
  },
  {
    title: '5. Which country\'s law applies',
    body: 'The data agreement between the customer and Tiger Striped says the parties\' lawyers will complete the governing law before signing. This note does not choose it. The same answer should go in both papers: the [to decide] governing law line in the agreement and in this note. Nothing in this build claims that a particular country\'s law applies.',
  },
  {
    title: '6. What is still to be decided',
    body: 'Two things need a person, not code: the country or region that holds the D1 database and the R2 files (check it in the Cloudflare account settings and record it here), and the country or province whose law governs the agreement. Until both are decided and a lawyer has read the papers, this note and the data agreement are drafts. The parties should attach the finished note to the agreement before signing.',
  },
];

export const LOCATION_DECISIONS = [
  {
    id: 'storage-country',
    question: 'Which country or region holds the office database and files?',
    status: 'To decide',
    note: 'Check the Cloudflare account data location for D1 and R2, then record the answer here with the date.',
  },
  {
    id: 'governing-law',
    question: 'Which country\'s or province\'s law applies to the data agreement?',
    status: 'To decide',
    note: 'The same answer goes in the governing law line of the data agreement before either paper is signed.',
  },
];

const wrap = (text, width = 92) => {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width) {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line) lines.push(line);
  return lines.join('\n');
};

export function locationText() {
  const out = [];
  out.push('TIGER STRIPED - DATA LOCATION NOTE');
  out.push('=================================');
  out.push('');
  out.push(`Status: ${LOCATION_STATUS}`);
  out.push(`Version: ${LOCATION_VERSION}`);
  out.push(`Last updated: ${LOCATION_UPDATED}`);
  out.push('');
  out.push('This is a plain-English draft. It is not legal advice and it is not');
  out.push('signed. The storage country or region and the governing law are marked');
  out.push('[to decide] and are not guessed.');
  out.push('');
  out.push('WHERE THE DATA SITS');
  out.push('-------------------');
  for (const fact of LOCATION_FACTS) {
    out.push(`* ${fact.label}: ${fact.value}`);
    out.push(wrap(fact.note, 88).replace(/^/gm, '  '));
    out.push('');
  }
  for (const section of LOCATION_SECTIONS) {
    out.push(section.title);
    out.push('-'.repeat(section.title.length));
    out.push(wrap(section.body));
    out.push('');
  }
  out.push('DECISIONS STILL OPEN');
  out.push('---------------------');
  for (const decision of LOCATION_DECISIONS) {
    out.push(`* ${decision.question}`);
    out.push(`  Status: ${decision.status}`);
    out.push(wrap(decision.note, 88).replace(/^/gm, '  '));
    out.push('');
  }
  out.push('Storage country or region: [to decide]');
  out.push('Governing law: [to decide]');
  out.push('');
  out.push('Attach the finished note to the data agreement before signing.');
  out.push('');
  return out.join('\n');
}
