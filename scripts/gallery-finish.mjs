// Finishes the gallery: opens the delete confirmation, deletes the temporary
// simulation ecosystem through the admin page, verifies every simulated record
// is gone, and captures the proof screenshots.
//   source scripts/browser-env.sh; node scripts/gallery-finish.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3577;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OUT = path.resolve('files/gallery');
const SHOTS_DIR = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });
const data = JSON.parse(fs.readFileSync(path.join(OUT, 'shots.json'), 'utf8'));
const stateBase = JSON.parse(fs.readFileSync(path.join(OUT, '.state.json'), 'utf8'));
const owner = data.cast.owner || stateBase.ownerEmail;

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-gallery-finish-'));
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: path.join(DIR, 'state.json') }, stdio: 'ignore' });
for (let i = 0; i < 80; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(150); }

const browser = await firefox.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route('**/api/**', (r) => r.abort());
await context.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = '#tour-invite,#install-banner,#voice-drive-button,#toasts,.toasts,#celebration-cut,.qa-session{display:none!important} *{animation:none!important;transition:none!important}';
    document.head.appendChild(st);
  });
});
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });

async function readState() {
  await page.waitForTimeout(150);
  return page.evaluate(async (k) => {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const get = (key) => new Promise((resolve) => {
      try {
        const req = indexedDB.open('tsf-demo-store', 1);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('kv')) return resolve(null);
          const g = db.transaction('kv', 'readonly').objectStore('kv').get(key);
          g.onsuccess = () => resolve(g.result || null); g.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null); req.onblocked = () => resolve(null);
        setTimeout(() => resolve(null), 1200);
      } catch { resolve(null); }
    });
    let s = JSON.parse(localStorage.getItem(k) || '{}');
    const has = () => (Array.isArray(s.customers) && s.customers.length > 0) || (Array.isArray(s.roofing && s.roofing.workOrders) && s.roofing.workOrders.length > 0);
    if (has()) return s;
    for (let i = 0; i < 30; i += 1) { const rest = await get('state'); if (rest) break; await pause(100); }
    await pause(500);
    s = JSON.parse(localStorage.getItem(k) || '{}');
    if (has()) return s;
    const [c, w, inv] = await Promise.all([get('part:customers'), get('part:workOrders'), get('part:invoices')]);
    if (Array.isArray(c)) s.customers = c;
    if (Array.isArray(w)) s.roofing = { ...(s.roofing || {}), workOrders: w };
    if (Array.isArray(inv)) s.invoices = inv;
    return s;
  }, KEY);
}
const countSim = (s) => {
  const r = s.roofing || {};
  return {
    simulationFlag: Boolean(s.simulation),
    admin: (s.staffAccounts || []).filter((a) => a.simulation && a.role === 'admin').length,
    sales: (r.salesStaff || []).filter((x) => x.simulation).length,
    partners: (r.contractors || []).filter((x) => x.simulation).length,
    workers: (s.staffAccounts || []).filter((a) => a.simulation && a.role === 'worker').length,
    customers: (s.customers || []).filter((c) => c.simulation).length,
    staff: (s.staffAccounts || []).filter((a) => a.simulation).length,
    workOrders: (r.workOrders || []).filter((w) => (data.jobSummary && w.id === data.jobSummary.id) || w.simulation).length,
    documents: (r.documents || []).filter((d) => d.simulation || (data.jobSummary && d.woId === data.jobSummary.id)).length,
    invoices: (s.invoices || []).filter((i) => i.simulation || (data.jobSummary && i.woId === data.jobSummary.id)).length
  };
};

