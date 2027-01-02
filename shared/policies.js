// Written policies (E3) and the HIPAA decision (E13): six short, plain, true
// policies the office owner signs once a year, plus the recorded decision that
// the office does not hold health information. Public read-only; no customer
// records and no secrets are held here.

export const POLICIES_VERSION = '1';
export const POLICIES_UPDATED = '2027-01-01';

export const POLICIES_LIMITS = {
  signedByMax: 120,
  noteMax: 200,
};

export const POLICIES_ADOPTION = 'The office owner signs each policy once a year and after a big change. A signature is a typed name kept with the signed-in account, role and office time, and written into the audit trail. Signing says the policy is true of this build today. These policies are written in plain words and are not legal advice.';

export const POLICIES = [
  {
    id: 'security',
    title: 'Information security policy',
    purpose: 'How the office keeps its records, sign-ins and customers safe.',
    owner: 'Office owner',
    review: 'Once a year and after a big change',
    rules: [
      { id: 'signin', text: 'Every person has their own sign-in. Passwords are stored only as one-way PBKDF2 codes; nobody at Tiger Striped can read a password back.' },
      { id: 'session', text: 'Sessions last 12 hours by default. The owner can set 1 to 24 hours and limit how many devices one person may hold signed in. Five wrong passwords rest the door for 15 minutes.' },
      { id: 'twofactor', text: 'Two-factor app codes are built in, and the owner can require them from every staff account.' },
      { id: 'signin-extra', text: 'Company sign-in uses OpenID Connect, directory setup uses SCIM 2.0, and the owner can limit administrator sign-in to office networks.' },
      { id: 'audit', text: 'Every important action writes a sealed audit line: who, what, when, which record and the outcome. The trail is chained, kept 24 months and checked when asked.' },
      { id: 'patches', text: 'Direct libraries and their versions are listed with a written patch plan on the Software and patch watch page. A dependency watch script fails on a high or critical runtime finding.' },
      { id: 'secrets', text: 'No card number is typed into this app. Card payments use the provider\'s hosted page. No password, card number or secret goes in a job note, photo or message.' },
    ],
    limits: [
      'No SOC 2 report and no outside penetration test yet.',
      'No quarterly outside vulnerability scan yet.',
      'The two-factor key is sealed with AES-GCM only when the host holds a secret key; the Access review screen shows whether that key is set.',
    ],
  },
  {
    id: 'access',
    title: 'Access control policy',
    purpose: 'Who may open which records, and how access is removed.',
    owner: 'Office owner',
    review: 'Once a year and after a big change',
    rules: [
      { id: 'least', text: 'Use only the role you need: owner, sales associate, contractor partner, crew member or customer. Custom roles can limit screens further.' },
      { id: 'join-leave', text: 'Only an administrator can add a person, change a role or remove a person. Remove a person on the day they leave; removing them closes their open sessions.' },
      { id: 'review', text: 'Review who can sign in once a quarter on the Access review screen: role, two-factor state, last seen and devices.' },
      { id: 'owner-controls', text: 'The owner can require two-factor for every staff account, set session length and device count, and limit administrator sign-in to office networks.' },
      { id: 'separation', text: 'Crew screens hide the money. Sales screens hide partner pay. A customer sees only their own file.' },
      { id: 'no-sharing', text: 'Do not share passwords, two-factor codes or recovery codes. Every person uses their own account so the audit trail names the right person.' },
    ],
    limits: [
      'No SAML single sign-on yet; single sign-on uses OpenID Connect.',
      'Company directory groups do not assign custom roles yet.',
    ],
  },
  {
    id: 'backup',
    title: 'Backup and recovery policy',
    purpose: 'Copies of the office, and proof that they come back.',
    owner: 'Office owner',
    review: 'Once a year and after a big change',
    rules: [
      { id: 'copies', text: 'The office keeps 24 hourly and 15 daily backup copies of the whole office.' },
      { id: 'drill', text: 'A restore drill builds a test copy, checks the counts and records how long it took, without touching live records. Run it at least once a year and after a big change.' },
      { id: 'owner-only', text: 'Only a signed-in administrator can list copies or run a restore.' },
      { id: 'offsite', text: 'When the owner connects an S3-compatible store, the office sends one encrypted daily copy, keeps the last 30 daily copies, reads each copy back, and can restore the newest one.' },
      { id: 'undo', text: 'One wrong record change can be undone on its own without rolling back the whole office.' },
      { id: 'failure', text: 'If a backup or restore fails, write it into the incident record and tell the owner the same day.' },
    ],
    limits: [
      'No off-site store is connected in this build yet, so no off-site copy is sent until the owner adds the store keys.',
      'No signed recovery time or recovery point target is offered.',
      'A restore is a whole-office restore, not one record.',
    ],
  },
  {
    id: 'incident',
    title: 'Incident response policy',
    purpose: 'What happens when something breaks or data may have leaked.',
    owner: 'Office owner',
    review: 'Once a year and after a big change',
    rules: [
      { id: 'contain', text: 'Whoever finds a problem tells the owner at once and stops the leak: close the sign-in, remove the key or account, keep the evidence.' },
      { id: 'record', text: 'The owner writes it down the same working day: what happened, when it was found, what data and how many people.' },
      { id: 'assess', text: 'Assess the risk within 24 hours, with a lawyer when needed: is there a real risk of significant harm? Is it EU or UK personal data? Which customers?' },
      { id: 'customers', text: 'Tell each affected customer without undue delay after the office becomes aware, with what happened, what data is involved, what was done and what they should do.' },
      { id: 'regulator', text: 'Tell the regulator where the law requires it: within 72 hours of becoming aware under GDPR, and to the Privacy Commissioner for a real risk of significant harm under PIPEDA.' },
      { id: 'fix', text: 'Fix the cause within 30 days, write the fix into the change log, update the Security page and this policy, and run the next review.' },
      { id: 'status', text: 'A status note on the Status page tells people what is broken and what the office is doing. Security reports go to security@tigerstriped.ca.' },
    ],
    limits: [
      'The office answers in office hours and has no 24-hour telephone line.',
      'This plan has not been run in a drill yet.',
    ],
  },
  {
    id: 'vendor',
    title: 'Vendor management policy',
    purpose: 'Every outside service that touches company data is named and checked.',
    owner: 'Office owner',
    review: 'Once a year and after a big change',
    rules: [
      { id: 'named', text: 'Every outside service that can touch company data is named on the Vendor list with what it holds and when it is used. A new service goes on the list and in the data agreement before it goes live.' },
      { id: 'checks', text: 'The owner checks each named service and records the result: No change, Watch, or Action needed, with a note and the date.' },
      { id: 'followup', text: 'A service marked Action needed is fixed or switched off before the next review; a Watch item stays on the list until it is checked again.' },
      { id: 'same-list', text: 'The data agreement subprocessor list and the Vendor list come from the same source, so both always name the same services.' },
      { id: 'payments-ai', text: 'Card numbers stay with the payment provider. AI helpers are named with the data they can receive, and free public AI lanes are named plainly.' },
      { id: 'sms', text: 'Text messages stay off until the owner sets a paid provider key; the old free shared key is not used.' },
    ],
    limits: [
      'The off-site backup store is named on the list but is not connected yet.',
      'No vendor contract or security report is attached to each entry yet.',
    ],
  },
  {
    id: 'device',
    title: 'Staff device policy',
    purpose: 'How staff use a phone or computer that can open the office.',
    owner: 'Office owner',
    review: 'Once a year and after a big change',
    rules: [
      { id: 'lock', text: 'Lock the phone or computer and keep its software current.' },
      { id: 'own-account', text: 'Do not share passwords, two-factor codes or recovery codes. Use your own account.' },
      { id: 'never-type', text: 'Never type a card number, password or recovery code into a job note, photo, message or support case.' },
      { id: 'no-health', text: 'Do not put medical details, diagnoses or health conditions in a note, photo or message. The office does not hold health information.' },
      { id: 'in-app', text: 'Keep customer records in the app. Do not copy them to a personal cloud, personal email or a memory stick.' },
      { id: 'shared', text: 'On a shared device, sign out when you finish. Clear the offline copy from Privacy & account if the device is lost or handed on.' },
      { id: 'lost', text: 'If a device is lost or stolen, tell the owner at once so an administrator can close the session from Access review and, where needed, change the password.' },
      { id: 'offline', text: 'The installed app keeps an offline copy on the device until it is cleared. There is no contact list, no continuous location, and no camera or microphone until you open the tool.' },
    ],
    limits: [
      'The office does not manage staff phones or computers and does not require a device password rule in the app.',
    ],
  },
];

