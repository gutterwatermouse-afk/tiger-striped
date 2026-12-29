// Engine test for partner books: plan gate, fresh per-partner books, journal
// validation, isolation from other partners and from Tiger Striped accounting.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';

const PORT = 3198;
const DIR = `/tmp/partner-books-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });
const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: 'owner@test.local', TSF_OWNER_PASSWORD: 'TestOwnerPass123!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => { try { srv.kill('SIGTERM'); } catch {} try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);
const BASE = `http://127.0.0.1:${PORT}/api`;
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${BASE}/health`)).ok) break; } catch {} await sleep(250); }

const jars = {};
const call = async (who, path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (who && jars[who]) headers.cookie = jars[who];
  const res = await fetch(BASE + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  if (who && set.length) jars[who] = set.map((c) => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};
const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };

const month = new Date().toISOString().slice(0, 7);
const today = new Date().toISOString().slice(0, 10);
const partner = (id, company, extra = {}) => ({
  id, name: company, company, email: `${id.toLowerCase()}@partner.test`, city: 'Calgary', crew: 3,
  rating: 4.8, reviews: 0, jobsDone: 0, bundlesDay: 0, bundlesWeek: 0, bundlesMonth: 0, revenueMonth: 0,
  onTime: 100, safety: 'A', bidFeesPaid: 0, walletBalance: 0, walletTxns: [], joined: today,
  subscription: 'active', seatPaidMonth: month, ...extra,
});
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'zero-epoch', ownerEmail: 'owner@test.local', ownerName: 'Owner',
  security: { requireTwoFactor: false },
  customers: [{ id: 'CUS-SECRET', name: 'Tiger Only Customer', email: 'secret@customer.test', address: '9 Secret St', city: 'Calgary' }],
  staffAccounts: [
    { email: 'crew@partner.test', role: 'contractor', refId: 'C-CREW', name: 'Crew Partner' },
    { email: 'multi@partner.test', role: 'contractor', refId: 'C-MULTI', name: 'Multi Partner' },
    { email: 'solo@partner.test', role: 'contractor', refId: 'C-SOLO', name: 'Solo Partner' },
    { email: 'late@partner.test', role: 'contractor', refId: 'C-LATE', name: 'Late Partner' },
    { email: 'cancel@partner.test', role: 'contractor', refId: 'C-CANCEL', name: 'Cancel Partner' },
    { email: 'worker@partner.test', role: 'worker', refId: 'C-CREW', name: 'Crew Worker' },
  ],
  invoices: [{ id: 'INV-SECRET', woId: 'WO-1', amount: 4242, total: 4454.1, customer: 'Tiger Only Customer' }],
  escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  payroll: { employees: [{ name: 'Tiger Payroll Secret' }], runs: [{ id: 'RUN-SECRET' }] },
  accounting: { journal: [{ id: 'OFF-JE-1', memo: 'TIGER STRIPED ONLY SECRET', lines: [{ code: '1000', dr: 99999, cr: 0 }] }], expenses: [] },
  store: { funds: 7777, owned: [] },
  alerts: [], audit: [], salesChats: {}, receiptScans: [],
  tigerStore: { items: [], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: { listings: [] }, messenger: { threads: [] }, tradesbook: { posts: [] },
  roofing: {
    contractors: [
      partner('C-CREW', 'Crew Roofing', { plan: 'crew', email: 'crew@partner.test' }),
      partner('C-MULTI', 'Multi Roofing', { plan: 'multi', email: 'multi@partner.test' }),
      partner('C-SOLO', 'Solo Roofing', { plan: 'solo', email: 'solo@partner.test' }),
      partner('C-LATE', 'Late Roofing', { plan: 'crew', subscription: 'past due', seatPaidMonth: '', email: 'late@partner.test', joined: '2020-01-01' }),
      partner('C-CANCEL', 'Cancel Roofing', { plan: 'crew', subscription: 'cancelled', email: 'cancel@partner.test' }),
    ],
    salesStaff: [],
    workOrders: [{ id: 'WO-1', address: '1 Main St', city: 'Calgary', customer: 'Tiger Only Customer', estimate: 10000, status: 'awarded', auction: { status: 'closed', winnerId: 'C-CREW', bids: [] } }],
    documents: [], dailyProgress: [], safetySignoffs: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [],
    quotes: [], estimates: [], quoteRequests: [], subscriptions: { perSeat: 400, mrr: 1200, seatPayments: [] },
    bidFee: 8.5, feeTiers: [], weatherCity: 'Calgary',
  },
};

let r = await call('owner', '/login', { body: { email: 'owner@test.local', password: 'TestOwnerPass123!' } });
check('owner login', r.status === 200 && r.data?.person?.role === 'admin', `${r.status}`);
r = await call('owner', '/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
check('owner seeds workspace', r.status === 200 && r.data.ok, `${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);

