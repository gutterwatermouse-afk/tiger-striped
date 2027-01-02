// Every check in one command, and a report you can read afterwards.
//
//   npm run check            the gate: every local check that covers the office
//   node scripts/check-all.mjs --all     every check in scripts/ (adds the live slow-tile check)
//   node scripts/check-all.mjs --only erasure,status
//
// Each check runs on its own port and its own folder, one after another, so two
// checks never fight over a file. A browser check that opens PREVIEW_URL gets a
// fresh local app server on port 3000 for its run, then the server and its data
// are removed. The report goes to files/check-report.md: one row per check, the
// seconds it took, and the first line of the error when one fails. The command
// exits 1 when any check fails, so a runner (GitHub Actions) shows it red.
import { spawn } from 'node:child_process';
import { readdirSync, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

/* The gate: every local check. The live slow-tile check hits the deployed site,
   so it stays out of the gate and runs only with --all. */
const GATE = [
  'access-review', 'accessibility', 'accounting-audit', 'accounting-export', 'ad-portal', 'ad-poster-phone', 'ad-tier-server', 'api-webhooks', 'approvals', 'ask-close', 'ask-reno-dialog',
  'atlas-fallback', 'atlas-sources', 'auctions', 'audit-autoseal', 'audit-chain', 'audit-count', 'audit-export', 'audit-freeze', 'audit-lastref', 'audit-repair',
  'audit-rolling', 'audit-search', 'audit-standup', 'audit-today', 'auth-integration', 'backups', 'bolt-clear', 'booking', 'browser-restart', 'bulk-import',
  'calc-dispatch', 'celebration', 'change-log', 'change-password', 'change-password-seat', 'crew-notice', 'custom-fields', 'custom-roles', 'custom-roles-browser', 'customer-details',
  'customer-no-jobs', 'customer-walk', 'd1-rows', 'data-export', 'day-limit', 'deletion-workflow', 'delivery-driver-buttons', 'dependency-watch', 'devices-screen', 'document-versions',
  'door', 'dpa', 'encryption', 'eod-progress', 'erasure', 'errors', 'exact-aging', 'exact-alert-lock', 'exact-audit-lock', 'exact-balance-sheet',
  'exact-bank-line-lock', 'exact-books', 'exact-cash-flow', 'exact-cash-forecast', 'exact-cash-gst', 'exact-closing-entries', 'exact-contractor-lock', 'exact-customer-lock', 'exact-dashboards', 'exact-document-lock',
  'exact-employee-lock', 'exact-escrow-lock', 'exact-estimate-lock', 'exact-expenses-overhead', 'exact-fees', 'exact-fixed-assets', 'exact-gst', 'exact-invoice-lock', 'exact-job-costs', 'exact-job-lock',
  'exact-jobs-at-risk', 'exact-jobs-payroll', 'exact-manual-lock', 'exact-manual-reversals', 'exact-money', 'exact-overdue', 'exact-partner-response', 'exact-payroll-lock', 'exact-payroll-tax', 'exact-progress-lock',
  'exact-purchase-order-lock', 'exact-quote-lock', 'exact-quotes-profit', 'exact-review-lock', 'exact-risk-cards', 'exact-statement-dupes', 'exact-statement-lock', 'exact-thread-lock', 'exact-trial-balance', 'feedback-inbox',
  'feedback-photo', 'figure-edits', 'flat-delivery', 'form-errors', 'full-path', 'gdpr-pack', 'haptics-smoothing', 'help-center', 'incident', 'income-range',
  'installed', 'insurance', 'insurance-claim', 'invoice-pdf', 'ip-allowlist', 'ip-allowlist-browser', 'job-email', 'job-lifecycle', 'job-message', 'job-tables',
  'jobber-sync', 'load-more', 'location', 'market-auction', 'market-floor-boost', 'material-buyback', 'menu-scroll', 'monitor', 'msg-photo', 'notify-kinds',
  'office-move', 'office-zip', 'office-zip-browser', 'offsite-backup', 'onboarding-checklist', 'page-top', 'partial-sync', 'partner-books', 'partner-books-browser', 'partner-job-money',
  'parts-copy', 'password-code', 'password-reset', 'payroll-maths', 'payroll-ui', 'pci-answer', 'phone', 'phone-gap', 'phone-pages', 'phone-reset',
  'photos', 'policies', 'progress-link-email', 'public-owner-email', 'qa-session-audit', 'questionnaire', 'quick-order', 'quick-pins', 'quote-acceptance', 'quote-withdraw',
  'rate-limits', 'read-ops', 'release-note', 'reno-ai-routes', 'reno-contacts', 'restore-drill', 'retention', 'retention-browser', 'review-requests', 'role-scope',
  'role-server', 'roles', 'roles-live', 'rollback', 'roof-comparison', 'roof-geometry', 'row-search', 'safety-server', 'sales-customer', 'sales-pulse',
  'save-meter', 'save-ops', 'save-writes', 'scim', 'scim-browser', 'secret-sealed', 'security-page', 'session-devices', 'session-policy', 'session-policy-browser',
  'shutdown', 'signed-out-note', 'signin-busy-live', 'signin-doors', 'signin-pages', 'signin-table', 'simulation', 'sms-key', 'sms-service', 'smtp-mail',
  'sso', 'sso-browser', 'staff-doors', 'staging-copy', 'state-pages', 'status', 'status-backup', 'store-audit', 'store-server', 'store-tool-delivery',
  'super-xp', 'super-xp-any-account', 'super-xp-upgrade', 't4-pd7a-office', 'team-paging', 'test-team', 'tiger-store', 'tigers-pawn', 'tool-delivery-audit-browser', 'tool-delivery-checkin-browser',
  'tool-delivery-guards-browser', 'tool-delivery-offline-browser', 'tool-delivery-sync', 'tool-delivery-units', 'tour-not-now', 'trust', 'two-factor-required', 'undo', 'usage-batch', 'usage-count',
  'vendors', 'voice-ai', 'watch', 'whats-new', 'worker-portal', 'xp-points', 'xp-spend',
];

const PER_CHECK_MS = 360_000;
const PREVIEW_PORT = 3000;
const PREVIEW_URL = process.env.PREVIEW_URL || `http://127.0.0.1:${PREVIEW_PORT}/`;
const PREVIEW_OWNER = 'gutterwatermouse@gmail.com';
const PREVIEW_PASSWORD = 'CheckAllPreview2026!';
const PREVIEW_SETUP_TOKEN = 'CheckAllOwnerSetup2026!';
const PER_CHECK_MS_OVERRIDES = { 'phone-pages': 600_000, 'bolt-clear': 720_000, 'ad-portal': 780_000 };

const args = process.argv.slice(2);
const onlyArg = args.find((a) => a.startsWith('--only'));
const only = onlyArg ? (onlyArg.includes('=') ? onlyArg.split('=')[1] : args[args.indexOf(onlyArg) + 1] || '').split(',').map((s) => s.trim()).filter(Boolean) : null;

const every = readdirSync('scripts')
  .filter((name) => /^test-.+\.mjs$/.test(name))
  .map((name) => name.replace(/^test-/, '').replace(/\.mjs$/, ''))
  .sort();

const list = only && only.length ? only : args.includes('--all') ? every : GATE.filter((name) => every.includes(name));

/* A browser check that opens the local app without starting its own server reads
   PREVIEW_URL (or the default http://127.0.0.1:3000/). Give each one a clean
   server of its own so state from one check never leaks into the next. */
const needsPreview = (name) => {
  try {
    const src = readFileSync(`scripts/test-${name}.mjs`, 'utf8');
    /* Checks that start their own app server keep it, even if they can also
       point at PREVIEW_URL for a deployed run (signin doors, SMS service). */
    if (/spawn\(process\.execPath,\s*\['server\/index\.mjs'\]/.test(src)) return false;
    return /PREVIEW_URL|127\.0\.0\.1:3000|localhost:3000/.test(src);
  } catch {
    return false;
  }
};

const previewUp = async (base) => {
  try {
    const res = await fetch(`${base}api/health`);
    if (!res.ok) return false;
    const body = await res.json().catch(() => null);
    return Boolean(body && body.ok);
  } catch {
    return false;
  }
};

let activePreview = null;
const stopPreview = async (preview) => {
  if (!preview) return;
  if (preview.child) {
    try { preview.child.kill('SIGTERM'); } catch {}
    for (let i = 0; i < 20; i += 1) {
      if (preview.child.exitCode !== null) break;
      await sleep(100);
    }
    try { preview.child.kill('SIGKILL'); } catch {}
  }
  if (preview.dir) {
    try { rmSync(preview.dir, { recursive: true, force: true }); } catch {}
  }
};
process.on('exit', () => {
  if (activePreview && activePreview.child) {
    try { activePreview.child.kill('SIGKILL'); } catch {}
  }
});

const startPreview = async (name) => {
  if (process.env.PREVIEW_URL) return { url: process.env.PREVIEW_URL, external: true };
  /* A server the user already started on port 3000 is left alone. */
  if (await previewUp(PREVIEW_URL)) return { url: PREVIEW_URL, reused: true };
  const dir = `/tmp/tsf-check-all-${process.pid}-${name}`;
  mkdirSync(dir, { recursive: true });
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(PREVIEW_PORT),
      TSF_DATA_FILE: `${dir}/store.json`,
      TSF_OWNER_EMAIL: PREVIEW_OWNER,
      TSF_OWNER_PASSWORD: PREVIEW_PASSWORD,
      OWNER_SETUP_TOKEN: process.env.OWNER_SETUP_TOKEN || PREVIEW_SETUP_TOKEN,
      RESEND_API_KEY: '',
      TSF_SECRET_KEY: '',
    },
    stdio: 'ignore',
  });
  activePreview = { child, dir };
  for (let i = 0; i < 100; i += 1) {
    if (await previewUp(PREVIEW_URL)) return { url: PREVIEW_URL, child, dir };
    await sleep(200);
  }
  await stopPreview(activePreview);
  activePreview = null;
  throw new Error(`the local app server did not start on port ${PREVIEW_PORT}`);
};

