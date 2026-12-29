/* Partner books.
   A simple screen for a partner company on the Crew or Multi-crew plan.
   It opens the partner's own fresh book on the server, shows the accounts
   and totals, and posts a two-line journal entry. Solo partners see a short
   message: books need Crew or Multi-crew. The server stays the authority for
   the plan gate and for which partner book belongs to the signed-in account. */

var bksState = {
  key: "",
  status: "idle",
  loading: false,
  data: null,
  entries: [],
  code: "",
  error: "",
  formError: "",
  reportError: "",
  notice: "",
  entriesError: "",
  queued: false,
  draft: null,
  from: "",
  to: ""
};

var bksKey = () => {
  const s2 = get();
  return `${s2.auth?.email || ""}|${s2.role || ""}|${typeof myContractor === "function" ? (myContractor()?.id || "") : ""}`;
};
var bksReset = () => {
  bksState = { key: bksKey(), status: "idle", loading: false, data: null, entries: [], code: "", error: "", formError: "", reportError: "", notice: "", entriesError: "", queued: false, draft: null, from: "", to: "" };
};
var bksMePath = () => {
  const q = [];
  if (bksState.from) q.push(`from=${encodeURIComponent(bksState.from)}`);
  if (bksState.to) q.push(`to=${encodeURIComponent(bksState.to)}`);
  return `/api/books/me${q.length ? `?${q.join("&")}` : ""}`;
};
var bksPaint = () => {
  const root = document.getElementById("books-root");
  if (root) root.innerHTML = bksRootHtml();
};
var bksRequest = async (path, opts = {}) => {
  const headers = {};
  if (opts.body) headers["content-type"] = "application/json";
  const res = await fetch(path, {
    method: opts.method || "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
};
var bksLoad = async (force) => {
  const key = bksKey();
  if (bksState.key !== key) bksReset();
  if (bksState.loading) {
    if (force) bksState.queued = true;
    return;
  }
  if (!force && (bksState.status === "ready" || bksState.status === "blocked")) return;
  bksState.loading = true;
  bksState.queued = false;
  bksState.status = "loading";
  bksState.error = "";
  bksState.code = "";
  bksState.entriesError = "";
  bksPaint();
  try {
    const me = await bksRequest(bksMePath());
    if (!me.ok) {
      bksState.status = "blocked";
      bksState.code = me.data?.code || "";
      bksState.error = me.data?.error || (me.status === 401 ? "Sign in to open partner books." : "Partner books could not be opened.");
      bksState.data = null;
      bksState.entries = [];
      return;
    }
    const entries = await bksRequest("/api/books/entries?limit=25");
    bksState.data = me.data;
    bksState.entries = entries.ok ? (entries.data?.entries || []) : [];
    if (!entries.ok) bksState.entriesError = entries.data?.error || "The recent journal entries could not be loaded. Refresh to try again.";
    bksState.status = "ready";
  } catch (err) {
    bksState.status = "blocked";
    bksState.code = "network";
    bksState.error = "Could not reach the server. Check your connection and try again.";
  } finally {
    bksState.loading = false;
    bksPaint();
    if (bksState.queued) {
      bksState.queued = false;
      setTimeout(() => bksLoad(true), 0);
    }
  }
};

var bksAccountLabel = (account) => `${account.code} \u00B7 ${account.name}`;
var bksAccounts = () => bksState.data?.book?.accounts || [];

var bksSoloMessage = () => `<div class="card">
  <div class="card-head"><h3>${icon("bill")}Books need Crew or Multi-crew</h3></div>
  <div class="note mb10"><b>Your plan is Solo.</b> Partner books are included with Crew and Multi-crew. Your Solo plan does not include its own book.</div>
  <div class="small muted">If you want your own company book, ask the office to move your partner account to Crew or Multi-crew. Then open this screen again.</div>
  <div class="btn-row mt12"><a class="btn ghost sm" href="#/pricing">${icon("star")}See plans</a></div>
</div>`;

var bksCents = (v) => Math.round((Number(v) || 0) * 100);
var bksActiveAccounts = (book) => (book.accounts || []).filter((a) => bksCents(a.debit) !== 0 || bksCents(a.credit) !== 0 || bksCents(a.balance) !== 0);
var bksRangeText = () => {
  const st = bksState;
  if (st.from || st.to) return `${st.from || "First entry"} to ${st.to || "all dates"}`;
  return "All posted entries";
};
var bksAsOfText = (value) => value ? `As of ${value}` : "All posted entries";
var bksIncomeOf = (book) => {
  const pnl = book.profitAndLoss || {};
  const inc = book.incomeStatement || {};
  const pnlIncome = Array.isArray(pnl.income) ? pnl.income : [];
  const pnlExpenses = Array.isArray(pnl.expenses) ? pnl.expenses : [];
  const revenue = Array.isArray(inc.revenue) ? inc.revenue : pnlIncome;
  const costOfSales = Array.isArray(inc.costOfSales) ? inc.costOfSales : [];
  const operatingExpenses = Array.isArray(inc.operatingExpenses) ? inc.operatingExpenses : pnlExpenses.filter((a) => !/^5/.test(String(a.code)));
  const totalRevenue = Number(inc.totalRevenue ?? pnl.totalIncome) || 0;
  const totalCostOfSales = Number(inc.totalCostOfSales) || 0;
  const grossProfit = Number(inc.grossProfit ?? (totalRevenue - totalCostOfSales)) || 0;
  const totalOperatingExpenses = Number(inc.totalOperatingExpenses) || 0;
  const netIncome = Number(inc.netIncome ?? pnl.netIncome) || 0;
  return { revenue, costOfSales, operatingExpenses, totalRevenue, totalCostOfSales, grossProfit, totalOperatingExpenses, netIncome };
};
var bksCsvCell = (v) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+@]/.test(s) || /^-(?![\d.,])/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
var bksCsvLine = (cells) => cells.map(bksCsvCell).join(",");
var bksCsvFixed = (v) => (Number(v) || 0).toFixed(2);
var bksDownloadCsv = () => {
  const data = bksState.data || {};
  const book = data.book || {};
  const todayStr = typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
  const inc = bksIncomeOf(book);
  const bs = book.balanceSheet || {};
  const tb = book.trialBalance || {};
  const active = bksActiveAccounts(book);
  const bsAssets = Array.isArray(bs.assets) ? bs.assets : [];
  const bsLiabilities = Array.isArray(bs.liabilities) ? bs.liabilities : [];
  const bsEquity = Array.isArray(bs.equity) ? bs.equity : [];
  const bsEarnings = Number(bs.earnings) || 0;
  const tbRows = Array.isArray(tb.rows) ? tb.rows : [];
  const lines = [];
  lines.push(bksCsvLine(["Partner book", book.company || ""]));
  lines.push(bksCsvLine(["Book", book.bookId || ""]));
  lines.push(bksCsvLine(["Income statement dates", bksRangeText()]));
  lines.push("");
  lines.push("Income statement");
  lines.push(bksCsvLine(["Account", "Amount"]));
  lines.push(bksCsvLine(["Revenue", ""]));
  inc.revenue.forEach((a) => lines.push(bksCsvLine([`${a.code} \u00B7 ${a.name || ""}`, bksCsvFixed(a.amount)])));
  lines.push(bksCsvLine(["Total revenue", bksCsvFixed(inc.totalRevenue)]));
  if (inc.costOfSales.length) {
    lines.push(bksCsvLine(["Cost of sales", ""]));
    inc.costOfSales.forEach((a) => lines.push(bksCsvLine([`${a.code} \u00B7 ${a.name || ""}`, bksCsvFixed(a.amount)])));
    lines.push(bksCsvLine(["Total cost of sales", bksCsvFixed(inc.totalCostOfSales)]));
  }
  lines.push(bksCsvLine(["Gross profit", bksCsvFixed(inc.grossProfit)]));
  if (inc.operatingExpenses.length) {
    lines.push(bksCsvLine(["Operating expenses", ""]));
    inc.operatingExpenses.forEach((a) => lines.push(bksCsvLine([`${a.code} \u00B7 ${a.name || ""}`, bksCsvFixed(a.amount)])));
    lines.push(bksCsvLine(["Total operating expenses", bksCsvFixed(inc.totalOperatingExpenses)]));
  }
  lines.push(bksCsvLine(["Net income", bksCsvFixed(inc.netIncome)]));
  lines.push("");
  lines.push("Balance sheet");
  lines.push(bksCsvLine(["As of", bs.asOf || "All posted entries"]));
  lines.push(bksCsvLine(["Group", "Account", "Amount"]));
  bsAssets.forEach((a) => lines.push(bksCsvLine(["Asset", `${a.code} \u00B7 ${a.name || ""}`, bksCsvFixed(a.amount)])));
  lines.push(bksCsvLine(["Asset", "Total assets", bksCsvFixed(bs.totalAssets)]));
  bsLiabilities.forEach((a) => lines.push(bksCsvLine(["Liability", `${a.code} \u00B7 ${a.name || ""}`, bksCsvFixed(a.amount)])));
  lines.push(bksCsvLine(["Liability", "Total liabilities", bksCsvFixed(bs.totalLiabilities)]));
  bsEquity.forEach((a) => lines.push(bksCsvLine(["Equity", `${a.code} \u00B7 ${a.name || ""}`, bksCsvFixed(a.amount)])));
  if (bsEarnings !== 0) lines.push(bksCsvLine(["Equity", "Current earnings", bksCsvFixed(bsEarnings)]));
  lines.push(bksCsvLine(["Equity", "Total equity", bksCsvFixed(bs.totalEquity)]));
  lines.push(bksCsvLine(["", "Total liabilities and equity", bksCsvFixed(bs.totalLiabilitiesAndEquity)]));
  lines.push("");
  lines.push("Trial balance");
  lines.push(bksCsvLine(["As of", tb.asOf || "All posted entries"]));
  lines.push(bksCsvLine(["Account", "Debit", "Credit"]));
  tbRows.forEach((a) => lines.push(bksCsvLine([`${a.code} \u00B7 ${a.name || ""}`, bksCsvFixed(a.debit), bksCsvFixed(a.credit)])));
  lines.push(bksCsvLine(["Total", bksCsvFixed(tb.totalDebit), bksCsvFixed(tb.totalCredit)]));
  lines.push("");
  lines.push("Accounts with activity");
  lines.push(bksCsvLine(["Code", "Account", "Type", "Debit", "Credit", "Balance"]));
  active.forEach((a) => lines.push(bksCsvLine([a.code, a.name || "", String(a.type || ""), bksCsvFixed(a.debit), bksCsvFixed(a.credit), bksCsvFixed(a.balance)])));
  const slug = String(book.company || "partner").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "partner";
  download(`partner-books-${slug}-${todayStr}.csv`, `\uFEFF${lines.join("\r\n")}\r\n`, "text/csv");
  toast("Download ready", `${book.company || "Partner book"} \u00B7 CSV with the income statement, balance sheet and trial balance.`, "ok");
};
var bksPrintRows = (rows) => rows.map((row) => {
  const label = String(row[0] ?? "");
  const amount = row[1] === "" || row[1] === null || row[1] === undefined ? "" : (typeof row[1] === "number" ? money(row[1]) : esc(row[1]));
  const cls = row[2] === "head" ? " class=\"head\"" : row[2] === "tot" ? " class=\"tot\"" : "";
  return `<tr${cls}><td>${esc(label)}</td><td class="r">${amount}</td></tr>`;
}).join("");
var bksPrint = () => {
  const data = bksState.data || {};
  const book = data.book || {};
  const todayStr = typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
  const inc = bksIncomeOf(book);
  const bs = book.balanceSheet || {};
  const tb = book.trialBalance || {};
  const active = bksActiveAccounts(book);
  const bsAssets = Array.isArray(bs.assets) ? bs.assets : [];
  const bsLiabilities = Array.isArray(bs.liabilities) ? bs.liabilities : [];
  const bsEquity = Array.isArray(bs.equity) ? bs.equity : [];
  const bsEarnings = Number(bs.earnings) || 0;
  const tbRows = Array.isArray(tb.rows) ? tb.rows : [];
  const incRows = [];
  incRows.push(["Revenue", "", "head"]);
  inc.revenue.forEach((a) => incRows.push([`${a.code} \u00B7 ${a.name || ""}`, Number(a.amount) || 0]));
  incRows.push(["Total revenue", inc.totalRevenue, "tot"]);
  if (inc.costOfSales.length) {
    incRows.push(["Cost of sales", "", "head"]);
    inc.costOfSales.forEach((a) => incRows.push([`${a.code} \u00B7 ${a.name || ""}`, Number(a.amount) || 0]));
    incRows.push(["Total cost of sales", inc.totalCostOfSales, "tot"]);
  }
  incRows.push(["Gross profit", inc.grossProfit, "tot"]);
  if (inc.operatingExpenses.length) {
    incRows.push(["Operating expenses", "", "head"]);
    inc.operatingExpenses.forEach((a) => incRows.push([`${a.code} \u00B7 ${a.name || ""}`, Number(a.amount) || 0]));
    incRows.push(["Total operating expenses", inc.totalOperatingExpenses, "tot"]);
  }
  incRows.push(["Net income", inc.netIncome, "tot"]);
  const bsRows = [];
  bsAssets.forEach((a) => bsRows.push([`Asset \u00B7 ${a.code} \u00B7 ${a.name || ""}`, Number(a.amount) || 0]));
  bsRows.push(["Total assets", Number(bs.totalAssets) || 0, "tot"]);
  bsLiabilities.forEach((a) => bsRows.push([`Liability \u00B7 ${a.code} \u00B7 ${a.name || ""}`, Number(a.amount) || 0]));
  bsRows.push(["Total liabilities", Number(bs.totalLiabilities) || 0, "tot"]);
  bsEquity.forEach((a) => bsRows.push([`Equity \u00B7 ${a.code} \u00B7 ${a.name || ""}`, Number(a.amount) || 0]));
  if (bsEarnings !== 0) bsRows.push(["Equity \u00B7 Current earnings", bsEarnings]);
  bsRows.push(["Total equity", Number(bs.totalEquity) || 0, "tot"]);
  bsRows.push(["Total liabilities and equity", Number(bs.totalLiabilitiesAndEquity) || 0, "tot"]);
  const tbHtml = `<table><thead><tr><th>Account</th><th class="r">Debit</th><th class="r">Credit</th></tr></thead><tbody>${tbRows.map((a) => `<tr><td>${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r">${bksCents(a.debit) ? money(Number(a.debit) || 0) : ""}</td><td class="r">${bksCents(a.credit) ? money(Number(a.credit) || 0) : ""}</td></tr>`).join("")}<tr class="tot"><td>Total</td><td class="r">${money(Number(tb.totalDebit) || 0)}</td><td class="r">${money(Number(tb.totalCredit) || 0)}</td></tr></tbody></table>`;
  const accHtml = `<table><thead><tr><th>Code</th><th>Account</th><th>Type</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody>${active.map((a) => `<tr><td>${esc(a.code)}</td><td>${esc(a.name || "")}</td><td>${esc(String(a.type || "").replace(/^./, (c) => c.toUpperCase()))}</td><td class="r">${money(Number(a.debit) || 0)}</td><td class="r">${money(Number(a.credit) || 0)}</td><td class="r">${money(Number(a.balance) || 0)}</td></tr>`).join("")}</tbody></table>`;
  const title = `${book.company || "Partner book"} \u00B7 Books`;
  const sheet = window.open("", "_blank");
  if (!sheet) {
    toast("Allow pop-ups to print", "The books open in a new tab, then print.", "warn");
    return;
  }
  sheet.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
    body{font:13px/1.45 -apple-system,Segoe UI,Roboto,Helvetica,sans-serif;margin:28px;color:#111}
    h1{font-size:19px;margin:0 0 2px}h2{font-size:15px;margin:22px 0 6px}
    .meta{color:#555;font-size:12px;margin-bottom:6px}
    table{width:100%;border-collapse:collapse;margin:8px 0 16px}
    th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
    th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#555}
    td.r,th.r{text-align:right}.tot td{font-weight:700;border-top:2px solid #333}.head td{font-weight:700;padding-top:12px;border-bottom:0}
  </style></head><body>
    <h1>${esc(book.company || "Partner book")}</h1>
    <div class="meta">${esc(book.bookId || "")} \u00B7 Income statement: ${esc(bksRangeText())} \u00B7 Printed ${esc(todayStr)}</div>
    <h2>Income statement</h2>
    <table><thead><tr><th>Account</th><th class="r">Amount</th></tr></thead><tbody>${bksPrintRows(incRows)}</tbody></table>
    <h2>Balance sheet</h2>
    <div class="meta">As of ${esc(bs.asOf || "All posted entries")}</div>
    <table><thead><tr><th>Group \u00B7 Account</th><th class="r">Amount</th></tr></thead><tbody>${bksPrintRows(bsRows)}</tbody></table>
    <h2>Trial balance</h2>
    <div class="meta">As of ${esc(tb.asOf || "All posted entries")}</div>
    ${tbRows.length ? tbHtml : "<p>No balances yet.</p>"}
    <h2>Accounts with activity</h2>
    ${active.length ? accHtml : "<p>No account activity yet.</p>"}
  </body></html>`);
  sheet.document.close();
  sheet.focus();
  sheet.print();
};
var bksRootHtml = () => {
  const st = bksState;
  if (st.status === "idle" || st.status === "loading") {
    return `<div class="card"><div class="card-head"><h3>${icon("bill")}Opening your book\u2026</h3></div><div class="small muted">This takes a moment.</div></div>`;
  }
  if (st.status === "blocked") {
    if (st.code === "partner_books_plan") return bksSoloMessage();
    return `<div class="card">
      <div class="card-head"><h3>${icon("bill")}Partner books are locked</h3></div>
      <div class="note warn mb10">${esc(st.error || "This partner account cannot open books right now.")}</div>
      <div class="btn-row"><button class="btn ghost sm" type="button" data-action="books-refresh">${icon("transfer")}Try again</button></div>
    </div>`;
  }
  const data = st.data || {};
  const book = data.book || {};
  const totals = book.totals || {};
  const accounts = book.accounts || [];
  const draft = st.draft || {};
  const date = draft.date || (typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10));
  const hasCode = (code) => accounts.some((a) => String(a.code) === String(code));
  const debitCode = draft.debit && hasCode(draft.debit) ? draft.debit : (hasCode("1000") ? "1000" : accounts[0]?.code || "");
  const creditCode = draft.credit && hasCode(draft.credit) ? draft.credit : (hasCode("4000") ? "4000" : accounts[1]?.code || accounts[0]?.code || "");
  const recent = st.entries || [];
  const planLabel = data.planLabel || (data.plan === "multi" ? "Multi-crew" : "Crew");
  const pnl = book.profitAndLoss || {};
  const pnlIncome = Array.isArray(pnl.income) ? pnl.income : [];
  const pnlExpenses = Array.isArray(pnl.expenses) ? pnl.expenses : [];
  const pnlExpenseTotal = Number(pnl.totalExpenses) || 0;
  const pnlNet = Number(pnl.netIncome) || 0;
  const inc = bksIncomeOf(book);
  const incHas = inc.revenue.length || inc.costOfSales.length || inc.operatingExpenses.length || inc.totalRevenue !== 0 || inc.totalOperatingExpenses !== 0;
  const todayStr = typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
  const pnlRangeLabel = bksRangeText();
  const bs = book.balanceSheet || {};
  const bsAssets = Array.isArray(bs.assets) ? bs.assets : [];
  const bsLiabilities = Array.isArray(bs.liabilities) ? bs.liabilities : [];
  const bsEquity = Array.isArray(bs.equity) ? bs.equity : [];
  const bsEarnings = Number(bs.earnings) || 0;
  const bsTotalAssets = Number(bs.totalAssets) || 0;
  const bsTotalLiabilities = Number(bs.totalLiabilities) || 0;
  const bsTotalEquity = Number(bs.totalEquity) || 0;
  const bsTotalLiabEq = Number(bs.totalLiabilitiesAndEquity) || 0;
  const bsBalanced = bs.balanced === true;
  const bsHasRows = bsAssets.length || bsLiabilities.length || bsEquity.length || bsEarnings !== 0 || bsTotalLiabilities !== 0;
  const bsAsOf = bksAsOfText(bs.asOf);
  const tb = book.trialBalance || {};
  const tbRows = Array.isArray(tb.rows) ? tb.rows : [];
  const tbTotalDebit = Number(tb.totalDebit) || 0;
  const tbTotalCredit = Number(tb.totalCredit) || 0;
  const tbBalanced = tb.balanced === true;
  const tbAsOf = bksAsOfText(tb.asOf);
  const activeAccounts = bksActiveAccounts(book);
  const gstRate = Number(book.gstRate) > 0 && Number(book.gstRate) < 1 ? Number(book.gstRate) : 0.05;
  const gstPct = Math.round(gstRate * 100);
  const gstReady = hasCode("2100");
  return `<div class="card mb18">
    <div class="card-head">
      <h3>${icon("bill")}${esc(book.company || "Partner book")}</h3>
      <div class="right btn-row"><span class="pill">${esc(planLabel)}</span> <span class="pill">${esc(book.bookId || "")}</span> <button class="btn xs ghost" type="button" data-action="books-download">${icon("download")}Download CSV</button> <button class="btn xs ghost" type="button" data-action="books-print">${icon("bill")}Print</button> <button class="btn xs ghost" type="button" data-action="books-refresh">${icon("transfer")}Refresh</button></div>
    </div>
    <div class="small muted mb10">This is your own company book. It starts fresh and empty. Tiger Striped's office books, customers and payroll are not shown here.</div>
    ${st.notice ? `<div class="note ok mb10">${esc(st.notice)}</div>` : ""}
    <div class="grid g4">
      ${stat({ k: "Cash", v: money(Number(totals.cash) || 0), s: "1000 \u00B7 Cash", tone: "accent" })}
      ${stat({ k: "Revenue", v: money(Number(totals.revenue) || 0), s: "total sales so far" })}
      ${stat({ k: "Expenses", v: money(Number(totals.expenses) || 0), s: "total costs so far" })}
      ${stat({ k: "Net income", v: money(Number(totals.netIncome) || 0), s: "revenue less expenses", tone: Number(totals.netIncome) >= 0 ? "ok" : "bad" })}
    </div>
    <div class="tiny dim mt10">${Number(book.journalCount) || 0} journal ${Number(book.journalCount) === 1 ? "entry" : "entries"} \u00B7 GST collected ${money(Number(totals.gstCollected) || 0)} \u00B7 GST input credits ${money(Number(totals.gstInputTaxCredits) || 0)} \u00B7 GST net ${money(Number(totals.gstNet) || 0)} \u00B7 Debits ${money(Number(totals.debit) || 0)} = Credits ${money(Number(totals.credit) || 0)}</div>
  </div>

  <div class="card mb18" id="books-is">
    <div class="card-head"><h3>${icon("file")}Income statement</h3><div class="right small dim">Profit and loss \u00B7 ${esc(pnlRangeLabel)}</div></div>
    <form data-action="books-report" id="books-report-form" class="mb12">
      <div class="grid g3">
        ${field({ label: "From date", id: "bk-pnl-from", type: "date", value: st.from || "", required: false })}
        ${field({ label: "To date", id: "bk-pnl-to", type: "date", value: st.to || "", required: false })}
        <div class="field"><span>Report dates</span><div class="btn-row">
          <button class="btn sm primary" type="submit">${icon("check")}Apply dates</button>
          ${st.from || st.to ? `<button class="btn sm ghost" type="button" data-action="books-report-clear">${icon("x")}Clear dates</button>` : ""}
        </div></div>
      </div>
    </form>
    ${st.reportError ? `<div class="note warn mb10">${esc(st.reportError)}</div>` : ""}
    ${incHas ? `<div class="tbl-wrap"><table class="tbl compact" id="books-is-table">
      <thead><tr><th>Account</th><th class="r">Amount</th></tr></thead>
      <tbody>
        ${inc.revenue.length ? `<tr><td class="small"><b>Revenue</b></td><td></td></tr>
          ${inc.revenue.map((a) => `<tr><td class="small">${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r num">${money(Number(a.amount) || 0)}</td></tr>`).join("")}
          <tr><td class="small"><b>Total revenue</b></td><td class="r num"><b>${money(inc.totalRevenue)}</b></td></tr>` : ""}
        ${inc.costOfSales.length ? `<tr><td class="small"><b>Cost of sales</b></td><td></td></tr>
          ${inc.costOfSales.map((a) => `<tr><td class="small">${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r num">${money(Number(a.amount) || 0)}</td></tr>`).join("")}
          <tr><td class="small"><b>Total cost of sales</b></td><td class="r num"><b>${money(inc.totalCostOfSales)}</b></td></tr>` : ""}
        <tr><td class="small"><b>Gross profit</b></td><td class="r num"><b>${money(inc.grossProfit)}</b></td></tr>
        ${inc.operatingExpenses.length ? `<tr><td class="small"><b>Operating expenses</b></td><td></td></tr>
          ${inc.operatingExpenses.map((a) => `<tr><td class="small">${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r num">${money(Number(a.amount) || 0)}</td></tr>`).join("")}
          <tr><td class="small"><b>Total operating expenses</b></td><td class="r num"><b>${money(inc.totalOperatingExpenses)}</b></td></tr>` : ""}
        <tr><td class="small"><b>Net income</b></td><td class="r num"><b>${money(inc.netIncome)}</b></td></tr>
      </tbody>
    </table></div>` : `<div class="small muted">No income or expenses posted yet. Post an entry to see your income statement.</div>`}
    <div class="note ${pnlNet >= 0 ? "ok" : "warn"} mt12">Net income: <b>${money(inc.netIncome)}</b> \u00B7 Income ${money(inc.totalRevenue)} less expenses ${money(pnlExpenseTotal)}</div>
    <div class="tiny dim mt8">Only accounts with a nonzero amount for the dates are shown. Cost of sales is the 5000 group (materials, labour and subcontractors). Operating expenses are the 6000 group. Leave both dates blank to see all posted entries. The balance sheet and trial balance show every posted entry when the To date is blank.</div>
  </div>

  <div class="card mb18" id="books-bs">
    <div class="card-head"><h3>${icon("file")}Balance sheet</h3><div class="right small dim">${esc(bsAsOf)}</div></div>
    ${bsHasRows ? `<div class="tbl-wrap"><table class="tbl compact">
      <thead><tr><th>Group</th><th>Account</th><th class="r">Amount</th></tr></thead>
      <tbody>
        ${bsAssets.map((a) => `<tr><td class="small">Asset</td><td class="small">${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r num">${money(Number(a.amount) || 0)}</td></tr>`).join("")}
        <tr><td class="small"><b>Asset</b></td><td class="small"><b>Total assets</b></td><td class="r num"><b>${money(bsTotalAssets)}</b></td></tr>
        ${bsLiabilities.map((a) => `<tr><td class="small">Liability</td><td class="small">${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r num">${money(Number(a.amount) || 0)}</td></tr>`).join("")}
        <tr><td class="small"><b>Liability</b></td><td class="small"><b>Total liabilities</b></td><td class="r num"><b>${money(bsTotalLiabilities)}</b></td></tr>
        ${bsEquity.map((a) => `<tr><td class="small">Equity</td><td class="small">${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r num">${money(Number(a.amount) || 0)}</td></tr>`).join("")}
        ${bsEarnings !== 0 ? `<tr><td class="small">Equity</td><td class="small">Current earnings</td><td class="r num">${money(bsEarnings)}</td></tr>` : ""}
        <tr><td class="small"><b>Equity</b></td><td class="small"><b>Total equity</b></td><td class="r num"><b>${money(bsTotalEquity)}</b></td></tr>
      </tbody>
    </table></div>` : `<div class="small muted">No balances yet. Post an entry to see your assets, liabilities and equity.</div>`}
    <div class="note ${bsBalanced ? "ok" : "warn"} mt12">Assets <b>${money(bsTotalAssets)}</b> \u00B7 Liabilities ${money(bsTotalLiabilities)} + Equity ${money(bsTotalEquity)} = <b>${money(bsTotalLiabEq)}</b>${bsBalanced ? "" : " \u00B7 The balance sheet does not match. Check the entries."}</div>
  </div>

  <div class="card mb18" id="books-tb">
    <div class="card-head"><h3>${icon("file")}Trial balance</h3><div class="right small dim">${esc(tbAsOf)}</div></div>
    ${tbRows.length ? `<div class="tbl-wrap"><table class="tbl compact">
      <thead><tr><th>Account</th><th class="r">Debit</th><th class="r">Credit</th></tr></thead>
      <tbody>
        ${tbRows.map((a) => `<tr><td class="small">${esc(a.code)} \u00B7 ${esc(a.name || "")}</td><td class="r num">${Number(a.debit) ? money(Number(a.debit) || 0) : ""}</td><td class="r num">${Number(a.credit) ? money(Number(a.credit) || 0) : ""}</td></tr>`).join("")}
        <tr><td class="small"><b>Total</b></td><td class="r num"><b>${money(tbTotalDebit)}</b></td><td class="r num"><b>${money(tbTotalCredit)}</b></td></tr>
      </tbody>
    </table></div>` : `<div class="small muted">No balances yet. Post an entry to see your trial balance.</div>`}
    <div class="note ${tbBalanced ? "ok" : "warn"} mt12">Total debits <b>${money(tbTotalDebit)}</b> = Total credits <b>${money(tbTotalCredit)}</b>${tbBalanced ? "" : " \u00B7 The trial balance does not match. Check the entries."}</div>
  </div>

  <div class="card mb18">
    <div class="card-head"><h3>${icon("bill")}Post a journal entry</h3></div>
    <form data-action="books-submit" id="books-entry-form">
      <div class="grid g3">
        ${field({ label: "Date", id: "bk-date", type: "date", value: date, required: true })}
        ${field({ label: "Debit account", id: "bk-debit", type: "select", options: bksAccounts().map((a) => ({ value: a.code, label: bksAccountLabel(a) })), value: debitCode, required: true })}
        ${field({ label: "Credit account", id: "bk-credit", type: "select", options: bksAccounts().map((a) => ({ value: a.code, label: bksAccountLabel(a) })), value: creditCode, required: true })}
      </div>
      <div class="grid g3">
        ${field({ label: "Amount (CAD)", id: "bk-amount", type: "number", value: draft.amount || "", placeholder: "0.00", min: 0, step: "0.01", required: true })}
        ${field({ label: "Memo", id: "bk-memo", type: "text", value: draft.memo || "", placeholder: "What is this entry for?", required: true })}
        ${field({ label: "Reference (optional)", id: "bk-ref", type: "text", value: draft.ref || "", placeholder: "Invoice, cheque or receipt number", required: false })}
      </div>
      <label class="checkline" for="bk-gst"><input type="checkbox" id="bk-gst"${draft.gst ? " checked" : ""}${gstReady ? "" : " disabled"}> Add ${gstPct}% GST to this sale</label>
      <div class="small muted mb10 mt6">The amount you type is the sale before GST. Without GST, the same amount is debited to the first account and credited to the second. With GST ticked, the debit account gets the sale plus ${gstPct}% GST, the credit account gets the sale, and GST collected (2100) gets the ${gstPct}% GST. Debits and credits always match.</div>
      ${st.formError ? `<div class="note warn mb10">${esc(st.formError)}</div>` : ""}
      <button class="btn primary" type="submit">${icon("check")}Post entry</button>
    </form>
  </div>

  <div class="card mb18" id="books-accounts">
    <div class="card-head"><h3>${icon("bill")}Accounts</h3><div class="right small dim">${activeAccounts.length} of ${accounts.length} accounts with activity</div></div>
    ${activeAccounts.length ? `<div class="tbl-wrap"><table class="tbl compact">
      <thead><tr><th>Code</th><th>Account</th><th>Type</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead>
      <tbody>${activeAccounts.map((a) => `<tr>
        <td class="small nowrap">${esc(a.code)}</td>
        <td class="small">${esc(a.name)}</td>
        <td class="small">${esc(String(a.type || "").replace(/^./, (c) => c.toUpperCase()))}</td>
        <td class="r num">${money(Number(a.debit) || 0)}</td>
        <td class="r num">${money(Number(a.credit) || 0)}</td>
        <td class="r num"><b>${money(Number(a.balance) || 0)}</b></td>
      </tr>`).join("")}</tbody>
    </table></div>` : `<div class="small muted">No account activity yet. Post an entry to see balances. Zero rows are left out.</div>`}
    <div class="tiny dim mt8">Only accounts with a debit, credit or balance are shown. The account lists in the journal entry form still carry every account.</div>
  </div>

  <div class="card">
    <div class="card-head"><h3>${icon("file")}Recent journal entries</h3></div>
    ${st.entriesError ? `<div class="note warn mb10">${esc(st.entriesError)}</div>` : ""}
    ${recent.length ? `<div class="tbl-wrap"><table class="tbl compact">
      <thead><tr><th>Date</th><th>Entry</th><th>Memo</th><th>Accounts</th><th class="r">Amount</th></tr></thead>
      <tbody>${recent.map((e) => `<tr>
        <td class="small nowrap">${esc(e.date || "")}</td>
        <td class="small nowrap">${esc(e.id || "")}</td>
        <td class="small">${esc(e.memo || "")}${e.ref ? `<div class="tiny dim">Ref ${esc(e.ref)}</div>` : ""}</td>
        <td class="small">${(e.lines || []).map((l) => `${esc(l.code)} ${Number(l.debit) > 0 ? "Dr" : "Cr"} ${esc(l.name || "")}`).join("<br>")}</td>
        <td class="r num">${money(Number(e.debit) || Number(e.credit) || 0)}${Number(e.gst) > 0 ? `<div class="tiny dim">Includes GST ${money(Number(e.gst))}</div>` : ""}</td>
      </tr>`).join("")}</tbody>
    </table></div>` : `<div class="small muted">No entries yet. Your book is fresh and empty.</div>`}
  </div>`;
};

function partnerBooks() {
  const s2 = get();
  const key = bksKey();
  if (bksState.key !== key) bksReset();
  if (bksState.status === "idle" && !bksState.loading) setTimeout(() => bksLoad(false), 0);
  const company = typeof myContractor === "function" ? (myContractor()?.company || myContractor()?.name || "") : "";
  return {
    title: "Books",
    eyebrow: "Partner books",
    html: `<div class="page-head">
      <div>
        <h1>Books</h1>
        <div class="lede">${company ? `${esc(company)} \u00B7 ` : ""}Crew and Multi-crew partners keep their own company book here, apart from Tiger Striped accounting.</div>
      </div>
    </div>
    <div id="books-root">${bksRootHtml()}</div>`
  };
}

var handlersPartnerBooks = {
  "books-download": () => {
    if (bksState.status !== "ready") {
      toast("Nothing to download yet", "Open your book first, then download it.", "warn");
      return;
    }
    bksDownloadCsv();
  },
  "books-print": () => {
    if (bksState.status !== "ready") {
      toast("Nothing to print yet", "Open your book first, then print it.", "warn");
      return;
    }
    bksPrint();
  },
  "books-refresh": () => {
    bksState.draft = null;
    bksState.notice = "";
    bksState.formError = "";
    bksState.reportError = "";
    bksLoad(true);
  },
  "books-report": async (id, el) => {
    const form = el && el.querySelector ? el : document.getElementById("books-report-form");
    if (!form) return;
    const from = String(form.querySelector("#bk-pnl-from")?.value || "").trim();
    const to = String(form.querySelector("#bk-pnl-to")?.value || "").trim();
    if (from && to && from > to) {
      bksState.reportError = "The From date must be on or before the To date.";
      bksPaint();
      return;
    }
    bksState.from = from;
    bksState.to = to;
    bksState.reportError = "";
    bksState.notice = "";
    await bksLoad(true);
  },
  "books-report-clear": async () => {
    bksState.from = "";
    bksState.to = "";
    bksState.reportError = "";
    bksState.notice = "";
    await bksLoad(true);
  },
  "books-submit": async (id, el) => {
    const form = el && el.querySelector ? el : document.getElementById("books-entry-form");
    if (!form) return;
    const value = (name) => String(form.querySelector(`#${name}`)?.value || "").trim();
    const draft = {
      date: value("bk-date"),
      debit: value("bk-debit"),
      credit: value("bk-credit"),
      amount: value("bk-amount"),
      memo: value("bk-memo"),
      ref: value("bk-ref"),
      gst: Boolean(form.querySelector("#bk-gst")?.checked)
    };
    bksState.draft = draft;
    bksState.formError = "";
    bksState.notice = "";
    const amount = Math.round(Number(draft.amount) * 100) / 100;
    if (!draft.date) { bksState.formError = "Pick a date for the entry."; return; }
    if (!draft.debit || !draft.credit) { bksState.formError = "Pick a debit account and a credit account."; return; }
    if (draft.debit === draft.credit) { bksState.formError = "Pick two different accounts, one for the debit and one for the credit."; return; }
    if (!Number.isFinite(amount) || amount <= 0) { bksState.formError = "Type a dollar amount above zero."; return; }
    if (!draft.memo) { bksState.formError = "Type a short memo for the entry."; return; }
    const book = bksState.data?.book || {};
    const accounts = book.accounts || [];
    const gstRate = Number(book.gstRate) > 0 && Number(book.gstRate) < 1 ? Number(book.gstRate) : 0.05;
    let gstAmount = 0;
    let totalAmount = amount;
    if (draft.gst) {
      if (!accounts.some((a) => String(a.code) === "2100")) { bksState.formError = "This book has no GST collected account."; return; }
      if (draft.debit === "2100" || draft.credit === "2100") { bksState.formError = "Pick the sale account, not GST collected (2100). The GST line is added for you."; return; }
      const amountCents = Math.round(amount * 100);
      const gstCents = Math.round(amountCents * gstRate);
      if (gstCents <= 0) { bksState.formError = "Use an amount of at least $0.10 so the GST is at least one cent."; return; }
      gstAmount = gstCents / 100;
      totalAmount = (amountCents + gstCents) / 100;
    }
    const res = await bksRequest("/api/books/entries", {
      method: "POST",
      body: {
        date: draft.date,
        memo: draft.memo,
        ref: draft.ref,
        gst: draft.gst,
        baseRev: Number(book.rev) || 0,
        lines: [
          { code: draft.debit, debit: amount },
          { code: draft.credit, credit: amount }
        ]
      }
    });
    if (!res.ok) {
      if (res.data?.code === "conflict") {
        bksState.formError = "This book changed while you were typing. Refresh the screen and send the entry again.";
      } else {
        bksState.formError = res.data?.error || "The entry was not saved. Check the figures and try again.";
      }
      toast("Entry not posted", bksState.formError, "warn");
      return;
    }
    bksState.data = { ...(bksState.data || {}), book: res.data.book };
    bksState.entries = [res.data.entry, ...(bksState.entries || [])].slice(0, 25);
    bksState.draft = null;
    bksState.formError = "";
    const fresh = await bksRequest(bksMePath());
    if (fresh.ok && fresh.data?.book) bksState.data = fresh.data;
    bksState.notice = draft.gst
      ? `Entry ${res.data.entry.id} posted. Sale ${money(amount)} + GST ${money(gstAmount)} = ${money(totalAmount)}.`
      : `Entry ${res.data.entry.id} posted.`;
    toast("Entry posted", `${res.data.entry.id} \u00B7 ${draft.memo}`, "ok");
    bksPaint();
  }
};