export const HIPAA_DECISION = {
  id: 'hipaa',
  title: 'HIPAA decision',
  decision: 'no',
  status: 'Decided: no health information held',
  statement: 'This office does not hold health information and does not offer a HIPAA business associate agreement.',
  reasons: [
    'HIPAA protects health data: patients, diagnoses and treatment. A roofing, plumbing or trades office holds none.',
    'The current host is not HIPAA-ready and does not sign a business associate agreement.',
    'The app has no health fields. Job notes, messages and photos are free text, so the rule is to keep medical details out.',
  ],
  rule: 'Do not type medical details, diagnoses or health conditions into a job note, photo note, message, document or support case.',
  ifChanged: 'If the office ever chooses to hold health information, the host must change to a HIPAA-ready paid host with a signed business associate agreement, and the owner must record a new decision first.',
  decidedOn: POLICIES_UPDATED,
};

const cleanText = (value, limit) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit);
const policyIds = new Set(POLICIES.map((one) => one.id));

export function policyById(id) {
  return POLICIES.find((one) => one.id === String(id || '')) || null;
}

/* Validate one signed policy. The typed name is the signature; the office adds
   the signed-in account, role and time. A box must be ticked so a stray click
   does not sign a policy. */
export function cleanPolicySignoff(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const policy = policyById(raw.policyId);
  if (!policy) return { ok: false, error: 'Choose one of the written policies to sign.' };
  const year = Number(raw.year);
  if (!Number.isInteger(year) || year < 2024 || year > 2100) {
    return { ok: false, error: 'Enter the year as a whole number from 2024 to 2100.' };
  }
  const signedBy = cleanText(raw.signedBy, POLICIES_LIMITS.signedByMax);
  if (signedBy.length < 2) return { ok: false, error: 'Type your name to sign this policy.' };
  if (raw.confirmed !== true) {
    return { ok: false, error: 'Tick the box to confirm you have read this policy and it is true today.' };
  }
  return { ok: true, value: { policyId: policy.id, year, signedBy, note: cleanText(raw.note, POLICIES_LIMITS.noteMax) } };
}