/* The newest build id, so the report says which office it was about. */
let build = 'unknown';
try {
  build = (readFileSync('src/js/views/whats-new.js', 'utf8').match(/id:\s*"tb\d+"/) || [''])[0].replace(/id:\s*"|"/g, '') || 'unknown';
} catch {}

const started = Date.now();
const rows = [];
console.log(`checking ${list.length} of ${every.length} · build ${build}`);

const runCheckOnce = async (name) => {
  const perCheckMs = PER_CHECK_MS_OVERRIDES[name] || PER_CHECK_MS;
  let preview = null;
  let previewError = '';
  if (needsPreview(name)) {
    try {
      preview = await startPreview(name);
    } catch (err) {
      previewError = String(err && err.message || err);
    }
  }
  let out = previewError;
  let code = previewError ? 1 : 1;
  if (!previewError) {
    const child = spawn('bash', ['-lc', `source scripts/browser-env.sh >/dev/null 2>&1; timeout ${Math.round(perCheckMs / 1000)} node scripts/test-${name}.mjs`], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...(preview ? { PREVIEW_URL: preview.url } : {}), OWNER_SETUP_TOKEN: process.env.OWNER_SETUP_TOKEN || PREVIEW_SETUP_TOKEN },
    });
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => { out += chunk; });
    code = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch {}
        resolve(124);
      }, perCheckMs + 15_000);
      child.on('exit', (value) => {
        clearTimeout(timer);
        resolve(value === null ? 1 : value);
      });
    });
  }
  if (preview && !preview.external && !preview.reused) {
    await stopPreview(preview);
    if (activePreview && activePreview.child === preview.child) activePreview = null;
  }
  return { code, out };
};