for (const [email, name, role] of [
  ['crew@partner.test', 'Crew Partner', 'contractor'],
  ['multi@partner.test', 'Multi Partner', 'contractor'],
  ['solo@partner.test', 'Solo Partner', 'contractor'],
  ['late@partner.test', 'Late Partner', 'contractor'],
  ['cancel@partner.test', 'Cancel Partner', 'contractor'],
  ['worker@partner.test', 'Crew Worker', 'worker'],
]) {
  r = await call('owner', '/team/password', { body: { email, name, password: 'PartnerPass123!', role } });
  if (r.status !== 200) check(`create ${email}`, false, `${r.status} ${r.data?.error || ''}`);
  r = await call(email, '/login', { body: { email, password: 'PartnerPass123!' } });
  if (r.status !== 200) check(`login ${email}`, false, `${r.status} ${r.data?.error || ''}`);
}
check('six accounts created and signed in', Object.keys(jars).length >= 7, `jars=${Object.keys(jars).length}`);

/* Partner state must never include Tiger Striped accounting or partnerBooks. */
r = await call('crew@partner.test', '/state');
const crewState = r.data?.data || {};
const crewStateText = JSON.stringify(crewState);
check('crew state hides Tiger Striped accounting', r.status === 200 && crewState.accounting && Object.keys(crewState.accounting).length === 0, JSON.stringify(crewState.accounting || {}));
check('crew state hides office invoices, payroll, store and secret trail', Array.isArray(crewState.invoices) && crewState.invoices.length === 0 && (crewState.payroll?.employees || []).length === 0 && Number(crewState.store?.funds || 0) === 0 && !crewStateText.includes('TIGER STRIPED ONLY SECRET') && !crewStateText.includes('Tiger Payroll Secret') && !crewStateText.includes('OFF-JE-1'), `invoices=${crewState.invoices?.length} funds=${crewState.store?.funds}`);
check('crew state carries no partner books', crewState.partnerBooks === undefined && crewState.books === undefined, Object.keys(crewState).filter((k) => /book/i.test(k)).join(','));

/* Crew plan gets a fresh book. */
r = await call('crew@partner.test', '/books/me');
const crewBook = r.data?.book;
check('Crew plan opens partner books', r.status === 200 && r.data.allowed === true && r.data.plan === 'crew', `${r.status} ${r.data?.error || ''}`);
check('fresh book starts empty with zero totals', crewBook && crewBook.journalCount === 0 && crewBook.accounts.length === 15 && crewBook.totals.debit === 0 && crewBook.totals.credit === 0 && crewBook.totals.cash === 0 && crewBook.totals.revenue === 0 && crewBook.totals.expenses === 0, JSON.stringify(crewBook?.totals));
check('fresh book has an empty profit and loss', crewBook && Array.isArray(crewBook.profitAndLoss?.income) && crewBook.profitAndLoss.income.length === 0 && Array.isArray(crewBook.profitAndLoss.expenses) && crewBook.profitAndLoss.expenses.length === 0 && crewBook.profitAndLoss.totalIncome === 0 && crewBook.profitAndLoss.totalExpenses === 0 && crewBook.profitAndLoss.netIncome === 0, JSON.stringify(crewBook?.profitAndLoss));
check('fresh book copies no Tiger Striped data', crewBook && crewBook.bookId === 'PB-C-CREW' && crewBook.company === 'Crew Roofing' && !JSON.stringify(r.data).includes('TIGER STRIPED ONLY SECRET') && !JSON.stringify(r.data).includes('OFF-JE-1') && crewBook.accounts.every((a) => a.debit === 0 && a.credit === 0 && a.balance === 0), crewBook?.bookId);
r = await call('crew@partner.test', '/books/me');
check('opening the book again keeps the same fresh book', r.status === 200 && r.data.book.bookId === crewBook.bookId && r.data.book.journalCount === 0 && r.data.book.rev === 0, `${r.data?.book?.bookId} rev=${r.data?.book?.rev}`);

/* Multi-crew gets its own separate fresh book. */
r = await call('multi@partner.test', '/books/me');
const multiBook = r.data?.book;
check('Multi-crew opens its own separate book', r.status === 200 && r.data.plan === 'multi' && multiBook?.bookId === 'PB-C-MULTI' && multiBook?.partnerId === 'C-MULTI' && multiBook.bookId !== crewBook.bookId && multiBook.journalCount === 0, `${r.status} ${multiBook?.bookId}`);

