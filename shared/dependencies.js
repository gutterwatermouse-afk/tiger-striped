// Dependency and vulnerability watch (E7): the libraries this build uses, how
// known holes are watched for, the written patch plan, and the checks the owner
// recorded. Public read-only data. No customer records and no secrets live here.

export const DEPENDENCIES_VERSION = '1';
export const DEPENDENCIES_UPDATED = '2027-01-01';
export const DEPENDENCIES_BUILD = 'tb964';

/* Totals read from package-lock.json in this build. The dependency watch script
   compares these with the lock file before every build and fails if they drift. */
export const PACKAGE_TOTALS = { total: 122, runtime: 1, tooling: 121 };

export const SEVERITIES = ['critical', 'high', 'moderate', 'low'];

export const DEPENDENCY_STATUSES = [
  { id: 'due', label: 'Not checked yet', tone: 'muted' },
  { id: 'ok', label: 'No known holes', tone: 'ok' },
  { id: 'watch', label: 'Watch', tone: 'warn' },
  { id: 'action', label: 'Action needed', tone: 'bad' },
];

/* Open findings an administrator may record, with the time to patch for each. */
export const CHECK_LIMITS = { countMax: 999, noteMax: 240, keepChecks: 20 };

export const PATCH_PLAN = [
  { severity: 'critical', label: 'Critical', runtime: 'Patch or block within 7 days', tooling: 'Patch or block within 7 days' },
  { severity: 'high', label: 'High', runtime: 'Patch within 14 days', tooling: 'Patch within 30 days' },
  { severity: 'moderate', label: 'Moderate', runtime: 'Patch within 30 days', tooling: 'Patch in the next planned build' },
  { severity: 'low', label: 'Low', runtime: 'Patch in the next planned build', tooling: 'Patch when the tool is next updated' },
];

export const WATCH_METHODS = [
  'Automatic check: .github/workflows/dependency-watch.yml runs node scripts/dependency-watch.mjs every Monday and on every change to package.json, package-lock.json or the watch files. A failed run sends a GitHub email to the repository owner.',
  'Update pull requests: .github/dependabot.yml asks GitHub Dependabot to open weekly update pull requests for the npm packages and monthly pull requests for the workflow actions.',
  'Build gate: scripts/dependency-watch.mjs compares the lock file with this page and fails a build on any high or critical finding in a runtime package, and on any critical finding anywhere.',
  'Office record: an administrator records the result of each check on this page with the open counts and a short note. Each record writes an audit line.',
  'Honest limits: the GitHub workflows run when this project is in a GitHub repository. On the local build the watch script is run by hand and in the check gate. No vulnerability scanner runs inside the live site, and no outside service holds a key for this page.',
];

/* The direct libraries from package.json, with the version and licence in
   package-lock.json. The dependency watch script fails if this list drifts. */
export const LIBRARIES = [
  {
    id: 'worker-mailer',
    name: 'worker-mailer',
    version: '1.3.1',
    license: 'MIT',
    scope: 'runtime',
    purpose: 'Sends email from the deployed Worker.',
    shipped: 'Bundled into the deployed Worker code. It is the only runtime package.',
  },
  {
    id: 'esbuild',
    name: 'esbuild',
    version: '0.25.12',
    license: 'MIT',
    scope: 'tooling',
    purpose: 'Builds and minifies the browser bundle.',
    shipped: 'Build machine only. Not sent to a browser.',
  },
  {
    id: 'nodemailer',
    name: 'nodemailer',
    version: '10.6.3',
    license: 'MIT-0',
    scope: 'tooling',
    purpose: 'Sends email from the local server during local checks and tests.',
    shipped: 'Build and test machine only. Not sent to the deployed Worker.',
  },
  {
    id: 'playwright',
    name: 'playwright',
    version: '1.65.2',
    license: 'Apache-2.0',
    scope: 'tooling',
    purpose: 'Drives the Firefox browser checks and live reviews.',
    shipped: 'Build and test machine only. Not sent to a browser.',
  },
  {
    id: 'wrangler',
    name: 'wrangler',
    version: '4.148.0',
    license: 'MIT OR Apache-2.0',
    scope: 'tooling',
    purpose: 'Builds, runs and deploys the Cloudflare Worker, and pulls the local test runtime.',
    shipped: 'Build machine only. Not sent to the deployed Worker.',
  },
];

/* What the audit run found while this build was made. A later check recorded by
   the owner replaces this as the latest word; the automated watch is the live one. */
export const LAST_BUILD_AUDIT = {
  at: '2027-01-01',
  scope: 'npm audit on the build machine at build tb964',
  runtime: { critical: 0, high: 0, moderate: 0, low: 0, total: 0 },
  tooling: { critical: 0, high: 5, moderate: 0, low: 0, total: 5 },
  note: 'npm audit --omit=dev reported 0 findings in the runtime package. The full audit reported 5 high findings, all inside wrangler and the packages it pulls in (miniflare, sharp, undici, ws). They do not ship to the browser or the deployed Worker. Plan: update wrangler to a fixed release in the next tooling update, then run the watch again.',
};

const countOf = (value, max) => {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max) return value;
  const text = String(value == null ? '' : value).trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};

const cleanText = (value, limit) => String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit);

/* Validate a check the owner is recording: four whole numbers of open findings
   and an optional short note. Any bad number is refused with a plain reason. */
export function cleanDependencyCheck(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const value = {};
  for (const key of SEVERITIES) {
    const n = countOf(raw[key] == null ? 0 : raw[key], CHECK_LIMITS.countMax);
    if (n === null) return { ok: false, error: `Enter the open ${key} count as a whole number from 0 to ${CHECK_LIMITS.countMax}.` };
    value[key] = n;
  }
  value.note = cleanText(raw.note, CHECK_LIMITS.noteMax);
  return { ok: true, value };
}

