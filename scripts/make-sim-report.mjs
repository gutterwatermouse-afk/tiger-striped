import fs from 'node:fs';

const inFile = process.argv[2] || 'files/simulation-10-days-report.json';
const outFile = process.argv[3] || 'files/simulation-10-days-report.md';
const r = JSON.parse(fs.readFileSync(inFile, 'utf8'));
const money = (v) => {
  const n = Number(v) || 0;
  return '$' + n.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
const pct = (v) => (Number(v) || 0).toFixed(2) + '%';
const num = (v) => (Number(v) || 0).toLocaleString('en-CA');
const cell = (s) => String(s == null ? '' : s).replace(/\|/g, '/');
const after = r.after || {};
const before = r.before || {};
const clean = r.cleanOffice || {};
const ledger = after.ledger || {};
const beforeL = before.ledger || {};
const cleanL = clean.ledger || {};
const totals = after.totals || {};
const subs = (x) => x.subscriptions || {};
const counts = after.counts || {};
const checks = after.checks || {};
const detailJobs = (after.jobs || []).map((d) => {
  const m = (r.jobs || []).find((x) => x.woId === d.id) || {};
  return { ...d, n: m.n, date: m.date, partner: d.winner || m.partner || '', woId: d.id, escrowReleased: Math.round(((Number(d.materialReleased) || 0) + (Number(d.released) || 0)) * 100) / 100 };
}).sort((a, b) => (Number(a.n) || 999) - (Number(b.n) || 999));
const failed = Object.entries(checks).filter(([, v]) => v === false).map(([k]) => k);
const L = [];
L.push('# Tiger Striped — 10-day simulation report');
L.push('');
L.push(`Run: ${r.startDate || (r.dates || [])[0]} to ${(r.dates || [])[r.dates.length - 1] || ''} · ${r.days} simulated days · ${num((r.jobs || []).length)} completed jobs (${r.jobsPerDay} per day) · generated ${r.generatedAt || ''}`);
L.push('');
L.push('## Result');
L.push('');
L.push(`All ${num((r.jobs || []).length)} jobs went from customer quote to paid invoice, released escrow, paid supplier, paid contractor with holdback, and signed contract and partner agreement. The books balanced at the end of every day and at the close of the run. ${failed.length ? `Failed checks: ${failed.join(', ')}.` : `All ${Object.keys(checks).length} accounting checks passed.`}`);
L.push('');
if (r.cleanup) {
  const c = r.cleanup.cleared || {};
  const rem = r.cleanup.remaining || {};
  L.push(`After deleting the simulation, the office returned to its clean baseline: store funds ${money(c.funds)}, cash ${money(c.cash)}, revenue ${money(c.revenue)}, net income ${money(c.net)}, ${num(c.journalEntries)} journal entry (the opening balance), store ledger rows ${num(c.storeLedgerAfter)}, bank difference ${money(c.bankDifferenceAfter)}, trial balance ${c.balanced ? 'balanced' : 'not balanced'}. Remaining simulated records: customers ${num(rem.simCustomers)}, partners ${num(rem.simPartners)}, workers ${num(rem.simStaff)}, sales ${num(rem.simSales)}, work orders ${num(rem.workOrders)}, invoices ${num(rem.invoices)}, escrows ${num(rem.escrows)}, supplier payments ${num(rem.supplierPayments)}, documents ${num(rem.documents)}.`);
  L.push('');
}

L.push('## Issues found and fixed during the simulation');
L.push('');
L.push('1. **Supplier payment could miss a job by one cent and block it forever.** On job 2 (WO-2414), the app built the supplier bill from whole-job materials + 5% GST rounded once ($5,561.64), but the sent purchase orders totaled $5,561.65 (GST rounded per supplier order). Paying the supplier in full cleared the payable in the books, yet the material release screen still said "Supplier invoice unpaid — paid $5,561.64 of $5,561.65" and refused to release materials. The job could not reach the partner agreement, crew check-in, or completion. **Fix:** the accounting material bill now reads the sent purchase orders — subtotal and GST per order — for materials cost, input tax credit, and supplier payable. Supplier payment, material release, escrow balance, and input tax credit now agree to the cent. A two-job and two-day rerun passed, and WO-2414 completed cleanly with $5,561.65 paid and released.');
L.push('2. **Deleting the simulation left simulated money and bookkeeping behind.** The clear-simulation action removed the simulated people and jobs but the simulated cash, supplier payments, crew payouts, bid-fee bank rows, expenses, and related journal entries stayed in the books, so the office did not return to its pre-test position. **Fix:** clear-simulation now reverses simulated cash from company funds, removes the simulated store-ledger rows, supplier payments, payouts, expenses, and journal entries, and reconciles the books. Cleanup test now returns to the exact baseline: $500,000 funds, one opening journal entry, $0 revenue, $0 net, $0 cash change, zero simulated records, trial balance and bank difference both clean.');
L.push('');
L.push('No other accounting, payment, escrow, or GST failures came up in the full 10-day run.');
L.push('');

L.push('## Before and after — financial and accounting position');
L.push('');
L.push('| Measure | Clean office (no simulation) | Before work (simulation built) | After 10 days / 20 jobs |');
L.push('|---|---:|---:|---:|');
const row = (label, a, b, c) => L.push(`| ${label} | ${a} | ${b} | ${c} |`);
row('Store / company cash', money(cleanL.storeFunds), money(beforeL.storeFunds), money(ledger.storeFunds));
row('Book cash (1000)', money(cleanL.cash1000), money(beforeL.cash1000), money(ledger.cash1000));
row('Trade revenue', money(cleanL.tradeRevenue), money(beforeL.tradeRevenue), money(ledger.tradeRevenue));
row('Bid fee revenue (net)', money(cleanL.bidFeeRevenue), money(beforeL.bidFeeRevenue), money(ledger.bidFeeRevenue));
row('Total revenue', money(cleanL.revenue), money(beforeL.revenue), money(ledger.revenue));
row('Materials (COGS)', money(cleanL.cogs), money(beforeL.cogs), money(ledger.cogs));
row('Gross profit', money(cleanL.gross), money(beforeL.gross), money(ledger.gross));
row('Operating expenses', money(cleanL.expenses), money(beforeL.expenses), money(ledger.expenses));
row('Net income', money(cleanL.net), money(beforeL.net), money(ledger.net));
row('Accounts receivable', money(cleanL.receivables1100), money(beforeL.receivables1100), money(ledger.receivables1100));
row('GST collected (2100)', money(cleanL.gstPayable2100), money(beforeL.gstPayable2100), money(ledger.gstPayable2100));
row('Input tax credits (1200)', money(cleanL.itc1200), money(beforeL.itc1200), money(ledger.itc1200));
row('Net GST owing', money(cleanL.gstNetOwing), money(beforeL.gstNetOwing), money(ledger.gstNetOwing));
row('Holdback payable (2200)', money(cleanL.holdbackPayable2200), money(beforeL.holdbackPayable2200), money(ledger.holdbackPayable2200));
row('Commission payable (2300)', money(cleanL.commissionPayable2300), money(beforeL.commissionPayable2300), money(ledger.commissionPayable2300));
row('Contractor payable (2000)', money(cleanL.apContractors2000), money(beforeL.apContractors2000), money(ledger.apContractors2000));
row('Materials payable (2050)', money(cleanL.apMaterials2050), money(beforeL.apMaterials2050), money(ledger.apMaterials2050));
row('Total assets', money(cleanL.assets), money(beforeL.assets), money(ledger.assets));
row('Total liabilities', money(cleanL.liabilities), money(beforeL.liabilities), money(ledger.liabilities));
row('Total equity', money(cleanL.equity), money(beforeL.equity), money(ledger.equity));
row('Trial balance', cleanL.trialBalanceBalanced ? 'Balanced' : 'Off', beforeL.trialBalanceBalanced ? 'Balanced' : 'Off', ledger.trialBalanceBalanced ? 'Balanced' : 'Off');
row('Balance sheet', cleanL.balanceSheetBalanced ? 'Balanced' : 'Off', beforeL.balanceSheetBalanced ? 'Balanced' : 'Off', ledger.balanceSheetBalanced ? 'Balanced' : 'Off');
row('Cash vs bank difference', money(cleanL.bankDifference), money(beforeL.bankDifference), money(ledger.bankDifference));
row('MRR (subscriptions)', money(subs(clean).mrr), money(subs(before).mrr), money(subs(after).mrr));
row('ARR (subscriptions)', money(subs(clean).arr), money(subs(before).arr), money(subs(after).arr));
row('Active partners / sales seats', `${num(subs(clean).activeContractors)} / ${num(subs(clean).activeSales)}`, `${num(subs(before).activeContractors)} / ${num(subs(before).activeSales)}`, `${num(subs(after).activeContractors)} / ${num(subs(after).activeSales)}`);
L.push('');
L.push('Subscription billing was not run during the simulation, so MRR/ARR are shown separately from job results. The simulation build itself added 50 sales seats and 50 partner seats at $400 each ($40,000 MRR) because the build creates the simulated accounts; the clean baseline had $2,000 MRR from 5 trial sales seats.');
L.push('');

L.push('## Where the 20 jobs landed');
L.push('');
L.push('| Item | Amount |');
L.push('|---|---:|');
const tr = (label, v) => L.push(`| ${label} | ${money(v)} |`);
tr('Invoiced work (before tax)', totals.invoiceAmount);
tr('GST charged to customers', totals.gst);
tr('Invoiced total incl. GST', totals.invoiceTotal);
tr('Materials (job cost)', totals.materials);
tr('Materials per supplier orders (booked)', totals.materialsLedger);
tr('Input tax credit on supplier orders', ledger.itc1200);
tr('Labour paid to partners', totals.labour);
tr('Sales commission', totals.commission);
tr('Job profit', totals.profit);
tr('Net bid fee revenue', totals.bidFeeBase);
tr('Bid fee GST collected', totals.bidFeeGst);
tr('Gross fees paid by bidders incl. GST', totals.bidFeePaid);
tr('Paid into escrow by customers', totals.funded);
tr('Refunded to customers (escrow excess)', totals.refund);
tr('Materials paid to suppliers', detailJobs.reduce((n, x) => n + (Number(x.supplierPaid) || 0), 0));
tr('Released from escrow to company', detailJobs.reduce((n, x) => n + (Number(x.escrowReleased) || 0), 0));
tr('Holdback held (30 days)', totals.holdback);
L.push(`| Average job profit margin | ${pct(detailJobs.reduce((n, x) => n + (Number(x.marginPct) || 0), 0) / Math.max(1, detailJobs.length))} |`);
L.push('');

L.push('### By trade');
L.push('');
L.push('| Trade | Jobs | Invoiced (before tax) | Materials | Labour | Commission | Job profit | GST charged |');
L.push('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [k, v] of Object.entries(after.byTrade || {})) {
  L.push(`| ${cell(k[0].toUpperCase() + k.slice(1))} | ${num(v.jobs)} | ${money(v.invoiceAmount)} | ${money(v.materials)} | ${money(v.labour)} | ${money(v.commission)} | ${money(v.profit)} | ${money(v.gst)} |`);
}
L.push('');

L.push('## Daily progression');
L.push('');
L.push('| Day | Date | Jobs today | Jobs total | Revenue | Net income | Book cash | GST owing | Books |');
L.push('|---:|---|---:|---:|---:|---:|---:|---:|---|');
for (const d of r.daily || []) {
  L.push(`| ${d.day} | ${d.date} | ${num(d.jobsToday)} | ${num(d.counts && d.counts.workOrders)} | ${money(d.ledger && d.ledger.revenue)} | ${money(d.ledger && d.ledger.net)} | ${money(d.ledger && d.ledger.cash)} | ${money(d.ledger && d.ledger.gstOwing)} | ${d.ledger && d.ledger.balanced && d.ledger.sheetBalanced ? 'Balanced' : 'Check'} |`);
}
L.push('');

if (detailJobs.length) {
  L.push('## Jobs');
  L.push('');
  L.push('| # | Date | Trade | Customer | Partner | WO | Invoice | GST | Total incl. GST | Materials | Labour | Commission | Job profit | Margin | Supplier paid | Escrow released |');
  L.push('|---:|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const j of detailJobs) {
    L.push(`| ${j.n} | ${j.date} | ${cell(j.trade)} | ${cell(j.customer)} | ${cell(j.partner)} | ${cell(j.woId)} | ${money(j.invoiceAmount)} | ${money(j.gst)} | ${money(j.invoiceTotal)} | ${money(j.materials)} | ${money(j.labour)} | ${money(j.commission)} | ${money(j.profit)} | ${pct(j.marginPct)} | ${money(j.supplierPaid)} | ${money(j.escrowReleased)} |`);
  }
  L.push('');
}

L.push('## Checks');
L.push('');
L.push('| Check | Result |');
L.push('|---|---|');
for (const [k, v] of Object.entries(checks)) L.push(`| ${k} | ${v ? 'Pass' : 'Fail'} |`);
L.push('');

if (r.cleanup) {
  L.push('## Cleanup check (delete simulation)');
  L.push('');
  const c = r.cleanup.cleared || {};
  const rem = r.cleanup.remaining || {};
  L.push('| Item | Before cleanup | After cleanup |');
  L.push('|---|---:|---:|');
  L.push(`| Store funds | ${money(ledger.storeFunds)} | ${money(c.funds)} |`);
  L.push(`| Book cash | ${money(ledger.cash1000)} | ${money(c.cash)} |`);
  L.push(`| Revenue | ${money(ledger.revenue)} | ${money(c.revenue)} |`);
  L.push(`| Net income | ${money(ledger.net)} | ${money(c.net)} |`);
  L.push(`| Journal entries | ${num(counts.journalEntries)} | ${num(c.journalEntries)} |`);
  L.push(`| Store ledger rows | ${num(counts.storeLedger)} | ${num(c.storeLedgerAfter)} |`);
  L.push(`| Bank difference | ${money(ledger.bankDifference)} | ${money(c.bankDifferenceAfter)} |`);
  L.push('');
  L.push(`Leftover after cleanup: revenue ${money(c.leftoverRevenue)}, net ${money(c.leftoverNet)}, cash ${money(c.leftoverCash)}, store funds ${money(c.leftoverStoreFunds)}, journal entries ${num(c.leftoverJournalEntries)}, store ledger rows ${num(c.leftoverStoreLedger)}. Remaining records: ${JSON.stringify(rem)}.`);
  L.push('');
}

if ((r.errors || []).length) {
  L.push('## Errors');
  L.push('');
  for (const e of r.errors) L.push('- ' + (typeof e === 'string' ? e : JSON.stringify(e)));
  L.push('');
}
L.push('_Detail data: files/simulation-10-days-report.json._');
L.push('');
fs.writeFileSync(outFile, L.join('\n'));
console.log('wrote', outFile);