/* Solo has no partner books. */
r = await call('solo@partner.test', '/books/me');
check('Solo plan denied partner books', r.status === 403 && r.data.code === 'partner_books_plan' && r.data.allowed === false, `${r.status} ${r.data?.code || ''}`);
r = await call('solo@partner.test', '/books/entries');
check('Solo plan denied the entries endpoint', r.status === 403 && r.data.code === 'partner_books_plan', `${r.status}`);
r = await call('solo@partner.test', '/books/entries', { body: { date: today, memo: 'try', lines: [{ code: '1000', debit: 10 }, { code: '4000', credit: 10 }] } });
check('Solo plan cannot post an entry', r.status === 403 && r.data.code === 'partner_books_plan', `${r.status}`);
r = await call('solo@partner.test', '/books/receipts', { body: { receiptId: 'PR-S1', vendor: 'Store', date: today, subtotal: 10, gst: 0.5, total: 10.5, category: 'Materials' } });
check('Solo plan denied the receipt book endpoint', r.status === 403 && r.data.code === 'partner_books_plan', `${r.status} ${r.data?.code || ''}`);

/* Subscription gate and roles. */
r = await call('late@partner.test', '/books/me');
check('past-due plan with ended trial is locked', r.status === 403 && r.data.code === 'partner_books_subscription', `${r.status} ${r.data?.code || ''}`);
r = await call('cancel@partner.test', '/books/me');
check('cancelled subscription is locked', r.status === 403 && r.data.code === 'partner_books_subscription', `${r.status} ${r.data?.code || ''}`);
r = await call('worker@partner.test', '/books/me');
check('crew worker account is denied partner books', r.status === 403 && /partner account/i.test(r.data.error || ''), `${r.status} ${r.data?.error || ''}`);
r = await call('owner', '/books/me');
check('Tiger Striped admin account is denied partner books', r.status === 403 && /partner account/i.test(r.data.error || ''), `${r.status} ${r.data?.error || ''}`);

