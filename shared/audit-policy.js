// Audit trail that stands up (E10): the written retention rule, the office clock
// and the read log. One plain-English document, readable without a sign-in, that
// says how long audit lines are kept, what happens to older lines, how the trail
// is sealed, how time is stamped and who records that they read the trail.

export const AUDIT_POLICY_VERSION = '1';
export const AUDIT_POLICY_UPDATED = '2027-01-01';
export const AUDIT_POLICY_TITLE = 'Tiger Striped audit trail retention and read rule';
export const AUDIT_POLICY_KEEP_MONTHS = 24;
export const AUDIT_POLICY_READ_LOG_KEEP = 200;
export const AUDIT_POLICY_CLOCK_TOLERANCE_MS = 120000;

/* One row per promise. The Audit trail screen and the public text are built from
   this list, so the screen, the download and the API cannot say different
   things. */
export const AUDIT_POLICY_FACTS = [
  {
    id: 'keep',
    label: 'How long the trail is kept',
    text: 'Every audit line is kept for 24 months from the day it was written. This rule is fixed in the build and does not change from office to office.',
  },
  {
    id: 'archive',
    label: 'What happens to older lines',
    text: 'Once a day the office checks for lines older than 24 months. Those lines are written to one office archive file first, and only then are they removed from the live trail. The newest 12 archive files are kept. The administrator export puts the archive files first, so one CSV file holds the whole history, oldest first.',
  },
  {
    id: 'append-only',
    label: 'Lines are append only',
    text: 'A line is never edited. A correction is a new line that names the original. Removing a line needs a deliberate save that names it, and the chain check names the gap.',
  },
  {
    id: 'chain',
    label: 'Every line is sealed to the line before it',
    text: 'Each line carries a fingerprint of itself and of the line before it. The office seals new lines after every save and checks the whole trail on request. A line that arrives with an old time stays at its real time and joins the chain after the newest sealed line. An administrator can freeze the trail; a frozen seal cannot be moved or undone.',
  },
  {
    id: 'office-time',
    label: 'Office time on every new line',
    text: 'The time written on a line is the event time the device recorded. When the office seals a new line it also stamps the office time it received the line (the office received stamp), from the server clock, never from the device. The Audit trail screen shows the office clock in America/Edmonton and warns when the device clock is off by more than two minutes.',
  },
  {
    id: 'read-log',
    label: 'Who reads the trail is written down',
    text: 'The office records who opens the Audit trail screen and who exports the trail, with their name, email, role, the action and the office time. The last 200 reads are kept beside the office settings. A device save cannot change or wipe the read log.',
  },
  {
    id: 'export',
    label: 'Taking the whole trail',
    text: 'An administrator can export every line in one CSV file, archive files first. The export keeps the eight standard columns: reference, time, actor, actor email, actor role, action, subject and outcome. Taking the export is recorded in the read log and written into the trail itself.',
  },
  {
    id: 'limit',
    label: 'What this rule does not claim',
    text: 'An outside auditor has not certified this office. A person who can rewrite every stored line and every seal could rebuild the chain, and this limit is written here rather than hidden. The read log records actions in this app, not what a person did with a copy after they took it.',
  },
];

export function auditPolicyPayload() {
  return {
    ok: true,
    version: AUDIT_POLICY_VERSION,
    updated: AUDIT_POLICY_UPDATED,
    title: AUDIT_POLICY_TITLE,
    keepMonths: AUDIT_POLICY_KEEP_MONTHS,
    readLogKeep: AUDIT_POLICY_READ_LOG_KEEP,
    clockToleranceMs: AUDIT_POLICY_CLOCK_TOLERANCE_MS,
    facts: AUDIT_POLICY_FACTS,
    text: auditPolicyText(),
  };
}

export function auditPolicyText() {
  const lines = [
    'TIGER STRIPED - AUDIT TRAIL RETENTION AND READ RULE',
    `Version ${AUDIT_POLICY_VERSION} - updated ${AUDIT_POLICY_UPDATED}`,
    '',
    'This is the written rule the office follows for its audit trail. It is public',
    'and needs no sign-in to read.',
    '',
  ];
  AUDIT_POLICY_FACTS.forEach((fact, index) => {
    lines.push(`${index + 1}. ${fact.label.toUpperCase()}`);
    lines.push(fact.text);
    lines.push('');
  });
  lines.push('Read the live rule at /api/audit/retention and download this file at /api/audit/retention.txt.');
  return lines.join('\n');
}