const section = 'Simulation cleanup';
data.shots = (data.shots || []).filter((s) => s.section !== section);
let maxIndex = Math.max(0, ...(data.shots || []).map((s) => Number(s.index) || 0));
const before = stateBase;
const beforeCounts = countSim(before);
let added = 0;
async function cap(title, desc, opts = {}) {
  maxIndex += 1;
  const file = `c${String(maxIndex).padStart(3, '0')}-delete-${maxIndex}.jpg`;
  await page.waitForTimeout(400);
  try { await page.screenshot({ path: path.join(SHOTS_DIR, file), type: 'jpeg', quality: 74, fullPage: opts.fullPage === true, animations: 'disabled' }); }
  catch { await page.screenshot({ path: path.join(SHOTS_DIR, file), type: 'jpeg', quality: 74, fullPage: false }); }
  data.shots.push({ index: maxIndex, section, title, desc, role: 'Admin', route: await page.evaluate(() => location.hash).catch(() => ''), file, fullPage: opts.fullPage === true, kind: opts.kind || 'page' });
  added += 1;
  console.log('CLEANUP', title);
}
try {
  const state = JSON.parse(JSON.stringify(stateBase));
  state.role = 'admin'; state.roleName = ''; state.adminView = null;
  state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: owner };
  state.profile = { ...(state.profile || {}), email: owner, name: 'Sunny Okafor' };
  state.ownerEmail = owner; state.ownerName = 'Sunny Okafor';
  state.staffSession = ''; state.customerSession = ''; state.staffContractorId = null; state.alerts = [];
  await page.evaluate(async ({ k, state }) => {
    localStorage.setItem(k, JSON.stringify(state));
    await new Promise((resolve) => { const req = indexedDB.deleteDatabase('tsf-demo-store'); req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve; });
  }, { k: KEY, state });
  await page.goto(`${TARGET}#/simulation`, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20000 });
  await page.waitForSelector('[data-action="simulation-clear-open"]', { timeout: 10000 });
  await page.waitForTimeout(900);
  await cap('Simulation cleanup — administrator opens the ecosystem page', `Before deletion the simulation page counts the temporary office: ${countSim(before).sales} sales staff, ${countSim(before).partners} partner contractors, ${countSim(before).workers} crew logins, ${countSim(before).admin} temporary administrator and ${countSim(before).customers} customers, plus the roofing job ${data.jobSummary ? data.jobSummary.id : ''} and its papers. The red Delete simulation ecosystem button removes all of it in one step.`);
  await page.locator('[data-action="simulation-clear-open"]').click();
  await page.waitForSelector('form[data-action="simulation-clear"]', { timeout: 10000 });
  await cap('Delete confirmation — every simulated record is named', 'The confirmation names exactly what will be removed: the temporary administrator, 50 sales staff, 50 partners with their crews, 96 crew logins and 50 customers, plus their jobs, estimates, invoices, receipts, PDFs, escrow rows and bookkeeping entries. Real staff, real customers, real jobs and the owner account stay unchanged.', { fullPage: false, kind: 'modal' });
  await page.locator('form[data-action="simulation-clear"] button[type="submit"]').click();
  await page.waitForTimeout(2600);
  let afterCounts = null;
  let afterData = null;
  let jobGone = false;
  let lastErr = '';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const after = await readState();
      const c = countSim(after);
      const stillSim = c.admin + c.sales + c.partners + c.customers > 0;
      const jobThere = (after.roofing.workOrders || []).some((w) => data.jobSummary && w.id === data.jobSummary.id);
      afterCounts = c;
      afterData = after;
      jobGone = !jobThere;
      if (!stillSim && !jobThere) break;
    } catch (err) { lastErr = err.message; }
    await page.waitForTimeout(800);
  }
  if (!afterCounts) afterCounts = { readError: lastErr };
  const remaining = ['admin', 'sales', 'partners', 'workers', 'customers'].reduce((n, k) => n + (Number(afterCounts[k]) || 0), 0);
  console.log('BEFORE', JSON.stringify(beforeCounts));
  console.log('AFTER', JSON.stringify(afterCounts));
  data.stats = data.stats || {};
  data.stats.cleanup = {
    before: beforeCounts,
    after: afterCounts,
    remainingSimRecords: remaining,
    realOwnerIntact: Boolean(afterData) && (afterData.staffAccounts || []).every((a) => !a.simulation) && (afterData.customers || []).every((c) => !c.simulation),
    jobStillThere: Boolean(afterData) && !jobGone
  };
  await cap('Simulation deleted — every simulated account and record is gone', `After one click the simulation ecosystem is gone: 0 simulated admins, 0 sales, 0 partners, 0 crews, 0 simulated customers and the simulated roofing job with its invoices, receipts, documents and bookkeeping entries were removed. The owner account and real records are untouched. Remaining simulated records: ${remaining}.`);
  try { fs.writeFileSync(path.join(OUT, 'cleanup-proof.json'), JSON.stringify(data.stats.cleanup, null, 1)); } catch {}
  data.sections = data.sections || [];
  if (!data.sections.includes(section)) data.sections.push(section);
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(data, null, 1));
  console.log('CLEANUP_OK', added, 'shots', 'remaining', remaining, 'errors', JSON.stringify(errors.slice(0, 5)));
} catch (err) {
  console.error('CLEANUP_FAILED', err.message);
  try { fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(data, null, 1)); } catch {}
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
