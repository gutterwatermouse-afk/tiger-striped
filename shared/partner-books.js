// Partner books: one fresh, separate bookkeeping book for each partner company
// that is on a plan with books. Tiger Striped's own `workspace.accounting` is
// never exposed here and partner books never appear in the office workspace.
//
// A book lives in the store record under `doc.partnerBooks[partnerId]`, outside
// the office workspace. It starts empty with a contractor chart of accounts.
// The server validates and posts every journal entry.

export const PARTNER_BOOK_PLANS = ['crew', 'multi'];
export const PARTNER_BOOK_PLAN_LABELS = { solo: 'Solo', crew: 'Crew', multi: 'Multi-crew' };
export const PARTNER_BOOKS_TRIAL_DAYS = 14;
export const PARTNER_BOOKS_GST_RATE = 0.05;
/* Which partner expense account each receipt camera category posts to. */
export const PARTNER_RECEIPT_ACCOUNTS = {
  Materials: '5000',
  Fuel: '6000',
  Tools: '6100',
  Office: '6200',
  Software: '6200',
  Licences: '6900',
  Travel: '6900',
  Vehicles: '6900',
  Insurance: '6300',
  'Rent & yard': '6900',
  Other: '6900',
};

export function normalizePartnerPlan(value) {
  const raw = String(value || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (raw === 'multi' || raw === 'multi-crew' || raw === 'multicrew') return 'multi';
  if (raw === 'crew') return 'crew';
  return 'solo';
}

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
const cents = (value) => Math.round((Number(value) || 0) * 100);
const isoMonth = (date = new Date()) => date.toISOString().slice(0, 7);
const trialEnd = (partner) => {
  const start = partner?.trialStartedAt || partner?.joined || partner?.created;
  if (!start) return null;
  const t = new Date(start).getTime();
  return Number.isFinite(t) ? t + PARTNER_BOOKS_TRIAL_DAYS * 864e5 : null;
};

/* The plan and subscription gate. Solo never gets partner books. Crew and
   Multi-crew are allowed while the subscription is active or the 14-day trial
   is running. A cancelled or past-due subscription is locked, and the existing
   book is kept for when the plan is active again. */
export function partnerBooksEntitlement(partner, now = Date.now()) {
  const plan = normalizePartnerPlan(partner?.plan);
  const label = PARTNER_BOOK_PLAN_LABELS[plan] || 'Solo';
  if (!PARTNER_BOOK_PLANS.includes(plan)) {
    return {
      allowed: false,
      entitled: false,
      plan,
      planLabel: label,
      code: 'partner_books_plan',
      error: 'Partner books are included in the Crew and Multi-crew plans. The Solo plan does not include partner books.',
    };
  }
  const status = String(partner?.subscription || 'active').trim().toLowerCase();
  if (status === 'cancelled' || status === 'canceled') {
    return {
      allowed: false,
      entitled: false,
      plan,
      planLabel: label,
      code: 'partner_books_subscription',
      error: 'This partner subscription is cancelled. Ask the office to reactivate it to open partner books.',
    };
  }
  const trial = (() => {
    const end = trialEnd(partner);
    return end !== null && now < end;
  })();
  const active = status === 'active' || status === 'trial' || (!status && true);
  const paidMonth = Boolean(partner?.seatPaidMonth) && String(partner.seatPaidMonth) === isoMonth(new Date(now));
  if (!active && !paidMonth && !trial) {
    return {
      allowed: false,
      entitled: false,
      plan,
      planLabel: label,
      code: 'partner_books_subscription',
      error: 'This partner subscription is not active. Pay the subscription to open partner books again.',
    };
  }
  return {
    allowed: true,
    entitled: true,
    plan,
    planLabel: label,
    code: '',
    error: '',
  };
}

/* A contractor chart of accounts. Nothing comes from Tiger Striped's books. */
export const PARTNER_STARTER_ACCOUNTS = [
  { code: '1000', name: 'Cash', type: 'asset' },
  { code: '1100', name: 'Accounts receivable', type: 'asset' },
  { code: '1200', name: 'GST input tax credits', type: 'asset' },
  { code: '2000', name: 'Accounts payable', type: 'liability' },
  { code: '2100', name: 'GST collected', type: 'liability' },
  { code: '3000', name: 'Owner equity', type: 'equity' },
  { code: '4000', name: 'Sales revenue', type: 'revenue' },
  { code: '5000', name: 'Materials', type: 'expense' },
  { code: '5100', name: 'Labour', type: 'expense' },
  { code: '5200', name: 'Subcontractors', type: 'expense' },
  { code: '6000', name: 'Fuel', type: 'expense' },
  { code: '6100', name: 'Tools and equipment', type: 'expense' },
  { code: '6200', name: 'Office and software', type: 'expense' },
  { code: '6300', name: 'Insurance', type: 'expense' },
  { code: '6900', name: 'Other expenses', type: 'expense' },
];

export function freshPartnerBook(partner, now = new Date()) {
  const at = now.toISOString();
  const partnerId = String(partner.id);
  return {
    version: 1,
    bookId: `PB-${partnerId}`,
    partnerId,
    company: String(partner.company || partner.name || partnerId),
    ownerEmail: String(partner.email || '').toLowerCase(),
    currency: 'CAD',
    gstRate: PARTNER_BOOKS_GST_RATE,
    createdAt: at,
    updatedAt: at,
    updatedBy: String(partner.email || ''),
    accounts: PARTNER_STARTER_ACCOUNTS.map((account) => ({ ...account })),
    journal: [],
    seq: 0,
    rev: 0,
  };
}

const accountBalances = (book) => {
  const totals = new Map((book.accounts || []).map((account) => [String(account.code), { debit: 0, credit: 0 }]));
  for (const entry of book.journal || []) {
    for (const line of entry.lines || []) {
      const key = String(line.code);
      const row = totals.get(key) || { debit: 0, credit: 0 };
      row.debit += cents(line.debit);
      row.credit += cents(line.credit);
      totals.set(key, row);
    }
  }
  return (book.accounts || []).map((account) => {
    const row = totals.get(String(account.code)) || { debit: 0, credit: 0 };
    const debit = round2(row.debit / 100);
    const credit = round2(row.credit / 100);
    const normalDebit = ['asset', 'expense'].includes(account.type);
    const balance = round2(normalDebit ? debit - credit : credit - debit);
    return { ...account, debit, credit, balance };
  });
};

/* Validate a report date range. Both dates are optional; either one on its own
   is allowed. A real date that falls after the other one is refused. */
export function partnerReportRange(fromValue, toValue) {
  const fromRaw = String(fromValue || '').trim();
  const toRaw = String(toValue || '').trim();
  const from = fromRaw ? validDate(fromRaw) : '';
  const to = toRaw ? validDate(toRaw) : '';
  if (fromRaw && !from) return { ok: false, code: 'invalid_date', error: 'Use a real from date in YYYY-MM-DD form.' };
  if (toRaw && !to) return { ok: false, code: 'invalid_date', error: 'Use a real to date in YYYY-MM-DD form.' };
  if (from && to && from > to) return { ok: false, code: 'invalid_range', error: 'The from date must be on or before the to date.' };
  return { ok: true, from, to };
}

/* Debit and credit cents per account for the entries inside the date range.
   An empty from or to leaves that side open. */
const rangeBalances = (book, from = '', to = '') => {
  const totals = new Map();
  for (const entry of book.journal || []) {
    const day = String(entry && entry.date || '');
    if (from && day < from) continue;
    if (to && day > to) continue;
    for (const line of entry.lines || []) {
      const key = String(line.code);
      const row = totals.get(key) || { debit: 0, credit: 0 };
      row.debit += cents(line.debit);
      row.credit += cents(line.credit);
      totals.set(key, row);
    }
  }
  return totals;
};

export function partnerBookSummary(book, opts = {}) {
  const from = validDate(opts.from);
  const to = validDate(opts.to);
  const accounts = accountBalances(book);
  const totalDebit = round2((book.journal || []).reduce((sum, entry) => sum + (entry.lines || []).reduce((n, line) => n + cents(line.debit), 0), 0) / 100);
  const totalCredit = round2((book.journal || []).reduce((sum, entry) => sum + (entry.lines || []).reduce((n, line) => n + cents(line.credit), 0), 0) / 100);
  const balanceOf = (code) => accounts.find((a) => String(a.code) === code)?.balance || 0;
  const revenue = round2(accounts.filter((a) => a.type === 'revenue').reduce((n, a) => n + a.balance, 0));
  const expenses = round2(accounts.filter((a) => a.type === 'expense').reduce((n, a) => n + a.balance, 0));
  const gstCollected = balanceOf('2100');
  const gstInputTaxCredits = balanceOf('1200');
  /* Profit and loss for the chosen dates: income and expense accounts that
     have activity in the range, with their range balances. GST accounts are
     liabilities or assets and do not appear here. Empty dates cover all
     posted entries. */
  const balanceFor = (totals, account) => {
    const row = totals.get(String(account.code)) || { debit: 0, credit: 0 };
    const debit = round2(row.debit / 100);
    const credit = round2(row.credit / 100);
    const normalDebit = ['asset', 'expense'].includes(account.type);
    return { ...account, debit, credit, balance: round2(normalDebit ? debit - credit : credit - debit) };
  };
  const pnlTotals = rangeBalances(book, from, to);
  const pnlAccounts = (book.accounts || []).map((account) => balanceFor(pnlTotals, account));
  const pnlLine = (account) => ({ code: String(account.code), name: account.name, amount: round2(account.balance) });
  /* Only accounts with a nonzero amount for the dates are listed. */
  const hasAmount = (account) => cents(account.balance) !== 0;
  const pnlIncome = pnlAccounts.filter((a) => a.type === 'revenue' && hasAmount(a)).map(pnlLine);
  const pnlExpenses = pnlAccounts.filter((a) => a.type === 'expense' && hasAmount(a)).map(pnlLine);
  const pnlIncomeTotal = round2(pnlAccounts.filter((a) => a.type === 'revenue').reduce((n, a) => n + a.balance, 0));
  const pnlExpenseTotal = round2(pnlAccounts.filter((a) => a.type === 'expense').reduce((n, a) => n + a.balance, 0));
  /* Income statement groups: cost of sales is the 5000 group (materials,
     labour, subcontractors); operating expenses are the 6000 group (fuel,
     tools, office, insurance, other). Gross profit is revenue less cost of
     sales and net income takes the operating expenses off that. */
  const isCostOfSales = (line) => /^5/.test(String(line.code));
  const costOfSales = pnlExpenses.filter(isCostOfSales);
  const operatingExpenses = pnlExpenses.filter((line) => !isCostOfSales(line));
  const totalCostOfSales = round2(costOfSales.reduce((n, a) => n + a.amount, 0));
  const totalOperatingExpenses = round2(operatingExpenses.reduce((n, a) => n + a.amount, 0));
  const grossProfit = round2(pnlIncomeTotal - totalCostOfSales);
  /* Balance sheet as of the to date (all entries when to is blank). Income
     less expenses up to that date is shown as current earnings inside equity. */
  const bsTotals = rangeBalances(book, '', to);
  const bsAccounts = (book.accounts || []).map((account) => balanceFor(bsTotals, account));
  const bsLine = (account) => ({ code: String(account.code), name: account.name, amount: round2(account.balance) });
  const bsAssets = bsAccounts.filter((a) => a.type === 'asset' && hasAmount(a)).map(bsLine);
  const bsLiabilities = bsAccounts.filter((a) => a.type === 'liability' && hasAmount(a)).map(bsLine);
  const bsEquity = bsAccounts.filter((a) => a.type === 'equity' && hasAmount(a)).map(bsLine);
  const bsRevenue = round2(bsAccounts.filter((a) => a.type === 'revenue').reduce((n, a) => n + a.balance, 0));
  const bsExpenses = round2(bsAccounts.filter((a) => a.type === 'expense').reduce((n, a) => n + a.balance, 0));
  const bsEarnings = round2(bsRevenue - bsExpenses);
  const totalAssets = round2(bsAccounts.filter((a) => a.type === 'asset').reduce((n, a) => n + a.balance, 0));
  const totalLiabilities = round2(bsAccounts.filter((a) => a.type === 'liability').reduce((n, a) => n + a.balance, 0));
  const totalEquity = round2(bsAccounts.filter((a) => a.type === 'equity').reduce((n, a) => n + a.balance, 0) + bsEarnings);
  const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquity);
  /* Trial balance as of the to date: every account with a balance gets its net
     amount in the debit or the credit column, and both columns must match. */
  const trialRows = bsAccounts
    .map((a) => {
      const net = cents(a.debit) - cents(a.credit);
      return {
        code: String(a.code),
        name: a.name,
        type: a.type,
        debit: net > 0 ? round2(net / 100) : 0,
        credit: net < 0 ? round2(-net / 100) : 0,
      };
    })
    .filter((r) => cents(r.debit) !== 0 || cents(r.credit) !== 0);
  const trialDebit = round2(trialRows.reduce((n, r) => n + r.debit, 0));
  const trialCredit = round2(trialRows.reduce((n, r) => n + r.credit, 0));
  return {
    version: book.version,
    bookId: book.bookId,
    partnerId: book.partnerId,
    company: book.company,
    currency: book.currency,
    gstRate: book.gstRate,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
    updatedBy: book.updatedBy || '',
    rev: Number(book.rev) || 0,
    journalCount: (book.journal || []).length,
    accounts,
    profitAndLoss: {
      from: from || '',
      to: to || '',
      income: pnlIncome,
      expenses: pnlExpenses,
      totalIncome: pnlIncomeTotal,
      totalExpenses: pnlExpenseTotal,
      netIncome: round2(pnlIncomeTotal - pnlExpenseTotal),
    },
    incomeStatement: {
      from: from || '',
      to: to || '',
      revenue: pnlIncome,
      costOfSales,
      operatingExpenses,
      totalRevenue: pnlIncomeTotal,
      totalCostOfSales,
      grossProfit,
      totalOperatingExpenses,
      netIncome: round2(grossProfit - totalOperatingExpenses),
    },
    balanceSheet: {
      asOf: to || '',
      assets: bsAssets,
      liabilities: bsLiabilities,
      equity: bsEquity,
      earnings: bsEarnings,
      totalAssets,
      totalLiabilities,
      totalEquity,
      totalLiabilitiesAndEquity,
      balanced: cents(totalAssets) === cents(totalLiabilitiesAndEquity),
    },
    trialBalance: {
      asOf: to || '',
      rows: trialRows,
      totalDebit: trialDebit,
      totalCredit: trialCredit,
      balanced: cents(trialDebit) === cents(trialCredit),
    },
    totals: {
      debit: totalDebit,
      credit: totalCredit,
      balanced: cents(totalDebit) === cents(totalCredit),
      revenue,
      expenses,
      netIncome: round2(revenue - expenses),
      cash: balanceOf('1000'),
      receivables: balanceOf('1100'),
      payables: balanceOf('2000'),
      gstCollected,
      gstInputTaxCredits,
      gstNet: round2(gstCollected - gstInputTaxCredits),
    },
  };
}