const cleanChecks = (checks) => {
  const list = Array.isArray(checks) ? checks : [];
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const at = cleanText(raw.at, 40);
    if (!at) continue;
    const value = {};
    let good = true;
    for (const key of SEVERITIES) {
      const n = countOf(raw[key], CHECK_LIMITS.countMax);
      if (n === null) { good = false; break; }
      value[key] = n;
    }
    if (!good) continue;
    out.push({
      at,
      by: cleanText(raw.by, 80),
      byEmail: cleanText(raw.byEmail, 120),
      ...value,
      note: cleanText(raw.note, CHECK_LIMITS.noteMax),
    });
    if (out.length >= CHECK_LIMITS.keepChecks) break;
  }
  return out;
};

export function dependencyStatusOf(check) {
  if (!check) return { id: 'due', label: 'Not checked yet', tone: 'muted' };
  const total = SEVERITIES.reduce((n, key) => n + (Number(check[key]) || 0), 0);
  if ((Number(check.critical) || 0) > 0 || (Number(check.high) || 0) > 0) return { id: 'action', label: 'Action needed', tone: 'bad' };
  if (total > 0) return { id: 'watch', label: 'Watch', tone: 'warn' };
  return { id: 'ok', label: 'No known holes', tone: 'ok' };
}

export function dependencySummary(checks = []) {
  const list = cleanChecks(checks);
  const latest = list[0] || null;
  const status = dependencyStatusOf(latest);
  return {
    libraries: LIBRARIES.length,
    packages: PACKAGE_TOTALS.total,
    runtimePackages: PACKAGE_TOTALS.runtime,
    toolingPackages: PACKAGE_TOTALS.tooling,
    checks: list.length,
    latestStatus: status.id,
    latestLabel: status.label,
  };
}

export function dependencyPayload(checks = []) {
  const list = cleanChecks(checks);
  const latest = list[0] || null;
  const status = dependencyStatusOf(latest);
  return {
    version: DEPENDENCIES_VERSION,
    updated: DEPENDENCIES_UPDATED,
    build: DEPENDENCIES_BUILD,
    statuses: DEPENDENCY_STATUSES,
    plan: PATCH_PLAN,
    methods: WATCH_METHODS,
    libraries: LIBRARIES,
    totals: PACKAGE_TOTALS,
    lastAudit: LAST_BUILD_AUDIT,
    latest,
    latestStatus: status,
    summary: dependencySummary(list),
    checks: list,
  };
}

export function dependenciesText(checks = []) {
  const data = dependencyPayload(checks);
  const latest = data.latest;
  const out = [
    'TIGER STRIPED - SOFTWARE AND PATCH WATCH',
    `Version ${data.version} - last updated ${data.updated} - build ${data.build}`,
    `Direct libraries: ${data.libraries.length} - packages in the lock file: ${data.totals.total} (${data.totals.runtime} runtime, ${data.totals.tooling} tooling)`,
    `Latest recorded check: ${latest ? `${latest.at.slice(0, 10)} by ${latest.by || 'Office'} - ${data.latestStatus.label}` : 'Not recorded yet'}`,
    '',
    'The direct libraries this build uses, how known holes are watched for, the written patch plan and the checks the owner recorded. No customer records and no secrets are in this page.',
    '',
    'DIRECT LIBRARIES',
  ];
  data.libraries.forEach((lib, index) => {
    out.push(`${index + 1}. ${lib.name} ${lib.version} - ${lib.license} - ${lib.scope === 'runtime' ? 'runtime package' : 'build and test tool'}`);
    out.push(`   Purpose: ${lib.purpose}`);
    out.push(`   Where it runs: ${lib.shipped}`);
  });
  out.push('');
  out.push('PATCH PLAN');
  data.plan.forEach((row) => out.push(`${row.label}: runtime package - ${row.runtime}; build and test tool - ${row.tooling}`));
  out.push('');
  out.push('HOW HOLES ARE WATCHED FOR');
  data.methods.forEach((line) => out.push(`- ${line}`));
  out.push('');
  out.push(`AUDIT AT BUILD ${data.build} (${data.lastAudit.at})`);
  out.push(`Runtime packages: ${data.lastAudit.runtime.total} findings (critical ${data.lastAudit.runtime.critical}, high ${data.lastAudit.runtime.high}, moderate ${data.lastAudit.runtime.moderate}, low ${data.lastAudit.runtime.low})`);
  out.push(`Build and test tools: ${data.lastAudit.tooling.total} findings (critical ${data.lastAudit.tooling.critical}, high ${data.lastAudit.tooling.high}, moderate ${data.lastAudit.tooling.moderate}, low ${data.lastAudit.tooling.low})`);
  out.push(data.lastAudit.note);
  out.push('');
  out.push('RECORDED CHECKS');
  if (!data.checks.length) out.push('Not recorded yet. An administrator records the result of each check on the Software and patch watch page.');
  data.checks.forEach((check, index) => {
    out.push(`${index + 1}. ${check.at} by ${check.by || 'Office'} - ${dependencyStatusOf(check).label}`);
    out.push(`   Open findings: critical ${check.critical}, high ${check.high}, moderate ${check.moderate}, low ${check.low}`);
    if (check.note) out.push(`   Note: ${check.note}`);
  });
  out.push('');
  out.push('This page describes the build that is live today. It is not a claim of a penetration test or an outside audit.');
  return `${out.join('\n')}\n`;
}
