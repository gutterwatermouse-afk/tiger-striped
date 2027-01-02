// Dependency and vulnerability watch (E7).
//
//   node scripts/dependency-watch.mjs
//   node scripts/dependency-watch.mjs --audit-file tmp/audit.json --json --no-write
//
// It checks that the direct libraries published on the Software and patch watch
// page match package.json and package-lock.json, runs npm audit (or reads a
// saved audit file), separates runtime packages from build and test tools, and
// writes files/dependency-watch-latest.json and .md.
//
// Exit 0: no gate failure. Exit 1: the list drifted from the lock file, or a
// runtime package has a high or critical finding, or any package has a critical
// finding. A high finding in a build or test tool alone does not fail the gate;
// it is reported for the patch plan.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { LIBRARIES, PACKAGE_TOTALS, SEVERITIES } from '../shared/dependencies.js';

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(name);
const optionOf = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? String(args[at + 1] || '') : '';
};
const auditFile = optionOf('--audit-file');
const jsonOut = hasFlag('--json');
const noWrite = hasFlag('--no-write');

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const packages = lock.packages && typeof lock.packages === 'object' ? lock.packages : {};

let build = 'unknown';
try {
  const source = readFileSync('src/js/views/whats-new.js', 'utf8');
  build = (source.match(/id:\s*"(tb\d+)"/) || [])[1] || 'unknown';
} catch {}

/* ---------- 1. Published list against the lock file ---------- */

const direct = new Map();
for (const [name, range] of Object.entries(pkg.dependencies || {})) direct.set(name, { scope: 'runtime', range });
for (const [name, range] of Object.entries(pkg.devDependencies || {})) direct.set(name, { scope: 'tooling', range });

const drift = [];
for (const [name, one] of direct) {
  const held = packages[`node_modules/${name}`] || {};
  const published = LIBRARIES.find((lib) => lib.id === name);
  if (!published) drift.push(`${name} is in package.json but not on the published list`);
  else {
    if (published.version !== held.version) drift.push(`${name} version ${published.version} on the page, ${held.version} in the lock file`);
    if (published.license !== held.license) drift.push(`${name} licence ${published.license} on the page, ${held.license} in the lock file`);
    if (published.scope !== one.scope) drift.push(`${name} scope ${published.scope} on the page, ${one.scope} in package.json`);
  }
}
for (const published of LIBRARIES) {
  if (!direct.has(published.id)) drift.push(`${published.id} is on the published list but not in package.json`);
}

const names = Object.keys(packages).filter((key) => key.startsWith('node_modules/'));
const runtimeNames = names.filter((key) => !packages[key].dev);
const toolingNames = names.filter((key) => packages[key].dev);
const totals = { total: names.length, runtime: runtimeNames.length, tooling: toolingNames.length };
if (totals.total !== PACKAGE_TOTALS.total || totals.runtime !== PACKAGE_TOTALS.runtime || totals.tooling !== PACKAGE_TOTALS.tooling) {
  drift.push(`package totals on the page ${PACKAGE_TOTALS.total}/${PACKAGE_TOTALS.runtime}/${PACKAGE_TOTALS.tooling} differ from the lock file ${totals.total}/${totals.runtime}/${totals.tooling}`);
}

/* ---------- 2. Audit run ---------- */

const emptyCounts = () => ({ critical: 0, high: 0, moderate: 0, low: 0, total: 0 });
let auditData = null;
let auditError = '';
if (auditFile) {
  try {
    auditData = JSON.parse(readFileSync(auditFile, 'utf8'));
  } catch (err) {
    auditError = `could not read the audit file: ${err.message}`;
  }
} else {
  const run = spawnSync('npm', ['audit', '--json'], { encoding: 'utf8', maxBuffer: 24 * 1024 * 1024, timeout: 90_000 });
  try {
    auditData = JSON.parse(run.stdout || '');
  } catch {
    auditError = `npm audit did not return JSON (exit ${run.status}${run.error ? `, ${run.error.message}` : ''})`;
  }
}

const findings = [];
const runtime = emptyCounts();
const tooling = emptyCounts();
if (auditData && auditData.vulnerabilities && typeof auditData.vulnerabilities === 'object') {
  for (const [name, raw] of Object.entries(auditData.vulnerabilities)) {
    if (!raw || typeof raw !== 'object') continue;
    const severity = SEVERITIES.includes(String(raw.severity)) ? String(raw.severity) : 'low';
    const isTooling = Boolean((packages[`node_modules/${name}`] || {}).dev);
    const bucket = isTooling ? tooling : runtime;
    bucket[severity] += 1;
    bucket.total += 1;
    const fix = raw.fixAvailable && typeof raw.fixAvailable === 'object' ? raw.fixAvailable : null;
    findings.push({
      name,
      severity,
      scope: isTooling ? 'tooling' : 'runtime',
      direct: Boolean(raw.isDirect),
      range: String(raw.range || ''),
      fix: fix && fix.version ? `${fix.name || name} ${fix.version}` : raw.fixAvailable === true ? 'available' : '',
    });
  }
}