export function cleanPolicySignoffs(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, one] of Object.entries(raw)) {
    if (!policyIds.has(String(key)) || !one || typeof one !== 'object') continue;
    const year = Number(one.year);
    if (!Number.isInteger(year) || year < 2024 || year > 2100) continue;
    const signedBy = cleanText(one.signedBy, POLICIES_LIMITS.signedByMax);
    if (signedBy.length < 2) continue;
    out[String(key)] = {
      policyId: String(key),
      year,
      signedBy,
      note: cleanText(one.note, POLICIES_LIMITS.noteMax),
      at: cleanText(one.at, 40),
      by: cleanText(one.by, 80),
      byEmail: cleanText(one.byEmail, 120),
      byRole: cleanText(one.byRole, 20),
    };
  }
  return out;
}

export function policySignState(signoff, now = new Date()) {
  const year = now.getUTCFullYear();
  if (!signoff || typeof signoff !== 'object') return { id: 'due', label: `Not signed for ${year}`, tone: 'warn', year };
  if (Number(signoff.year) === year) return { id: 'signed', label: `Signed for ${year}`, tone: 'ok', year };
  return { id: 'stale', label: `Last signed for ${Number(signoff.year) || year}`, tone: 'warn', year };
}

export function cleanHipaaDecision(input) {
  const raw = input && typeof input === 'object' ? input : {};
  if (String(raw.decision || '') !== 'no') {
    return { ok: false, error: 'This decision records that the office does not hold health information. Holding health information needs a HIPAA-ready host first.' };
  }
  const signedBy = cleanText(raw.signedBy, POLICIES_LIMITS.signedByMax);
  if (signedBy.length < 2) return { ok: false, error: 'Type your name to record the HIPAA decision.' };
  if (raw.confirmed !== true) {
    return { ok: false, error: 'Tick the box to confirm the decision and that the office holds no health information.' };
  }
  return { ok: true, value: { decision: 'no', signedBy, note: cleanText(raw.note, POLICIES_LIMITS.noteMax) } };
}

