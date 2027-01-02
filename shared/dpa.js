// Data processing agreement (draft) and subprocessor list.
//
// This is a plain-English draft for a customer's lawyer to review, not legal
// advice. It names every outside service that can touch customer data in this
// build, and says when each one is used. When a service is added, it goes here
// before it goes live.

export const DPA_STATUS = "Draft for review by the customer's lawyer";
export const DPA_VERSION = 'Draft 1';
export const DPA_UPDATED = '2026-12-31';

export const SUBPROCESSORS = [
  {
    id: 'freebuff-sites',
    name: 'Freebuff Sites / Cloudflare',
    purpose: 'Hosts the app, the database (D1), the file store (R2) and live updates (Realtime).',
    data: 'All office records, staff and partner accounts, uploaded pictures and files, sign-in sessions and the audit trail.',
    when: 'Always. The site cannot run without this hosting.',
  },
  {
    id: 'resend',
    name: 'Resend',
    purpose: 'Sends email such as sign-in codes, receipts, alerts and review requests.',
    data: 'Recipient email address, sender address and the message text.',
    when: 'Only when the office sets a Resend key for email delivery.',
  },
  {
    id: 'sms',
    name: 'Twilio or Textbelt',
    purpose: 'Sends text messages such as sign-in codes, booking confirmations and review requests.',
    data: 'Mobile number and the message text.',
    when: 'Only when the office sends a text message. Twilio is used when a site account is set, otherwise Textbelt with a paid key set by the office. Text messages are off when neither is set; no free shared key is used.',
  },
  {
    id: 'stripe',
    name: 'Stripe',
    purpose: 'Handles card payment pages and partner payouts where they are switched on.',
    data: 'Payment amount, payment status, email or account reference and partner payout account details. Card numbers go to Stripe directly and are not kept in this app.',
    when: 'Only when the office sets Stripe keys for store, advertising or buy-back payments.',
  },
  {
    id: 'paypal',
    name: 'PayPal',
    purpose: 'Handles hosted checkout where PayPal is switched on for store payments.',
    data: 'Payment amount, payment status and buyer email at checkout. Card details stay on PayPal.',
    when: 'Only when the office sets PayPal keys for store payments.',
  },
  {
    id: 'offsite-backup',
    name: 'Owner-chosen off-site backup store (S3-compatible)',
    purpose: 'Keeps daily encrypted off-site copies of the office backup in a second storage place outside the hosting platform.',
    data: 'Encrypted backup archives of the office record: customers, jobs, invoices, books, settings and the audit trail. The archive is locked with a passphrase before upload, and photo files are not included.',
    when: 'Only when the owner connects an off-site backup store in the server settings; one copy is sent each day and on owner request.',
  },
  {
    id: 'esri',
    name: 'Esri (ArcGIS)',
    purpose: 'Provides map tiles, address search and road routes for job maps, roof satellite views and Tool Delivery routes.',
    data: 'Job or pickup and drop-off addresses, place names and route points sent to load maps and draw a route. No account passwords or payment details.',
    when: 'When a map, satellite roof picture, address lookup or route preview is opened.',
  },
  {
    id: 'ai',
    name: 'AI answer services: Google (Gemini API), OpenRouter, Z.ai and other company-key endpoints',
    purpose: 'Answers AI questions, reads roof photos and receipts, and AI insights when the office adds its own AI key.',
    data: 'The question or screen text sent, plus the records or pictures needed for that answer. Passwords and card numbers are not sent.',
    when: 'Only when the office adds its own AI provider key and uses an AI feature.',
  },
  {
    id: 'ai-free',
    name: 'Free public AI lanes: OVHcloud AI Endpoints, Kilo AI Gateway, BlockRun, and OpenRouter free via Kilo',
    purpose: 'Answers the same AI features when the office has not added its own AI key, and satellite picture checks.',
    data: 'The question or screen text sent, plus the records or pictures needed for that answer. Passwords and card numbers are not sent.',
    when: 'Only when an AI feature is used without a company AI key. The Security page tells people this before they use the feature.',
  },
];

