// The outside watch: a check that runs somewhere other than the office, so a fault
// in the office is still seen.
//
//   node scripts/watch.mjs
//   WATCH_URL=https://example.com/ node scripts/watch.mjs
//
// It asks three public addresses and reads the answer, not only the reply code:
// the home page must hold "Tiger Striped", the health answer must say ok, and the
// status answer must list its four checks with the office and the record of
// changes both fine. One failed pass is a blip; a check that fails on the second
// pass is a fault, and the script exits 1 so the runner (GitHub Actions) emails
// the owner. Nothing here needs a password and nothing here reads customer data.
//
// After each run the watch leaves its answer at POST /api/watch/report so the
// Monitor screen can show the last outside check. When the office is down that
// post cannot land, which is the fault itself. Set WATCH_REPORT=0 to skip it.
const BASE = (process.env.WATCH_URL || 'https://site-c8ee1cee2a2f44579b47351950e181d9.freebuff.page/').replace(/\/?$/, '/');
const GAP_MS = Number(process.env.WATCH_GAP_MS || 30_000);
const TIMEOUT_MS = Number(process.env.WATCH_TIMEOUT_MS || 15_000);
const REPORT = process.env.WATCH_REPORT !== '0';
const REPORT_TIMEOUT_MS = Number(process.env.WATCH_REPORT_TIMEOUT_MS || 5_000);

const TARGETS = [
  { key: 'home', label: 'The home page answers', path: '' },
  { key: 'health', label: 'The office answers', path: 'api/health' },
  { key: 'status', label: 'The status checks answer', path: 'api/status' },
];

const jsonOf = async (res) => {
  try { return await res.json(); } catch { return null; }
};

async function ask(target) {
  const url = `${BASE}${target.path}`;
  const started = Date.now();
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'cache-control': 'no-cache' } });
    const ms = Date.now() - started;
    /* A 429 is the host limiting the watch, not the office failing: it is said out
       loud and it is not counted as a fault. */
    if (res.status === 429) return { ...target, state: 'skip', ms, detail: 'the host is limiting the watch (429)' };
    if (!res.ok) return { ...target, state: 'fail', ms, detail: `answered ${res.status}` };
    if (target.key === 'home') {
      const body = await res.text();
      if (!/Tiger Striped/i.test(body)) return { ...target, state: 'fail', ms, detail: 'answered 200, but the page does not hold "Tiger Striped"' };
      return { ...target, state: 'ok', ms, detail: `answered 200 in ${ms} ms, and the page holds "Tiger Striped"` };
    }
    if (target.key === 'health') {
      const data = await jsonOf(res);
      if (!data || data.ok !== true) return { ...target, state: 'fail', ms, detail: 'answered 200, but the health answer does not say ok' };
      if (data.db === false) return { ...target, state: 'fail', ms, detail: 'answered 200, but the office database did not answer' };
      return { ...target, state: 'ok', ms, detail: `answered 200 in ${ms} ms, and the office says ok (${String(data.storage || 'store').slice(0, 20)})` };
    }
    /* The status answer holds four checks and one line from the owner. The watch
       only fails it when the office or the record of changes is not fine: a stale
       backup is worth a look, not a reason to email at night. */
    const data = await jsonOf(res);
    if (!data || data.ok !== true) return { ...target, state: 'fail', ms, detail: 'answered 200, but the status answer could not be read' };
    const checks = Array.isArray(data.checks) ? data.checks : [];
    const keys = checks.map((c) => (c && c.key) || '').join(',');
    if (checks.length !== 4 || keys !== 'office,save,backup,trail') return { ...target, state: 'fail', ms, detail: `answered 200, but the status answer holds ${checks.length} checks` };
    const office = checks.find((c) => c.key === 'office');
    const trail = checks.find((c) => c.key === 'trail');
    if (!office || office.state !== 'ok') return { ...target, state: 'fail', ms, detail: `answered 200, but the office check reads ${office ? office.state : 'missing'}` };
    if (!trail || trail.state === 'fail') return { ...target, state: 'fail', ms, detail: `answered 200, but the record of changes is not whole: ${trail ? trail.detail : 'missing'}` };
    if (data.state === 'fault') return { ...target, state: 'ok', ms, detail: `answered 200 in ${ms} ms; the owner has set the line: ${String(data.note || 'a fault is being fixed').slice(0, 80)}` };
    return { ...target, state: 'ok', ms, detail: `answered 200 in ${ms} ms, with all four checks listed${data.state === 'warn' ? ' (worth a look)' : ''}` };
  } catch (err) {
    return { ...target, state: 'fail', ms: Date.now() - started, detail: String(err && err.message ? err.message : err).slice(0, 120) };
  }
}

async function pass(label) {
  const out = [];
  for (const target of TARGETS) out.push(await ask(target));
  for (const row of out) console.log(`${label} · ${row.label}: ${row.state.toUpperCase()} — ${row.detail}`);
  return out;
}

const report = async (payload) => {
  if (!REPORT) {
    console.log('report: not sent (WATCH_REPORT=0)');
    return false;
  }
  try {
    const res = await fetch(`${BASE}api/watch/report`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cache-control': 'no-cache' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REPORT_TIMEOUT_MS),
    });
    console.log(res.ok ? 'report: sent to the office' : `report: the office answered ${res.status}`);
    return res.ok;
  } catch {
    console.log('report: could not reach the office (that is the fault)');
    return false;
  }
};

const rowOut = (row) => ({ key: row.key, label: row.label, state: row.state, detail: row.detail, ms: row.ms });

const first = await pass('pass 1');
if (first.every((row) => row.state !== 'fail')) {
  console.log(`the watch is quiet: ${BASE}`);
  await report({ ok: true, blip: false, passes: 1, checks: first.map(rowOut) });
  process.exit(0);
}
console.log(`one failure is a blip. Asking again in ${Math.round(GAP_MS / 1000)} s.`);
await new Promise((resolve) => setTimeout(resolve, GAP_MS));
const second = await pass('pass 2');

const faults = second.filter((row) => row.state === 'fail');
if (!faults.length) {
  console.log('the second pass is fine: a blip, not a fault. No email.');
  await report({ ok: true, blip: true, passes: 2, checks: second.map(rowOut) });
  process.exit(0);
}
console.error(`FAULT at ${BASE}`);
for (const row of faults) console.error(`  ${row.label}: ${row.detail}`);
console.error('Two passes in a row failed. Set the status page to "A fault is being fixed", then follow the incident plan.');
await report({ ok: false, blip: false, passes: 2, checks: second.map(rowOut) });
process.exit(1);