/* ---------- 3. Gate ---------- */

const gate = [];
if (drift.length) gate.push(`${drift.length} list drift item(s)`);
if (auditError) gate.push(auditError);
if (runtime.critical > 0 || runtime.high > 0) gate.push(`runtime package has ${runtime.critical} critical and ${runtime.high} high finding(s)`);
if (tooling.critical > 0) gate.push(`build or test tool has ${tooling.critical} critical finding(s)`);

const report = {
  ok: gate.length === 0,
  at: new Date().toISOString(),
  build,
  list: { direct: direct.size, published: LIBRARIES.length, drift },
  packages: totals,
  audit: {
    source: auditFile ? `file ${auditFile}` : 'npm audit',
    error: auditError,
    runtime,
    tooling,
    findings,
  },
  gate,
  note: auditError
    ? auditError
    : tooling.total > 0 && runtime.total === 0
      ? `${tooling.total} finding(s) sit in build or test tools only and do not ship to the browser or the deployed Worker. Runtime packages have no known findings.`
      : runtime.total > 0
        ? 'Runtime packages have known findings. Follow the patch plan.'
        : 'No known findings in any package.',
};

const md = [
  '# Dependency and vulnerability watch report',
  '',
  `Build ${report.build} - ${report.at}`,
  `Result: ${report.ok ? 'PASS' : 'FAIL'}`,
  '',
  `Direct libraries: ${report.list.direct} in package.json - ${report.list.published} on the published list`,
  `Packages: ${totals.total} total - ${totals.runtime} runtime - ${totals.tooling} tooling`,
  '',
  '| Scope | Critical | High | Moderate | Low | Total |',
  '| --- | --- | --- | --- | --- | --- |',
  `| Runtime packages | ${runtime.critical} | ${runtime.high} | ${runtime.moderate} | ${runtime.low} | ${runtime.total} |`,
  `| Build and test tools | ${tooling.critical} | ${tooling.high} | ${tooling.moderate} | ${tooling.low} | ${tooling.total} |`,
  '',
  report.note,
  '',
];

if (drift.length) {
  md.push('## List drift', '', ...drift.map((line) => `- ${line}`), '');
}
if (findings.length) {
  md.push('## Findings', '', '| Package | Severity | Scope | Direct | Range | Fix |', '| --- | --- | --- | --- | --- | --- |');
  findings.forEach((one) => md.push(`| ${one.name} | ${one.severity} | ${one.scope} | ${one.direct ? 'yes' : 'no'} | ${one.range.replace(/\|/g, '/')} | ${one.fix || 'none'} |`));
  md.push('');
}
if (gate.length) md.push('## Gate', '', ...gate.map((line) => `- ${line}`), '');

if (!noWrite) {
  try {
    mkdirSync('files', { recursive: true });
    writeFileSync('files/dependency-watch-latest.json', `${JSON.stringify(report, null, 2)}\n`);
    writeFileSync('files/dependency-watch-latest.md', `${md.join('\n')}`);
  } catch (err) {
    console.error(`the report was not written: ${err.message}`);
  }
}

if (jsonOut) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`dependency watch: ${report.ok ? 'PASS' : 'FAIL'} · build ${report.build}`);
  console.log(`direct libraries ${report.list.direct} · packages ${totals.total} (${totals.runtime} runtime, ${totals.tooling} tooling)`);
  console.log(`runtime findings: critical ${runtime.critical}, high ${runtime.high}, moderate ${runtime.moderate}, low ${runtime.low}`);
  console.log(`tooling findings: critical ${tooling.critical}, high ${tooling.high}, moderate ${tooling.moderate}, low ${tooling.low}`);
  console.log(report.note);
  if (drift.length) drift.forEach((line) => console.log(`DRIFT ${line}`));
  if (gate.length) gate.forEach((line) => console.log(`GATE ${line}`));
  if (!noWrite && existsSync('files/dependency-watch-latest.md')) console.log('report written to files/dependency-watch-latest.md');
}
process.exit(report.ok ? 0 : 1);