const validDate = (value) => {
  const text = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return '';
  const d = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== text) return '';
  return text;
};

/* Validate and build one manual journal entry. The caller commits the change
   to the book. Every line must hit one real account, carry one positive side,
   and the whole entry must balance to the cent. */
export function buildPartnerJournalEntry(book, payload, who, now = new Date()) {
  const body = payload && typeof payload === 'object' ? payload : {};
  if (body.baseRev !== undefined && Number(body.baseRev) !== Number(book.rev || 0)) {
    return { ok: false, status: 409, code: 'conflict', error: `This book changed first. Reload the latest copy (revision ${Number(book.rev) || 0}) and send the entry again.`, rev: Number(book.rev) || 0 };
  }
  const rawDate = String(body.date || '').trim();
  const date = rawDate ? validDate(rawDate) : validDate(now.toISOString().slice(0, 10));
  if (!date) return { ok: false, status: 400, code: 'invalid_date', error: 'Use a real date in YYYY-MM-DD form.' };
  const memo = String(body.memo || '').trim().slice(0, 240);
  if (!memo) return { ok: false, status: 400, code: 'memo_required', error: 'Type a short memo for the entry.' };
  const ref = String(body.ref || '').trim().slice(0, 100);
  const addGst = body.gst === true || body.gst === 1 || ['true', '1', 'on', 'yes'].includes(String(body.gst || '').trim().toLowerCase());
  const rawLines = Array.isArray(body.lines) ? body.lines : [];
  if (rawLines.length < 2) return { ok: false, status: 400, code: 'lines_required', error: 'A journal entry needs at least two lines.' };
  if (rawLines.length > 100) return { ok: false, status: 400, code: 'too_many_lines', error: 'A journal entry can have at most 100 lines.' };
  if (addGst && rawLines.length !== 2) return { ok: false, status: 400, code: 'gst_lines', error: 'GST can be added to a simple two-line sale: one debit account and one credit account.' };
  const accounts = new Map((book.accounts || []).map((account) => [String(account.code), account]));
  const lines = [];
  const seenCodes = new Set();
  let debitCents = 0;
  let creditCents = 0;
  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i] && typeof rawLines[i] === 'object' ? rawLines[i] : {};
    const code = String(raw.code || '').trim();
    const account = accounts.get(code);
    if (!account) return { ok: false, status: 400, code: 'invalid_account', error: `Line ${i + 1}: account ${code || '(blank)'} is not on this partner chart of accounts.` };
    if (seenCodes.has(code)) return { ok: false, status: 400, code: 'same_account', error: `Line ${i + 1}: account ${code} is already used in this entry. Use a different account on each line.` };
    seenCodes.add(code);
    const debit = round2(raw.debit !== undefined ? raw.debit : raw.dr);
    const credit = round2(raw.credit !== undefined ? raw.credit : raw.cr);
    if (!Number.isFinite(debit) || !Number.isFinite(credit) || debit < 0 || credit < 0) {
      return { ok: false, status: 400, code: 'invalid_amount', error: `Line ${i + 1}: use a positive dollar amount.` };
    }
    if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0)) {
      return { ok: false, status: 400, code: 'line_side', error: `Line ${i + 1}: put an amount in the debit column or the credit column, not both.` };
    }
    const d = cents(debit);
    const c = cents(credit);
    debitCents += d;
    creditCents += c;
    lines.push({ code, name: account.name, debit: round2(d / 100), credit: round2(c / 100) });
  }
  if (debitCents !== creditCents) {
    return {
      ok: false,
      status: 400,
      code: 'unbalanced',
      error: `The entry does not balance. Debits are $${(debitCents / 100).toFixed(2)} and credits are $${(creditCents / 100).toFixed(2)}.`,
      debit: round2(debitCents / 100),
      credit: round2(creditCents / 100),
    };
  }
  if (debitCents <= 0) return { ok: false, status: 400, code: 'zero_entry', error: 'The entry needs a dollar amount above zero.' };
  /* Optional 5% GST on a sale. The typed amount is the sale before GST. The
     debit account is charged the sale plus GST, the credit account gets the
     sale, and the GST collected account gets the 5% tax. */
  let gstCents = 0;
  let gstRate = 0;
  if (addGst) {
    if (!(lines[0].debit > 0) || !(lines[1].credit > 0)) {
      return { ok: false, status: 400, code: 'gst_sides', error: 'With GST, the first account is the debit and the second account is the credit.' };
    }
    const gstAccount = (book.accounts || []).find((account) => String(account.code) === '2100')
      || (book.accounts || []).find((account) => /gst collected/i.test(String(account.name || '')));
    if (!gstAccount) return { ok: false, status: 400, code: 'gst_account', error: 'This partner chart of accounts has no GST collected account.' };
    const gstCode = String(gstAccount.code);
    if (lines[0].code === gstCode || lines[1].code === gstCode) {
      return { ok: false, status: 400, code: 'gst_account', error: 'Pick the sale account, not the GST collected account. The GST line is added for you.' };
    }
    const debitAccount = accounts.get(lines[0].code);
    const creditAccount = accounts.get(lines[1].code);
    if (!creditAccount || creditAccount.type !== 'revenue') {
      return { ok: false, status: 400, code: 'gst_sale_account', error: 'GST applies to a sale only. Pick a revenue account for the credit line.' };
    }
    if (debitAccount && (debitAccount.type === 'revenue' || ['1200', gstCode].includes(lines[0].code))) {
      return { ok: false, status: 400, code: 'gst_sale_account', error: 'With GST, the debit line must be cash or a receivable, not a revenue or tax account.' };
    }
    gstRate = Number(book.gstRate);
    if (!Number.isFinite(gstRate) || gstRate <= 0 || gstRate >= 1) gstRate = PARTNER_BOOKS_GST_RATE;
    gstCents = Math.round(debitCents * gstRate);
    if (gstCents <= 0) return { ok: false, status: 400, code: 'invalid_amount', error: 'Use an amount of at least $0.10 so the GST is at least one cent.' };
    const saleCents = debitCents;
    lines[0] = { ...lines[0], debit: round2((saleCents + gstCents) / 100), credit: 0 };
    lines[1] = { ...lines[1], debit: 0, credit: round2(saleCents / 100) };
    lines.push({ code: gstCode, name: gstAccount.name, debit: 0, credit: round2(gstCents / 100) });
    debitCents = saleCents + gstCents;
    creditCents = saleCents + gstCents;
  }
  const nextSeq = (Number(book.seq) || 0) + 1;
  const entry = {
    id: `JE-${String(nextSeq).padStart(6, '0')}`,
    bookId: book.bookId,
    partnerId: book.partnerId,
    at: now.toISOString(),
    date,
    memo,
    ref,
    source: 'manual',
    createdBy: String(who?.email || '').toLowerCase(),
    createdByName: String(who?.name || ''),
    lines,
    debit: round2(debitCents / 100),
    credit: round2(creditCents / 100),
    gst: round2(gstCents / 100),
    gstRate: addGst ? gstRate : 0,
  };
  return { ok: true, entry, seq: nextSeq };
}

