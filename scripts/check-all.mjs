// Every check in one command, and a report you can read afterwards.
//
//   npm run check            the gate: the twenty checks that cover the office
//   node scripts/check-all.mjs --all     every check in scripts/
//   node scripts/check-all.mjs --only erasure,status
//
// Each check runs on its own port and its own folder, one after another, so two
// checks never fight over a file. The report goes to files/check-report.md: one
// row per check, the seconds it took, and the first line of the error when one
// fails. The command exits 1 when any check fails, so a runner (GitHub Actions)
// shows it red.
import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

/* The gate: one check for each part of the office a buyer would ask about. */
const GATE = [
  'signin-table', 'signin-doors', 'signed-out-note', 'two-factor-required',
  'roles', 'staff-doors', 'door', 'access-review',
  'save-ops', 'save-writes', 'save-meter', 'usage-batch', 'd1-rows', 'row-search', 'read-ops', 'partial-sync', 'audit-chain', 'audit-freeze', 'audit-autoseal', 'audit-rolling', 'audit-count', 'audit-today', 'audit-lastref', 'audit-search', 'audit-export', 'accounting-audit', 'store-audit', 'role-scope', 'role-server', 'auth-integration', 'backups',
  'voice-ai', 'reno-ai-routes', 'atlas-fallback', 'ask-reno-dialog', 'qa-session-audit',
  'erasure', 'data-export', 'security-page',
  'status', 'status-backup', 'monitor', 'incident', 'errors', 'shutdown',
  'whats-new', 'release-note', 'roof-comparison', 'roof-geometry', 'phone', 'state-pages', 'load-more', 'signin-pages', 'exact-money', 'exact-jobs-payroll', 'exact-overdue', 'exact-dashboards', 'exact-aging', 'exact-books',   'exact-gst', 'exact-cash-flow', 'exact-quotes-profit', 'exact-fees',   'exact-partner-response',   'exact-jobs-at-risk', 'exact-risk-cards', 'exact-trial-balance', 'exact-job-costs', 'exact-payroll-tax', 'exact-expenses-overhead', 'exact-closing-entries', 'exact-balance-sheet', 'exact-fixed-assets', 'exact-cash-gst', 'exact-cash-forecast', 'exact-manual-reversals', 'exact-statement-dupes', 'exact-statement-lock', 'exact-invoice-lock', 'exact-payroll-lock', 'exact-quote-lock', 'exact-purchase-order-lock', 'exact-escrow-lock', 'exact-manual-lock', 'exact-bank-line-lock', 'exact-employee-lock', 'exact-job-lock', 'exact-estimate-lock', 'exact-customer-lock', 'exact-contractor-lock', 'exact-thread-lock', 'exact-review-lock', 'exact-document-lock', 'exact-alert-lock', 'exact-audit-lock', 'exact-progress-lock', 'xp-points', 't4-pd7a-office',
];

const PER_CHECK_MS = 240_000;

const args = process.argv.slice(2);
const onlyArg = args.find((a) => a.startsWith('--only'));
const only = onlyArg ? (onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1] || '').split(',').map((s) => s.trim()).filter(Boolean) : null;

const every = readdirSync('scripts')
  .filter((name) => /^test-.+\.mjs$/.test(name))
  .map((name) => name.replace(/^test-/, '').replace(/\.mjs$/, ''))
  .sort();

const list = only && only.length ? only : args.includes('--all') ? every : GATE.filter((name) => every.includes(name));

/* The newest build id, so the report says which office it was about. */
let build = 'unknown';
try {
  build = (readFileSync('src/js/views/whats-new.js', 'utf8').match(/id:\s*"tb\d+"/) || [''])[0].replace(/id:\s*"|"/g, '') || 'unknown';
} catch {}

const started = Date.now();
const rows = [];
console.log(`checking ${list.length} of ${every.length} · build ${build}`);

for (const name of list) {
  const at = Date.now();
  const child = spawn('bash', ['-lc', `source scripts/browser-env.sh >/dev/null 2>&1; timeout ${Math.round(PER_CHECK_MS / 1000)} node scripts/test-${name}.mjs`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (chunk) => { out += chunk; });
  child.stderr.on('data', (chunk) => { out += chunk; });
  const code = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      resolve(124);
    }, PER_CHECK_MS + 15_000);
    child.on('exit', (value) => {
      clearTimeout(timer);
      resolve(value === null ? 1 : value);
    });
  });
  const seconds = Math.round((Date.now() - at) / 100) / 10;
  const failed = code !== 0;
  /* The first line that reads like the reason: an assertion message or an error. */
  const reason = failed
    ? (out.split('\n').find((line) => /AssertionError|Error:|Timeout|expected|status|answered|not found/i.test(line)) || out.trim().split('\n').slice(-1)[0] || '').trim().slice(0, 200)
    : '';
  rows.push({ name, ok: !failed, seconds, reason });
  console.log(`${failed ? 'FAIL' : 'ok  '} ${name} · ${seconds}s${failed ? ` · ${reason}` : ''}`);
  /* A check leaves its server running if it was killed; a short gap lets the port
     go before the next one takes its own. */
  await sleep(300);
}

const failed = rows.filter((row) => !row.ok);
const took = Math.round((Date.now() - started) / 1000);
const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);

const report = [
  '# Check report',
  '',
  `Build ${build} · ${stamp} UTC · ${rows.length} checks · ${rows.length - failed.length} passed · ${failed.length} failed · ${Math.floor(took / 60)} min ${took % 60} s`,
  '',
  'Run with `npm run check` (the gate) or `node scripts/check-all.mjs --all` (every check).',
  '',
  '| Check | Result | Seconds |',
  '| --- | --- | --- |',
  ...rows.map((row) => `| ${row.name} | ${row.ok ? 'pass' : `**fail** — ${row.reason.replace(/\|/g, '/')}`} | ${row.seconds} |`),
  '',
  failed.length
    ? `## What to do next\n\n${failed.map((row) => `- **${row.name}**: ${row.reason}`).join('\n')}`
    : '## What to do next\n\nNothing failed. The office passed every check in this run.',
  '',
];

try {
  mkdirSync('files', { recursive: true });
  writeFileSync('files/check-report.md', report.join('\n'));
  console.log(`report written to files/check-report.md`);
} catch (err) {
  console.warn(`the report was not written: ${err.message}`);
}

console.log(failed.length ? `${failed.length} check${failed.length === 1 ? '' : 's'} failed` : 'every check passed');
process.exit(failed.length ? 1 : 0);