/* Journal validation. */
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Unbalanced', lines: [{ code: '1000', debit: 100 }, { code: '4000', credit: 90 }] } });
check('unbalanced entry refused', r.status === 400 && r.data.code === 'unbalanced' && r.data.rev === 0, `${r.status} ${r.data?.error || ''}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Bad account', lines: [{ code: '1000', debit: 100 }, { code: '9999', credit: 100 }] } });
check('unknown account refused', r.status === 400 && r.data.code === 'invalid_account', `${r.status}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Both sides', lines: [{ code: '1000', debit: 100, credit: 100 }, { code: '4000', credit: 100 }] } });
check('line with debit and credit refused', r.status === 400 && r.data.code === 'line_side', `${r.status}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: 'not-a-date', memo: 'x', lines: [{ code: '1000', debit: 100 }, { code: '4000', credit: 100 }] } });
check('invalid date refused', r.status === 400 && r.data.code === 'invalid_date', `${r.status}`);

/* Get current revision then post a clean set of entries. */
r = await call('crew@partner.test', '/books/me');
let rev = r.data.book.rev;
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Owner investment', baseRev: rev, lines: [{ code: '1000', debit: 5000 }, { code: '3000', credit: 5000 }] } });
check('balanced entry posts', r.status === 201 && r.data.entry?.id?.startsWith('JE-') && r.data.rev === rev + 1, `${r.status} ${r.data?.entry?.id || r.data?.error || ''}`);
rev = r.data.rev;
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Stale copy', baseRev: rev - 1, lines: [{ code: '1000', debit: 10 }, { code: '4000', credit: 10 }] } });
check('stale revision refused', r.status === 409 && r.data.code === 'conflict', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Invoice paid', baseRev: rev, lines: [{ code: '1000', debit: 1050 }, { code: '4000', credit: 1000 }, { code: '2100', credit: 50 }] } });
check('multi-line balanced entry posts', r.status === 201 && r.data.rev === rev + 1, `${r.status} ${r.data?.error || ''}`);
rev = r.data.rev;
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Fuel', baseRev: rev, lines: [{ code: '6000', debit: 100 }, { code: '1000', credit: 100 }] } });
check('expense entry posts', r.status === 201 && r.data.rev === rev + 1, `${r.status} ${r.data?.error || ''}`);
rev = r.data.rev;

/* Ledger totals and isolation. */
r = await call('crew@partner.test', '/books/me');
const totals = r.data.book?.totals || {};
check('book totals and GST track the posted entries', r.status === 200 && r.data.book.rev === rev && totals.cash === 5950 && totals.revenue === 1000 && totals.expenses === 100 && totals.netIncome === 900 && totals.gstCollected === 50 && totals.gstNet === 50 && totals.balanced === true, JSON.stringify(totals));
const crewPnl = r.data.book?.profitAndLoss || {};
check('profit and loss lists income and expenses by account', r.status === 200 && crewPnl.income?.length === 1 && crewPnl.income[0].code === '4000' && crewPnl.income[0].name === 'Sales revenue' && crewPnl.income[0].amount === 1000 && crewPnl.expenses?.length === 1 && crewPnl.expenses[0].code === '6000' && crewPnl.expenses[0].name === 'Fuel' && crewPnl.expenses[0].amount === 100 && crewPnl.totalIncome === 1000 && crewPnl.totalExpenses === 100 && crewPnl.netIncome === 900 && [...(crewPnl.income || []), ...(crewPnl.expenses || [])].every((a) => !['1000', '2100'].includes(a.code)), JSON.stringify(crewPnl));
r = await call('crew@partner.test', '/books/entries');
const crewEntries = r.data?.entries || [];
check('journal lists newest entries with server fields', r.status === 200 && crewEntries.length === r.data.total && crewEntries.length >= 3 && crewEntries.every((e) => e.bookId === 'PB-C-CREW' && e.createdBy === 'crew@partner.test' && Array.isArray(e.lines) && e.debit === e.credit), `count=${crewEntries.length}`);
r = await call('crew@partner.test', '/books/accounts');
check('accounts endpoint returns balances', r.status === 200 && r.data.accounts.find((a) => a.code === '1000')?.balance === 5950 && r.data.accounts.find((a) => a.code === '4000')?.balance === 1000 && r.data.accounts.find((a) => a.code === '6000')?.balance === 100, `${r.status}`);
r = await call('multi@partner.test', '/books/entries');
check('Multi-crew book stays empty and separate', r.status === 200 && r.data.total === 0 && r.data.bookId === 'PB-C-MULTI', `total=${r.data?.total}`);
r = await call('multi@partner.test', '/books/me');
check('Multi-crew totals stay zero after Crew posts', r.status === 200 && r.data.book.totals.debit === 0 && r.data.book.journalCount === 0, JSON.stringify(r.data?.book?.totals));
r = await call('crew@partner.test', '/books/entries?partnerId=C-MULTI');
check('client cannot switch partner id in the query', r.status === 200 && r.data.bookId === 'PB-C-CREW' && r.data.entries.every((e) => e.partnerId === 'C-CREW'), r.data.bookId);

/* Solo upgraded to Crew gets a fresh empty book, and a downgraded partner keeps theirs. */
const upgrade = JSON.parse(JSON.stringify(ws));
upgrade.roofing.contractors.find((c) => c.id === 'C-SOLO').plan = 'crew';
upgrade.roofing.contractors.find((c) => c.id === 'C-CREW').plan = 'solo';
r = await call('owner', '/state', { method: 'PUT', body: { data: upgrade, baseRev: 1, partial: false } });
check('owner updates partner plans', r.status === 200 && r.data.ok, `${r.status} ${r.data?.error || ''}`);
r = await call('solo@partner.test', '/books/me');
check('upgraded partner gets fresh book', r.status === 200 && r.data.book.bookId === 'PB-C-SOLO' && r.data.book.journalCount === 0, `${r.status} ${r.data?.book?.bookId || r.data?.error || ''}`);
r = await call('crew@partner.test', '/books/me');
check('downgraded Solo partner loses access', r.status === 403 && r.data.code === 'partner_books_plan', `${r.status} ${r.data?.code || ''}`);
const restore = JSON.parse(JSON.stringify(upgrade));
restore.roofing.contractors.find((c) => c.id === 'C-CREW').plan = 'crew';
r = await call('owner', '/state', { method: 'PUT', body: { data: restore, baseRev: 2, partial: false } });
check('owner restores Crew plan', r.status === 200 && r.data.ok, `${r.status}`);
r = await call('crew@partner.test', '/books/me');
check('reactivated partner keeps the existing book and entries', r.status === 200 && r.data.book.bookId === 'PB-C-CREW' && r.data.book.journalCount >= 3 && r.data.book.rev === rev && r.data.book.totals.cash === 5950, `count=${r.data?.book?.journalCount} cash=${r.data?.book?.totals?.cash}`);

/* Optional 5% GST on a two-line sale. */
r = await call('multi@partner.test', '/books/entries', { body: { date: today, memo: 'GST with three lines', gst: true, lines: [{ code: '1000', debit: 100 }, { code: '4000', credit: 100 }, { code: '2100', credit: 5 }] } });
check('GST option refused on a three-line entry', r.status === 400 && r.data.code === 'gst_lines', `${r.status} ${r.data?.code || ''}`);
r = await call('multi@partner.test', '/books/entries', { body: { date: today, memo: 'GST to GST account', gst: true, lines: [{ code: '1000', debit: 100 }, { code: '2100', credit: 100 }] } });
check('GST option refuses the GST account as the sale account', r.status === 400 && r.data.code === 'gst_account', `${r.status} ${r.data?.code || ''}`);
r = await call('multi@partner.test', '/books/entries', { body: { date: today, memo: 'GST too small', gst: true, lines: [{ code: '1000', debit: 0.01 }, { code: '4000', credit: 0.01 }] } });
check('GST option refuses an amount that rounds GST to zero', r.status === 400 && r.data.code === 'invalid_amount', `${r.status} ${r.data?.code || ''}`);
r = await call('multi@partner.test', '/books/entries', { body: { date: today, memo: 'GST sale', gst: true, baseRev: 0, lines: [{ code: '1000', debit: 200 }, { code: '4000', credit: 200 }] } });
const gstEntry = r.data?.entry;
check('GST sale splits into sale, GST and gross debit', r.status === 201 && r.data.rev === 1 && gstEntry?.lines?.length === 3 && gstEntry.lines[0].code === '1000' && gstEntry.lines[0].debit === 210 && gstEntry.lines[1].code === '4000' && gstEntry.lines[1].credit === 200 && gstEntry.lines[2].code === '2100' && gstEntry.lines[2].credit === 10 && gstEntry.debit === 210 && gstEntry.credit === 210 && gstEntry.gst === 10, JSON.stringify(gstEntry || r.data));
r = await call('multi@partner.test', '/books/entries', { body: { date: today, memo: 'GST rounding', gst: true, baseRev: 1, lines: [{ code: '1100', debit: 19.99 }, { code: '4000', credit: 19.99 }] } });
check('GST rounds to the cent', r.status === 201 && r.data.entry?.lines?.[0]?.debit === 20.99 && r.data.entry?.lines?.[2]?.credit === 1 && r.data.entry?.gst === 1, JSON.stringify(r.data?.entry || r.data));
r = await call('multi@partner.test', '/books/me');
const gstTotals = r.data?.book?.totals || {};
check('GST sale totals show sale revenue, GST collected and gross cash', r.status === 200 && r.data.book.rev === 2 && gstTotals.cash === 210 && gstTotals.receivables === 20.99 && gstTotals.revenue === 219.99 && gstTotals.gstCollected === 11 && gstTotals.gstNet === 11 && gstTotals.balanced === true, JSON.stringify(gstTotals));
const multiPnl = r.data.book?.profitAndLoss || {};
check('profit and loss keeps taxes out of income and lists revenue after a GST sale', r.status === 200 && multiPnl.income?.length === 1 && multiPnl.income[0].code === '4000' && multiPnl.income[0].amount === 219.99 && (multiPnl.expenses || []).length === 0 && multiPnl.totalIncome === 219.99 && multiPnl.totalExpenses === 0 && multiPnl.netIncome === 219.99, JSON.stringify(multiPnl));

/* A receipt filed by a partner posts once to the partner book, apart from Tiger Striped's books. */
r = await call('late@partner.test', '/books/receipts', { body: { receiptId: 'PR-L1', vendor: 'Store', date: today, subtotal: 10, gst: 0.5, total: 10.5, category: 'Materials' } });
check('past-due partner cannot file a receipt in a partner book', r.status === 403 && r.data.code === 'partner_books_subscription', `${r.status} ${r.data?.code || ''}`);
r = await call('owner', '/books/receipts', { body: { receiptId: 'PR-O1', vendor: 'Store', date: today, subtotal: 10, gst: 0.5, total: 10.5, category: 'Materials' } });
check('office account cannot file a receipt in a partner book', r.status === 403, `${r.status}`);
r = await call('crew@partner.test', '/books/receipts', { body: { receiptId: 'PR-CREW-1', vendor: 'Roofmart', date: today, subtotal: 100, gst: 5, total: 105, category: 'Materials', jobId: 'WO-1' } });
const receiptEntry = r.data?.entry;
check('partner receipt posts to the partner book as its own entry', r.status === 201 && r.data.rev === rev + 1 && receiptEntry?.source === 'receipt' && receiptEntry.receiptId === 'PR-CREW-1' && receiptEntry.vendor === 'Roofmart' && receiptEntry.category === 'Materials' && receiptEntry.ref === 'PR-CREW-1' && receiptEntry.lines?.length === 3 && receiptEntry.lines[0].code === '5000' && receiptEntry.lines[0].debit === 100 && receiptEntry.lines[1].code === '1200' && receiptEntry.lines[1].debit === 5 && receiptEntry.lines[2].code === '1000' && receiptEntry.lines[2].credit === 105 && receiptEntry.debit === 105 && receiptEntry.credit === 105 && /Roofmart/.test(receiptEntry.memo), JSON.stringify(receiptEntry || r.data));
if (r.status === 201) rev = r.data.rev;
r = await call('crew@partner.test', '/books/receipts', { body: { receiptId: 'PR-CREW-1', vendor: 'Roofmart', date: today, subtotal: 100, gst: 5, total: 105, category: 'Materials', jobId: 'WO-1' } });
check('the same receipt posts to the partner book once', r.status === 200 && r.data.duplicate === true && r.data.rev === rev && r.data.entry?.id === receiptEntry?.id, `${r.status} dup=${r.data?.duplicate} rev=${r.data?.rev}`);
r = await call('crew@partner.test', '/books/receipts', { body: { receiptId: 'PR-CREW-2', vendor: 'Fuel Stop', date: today, subtotal: 50, gst: 2.5, total: 60, category: 'Fuel' } });
check('partner receipt with a total that does not add up is refused', r.status === 400 && r.data.code === 'receipt_total', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/receipts', { body: { receiptId: 'PR-CREW-3', vendor: 'Fuel Stop', date: today, subtotal: 50, gst: 2.5, total: 52.5, category: 'Fuel' } });
check('partner receipt posts by category with its GST input credit', r.status === 201 && r.data.entry?.lines?.some((l) => l.code === '6000' && l.debit === 50) && r.data.entry?.lines?.some((l) => l.code === '1200' && l.debit === 2.5) && r.data.entry?.lines?.some((l) => l.code === '1000' && l.credit === 52.5), JSON.stringify(r.data?.entry || r.data));
if (r.status === 201) rev = r.data.rev;
r = await call('crew@partner.test', '/books/me');
const afterReceipt = r.data.book?.totals || {};
const pnlAfterReceipt = r.data.book?.profitAndLoss || {};
check('partner receipts update the partner book totals and profit and loss', r.status === 200 && r.data.book.rev === rev && r.data.book.journalCount === 5 && afterReceipt.cash === 5792.5 && afterReceipt.expenses === 250 && afterReceipt.gstInputTaxCredits === 7.5 && afterReceipt.gstNet === 42.5 && afterReceipt.balanced === true && pnlAfterReceipt.expenses?.length === 2 && pnlAfterReceipt.expenses.some((a) => a.code === '5000' && a.amount === 100) && pnlAfterReceipt.expenses.some((a) => a.code === '6000' && a.amount === 150) && pnlAfterReceipt.totalExpenses === 250 && pnlAfterReceipt.netIncome === 750, JSON.stringify({ totals: afterReceipt, pnl: pnlAfterReceipt }));
const incAfterReceipt = r.data.book?.incomeStatement || {};
check('income statement splits cost of sales from operating expenses', r.status === 200 && incAfterReceipt.revenue?.length === 1 && incAfterReceipt.revenue[0].code === '4000' && incAfterReceipt.revenue[0].amount === 1000 && incAfterReceipt.costOfSales?.length === 1 && incAfterReceipt.costOfSales[0].code === '5000' && incAfterReceipt.costOfSales[0].amount === 100 && incAfterReceipt.totalRevenue === 1000 && incAfterReceipt.totalCostOfSales === 100 && incAfterReceipt.grossProfit === 900 && incAfterReceipt.operatingExpenses?.length === 1 && incAfterReceipt.operatingExpenses[0].code === '6000' && incAfterReceipt.operatingExpenses[0].amount === 150 && incAfterReceipt.totalOperatingExpenses === 150 && incAfterReceipt.netIncome === 750, JSON.stringify(incAfterReceipt));

/* Profit and loss date filter and the balance sheet. */
r = await call('crew@partner.test', '/books/entries', { body: { date: '2025-01-15', memo: 'Older sale', lines: [{ code: '1000', debit: 500 }, { code: '4000', credit: 500 }] } });
check('dated entry posts for the report tests', r.status === 201, `${r.status} ${r.data?.error || ''}`);
if (r.status === 201) rev = r.data.rev;
r = await call('crew@partner.test', '/books/me?from=2025-01-01&to=2025-01-31');
const jan = r.data.book || {};
const janPnl = jan.profitAndLoss || {};
const janBs = jan.balanceSheet || {};
check('profit and loss filters by date range', r.status === 200 && janPnl.from === '2025-01-01' && janPnl.to === '2025-01-31' && janPnl.income?.length === 1 && janPnl.income[0].code === '4000' && janPnl.income[0].amount === 500 && (janPnl.expenses || []).length === 0 && janPnl.totalIncome === 500 && janPnl.totalExpenses === 0 && janPnl.netIncome === 500, JSON.stringify(janPnl));
const janInc = jan.incomeStatement || {};
check('income statement for a range with no costs leaves cost and operating rows out', r.status === 200 && janInc.revenue?.length === 1 && janInc.revenue[0].code === '4000' && janInc.revenue[0].amount === 500 && janInc.costOfSales?.length === 0 && janInc.totalCostOfSales === 0 && janInc.grossProfit === 500 && janInc.operatingExpenses?.length === 0 && janInc.totalOperatingExpenses === 0 && janInc.netIncome === 500 && janInc.from === '2025-01-01' && janInc.to === '2025-01-31', JSON.stringify(janInc));
check('income statement lists only nonzero accounts', r.status === 200 && (jan.incomeStatement?.revenue || []).every((a) => a.amount !== 0) && (jan.incomeStatement?.costOfSales || []).every((a) => a.amount !== 0) && (jan.incomeStatement?.operatingExpenses || []).every((a) => a.amount !== 0) && jan.incomeStatement.revenue.length === 1 && jan.incomeStatement.costOfSales.length + jan.incomeStatement.operatingExpenses.length === 0, JSON.stringify(jan.incomeStatement));
check('balance sheet shows assets, liabilities and equity as of the to date', r.status === 200 && janBs.asOf === '2025-01-31' && janBs.assets?.length === 1 && janBs.assets[0].code === '1000' && janBs.assets[0].amount === 500 && (janBs.liabilities || []).length === 0 && (janBs.equity || []).length === 0 && janBs.earnings === 500 && janBs.totalAssets === 500 && janBs.totalLiabilities === 0 && janBs.totalEquity === 500 && janBs.totalLiabilitiesAndEquity === 500 && janBs.balanced === true, JSON.stringify(janBs));
check('all-time totals stay whole while reports are filtered', r.status === 200 && jan.totals?.revenue === 1500 && jan.totals?.expenses === 250 && jan.totals?.cash === 6292.5, JSON.stringify(jan.totals));
r = await call('crew@partner.test', '/books/me?from=2025-02-01&to=2025-02-28');
check('profit and loss shows nothing for a range with no entries', r.status === 200 && (r.data.book?.profitAndLoss?.income || []).length === 0 && (r.data.book?.profitAndLoss?.expenses || []).length === 0 && r.data.book.profitAndLoss.netIncome === 0, JSON.stringify(r.data.book?.profitAndLoss));
r = await call('crew@partner.test', '/books/me?to=2025-01-31');
const ytd = r.data.book || {};
check('date range with only a to date covers everything up to that day', r.status === 200 && ytd.profitAndLoss?.from === '' && ytd.profitAndLoss?.to === '2025-01-31' && ytd.profitAndLoss.totalIncome === 500 && ytd.balanceSheet?.asOf === '2025-01-31' && ytd.balanceSheet.totalAssets === 500 && ytd.balanceSheet.balanced === true, JSON.stringify({ pnl: ytd.profitAndLoss, bs: ytd.balanceSheet }));
r = await call('crew@partner.test', '/books/me?from=2025-03-01&to=2025-02-01');
check('a date range that runs backwards is refused', r.status === 400 && r.data.code === 'invalid_range', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/me?from=not-a-date');
check('an invalid report date is refused', r.status === 400 && r.data.code === 'invalid_date', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/me');
const allBs = r.data.book?.balanceSheet || {};
check('all-time balance sheet balances across assets, liabilities and equity', r.status === 200 && allBs.asOf === '' && allBs.assets?.length === 2 && allBs.assets.some((a) => a.code === '1000' && a.amount === 6292.5) && allBs.assets.some((a) => a.code === '1200' && a.amount === 7.5) && allBs.liabilities?.length === 1 && allBs.liabilities[0].code === '2100' && allBs.liabilities[0].amount === 50 && allBs.equity?.length === 1 && allBs.equity[0].code === '3000' && allBs.equity[0].amount === 5000 && allBs.earnings === 1250 && allBs.totalAssets === 6300 && allBs.totalLiabilities === 50 && allBs.totalEquity === 6250 && allBs.totalLiabilitiesAndEquity === 6300 && allBs.balanced === true, JSON.stringify(allBs));

/* Trial balance as of the to date. */
const janTb = jan.trialBalance || {};
check('trial balance for January lists cash on the debit side and sales on the credit side', janTb.asOf === '2025-01-31' && janTb.rows?.length === 2 && janTb.rows.some((a) => a.code === '1000' && a.debit === 500 && a.credit === 0) && janTb.rows.some((a) => a.code === '4000' && a.debit === 0 && a.credit === 500) && janTb.totalDebit === 500 && janTb.totalCredit === 500 && janTb.balanced === true, JSON.stringify(janTb));
r = await call('crew@partner.test', '/books/me');
const allTb = r.data.book?.trialBalance || {};
check('all-time trial balance totals match on both sides', r.status === 200 && allTb.asOf === '' && allTb.rows?.length === 7 && allTb.rows.some((a) => a.code === '1000' && a.debit === 6292.5 && a.credit === 0) && allTb.rows.some((a) => a.code === '1200' && a.debit === 7.5) && allTb.rows.some((a) => a.code === '2100' && a.credit === 50) && allTb.rows.some((a) => a.code === '3000' && a.credit === 5000) && allTb.rows.some((a) => a.code === '4000' && a.credit === 1500) && allTb.rows.some((a) => a.code === '5000' && a.debit === 100) && allTb.rows.some((a) => a.code === '6000' && a.debit === 150) && allTb.totalDebit === 6550 && allTb.totalCredit === 6550 && allTb.balanced === true, JSON.stringify(allTb));

/* Tiger Striped office state still has its own books and no partner books. */
r = await call('owner', '/state');
check('office keeps Tiger Striped books and has no partner book map', r.status === 200 && r.data.data.accounting.journal.some((e) => e.id === 'OFF-JE-1') && r.data.data.partnerBooks === undefined && !JSON.stringify(r.data.data).includes('Owner investment') && !JSON.stringify(r.data.data).includes('Roofmart') && !JSON.stringify(r.data.data).includes('PR-CREW-1'), `journal=${r.data.data?.accounting?.journal?.length}`);
r = await call('owner', '/rows?collection=invoices');
check('office rows still work for the owner', r.status === 200 && (r.data.rows || []).some((row) => row?.id === 'INV-SECRET'), `${r.status}`);

/* Tightened partner book checks. */
r = await call('', '/books/me');
check('signed-out caller cannot open partner books', r.status === 401, `${r.status}`);
r = await call('worker@partner.test', '/books/entries');
check('crew worker cannot read journal entries', r.status === 403, `${r.status}`);
r = await call('crew@partner.test', '/books/me');
const tightRev = r.data?.book?.rev;
const tightCount = r.data?.book?.journalCount;
check('tightened checks start from the known crew book', r.status === 200 && tightRev === 6 && tightCount === 6 && r.data.book.bookId === 'PB-C-CREW', `rev=${tightRev} count=${tightCount}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Stale revision', baseRev: 0, lines: [{ code: '1000', debit: 10 }, { code: '4000', credit: 10 }] } });
check('stale baseRev is refused as a conflict with the current revision', r.status === 409 && r.data.code === 'conflict' && r.data.rev === 6, `${r.status} ${r.data?.code} rev=${r.data?.rev}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: '', lines: [{ code: '1000', debit: 10 }, { code: '4000', credit: 10 }] } });
check('journal entry without a memo is refused', r.status === 400 && r.data.code === 'memo_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Zero', lines: [{ code: '1000', debit: 0 }, { code: '4000', credit: 0 }] } });
check('journal entry with zero amounts is refused on the line side', r.status === 400 && r.data.code === 'line_side', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Same account', lines: [{ code: '1000', debit: 10 }, { code: '1000', credit: 10 }] } });
check('journal entry using the same account twice is refused', r.status === 400 && r.data.code === 'same_account', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/entries', { body: { date: today, memo: 'Negative', lines: [{ code: '1000', debit: -10 }, { code: '4000', credit: -10 }] } });
check('journal entry with negative amounts is refused', r.status === 400 && r.data.code === 'invalid_amount', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/entries?limit=2&offset=1');
const pageEntries = r.data?.entries || [];
check('journal entries page newest first with total count', r.status === 200 && r.data.total === 6 && pageEntries.length === 2 && pageEntries[0].id === 'JE-000005' && pageEntries[1].id === 'JE-000004' && pageEntries.every((e) => e.bookId === 'PB-C-CREW'), JSON.stringify({ total: r.data?.total, ids: pageEntries.map((e) => e.id) }));
r = await call('crew@partner.test', '/books/accounts');
check('accounts endpoint lists the full partner chart without office accounts', r.status === 200 && r.data.accounts?.length === 15 && r.data.accounts.some((a) => a.code === '1000' && a.balance === 6292.5) && r.data.accounts.some((a) => a.code === '4000' && a.balance === 1500) && !r.data.accounts.some((a) => a.code === '4180' || a.code === '4100') && r.data.totals.balanced === true, `accounts=${r.data?.accounts?.length}`);
r = await call('multi@partner.test', '/books/entries?partnerId=C-CREW');
const multiEntries = r.data?.entries || [];
check('multi partner cannot read crew entries through a partnerId query', r.status === 200 && r.data.total === 2 && multiEntries.every((e) => e.bookId === 'PB-C-MULTI') && !JSON.stringify(multiEntries).includes('Owner investment'), `total=${r.data?.total}`);
r = await call('crew@partner.test', '/books/receipts', { body: { receiptId: 'PR-CREW-GST', vendor: 'Roofmart', date: today, subtotal: 100, gst: 10, total: 110, category: 'Materials' } });
check('partner receipt with GST above the book rate is refused', r.status === 400 && r.data.code === 'receipt_gst', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/receipts', { body: { vendor: 'Roofmart', date: today, subtotal: 10, gst: 0.5, total: 10.5, category: 'Materials' } });
check('partner receipt without an id is refused', r.status === 400 && r.data.code === 'receipt_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/receipts', { body: { receiptId: 'PR-CREW-NOVENDOR', date: today, subtotal: 10, gst: 0.5, total: 10.5, category: 'Materials' } });
check('partner receipt without a vendor is refused', r.status === 400 && r.data.code === 'vendor_required', `${r.status} ${r.data?.code || ''}`);
r = await call('crew@partner.test', '/books/me');
check('refused entries and receipts leave the crew book unchanged', r.status === 200 && r.data.book.rev === 6 && r.data.book.journalCount === 6 && r.data.book.totals.cash === 6292.5 && r.data.book.totals.balanced === true, `rev=${r.data?.book?.rev} count=${r.data?.book?.journalCount}`);

stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