/* File a partner's own receipt in their partner book as its own entry: the
   cost goes to the expense account for its category, the GST goes to GST input
   tax credits (1200), and the total comes out of Cash (1000). The receipt also
   goes to Tiger Striped's own books on its own side; this entry stays in the
   partner book only. One receipt posts once: sending the same receipt id again
   returns the entry already filed. */
export function buildPartnerReceiptEntry(book, payload, who, now = new Date()) {
  const body = payload && typeof payload === 'object' ? payload : {};
  const receiptId = String(body.receiptId || '').trim().slice(0, 60);
  if (!receiptId) return { ok: false, status: 400, code: 'receipt_required', error: 'Send the receipt id with the receipt.' };
  const existing = (book.journal || []).find((entry) => entry && entry.source === 'receipt' && String(entry.receiptId || entry.ref || '') === receiptId);
  if (existing) return { ok: true, entry: existing, seq: Number(book.seq) || 0, duplicate: true };
  const rawDate = String(body.date || '').trim();
  const date = rawDate ? validDate(rawDate) : validDate(now.toISOString().slice(0, 10));
  if (!date) return { ok: false, status: 400, code: 'invalid_date', error: 'Use a real date in YYYY-MM-DD form.' };
  const vendor = String(body.vendor || '').trim().slice(0, 60);
  if (!vendor) return { ok: false, status: 400, code: 'vendor_required', error: 'Type the store name on the receipt.' };
  const category = String(body.category || 'Other').trim().slice(0, 30) || 'Other';
  const jobId = String(body.jobId || '').trim().slice(0, 60);
  const subtotal = round2(body.subtotal);
  const gst = round2(body.gst);
  const total = round2(body.total !== undefined && body.total !== '' ? body.total : subtotal + gst);
  if (!Number.isFinite(subtotal) || !Number.isFinite(gst) || !Number.isFinite(total) || subtotal < 0 || gst < 0 || total <= 0) {
    return { ok: false, status: 400, code: 'invalid_amount', error: 'Use positive dollar amounts for the receipt.' };
  }
  if (cents(round2(subtotal + gst)) !== cents(total)) {
    return { ok: false, status: 400, code: 'receipt_total', error: `The receipt total $${total.toFixed(2)} does not match subtotal $${subtotal.toFixed(2)} plus GST $${gst.toFixed(2)}.` };
  }
  const receiptGstRate = Number(book.gstRate) > 0 && Number(book.gstRate) < 1 ? Number(book.gstRate) : PARTNER_BOOKS_GST_RATE;
  const maxReceiptGstCents = Math.round(cents(subtotal) * receiptGstRate);
  if (cents(gst) > maxReceiptGstCents + 1) {
    return { ok: false, status: 400, code: 'receipt_gst', error: `GST on a receipt cannot be more than ${Math.round(receiptGstRate * 100)}% of the subtotal.` };
  }
  const accounts = new Map((book.accounts || []).map((account) => [String(account.code), account]));
  const expenseCode = PARTNER_RECEIPT_ACCOUNTS[category] || '6900';
  const expenseAccount = accounts.get(expenseCode);
  const gstAccount = accounts.get('1200');
  const cashAccount = accounts.get('1000');
  if (!expenseAccount || !gstAccount || !cashAccount) {
    return { ok: false, status: 400, code: 'receipt_account', error: 'This partner chart of accounts is missing Cash, GST input tax credits or the receipt expense account.' };
  }
  const lines = [];
  if (cents(subtotal) > 0) lines.push({ code: expenseCode, name: expenseAccount.name, debit: subtotal, credit: 0 });
  if (cents(gst) > 0) lines.push({ code: '1200', name: gstAccount.name, debit: gst, credit: 0 });
  lines.push({ code: '1000', name: cashAccount.name, debit: 0, credit: total });
  if (lines.length < 2) return { ok: false, status: 400, code: 'zero_entry', error: 'The receipt needs a dollar amount above zero.' };
  const memo = `Receipt ${receiptId} \xB7 ${vendor} \xB7 ${category}${jobId ? ` \xB7 ${jobId}` : ''}`.slice(0, 240);
  const built = buildPartnerJournalEntry(book, { date, memo, ref: receiptId, lines }, who, now);
  if (!built.ok) return built;
  const entry = { ...built.entry, source: 'receipt', receiptId, vendor, category, jobId, gst: round2(gst) };
  return { ok: true, entry, seq: built.seq, duplicate: false };
}