export function cleanHipaaRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const signedBy = cleanText(raw.signedBy, POLICIES_LIMITS.signedByMax);
  if (String(raw.decision || '') !== 'no' || signedBy.length < 2) return null;
  return {
    decision: 'no',
    signedBy,
    note: cleanText(raw.note, POLICIES_LIMITS.noteMax),
    at: cleanText(raw.at, 40),
    by: cleanText(raw.by, 80),
    byEmail: cleanText(raw.byEmail, 120),
    byRole: cleanText(raw.byRole, 20),
  };
}

export function policiesPayload(signoffsRaw, hipaaRaw, now = new Date()) {
  const held = cleanPolicySignoffs(signoffsRaw);
  const hipaaRecord = cleanHipaaRecord(hipaaRaw);
  const year = now.getUTCFullYear();
  const policies = POLICIES.map((policy) => {
    const signoff = held[policy.id] || null;
    const state = policySignState(signoff, now);
    return { ...policy, signoff, state, signed: state.id === 'signed' };
  });
  const signedCount = policies.filter((one) => one.state.id === 'signed').length;
  return {
    version: POLICIES_VERSION,
    updated: POLICIES_UPDATED,
    currentYear: year,
    adoption: POLICIES_ADOPTION,
    policies,
    hipaa: {
      ...HIPAA_DECISION,
      record: hipaaRecord,
      recorded: Boolean(hipaaRecord),
      state: hipaaRecord
        ? { id: 'decided', label: 'Decision recorded', tone: 'ok' }
        : { id: 'open', label: 'Not recorded yet', tone: 'warn' },
    },
    summary: {
      total: policies.length,
      signed: signedCount,
      unsigned: policies.length - signedCount,
      currentYear: year,
      hipaaDecided: Boolean(hipaaRecord),
      hipaaDecision: 'no',
    },
  };
}

export function policiesText(signoffsRaw, hipaaRaw, now = new Date()) {
  const data = policiesPayload(signoffsRaw, hipaaRaw, now);
  const out = [];
  out.push('TIGER STRIPED - WRITTEN POLICIES AND HIPAA DECISION');
  out.push(`Version ${data.version}, last updated ${data.updated}`);
  out.push(`Policies: ${data.summary.total} - signed for ${data.currentYear}: ${data.summary.signed} - not signed: ${data.summary.unsigned}`);
  out.push('');
  out.push('HOW THESE POLICIES ARE SIGNED');
  out.push(data.adoption);
  out.push('');
  for (const policy of data.policies) {
    out.push(`${policy.title.toUpperCase()}`);
    out.push(`Purpose: ${policy.purpose}`);
    out.push(`Owner: ${policy.owner} - Review: ${policy.review}`);
    out.push('Rules:');
    for (const rule of policy.rules) out.push(`- ${rule.text}`);
    out.push('Limits:');
    for (const limit of policy.limits) out.push(`- ${limit}`);
    if (policy.signoff) {
      out.push(`Signed: ${policy.signoff.year} by ${policy.signoff.signedBy} on ${policy.signoff.at || 'date not recorded'}${policy.signoff.note ? ` - note: ${policy.signoff.note}` : ''} (${policy.signoff.byEmail || policy.signoff.by || 'owner'}).`);
    } else {
      out.push(`Signed: not signed for ${data.currentYear} yet.`);
    }
    out.push('');
  }
  out.push('HIPAA DECISION');
  out.push(`${data.hipaa.status}.`);
  out.push(data.hipaa.statement);
  out.push('Why:');
  for (const reason of data.hipaa.reasons) out.push(`- ${reason}`);
  out.push(`Rule: ${data.hipaa.rule}`);
  out.push(`If this changes: ${data.hipaa.ifChanged}`);
  if (data.hipaa.record) {
    out.push(`Recorded: ${data.hipaa.record.decision === 'no' ? 'No health information held' : data.hipaa.record.decision} by ${data.hipaa.record.signedBy} on ${data.hipaa.record.at || 'date not recorded'}${data.hipaa.record.note ? ` - note: ${data.hipaa.record.note}` : ''}.`);
  } else {
    out.push('Decision: not recorded in the office yet.');
  }
  out.push('');
  out.push('These policies describe the build that is live today. They are signed by the office owner once a year, they are not legal advice, and no outside auditor has reviewed them yet.');
  out.push('');
  return out.join('\n');
}