export const DPA_SECTIONS = [
  {
    title: '1. Who this agreement is between',
    body: "This data processing agreement (the \"agreement\") is between the customer whose office runs on Tiger Striped (the \"customer\", the controller of the data) and Tiger Striped (the \"provider\", the processor). The customer decides what data goes in and why. The provider handles that data only to run the office for the customer. This draft has places marked [to complete] for the parties' lawyers, including the legal name and address of each party, governing law and notice addresses.",
  },
  {
    title: '2. What data is covered',
    body: 'The agreement covers personal data the customer puts into the office: customer names, emails, phone numbers, addresses, job and quote notes, invoices, pictures and documents; staff, partner and applicant names, emails, phone numbers, roles and notes; sign-in account details; and the audit trail. It covers the people those records are about: the customer\'s customers, staff, partners, applicants and other contacts.',
  },
  {
    title: '3. What the provider does with the data',
    body: 'The provider handles the data only to provide and support the office: storing records, showing the screens, sending messages the customer asks for, taking backups and keeping the audit trail. The provider does not sell the data, use it for advertising, or use it for any purpose of its own. The provider handles the data on the customer\'s instructions, which include the controls the customer uses in the app: exports, retention rules, erasure requests, restore drills and per-record undo.',
  },
  {
    title: '4. Security',
    body: 'The provider keeps these safeguards in this build: HTTPS on every page and request; passwords stored only as one-way PBKDF2 codes; optional two-factor sign-in for staff and a company requirement for two-factor; administrator network limits; custom roles with the screens each role may open; a sealed audit trail kept for 24 months; 24 hourly and 15 daily backup copies; an owner-run restore drill that checks a backup in a test copy; and, when the owner connects an off-site backup store, one encrypted off-site copy each day with the last 30 daily copies kept and read back to check it. The build also has retention rules with safety floors and a customer erasure flow that shows every record before it goes and gives a receipt. The public Security page lists these and states plainly what is not held yet, such as a SOC 2 report and an outside penetration test.',
  },
  {
    title: '5. Subprocessors',
    body: 'The customer agrees that the provider may use the subprocessors listed below. Each one is tied to the same duties of confidentiality, security and use only for the service. The provider will give at least 30 days notice before adding or replacing a subprocessor that touches customer data, so the customer can object. The list on this page is the current list for this build and carries the date it was last updated.',
  },
  {
    title: '6. Where the data sits',
    body: 'The app and its storage run on Freebuff Sites / Cloudflare (database D1, file store R2 and Realtime). The separate Data location note on the public Data location page (a draft, version Draft 1) sets out where the live office and its backups sit on that platform, and marks the country or region where the data sits and which law applies as still to decide. Off-site copies, when the owner connects an off-site backup store, go to the store the owner chooses, outside that hosting platform; no off-site store is connected in this build yet. The parties should attach the finished note to this agreement before signing.',
  },
  {
    title: '7. Help with people\'s requests',
    body: 'The office has tools for the customer to answer requests: take a whole-office copy, find every record held about one customer, erase a customer\'s details with a receipt, set retention rules, restore a backup into a test copy, and undo one wrong record change. The provider will help the customer with a request from a person where the customer cannot do it in the app, taking account of what is lawful to keep, such as tax records.',
  },
  {
    title: '8. If data is lost or taken',
    body: 'The provider will tell the customer without undue delay after becoming aware of a breach of the customer\'s data. The notice will say what happened, what data and people are affected, what has been done to contain it, and who to contact. The provider will work with the customer on notices to people and regulators where the law asks for them.',
  },
  {
    title: '9. Keeping records, returning them and deleting them',
    body: 'The customer can take every record, CSV list, audit line and photo file in one zip at any time. On ending the agreement, the customer can take that copy first. The provider will delete the customer\'s data on written request, except what the law requires to be kept (for example tax invoices and audit lines held for their set period). Backups age out under the backup rule: the last 24 hourly copies and the last 15 daily copies are kept, and older copies are removed. When an off-site backup store is connected, the last 30 encrypted daily off-site copies are kept and older copies are removed.',
  },
  {
    title: '10. Auditing the service',
    body: 'The provider gives the customer the Security page, the subprocessor list, the written restore drill and its run record, and can answer a security questionnaire. An on-site audit or an independent audit report is not offered in this draft and is a matter for the parties\' lawyers to agree.',
  },
  {
    title: '11. Term, ending and law',
    body: 'This agreement runs while the customer uses the service. Either party may end it as set out in the main service agreement. The parties\' lawyers will complete the governing law, the liability cap, the notice addresses and any indemnities before signing. If any part is found unenforceable, the rest stays in place.',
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

export function dpaText() {
  const out = [];
  out.push('TIGER STRIPED - DATA PROCESSING AGREEMENT');
  out.push('==========================================');
  out.push('');
  out.push(`Status: ${DPA_STATUS}`);
  out.push(`Version: ${DPA_VERSION}`);
  out.push(`Last updated: ${DPA_UPDATED}`);
  out.push('');
  out.push('This is a plain-English draft for a customer\'s lawyer to review. It is not');
  out.push('legal advice and it is not signed. Places marked [to complete] are for the');
  out.push('parties\' lawyers.');
  out.push('');
  for (const section of DPA_SECTIONS) {
    out.push(section.title);
    out.push('-'.repeat(section.title.length));
    out.push(wrap(section.body));
    out.push('');
  }
  out.push('SUBPROCESSORS');
  out.push('-------------');
  for (const service of SUBPROCESSORS) {
    out.push(`* ${service.name}`);
    out.push(wrap(`Purpose: ${service.purpose}`, 88).replace(/^/gm, '  '));
    out.push(wrap(`Data it touches: ${service.data}`, 88).replace(/^/gm, '  '));
    out.push(wrap(`When used: ${service.when}`, 88).replace(/^/gm, '  '));
    out.push('');
  }
  out.push('CHANGE NOTICE');
  out.push('-------------');
  out.push(wrap('The provider will give at least 30 days notice before adding or replacing a subprocessor that touches customer data, so the customer can object.'));
  out.push('');
  out.push('SIGNATURES');
  out.push('----------');
  out.push('For the customer: [to complete]');
  out.push('Name: ______________________  Title: ______________________');
  out.push('Signature: __________________  Date: ______________________');
  out.push('');
  out.push('For Tiger Striped: [to complete]');
  out.push('Name: ______________________  Title: ______________________');
  out.push('Signature: __________________  Date: ______________________');
  out.push('');
  out.push('Governing law: [to complete]');
  out.push('Notice addresses: [to complete]');
  out.push('');
  return out.join('\n');
}