for (const name of list) {
  const at = Date.now();
  let result = await runCheckOnce(name);
  let tries = 1;
  /* A browser page can time out or crash once on a busy shared machine. Give a
     failed check one fresh attempt on its own clean server, and record honestly
     in the report when the pass came on that second attempt. */
  if (result.code !== 0) {
    await sleep(1200);
    result = await runCheckOnce(name);
    tries = 2;
  }
  const { code, out } = result;
  const seconds = Math.round((Date.now() - at) / 100) / 10;
  const failed = code !== 0;
  /* The first line that reads like the reason: an assertion message or an error. */
  const reason = failed
    ? (out.split('\n').find((line) => /AssertionError|TimeoutError|page\.waitFor|Error:|Timeout \d+ms|expected/i.test(line)) || out.trim().split('\n').slice(-1)[0] || '').trim().slice(0, 300)
    : '';
  rows.push({ name, ok: !failed, seconds, reason, tries });
  console.log(`${failed ? 'FAIL' : tries > 1 ? 'ok* ' : 'ok  '} ${name} · ${seconds}s${failed ? ` · ${reason}` : tries > 1 ? ' · passed on retry' : ''}`);
  /* A check leaves its server running if it was killed; a short gap lets the port
     go before the next one takes its own. */
  await sleep(300);
}
const failed = rows.filter((row) => !row.ok);
const retried = rows.filter((row) => row.ok && row.tries > 1).map((row) => row.name);
const took = Math.round((Date.now() - started) / 1000);
const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);

const report = [
  '# Check report',
  '',
  `Build ${build} · ${stamp} UTC · ${rows.length} checks · ${rows.length - failed.length} passed · ${failed.length} failed · ${Math.floor(took / 60)} min ${took % 60} s${retried.length ? ` · passed on retry: ${retried.join(', ')}` : ''}`,
  '',
  'Run with `npm run check` (the gate) or `node scripts/check-all.mjs --all` (every check).',
  '',
  '| Check | Result | Seconds |',
  '| --- | --- | --- |',
  ...rows.map((row) => `| ${row.name} | ${row.ok ? 'pass' : `**fail** — ${row.reason.replace(/\|/g, '/')}`} | ${row.seconds} |`),
  '',
  failed.length
    ? `## What to do next\n\n${failed.map((row) => `- **${row.name}**: ${row.reason}`).join('\n')}`
    : `## What to do next\n\nNothing failed. The office passed every check in this run.${retried.length ? `\n\nThese checks failed their first attempt and passed on a fresh second attempt: ${retried.join(', ')}.` : ''}`,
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
