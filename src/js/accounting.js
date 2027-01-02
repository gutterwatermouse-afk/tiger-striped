  // files/js/accounting.js
  var acctExportPick = { system: "quickbooks", from: "", to: "" };
  var acctExportPickSet = (id, value) => {
    if (id === "acct-export-system") {
      acctExportPick.system = String(value || "quickbooks").toLowerCase() === "xero" ? "xero" : "quickbooks";
      return true;
    }
    if (id === "acct-export-from") {
      acctExportPick.from = String(value || "");
      return true;
    }
    if (id === "acct-export-to") {
      acctExportPick.to = String(value || "");
      return true;
    }
    return false;
  };
  var GST_RATE2 = 0.05;
  var HOLDBACK_RATE = 0.1;
  var LIEN_DAYS = 60;
  var GST_NO = () => companyGstNo();
  var ACCOUNTS = [
    { code: "1000", name: "Cash \u2014 operating", type: "asset" },
    { code: "1050", name: "Escrow cash \u2014 customer funds", type: "asset" },
    { code: "1010", name: "Tax account \u2014 GST & CRA", type: "asset" },
    { code: "1100", name: "Accounts receivable", type: "asset" },
    { code: "1200", name: "GST/HST recoverable (ITC)", type: "asset" },
    { code: "1300", name: "Materials in progress", type: "asset" },
    { code: "1400", name: "Land", type: "asset" },
    { code: "1450", name: "Buildings & facilities", type: "asset" },
    { code: "1490", name: "Accumulated depreciation \u2014 buildings", type: "asset" },
    { code: "1500", name: "Trucks, trailers & equipment", type: "asset" },
    { code: "1590", name: "Accumulated depreciation \u2014 equipment", type: "asset" },
    { code: "1990", name: "Uncoded bank activity", type: "asset" },
    { code: "2000", name: "Accounts payable \u2014 contractors", type: "liability" },
    { code: "2050", name: "Accounts payable \u2014 materials", type: "liability" },
    { code: "2150", name: "Partner funds held", type: "liability" },
    { code: "2300", name: "Commission payable", type: "liability" },
    { code: "2350", name: "Tool delivery charges clearing", type: "liability" },
    { code: "2100", name: "GST/HST payable", type: "liability" },
    { code: "2200", name: "Holdback payable", type: "liability" },
    { code: "2210", name: "Income tax withheld \u2014 CRA", type: "liability" },
    { code: "2230", name: "CPP payable \u2014 CRA", type: "liability" },
    { code: "2240", name: "EI payable \u2014 CRA", type: "liability" },
    { code: "2250", name: "Gift card & store credit liability", type: "liability" },
    { code: "2220", name: "Income tax payable \u2014 federal & Alberta", type: "liability" },
    { code: "2400", name: "Equipment loan payable", type: "liability" },
    { code: "2410", name: "Customer escrow payable", type: "liability" },
    { code: "2450", name: "Vehicle loan payable", type: "liability" },
    { code: "2500", name: "Mortgage payable", type: "liability" },
    { code: "2550", name: "Operating line of credit", type: "liability" },
    { code: "3000", name: "Retained earnings", type: "equity" },
    { code: "3100", name: "Owner's equity", type: "equity" },
    { code: "4000", name: "Roofing revenue", type: "revenue" },
    { code: "4010", name: "Siding revenue", type: "revenue" },
    { code: "4020", name: "Stone revenue", type: "revenue" },
    { code: "4030", name: "Solar revenue", type: "revenue" },
    { code: "4040", name: "Heating & cooling revenue", type: "revenue" },
    { code: "4050", name: "Electrical revenue", type: "revenue" },
    { code: "4060", name: "Plumbing revenue", type: "revenue" },
    { code: "4070", name: "Steamfitting revenue", type: "revenue" },
    { code: "4080", name: "Carpentry revenue", type: "revenue" },
    { code: "4090", name: "Drywall revenue", type: "revenue" },
    { code: "4110", name: "Welding revenue", type: "revenue" },
    { code: "4120", name: "Windows & doors revenue", type: "revenue" },
    { code: "4130", name: "Eavestrough revenue", type: "revenue" },
    { code: "4140", name: "Painting revenue", type: "revenue" },
    { code: "4150", name: "Insulation & air sealing revenue", type: "revenue" },
    { code: "4160", name: "Concrete flatwork revenue", type: "revenue" },
    { code: "4180", name: "Tiger Striped Store sales", type: "revenue" },
    { code: "4190", name: "Partner advertising revenue", type: "revenue" },
    { code: "4100", name: "Subscription revenue", type: "revenue" },
    { code: "4200", name: "Bid fee revenue", type: "revenue" },
    { code: "4250", name: "Procurement fee revenue", type: "revenue" },
    { code: "4270", name: "Office fee revenue", type: "revenue" },
    { code: "4280", name: "Tool delivery revenue", type: "revenue" },
    { code: "4300", name: "Other revenue", type: "revenue" },
    { code: "5000", name: "Materials & waste", type: "cogs" },
    { code: "5100", name: "Subcontractor labour", type: "cogs" },
    { code: "5110", name: "Tool delivery driver pay", type: "cogs" },
    { code: "5200", name: "Customer credits & disputes", type: "cogs" },
    { code: "6000", name: "Sales commission", type: "expense" },
    { code: "6010", name: "Owner salary", type: "expense" },
    { code: "6020", name: "Wages & salaries", type: "expense" },
    { code: "6030", name: "Employer CPP & EI", type: "expense" },
    { code: "6100", name: "Software, tools & office", type: "expense" },
    { code: "6150", name: "Advertising & marketing", type: "expense" },
    { code: "6170", name: "Store credit issued & promotions", type: "expense" },
    { code: "6200", name: "Vehicles & fuel", type: "expense" },
    { code: "6300", name: "Interest & bank charges", type: "expense" },
    { code: "6320", name: "Card & payment processing fees", type: "expense" },
    { code: "6350", name: "Depreciation", type: "expense" },
    { code: "6400", name: "Trips & travel (deductible)", type: "expense" },
    { code: "6450", name: "Utilities \u2014 power, gas, water, internet", type: "expense" },
    { code: "6500", name: "Rent, storage & yard", type: "expense" },
    { code: "6600", name: "Insurance & licences", type: "expense" },
    { code: "6900", name: "Non-deductible expenses", type: "expense" },
    { code: "6910", name: "Income tax \u2014 federal & Alberta", type: "expense" }
  ];
  var LOAN_PRODUCTS = [
    {
      id: "equipment",
      name: "Equipment loan",
      lender: "ATB Financial \xB7 equipment financing",
      rate: 8.49,
      terms: [36, 60, 84],
      months: 60,
      max: 4e5,
      account: "2400",
      note: "Fixed rate against the iron: lifts, conveyors, scaffolding and trailers. Chattel registered against the equipment."
    },
    {
      id: "vehicle",
      name: "Truck & trailer loan",
      lender: "Servus Credit Union \xB7 fleet lending",
      rate: 7.19,
      terms: [48, 60, 84],
      months: 84,
      max: 25e4,
      account: "2450",
      note: "Titled vehicles and trailers, 84-month amortization, open for early payoff with no penalty."
    },
    {
      id: "mortgage",
      name: "Commercial mortgage",
      lender: "CWB \xB7 commercial mortgage",
      rate: 6.24,
      terms: [120, 240, 300],
      months: 300,
      max: 3e6,
      account: "2500",
      note: "Land, shops and warehouse bays. Five-year term on a 25-year amortization, 25% down."
    },
    {
      id: "loc",
      name: "Operating line of credit",
      lender: "TD Commercial \xB7 operating line",
      rate: 6.95,
      terms: [12],
      months: 12,
      max: 2e5,
      account: "2550",
      interestOnly: true,
      note: "Prime 5.45% + 1.50%, interest only, secured by receivables. Reviewed every year."
    },
    {
      id: "term",
      name: "Unsecured term loan",
      lender: "BDC \xB7 small business term",
      rate: 9.65,
      terms: [60, 120],
      months: 120,
      max: 15e4,
      account: "2550",
      note: "Working capital with no collateral. The most expensive money on the shelf, priced accordingly."
    }
  ];
  var loanProduct = (id) => LOAN_PRODUCTS.find((p) => p.id === id) || LOAN_PRODUCTS[0];
  var monthlyPayment = (principal, annualRate, months) => {
    const p = Number(principal) || 0;
    const n4 = Math.max(1, Math.round(Number(months) || 1));
    const r = (Number(annualRate) || 0) / 1200;
    if (p <= 0) return 0;
    if (r <= 0) return round2(p / n4);
    return round2(p * r / (1 - Math.pow(1 + r, -n4)));
  };
  var loanSchedule = (loan) => {
    const rows = [];
    const r = (Number(loan.rate) || 0) / 1200;
    const months = loan.interestOnly ? 240 : Math.max(1, Math.round(Number(loan.months) || 1));
    const payment = Number(loan.payment) || monthlyPayment(loan.principal, loan.rate, months);
    let bal = round2(Number(loan.principal) || 0);
    for (let i = 1; i <= months && bal > 9e-3; i += 1) {
      const interest = round2(bal * r);
      let principal = loan.interestOnly ? 0 : round2(payment - interest);
      if (principal > bal) principal = bal;
      bal = round2(bal - principal);
      rows.push({ n: i, payment: round2(principal + interest), interest, principal, balance: Math.max(0, bal) });
    }
    return rows;
  };
  var loanBalance = (loan) => {
    if (loan.payoffAmount != null) return 0;
    const rows = loanSchedule(loan);
    const paid = Math.min(Number(loan.paid) || 0, rows.length);
    const repaid = round2(rows.slice(0, paid).reduce((n4, row2) => n4 + row2.principal, 0));
    return round2(Math.max(0, (Number(loan.principal) || 0) - repaid));
  };
  var ASSET_LIVES = { vehicle: 84, equipment: 60, building: 300 };
  var assetKind = (o) => {
    const group = o && o.group || "Equipment";
    if (group === "Vehicles") return "vehicle";
    if (group === "Land") return "land";
    if (group === "Facilities" || group === "Residential" || group === "Commercial") return "building";
    return /^(truck|trailer|dump-trailer)/.test(String(o && o.itemId || "")) ? "vehicle" : "equipment";
  };
  var lifeOf = (o) => ASSET_LIVES[assetKind(o)] || 60;
  var monthlyDep = (o) => assetKind(o) === "land" ? 0 : round2((Number(o && o.price) || 0) / lifeOf(o));
  var ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  var monthsBooked = (o, asOf = /* @__PURE__ */ new Date()) => {
    if (assetKind(o) === "land") return 0;
    const bought = o && o.at ? new Date(o.at) : asOf;
    if (Number.isNaN(bought.getTime())) return 0;
    const months = (asOf.getFullYear() - bought.getFullYear()) * 12 + (asOf.getMonth() - bought.getMonth()) + 1;
    return Math.max(0, Math.min(months, lifeOf(o)));
  };
  var depreciationOf = (o, asOf = /* @__PURE__ */ new Date()) => round2(Math.min(Number(o && o.price) || 0, monthlyDep(o) * monthsBooked(o, asOf)));
  var bookValueOf = (o, asOf = /* @__PURE__ */ new Date()) => round2((Number(o && o.price) || 0) - depreciationOf(o, asOf));
  var REVENUE_BY_TRADE = { roofing: "4000", siding: "4010", stone: "4020", solar: "4030", hvac: "4040", electrical: "4050", plumbing: "4060", steam: "4070", carpentry: "4080", drywall: "4090", welding: "4110", windows: "4120", eavestrough: "4130", painting: "4140", insulation: "4150", concrete: "4160" };
  var EXPENSE_CODES = {
    Materials: "5000",
    Fuel: "6200",
    Vehicles: "6200",
    Insurance: "6600",
    "Rent & yard": "6500",
    Office: "6100",
    Tools: "6100",
    Software: "6100",
    Licences: "6600",
    Travel: "6400",
    Other: "6100"
  };
  var accountList = () => {
    const b = books();
    const custom = (b.customAccounts || []).filter((a) => a && a.code && !ACCOUNTS.some((x) => x.code === a.code));
    return [...ACCOUNTS, ...custom];
  };
  var acct = (code) => accountList().find((a) => a.code === code) || { code, name: code, type: "asset" };
  var books = () => {
    const s2 = get();
    s2.accounting = s2.accounting || {};
    const b = s2.accounting;
    b.journal = b.journal || [];
    b.meetings = b.meetings || [];
    b.answers = b.answers || {};
    b.actionItems = b.actionItems || [];
    b.clock = b.clock || (/* @__PURE__ */ new Date()).toISOString();
    b.auto = b.auto || false;
    b.nextWeekly = b.nextWeekly || new Date(Date.now() + 7 * 864e5).toISOString();
    b.nextCheckin = b.nextCheckin || new Date(Date.now() + 4 * 36e5).toISOString();
    b.seq = b.seq || 0;
    b.loans = b.loans || [];
    b.trips = b.trips || [];
    b.expenses = b.expenses || [];
    b.supplierPayments = b.supplierPayments || [];
    b.customAccounts = b.customAccounts || [];
    b.budgets = b.budgets || {};
    b.bank = b.bank || { cleared: {}, statementDate: todayISO(), statementBalance: 0, initialized: false, lastReconciledAt: null };
    b.bank.cleared = b.bank.cleared || {};
    b.bank.statementDate = b.bank.statementDate || todayISO();
    b.bank.statementBalance = round2(Number(b.bank.statementBalance) || 0);
    return b;
  };
  var OVERHEAD_DEFAULT = [
    { id: "hosting", label: "Website hosting & SSL", vendor: "Cloud host", category: "Technology", amount: 45, day: 3, code: "6100" },
    { id: "domain", label: "Domain renewals", vendor: "Registrar", category: "Technology", amount: 22, day: 5, code: "6100" },
    { id: "workspace", label: "Email & workspace", vendor: "Google Workspace", category: "Technology", amount: 42, day: 1, code: "6100" },
    { id: "accounting-software", label: "Accounting software", vendor: "QuickBooks", category: "Technology", amount: 65, day: 2, code: "6100" },
    { id: "crm", label: "CRM & job software", vendor: "Jobber", category: "Technology", amount: 89, day: 4, code: "6100" },
    { id: "cloud", label: "Cloud backup & storage", vendor: "Backblaze", category: "Technology", amount: 28, day: 6, code: "6100" },
    { id: "phone", label: "Business phone & data", vendor: "Rogers", category: "Technology", amount: 72, day: 8, code: "6100" },
    { id: "internet", label: "Business internet", vendor: "Telus", category: "Utilities", amount: 115, day: 10, code: "6450" },
    { id: "power", label: "Electricity", vendor: "ENMAX", category: "Utilities", amount: 145, day: 12, code: "6450" },
    { id: "gas", label: "Natural gas", vendor: "ATCO", category: "Utilities", amount: 95, day: 14, code: "6450" },
    { id: "water", label: "Water & waste", vendor: "City utilities", category: "Utilities", amount: 68, day: 16, code: "6450" },
    { id: "insurance", label: "Liability & cyber insurance", vendor: "Wawanesa", category: "Insurance", amount: 215, day: 18, code: "6600", gst: false },
    { id: "processing", label: "Card processing fees", vendor: "Stripe", category: "Online business", amount: 85, day: 20, code: "6320" },
    { id: "ads", label: "Online advertising", vendor: "Google Ads", category: "Online business", amount: 300, day: 22, code: "6150" },
    { id: "office", label: "Office & shipping supplies", vendor: "Staples", category: "Office", amount: 55, day: 25, code: "6100" },
    { id: "bank", label: "Bank & payment fees", vendor: "ATB", category: "Finance", amount: 35, day: 28, code: "6300", gst: false }
  ];
  var ensureOverhead = (b) => {
    b.overhead = b.overhead || {};
    if (!Array.isArray(b.overhead.bills) || !b.overhead.bills.length) {
      b.overhead.bills = get().cleanSlate ? [] : OVERHEAD_DEFAULT.map((x) => ({ ...x, active: true }));
    }
    b.overhead.months = b.overhead.months || {};
    b.overhead.cra = b.overhead.cra || {};
    b.overhead.gst = b.overhead.gst || {};
    b.overhead.salary = b.overhead.salary || {};
    return b.overhead;
  };
  var overheadBills = () => {
    const oh = ensureOverhead(books());
    return oh.bills.map((x) => ({ ...x, active: x.active !== false }));
  };
  var overheadTotal = () => round2(overheadBills().filter((x) => x.active).reduce((n4, x) => n4 + (Number(x.amount) || 0), 0));
  var overheadGst = (bill) => {
    const gross = round2(Number(bill.amount) || 0);
    if (bill.gst === false) return 0;
    const net = round2(gross / (1 + GST_RATE2));
    return round2(gross - net);
  };
  var monthKeyNow = () => todayISO().slice(0, 7);
  /* Post a month's bills, salary and tax inside that month, not on whatever day
     the office happens to close it. Otherwise a year of overheads lands in one
     month and every GST period except the last one looks empty. */
  var monthEnd = (key) => {
    const [y, m] = String(key).split("-").map(Number);
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  };
  var monthLabel = (key) => (/* @__PURE__ */ new Date(`${key}-01T12:00:00`)).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
  /* The office adds up the books it holds, so revenue, materials, crew labour and
     the sales commission do not depend on the page this device has read. Every
     other entry stays as the journal on this device has it. */
  var officeBooks = () => typeof officeBooksSums === "function" ? officeBooksSums() : null;
  /* The thirteen-week forecast the office works out from every invoice, job,
     bill, loan and GST period it holds. A phone that has read one page shows the
     whole thirteen weeks when the office has answered. */
  var officeForecast = () => {
    const f = typeof officeForecastSums === "function" ? officeForecastSums() : null;
    return f && Array.isArray(f.weeks) && f.weeks.length === 13 ? f : null;
  };
  /* The entries the invoice ledger writes: the invoice, its commission, and the
     job's materials and crew labour. The office's figures replace those. */
  var invoiceLedgerEntry = (entry) => {
    const key = String(entry && entry.key || "");
    return /^inv:.*:(issue|commission)$/.test(key) || /^job:.*:(materials|labour)$/.test(key);
  };
  /* The cost entries the office posts from its own records: the expenses, the
     trips, the month's overhead bills, the owner salary and the 11% income tax
     set-aside. A device entry with one of these keys is left out of the half
     the device keeps, so no account counts it twice. */
  var costLedgerEntry = (entry) => /^(oh-|owner-salary-|cra-tax-|cra-fund-|cra-pay-|trip:|exp:)/.test(String(entry && entry.key || ""));
  /* The last four kinds of entry the office posts from its own records: a loan's
     advance, payoff and payments, a bank activity line, a GST remittance and a
     manual journal entry. A device entry with one of these keys is left out of
     the half the device keeps, so no account counts it twice. */
  var closingLedgerEntry = (entry) => {
    const key = String(entry && entry.key || "");
    return /^(loan:|bank:|gst-(fund|remit)-|manual:|manual-rev:|manual-bank:|supplier-pay:|sales-pay:|sales-expense:|dispute:|receipt:|bankimp:)/.test(key) || key === "opening";
  };
  /* True when the office posted this entry, so a device leaves its own copy out
     of the books. The four older kinds are posted from the record lists; the
     newer ones \u2014 the supplier payout, the sales desk, the receipt paid back,
     the credit note, the statement feed, the typed bank line, the manual entry
     and its reversal \u2014 are posted only when the office holds the exact entry,
     so a row it has not saved yet still counts on this device. */
  var officeKeyPosted = (entry) => {
    const key = String(entry && entry.key || "");
    if (!/^(supplier-pay:|sales-pay:|sales-expense:|dispute:|receipt:|bankimp:|manual-bank:|manual:|manual-rev:)/.test(key) && key !== "opening") return true;
    const ledger = typeof officeLedgerSums === "function" ? officeLedgerSums() : null;
    const posted = ledger && Array.isArray(ledger.posted) ? ledger.posted : [];
    return posted.indexOf(key) >= 0;
  };
  /* The money the P&L reads, by account code. `month` is a YYYY-MM key, or null
     for the whole book. */
  /* Add up the office's daily buckets between two dates, inclusive. Used by the
     income statement date filter so any month, quarter or custom range reads
     the same office figures as the whole book. */
  var aggregateBooksDays = (days, from, to) => {
    if (!days || typeof days !== "object") return null;
    const out = { revenue: 0, byTrade: {}, byAccount: {}, procurement: 0, office: 0, materials: 0, labour: 0, commission: 0, wages: 0, employer: 0, gstCollected: 0, gstItc: 0, cashIn: 0, cashOut: 0, costs: true, closing: true };
    const keys = ["procurement", "office", "materials", "labour", "commission", "wages", "employer", "gstCollected", "gstItc", "cashIn", "cashOut"];
    let found = false;
    Object.keys(days).forEach((key) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
      if (from && key < from) return;
      if (to && key > to) return;
      const part = days[key];
      if (!part) return;
      found = true;
      keys.forEach((k) => { out[k] = round2((out[k] || 0) + (Number(part[k]) || 0)); });
      Object.entries(part.byTrade || {}).forEach(([k, v]) => { out.byTrade[k] = round2((out.byTrade[k] || 0) + (Number(v) || 0)); });
      Object.entries(part.byAccount || {}).forEach(([k, v]) => { out.byAccount[k] = round2((out.byAccount[k] || 0) + (Number(v) || 0)); });
    });
    if (!found) return null;
    out.revenue = round2(Object.values(out.byTrade).reduce((n4, v) => n4 + v, 0) + out.procurement + out.office);
    return out;
  };
  var booksFigures = (period) => {
    const office = officeBooks();
    const isRange = Boolean(period && typeof period === "object");
    const month = typeof period === "string" ? period : "";
    const from = isRange && /^\d{4}-\d{2}-\d{2}$/.test(String(period.from || "")) ? period.from : "";
    const to = isRange && /^\d{4}-\d{2}-\d{2}$/.test(String(period.to || "")) ? period.to : "";
    let part = null;
    if (office) {
      if (isRange) part = from || to ? aggregateBooksDays(office.days, from, to) : office.total;
      else if (month) part = (office.months || {})[month];
      else part = office.total;
    }
    const useOffice = Boolean(part && Number.isFinite(Number(part.revenue)));
    const useCosts = Boolean(part && part.costs);
    const useClosing = Boolean(part && part.closing);
    const totals = {};
    books().journal.forEach((entry) => {
      const date = String(entry.date || "").slice(0, 10);
      if (month && !date.startsWith(month)) return;
      if (isRange && (from || to)) {
        if (from && date < from) return;
        if (to && date > to) return;
      }
      if (useOffice && invoiceLedgerEntry(entry)) return;
      if (useCosts && costLedgerEntry(entry)) return;
      if (useClosing && closingLedgerEntry(entry) && officeKeyPosted(entry)) return;
      (entry.lines || []).forEach((line) => {
        totals[line.code] = round2((totals[line.code] || 0) + (Number(line.dr) || 0) - (Number(line.cr) || 0));
      });
    });
    const extra = {};
    if (useOffice) {
      Object.entries(part.byTrade || {}).forEach(([trade, amount]) => {
        const code = REVENUE_BY_TRADE[trade] || "4000";
        extra[code] = round2((extra[code] || 0) + (Number(amount) || 0));
      });
      if (Number(part.procurement)) extra["4250"] = round2((extra["4250"] || 0) + Number(part.procurement));
      if (Number(part.office)) extra["4270"] = round2((extra["4270"] || 0) + Number(part.office));
    }
    return {
      useOffice,
      totals,
      extra,
      materials: useOffice ? Number(part.materials) || 0 : 0,
      labour: useOffice ? Number(part.labour) || 0 : 0,
      commission: useOffice ? Number(part.commission) || 0 : 0,
      wages: useOffice ? Number(part.wages) || 0 : 0,
      employer: useOffice ? Number(part.employer) || 0 : 0,
      /* The expenses, trips and posted overhead the office adds up, by account
         code, so the profit and loss reads the same money as the trial balance. */
      byAccount: useOffice ? part.byAccount || {} : {},
      noCost: office && Number(office.noCost) ? Number(office.noCost) : 0
    };
  };
  /* What one account holds, in the sign the P&L reads it: revenue as a credit,
     cost and expense as a debit. */
  var accountAmount = (code, type, fig) => {
    if (type === "revenue") return round2(-(fig.totals[code] || 0) + (fig.extra[code] || 0) - ((fig.byAccount && fig.byAccount[code]) || 0));
    if (type === "cogs") return round2((fig.totals[code] || 0) + (code === "5000" ? fig.materials : code === "5100" ? fig.labour : 0) + ((fig.byAccount && fig.byAccount[code]) || 0));
    if (type === "expense") return round2((fig.totals[code] || 0) + (code === "6000" ? fig.commission : 0) + (code === "6020" ? fig.wages || 0 : 0) + (code === "6030" ? fig.employer || 0 : 0) + ((fig.byAccount && fig.byAccount[code]) || 0));
    return round2(fig.totals[code] || 0);
  };
  var monthBaseNet = (key) => {
    const fig = booksFigures(key);
    let revenue = 0;
    let cogs = 0;
    let expenses = 0;
    accountList().forEach((a) => {
      /* The taxable base leaves out the owner's salary and the tax provision,
         and 6900 is the non-deductible half of meals and personal costs, which
         cannot reduce tax either. */
      if (a.code === "6010" || a.code === "6910" || a.code === "6900") return;
      if (a.type === "revenue") revenue += accountAmount(a.code, "revenue", fig);
      else if (a.type === "cogs") cogs += accountAmount(a.code, "cogs", fig);
      else if (a.type === "expense") expenses += accountAmount(a.code, "expense", fig);
    });
    return round2(revenue - cogs - expenses);
  };
  /* Cash movements the books post must move the money in the app at the same
     moment, or the two drift apart and need a bridging account. */
  var storeBank = (delta) => {
    const s2 = get();
    s2.store = s2.store || { funds: 0, city: "Calgary", owned: [] };
    s2.store.funds = round2((Number(s2.store.funds) || 0) + (Number(delta) || 0));
    return s2.store.funds;
  };
  var postOverheadMonth = (key) => {
    const b = books();
    const oh = ensureOverhead(b);
    if (oh.months[key]) return null;
    const date = monthEnd(key);
    let total = 0;
    let itc = 0;
    let count = 0;
    overheadBills().filter((x) => x.active).forEach((bill) => {
      const gross = round2(Number(bill.amount) || 0);
      const gst = overheadGst(bill);
      const entry = post(
        `oh-${key}-${bill.id}`,
        date,
        `${monthLabel(key)} overhead \u2014 ${bill.label} (${bill.vendor})`,
        "Overhead",
        [
          { code: bill.code, dr: round2(gross - gst) },
          ...gst ? [{ code: "1200", dr: gst }] : [],
          { code: "1000", cr: gross }
        ]
      );
      if (entry) {
        total = round2(total + gross);
        itc = round2(itc + gst);
        count += 1;
      }
    });
    oh.months[key] = { at: (/* @__PURE__ */ new Date()).toISOString(), total, itc, count };
    storeBank(-total);
    save();
    return { total, itc, count };
  };
  /* Alberta CCPC, 2026: 9% federal small business rate + 2% Alberta = 11%. */
  var CRA_SHARE = 0.11;
  var OWNER_SALARY_SHARE = 0.025;
  var OWNER_ROLE = "Owner / administrator";
  var ownerSalaryForMonth = (key) => {
    const oh = ensureOverhead(books());
    if (oh.salary[key]) return { amount: oh.salary[key].amount, net: oh.salary[key].net, posted: oh.salary[key] };
    const net = monthBaseNet(key);
    return { amount: round2(Math.max(0, net) * OWNER_SALARY_SHARE), net, posted: null };
  };
  var postOwnerSalaryMonth = (key) => {
    const b = books();
    const oh = ensureOverhead(b);
    if (oh.salary[key]) return null;
    const salary = ownerSalaryForMonth(key);
    if (salary.amount <= 0) return { amount: 0, net: salary.net };
    const date = monthEnd(key);
    post(
      `owner-salary-${key}`,
      date,
      `Owner salary \u2014 ${ownerShort()} \xB7 2.5% of ${monthLabel(key)} net income`,
      "Owner",
      [{ code: "6010", dr: salary.amount }, { code: "1000", cr: salary.amount }]
    );
    oh.salary[key] = { at: (/* @__PURE__ */ new Date()).toISOString(), amount: salary.amount, net: salary.net };
    storeBank(-salary.amount);
    save();
    return { amount: salary.amount, net: salary.net };
  };
  var craForMonth = (key) => {
    const oh = ensureOverhead(books());
    if (oh.cra[key]) return { amount: oh.cra[key].amount, net: oh.cra[key].net, posted: oh.cra[key] };
    const salary = ownerSalaryForMonth(key);
    const net = round2(monthBaseNet(key) - salary.amount);
    return { amount: round2(Math.max(0, net) * CRA_SHARE), net, salary, posted: null };
  };
  var postCraMonth = (key) => {
    const b = books();
    const oh = ensureOverhead(b);
    if (oh.cra[key]) return null;
    const c = craForMonth(key);
    if (c.amount <= 0) return { amount: 0, net: c.net };
    const amount = c.amount;
    const date = monthEnd(key);
          post(`cra-tax-${key}`, date, `Income tax \u2014 11% of ${monthLabel(key)} net income after owner salary (9% federal + 2% Alberta)`, "CRA", [{ code: "6910", dr: amount }, { code: "2220", cr: amount }]);
            post(`cra-fund-${key}`, date, `Transfer to tax account \u2014 income tax ${monthLabel(key)}`, "Tax account", [{ code: "1010", dr: amount }, { code: "1000", cr: amount }]);
          post(`cra-pay-${key}`, date, `Income tax payment \u2014 ${monthLabel(key)}`, "CRA", [{ code: "2220", dr: amount }, { code: "1010", cr: amount }]);
    oh.cra[key] = { at: (/* @__PURE__ */ new Date()).toISOString(), amount, net: c.net };
    storeBank(-amount);
    save();
    return { amount, net: c.net };
  };
  /* The GST collected and the input tax credits, worked out from every invoice
     and job the office holds. The two lines the invoice ledger writes \u2014 the
     tax on each invoice and the tax on each job's materials \u2014 are replaced by the
     office's figures. Every other line (overhead bills, trips, expenses, customer
     credits and remittances already filed) stays as this device has it. */
  var gstTwoMonth = (month) => {
    const key = String(month || "").slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) return null;
    return `${key.slice(0, 4)}-P${Math.ceil(Number(key.slice(5, 7)) / 2)}`;
  };
  /* The tax the whole office collected and the credits it claimed, added up on
     the office from its own ledger entries by month. A remittance clears tax
     already filed, so it moves the amount still owing but is not activity of
     the period it lands in. */
  var gstBooks = (endMonth = null) => {
    const office = officeBooks();
    const ledger = typeof officeLedgerSums === "function" ? officeLedgerSums() : null;
    const tax = ledger && ledger.gst;
    const useOffice = Boolean(tax && Number.isFinite(Number(tax.collected)) && Number.isFinite(Number(tax.itc)));
    let collected = 0;
    let itc = 0;
    const periods = {};
    const periodOf = (month) => {
      const key = gstTwoMonth(month);
      if (!key) return null;
      periods[key] = periods[key] || { sales: 0, collected: 0, itc: 0 };
      return periods[key];
    };
    if (useOffice) {
      const months = tax.months || {};
      Object.keys(months).filter((month) => !endMonth || month <= endMonth).forEach((month) => {
        const part = months[month] || {};
        collected = round2(collected + (Number(part.collected) || 0) - (Number(part.remitCollected) || 0));
        itc = round2(itc + (Number(part.itc) || 0) - (Number(part.remitItc) || 0));
        const period = periodOf(month);
        if (period) {
          period.collected = round2(period.collected + (Number(part.collected) || 0));
          period.itc = round2(period.itc + (Number(part.itc) || 0));
        }
      });
    } else {
      books().journal.forEach((entry) => {
        const month = String(entry.date || "").slice(0, 7);
        if (endMonth && month > endMonth) return;
        /* A remittance clears the tax already filed, so it moves the amount
           still owing but is not activity of the period it lands in. */
        const period = /^gst-(remit|fund)-/.test(String(entry.key || "")) ? null : periodOf(month);
        entry.lines.forEach((line) => {
          const code = String(line.code || "");
          if (code === "2100") {
            const value = round2((Number(line.cr) || 0) - (Number(line.dr) || 0));
            collected = round2(collected + value);
            if (period) period.collected = round2(period.collected + value);
          } else if (code === "1200") {
            const value = round2((Number(line.dr) || 0) - (Number(line.cr) || 0));
            itc = round2(itc + value);
            if (period) period.itc = round2(period.itc + value);
          } else if (/^4/.test(code)) {
            const value = round2((Number(line.cr) || 0) - (Number(line.dr) || 0));
            if (period) period.sales = round2(period.sales + value);
          }
        });
      });
    }
    /* The money billed in each period, from the office's own invoices. */
    if (useOffice) {
      const months = (office && office.months) || {};
      Object.keys(months).filter((month) => !endMonth || month <= endMonth).forEach((month) => {
        const period = periodOf(month);
        if (period) period.sales = round2(period.sales + (Number(months[month].revenue) || 0));
      });
    }
    return { useOffice, collected: round2(collected), itc: round2(itc), net: round2(collected - itc), periods, noCost: office && office.noCost ? Number(office.noCost) || 0 : 0 };
  };
  /* The cash movement of the whole office, by source and by month, added up on
     the office from its own ledger entries. A device that has read one page
     shows the same lines as an office with every record. */
  var cashBooks = () => {
    const office = officeBooks();
    const ledger = typeof officeLedgerSums === "function" ? officeLedgerSums() : null;
    const sums = ledger && ledger.cash;
    const bySource = sums && sums.bySource && Object.keys(sums.bySource).length ? sums.bySource : null;
    const useOffice = Boolean(bySource);
    return {
      office: useOffice,
      bySource: bySource || {},
      months: (sums && sums.months) || {},
      receipts: useOffice ? round2(Number(bySource.receipt) || 0) : 0,
      payouts: useOffice ? round2(-(Number(bySource.payout) || 0)) : 0,
      deviceReceipts: 0,
      devicePayouts: 0,
      noCost: office && office.noCost ? Number(office.noCost) || 0 : 0
    };
  };
  var gstPeriodNow = () => {
    const d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-P${Math.floor(d.getMonth() / 2) + 1}`;
  };
  var gstPeriodMonths = (key) => {
    const [year, p] = String(key).split("-P");
    const start = (Number(p) - 1) * 2;
    return Array.from({ length: 2 }, (_, i) => `${year}-${String(start + i + 1).padStart(2, "0")}`);
  };
  var gstPeriodDue = (key) => {
    const [year, p] = String(key).split("-P");
    const endMonth = (Number(p) - 1) * 2 + 1;
    return new Date(Number(year), endMonth + 2, 0).toISOString().slice(0, 10);
  };
  var gstForPeriod = (key) => {
    const months = gstPeriodMonths(key);
    /* Every invoice and job the office holds, up to the last day of the period,
       less the tax already remitted. A refund period keeps its input tax credits
       in the account and they come off the next return, which is how the CRA
       net-tax calculation actually works. */
    const fig = gstBooks(months[months.length - 1]);
    return { key, months, collected: fig.collected, itc: fig.itc, net: fig.net, due: gstPeriodDue(key), office: fig.useOffice };
  };
  var postGstPeriod = (key) => {
    const b = books();
    const oh = ensureOverhead(b);
    if (oh.gst[key]) return null;
    const p = gstForPeriod(key);
    if (p.net <= 0) return { amount: 0, period: p };
    const date = p.due;
    const line = (code, dr) => dr >= 0 ? { code, dr } : { code, cr: -dr };
    post(`gst-fund-${key}`, date, `Transfer to tax account \u2014 GST ${key}`, "Tax account", [{ code: "1010", dr: p.net }, { code: "1000", cr: p.net }]);
    /* The remittance clears both sides of the GST account for everything filed to
       this period \u2014 the tax collected and the input tax credits claimed \u2014 and
       leaves the net in cash. Clearing only the net used to leave 2100 and 1200
       both carrying the credits for ever. */
    post(`gst-remit-${key}`, date, `GST remittance to CRA \u2014 ${key}`, "CRA", [
      line("2100", p.collected),
      line("1200", -p.itc),
      { code: "1010", cr: p.net }
    ]);
    oh.gst[key] = { at: (/* @__PURE__ */ new Date()).toISOString(), amount: p.net, collected: p.collected, itc: p.itc, due: p.due };
    storeBank(-p.net);
    save();
    return { amount: p.net, period: p };
  };
  var entryNo = (b) => `JE-${String(++b.seq).padStart(4, "0")}`;
  var post = (key, date, memo, ref, lines, source = "office") => {
    const b = books();
    if (b.journal.some((e) => e.key === key)) return null;
    const clean8 = lines.map((l) => ({ code: l.code, dr: round2(Number(l.dr) || 0), cr: round2(Number(l.cr) || 0) })).filter((l) => l.dr || l.cr);
    const dr = round2(clean8.reduce((n4, l) => n4 + l.dr, 0));
    const cr = round2(clean8.reduce((n4, l) => n4 + l.cr, 0));
    if (Math.abs(dr - cr) > 9e-3) {
      console.warn(`Journal entry ${key} does not balance: debits ${dr}, credits ${cr}`);
      return null;
    }
    const entry = { id: entryNo(b), key, date, at: (/* @__PURE__ */ new Date()).toISOString(), memo, ref, source, lines: clean8, total: dr };
    b.journal.unshift(entry);
    return entry;
  };
  var invoiceTotal = (inv) => {
    const stored = Number(inv?.total);
    if (Number.isFinite(stored) && stored > 0) return round2(stored);
    return round2((Number(inv?.amount) || 0) + gstOf(inv?.amount));
  };
  var gstOf = (amount) => round2((Number(amount) || 0) * GST_RATE2);
  var roofingLines = (w) => {
    const qty = w.matQty || {};
    if (Object.values(qty).some((v) => (Number(v) || 0) > 0)) return { qty, cost: w.matCost || {} };
    try {
      const typed = w.counts && Number(w.counts.bundles) > 0 ? Math.max(1, Math.round(Number(w.counts.bundles))) : null;
      const tk = takeoff({ id: w.id, title: w.title, areaSqft: w.areaSqft, bundles: w.bundles, roofType: w.roofType, pitch: w.pitch, product: w.product, wastePct: w.wastePct }, typed);
      return { qty: tk.matQty || {}, cost: Object.fromEntries(MATERIALS.map((m) => [m.id, m.cost])) };
    } catch {
      return { qty: {}, cost: {} };
    }
  };
  /* The ordered takeoff quantities already include the waste allowance, so this
     is the material subtotal before GST, the same as the purchase orders. */
  var jobMaterialCost = (w) => {
    const roofing = !w.trade || w.trade === "roofing";
    const { qty, cost } = roofing ? roofingLines(w) : { qty: w.matQty || {}, cost: w.matCost || {} };
    return round2(Object.entries(qty).reduce((n4, [k, q]) => {
      const listCost = Number((MATERIALS.find((m) => m.id === k) || {}).cost) || 0;
      const unit = Number(cost[k]) || listCost;
      return n4 + (Number(q) || 0) * unit;
    }, 0));
  };
  /* The supplier's bill is the sent purchase orders: each order has its own
     subtotal and 5% GST, and the supplier invoices those exact figures. Use
     them for the materials cost, input tax credit and payable so a cent of
     per-order rounding can never leave a job a penny short of "paid in full". */
  var jobMaterialBill = (w) => {
    const id = w && w.id;
    const pos = (get().purchaseOrders || []).filter((p) => p && p.woId === id && ["sent", "received"].includes(p.status));
    if (pos.length) {
      const purchase = round2(pos.reduce((n4, p) => n4 + (Number(p.subtotal) || 0), 0));
      const itc = round2(pos.reduce((n4, p) => n4 + (p.gst != null ? Number(p.gst) || 0 : round2((Number(p.subtotal) || 0) * GST_RATE2)), 0));
      const total = round2(pos.reduce((n4, p) => n4 + (Number(p.total) || 0), 0));
      if (purchase > 0 && Math.abs(total - round2(purchase + itc)) < 0.01) return { purchase, itc, total };
    }
    const purchase = round2(jobMaterialCost(w));
    const itc = round2(purchase * GST_RATE2);
    return { purchase, itc, total: round2(purchase + itc) };
  };
  var contractValue = (w) => {
    if (!w || !w.auction?.winnerId) return 0;
    const bid = (w.auction.bids || []).find((b) => b.status === "won") || (w.auction.bids || []).find((b) => b.contractorId === w.auction.winnerId);
    const perBundle = bid ? bid.perBundle != null ? Number(bid.perBundle) : (Number(bid.amount) || 0) / Math.max(1, Number(w.bundles) || 1) : 0;
    const bidTotal2 = bid ? round2(perBundle * Math.max(1, Number(w.bundles) || 1)) : 0;
    if (!w.trade || w.trade === "roofing") {
      const sold = Number(w.estimate) || 0;
      const pool = Math.max(0, round2(sold * (1 - tigerPctFor(w.trade) - SALES_COMMISSION_PCT) - jobMaterialCost(w)));
      return bidTotal2 || pool;
    }
    return bidTotal2;
  };
  /* What each job still owes its materials supplier: the bill raised by the invoice
     (a 2050 credit) less the supplier payments booked against that job. */
  var supplierBalances = () => {
    const s2 = get();
    const rows = {};
    books().journal.forEach((e) => {
      const ref = String(e.ref || "");
      if (!/^WO-/.test(ref)) return;
      e.lines.forEach((l) => {
        if (l.code !== "2050") return;
        rows[ref] = rows[ref] || { woId: ref, billed: 0, paid: 0 };
        rows[ref].billed = round2(rows[ref].billed + (Number(l.cr) || 0));
        rows[ref].paid = round2(rows[ref].paid + (Number(l.dr) || 0));
      });
    });
    return Object.values(rows).map((r) => {
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === r.woId) || {};
      return { ...r, address: w.address || "", trade: w.trade || "roofing", owing: round2(r.billed - r.paid) };
    }).filter((r) => r.billed || r.paid).sort((a, c) => c.owing - a.owing);
  };
  /* What each job still owes its contractor: the labour accrual on 2000 less the
     payouts booked against that job. */
  var contractorBalances = () => {
    const rows = {};
    books().journal.forEach((e) => {
      const ref = String(e.ref || "");
      if (!/^WO-/.test(ref)) return;
      e.lines.forEach((l) => {
        if (l.code !== "2000") return;
        rows[ref] = rows[ref] || { woId: ref, owed: 0, paid: 0 };
        rows[ref].owed = round2(rows[ref].owed + (Number(l.cr) || 0));
        rows[ref].paid = round2(rows[ref].paid + (Number(l.dr) || 0));
      });
    });
    return Object.values(rows).map((r) => ({ ...r, balance: round2(r.owed - r.paid) })).filter((r) => r.balance > 5e-3).sort((a, c) => c.balance - a.balance);
  };
  var commissionOwing = () => {
    const row2 = balances()["2300"] || { dr: 0, cr: 0 };
    return round2((Number(row2.cr) || 0) - (Number(row2.dr) || 0));
  };
  var DAY_MS = 864e5;
  var isoOf = (d) => new Date(d).toISOString().slice(0, 10);
  var plusDays = (iso, days) => isoOf(new Date(`${String(iso || todayISO()).slice(0, 10)}T12:00:00Z`).getTime() + days * DAY_MS);
  /* Thirteen weeks forward, read from the books rather than typed in: customer
     invoices by due date, holdback when its holdback period closes, supplier bills,
     contractor payouts, commissions, GST, the monthly bills on their billing day
     and the loan payments. */
  var cashForecast = () => {
    const office2 = officeForecast();
    if (office2) return office2;
    const today = todayISO();
    const start = new Date(`${today}T12:00:00Z`);
    const monday = new Date(start.getTime() - (start.getUTCDay() + 6) % 7 * DAY_MS);
    const weeks = Array.from({ length: 13 }, (_, i) => {
      const from = new Date(monday.getTime() + i * 7 * DAY_MS);
      return { index: i, start: isoOf(from), end: isoOf(new Date(from.getTime() + 6 * DAY_MS)), inflow: 0, outflow: 0, items: [] };
    });
    const weekOf = (iso) => {
      const t = new Date(`${String(iso || today).slice(0, 10)}T12:00:00Z`).getTime();
      if (!Number.isFinite(t)) return 0;
      const i = Math.floor((t - monday.getTime()) / (7 * DAY_MS));
      return i < 0 ? 0 : i > 12 ? -1 : i;
    };
    const add = (kind, iso, label, amount, source) => {
      const value = round2(amount);
      if (value <= 5e-3) return;
      const i = weekOf(iso);
      if (i < 0) return;
      const w = weeks[i];
      if (kind === "in") w.inflow = round2(w.inflow + value);
      else w.outflow = round2(w.outflow + value);
      w.items.push({ label, amount: value, kind, source, date: String(iso || "").slice(0, 10) });
    };
    const holds = holdbackRegister();
    const heldByJob = /* @__PURE__ */ new Map();
    receivables().rows.forEach((r) => {
      const inv = r.inv || {};
      const due = inv.due && /^\d{4}-\d{2}-\d{2}/.test(String(inv.due)) ? String(inv.due).slice(0, 10) : plusDays(inv.issued || today, 30);
      const hb = holds.find((h) => h.w.id === inv.woId);
      let held = 0;
      if (hb && hb.release) {
        const already = heldByJob.get(hb.w.id) || 0;
        held = round2(Math.min(r.total, Math.max(0, round2(hb.holdback - already))));
        if (held > 5e-3) heldByJob.set(hb.w.id, round2(already + held));
      }
      add("in", due, `Invoice ${inv.id || ""}${inv.customer ? ` \xB7 ${inv.customer}` : ""}`.trim(), round2(r.total - held), "customer");
    });
    heldByJob.forEach((held, jobId) => {
      const hb = holds.find((h) => h.w.id === jobId);
      if (hb && hb.release && held > 5e-3) add("in", hb.release, `Holdback released \xB7 ${jobId}`.trim(), held, "customer");
    });
    supplierBalances().forEach((s2b) => add("out", today, `Supplier bill \xB7 ${s2b.woId}`, s2b.owing, "supplier"));
    contractorBalances().forEach((c) => add("out", today, `Contractor payout \xB7 ${c.woId}`, c.balance, "contractor"));
    add("out", today, "Sales commissions payable", commissionOwing(), "sales");
    const gst = gstForPeriod(gstPeriodNow());
    if (gst.net > 5e-3) add("out", gst.due, `GST remittance \xB7 ${gst.key}`, gst.net, "tax");
    const bills = overheadBills();
    for (let m = 0; m < 4; m += 1) {
      const month = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + m, 1, 12));
      const year = month.getUTCFullYear();
      const monthNo = month.getUTCMonth();
      const lastDay = new Date(Date.UTC(year, monthNo + 1, 0)).getUTCDate();
      bills.filter((b) => b.active !== false).forEach((bill) => {
        const day = Math.min(Math.max(1, Number(bill.day) || 1), lastDay);
        const at = `${year}-${String(monthNo + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        if (at < today) return;
        add("out", at, `${bill.label} \xB7 ${bill.vendor || "office"}`, Number(bill.amount) || 0, "office");
      });
    }
    debtSummary().rows.forEach((row2) => {
      if (!row2.next || !row2.nextDue) return;
      let at = String(row2.nextDue).slice(0, 10);
      if (at < today) at = today;
      for (let i = 0; i < 13 && at <= weeks[12].end; i += 1) {
        add("out", at, `Loan payment \xB7 ${row2.loan.name || row2.product.name}`, row2.next.payment, "bank");
        at = plusDays(at, 30);
      }
    });
    let running = round2(Number(get().store?.funds) || 0);
    const opening = running;
    const rows = weeks.map((w) => {
      const net = round2(w.inflow - w.outflow);
      running = round2(running + net);
      return { ...w, net, closing: running };
    });
    const low = rows.reduce((m, r) => r.closing < m.closing ? r : m, rows[0]);
    const short = rows.find((r) => r.closing < -5e-3) || null;
    const inflow = round2(rows.reduce((n4, r) => n4 + r.inflow, 0));
    const outflow = round2(rows.reduce((n4, r) => n4 + r.outflow, 0));
    return { today, weeks: rows, opening, closing: running, low, short, inflow, outflow, net: round2(inflow - outflow) };
  };
  /* Which portal each posting came from, so every desk can see its money in the
     ledger instead of keeping its own score. */
  var portalPostings = () => {
    const journal = books().journal;
    const groups = [
      { id: "customers", label: "Customers", test: (k) => /^inv:/.test(k) && !/:commission$/.test(k) },
      { id: "contractors", label: "Contractors", test: (k) => /^job:.*:(labour|payout|holdback-release)$/.test(k) },
      { id: "suppliers", label: "Suppliers", test: (k) => /^job:.*:materials$/.test(k) || /^supplier-pay:/.test(k) },
      { id: "sales", label: "Sales desk", test: (k) => /^inv:.*:commission$/.test(k) || /^sales-(pay|expense):/.test(k) },
      { id: "office", label: "Office & overhead", test: (k) => /^(oh-|owner-salary-)/.test(k) || /^(exp|cra|gst)-/.test(k) },
      { id: "bank", label: "Bank & lenders", test: (k) => k === "opening" || /^(bank|manual-bank|loan|asset|dep):/.test(k) }
    ];
    return groups.map((g) => {
      const rows = journal.filter((e) => g.test(String(e.key || "")));
      return { id: g.id, label: g.label, entries: rows.length, cash: round2(rows.reduce((n4, e) => n4 + cashMovementOf(e), 0)) };
    });
  };
  var cashCard = () => {
    const f = cashForecast();
    return `<div class="card">
      <div class="card-head"><h3>Cash \xB7 next 13 weeks</h3><div class="right">${badge(f.short ? "Short week" : "Covered", f.short ? "warn" : "ok")}</div></div>
      ${kv("Cash today", money(f.opening))}
      ${kv("Lowest balance", `${money(f.low.closing)} \xB7 ${fmtDate(f.low.start)}`)}
      ${kv("First short week", f.short ? `${fmtDate(f.short.start)} \xB7 ${money(f.short.closing)}` : "None in 13 weeks")}
      ${kv("13-week net", money(f.net))}
      <button class="btn sm subtle mt10" data-action="acct-tab" data-id="cashflow">${icon("chart")}Open the forecast</button>
      <div class="tiny dim mt8">Built by the office from every customer invoice, contractor payout, supplier bill, GST period and monthly overhead on the books.</div>
    </div>`;
  };
  /* The same forecast, sized for the dashboard: the four numbers that matter and
     a way into the full thirteen weeks. */
  var cashGlanceCard = () => {
    const f = cashForecast();
    return `<div class="card">
      <div class="card-head"><h3>${icon("chart")}Cash \xB7 next 13 weeks</h3><div class="right">${badge(f.short ? "Short week" : "Covered", f.short ? "warn" : "ok")}</div></div>
      <div class="col gap6">
        <div class="between small"><span class="muted">Cash today</span><b class="num">${money(f.opening)}</b></div>
        <div class="between small"><span class="muted">Lowest point</span><b class="num">${money(f.low.closing)}</b></div>
        <div class="between small"><span class="muted">Lowest week</span><b>${fmtDate(f.low.start)}</b></div>
        <div class="between small"><span class="muted">First short week</span><b>${f.short ? fmtDate(f.short.start) : "None in 13 weeks"}</b></div>
      </div>
      <div class="btn-row mt12"><a class="btn sm ghost" href="#/accounting">${icon("chart")}Open the forecast</a></div>
    </div>`;
  };
  var postSalesExpense = ({ id, date, amount, account, name, memo, gst, payable }) => {
    const value = round2(Number(amount) || 0);
    if (!id || value <= 0 || !account) return null;
    /* The sales desk enters the receipt total including GST, so the expense and
       the input tax credit are posted separately instead of treating the tax
       as part of the expense. */
    const gstPart = gst != null ? round2(Number(gst) || 0) : round2(value * GST_RATE2 / (1 + GST_RATE2));
    const net = round2(value - gstPart);
    const entry = post(`sales-expense:${id}`, date || todayISO(), `Sales expense \u2014 ${name || "associate"} \u2014 ${memo || ""}`.trim(), id, [
      { code: account, dr: net },
      ...gstPart > 0 ? [{ code: "1200", dr: gstPart }] : [],
      { code: payable ? "2300" : "1000", cr: value }
    ], "sales");
    if (entry) {
      if (!payable) storeBank(-value);
      save();
    }
    return entry;
  };
  var postSalesCommission = ({ id, date, amount, name, memo }) => {
    const value = round2(Number(amount) || 0);
    if (!id || value <= 0) return null;
    const entry = post(`sales-pay:${id}`, date || todayISO(), `Subcontractor commission \u2014 ${name || "associate"}`.trim(), id, [
      { code: "2300", dr: value },
      { code: "1000", cr: value }
    ], "sales");
    if (entry) {
      storeBank(-value);
      save();
    }
    return entry;
  };
  var postCustomerCredit = ({ id, date, amount, customer, memo }) => {
    const gross = round2(Number(amount) || 0);
    if (!id || gross <= 0) return null;
    const gst = round2(gross * GST_RATE2 / (1 + GST_RATE2));
    const net = round2(gross - gst);
    const entry = post(`dispute:${id}:credit`, String(date || todayISO()).slice(0, 10), `Customer credit \u2014 ${id}${customer ? ` \xB7 ${customer}` : ""}${memo ? ` \xB7 ${memo}` : ""}`, id, [
      { code: "5200", dr: net },
      ...gst ? [{ code: "2100", dr: gst }] : [],
      { code: "1000", cr: gross }
    ], "dispute");
    if (entry) save();
    return entry;
  };
  var postTigerStoreEntries = (s2) => {
    const ts = s2 && s2.tigerStore ? s2.tigerStore : {};
    const orders = Array.isArray(ts.orders) ? ts.orders : [];
    orders.forEach((o) => {
      if (!o || !o.id || o.pay === "xp") return;
      const due = round2(Number(o.amountDue) || 0);
      const creditUsed = round2(Number(o.creditUsed) || 0);
      const total = round2(due + creditUsed);
      if (total <= 0) return;
      const date = String(o.at || todayISO()).slice(0, 10);
      const lines = [
        ...(due > 0 ? [{ code: "1100", dr: due }] : []),
        ...(creditUsed > 0 ? [{ code: "2250", dr: creditUsed }] : []),
        { code: "4180", cr: total }
      ];
      post(`store-order:${o.id}:sale`, date, `Tiger Striped Store sale \u2014 ${o.itemName || "item"} \xB7 ${o.id}${o.buyerName ? ` \xB7 ${o.buyerName}` : ""}`, o.id, lines, "store");
      if (o.status === "Returned") {
        const rdate = String(o.returnedAt || date).slice(0, 10);
        if (creditUsed > 0) {
          post(`store-order:${o.id}:return-credit`, rdate, `Tiger Striped Store return credit restored \u2014 ${o.id}`, o.id, [
            { code: "4180", dr: creditUsed },
            { code: "2250", cr: creditUsed }
          ], "store");
        }
        if (due > 0 && !o.paidAt) {
          post(`store-order:${o.id}:return-due`, rdate, `Tiger Striped Store return \u2014 ${o.id}`, o.id, [
            { code: "4180", dr: due },
            { code: "1100", cr: due }
          ], "store");
        }
      }
    });
    const creditLog = Array.isArray(ts.creditLedger) ? ts.creditLedger : [];
    creditLog.forEach((e) => {
      if (!e || !e.id || !["admin-add", "admin-remove"].includes(e.kind)) return;
      const amount = round2(Math.abs(Number(e.amount) || 0));
      if (!(amount > 0)) return;
      const date = String(e.at || todayISO()).slice(0, 10);
      if (e.kind === "admin-add") {
        post(`store-credit:${e.id}`, date, `Store credit added \u2014 ${e.email}${e.note ? ` \xB7 ${e.note}` : ""}`, e.id, [
          { code: "6170", dr: amount },
          { code: "2250", cr: amount }
        ], "store");
      } else {
        post(`store-credit:${e.id}`, date, `Store credit taken away \u2014 ${e.email}${e.note ? ` \xB7 ${e.note}` : ""}`, e.id, [
          { code: "2250", dr: amount },
          { code: "6170", cr: amount }
        ], "store");
      }
    });
  };
  var reconcile = () => {
    const s2 = get();
    const b = books();
    if (b.version !== 16) {
      /* A newer book rebuilds the entries this device posts, but the entries
         the office holds are not its to drop: the statement feed, the typed
         bank lines and the manual entries stay so an upgrade never removes
         money the office has already booked. */
      b.journal = b.journal.filter((e) => closingLedgerEntry(e));
      b.seq = 0;
      b.version = 16;
      b.openingCash = null;
    }
    /* The day the books were opened, so the office can tell an asset the books
       already held from one bought since. The opening entry itself is built from
       the cash side below, because the assets at cost are the office's own
       entries now. */
    b.openedAt = b.openedAt || (/* @__PURE__ */ new Date()).toISOString();
    const oh = ensureOverhead(b);
    Object.keys(oh.months || {}).forEach((key) => {
      (oh.bills || []).forEach((bill) => {
        const entry = b.journal.find((e) => e.key === `oh-${key}-${bill.id}`);
        if (!entry || bill.gst === false || entry.lines.some((l) => l.code === "1200")) return;
        const gst = overheadGst(bill);
        const line2 = entry.lines.find((l) => l.code === String(bill.code) && Number(l.dr) > 0);
        if (!gst || !line2 || Number(line2.dr) < gst) return;
        line2.dr = round2(Number(line2.dr) - gst);
        entry.lines.push({ code: "1200", dr: gst, cr: 0 });
        entry.gstSplitAt = (/* @__PURE__ */ new Date()).toISOString();
      });
    });
    /* The assets bought since the opening and every month's depreciation are the
       office's own entries now, built from the owned list it holds, so the copies
       this device built are dropped and nothing is counted twice. */
    b.journal = b.journal.filter((e) => !/^(asset:|dep:)/.test(String(e.key || "")));
    /* The stamp carries the job's cost build too, so re-measuring a job or
       deleting its invoice reposts the materials and labour instead of leaving
       the old accrual behind. */
    const invoiceStamp = (inv) => {
      const job = (s2.roofing?.workOrders || []).find((x) => x.id === inv.woId);
      const escrow = (s2.escrows || []).find((e) => e && e.invoiceId === inv.id);
      const escrowStamp = escrow ? JSON.stringify([
        escrow.id,
        round2(Number(escrow.amount) || 0),
        round2(Number(escrow.funded) || 0),
        round2(Number(escrow.materialReleased) || 0),
        round2(Number(escrow.releasedAmount) || 0),
        String(escrow.status || ""),
        String(escrow.fundedAt || escrow.createdAt || ""),
        String(escrow.materialReleasedAt || ""),
        String(escrow.releasedAt || ""),
        escrowEventsFor(escrow).map((x) => [x.kind, String(x.at || ""), round2(Number(x.amount) || 0)])
      ]) : "";
      return JSON.stringify([
        inv.id,
        round2(Number(inv.amount) || 0),
        round2(Number(inv.procurement) || 0),
        round2(Number(inv.officeFee) || 0),
        String(inv.status || ""),
        String(inv.issued || ""),
        String(inv.depositPaidAt || ""),
        round2(Number(inv.depositAmountPaid) || 0),
        job ? jobMaterialCost(job) : 0,
        job ? (s2.purchaseOrders || []).filter((p) => p && p.woId === job.id).map((p) => [p.id, p.status, round2(Number(p.subtotal) || 0), round2(Number(p.gst) || 0), round2(Number(p.total) || 0)]).sort() : [],
        job ? round2(Number(job.contractorPaidAmount) || contractValue(job)) : 0,
        escrowStamp
      ]);
    };
    const invoiceSig = (s2.invoices || []).map(invoiceStamp).sort().join("|");
    if (b.invoiceSig !== invoiceSig) {
      b.journal = b.journal.filter((e) => !String(e.key || "").startsWith("inv:") && !String(e.key || "").startsWith("escrow:") && !/:(materials|labour)$/.test(String(e.key || "")));
      b.invoiceSig = invoiceSig;
    }
    (s2.invoices || []).forEach((inv) => {
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === inv.woId);
      const trade = w && w.trade || "roofing";
      const amount = round2(Number(inv.amount) || 0);
      const gst = gstOf(amount);
      const issued = inv.issued || todayISO();
      const procFee = round2(Math.min(amount, Math.max(0, Number(inv.procurement) || 0)));
      const officeFee = round2(Math.min(Math.max(0, amount - procFee), Math.max(0, Number(inv.officeFee) || 0)));
      const tradeRevenue = round2(Math.max(0, amount - procFee - officeFee));
      post(`inv:${inv.id}:issue`, issued, `Invoice ${inv.id} \u2014 ${inv.customer || ""} \xB7 ${inv.address || ""}`, inv.id, [
        { code: "1100", dr: invoiceTotal(inv) },
        { code: REVENUE_BY_TRADE[trade] || "4000", cr: tradeRevenue },
        ...procFee ? [{ code: "4250", cr: procFee }] : [],
        ...officeFee ? [{ code: "4270", cr: officeFee }] : [],
        { code: "2100", cr: gst }
      ], "invoice");
      if (w) {
        /* The purchase is the ordered material subtotal (waste is already in the
           takeoff quantities), and GST is 5% of that purchase price. The payable
           is built from the two rounded debits so the entry balances to the cent
           instead of being silently dropped. */
        const bill = jobMaterialBill(w);
        const purchase = bill.purchase;
        const itc = bill.itc;
        post(`job:${w.id}:materials`, issued, `Materials \u2014 ${w.id} \xB7 ${w.address || ""}`, w.id, [
          { code: "5000", dr: purchase },
          ...itc ? [{ code: "1200", dr: itc }] : [],
          { code: "2050", cr: round2(purchase + itc) }
        ], "purchase");
        /* Match job costing: a paid manual job may have no auction award, but the
           cash left the account, so the labour accrual has to be posted too. */
        const labour = round2(Number(w.contractorPaidAmount) || contractValue(w));
        if (labour) {
          post(`job:${w.id}:labour`, issued, `Subcontractor contract \u2014 ${w.id} \xB7 ${w.address || ""}`, w.id, [
            { code: "5100", dr: labour },
            { code: "2000", cr: labour }
          ], "accrual");
        }
      }
      const commission = round2(tradeRevenue * SALES_COMMISSION_PCT);
      post(`inv:${inv.id}:commission`, issued, `Sales commission 8% \xB7 ${inv.id}`, inv.id, [
        { code: "6000", dr: commission },
        { code: "2300", cr: commission }
      ], "accrual");
      const total = invoiceTotal(inv);
      const escrow = (s2.escrows || []).find((e) => e && e.invoiceId === inv.id);
      if (escrow) {
        escrowEventsFor(escrow).forEach((event, index2) => {
          const amount = round2(Number(event.amount) || 0);
          if (!(amount > 5e-3)) return;
          const when = String(event.at || escrow.createdAt || inv.issued || issued).slice(0, 10);
          const key = `escrow:${inv.id}:${index2}:${event.kind}`;
          if (event.kind === "funded" || event.kind === "top-up") {
            post(key, when, `${event.kind === "top-up" ? "Change order top-up" : "Customer escrow funded"} \u2014 ${inv.id}`, inv.id, [
              { code: "1050", dr: amount },
              { code: "2410", cr: amount }
            ], "receipt");
            return;
          }
          if (event.kind === "materials" || event.kind === "released") {
            post(key, when, `Escrow paid out ${event.kind === "materials" ? "for materials" : "on job completion"} \u2014 ${inv.id}`, inv.id, [
              { code: "2410", dr: amount },
              { code: "1100", cr: amount },
              { code: "1000", dr: amount },
              { code: "1050", cr: amount }
            ], "payout");
            return;
          }
          /* The customer's savings refund leaves the escrow account, not the
             operating account, so it clears the escrow payable and escrow cash. */
          if (event.kind === "refund") {
            post(key, when, `Escrow savings refunded to customer \u2014 ${inv.id}`, inv.id, [
              { code: "2410", dr: amount },
              { code: "1050", cr: amount }
            ], "payout");
          }
        });
      }
      const depositPaid = inv.depositPaidAt ? round2(Math.min(total, Number(inv.depositAmountPaid) || 0)) : 0;
      if (depositPaid > 5e-3) {
        post(`inv:${inv.id}:deposit`, String(inv.depositPaidAt).slice(0, 10), `Customer payment on signing ${inv.id} \xB7 ${inv.depositMethod || "card"}`, inv.id, [
          { code: "1000", dr: depositPaid },
          { code: "1100", cr: depositPaid }
        ], "receipt");
      }
      if (String(inv.status) === "paid" && !(round2(Number(escrow && escrow.funded) || 0) > 5e-3)) {
        const paidOn = inv.paidAt ? String(inv.paidAt).slice(0, 10) : issued;
        const balancePaid = round2(total - depositPaid);
        if (balancePaid > 5e-3) {
          post(`inv:${inv.id}:paid`, paidOn, `Customer payment ${inv.id} \xB7 ${inv.method || "card"}`, inv.id, [
            { code: "1000", dr: balancePaid },
            { code: "1100", cr: balancePaid }
          ], "receipt");
        }
      }
    });
    (s2.roofing?.workOrders || []).forEach((w) => {
      if (!w.contractorPaidAt) return;
      const paid = round2(Number(w.contractorPaidAmount) || contractValue(w));
      if (!paid) return;
      const retained = round2(Number(w.contractorHoldback) || 0);
      const cash = w.contractorPaidCash != null ? round2(Number(w.contractorPaidCash) || 0) : round2(paid - retained);
      const toolDeducted = round2(Number(w.contractorToolDeliveryDeducted) || 0);
      post(`job:${w.id}:payout`, String(w.contractorPaidAt).slice(0, 10), `Subcontractor paid \u2014 ${w.id} \xB7 ${w.address || ""}${toolDeducted ? ` \xB7 less ${money(toolDeducted)} tool delivery deducted` : ""}`, w.id, [
        { code: "2000", dr: paid },
        { code: "1000", cr: cash },
        ...retained ? [{ code: "2200", cr: retained }] : [],
        ...toolDeducted ? [{ code: "2350", cr: toolDeducted }] : []
      ], "payout");
      if (retained && w.contractorHoldbackReleasedAt) {
        post(`job:${w.id}:holdback-release`, String(w.contractorHoldbackReleasedAt).slice(0, 10), `Contractor holdback released \u2014 ${w.id} \xB7 ${w.address || ""}`, w.id, [
          { code: "2200", dr: retained },
          { code: "1000", cr: retained }
        ], "payout");
      }
    });
    /* Tool Delivery: a partner's completed rides are added together and taken off
       their payout. The deduction clears the clearing account into Tool Delivery
       revenue. The driver payout leaves cash and is a Tool Delivery cost. */
    b.journal = b.journal.filter((e) => !String(e.key || "").startsWith("tool-delivery:"));
    (s2.toolDelivery?.requests || []).forEach((r) => {
      if (!r || !r.id) return;
      const q = r.rate || {};
      if (r.partnerDeductedAt) {
        const charged = round2(Number(r.partnerDeductedAmount != null ? r.partnerDeductedAmount : q.customerTotal) || 0);
        if (charged > 0) {
          post(`tool-delivery:${r.id}:charge`, String(r.partnerDeductedAt).slice(0, 10), `Tool delivery charge deducted from partner payout \u2014 ${r.id} \xB7 ${r.party || r.requestedByName || "Partner"}${r.partnerDeductedPayoutId ? ` \xB7 ${r.partnerDeductedPayoutId}` : ""}`, r.id, [
            { code: "2350", dr: charged },
            { code: "4280", cr: charged }
          ], "payout");
        }
      }
      if (r.payoutStatus === "Paid" && r.paidAt) {
        const driverPay = round2(Number(q.driverPay) || 0);
        if (driverPay > 0) {
          post(`tool-delivery:${r.id}:payout`, String(r.paidAt).slice(0, 10), `Tool delivery driver paid \u2014 ${r.id} \xB7 ${r.driverName || r.driverId || "driver"}${r.autoPaidAtCompletion ? " \xB7 released on job completion" : ""}`, r.id, [
            { code: "5110", dr: driverPay },
            { code: "1000", cr: driverPay }
          ], "payout");
        }
      }
    });
    /* Paying a materials supplier settles the bill the invoice raised: the payable
       comes off 2050 and the money leaves the operating account. A payment is only
       posted while the job's materials bill is still on the books. */
    (b.supplierPayments || []).forEach((p) => {
      const amount = round2(Number(p && p.amount) || 0);
      if (!p || !p.id || amount <= 0) return;
      if (p.woId && !b.journal.some((e) => e.key === `job:${p.woId}:materials`)) return;
      const w = (s2.roofing?.workOrders || []).find((x) => x.id === p.woId);
      post(`supplier-pay:${p.id}`, String(p.at || todayISO()).slice(0, 10), `Supplier paid \u2014 ${p.supplier || "materials"}${p.woId ? ` \xB7 ${p.woId}` : ""}${w && w.address ? ` \xB7 ${w.address}` : ""}${p.note ? ` \xB7 ${p.note}` : ""}`, p.woId || "Supplier", [
        { code: "2050", dr: amount },
        { code: "1000", cr: amount }
      ], "payout");
    });
    (s2.roofing?.disputes || []).forEach((d) => {
      const r = d && d.resolution;
      if (!r || r.cashRefund == null) return;
      const key = `dispute:${d.id}:credit`;
      const cash = round2(Number(r.cashRefund) || 0);
      const booked = b.journal.find((e) => e.key === key);
      if (booked && round2(booked.total) !== cash) b.journal = b.journal.filter((e) => e.key !== key);
    });
    (s2.roofing?.disputes || []).forEach((d) => {
      const r = d && d.resolution;
      const amount = round2(Number(r && r.amount) || 0);
      if (!r || amount <= 0 || r.method === "invoice" || r.method === "talk") return;
      const cash = r.cashRefund != null ? round2(Number(r.cashRefund) || 0) : amount;
      if (cash <= 0) return;
      postCustomerCredit({ id: d.id, date: d.resolvedAt || r.at, amount: cash, customer: d.customer, memo: "refund" });
    });
    (s2.salesDesk?.payouts || []).forEach((p) => {
      const amount = round2(Number(p && p.amount) || 0);
      if (!p || !p.id || amount <= 0) return;
      post(`sales-pay:${p.id}`, String(p.date || todayISO()).slice(0, 10), `Subcontractor commission \u2014 ${p.name || "associate"}${p.woId ? ` \xB7 ${p.woId}` : ""}`, p.id, [
        { code: "2300", dr: amount },
        { code: "1000", cr: amount }
      ], "sales");
    });
    (s2.salesDesk?.expenses || []).forEach((x) => {
      const amount = round2(Number(x && x.amount) || 0);
      if (!x || !x.id || !["Tiger", "associate"].includes(x.paidBy) || amount <= 0) return;
      const gstPart = x.gst != null ? round2(Number(x.gst) || 0) : round2(amount * GST_RATE2 / (1 + GST_RATE2));
      const net = round2(amount - gstPart);
      /* A receipt paid personally by a sales associate is owed back to them
         (2300), not paid from the bank until the reimbursement payout runs. */
      const credit = x.paidBy === "associate" ? "2300" : "1000";
      post(`sales-expense:${x.id}`, String(x.date || todayISO()).slice(0, 10), `Sales expense \u2014 ${x.category || "expense"} \xB7 ${x.vendor || ""}`.trim(), x.id, [
        { code: x.account || "6100", dr: net },
        ...gstPart > 0 ? [{ code: "1200", dr: gstPart }] : [],
        { code: credit, cr: amount }
      ], "sales");
    });
    (s2.store?.ledger || []).slice().reverse().forEach((row2, i) => {
      const amount = round2(Number(row2.amount) || 0);
      const gst = round2(Number(row2.gst) || 0);
      const base = round2(row2.base != null ? Number(row2.base) || 0 : Math.max(0, amount - gst));
      if (!amount && !gst && !base) return;
      const note = String(row2.note || "");
      if (/job profit/i.test(note)) return;
      const key = `bank:${row2.at || i}:${amount}:${gst}:${note.slice(0, 24)}`;
      if (row2.kind === "deposit" || /partner funds top-up|funds added/i.test(note)) {
        if (amount > 0) post(key, row2.at ? String(row2.at).slice(0, 10) : todayISO(), note || "Partner funds top-up", "BANK", [
          { code: "1000", dr: amount },
          { code: "2150", cr: amount }
        ], "bank");
        return;
      }
      if (row2.kind === "gift-card") {
        if (amount > 0) post(key, row2.at ? String(row2.at).slice(0, 10) : todayISO(), note || "Gift card sale", "STORE", [
          { code: "1000", dr: amount },
          { code: "2250", cr: amount }
        ], "store");
        return;
      }
      if (row2.kind === "store-ar") {
        if (amount > 0) post(key, row2.at ? String(row2.at).slice(0, 10) : todayISO(), note || "Store order payment", "STORE", [
          { code: "1000", dr: amount },
          { code: "1100", cr: amount }
        ], "store");
        return;
      }
      if (row2.kind === "store-refund") {
        const refund = Math.abs(amount);
        if (refund > 0) post(key, row2.at ? String(row2.at).slice(0, 10) : todayISO(), note || "Store order refund", "STORE", [
          { code: "4180", dr: refund },
          { code: "1000", cr: refund }
        ], "store");
        return;
      }
      if (row2.kind === "ad-charge" || /advertising tier|partner advertising/i.test(note)) {
        const gross = round2(amount || base + gst);
        if (gross > 0) post(key, row2.at ? String(row2.at).slice(0, 10) : todayISO(), note || "Partner advertising", "AD", [
          { code: "1000", dr: gross },
          { code: "4190", cr: base },
          { code: "2100", cr: gst }
        ], "store");
        return;
      }
      let code = "4300";
      if (/bid fee/i.test(note)) code = "4200";
      else if (/subscription|seat/i.test(note)) code = "4100";
      else if (["Land", "Facilities", "Equipment", "Residential", "Commercial"].includes(row2.category)) return;
      else if (/catalogue|purchase|asset/i.test(note)) return;
      else if (/dispute|credit|refund/i.test(note)) code = "5200";
      else if (/fuel|vehicle/i.test(note)) code = "6200";
      else if (/software|office|tool/i.test(note)) code = "6100";
      if ((code === "4100" || code === "4200") && gst > 0) {
        const gross = round2(amount || base + gst);
        post(key, row2.at ? String(row2.at).slice(0, 10) : todayISO(), note || "Partner charge", "BANK", row2.cash === false ? [{ code: "2150", dr: gross }, { code, cr: base }, { code: "2100", cr: gst }] : [{ code: "1000", dr: gross }, { code, cr: base }, { code: "2100", cr: gst }], "bank");
        return;
      }
      if (!amount) return;
      post(key, row2.at ? String(row2.at).slice(0, 10) : todayISO(), note || "Bank activity", "BANK", amount > 0 ? [{ code: "1000", dr: amount }, { code, cr: amount }] : [{ code, dr: Math.abs(amount) }, { code: "1000", cr: Math.abs(amount) }], "bank");
    });
    postTigerStoreEntries(s2);
    (b.loans || []).forEach((loan) => {
      const opened = String(loan.openedAt || todayISO()).slice(0, 10);
      const account = loanProduct(loan.productId).account;
      post(`loan:${loan.id}:draw`, opened, `Loan advance \u2014 ${loan.name || loanProduct(loan.productId).name} \xB7 ${loan.lender || ""}`, loan.id, [
        { code: "1000", dr: loan.principal },
        { code: account, cr: loan.principal }
      ], "loan");
      const rows = loanSchedule(loan).slice(0, Math.min(Number(loan.paid) || 0, loanSchedule(loan).length));
      if (loan.payoffAmount) {
        post(`loan:${loan.id}:payoff`, String(loan.closedAt || todayISO()).slice(0, 10), `Loan paid off early \u2014 ${loan.name || ""}`, loan.id, [
          { code: account, dr: loan.payoffAmount },
          { code: "1000", cr: loan.payoffAmount }
        ], "loan");
      }
      rows.forEach((row2) => {
        const when = addDays(opened, row2.n * 30);
        post(`loan:${loan.id}:pay:${row2.n}`, when, `Loan payment ${row2.n}/${loan.months} \u2014 ${loan.name || ""}`, loan.id, [
          ...row2.principal ? [{ code: account, dr: row2.principal }] : [],
          ...row2.interest ? [{ code: "6300", dr: row2.interest }] : [],
          { code: "1000", cr: row2.payment }
        ], "loan");
      });
    });
    (b.trips || []).forEach((t) => {
      const fuel = round2(Number(t.fuel) || 0);
      const meals = round2(Number(t.meals) || 0);
      const lodging = round2(Number(t.lodging) || 0);
      const other = round2(Number(t.other) || 0);
      const total = round2(fuel + meals + lodging + other);
      if (!total) return;
      /* Fuel, lodging and meals all carry 5% GST. The input tax credit on meals is
         limited to 50%, but the full GST is still paid out of the bank. */
      const gstPaid = round2((fuel + lodging + meals) * GST_RATE2);
      const gst = round2((fuel + lodging + meals * 0.5) * GST_RATE2);
      const deductible = t.deductible === false ? 0 : round2(fuel + lodging + other + meals * 0.5);
      post(`trip:${t.id}`, String(t.at || todayISO()).slice(0, 10), `Trip \u2014 ${t.from || ""} to ${t.to || ""}${t.jobId ? ` \xB7 ${t.jobId}` : ""}`, t.id, [
        { code: "6400", dr: deductible },
        { code: "6900", dr: round2(total - deductible + (gstPaid - gst)) },
        ...gst ? [{ code: "1200", dr: gst }] : [],
        { code: "1000", cr: round2(total + gstPaid) }
      ], "trip");
    });
    (b.expenses || []).forEach((x) => {
      const amount = round2(Number(x.amount) || 0);
      if (!amount) return;
      const gst = x.gstAmount != null ? round2(Number(x.gstAmount) || 0) : x.gst === false ? 0 : round2(amount * GST_RATE2);
      const code = x.deductible === false ? "6900" : EXPENSE_CODES[x.category] || "6100";
      /* A receipt photographed by a partner or an associate was paid out of
         their own pocket, so the credit side is the money the company owes
         them, never the bank. A company-card receipt still leaves the bank. */
      const paidFrom = x.paidBy === "partner" && x.partnerId ? "2150" : x.paidBy === "associate" ? "2300" : "1000";
      post(`exp:${x.id}`, String(x.at || todayISO()).slice(0, 10), `Expense \u2014 ${x.vendor || x.category || "Office"}${x.note ? ` \xB7 ${x.note}` : ""}`, x.id, [
        { code, dr: amount },
        ...gst ? [{ code: "1200", dr: gst }] : [],
        { code: paidFrom, cr: round2(amount + gst) }
      ], "expense");
    });
    /* A receipt a partner paid for out of their own pocket sits in partner funds
       until the office pays it back. That payment clears the liability and leaves
       the bank, in one entry, so the two never drift apart. */
    (s2.receiptScans || []).filter((r) => r && r.paidAt && r.personKind === "partner").forEach((r) => {
      const amount = round2(Number(r.credited) || 0);
      if (!amount) return;
      post(`receipt:${r.id}:paid`, String(r.paidAt).slice(0, 10), `Receipts paid back \u2014 ${r.personName || ""} \xB7 ${r.vendor || ""}`, r.id, [
        { code: "2150", dr: amount },
        { code: "1000", cr: amount }
      ], "reimbursement");
    });
    /* Cash is the journal's own figure. The opening balance is set once, the
       first time the file is built: the money on hand less everything the
       journal can explain. Every later cash event moves the money in the same
       breath as the entry, so the bank and the ledger agree with nothing carried
       forward. If they ever part company, the bank reconciliation says so
       instead of hiding it in a plug account. */
    /* The assets bought since the opening and their depreciation are the
       office's own entries now, so the copies this device built are dropped
       before the cash plug reads the journal. */
    b.journal = b.journal.filter((e) => !/^(asset:|dep:)/.test(String(e.key || "")));
    const activityCash = round2(b.journal.filter((e) => e.key !== "opening").reduce((n4, e) => n4 + e.lines.reduce((m, l) => m + (l.code === "1000" ? l.dr - l.cr : 0), 0), 0));
    if (b.openingCash == null) b.openingCash = round2((Number(s2.store?.funds) || 0) - activityCash);
    b.journal = b.journal.filter((e) => e.key !== "cash:recon");
    /* The assets at cost are the office's own entries now, so this entry carries
       only the cash side: the money on hand less everything the journal can
       explain, with the owner's equity that paid for it. The plug still has to
       see the entries this device keeps. */
    const openingEntry = b.journal.find((e) => e.key === "opening");
    const openingCash = round2(Number(b.openingCash) || 0);
    const openingLines = Math.abs(openingCash) > 5e-3 ? [
      { code: "1000", dr: openingCash > 0 ? openingCash : 0, cr: openingCash < 0 ? -openingCash : 0 },
      { code: "3100", dr: openingCash < 0 ? -openingCash : 0, cr: openingCash > 0 ? openingCash : 0 }
    ] : [];
    if (openingEntry) {
      openingEntry.lines = openingLines;
      openingEntry.total = round2(openingLines.reduce((n4, l) => n4 + l.dr, 0));
    } else if (openingLines.length) {
      post("opening", todayISO(), "Opening balances \u2014 bank and assets at cost", "OPEN-1", openingLines, "opening");
    }
    const cashBook = round2(b.journal.reduce((n4, e) => n4 + e.lines.reduce((m, l) => m + (l.code === "1000" ? l.dr - l.cr : 0), 0), 0));
    if (!b.bank.initialized) {
      b.bank.cleared = Object.fromEntries(b.journal.map((e) => [e.id, true]));
      b.bank.statementBalance = round2(cashBook);
      b.bank.statementDate = todayISO();
      b.bank.initialized = true;
    } else if (!b.bank.manual) {
      /* The simulated statement is the ledger's own cash. Keep it in step unless
         the owner has typed a real statement balance in to reconcile against. */
      b.bank.statementBalance = round2(cashBook);
    }
    save();
    return b.journal;
  };
  var balances = () => {
    const map = {};
    books().journal.forEach((e) => e.lines.forEach((l) => {
      map[l.code] = map[l.code] || { code: l.code, dr: 0, cr: 0 };
      map[l.code].dr = round2(map[l.code].dr + l.dr);
      map[l.code].cr = round2(map[l.code].cr + l.cr);
    }));
    return map;
  };
  var signed = (row2) => row2 ? round2(row2.dr - row2.cr) : 0;
  /* The whole ledger, account by account: the office's own figures for every
     entry it posts, plus the entries this device still keeps. The trial balance,
     the balance sheet and the current year earnings all read this one book, so
     no two papers can tell a different story. */
  var ledgerBook = () => {
    const map = balances();
    /* The invoice side, the job costs, the payroll, the expenses, the last four
       kinds of entry (the loans, the bank activity, the GST remittances, the
       manual journal entries and the reversals of them) and the opening asset
       balances, the assets bought since and every month's depreciation come from
       the office. The rest of the journal \u2014 the opening cash line, the typed and
       imported bank feed, the sales payments and expenses, the supplier payouts,
       the partner receipt paybacks and the customer credit notes \u2014 is left out
       when the office holds it, so the two halves never count a line twice. */
    const officeLedger = typeof officeLedgerSums === "function" ? officeLedgerSums() : null;
    const officeAccounts = officeLedger && officeLedger.accounts && Object.keys(officeLedger.accounts).length ? officeLedger.accounts : null;
    const officeJobs = Boolean(officeLedger && officeLedger.jobCosts);
    const officeCosts = Boolean(officeLedger && officeLedger.costs);
    const officeClosing = Boolean(officeLedger && officeLedger.closing);
    /* The winning bid on a job, in the job's own units: the figure the ledger
       posts as the crew's contract when the job was not paid a typed amount. */
    const bidTotalOf = (w) => {
      const a = w && w.auction || {};
      if (!a.winnerId) return 0;
      const units = Math.max(1, Number(w.bundles) || 1);
      const bids = Array.isArray(a.bids) ? a.bids : [];
      const bid = bids.find((b) => b && b.status === "won") || bids.find((b) => b && String(b.contractorId) === String(a.winnerId));
      if (!bid) return 0;
      const per = bid.perBundle != null ? Number(bid.perBundle) : (Number(bid.amount) || 0) / units;
      return round2(per * units);
    };
    /* The office can cost a job from its own record when the job carries a
       measured quantity, or when the trade never takes its quantities from a
       takeoff, or when it was paid or won at a bid. The same rule runs on the
       office, so the two halves of an account never count a job twice. */
    const jobCostKnown = (w) => {
      const qty = w.matQty && typeof w.matQty === "object" ? w.matQty : {};
      const measured = Object.keys(qty).some((k) => Number(qty[k]) > 0) || Boolean(w.trade && w.trade !== "roofing");
      const paid = Number(w.contractorPaidAmount) || 0;
      return { measured, labour: measured || Boolean(paid) || Boolean(bidTotalOf(w)) };
    };
    /* True when the office posts the same lines as this entry, so the entry is
       left out of the device's half of the account. */
    const officeEntry = (e) => {
      const key = String(e && e.key || "");
      if (key.startsWith("inv:") || key.startsWith("escrow:")) return true;
      if (officeCosts && costLedgerEntry(e)) return true;
      if (officeClosing && closingLedgerEntry(e) && officeKeyPosted(e)) return true;
      if (!officeJobs) return false;
      const m = /^job:([^:]+):(materials|labour|payout|holdback-release)$/.exec(key);
      if (!m) return false;
      const w = (get().roofing?.workOrders || []).find((x) => x && String(x.id) === m[1]);
      if (!w) return true;
      const known = jobCostKnown(w);
      return m[2] === "materials" ? known.measured : known.labour;
    };
    const rest = {};
    if (officeAccounts) {
      books().journal.filter((e) => !officeEntry(e)).forEach((e) => e.lines.forEach((l) => {
        rest[l.code] = rest[l.code] || { dr: 0, cr: 0 };
        rest[l.code].dr = round2(rest[l.code].dr + (Number(l.dr) || 0));
        rest[l.code].cr = round2(rest[l.code].cr + (Number(l.cr) || 0));
      }));
    }
    const balanceOf = (code) => {
      if (!officeAccounts) return map[code] || { dr: 0, cr: 0 };
      const mine = rest[code] || { dr: 0, cr: 0 };
      const theirs = officeAccounts[code] || { dr: 0, cr: 0 };
      return { dr: round2(mine.dr + (Number(theirs.dr) || 0)), cr: round2(mine.cr + (Number(theirs.cr) || 0)) };
    };
    return { map, balanceOf, officeAccounts, officeJobs, officeCosts, officeClosing, officeLedger };
  };
  var trialBalance = () => {
    const book = ledgerBook();
    const rows = accountList().map((a) => {
      const r = book.balanceOf(a.code);
      return { ...a, dr: r.dr, cr: r.cr, bal: round2(r.dr - r.cr) };
    }).filter((r) => r.dr || r.cr);
    const dr = round2(rows.reduce((n4, r) => n4 + r.dr, 0));
    const cr = round2(rows.reduce((n4, r) => n4 + r.cr, 0));
    return {
      rows, dr, cr,
      balanced: Math.abs(dr - cr) < 0.01,
      officeInvoiceAccounts: book.officeAccounts ? Object.keys(book.officeAccounts).length : 0,
      officeJobs: book.officeJobs,
      officeCosted: book.officeJobs ? Number(book.officeLedger.costed) || 0 : 0,
      officeUncosted: book.officeJobs ? Number(book.officeLedger.uncosted) || 0 : 0,
      officeLoans: book.officeClosing ? Number(book.officeLedger.loans) || 0 : 0,
      officeBankLines: book.officeClosing ? Number(book.officeLedger.bankLines) || 0 : 0,
      officeGstPeriods: book.officeClosing ? Number(book.officeLedger.gstPeriods) || 0 : 0,
      officeManual: book.officeClosing ? Number(book.officeLedger.manual) || 0 : 0
    };
  };
  var profitAndLoss = (period) => {
    const fig = booksFigures(period || null);
    const revenue = accountList().filter((a) => a.type === "revenue").map((a) => ({ ...a, amount: accountAmount(a.code, "revenue", fig) })).filter((a) => a.amount);
    const cogs = accountList().filter((a) => a.type === "cogs").map((a) => ({ ...a, amount: accountAmount(a.code, "cogs", fig) })).filter((a) => a.amount);
    const expenses = accountList().filter((a) => a.type === "expense").map((a) => ({ ...a, amount: accountAmount(a.code, "expense", fig) })).filter((a) => a.amount);
    const rev = round2(revenue.reduce((n4, a) => n4 + a.amount, 0));
    const cogsTotal = round2(cogs.reduce((n4, a) => n4 + a.amount, 0));
    const expTotal = round2(expenses.reduce((n4, a) => n4 + a.amount, 0));
    const gross = round2(rev - cogsTotal);
    const net = round2(gross - expTotal);
    return { revenue, cogs, expenses, rev, cogsTotal, expTotal, gross, net, grossPct: rev ? gross / rev * 100 : 0, netPct: rev ? net / rev * 100 : 0, office: fig.useOffice, noCost: fig.noCost };
  };
  /* The earnings the balance sheet's own ledger builds: the revenue of every
     account less its costs, read from the same book as the trial balance, so the
     assets, the liabilities, the equity and the earnings always tie. */
  var ledgerNet = (book) => {
    const rows = book || ledgerBook();
    let net = 0;
    accountList().forEach((a) => {
      const bal = round2(signed(rows.balanceOf(a.code)));
      if (a.type === "revenue" || a.type === "cogs" || a.type === "expense") net -= bal;
    });
    return round2(net);
  };
  var balanceSheet = () => {
    const book = ledgerBook();
    const at = (code) => round2(signed(book.balanceOf(code)));
    const assets2 = accountList().filter((a2) => a2.type === "asset").map((a2) => ({ ...a2, amount: at(a2.code) })).filter((a2) => Math.abs(a2.amount) > 9e-3);
    const liabilities = accountList().filter((a2) => a2.type === "liability").map((a2) => ({ ...a2, amount: round2(-at(a2.code)) })).filter((a2) => Math.abs(a2.amount) > 9e-3);
    const equity = accountList().filter((a2) => a2.type === "equity").map((a2) => ({ ...a2, amount: round2(-at(a2.code)) })).filter((a2) => Math.abs(a2.amount) > 9e-3);
    const earn = ledgerNet(book);
    const a = round2(assets2.reduce((n4, x) => n4 + x.amount, 0));
    const l = round2(liabilities.reduce((n4, x) => n4 + x.amount, 0));
    const e = round2(equity.reduce((n4, x) => n4 + x.amount, 0) + earn);
    const ppe = {
      land: at("1400"),
      buildings: at("1450"),
      equipment: at("1500"),
      depBuildings: at("1490"),
      depEquipment: at("1590")
    };
    const bookValue = round2(ppe.land + ppe.buildings + ppe.equipment + ppe.depBuildings + ppe.depEquipment);
    const depTotal = round2(-(ppe.depBuildings + ppe.depEquipment));
    return { assets: assets2, liabilities, equity, earnings: earn, assetsTotal: a, liabilitiesTotal: l, equityTotal: e, ppe, bookValue, depTotal, office: Boolean(book.officeAccounts), officeAccounts: book.officeAccounts ? Object.keys(book.officeAccounts).length : 0, balanced: Math.abs(a - (l + e)) < 0.01 };
  };
  /* The GST position over the whole book: the tax collected on every invoice and
     the credits on every job the office holds, less what has been remitted. */
  var gstSummary = () => {
    const fig = gstBooks(null);
    return { collected: fig.collected, itc: fig.itc, net: fig.net, gstNo: GST_NO(), rate: GST_RATE2, office: fig.useOffice, noCost: fig.noCost, periods: fig.periods };
  };
  /* The office's own figures for what is owed, when it has them. */
  var officeReceivables = () => {
    const sums = typeof officeInvoiceSums === "function" ? officeInvoiceSums() : null;
    return sums ? { total: sums.outstanding, count: sums.unpaidCount } : null;
  };
  var receivables = () => {
    const s2 = get();
    const rows = (s2.invoices || []).filter((i) => i.status !== "paid").map((i) => {
      const issued = i.issued ? new Date(i.issued) : /* @__PURE__ */ new Date();
      const days = Math.max(0, Math.floor((Date.now() - issued.getTime()) / 864e5));
      /* The invoice's own total when it has one, and the amount plus GST when it
         does not. The office adds the owed money up by the same rule, so the
         books and the screens show one figure for what is owed. */
      const billed = invoiceTotal(i);
      const deposit = i.depositPaidAt ? round2(Math.min(billed, Number(i.depositAmountPaid) || 0)) : 0;
      const paid = invoicePaidAmount(i);
      return { inv: i, total: round2(Math.max(0, billed - paid)), deposit, days, bucket: days <= 30 ? "0\u201330 days" : days <= 60 ? "31\u201360 days" : "61+ days" };
    }).filter((r) => r.total > 5e-3);
    const total = round2(rows.reduce((n4, r) => n4 + r.total, 0));
    return { rows, total };
  };
  var jobCosting = () => {
    const s2 = get();
    return (s2.roofing?.workOrders || []).filter((w) => w.estimate).map((w) => {
      /* A job can be billed in progress claims, so its revenue is every invoice
         raised against it, not whichever one happens to be first on the list. */
      const invs = (s2.invoices || []).filter((i) => i.woId === w.id);
      const revenue = round2(invs.reduce((n4, i) => n4 + (Number(i.amount) || 0), 0));
      const procurement = round2(invs.reduce((n4, i) => n4 + (Number(i.procurement) || 0), 0));
      const officeFee = round2(invs.reduce((n4, i) => n4 + (Number(i.officeFee) || 0), 0));
      const sale = round2(revenue - procurement - officeFee);
      const materials = jobMaterialCost(w);
      const labour = round2(Number(w.contractorPaidAmount) || contractValue(w));
      const commission = round2(sale * SALES_COMMISSION_PCT);
      const tigerShare = round2(sale * tigerPctFor(w.trade || "roofing"));
      const profit = round2(revenue - materials - labour - commission);
      const tiger = round2(profit < 0 ? profit : tigerShare + procurement + officeFee);
      const lossBorne = profit < 0 ? round2(-profit) : 0;
      return { w, revenue, procurement, officeFee, sale, materials, labour, commission, tigerShare, tiger, lossBorne, profit, margin: revenue ? profit / revenue * 100 : 0, billed: invs.length > 0, holdback: round2(revenue * HOLDBACK_RATE) };
    }).filter((r) => r.billed).sort((a, b) => b.revenue - a.revenue);
  };
  var profitByTrade = () => {
    const rows = jobCosting();
    const map = /* @__PURE__ */ new Map();
    rows.forEach((r) => {
      const id = r.w.trade || "roofing";
      const row2 = map.get(id) || {
        id,
        label: tradeLabel(id),
        jobs: 0,
        revenue: 0,
        materials: 0,
        labour: 0,
        commission: 0,
        procurement: 0,
        officeFee: 0,
        profit: 0,
        tiger: 0,
        lossBorne: 0
      };
      row2.jobs += 1;
      row2.revenue = round2(row2.revenue + r.revenue);
      row2.materials = round2(row2.materials + r.materials);
      row2.labour = round2(row2.labour + r.labour);
      row2.commission = round2(row2.commission + r.commission);
      row2.procurement = round2((row2.procurement || 0) + (r.procurement || 0));
      row2.officeFee = round2((row2.officeFee || 0) + (r.officeFee || 0));
      row2.profit = round2(row2.profit + r.profit);
      row2.tiger = round2(row2.tiger + r.tiger);
      row2.lossBorne = round2((row2.lossBorne || 0) + r.lossBorne);
      map.set(id, row2);
    });
    const list2 = [...map.values()].map((row2) => ({
      ...row2,
      auction: round2(row2.profit - row2.tiger),
      margin: row2.revenue ? row2.profit / row2.revenue * 100 : 0
    })).sort((a, c) => c.profit - a.profit);
    const sum8 = (key) => round2(list2.reduce((n4, row2) => n4 + row2[key], 0));
    const total = {
      jobs: list2.reduce((n4, row2) => n4 + row2.jobs, 0),
      revenue: sum8("revenue"),
      materials: sum8("materials"),
      labour: sum8("labour"),
      commission: sum8("commission"),
      profit: sum8("profit"),
      tiger: sum8("tiger"),
      auction: sum8("auction"),
      margin: sum8("revenue") ? sum8("profit") / sum8("revenue") * 100 : 0
    };
    return { rows: list2, total };
  };
  var holdbackRegister = () => {
    const s2 = get();
    return jobCosting().filter((r) => {
      /* The statutory clock starts at substantial completion, not at invoice
         date. Jobs still in progress stay out of the register until a
         completion or acceptance date is on file. */
      const w = r.w;
      return Boolean(w.completedAt || w.completionAcceptance?.customerAt || w.completionAcceptance?.officeAt);
    }).map((r) => {
      const w = r.w;
      const base = w.completedAt || w.completionAcceptance?.customerAt || w.completionAcceptance?.officeAt;
      const lienDays = (w.trade || "roofing") === "concrete" ? 90 : LIEN_DAYS;
      const release = addDays(String(base).slice(0, 10), lienDays);
      const daysLeft = Math.max(0, Math.ceil((new Date(`${release}T12:00:00Z`).getTime() - Date.now()) / 864e5));
      return { ...r, release, daysLeft, lienDays, lienExpired: daysLeft === 0 };
    });
  };
  /* Procore's construction mechanics in one view: the prime contract plus its
     approved change orders, the billing and the holdback it carries, the
     commitments made to crews and suppliers, and the budget against what has
     actually been spent. Every figure comes from the ledger, the work order and
     the purchase orders, so nothing here is typed twice. */
  /* Month-end close. A closed month records the revenue, cost, net and cash it
     held on the day it was signed, refuses new manual postings dated inside it,
     and keeps the checklist that was true at the time. Automatic postings still
     rebuild from the jobs, so anything that lands in a closed month afterwards
     is flagged as a late posting instead of quietly rewriting history. */
  var monthKeyOf = (iso) => String(iso || todayISO()).slice(0, 7);
  var monthClosed = (iso) => (books().closes || {})[monthKeyOf(iso)] || null;
  var cashThrough = (iso) => round2(books().journal.filter((e) => String(e.date || "") <= String(iso).slice(0, 10)).reduce((n4, e) => n4 + cashMovementOf(e), 0));
  var monthPnl = (key) => {
    let revenue = 0;
    let cogs = 0;
    let expenses = 0;
    books().journal.filter((e) => String(e.date || "").startsWith(key)).forEach((e) => {
      (e.lines || []).forEach((l) => {
        const type = acct(l.code).type;
        const value = NORMAL_DEBIT.has(type) ? (Number(l.dr) || 0) - (Number(l.cr) || 0) : (Number(l.cr) || 0) - (Number(l.dr) || 0);
        if (type === "revenue") revenue += value;
        else if (type === "cogs") cogs += value;
        else if (type === "expense") expenses += value;
      });
    });
    return { revenue: round2(revenue), cogs: round2(cogs), expenses: round2(expenses), net: round2(revenue - cogs - expenses) };
  };
  /* Auto-send on close. The accountant gets the same package the manual
     export sends, without anyone remembering to export it. The address is
     stored once and the switch can be turned off from the same card. */
  var autoBooks = () => {
    const a = books().autoBooks || {};
    return { on: Boolean(a.on), to: String(a.to || books().exportEmail || "") };
  };
  var booksSendForMonth = async (key) => {
    const b = books();
    const cfg = autoBooks();
    const to = cfg.to;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return { ok: false, reason: "no-address", to };
    const data = booksPdfData();
    const pl = data.pl || {};
    const text = [
      "Hello,",
      "",
      `${monthLabel(key)} is closed in the books, and the full package is attached.`,
      "",
      `Revenue ${money(pl.rev || 0)} · net ${money(pl.net || 0)} · cash ${money(data.cash || 0)}`,
      `Receivables ${money(data.ar ? data.ar.total : 0)} · GST owing ${money(data.gst ? data.gst.net : 0)} · ${data.tb && data.tb.balanced ? "the trial balance agrees" : "the trial balance is out"}`,
      "",
      "The PDF carries the profit and loss, balance sheet, trial balance, GST, job margins and the holdback register, plus Tool Delivery driver payouts. The workbook and a backup file can be downloaded from the accounting screen.",
      "",
      "Tiger Striped"
    ].join("\n");
    let sent = null;
    try {
      sent = await deliverEmail({
        to,
        subject: `Tiger Striped books \u2014 ${monthLabel(key)} closed`,
        text,
        attachments: [pdfEmailAttachment(accountingPdfName(), buildAccountingPdfString(data))]
      });
    } catch (err) {
      sent = { ok: false, reason: String(err && err.message ? err.message : err) };
    }
    const status = await mailStatus();
    const captured = Boolean(sent && sent.ok) && Boolean(status && status.mode === "postbox");
    exportLog({ what: `${monthLabel(key)} books`, to, ok: Boolean(sent && sent.ok), mode: captured ? "postbox" : sent && sent.ok ? "sent" : "failed" });
    const rec = (books().closes || {})[key];
    if (rec) rec.booksSent = { at: (/* @__PURE__ */ new Date()).toISOString(), to, ok: Boolean(sent && sent.ok), simulated: captured };
    save();
    return { ...(sent || {}), to, captured };
  };
  /* A failed send must not vanish with the toast. It becomes an alert, once
     per month, so it is still waiting in the alerts list after the message
     has gone and the next person to open the app can see it. */
  var booksSendAlert = (key, reason) => {
    const title = `The ${monthLabel(key)} books never reached the accountant`;
    if ((get().alerts || []).some((a) => a.title === title)) return;
    addAlert({
      tone: "bad",
      title,
      body: `The month is closed, but the package did not send: ${emailReason(reason)}. Fix the address, then send it again from here or from the Books column of the month-end table. The month stays closed either way.`,
      icon: "alert",
      link: "#/accounting",
      action: { name: "acct-books-resend", id: key, label: "Resend the books" }
    });
  };
  /* A resend that works clears the warning it was raised for, so the alerts
     list never carries a red line about a package that has since arrived. */
  var booksSendClear = (key) => {
    const title = `The ${monthLabel(key)} books never reached the accountant`;
    const s2 = get();
    const list2 = Array.isArray(s2.alerts) ? s2.alerts : [];
    const kept = list2.filter((a) => a.title !== title);
    if (kept.length === list2.length) return;
    s2.alerts = kept;
    save();
  };
  var sendBooksOnClose = (key) => {
    const cfg = autoBooks();
    if (!cfg.on) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cfg.to)) {
      toast("Books not emailed", "Auto-send is on but there is no accountant address saved.", "warn");
      booksSendAlert(key, "no-address");
      render();
      return;
    }
    toastProgress("Emailing the books", `${monthLabel(key)} to ${cfg.to}`);
    booksSendForMonth(key).then((out) => {
      if (out.ok && out.captured) toast("Books captured for the accountant", `No mail key is set, so the ${monthLabel(key)} package was captured for ${out.to}.`, "warn");
      else if (out.ok) toast("Books sent to the accountant", `${monthLabel(key)} to ${out.to}`, "ok");
      else {
        toast("The month closed but the books did not send", `${monthLabel(key)}: ${emailReason(out.reason)}`, "bad");
        booksSendAlert(key, out.reason);
      }
      render();
    }).catch((err) => {
      booksSendAlert(key, err && err.message ? err.message : "network");
      render();
    });
  };
  var closeChecks = () => {
    const tb = trialBalance();
    const bank = bankView();
    const uncoded = round2(signed(balances()["1990"] || { dr: 0, cr: 0 }));
    const cashBook = round2(Number(get().store?.funds) || 0);
    return [
      { label: "Trial balance balances", ok: tb.balanced, note: `${money(tb.dr)} debit = ${money(tb.cr)} credit` },
      { label: "Bank reconciled to the statement", ok: Math.abs(bank.difference) < 0.01, note: Math.abs(bank.difference) < 0.01 ? "statement and cleared lines agree" : `${money(bank.difference)} still to clear` },
      { label: "No uncoded bank activity", ok: Math.abs(uncoded) < 0.01, note: uncoded ? `${money(uncoded)} parked in 1990` : "nothing parked in 1990" },
      { label: "Cash matches the operating account", ok: Math.abs(bank.book - cashBook) < 0.01, note: `${money(bank.book)} on the books \xB7 ${money(cashBook)} in the account` }
    ];
  };
  var latePostings = (key) => {
    const close = (books().closes || {})[key];
    if (!close) return [];
    return books().journal.filter((e) => String(e.date || "").startsWith(key) && String(e.at || "") > String(close.at || "")).map((e) => ({ e, cash: cashMovementOf(e) }));
  };
  var closeMonths = () => {
    const keys = new Set(Object.keys(books().closes || {}));
    books().journal.forEach((e) => {
      const key = String(e.date || "").slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(key)) keys.add(key);
    });
    keys.add(monthKeyNow());
    return [...keys].sort().reverse().slice(0, 12).map((key) => ({
      key,
      label: monthLabel(key),
      ...monthPnl(key),
      cash: cashThrough(monthEnd(key)),
      close: (books().closes || {})[key] || null,
      late: latePostings(key)
    }));
  };
  var closeMonthRecord = (key) => {
    const b = books();
    b.closes = b.closes || {};
    if (b.closes[key]) return null;
    const pnl = monthPnl(key);
    const checks = closeChecks();
    const record = {
      key,
      at: (/* @__PURE__ */ new Date()).toISOString(),
      by: currentPersona().name || "Office",
      revenue: pnl.revenue,
      net: pnl.net,
      cash: cashThrough(monthEnd(key)),
      entries: b.journal.filter((e) => String(e.date || "").startsWith(key)).length,
      checks: checks.map((c) => ({ label: c.label, ok: c.ok })),
      allOk: checks.every((c) => c.ok)
    };
    b.closes[key] = record;
    save();
    return record;
  };
  /* T5018: the CRA information return for payments made to subcontractors for
     construction services. A slip is required when payments to one subcontractor
     exceed $500 in the period, excluding GST/HST. Box 22 reports the payments
     including GST/HST; holdback is included only when actually released and paid.
     A calendar-year return goes to the CRA by 30 June. Copies to subcontractors
     are optional. */
  /* Alberta calendar year for a timestamp: a payout made late on New Year's Eve
     belongs to the Alberta year, not the UTC year. */
  var albertaYearOf = (value) => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric" }).format(d);
  };
  var t5018Years = () => {
    const s2 = get();
    const years = new Set((s2.roofing?.payouts || []).map((p) => albertaYearOf(p.at)).filter((y) => /^20\d{2}$/.test(y)));
    years.add(albertaYearOf(new Date()));
    return [...years].sort().reverse();
  };
  var t5018Year = () => {
    const b = books();
    const years = t5018Years();
    return years.includes(String(b.t5018Year || "")) ? String(b.t5018Year) : years[0];
  };
  var t5018Company = () => {
    const s2 = get();
    return {
      name: String(s2.profile?.company || s2.roofing?.companyName || "Tiger Striped Roofing Ltd."),
      bn: String(companyGstNo() || "").replace(/\s+/g, "")
    };
  };
  var t5018Rows = (year) => {
    const s2 = get();
    const y = String(year || "");
    const payouts = (s2.roofing?.payouts || []).filter((p) => albertaYearOf(p.at) === y);
    const map = /* @__PURE__ */ new Map();
    payouts.forEach((p) => {
      const id = String(p.contractorId || "unknown");
      const row = map.get(id) || { id, paidExGst: 0, gst: 0, paid: 0, jobs: /* @__PURE__ */ new Set(), last: "" };
      /* Payouts are recorded as the cash paid. GST is reported only when it is
         actually recorded on the payout; the app never invents a 5% tax the
         partner was not paid. */
      const cash = round2(Number(p.amount) || 0);
      const gst = round2(Number(p.gst != null ? p.gst : p.gstAmount) || 0);
      const included = p.gstIncluded === true;
      const net = round2(Math.max(0, cash - (included ? gst : 0)));
      row.paidExGst = round2(row.paidExGst + net);
      row.gst = round2(row.gst + gst);
      row.paid = round2(row.paid + net + gst);
      if (p.woId) row.jobs.add(p.woId);
      if (!row.last || String(p.at) > row.last) row.last = String(p.at);
      map.set(id, row);
    });
    const contractors = s2.roofing?.contractors || [];
    return [...map.values()].map((r) => {
      const c = contractors.find((x) => String(x.id) === String(r.id)) || {};
      const jobs = [...r.jobs];
      const held = round2((s2.roofing?.workOrders || []).filter((w) => jobs.includes(w.id) && !w.contractorHoldbackReleasedAt).reduce((n4, w) => n4 + (Number(w.contractorHoldback) || 0), 0));
      return {
        id: r.id,
        name: c.company || c.contact || c.name || "Unknown subcontractor",
        legalName: c.legalName || c.company || c.name || "",
        bn: String(c.bn || c.gstNo || "").replace(/\s+/g, "").toUpperCase(),
        email: c.email || "",
        paidExGst: r.paidExGst,
        gst: r.gst,
        paid: r.paid,
        reportable: r.paidExGst > 500,
        jobs: jobs.length,
        holdbackHeld: held,
        last: r.last
      };
    }).filter((r) => r.reportable).sort((a, c) => c.paid - a.paid);
  };
  var t5018Deadlines = (year) => {
    const ret = `${Number(year) + 1}-06-30`;
    const days = (iso) => Math.ceil((new Date(`${iso}T23:59:59Z`).getTime() - Date.now()) / 864e5);
    return { ret, retDays: days(ret) };
  };
  var t5018SlipText = (row, year) => {
    const company = t5018Company();
    const exGst = row.paidExGst != null ? row.paidExGst : round2(row.paid / (1 + GST_RATE2));
    const gst = row.gst != null ? row.gst : round2(row.paid - exGst);
    return [
      "T5018 \u00B7 STATEMENT OF CONTRACT PAYMENTS",
      "",
      `Payer: ${company.name}`,
      `Payer business number: ${company.bn || "not set"}`,
      "",
      `Subcontractor: ${row.name}`,
      `Subcontractor business number: ${row.bn || "not on file"}`,
      `Calendar year: ${year}`,
      `Box 22 \u00B7 Construction subcontractor payments: ${money(row.paid)}`,
      `Payments excluding GST: ${money(exGst)} \xB7 GST recorded: ${money(gst)}`,
      `Jobs paid: ${row.jobs}`,
      `Crew holdback still held (not included above): ${money(row.holdbackHeld || 0)}`,
      "",
      "Box 22 reports the recorded payouts in the calendar year. GST is included only when it is recorded on the payout; the app does not add 5% tax that was not paid. If a subcontractor charged GST separately, record that GST on the payout before filing. Crew holdback is included only when it is actually released and paid. The CRA requires a slip when payments to one subcontractor exceed $500 in the period, excluding GST/HST. Construction services only. The return is due six months after the period ends: 30 June after a calendar year. Copies to subcontractors are optional.",
      "Keep this slip with the company's records for six years."
    ].join("\n");
  };
  /* Customer statement of account: everything one customer was billed and
     everything they paid over a period, with the balance carried forward and
     aged, so they can see what is owed and what it is for. It is built from the
     same invoices and payments the receivables read, so the two agree to the cent. */
  var acctInvoicePaidToDate = (inv) => {
    if (!inv) return 0;
    const total = invoiceTotal(inv);
    const recorded = Number(inv.amountPaid);
    const amountPaid = Number.isFinite(recorded) && recorded > 0 ? recorded : 0;
    if (String(inv.status) === "paid") return round2(Math.min(total, amountPaid > 0 ? amountPaid : total));
    const deposit = inv.depositPaidAt ? round2(Math.min(total, Number(inv.depositAmountPaid) || 0)) : 0;
    const part = Array.isArray(inv.payments) ? round2(inv.payments.reduce((n4, p) => n4 + (Number(p && p.amount) || 0), 0)) : 0;
    return round2(Math.min(total, Math.max(amountPaid, deposit + part)));
  };
  var invoicePaidAmount = (inv) => acctInvoicePaidToDate(inv);
  var statementKey = (name) => String(name || "customer").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "customer";
  var statementCustomerName = (inv) => {
    const s2 = get();
    const w = inv.woId ? (s2.roofing?.workOrders || []).find((x) => x.id === inv.woId) : null;
    return String(inv.customer || (w && w.customer) || "Customer").trim();
  };
  var statementCustomers = () => {
    const s2 = get();
    const map = /* @__PURE__ */ new Map();
    (s2.invoices || []).forEach((inv) => {
      const name = statementCustomerName(inv);
      const key = statementKey(name);
      const w = inv.woId ? (s2.roofing?.workOrders || []).find((x) => x.id === inv.woId) : null;
      const row = map.get(key) || { key, name, email: "", address: "", count: 0, open: 0, billed: 0, paid: 0, balance: 0, last: "" };
      const total = invoiceTotal(inv);
      const paid = invoicePaidAmount(inv);
      row.count += 1;
      row.billed = round2(row.billed + total);
      row.paid = round2(row.paid + paid);
      row.balance = round2(row.billed - row.paid);
      if (round2(total - paid) > 5e-3) row.open += 1;
      const at = String(inv.issued || "").slice(0, 10);
      if (at > row.last) row.last = at;
      row.email = row.email || String(inv.customerEmail || (w && (w.customerEmail || w.email)) || "");
      row.address = row.address || String((w && (w.address || w.jobAddress)) || "");
      map.set(key, row);
    });
    return [...map.values()].sort((a, b) => b.balance - a.balance || b.billed - a.billed);
  };
  var statementPeriods = () => [["month", "This month"], ["year", "This year"], ["12m", "Last 12 months"], ["all", "Everything"]];
  var statementPeriod = () => {
    const b = books();
    const ok = statementPeriods().map((p) => p[0]);
    return ok.includes(String(b.statementPeriod || "")) ? String(b.statementPeriod) : "year";
  };
  var statementRange = () => {
    const p = statementPeriod();
    const today = todayISO();
    if (p === "month") {
      const from = `${today.slice(0, 7)}-01`;
      return { from, to: today, label: `${fmtDate(from, true)} to ${fmtDate(today, true)}` };
    }
    if (p === "all") return { from: "2000-01-01", to: today, label: "Everything to date" };
    if (p === "12m") {
      const d = new Date(`${today}T12:00:00Z`);
      d.setUTCFullYear(d.getUTCFullYear() - 1);
      d.setUTCDate(d.getUTCDate() + 1);
      const from = d.toISOString().slice(0, 10);
      return { from, to: today, label: `${fmtDate(from, true)} to ${fmtDate(today, true)}` };
    }
    const from = `${today.slice(0, 4)}-01-01`;
    return { from, to: today, label: `${fmtDate(from, true)} to ${fmtDate(today, true)}` };
  };
  var statementPick = () => {
    const b = books();
    const list = statementCustomers();
    return list.find((c) => c.key === String(b.statementCustomer || "")) || list[0] || null;
  };
  var statementLedger = (key) => {
    const s2 = get();
    const range = statementRange();
    const list = statementCustomers();
    const customer = list.find((c) => c.key === key) || list[0] || null;
    const empty = { customer, range, opening: 0, lines: [], billed: 0, paid: 0, closing: 0, aging: [], overdue: 0, balance: 0 };
    if (!customer) return empty;
    const invs = (s2.invoices || []).filter((i) => statementKey(statementCustomerName(i)) === customer.key);
    const events = [];
    invs.forEach((inv) => {
      const total = invoiceTotal(inv);
      const issued = String(inv.issued || "").slice(0, 10) || todayISO();
      const w = inv.woId ? (s2.roofing?.workOrders || []).find((x) => x.id === inv.woId) : null;
      const detail = [inv.progress ? "Progress claim" : "Invoice", inv.woId || "", (w && w.address) || ""].filter(Boolean).join(" \xB7 ");
      events.push({ date: issued, kind: "invoice", ref: String(inv.id || ""), desc: detail, debit: total, credit: 0 });
      const paid = acctInvoicePaidToDate(inv);
      const deposit = inv.depositPaidAt ? round2(Math.min(total, Number(inv.depositAmountPaid) || 0)) : 0;
      if (deposit > 5e-3) events.push({ date: String(inv.depositPaidAt).slice(0, 10), kind: "payment", ref: String(inv.id || ""), desc: `Payment on signing \xB7 ${inv.depositMethod || "card"}`, debit: 0, credit: deposit });
      let rest = round2(Math.max(0, paid - deposit));
      const method = inv.method || inv.escrowMethod || "card";
      if (rest > 5e-3) {
        if (String(inv.status) === "paid") {
          events.push({ date: String(inv.paidAt || inv.escrowReleasedAt || issued).slice(0, 10), kind: "payment", ref: String(inv.id || ""), desc: `Payment${inv.escrowReleasedAt ? " released from escrow" : ""} \xB7 ${method}`, debit: 0, credit: rest });
        } else if (String(inv.status) === "escrow") {
          events.push({ date: String(inv.escrowPaidAt || issued).slice(0, 10), kind: "payment", ref: String(inv.id || ""), desc: `Paid into escrow \xB7 ${method}`, debit: 0, credit: rest });
        } else if (Array.isArray(inv.payments) && inv.payments.length) {
          inv.payments.forEach((p) => {
            const amount = round2(Math.min(rest, Number(p && p.amount) || 0));
            if (amount > 5e-3) {
              events.push({ date: String((p && p.at) || inv.paidAt || issued).slice(0, 10), kind: "payment", ref: String(inv.id || ""), desc: `Payment \xB7 ${(p && p.method) || method}`, debit: 0, credit: amount });
              rest = round2(rest - amount);
            }
          });
          if (rest > 5e-3) events.push({ date: String(inv.paidAt || issued).slice(0, 10), kind: "payment", ref: String(inv.id || ""), desc: `Payment \xB7 ${method}`, debit: 0, credit: rest });
        } else {
          events.push({ date: String(inv.paidAt || inv.escrowPaidAt || issued).slice(0, 10), kind: "payment", ref: String(inv.id || ""), desc: `Payment received \xB7 ${method}`, debit: 0, credit: rest });
        }
      }
    });
    events.sort((a, b) => a.date === b.date ? (a.kind === "invoice" ? -1 : 1) : a.date < b.date ? -1 : 1);
    let opening = 0;
    const lines = [];
    events.forEach((e) => {
      if (e.date < range.from) { opening = round2(opening + e.debit - e.credit); return; }
      if (e.date > range.to) return;
      lines.push(e);
    });
    let running = opening;
    lines.forEach((l) => {
      running = round2(running + l.debit - l.credit);
      l.balance = running;
    });
    const today = todayISO();
    const aging = [{ label: "Current", amount: 0 }, { label: "1\u201330 days", amount: 0 }, { label: "31\u201360 days", amount: 0 }, { label: "61\u201390 days", amount: 0 }, { label: "90+ days", amount: 0 }];
    let overdue = 0;
    invs.forEach((inv) => {
      const owed = round2(invoiceTotal(inv) - acctInvoicePaidToDate(inv));
      if (owed <= 5e-3) return;
      const issued = String(inv.issued || today).slice(0, 10);
      const due = String(inv.due || addDays(issued, 28)).slice(0, 10);
      const late = Math.floor((new Date(`${today}T12:00:00Z`).getTime() - new Date(`${due}T12:00:00Z`).getTime()) / 864e5);
      const slot = late > 90 ? 4 : late > 60 ? 3 : late > 30 ? 2 : late > 0 ? 1 : 0;
      aging[slot].amount = round2(aging[slot].amount + owed);
      if (late > 0) overdue = round2(overdue + owed);
    });
    const billed = round2(lines.reduce((n4, l) => n4 + l.debit, 0));
    const paid = round2(lines.reduce((n4, l) => n4 + l.credit, 0));
    return { customer, range, opening, lines, billed, paid, closing: round2(running), aging, overdue, balance: customer.balance };
  };
  var statementPdfData = (led) => ({
    customer: { name: led.customer ? led.customer.name : "Customer", email: led.customer ? led.customer.email : "", address: led.customer ? led.customer.address : "" },
    period: { from: led.range.from, to: led.range.to, label: led.range.label },
    asOf: todayISO(),
    opening: led.opening,
    lines: led.lines.map((l) => ({ date: l.date, ref: l.ref, desc: l.desc, debit: l.debit, credit: l.credit, balance: l.balance })),
    totals: { billed: led.billed, paid: led.paid, closing: led.closing },
    aging: led.aging,
    overdue: led.overdue,
    gstNo: companyGstNo(),
    terms: "Payment is due 28 days from the invoice date. E-transfer, cheque or card. If something on this statement is not what you expected, reply to the office and it will be looked at the same day."
  });
  /* Everything the books can leave as: one PDF, one workbook, one backup file, an
     email to the bookkeeper, or a statement to every customer who owes. The
     figures come from the same ledger the tabs read, so nothing is re-keyed. */
  var booksPdfData = () => {
    reconcile();
    return {
      pl: profitAndLoss(),
      bs: balanceSheet(),
      tb: trialBalance(),
      gst: gstSummary(),
      ar: receivables(),
      jobs: jobCosting(),
      holdbacks: holdbackRegister(),
      expenses: expensesSummary(),
      cash: round2(snapshot().cash || 0),
      toolDelivery: toolDeliveryReport()
    };
  };
  var exportLog = (entry) => {
    const b = books();
    b.exportLog = Array.isArray(b.exportLog) ? b.exportLog : [];
    b.exportLog.unshift({ at: (/* @__PURE__ */ new Date()).toISOString(), ...entry });
    b.exportLog = b.exportLog.slice(0, 20);
    return b.exportLog;
  };
  /* An attached PDF travels as base64, the same way the invoice and receipt
     emails carry theirs. The file is attached, never linked, so it still opens
     after the accountant files the message somewhere else. */
  var pdfEmailAttachment = (filename, text) => ({
    filename,
    contentType: "application/pdf",
    content: pdfBase64(new TextEncoder().encode(String(text)))
  });
  var emailReason = (reason) => {
    const known = {
      "no-address": "That address is not usable.",
      placeholder: "Example addresses cannot receive mail.",
      network: "The connection dropped before the mail service answered.",
      "not-configured": "Email is not switched on for this site yet."
    };
    return known[String(reason || "")] || String(reason || "the mail service did not answer");
  };
  var booksEmailText = (data) => {
    const pl = data.pl || {};
    return [
      "Hello,",
      "",
      `The books are attached as at ${todayLabel2()}.`,
      "",
      `Revenue ${money(pl.rev || 0)} \xB7 net ${money(pl.net || 0)} \xB7 cash ${money(data.cash || 0)}`,
      `Receivables ${money(data.ar ? data.ar.total : 0)} \xB7 GST owing ${money(data.gst ? data.gst.net : 0)} \xB7 ${data.tb && data.tb.balanced ? "the trial balance agrees" : "the trial balance is out"}`,
      "",
      "The PDF carries the profit and loss, balance sheet, trial balance, job margins and the holdback register, plus Tool Delivery driver payouts. The workbook and a backup file can be downloaded from the accounting screen.",
      "",
      "Tiger Striped"
    ].join("\n");
  };
  var statementEmailText = (led) => {
    const name = led.customer && led.customer.name ? led.customer.name : "there";
    const lines = [
      `Hello ${name},`,
      "",
      `Your statement of account is attached: ${money(led.closing)} owing as at ${fmtDate(todayISO(), true)}.`,
      "",
      `In ${String(led.range && led.range.label ? led.range.label : "this period").toLowerCase()} you were billed ${money(led.billed)} and paid ${money(led.paid)}.`
    ];
    if (Number(led.overdue) > 5e-3) lines.push(`${money(led.overdue)} of that is past its due date.`);
    lines.push(
      "",
      "Pay by e-transfer, cheque or card. If anything on the statement does not look right, reply to this message and the office will look at it the same day.",
      "",
      "Tiger Striped"
    );
    return lines.join("\n");
  };
  var booksOwingCustomers = () => statementCustomers().filter((c) => c.balance > 5e-3);
  var booksEmailCustomers = () => booksOwingCustomers().filter((c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c.email || "")));
  /* Progress billing: bill a job by how much of the contract is done instead of
     waiting for the end. Each claim is a real invoice, so it lands in the
     receivables, the revenue, the GST and the customer's statement the moment it
     is raised. Retainage is 10% of the work billed and stays held until the
     holdback register releases it. */
  var progressBilling = () => {
    const s2 = get();
    const rows = (s2.roofing?.workOrders || []).map((w) => {
      const invs = (s2.invoices || []).filter((i) => i.woId === w.id);
      const changes = round2((w.changeOrders || []).reduce((n4, c) => n4 + (Number(c.amount) || 0), 0));
      const contract = round2((Number(w.estimate) || 0) + changes);
      const billed = round2(invs.reduce((n4, i) => n4 + (Number(i.amount) || 0), 0));
      const revised = contract || billed;
      if (!revised) return null;
      const retainage = round2(billed * HOLDBACK_RATE);
      const balance = round2(Math.max(0, revised - billed));
      const pct = revised ? Math.min(100, round2((billed / revised) * 100)) : 0;
      const claims = invs.filter((i) => i.progress);
      const paid = round2(invs.filter((i) => String(i.status) === "paid").reduce((n4, i) => n4 + (Number(i.total) || 0), 0));
      return { w, invs, changes, contract, revised, billed, retainage, balance, pct, claims, paid };
    }).filter(Boolean).sort((a, c) => c.balance - a.balance || c.revised - a.revised);
    const sum = (k) => round2(rows.reduce((n4, r) => n4 + r[k], 0));
    return { rows, totals: { revised: sum("revised"), billed: sum("billed"), retainage: sum("retainage"), balance: sum("balance") } };
  };
  var jobFinancials = () => {
    const s2 = get();
    const journal = books().journal;
    const rows = (s2.roofing?.workOrders || []).map((w) => {
      const invs = (s2.invoices || []).filter((i) => i.woId === w.id);
      if (!w.estimate && !invs.length) return null;
      const inv = invs[0] || null;
      const changes = round2((w.changeOrders || []).reduce((n4, c) => n4 + (Number(c.amount) || 0), 0));
      /* Every claim against the job is billed work, so they add up rather than
         the newest one standing in for all of them. */
      const billed = round2(invs.reduce((n4, i) => n4 + (Number(i.amount) || 0), 0));
      const contract = round2((Number(w.estimate) || 0) + changes);
      const revised = contract || billed;
      const original = round2(revised - changes);
      const retainage = round2(billed * HOLDBACK_RATE);
      const balanceToBill = round2(revised - billed);
      const pos = (s2.purchaseOrders || []).filter((p) => p.woId === w.id && p.status !== "cancelled");
      const committedMat = round2(pos.reduce((n4, p) => n4 + (Number(p.subtotal) || 0), 0));
      const committedSub = w.auction?.winnerId ? contractValue(w) : 0;
      const committed = round2(committedMat + committedSub);
      const linesFor = (code) => journal.filter((e) => e.ref === w.id).reduce((out, e) => out.concat((e.lines || []).filter((l) => l.code === code)), []);
      const dr = (ls) => round2(ls.reduce((n4, l) => n4 + (Number(l.dr) || 0), 0));
      const cr = (ls) => round2(ls.reduce((n4, l) => n4 + (Number(l.cr) || 0), 0));
      /* The materials payable carries its GST, so take the tax back off before
         comparing it with the purchase order, which is quoted before tax. Owed is
         the balance left on both payable accounts, GST included, so it agrees
         with the aged payables. */
      const matCharged = cr(linesFor("2050"));
      const labCharged = cr(linesFor("2000"));
      const matPaid = dr(linesFor("2050"));
      const labPaid = dr(linesFor("2000"));
      const matInvoiced = round2(matCharged / (1 + GST_RATE2));
      const invoiced = round2(matInvoiced + labCharged);
      const paid = round2(matPaid + labPaid);
      const owed = round2(matCharged - matPaid + labCharged - labPaid);
      const openCommitment = round2(Math.max(0, committed - invoiced));
      const actual = round2(dr(linesFor("5000")) + dr(linesFor("5100")));
      const budget = round2(jobMaterialCost(w) + committedSub);
      const projected = round2(actual + openCommitment);
      return { w, inv, changes, original, revised, billed, retainage, balanceToBill, committedMat, committedSub, committed, invoiced, paid, owed, openCommitment, actual, budget, projected, overUnder: round2(budget - projected) };
    }).filter(Boolean).sort((a, c) => c.revised - a.revised);
    const sum = (key) => round2(rows.reduce((n4, r) => n4 + r[key], 0));
    return {
      rows,
      totals: { original: sum("original"), changes: sum("changes"), revised: sum("revised"), billed: sum("billed"), retainage: sum("retainage"), balanceToBill: sum("balanceToBill"), committed: sum("committed"), invoiced: sum("invoiced"), paid: sum("paid"), owed: sum("owed"), openCommitment: sum("openCommitment"), actual: sum("actual"), budget: sum("budget"), projected: sum("projected"), overUnder: sum("overUnder") }
    };
  };
  var debtSummary = () => {
    const b = books();
    const rows = (b.loans || []).map((loan) => {
      const product = loanProduct(loan.productId);
      const schedule = loanSchedule(loan);
      const paid = Math.min(Number(loan.paid) || 0, schedule.length);
      const interestPaid2 = round2(schedule.slice(0, paid).reduce((n4, r) => n4 + r.interest, 0));
      return {
        loan,
        product,
        schedule,
        paid,
        balance: loanBalance(loan),
        interestPaid: interestPaid2,
        next: schedule[paid] || null,
        nextDue: schedule[paid] ? addDays(String(loan.openedAt || todayISO()).slice(0, 10), (paid + 1) * 30) : null
      };
    });
    const total = round2(rows.reduce((n4, r) => n4 + r.balance, 0));
    const monthly = round2(rows.reduce((n4, r) => n4 + (Number(r.loan.payment) || 0), 0));
    const interestPaid = round2(rows.reduce((n4, r) => n4 + r.interestPaid, 0));
    const weighted = total ? round2(rows.reduce((n4, r) => n4 + r.balance * (Number(r.loan.rate) || 0), 0) / total) : 0;
    return { rows, total, monthly, interestPaid, weighted };
  };
  var tripsSummary = () => {
    const b = books();
    const rows = (b.trips || []).slice().sort((a, c) => new Date(c.at) - new Date(a.at));
    const cost = (t) => round2((Number(t.fuel) || 0) + (Number(t.meals) || 0) + (Number(t.lodging) || 0) + (Number(t.other) || 0));
    const total = round2(rows.reduce((n4, t) => n4 + cost(t), 0));
    const km = round2(rows.reduce((n4, t) => n4 + (Number(t.km) || 0), 0));
    const writtenOff = round2(rows.filter((t) => t.deductible !== false).reduce((n4, t) => n4 + cost(t) - (Number(t.meals) || 0) * 0.5, 0));
    return { rows, total, km, writtenOff, cost };
  };
  var expensesSummary = () => {
    const b = books();
    const rows = (b.expenses || []).slice().sort((a, c) => new Date(c.at) - new Date(a.at));
    const total = round2(rows.reduce((n4, x) => n4 + (Number(x.amount) || 0), 0));
    const writtenOff = round2(rows.filter((x) => x.deductible !== false).reduce((n4, x) => n4 + (Number(x.amount) || 0), 0));
    const byCategory = Object.entries(rows.reduce((m, x) => {
      const key = x.category || "Other";
      m[key] = round2((m[key] || 0) + (Number(x.amount) || 0));
      return m;
    }, {})).sort((a, c) => c[1] - a[1]);
    return { rows, total, writtenOff, notDeductible: round2(total - writtenOff), byCategory };
  };
  var ACCOUNTANT = {
    name: "Weekly books review",
    title: "Bank and receipts checked",
    firm: "Tiger Striped office",
    bio: "Each week the books are closed and the bank reconciled against the receipts and invoices filed that week. The review runs on the documents themselves, so the workpapers can never drift from the ledger."
  };
  var n = (x) => money(round2(x));
  var pc = (x) => `${(Number(x) || 0).toFixed(1)}%`;
  var snapshot = () => {
    const pl = profitAndLoss();
    const bs = balanceSheet();
    const gst = gstSummary();
    const ar = receivables();
    const jobs = jobCosting();
    const totalRev = pl.rev || 1;
    const mat = pl.cogs.find((c) => c.code === "5000")?.amount || 0;
    const lab = pl.cogs.find((c) => c.code === "5100")?.amount || 0;
    const comm = pl.expenses.find((e) => e.code === "6000")?.amount || 0;
    const best = jobs.slice().sort((a, b) => b.profit - a.profit)[0];
    const worst = jobs.slice().sort((a, b) => a.margin - b.margin)[0];
    return {
      pl,
      bs,
      gst,
      ar,
      jobs,
      best,
      worst,
      rev: pl.rev,
      net: pl.net,
      gross: pl.gross,
      matPct: mat / totalRev * 100,
      labPct: lab / totalRev * 100,
      commPct: comm / totalRev * 100,
      cash: round2(Number(get().store?.funds) || 0),
      jobCount: jobs.length,
      unbilled: (get().roofing?.workOrders || []).filter((w) => w.estimate && !(get().invoices || []).some((i) => i.woId === w.id)).length
    };
  };
  var ownerMonthSummary = () => {
    const key = monthKeyNow();
    const fig = booksFigures(key);
    let revenue = 0;
    let cogs = 0;
    let expenses = 0;
    accountList().forEach((a) => {
      if (a.code === "6010" || a.code === "6910") return;
      if (a.type === "revenue") revenue += accountAmount(a.code, "revenue", fig);
      else if (a.type === "cogs") cogs += accountAmount(a.code, "cogs", fig);
      else if (a.type === "expense") expenses += accountAmount(a.code, "expense", fig);
    });
    revenue = round2(revenue);
    cogs = round2(cogs);
    expenses = round2(expenses);
    const salary = ownerSalaryForMonth(key);
    const netBeforeSalary = round2(revenue - cogs - expenses);
    return {
      key,
      label: monthLabel(key),
      revenue,
      cogs,
      expenses,
      gross: round2(revenue - cogs),
      netBeforeSalary,
      salary: salary.amount,
      salaryPosted: Boolean(salary.posted),
      net: round2(netBeforeSalary - salary.amount)
    };
  };
  var WEEKLY_TOPICS = (k) => [
    {
      title: "Labour as a share of revenue",
      question: `Labour is running at ${pc(k.labPct)} of revenue and materials at ${pc(k.matPct)}. Before I sign off on the week, do you want me to hold the line on labour, push price, or leave it alone?`,
      options: [
        {
          label: "Hold labour and protect the margin",
          reply: `Then we hold. At ${pc(k.labPct)} labour and ${pc(k.matPct)} materials we keep ${pc(k.pl.grossPct)} gross before the sales desk is paid, which is a healthy roofing number but thin for solar. What I would do this week is nothing dramatic: keep posting the labour pool and stop letting the odd job get awarded at the reserve. The reserve is a floor, not a price, and every job that lands on it costs us roughly the difference between the posted rate and the reserve, multiplied by the whole job. If we award three jobs a week at the floor, that is real money \u2014 it is the difference between a ${pc(k.pl.netPct)} net margin and something closer to twelve.`,
          action: "Review every job awarded at or near the reserve this week before payout."
        },
        {
          label: "Raise the posted labour on the next work orders",
          reply: `That is the cleaner lever, and it is the one I would pull. When you raise the posted rate, you are not just collecting more per unit \u2014 you are resetting what contractors anchor to. The trap is doing it on a job that has already had bids, because the bids were priced against the old posting and you will get a dispute at the worst possible time. Put the increase on new work orders only, and let the live auctions finish at the rate they opened with. If materials keep climbing the way they have, the increase has to land before the spring hail season, not after.`,
          action: "Step the posted labour rate up on new work orders only, never mid-auction."
        },
        {
          label: "Leave it and chase volume",
          reply: `Volume is a legitimate answer this quarter, but be honest about what it costs. Every extra job brings materials, a sales commission and another subcontractor to pay, and the only fixed costs we carry are software and the office. So volume does help \u2014 but it helps the gross line, not the net, unless the labour percentage comes down with it. And I would not take on volume while ${n(k.ar.total)} is sitting in receivables. Growth funded by unpaid invoices is how good trade companies run out of cash while showing a profit.`,
          action: "Cap new volume until receivables are under control."
        }
      ]
    },
    {
      title: "Receivables and the holdback",
      question: `${n(k.ar.total)} is outstanding across ${k.ar.rows.length} invoice${k.ar.rows.length === 1 ? "" : "s"}, and under the Prompt Payment and Construction Lien Act the owner has 28 days to pay a proper invoice. How do you want the desk to work the list?`,
      options: [
        {
          label: "Call everything past 30 days today",
          reply: `Good. The Act gives you a 28-day clock from a proper invoice, and a proper invoice has to carry the contractor's name and address, the invoice date, the period of work, the amount and the GST \u2014 ours do, I checked the format. Once that clock runs out you can give notice of non-payment and the dispute goes to adjudication, but nobody wants to get there over a ${n(4e3)} invoice. The practical move is a call at day 31, a written notice at day 40, and a lien registration decision before day 60, because most construction liens in Alberta must be registered within 60 days of substantial performance or completion (90 days for ready-mix concrete manufacture or supply). After that period the lien right is generally gone and the holdback is the only leverage left.`,
          action: "Call every invoice past 30 days; diary day 40 and day 60 for each."
        },
        {
          label: "Hold back 10% on every job and bill the rest",
          reply: `We already track it as its own bucket. The holdback register splits 10% of each completed job out of receivables, gives it a release date, and the cash forecast shows the held amount separately until the statutory holdback period closes. On a ${n(k.rev)} book that is ${n(k.rev * HOLDBACK_RATE)} held back until those dates pass. The holdback clock runs 60 days from the certificate of substantial performance (or completion if none is issued), and 90 days for improvements primarily related to concrete; it does not start on the invoice date. On a bigger contract watch for phased release clauses, because they change the date.`,
          action: "Keep the 10% holdback in the register with its 60-day holdback release date (90 days for improvements primarily related to concrete)."
        },
        {
          label: "Let the office handle it",
          reply: `The office can make the calls, but the standard has to come from you. I have watched a dozen trade companies treat receivables as an admin problem and then discover that the admin never had authority to stop work. Give them three rules and hold to them: no new work order on an account more than 60 days past due, no contractor payout released before the customer payment clears, and every dispute documented in writing before anyone promises a credit. That last one matters for GST \u2014 when you cut an invoice for a dispute, the GST comes off too, and the credit note has to reconcile to the revised invoice or the GST return will not tie.`,
          action: "Publish the three receivables rules and keep credit notes matched to revised invoices."
        }
      ]
    },
    {
      title: "GST and the remittance",
      question: `We have collected ${n(k.gst.collected)} GST and I can support ${n(k.gst.itc)} in input tax credits, so the net remittance is about ${n(k.gst.net)}. Do you want to keep the two-month cycle or move to monthly?`,
      options: [
        {
          label: "Keep the two-month cycle",
          reply: `Two months is right for us. The filing deadline is one month after the period ends, so money collected in the period sits with us for up to three months \u2014 on ${n(k.gst.collected)} that is real working capital, and as long as we do not spend it, it is free. The discipline is to move the GST out of the operating account into a separate savings account every time an invoice is paid. If it stays mixed with job cash it gets spent on materials, and then the remittance lands in the same week as payroll and everyone has a bad month. I have added the sweep to the action list and will check it at each weekly.`,
          action: "Keep GST on a two-month remittance cycle and sweep it aside on every payment."
        },
        {
          label: "Go monthly to keep it tight",
          reply: `Monthly filing costs more bookkeeping hours and gives the government the money sooner, so I would only do it if we were claiming large input tax credits on equipment. We are not \u2014 most of our ITCs come from shingles and balance-of-system parts, which are steady and small. The one exception is if you buy a truck or a lift: a single large asset purchase can swing a period, and a monthly cycle recovers that GST faster. Until then, two-month filing with a clean reconciliation every month is the better trade.`,
          action: "Keep two-month filing; revisit if a large asset purchase lands."
        },
        {
          label: "Claim every credit we can, as fast as we can",
          reply: `I like the instinct, but be careful with the wording. An input tax credit is only claimable on GST you actually paid or owe for business inputs, and you need the supplier invoice in hand \u2014 a bank statement is not enough. The place trade companies get caught is subcontractor invoices from sole proprietors who are not GST-registered: there is no GST to claim, and claiming it anyway is what auditors write up. Our contractor payments are labour-only and our contractors invoice us, so I claim nothing on those. What I will do is make sure every material purchase is posted with its GST separately, so nothing gets missed.`,
          action: "Post GST separately on every material purchase; never claim on unregistered subs."
        }
      ]
    },
    {
      title: "Where the business can be better",
      question: `Here is my honest read: the best job on the book made ${n(k.best?.profit || 0)} and the weakest made ${n(k.worst?.profit || 0)}. What should we fix first?`,
      options: [
        {
          label: "Fix the weakest job type",
          reply: `Agreed, and I would look at it by trade rather than by job. ${k.worst ? `${k.worst.w.trade === "solar" ? "Solar" : k.worst.w.trade === "siding" ? "Siding" : k.worst.w.trade === "stone" ? "Stone" : "Roofing"} is the line with the thinnest margin \u2014 ${pc(k.worst.margin)} on ${n(k.worst.revenue)}.` : ""} That is usually one of two things: the material takeoff is optimistic and the crew buys extra on our account, or the job was sold at a discount and nobody adjusted the labour posting to match. Both are fixable with a rule: no work order goes to auction until the material estimate has been checked against the actual supplier pricing for that product line. It takes ten minutes and it is the cheapest margin we will ever buy.`,
          action: "Check every material estimate against supplier pricing before auction."
        },
        {
          label: "Tighten the sales commission",
          reply: `The commission is 8% of trade revenue and it is posted when the job is invoiced, which means we carry the risk if the job goes sideways afterwards. I would not cut the rate further \u2014 a good sales desk is worth 8% \u2014 but I would split it: 5% on payment and 3% when the job closes with a margin above target and no dispute. That aligns everyone with the same outcome instead of rewarding the sale and leaving the office to clean up. It is also how you stop discounts being given away at the end of a quarter.`,
          action: "Split commission: 5% on payment, 3% on clean close at target margin."
        },
        {
          label: "Build a real cash forecast",
          reply: `This is the one I would fund first. We have ${n(k.cash)} in the bank, ${n(k.ar.total)} in receivables, ${n(k.gst.net)} of GST that is not ours, and subcontractors to pay on every completed job. A thirteen-week rolling forecast \u2014 money in by invoice due date, money out by contractor payout and material order, GST set aside \u2014 turns all of that into a single line you can look at on a Monday. Most trade businesses do not fail because a job lost money; they fail because three payouts landed in the same week as a GST remittance. I can build it from the books we already keep.`,
          action: "Build a 13-week rolling cash forecast from the books."
        }
      ]
    }
  ];
  var CHECKIN_TOPICS = (k) => [
    {
      title: "Cash and committed costs",
      question: `Quick check-in. Cash is ${n(k.cash)}, we have ${n(k.ar.total)} outstanding, and the GST owing is ${n(k.gst.net)}. Anything you want me to move before the next weekly?`,
      options: [
        {
          label: "Put the GST sweep on the action list",
          reply: `Done \u2014 the sweep is on the action list. ${n(k.gst.net)} is GST owing, not profit: it belongs in the tax account until the remittance is posted. That keeps the remittance funded instead of hoping the money is still there when the period closes.`,
          action: "Sweep the GST owing into the tax account at the next remittance."
        },
        {
          label: "Leave it until the weekly",
          reply: `Fine \u2014 it is not due yet and cash stays flexible. Just remember that the number is a liability, not profit. If we spend it on a material order this week, we will be borrowing from the next period's tax bill, and that is the kind of borrowing that quietly becomes a habit. I will flag it again at the weekly with the exact figure.`,
          action: "Revisit GST sweep at the weekly meeting."
        }
      ]
    },
    {
      title: "One job to look at",
      question: `${k.worst ? `${k.worst.w.id} at ${k.worst.w.address} is the thinnest at ${pc(k.worst.margin)}.` : "Nothing is losing money today."} Want me to dig into the cost build on it?`,
      options: [
        {
          label: "Yes \u2014 pull the cost build",
          reply: `I will. The first place I look is materials against the takeoff: if the crew bought more than the estimate, the variance is usually one line \u2014 ice and water, or the flashing kits \u2014 and it hides inside a total that looks reasonable. The second is labour against the pool. On ${n(k.worst?.revenue || 0)} of revenue we show ${n(k.worst?.materials || 0)} materials and ${n(k.worst?.labour || 0)} labour, so there is not much room between those two and the invoice. I will bring the variance to the weekly.`,
          action: "Pull the cost build for the weakest job and report variances."
        },
        {
          label: "No \u2014 keep it moving",
          reply: `Then we keep it moving and I will watch the bank instead. My only condition is that we do not take a second job from the same customer at the same price until we have seen the final cost. One thin job is a lesson; three is a pricing strategy, and it is the wrong one.`,
          action: "Hold repeat pricing on the weak job until final cost is known."
        }
      ]
    }
  ];
  var opening = (kind, k, when) => {
    const lines = [];
    if (kind === "weekly") {
      lines.push(`Morning. The week is closed and the bank reconciled against the receipts, so these numbers are final, not a guess.`);
      lines.push(`Revenue on the book is ${n(k.rev)} across ${k.jobCount} billed jobs, materials ${pc(k.matPct)} of revenue and subcontractor labour ${pc(k.labPct)}. That leaves ${n(k.gross)} gross, ${pc(k.pl.grossPct)} \u2014 and after the sales commission and the office we are at ${n(k.net)} net, ${pc(k.pl.netPct)}.`);
      lines.push(`Cash is ${n(k.cash)}. ${n(k.ar.total)} is still in receivables${k.ar.rows.length ? `, the oldest at ${k.ar.rows.reduce((m, r) => Math.max(m, r.days), 0)} days` : ""}. GST collected is ${n(k.gst.collected)} against ${n(k.gst.itc)} of input tax credits, so ${n(k.gst.net)} is the government's money sitting in our account, and I want it treated that way.`);
    } else {
      lines.push(`Checking in \u2014 ${fmtDateTime(when)}. I am between files, so this is the short version.`);
      lines.push(`Cash ${n(k.cash)}, receivables ${n(k.ar.total)}, GST owing ${n(k.gst.net)}, gross margin ${pc(k.pl.grossPct)}. Nothing is on fire.`);
    }
    return lines;
  };
  var pushMeeting = (kind) => {
    const b = books();
    const k = snapshot();
    const when = new Date(b.clock).toISOString();
    const meeting = {
      id: `MTG-${String(nextNumber("meeting", { taken: (n4) => (b.meetings || []).some((m) => String(m.id) === `MTG-${String(n4).padStart(3, "0")}`) })).padStart(3, "0")}`,
      kind,
      at: (/* @__PURE__ */ new Date()).toISOString(),
      clock: when,
      title: kind === "weekly" ? "Weekly accounting review" : "Four-hour check-in",
      opening: opening(kind, k, when),
      topics: kind === "weekly" ? WEEKLY_TOPICS(k) : CHECKIN_TOPICS(k),
      figures: { rev: k.rev, net: k.net, gross: k.pl.grossPct, netPct: k.pl.netPct, cash: k.cash, ar: k.ar.total, gst: k.gst.net }
    };
    b.meetings.unshift(meeting);
    b.meetings = b.meetings.slice(0, 30);
    save();
    return meeting;
  };
  var runWeeklyMeeting = ({ silent = false } = {}) => {
    const b = books();
    const m = pushMeeting("weekly");
    const next = new Date(b.clock);
    next.setDate(next.getDate() + 7);
    b.nextWeekly = next.toISOString();
    save();
    if (!silent) toast("Weekly review ready", `The week is closed \u2014 ${m.id}`, "ok");
    return m;
  };
  var runCheckin = ({ silent = false } = {}) => {
    const b = books();
    const m = pushMeeting("checkin");
    const next = new Date(b.clock);
    next.setHours(next.getHours() + 4);
    b.nextCheckin = next.toISOString();
    save();
    if (!silent) toast("Check-in logged", `${m.id}`, "info");
    return m;
  };
  var advanceClock = (hours, { silent = false } = {}) => {
    const b = books();
    const start = new Date(b.clock).getTime();
    const end = start + hours * 36e5;
    b.clock = new Date(end).toISOString();
    let ran = 0;
    let guard = 0;
    while (new Date(b.nextCheckin).getTime() <= end && guard < 60) {
      runCheckin({ silent: true });
      ran += 1;
      guard += 1;
    }
    while (new Date(b.nextWeekly).getTime() <= end && guard < 90) {
      runWeeklyMeeting({ silent: true });
      ran += 1;
      guard += 1;
    }
    save();
    if (!silent) {
      toast("Clock moved", `${hours >= 168 ? "A week" : `${hours} hours`} later \xB7 ${ran} meeting${ran === 1 ? "" : "s"} held`, "ok");
    }
    return ran;
  };
  var TYPE_LABEL = { asset: "Assets", liability: "Liabilities", equity: "Equity", revenue: "Revenue", cogs: "Cost of sales", expense: "Expenses" };
  var NORMAL_DEBIT = /* @__PURE__ */ new Set(["asset", "cogs", "expense"]);
  var cashMovementOf = (entry) => round2((entry.lines || []).reduce((n4, l) => n4 + (l.code === "1000" ? (Number(l.dr) || 0) - (Number(l.cr) || 0) : 0), 0));
  var syncCashEntry = (entry) => {
    const cash = cashMovementOf(entry);
    if (!cash) return;
    const s2 = get();
    s2.store = s2.store || { funds: 0, city: "Calgary", owned: [] };
    s2.store.funds = round2((Number(s2.store.funds) || 0) + cash);
  };
  var bankRows = () => {
    const b = books();
    let balance = 0;
    const rows = b.journal.filter((e) => (e.lines || []).some((l) => l.code === "1000")).slice().sort((a, c) => String(a.date || "").localeCompare(String(c.date || "")) || String(a.at || "").localeCompare(String(c.at || "")) || String(a.id).localeCompare(String(c.id))).map((e) => {
      const amount = cashMovementOf(e);
      balance = round2(balance + amount);
      return { e, amount, balance, cleared: Boolean(b.bank.cleared[e.id]) };
    });
    return rows.reverse();
  };
  /* Bank statement import. The CSV from online banking is read in the browser,
     each line is matched against the book, coded by a saved rule, and only what
     is genuinely new gets posted. Imported lines arrive already cleared, because
     they came off the statement. */
  var BANK_RULE_SEED = [
    { match: "home depot|roofmart|home hardware|canadian tire|lowes|building supply", account: "5000", label: "Materials" },
    { match: "shell|esso|petro|husky|cardlock|fuel", account: "6200", label: "Fuel" },
    { match: "receiver general|cra", account: "2100", label: "CRA \xB7 GST" },
    { match: "wcb|workers compensation", account: "6600", label: "WCB" },
    { match: "insurance|intact|aviva|wawanesa", account: "6600", label: "Insurance" },
    { match: "hydro|atco|enmax|utility", account: "6500", label: "Utilities" },
    { match: "interest|service charge|bank fee", account: "6300", label: "Interest & bank charges" },
    { match: "stripe", account: "4100", label: "Subscription revenue" }
  ];
  var bankRules = () => {
    const b = books();
    if (!Array.isArray(b.bankRules)) {
      b.bankRules = BANK_RULE_SEED.map((r, i) => ({ id: `BR-${i + 1}`, match: r.match, account: r.account, label: r.label, at: todayISO() }));
    }
    return b.bankRules;
  };
  var bankRuleFor = (description) => {
    const text = String(description || "").toLowerCase();
    return bankRules().find((r) => String(r.match || "").toLowerCase().split("|").some((t) => t.trim() && text.includes(t.trim()))) || null;
  };
  var bankDraft = () => books().bankDraft || null;
  var bankSetDraft = (next) => {
    const b = books();
    if (next) b.bankDraft = next;
    else delete b.bankDraft;
    save();
  };
  var bankDateOf = (value) => {
    const pad = (v) => String(v).padStart(2, "0");
    const t = String(value || "").trim();
    let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
    if (m) {
      const a = Number(m[1]);
      const b2 = Number(m[2]);
      const year = m[3].length === 2 ? `20${m[3]}` : m[3];
      if (a > 12 && b2 <= 12) return `${year}-${pad(b2)}-${pad(a)}`;
      return `${year}-${pad(a)}-${pad(b2)}`;
    }
    const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    m = t.match(/^(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})/i);
    if (m) return `${m[3]}-${pad(months[m[2].slice(0, 3).toLowerCase()])}-${pad(m[1])}`;
    return "";
  };
  var bankAmountOf = (value) => {
    const t = String(value || "").replace(/[$,\s]/g, "");
    if (!t || !/\d/.test(t)) return 0;
    const neg = /^\(.*\)$/.test(t) || /^-/.test(t);
    const n = Number(t.replace(/[()]/g, "").replace(/^-/, ""));
    if (!Number.isFinite(n)) return 0;
    return round2(neg ? -n : n);
  };
  var bankParseCsv = (text) => {
    const raw = String(text || "").replace(/\r/g, "").trim();
    if (!raw) return { rows: [], error: "The file is empty." };
    const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
    const first = lines[0];
    const delim = (first.match(/\t/g) || []).length ? "\t" : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ";" : ",";
    const split = (line) => {
      const out = [];
      let cur = "";
      let q = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          if (q && line[i + 1] === '"') { cur += '"'; i += 1; } else q = !q;
        } else if (ch === delim && !q) { out.push(cur); cur = ""; } else cur += ch;
      }
      out.push(cur);
      return out.map((c) => c.trim().replace(/^"|"$/g, ""));
    };
    const head = split(first).map((h) => h.toLowerCase());
    const hasHeader = head.some((h) => /date|amount|description|debit|credit|memo|details|payee/.test(h));
    const find = (names) => head.findIndex((h) => !/date/.test(h) && names.some((n) => h.includes(n)));
    const iDate = hasHeader ? head.findIndex((h) => /date/.test(h)) : 0;
    const iDesc = hasHeader ? find(["description", "memo", "details", "payee", "narrative", "transaction"]) : 1;
    const iAmt = hasHeader ? find(["amount"]) : 2;
    const iDebit = hasHeader ? find(["debit", "withdrawal", "money out"]) : -1;
    const iCredit = hasHeader ? find(["credit", "deposit", "money in"]) : -1;
    const rows = [];
    lines.slice(hasHeader ? 1 : 0).forEach((line) => {
      const cells = split(line);
      const date = bankDateOf(cells[iDate]);
      const description = String(cells[iDesc] || "").slice(0, 90) || "Bank line";
      let amount = iAmt >= 0 ? bankAmountOf(cells[iAmt]) : 0;
      if (!amount && iDebit >= 0 && iCredit >= 0) amount = round2((bankAmountOf(cells[iCredit]) || 0) - (bankAmountOf(cells[iDebit]) || 0));
      if (!date || !amount) return;
      rows.push({ date, description, amount });
    });
    return { rows, error: rows.length ? "" : "No dated lines with an amount were found. Export the statement as a CSV with a date, a description and an amount." };
  };
  /* The names of the statement lines the office already holds. A phone asks the
     office again just before it posts, so a line another phone posted a minute
     ago is left out rather than posted a second time. */
  var officeStatementNames = async () => {
    if (typeof refreshOfficeSums === "function") await refreshOfficeSums().catch(() => null);
    const feed = typeof officeStatementSums === "function" ? officeStatementSums() : null;
    const names = new Set();
    if (feed && Array.isArray(feed.names)) feed.names.forEach((one) => names.add(String(one)));
    return names;
  };
  var officeStatementHeld = (name) => {
    const feed = typeof officeStatementSums === "function" ? officeStatementSums() : null;
    return Boolean(feed && Array.isArray(feed.names) && feed.names.includes(String(name)));
  };
  var bankAlreadyInBook = (date, amount) => {
    const day = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).getTime();
    return books().journal.some((e) => {
      if (String(e.key || "").startsWith("bankimp:")) return false;
      if (Math.abs(cashMovementOf(e) - amount) > 0.005) return false;
      return Math.abs(day(e.date) - day(date)) <= 3 * 864e5;
    });
  };
  var bankStartImport = (text, filename) => {
    const parsed = bankParseCsv(text);
    if (parsed.error) return toast("That file did not read", parsed.error, "warn");
    const b = books();
    b.bankPosted = b.bankPosted || {};
    const rows = parsed.rows.map((r) => {
      const hash = `${r.date}|${r.amount}|${r.description.slice(0, 40)}`;
      const rule = bankRuleFor(r.description);
      /* The office's own list of the lines it holds comes first: a line another
         phone posted is imported before, even when this phone never saved it. */
      const held = officeStatementHeld(hash) || Boolean(b.bankPosted[hash]);
      const status = held ? "dup" : bankAlreadyInBook(r.date, r.amount) ? "matched" : "new";
      return {
        id: uid("BI"),
        date: r.date,
        description: r.description,
        amount: r.amount,
        account: rule ? rule.account : r.amount > 0 ? "4300" : "6100",
        ruleId: rule ? rule.id : "",
        status,
        hash
      };
    });
    bankSetDraft({ id: uid("IMP"), at: (/* @__PURE__ */ new Date()).toISOString(), filename: filename || "statement.csv", rows });
    acctTab = "banking";
    render();
    const fresh = rows.filter((r) => r.status === "new").length;
    toast("Statement read", `${rows.length} line${rows.length === 1 ? "" : "s"} \xB7 ${fresh} new \xB7 ${rows.length - fresh} already in the books`, fresh ? "ok" : "info");
  };
  var bankPostDraft = async () => {
    const b = books();
    const draft = bankDraft();
    if (!draft) return toast("Nothing to post", "Open a statement first.", "warn");
    const fresh = draft.rows.filter((r) => r.status === "new" && r.account && r.account !== "1000");
    if (!fresh.length) return toast("Nothing to post", "Every new line needs an account.", "warn");
    /* What the office holds now, not what this phone saved: a line another phone
       posted between the import and this button is left out here. */
    const office = await officeStatementNames();
    b.bankPosted = b.bankPosted || {};
    b.bank.cleared = b.bank.cleared || {};
    let posted = 0;
    let skipped = 0;
    let already = 0;
    fresh.forEach((r) => {
      if (office.has(r.hash)) { already += 1; r.status = "dup"; return; }
      if (monthClosed(r.date)) { skipped += 1; return; }
      const amount = Math.abs(r.amount);
      const out = r.amount < 0;
      const entry = post(`bankimp:${r.id}`, r.date, r.description, "BANK", out ? [{ code: r.account, dr: amount }, { code: "1000", cr: amount }] : [{ code: "1000", dr: amount }, { code: r.account, cr: amount }], "import");
      if (!entry) return;
      /* The line carries its name, so the office can tell a second phone that
         this line is already posted without guessing at the words. */
      entry.lineName = r.hash;
      syncCashEntry(entry);
      b.bank.cleared[entry.id] = true;
      b.bankPosted[r.hash] = true;
      r.status = "posted";
      posted += 1;
    });
    b.bankImports = b.bankImports || [];
    b.bankImports.unshift({ id: draft.id, at: draft.at, filename: draft.filename, count: posted });
    bankSetDraft(null);
    reconcile();
    save();
    render();
    toast("Statement imported", `${posted} line${posted === 1 ? "" : "s"} posted and cleared${already ? ` \xB7 ${already} the office already held` : ""}${skipped ? ` \xB7 ${skipped} in a closed month left out` : ""}`, skipped || already ? "warn" : "ok");
  };
  /* The office keeps one statement line per name. When another phone posted the
     same line first, the office refuses this phone's copy of it and answers with
     the entry it kept, and the entries another phone saved while this save was on
     its way. This phone drops its own copy, keeps the office's entry, and says
     so, so every phone and the office show the line once. */
  var applyStatementLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const b = books();
    b.bankPosted = b.bankPosted && typeof b.bankPosted === "object" ? b.bankPosted : {};
    const adopt = (entry) => {
      if (!entry || !entry.key) return false;
      if (b.journal.some((e) => String(e && e.key || "") === String(entry.key))) return false;
      b.journal.unshift({ ...entry });
      if (entry.id) b.bank.cleared[entry.id] = true;
      return true;
    };
    drops.forEach((one) => {
      const key = String(one && one.key || "");
      const name = String(one && one.name || "");
      const at = b.journal.findIndex((e) => String(e && e.key || "") === key);
      if (at >= 0) {
        const gone = b.journal[at];
        if (gone && gone.id) delete b.bank.cleared[gone.id];
        b.journal.splice(at, 1);
      }
      if (name) b.bankPosted[name] = true;
      adopt(one && one.entry);
    });
    reconcile();
    save();
    /* The office's list of the lines it holds is read again, so this phone now
       leaves its own copy of the line out of the books: the office counts it
       once, and the two halves never count one line twice. */
    if (typeof refreshOfficeSums === "function") {
      refreshOfficeSums().then(() => {
        reconcile();
        save();
        if (typeof render === "function") render();
      }).catch(() => null);
    }
    if (drops.length && typeof toast === "function") {
      toast("Posted on another phone", `Another phone posted ${drops.length === 1 ? "this line" : `${drops.length} of these lines`} first. The office kept one copy, and this phone dropped the second.`, "warn");
    }
    return drops.length;
  };
  /* The office keeps one manual journal entry per day, memo and lines. When
     another phone typed and posted the same entry first, the office refuses
     this phone's copy and answers with the entry it kept. This phone drops its
     own copy, keeps the office's entry, and says so, so every phone and the
     office show the entry once. */
  var applyManualLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const b = books();
    const adopt = (entry) => {
      if (!entry || !entry.key) return false;
      if (b.journal.some((e) => String(e && e.key || "") === String(entry.key))) return false;
      b.journal.unshift({ ...entry });
      return true;
    };
    drops.forEach((one) => {
      const key = String(one && one.key || "");
      const at = b.journal.findIndex((e) => String(e && e.key || "") === key);
      if (at >= 0) {
        const gone = b.journal[at];
        if (gone && gone.id && b.bank && b.bank.cleared) delete b.bank.cleared[gone.id];
        b.journal.splice(at, 1);
      }
      adopt(one && one.entry);
    });
    reconcile();
    save();
    if (typeof refreshOfficeSums === "function") {
      refreshOfficeSums().then(() => {
        reconcile();
        save();
        if (typeof render === "function") render();
      }).catch(() => null);
    }
    if (typeof toast === "function") {
      toast("Entry posted on another phone", `Another phone posted ${drops.length === 1 ? "this journal entry" : `${drops.length} of these journal entries`} first. The office kept one entry, and this phone dropped the second.`, "warn");
    }
    return drops.length;
  };
  /* The office keeps one typed bank line per day, memo and lines. When another
     phone typed and posted the same bank line first, the office refuses this
     phone's copy and answers with the line it kept. This phone drops its own
     copy, keeps the office's line, and says so, so every phone and the office
     show the line once. */
  var applyBankLineLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const b = books();
    const adopt = (entry) => {
      if (!entry || !entry.key) return false;
      if (b.journal.some((e) => String(e && e.key || "") === String(entry.key))) return false;
      b.journal.unshift({ ...entry });
      return true;
    };
    drops.forEach((one) => {
      const key = String(one && one.key || "");
      const at = b.journal.findIndex((e) => String(e && e.key || "") === key);
      if (at >= 0) {
        const gone = b.journal[at];
        if (gone && gone.id && b.bank && b.bank.cleared) delete b.bank.cleared[gone.id];
        b.journal.splice(at, 1);
      }
      adopt(one && one.entry);
    });
    reconcile();
    save();
    if (typeof refreshOfficeSums === "function") {
      refreshOfficeSums().then(() => {
        reconcile();
        save();
        if (typeof render === "function") render();
      }).catch(() => null);
    }
    if (typeof toast === "function") {
      toast("Bank line posted on another phone", `Another phone posted ${drops.length === 1 ? "this bank line" : `${drops.length} of these bank lines`} first. The office kept one line, and this phone dropped the second.`, "warn");
    }
    return drops.length;
  };
  /* The office keeps one invoice per job, one per progress claim. When another
     phone raised the same invoice first, the office refuses this phone's copy
     and answers with the invoice it kept. This phone drops its own invoice and
     the document it filed for it, takes the office's invoice, and says so, so
     every phone and the office show one invoice and count the money once. */
  var applyInvoiceLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.invoices = Array.isArray(s2.invoices) ? s2.invoices : [];
    const openInv = typeof document !== "undefined" ? document.querySelector("#modal-root #inv-id") : null;
    const openId = openInv && openInv.value ? String(openInv.value) : "";
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = s2.invoices.findIndex((i) => i && String(i.id) === id);
      if (at >= 0) s2.invoices.splice(at, 1);
      const docs = s2.roofing && Array.isArray(s2.roofing.documents) ? s2.roofing.documents : null;
      if (docs) {
        const docId = `INVOICE-${id}`;
        const docAt = docs.findIndex((d) => d && String(d.id || "") === docId);
        if (docAt >= 0) {
          docs.splice(docAt, 1);
          if (typeof rowRemoved === "function") rowRemoved("documents", docId);
        }
      }
      const keep = one && one.invoice;
      if (keep && keep.id) {
        const keepId = String(keep.id);
        const at2 = s2.invoices.findIndex((i) => i && String(i.id) === keepId);
        if (at2 >= 0) s2.invoices[at2] = { ...keep };
        else s2.invoices.unshift({ ...keep });
      }
    });
    /* An invoice box left open on the refused invoice is closed: the invoice it
       showed is no longer this phone's bill. */
    if (openId && drops.some((one) => String(one && one.id || "") === openId) && typeof closeModal === "function") {
      try { closeModal(); } catch (err) {}
    }
    reconcile();
    save();
    /* The office's sums are read again, so this phone leaves its own copy out
       and shows the invoice the office kept. */
    if (typeof refreshOfficeSums === "function") {
      refreshOfficeSums().then(() => {
        reconcile();
        save();
        if (typeof render === "function") render();
      }).catch(() => null);
    }
    if (typeof toast === "function") {
      toast("Raised on another phone", `Another phone raised ${drops.length === 1 ? "this invoice" : `${drops.length} of these invoices`} first. The office kept one invoice, and this phone dropped the second.`, "warn");
    }
    return drops.length;
  };
  var bankImportCard = () => {
    const draft = bankDraft();
    if (!draft) {
      return `<div class="card mb18">
        <div class="card-head"><h3>Import a bank statement</h3><div class="right">${badge("CSV", "muted")}</div></div>
        <div class="small muted mb10">Download the statement as a CSV from online banking and open it here. Each line is matched against the books and against the list of statement lines the office already holds, coded by your saved rules, and only what is genuinely new gets posted. A line another phone posted is imported before, so it is never posted twice.</div>
        <div class="btn-row"><label class="btn primary" for="bank-file">${icon("file")}Choose the statement</label><input id="bank-file" type="file" accept=".csv,text/csv,text/plain" hidden><span class="tiny dim">Nothing posts until you have looked at the lines.</span></div>
      </div>`;
    }
    const rows = draft.rows;
    const fresh = rows.filter((r) => r.status === "new");
    const matched = rows.filter((r) => r.status === "matched").length;
    const dup = rows.filter((r) => r.status === "dup").length;
    const total = round2(fresh.reduce((n4, r) => n4 + Math.abs(r.amount), 0));
    return `<div class="card mb18">
      <div class="card-head"><h3>${esc(draft.filename)}</h3><div class="right">${badge(`${fresh.length} new \xB7 ${matched} in the books \xB7 ${dup} imported before`, "muted")}</div></div>
      <div class="small muted mb10">Check the account on each new line. A saved rule filled in what it recognised; change anything that is wrong and it stays changed.</div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Date</th><th>Description</th><th class="r">Amount</th><th>Account</th><th>Status</th><th></th></tr></thead><tbody>
        ${rows.map((r) => `<tr>
          <td class="small nowrap">${fmtDate(r.date)}</td>
          <td class="small">${esc(r.description)}</td>
          <td class="r num" style="color:${r.amount >= 0 ? "var(--ok)" : "var(--bad)"}">${r.amount >= 0 ? "+" : ""}${money(r.amount)}</td>
          <td>${r.status === "new" ? `<select data-bank-acct="${esc(r.id)}" class="tiny">${accountList().filter((a) => a.code !== "1000").map((a) => `<option value="${a.code}" ${a.code === r.account ? "selected" : ""}>${a.code} \xB7 ${esc(a.name)}</option>`).join("")}</select>` : `<span class="tiny dim">${esc(r.account)}</span>`}</td>
          <td>${r.status === "new" ? badge(r.ruleId ? "Rule" : "New", r.ruleId ? "viking" : "warn") : r.status === "matched" ? badge("In the books", "ok") : r.status === "dup" ? badge("Imported before", "muted") : badge("Posted", "ok")}</td>
          <td class="r">${r.status === "new" ? `<button class="btn xs ghost" data-action="acct-bank-rule-open" data-id="${esc(r.id)}">Make a rule</button>` : ""}</td>
        </tr>`).join("")}
      </tbody></table></div>
      <div class="btn-row mt12">
        <button class="btn primary" data-action="acct-bank-import-post" ${fresh.length ? "" : "disabled"}>${icon("check")}Post ${fresh.length} line${fresh.length === 1 ? "" : "s"} \xB7 ${money(total)}</button>
        <button class="btn ghost" data-action="acct-bank-import-cancel">Cancel</button>
      </div>
    </div>`;
  };
  var bankRulesCard = () => `<div class="card">
    <div class="card-head"><h3>Saved rules</h3><div class="right">${badge(`${bankRules().length}`, "muted")}</div></div>
    <div class="small muted mb8">A rule codes a line by what is written on it, so the same store lands in the same account every month.</div>
    ${bankRules().slice(0, 10).map((r) => `<div class="between small" style="gap:8px;padding:4px 0"><span>${esc(r.match)}</span><span class="flex gap6">${badge(acct(r.account).code, "muted")}<button class="btn xs ghost" data-action="acct-bank-rule-del" data-id="${esc(r.id)}">${icon("x")}</button></span></div>`).join("")}
    <div class="tiny dim mt8">A new rule is made from a line on an imported statement: “Make a rule”, then choose the account.</div>
  </div>`;
  var bankView = () => {
    const b = books();
    const rows = bankRows();
    const cleared = round2(b.journal.reduce((n4, e) => n4 + (b.bank.cleared[e.id] ? cashMovementOf(e) : 0), 0));
    const book = rows[0]?.balance || 0;
    const statement = round2(Number(b.bank.statementBalance) || 0);
    /* The statement is reconciled against the lines marked cleared, not the whole
       book: the uncleared lines are the ones the bank has not shown yet, so they
       are the difference between the statement and the book, not an error. */
    return { b, bank: b.bank, rows, cleared, book, statement, difference: round2(statement - cleared), uncleared: rows.filter((r) => !r.cleared).length };
  };
  var monthActualFor = (code, key) => {
    const type = acct(code).type;
    let total = 0;
    books().journal.filter((e) => String(e.date || "").startsWith(key)).forEach((e) => {
      (e.lines || []).filter((l) => l.code === code).forEach((l) => {
        total += NORMAL_DEBIT.has(type) ? (Number(l.dr) || 0) - (Number(l.cr) || 0) : (Number(l.cr) || 0) - (Number(l.dr) || 0);
      });
    });
    return round2(total);
  };
  var budgetView = () => {
    const b = books();
    const key = monthKeyNow();
    const rows = accountList().filter((a) => ["revenue", "cogs", "expense"].includes(a.type)).map((a) => {
      const budget = round2(Number(b.budgets[a.code]) || 0);
      const actual = monthActualFor(a.code, key);
      return { ...a, budget, actual, variance: round2(actual - budget) };
    });
    return { b, key, rows };
  };
  var liveAcctPanel = (kind, cells) => `<div class="note mt10" data-live-acct="${esc(kind)}" aria-live="polite">
    <div class="between wrap" style="gap:8px 18px">${cells.map((c) => `<span class="small">${esc(c.label)} <b class="num" data-lf="${esc(c.key)}">${c.value}</b></span>`).join("")}</div>
    <div class="tiny dim mt4">Updates as you type. Nothing posts until you save.</div>
  </div>`;
  var paintLiveAcct = (panel) => {
    const kind = String(panel.getAttribute("data-live-acct") || "");
    const set = (key, value, tone) => {
      const el = panel.querySelector(`[data-lf="${key}"]`);
      if (!el) return;
      el.textContent = value;
      el.style.color = tone || "";
    };
    if (kind === "budget") {
      const actual = monthActualFor(val("budget-code"), monthKeyNow());
      const budget = round2(Math.max(0, Number(val("budget-amount")) || 0));
      const variance = round2(actual - budget);
      set("actual", money(actual));
      set("budget", money(budget));
      set("variance", budget ? `${variance >= 0 ? "+" : ""}${money(variance)}` : "\u2014");
      return;
    }
    if (kind === "journal") {
      let dr = 0;
      let cr = 0;
      for (let n = 1; n <= 4; n += 1) {
        dr += Number(val(`je-dr-${n}`)) || 0;
        cr += Number(val(`je-cr-${n}`)) || 0;
      }
      dr = round2(dr);
      cr = round2(cr);
      const diff = round2(dr - cr);
      set("dr", money(dr));
      set("cr", money(cr));
      set("diff", Math.abs(diff) < 0.01 ? "Balanced" : `${diff > 0 ? "+" : "\u2212"}${money(Math.abs(diff))}`, Math.abs(diff) < 0.01 ? "var(--ok)" : "var(--bad)");
      return;
    }
    if (kind === "bank") {
      const bank = bankView();
      const amount = round2(Math.max(0, Number(val("bank-amount")) || 0));
      const after = round2(bank.book + (val("bank-direction") === "out" ? -amount : amount));
      set("cash", money(bank.book));
      set("after", money(after), after < 0 ? "var(--bad)" : "");
      return;
    }
    if (kind === "statement") {
      const bank = bankView();
      const typed = round2(Number(val("stmt-balance")) || 0);
      const diff = round2(typed - bank.cleared);
      set("cleared", money(bank.cleared));
      set("difference", money(diff), Math.abs(diff) < 0.01 ? "var(--ok)" : "var(--warn)");
      return;
    }
    if (kind === "expense") {
      const amount = round2(Math.max(0, Number(val("exp-amount")) || 0));
      const gst = checked("exp-gst") ? round2(amount * GST_RATE2) : 0;
      set("amount", money(amount));
      set("gst", money(gst));
      set("total", money(round2(amount + gst)));
      return;
    }
    if (kind === "trip") {
      const fuel = round2(Number(val("trip-fuel")) || 0);
      const meals = round2(Number(val("trip-meals")) || 0);
      const lodging = round2(Number(val("trip-lodging")) || 0);
      const other = round2(Number(val("trip-other")) || 0);
      const cost = round2(fuel + meals + lodging + other);
      const gst = round2((fuel + lodging + meals) * GST_RATE2);
      set("cost", money(cost));
      set("gst", money(gst));
      set("total", money(round2(cost + gst)));
      return;
    }
    if (kind === "loan") {
      const product = loanProduct(val("loan-product"));
      const amount = round2(Math.max(0, Number(val("loan-amount")) || 0));
      const months = Math.max(1, Number(val("loan-term")) || product.months);
      const payment = product.interestOnly ? round2(amount * product.rate / 1200) : monthlyPayment(amount, product.rate, months);
      set("amount", money(amount));
      set("payment", money(payment));
      return;
    }
    if (kind === "claim") {
      const row = progressBilling().rows.find((r) => r.w.id === val("claim-job"));
      if (!row) return;
      const pct = Math.max(0, Math.min(100, Number(val("claim-pct")) || 0));
      const typed = round2(Number(val("claim-amount")) || 0);
      const amount = Math.min(row.balance, Math.max(0, typed > 0 ? typed : round2(row.revised * pct / 100 - row.billed)));
      set("balance", money(row.balance));
      set("claim", money(amount));
      set("retainage", money(round2(amount * HOLDBACK_RATE)));
    }
  };
  var tigerStoreBooksSummary = () => {
    const s2 = get();
    const ts = s2.tigerStore || {};
    const b = balances();
    const credit = (code) => round2(-signed(b[code]));
    const orders = (Array.isArray(ts.orders) ? ts.orders : []).filter((o) => o && o.pay !== "xp");
    const live = orders.filter((o) => o.status !== "Returned");
    const storeSales = round2(live.reduce((n, o) => n + (Number(o.amountDue) || 0) + (Number(o.creditUsed) || 0), 0));
    const storeDue = round2(live.reduce((n, o) => n + (Number(o.amountDue) || 0), 0));
    const storePaid = round2(live.reduce((n, o) => n + (o.paidAt ? Number(o.amountDue) || 0 : 0), 0));
    const storeCreditUsed = round2(live.reduce((n, o) => n + (Number(o.creditUsed) || 0), 0));
    const allGiftCards = (Array.isArray(ts.giftCards) ? ts.giftCards : []).filter((g) => g && Number(g.amount) > 0);
    const giftPaid = (g) => Boolean(g && (g.paymentStatus === "Paid" || g.paidAt || !g.paymentStatus));
    const giftCards = allGiftCards.filter(giftPaid);
    const giftTotal = round2(giftCards.reduce((n, g) => n + (Number(g.amount) || 0), 0));
    const giftPending = round2(giftCards.filter((g) => g.status !== "claimed").reduce((n, g) => n + (Number(g.amount) || 0), 0));
    const giftAwaiting = round2(allGiftCards.filter((g) => !giftPaid(g)).reduce((n, g) => n + (Number(g.amount) || 0), 0));
    const credits = (Array.isArray(ts.credits) ? ts.credits : []).filter((r) => r && r.email);
    const creditOutstanding = round2(credits.reduce((n, r) => n + Math.max(0, Number(r.balance) || 0), 0));
    const adPayments = (Array.isArray(ts.adPayments) ? ts.adPayments : []).filter((p) => p && Number(p.amount) > 0);
    const adTotal = round2(adPayments.reduce((n, p) => n + (Number(p.amount) || 0), 0));
    const adBase = round2(adPayments.reduce((n, p) => n + (Number(p.monthly != null ? p.monthly : Number(p.amount) - (Number(p.gst) || 0)) || 0), 0));
    const adGst = round2(adPayments.reduce((n, p) => n + (Number(p.gst) || 0), 0));
    return {
      orders, live, storeSales, storeDue, storePaid, storeCreditUsed,
      giftCards, giftTotal, giftPending, giftAwaiting, credits, creditOutstanding, pendingPlusCredit: round2(giftPending + creditOutstanding),
      adPayments, adTotal, adBase, adGst,
      bookStoreRevenue: credit("4180"), bookAdRevenue: credit("4190"), bookAdGst: credit("2100") ? round2(Number(signed(b["2100"]) || 0)) : 0,
      bookLiability: credit("2250"), bookCreditExpense: round2(signed(b["6170"]) || 0),
      bankCash: round2(Number(s2.store?.funds) || 0), bookCash: round2(signed(b["1000"]) || 0)
    };
  };
  var tigerStoreBooksCard = () => {
    const sb = tigerStoreBooksSummary();
    return `<div class="card mb18" id="books-store-card" data-store-revenue="${sb.storeSales}" data-ad-revenue="${sb.adTotal}" data-credit-liability="${sb.pendingPlusCredit}">
      <div class="card-head"><h3>Tiger Striped Store &amp; partner advertising</h3><div class="right flex gap8 wrap">${badge("In the books", "ok")}<a class="btn xs ghost" href="#/accounting/store">${icon("bill")}Open store &amp; ads books</a></div></div>
      <div class="grid g4">
        ${stat({ k: "Store sales", v: money(sb.storeSales), s: `${sb.live.length} order${sb.live.length === 1 ? "" : "s"} in the books` })}
        ${stat({ k: "Partner ads", v: money(sb.adTotal), s: `${sb.adPayments.length} payment${sb.adPayments.length === 1 ? "" : "s"} incl. GST` })}
        ${stat({ k: "Store credit owed", v: money(sb.pendingPlusCredit), s: "gift cards + account credit" })}
        ${stat({ k: "Store & ad cash", v: money(round2(sb.storePaid + sb.giftTotal + sb.adTotal)), s: "receipts recorded in the bank" })}
      </div>
      <div class="small muted mt10">Store orders post to Tiger Striped Store sales, gift cards and store credit post to the store credit liability, and partner tier payments post to partner advertising revenue with GST. The store page, the advertising page and these books use the same records.</div>
    </div>`;
  };
  var tigerStoreBooksBody = () => {
    const sb = tigerStoreBooksSummary();
    const orderRows = sb.orders.slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 20);
    return `
      <div class="grid g4 mb18">
        ${stat({ k: "Store sales revenue", v: money(sb.bookStoreRevenue), s: `${money(sb.storeSales)} live orders \xB7 ${money(sb.storeCreditUsed)} paid with credit` })}
        ${stat({ k: "Partner ad revenue", v: money(sb.bookAdRevenue), s: `${money(sb.adGst)} GST \xB7 ${money(sb.adTotal)} collected` })}
        ${stat({ k: "Gift card & credit liability", v: money(sb.bookLiability), s: `${money(sb.giftPending)} pending gift cards + ${money(sb.creditOutstanding)} account credit` })}
        ${stat({ k: "Store credit expense", v: money(sb.bookCreditExpense), s: "credit added by the office less taken away" })}
      </div>
      <div class="grid g2">
        <div class="card" id="books-store-summary" data-book-store="${sb.bookStoreRevenue}" data-book-ad="${sb.bookAdRevenue}" data-book-ad-gst="${sb.adGst}" data-book-liability="${sb.bookLiability}" data-credit-liability="${sb.bookLiability}" data-book-credit-expense="${sb.bookCreditExpense}" data-store-sales="${sb.storeSales}" data-credit-owed="${sb.pendingPlusCredit}" data-ad-total="${sb.adTotal}">
          <div class="card-head"><h3>Tiger Striped Store in the books</h3><div class="right"><a class="btn xs ghost" href="#/tiger-store">${icon("card")}Open the store</a></div></div>
          ${kv("Store orders in the books", `${sb.live.length} live \xB7 ${sb.orders.length - sb.live.length} returned`)}
          ${kv("Tiger Striped Store sales (4180)", money(sb.bookStoreRevenue))}
          ${kv("Paid or ready for delivery (receivable)", money(sb.storeDue - sb.storePaid))}
          ${kv("Store order cash collected", money(sb.storePaid))}
          ${kv("Paid with store credit", money(sb.storeCreditUsed))}
          ${kv("Gift cards sold", `${sb.giftCards.length} \xB7 ${money(sb.giftTotal)}`)}
          ${kv("Store credit owed to accounts", money(sb.creditOutstanding))}
          <div class="tiny dim mt8">Each order posts its sale to store sales and accounts receivable (or the store credit liability when credit pays). Marking an order paid moves it from receivable to cash. A return reverses the sale and puts credit back on the buyer's account. Gift cards put cash in the bank against the store credit liability until they are spent.</div>
        </div>
        <div class="card" id="books-ads-summary">
          <div class="card-head"><h3>Partner advertising in the books</h3><div class="right"><a class="btn xs ghost" href="#/advertising">${icon("star")}Open partner ads</a></div></div>
          ${kv("Partner ad payments", String(sb.adPayments.length))}
          ${kv("Partner advertising revenue (4190)", money(sb.bookAdRevenue))}
          ${kv("GST collected on ads (2100)", money(sb.adGst))}
          ${kv("Total collected from partners", money(sb.adTotal))}
          <div class="tiny dim mt8">A partner pays the $2,500 tier plus 5% GST ($2,625). The books split it: $2,500 partner advertising revenue, $125 GST payable, and $2,625 cash in the operating account. The same payment is on the partner advertisement page.</div>
        </div>
      </div>
      <div class="card mt18" id="books-store-orders">
        <div class="card-head"><h3>Store orders \xB7 book detail</h3><div class="right">${badge(`${orderRows.length} shown`, "tiger")}</div></div>
        ${orderRows.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Order</th><th>Item</th><th>Buyer</th><th class="r">Cash due</th><th class="r">Credit used</th><th class="r">Revenue</th><th>Status</th></tr></thead><tbody>
          ${orderRows.map((o) => {
            const due = round2(Number(o.amountDue) || 0);
            const cu = round2(Number(o.creditUsed) || 0);
            const revenue = round2(due + cu);
            const reversed = o.status === "Returned";
            return `<tr data-book-order="${esc(o.id || "")}" data-book-revenue="${reversed ? 0 : revenue}">
              <td class="small"><b>${esc(o.id || "")}</b><div class="tiny dim">${esc(fmtDate(String(o.at || "").slice(0, 10)))}</div></td>
              <td class="small">${esc(o.itemName || "")}</td>
              <td class="small">${esc(o.buyerName || o.buyerEmail || "")}</td>
              <td class="r num">${money(due)}</td>
              <td class="r num">${cu ? money(cu) : "\u2014"}</td>
              <td class="r num"><b>${reversed ? `<s>${money(revenue)}</s>` : money(revenue)}</b></td>
              <td>${reversed ? badge("Returned \xB7 reversed", "muted") : o.paidAt ? badge("Paid", "ok") : due > 0 ? badge("In the bank when paid", "warn") : badge("Paid with credit", "ok")}</td>
            </tr>`;
          }).join("")}
        </tbody></table></div>` : `<div class="small muted mt10">No dollar store orders yet. Orders will post here as soon as they are placed in the store.</div>`}
      </div>
      <div class="card mt18" id="books-ads-payments">
        <div class="card-head"><h3>Partner ad payments \xB7 book detail</h3><div class="right">${badge(money(sb.adTotal), "viking")}</div></div>
        ${sb.adPayments.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Payment</th><th>Partner</th><th class="r">Revenue</th><th class="r">GST</th><th class="r">Cash</th></tr></thead><tbody>
          ${sb.adPayments.slice().reverse().map((p) => `<tr data-book-ad="${esc(p.id || "")}" data-ad-base="${round2(Number(p.monthly) || 0)}" data-ad-gst="${round2(Number(p.gst) || 0)}">
            <td class="small"><b>${esc(p.id || "")}</b><div class="tiny dim">${esc(fmtDate(String(p.at || "").slice(0, 10)))}</div></td>
            <td class="small">${esc(p.business || p.contractorId || "")}</td>
            <td class="r num">${money(p.monthly || 0)}</td>
            <td class="r num">${money(p.gst || 0)}</td>
            <td class="r num"><b>${money(p.amount || 0)}</b></td>
          </tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted mt10">No partner advertising payments yet. A paid partner tier will post here with its revenue and GST split.</div>`}
      </div>`;
  };
  var acctTab = "overview";
  var acctIncomeFrom = "";
  var acctIncomeTo = "";
  var acctDateOk = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
  var acctIncomeRange = () => {
    let from = acctDateOk(acctIncomeFrom) ? acctIncomeFrom : "";
    let to = acctDateOk(acctIncomeTo) ? acctIncomeTo : "";
    if (from && to && from > to) {
      const swap = from;
      from = to;
      to = swap;
    }
    const label = from && to ? `${fmtDate(from, true)} to ${fmtDate(to, true)}` : from ? `From ${fmtDate(from, true)}` : to ? `Up to ${fmtDate(to, true)}` : "Whole book to date";
    return { from, to, label, active: Boolean(from || to) };
  };
  /* Month and quarter presets for the income statement dates. Both dates are
     included, so a preset is the same as typing the two dates in the boxes. */
  var acctDatePreset = (id) => {
    const today = todayISO();
    const y = Number(today.slice(0, 4));
    const m = Number(today.slice(5, 7));
    if (!y || !m) return null;
    const pad = (n) => String(n).padStart(2, "0");
    const firstOf = (yy, mm) => `${yy}-${pad(mm)}-01`;
    const lastOf = (yy, mm) => addDays(mm === 12 ? `${yy + 1}-01-01` : `${yy}-${pad(mm + 1)}-01`, -1);
    const span = (from, to) => `${fmtDate(from, true)} to ${fmtDate(to, true)}`;
    if (id === "this-month") {
      const from = firstOf(y, m);
      return { from, to: today, label: `This month \xB7 ${span(from, today)}` };
    }
    if (id === "last-month") {
      const py = m === 1 ? y - 1 : y;
      const pm = m === 1 ? 12 : m - 1;
      const from = firstOf(py, pm);
      const to = lastOf(py, pm);
      return { from, to, label: `Last month \xB7 ${span(from, to)}` };
    }
    const q = Math.floor((m - 1) / 3);
    if (id === "this-quarter") {
      const from = firstOf(y, q * 3 + 1);
      return { from, to: today, label: `This quarter \xB7 ${span(from, today)}` };
    }
    if (id === "last-quarter") {
      const pq = q === 0 ? 3 : q - 1;
      const py = q === 0 ? y - 1 : y;
      const from = firstOf(py, pq * 3 + 1);
      const to = lastOf(py, pq * 3 + 3);
      return { from, to, label: `Last quarter \xB7 ${span(from, to)}` };
    }
    return null;
  };
  var lastAcctParam = "";
  var sheetPick = "trade-summary";
  var acctTdFrom = "";
  var acctTdTo = "";
  var acctTdDriver = "";
  var acctTdDriverKey = (r) => String(r && (r.driverId || r.driver) || "");
  var acctTdDay = (d) => d ? fmtDate(new Date(`${d}T12:00:00`).toISOString(), true) : "";
  var acctTdRange = () => {
    let from = String(acctTdFrom || "");
    let to = String(acctTdTo || "");
    if (from && to && from > to) {
      const swap = from;
      from = to;
      to = swap;
    }
    return {
      from,
      to,
      active: Boolean(from || to),
      label: from && to ? `${acctTdDay(from)} to ${acctTdDay(to)}` : from ? `From ${acctTdDay(from)}` : to ? `Up to ${acctTdDay(to)}` : "All payout dates"
    };
  };
  var acctTdInRange = (paidAt, range) => {
    if (!range || !range.active) return true;
    const day = String(paidAt || "").slice(0, 10);
    if (!day) return false;
    if (range.from && day < range.from) return false;
    if (range.to && day > range.to) return false;
    return true;
  };
  /* Tool Delivery driver payouts. manual=false gives the payouts the system
     released at job completion; manual=true gives the ones the office marked
     paid by hand. Jobs are matched to a work order by stored id or, when there
     is none, by the drop-off / job address. */
  var toolDeliveryPayouts = (manual) => {
    const s2 = get();
    const tl = s2.toolDelivery || {};
    const drivers = Array.isArray(tl.applications) ? tl.applications : [];
    const workOrders = Array.isArray(s2.roofing?.workOrders) ? s2.roofing.workOrders : [];
    const normAddr = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const matchWorkOrder = (r) => {
      const direct = r.woId || r.workOrderId || r.jobId || "";
      if (direct) {
        const w = workOrders.find((x) => x && String(x.id) === String(direct));
        if (w) return w;
      }
      const key = normAddr(r.dropoffAddress || r.jobAddress);
      if (key.length < 5) return null;
      return workOrders.find((w) => {
        if (!w) return false;
        const a = normAddr(w.address);
        if (!a) return false;
        return a === key || a.startsWith(`${key} `) || key.startsWith(`${a} `);
      }) || null;
    };
    return (Array.isArray(tl.requests) ? tl.requests : [])
      .filter((r) => r && r.payoutStatus === "Paid" && (manual ? r.autoPaidAtCompletion !== true : (r.autoPaidAtCompletion === true && r.paidAt)))
      .map((r) => {
        const q = r.rate || {};
        const driver = drivers.find((a) => a && a.id === r.driverId) || null;
        const wo = matchWorkOrder(r);
        return {
          id: r.id,
          manual: manual,
          paidAt: r.paidAt || "",
          completedAt: r.completedAt || r.paidAt,
          pickup: r.pickupAddress || "",
          job: r.dropoffAddress || r.jobAddress || "",
          customer: r.party || r.requestedByName || "",
          driverId: r.driverId || "",
          driver: driver?.name || r.driverName || r.pickup?.driverSignedName || "Driver",
          driverCompany: driver?.company || "",
          woId: wo ? String(wo.id || "") : "",
          woStatus: wo ? String(wo.status || "") : "",
          woCustomer: wo ? String(wo.customer || "") : "",
          amount: round2(Number(q.driverPay) || 0),
          customerTotal: round2(Number(q.customerTotal) || 0),
          tigerFee: round2(Number(q.tigerFee) || 0)
        };
      })
      .sort((a, b) => String(b.paidAt || "").localeCompare(String(a.paidAt || "")));
  };
  var toolDeliveryReport = () => {
    const range = acctTdRange();
    const driverKey = String(acctTdDriver || "");
    const allCompletion = toolDeliveryPayouts(false);
    const allManual = toolDeliveryPayouts(true);
    const driverMap = new Map();
    [...allCompletion, ...allManual].forEach((r) => {
      const key = acctTdDriverKey(r);
      if (key && !driverMap.has(key)) driverMap.set(key, { key, driver: r.driver, driverId: r.driverId, company: r.driverCompany });
    });
    const driverOptions = [...driverMap.values()].sort((a, b) => String(a.driver).localeCompare(String(b.driver)));
    const chosenDriver = driverKey ? driverOptions.find((d) => d.key === driverKey) : null;
    const driverActive = Boolean(driverKey);
    const matchesDriver = (r) => !driverActive || acctTdDriverKey(r) === driverKey;
    const completion = allCompletion.filter((r) => acctTdInRange(r.paidAt, range) && matchesDriver(r));
    const manual = allManual.filter((r) => acctTdInRange(r.paidAt, range) && matchesDriver(r));
    const all = [...completion, ...manual].sort((a, b) => String(b.paidAt || "").localeCompare(String(a.paidAt || "")));
    const total = round2(completion.reduce((n4, r) => n4 + r.amount, 0));
    const manualTotal = round2(manual.reduce((n4, r) => n4 + r.amount, 0));
    const grandTotal = round2(total + manualTotal);
    const byDriver = {};
    all.forEach((r) => {
      const key = r.driverId || r.driver;
      if (!byDriver[key]) byDriver[key] = { key, driver: r.driver, driverId: r.driverId, company: r.driverCompany, count: 0, completionCount: 0, manualCount: 0, completion: 0, manual: 0, total: 0, lastPaid: "", woIds: [] };
      const d = byDriver[key];
      d.count += 1;
      if (r.manual) {
        d.manualCount += 1;
        d.manual = round2(d.manual + r.amount);
      } else {
        d.completionCount += 1;
        d.completion = round2(d.completion + r.amount);
      }
      d.total = round2(d.total + r.amount);
      if (String(r.paidAt || "") > String(d.lastPaid || "")) d.lastPaid = r.paidAt || "";
      if (r.woId && !d.woIds.includes(r.woId)) d.woIds.push(r.woId);
      if (!d.company && r.driverCompany) d.company = r.driverCompany;
    });
    const drivers = Object.values(byDriver).sort((a, b) => b.total - a.total || String(a.driver).localeCompare(String(b.driver)));
    const driverLabel = driverActive ? (chosenDriver ? chosenDriver.driver : driverKey) : "All drivers";
    const filtered = Boolean(range.active || driverActive);
    const filterLabel = driverActive ? `${driverLabel} · ${range.active ? range.label : "All payout dates"}` : range.label;
    const filterState = range.active && driverActive ? "Date and driver filters on" : range.active ? "Date filter on" : driverActive ? "Driver filter on" : "All dates";
    return { range, driver: driverKey, driverActive, driverLabel, driverOptions, filtered, filterLabel, filterState, completion, manual, all, total, manualTotal, grandTotal, drivers, driversPaid: drivers.length, latest: all[0] || null };
  };
  var tabs = () => [
    ["overview", "Overview"],
    ["store", "Store & ads"],
    ["banking", "Banking"],
    ["cashflow", "Cash flow"],
    ["chart", "Chart of accounts"],
    ["journal", "Journal entries"],
    ["budgets", "Budgets"],
    ["overhead", "Overhead & tax"],
    ["pl", "Profit & loss"],
    ["income", "Income statement"],
    ["balance", "Balance sheet"],
    ["jobs", "Job costing"],
    ["financials", "Job financials"],
    ["close", "Month-end"],
    ["tax", "GST & compliance"],
    ["t5018", "T5018 slips"],
    ["tool-delivery", "Tool delivery payouts"],
    ["statements", "Customer statements"],
    ["exports", "Export & email"],
    ["loans", "Loans & debt"],
    ["spend", "Trips & write-offs"],
    ["sheets", "Spreadsheets"],
    ["meetings", "Meetings"]
  ];
  var sheetSet = () => buildSheets({
    pl: profitAndLoss(),
    bs: balanceSheet(),
    tb: trialBalance(),
    gst: gstSummary(),
    ar: receivables(),
    aging: typeof officeAgingSums === "function" ? officeAgingSums() : null,
    cash: cashBooks(),
    jobs: jobCosting(),
    holdbacks: holdbackRegister(),
    journal: books().journal
  });
  var share = (amount, rev) => Number(rev) >= 1e3 ? pc(Number(amount) / Math.max(1, Number(rev)) * 100) : "\u2014";
  var plTable = (pl) => `
  <div class="tbl-wrap"><table class="tbl compact fit">
    <thead><tr><th>Account</th><th class="r">Amount</th><th class="r">% of revenue</th></tr></thead>
    <tbody>
      ${pl.revenue.map((a) => `<tr><td>${esc(a.code)} \xB7 ${esc(a.name)}</td><td class="r num">${money(a.amount)}</td><td class="r num">${share(a.amount, pl.rev)}</td></tr>`).join("")}
      <tr><td><b>Revenue</b></td><td class="r num"><b>${money(pl.rev)}</b></td><td class="r num">${pl.rev >= 1e3 ? "100.0%" : "\u2014"}</td></tr>
      ${pl.cogs.map((a) => `<tr><td>${esc(a.code)} \xB7 ${esc(a.name)}</td><td class="r num">(${money(a.amount)})</td><td class="r num">${share(a.amount, pl.rev)}</td></tr>`).join("")}
      <tr><td><b>Gross profit</b></td><td class="r num"><b>${money(pl.gross)}</b></td><td class="r num"><b>${share(pl.gross, pl.rev)}</b></td></tr>
      ${pl.expenses.map((a) => `<tr><td>${esc(a.code)} \xB7 ${esc(a.name)}</td><td class="r num">(${money(a.amount)})</td><td class="r num">${share(a.amount, pl.rev)}</td></tr>`).join("")}
      <tr><td><b>Net income</b></td><td class="r num"><b>${money(pl.net)}</b></td><td class="r num"><b>${share(pl.net, pl.rev)}</b></td></tr>
    </tbody>
  </table></div>`;
  var meetingCard = (m, compact = false) => {
    const b = books();
    const answers = b.answers[m.id] || {};
    return `<div class="card" style="margin-bottom:14px">
    <div class="card-head">
      <h3>${esc(m.title)}</h3>
      <div class="right">${badge(m.kind === "weekly" ? "Weekly" : "Check-in", m.kind === "weekly" ? "tiger" : "muted")} ${badge(fmtDateTime(m.clock), "muted")}</div>
    </div>
    <div class="small muted">${m.opening.map((p) => `<p style="margin:0 0 8px">${esc(p)}</p>`).join("")}</div>
    ${m.topics.map((t, ti) => {
      const chosen = answers[ti];
      return `<div class="mt14" style="border-top:1px solid rgba(255,255,255,.08);padding-top:12px">
        <div style="font-weight:650;font-size:16.9px">${esc(t.title)}</div>
        <div class="small" style="margin:6px 0 10px">${esc(t.question)}</div>
        ${chosen == null ? `<div class="flex gap8 wrap">${t.options.map((o, oi) => `<button class="btn subtle sm" data-action="acct-answer" data-id="${m.id}|${ti}|${oi}">${esc(o.label)}</button>`).join("")}</div>` : `<div class="note" style="padding:10px 12px"><div class="small">${esc(t.options[chosen].reply)}</div><div class="tiny dim mt8">Action: ${esc(t.options[chosen].action)}</div></div>`}
      </div>`;
    }).join("")}
  </div>`;
  };
  var statementCard = (led) => {
    const customers = statementCustomers();
    const b = books();
    if (!customers.length || !led.customer) {
      return `<div class="card mb18"><div class="card-head"><h3>Statement of account</h3></div>
        ${emptyState("No statements yet", "Bill a job and the customer's statement builds itself from the invoice and its payments.")}</div>`;
    }
    const sent = (b.statementSent || {})[led.customer.key];
    const period = statementPeriod();
    const invoices = led.lines.filter((l) => l.kind === "invoice").length;
    const payments = led.lines.filter((l) => l.kind === "payment").length;
    return `<div class="card mb18">
      <div class="card-head"><h3>Statement of account</h3><div class="right">${sent ? badge(`${sent.simulated ? "Captured" : "Sent"} ${fmtDate(sent.at)}`, sent.simulated ? "muted" : "ok") : badge("Not sent", "muted")}</div></div>
      <div class="grid g-2-1" style="align-items:end;gap:14px">
        <div>
          ${field({ label: "Customer", id: "statement-cust", type: "select", value: led.customer.key, options: customers.map((c) => ({ value: c.key, label: `${c.name} \xB7 ${money(c.balance)} owing`, selected: c.key === led.customer.key })) })}
          <div class="btn-row mt10">${statementPeriods().map(([id, label]) => `<button class="btn sm ${period === id ? "primary" : "subtle"}" data-action="acct-statement-period" data-id="${id}">${esc(label)}</button>`).join("")}</div>
        </div>
        <div class="small muted">${led.customer.email ? `Sends to <b>${esc(led.customer.email)}</b>` : "No email on file \u2014 add one on the customer's job and the statement can be sent."}<div class="tiny dim mt6">${esc(led.range.label)}</div></div>
      </div>
      <div class="grid g3 mb14 mt14">
        ${stat({ k: "Balance due", v: money(led.balance), s: led.overdue > 0 ? `${money(led.overdue)} past due` : "nothing past due" })}
        ${stat({ k: "Billed in period", v: money(led.billed), s: `${invoices} invoice${invoices === 1 ? "" : "s"}` })}
        ${stat({ k: "Paid in period", v: money(led.paid), s: `${payments} payment${payments === 1 ? "" : "s"}` })}
      </div>
      <div class="tbl-wrap"><table class="tbl compact fit">
        <thead><tr><th>Date</th><th>Reference</th><th>Detail</th><th class="r">Billed</th><th class="r">Paid</th><th class="r">Balance</th></tr></thead>
        <tbody>
          ${Math.abs(led.opening) > 5e-3 ? `<tr><td></td><td></td><td class="muted">Balance brought forward</td><td class="r"></td><td class="r"></td><td class="r num">${money(led.opening)}</td></tr>` : ""}
          ${led.lines.map((l) => `<tr><td>${fmtDate(l.date, true)}</td><td>${esc(l.ref)}</td><td>${esc(l.desc)}</td><td class="r num">${l.debit ? money(l.debit) : ""}</td><td class="r num">${l.credit ? money(l.credit) : ""}</td><td class="r num">${money(l.balance)}</td></tr>`).join("") || `<tr><td colspan="6">${emptyState(`Nothing billed in ${led.range.label}`, "Switch the period to see the earlier invoices.")}</td></tr>`}
        </tbody>
        <tfoot><tr><td colspan="3"><b>Balance due</b></td><td class="r num"><b>${money(led.billed)}</b></td><td class="r num"><b>${money(led.paid)}</b></td><td class="r num"><b>${money(led.closing)}</b></td></tr></tfoot>
      </table></div>
      <div class="btn-row mt14">
        <button class="btn sm primary" data-action="acct-statement-email">${icon("send")}Email statement</button>
        <button class="btn sm ghost" data-action="acct-statement-pdf">${icon("download")}Statement PDF</button>
        <button class="btn sm ghost" data-action="acct-statement-csv">${icon("download")}Spreadsheet</button>
        <button class="btn sm ghost" data-action="acct-statement-sent">${icon("check")}Mark as sent</button>
      </div>
      <div class="tiny dim mt10">The statement carries the balance brought forward, every invoice and every payment in the period, and how old what is still owed is. It is built from the invoices and payments already on the books, so it matches the receivables to the cent.</div>
    </div>`;
  };
  var statementWhoOwesCard = (led) => {
    const customers = statementCustomers().filter((c) => c.balance > 5e-3);
    const total = round2(customers.reduce((n4, c) => n4 + c.balance, 0));
    return `<div class="grid g-2-1">
      <div class="card">
        <div class="card-head"><h3>How old the balance is</h3><div class="right">${badge(led.customer ? led.customer.name : "\u2014", "muted")}</div></div>
        <div class="grid g5">${led.aging.map((a) => `<div><div class="tiny dim">${esc(a.label)}</div><div class="num" style="font-weight:700">${money(a.amount)}</div></div>`).join("")}</div>
        <div class="small muted mt12">${led.overdue > 0 ? `<b>${money(led.overdue)}</b> is past its due date. Invoices are due 28 days after they are issued.` : "Nothing on this account is past its due date."}</div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Who owes you</h3><div class="right">${badge(money(total), "tiger")}</div></div>
        ${customers.length ? customers.map((c) => `<button class="btn ghost sm block" style="justify-content:space-between;margin-bottom:6px" data-action="acct-statement-pick" data-id="${esc(c.key)}"><span>${esc(c.name)}${c.open ? ` <span class="tiny dim">${c.open} open</span>` : ""}</span><b class="num">${money(c.balance)}</b></button>`).join("") : `<div class="small muted">Every customer is paid up. Nothing to chase.</div>`}
      </div>
    </div>`;
  };
  function accounting(param) {
    const routeTab = String(param || "");
    if (routeTab !== lastAcctParam) {
      lastAcctParam = routeTab;
      if (routeTab && tabs().some(([id]) => id === routeTab)) acctTab = routeTab;
      else if (!routeTab) acctTab = "overview";
    }
    const s2 = get();
    if (s2.role !== "admin") {
      return {
        title: "Accounting",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Accounting &amp; bookkeeping</h1><div class="lede">The books are closed to everyone but the administrator.</div></div></div>
        <div class="card"><div class="card-head"><h3>Administrator only</h3><div class="right">${badge(currentPersona().label, "muted")}</div></div>
        <div class="small muted">Switch the role above to administrator to open the accounting portal. Sales, contractors and customers never see the ledger, the margin or the GST position.</div></div>`
      };
    }
    reconcile();
    const b = books();
    const pl = profitAndLoss();
    const bs = balanceSheet();
    const tb = trialBalance();
    const gst = gstSummary();
    const ar = receivables();
    const jobs = jobCosting();
    const holdbacks = holdbackRegister();
    const k = snapshot();
    const latest = b.meetings[0];
    const debt = debtSummary();
    const trips = tripsSummary();
    const exp = expensesSummary();
    const suppliers = supplierBalances();
    const supplierOwing = round2(suppliers.reduce((n4, r) => n4 + r.owing, 0));
    const ohMonth = monthKeyNow();
    const monthlyOverhead = overheadTotal();
    const craMonth = craForMonth(ohMonth);
    const salaryMonth = ownerSalaryForMonth(ohMonth);
    const gstP = gstForPeriod(gstPeriodNow());
    const taxYear = String((/* @__PURE__ */ new Date()).getFullYear());
    const feeIncomeFor = (code) => round2(books().journal.filter((e) => String(e.date || "").startsWith(taxYear)).reduce((n4, e) => n4 + e.lines.filter((l) => l.code === code).reduce((m, l) => m + (Number(l.cr) || 0) - (Number(l.dr) || 0), 0), 0));
    const yearProcurementFee = feeIncomeFor("4250");
    const yearOfficeFee = feeIncomeFor("4270");
    const yearFeeIncome = round2(yearProcurementFee + yearOfficeFee);
    const yearFeeGst = round2(yearFeeIncome * GST_RATE2);
    const officeAr = officeReceivables() || { total: ar.total, count: ar.rows.length };
    const body = {
      store: () => tigerStoreBooksBody(),
      overview: () => `
      ${tigerStoreBooksCard()}
      <div class="grid g3 mb18">
        ${stat({ k: "Revenue", v: money(pl.rev), s: pl.rev >= 1e3 ? `${pc(pl.grossPct)} gross margin` : "no revenue billed yet" })}
        ${stat({ k: "Net income", v: money(pl.net), s: pl.rev >= 1e3 ? `${pc(pl.netPct)} after commission & office` : "costs only so far" })}
        ${stat({ k: "Cash", v: money(k.cash), s: "operating account" })}
        ${stat({ k: "Receivables", v: money(officeAr.total), s: `${officeAr.count} open invoice${officeAr.count === 1 ? "" : "s"}` })}
        ${stat({ k: "GST owing", v: money(gst.net), s: "collected less input tax credits" })}
        ${stat({ k: "Books", v: tb.balanced ? "Balanced" : "Out", s: `${n(tb.dr)} = ${n(tb.cr)}` })}
      </div>
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>What the weekly review sees</h3><div class="right">${badge(ACCOUNTANT.name, "tiger")}</div></div>
          <div class="small muted">
            <p style="margin:0 0 8px">The books balance to the cent: debits ${n(tb.dr)}, credits ${n(tb.cr)}. Cash on the books is ${n(bs.assets.find((a) => a.code === "1000")?.amount || 0)}, which ties to the bank.</p>
            <p style="margin:0 0 8px">Assets ${n(bs.assetsTotal)} against liabilities ${n(bs.liabilitiesTotal)} and equity ${n(bs.equityTotal)}. ${bs.balanced ? "The balance sheet ties." : "The balance sheet is out \u2014 that needs fixing before anything else."}</p>
            <p style="margin:0">${jobs.length} billed jobs, ${pl.rev >= 1e3 ? `${pc(pl.grossPct)} gross, ${pc(pl.netPct)} net` : "no revenue billed yet"}. Estimated customer holdback on completed jobs is ${n(holdbackRegister().reduce((x, j) => x + j.holdback, 0))}, released 60 days after the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete, under the PPCLA holdback rule.</p>
          </div>
          <div class="mt14">${latest ? `<div class="small" style="font-weight:650">Latest meeting \u2014 ${esc(latest.title)}</div><div class="small muted mt6">${esc(latest.opening[1] || latest.opening[0] || "")}</div><div class="btn-row mt10"><button class="btn sm subtle" data-action="acct-tab" data-id="meetings">Open the conversation</button></div>` : '<div class="small muted">No meetings yet. Run the weekly review to start the conversation.</div>'}</div>
        </div>
        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>Business clock</h3><div class="right">${badge(b.auto ? "Auto-running" : "Paused", b.auto ? "ok" : "muted")}</div></div>
            ${kv("Clock", fmtDateTime(b.clock))}
            ${kv("Next weekly", fmtDateTime(b.nextWeekly))}
            ${kv("Next check-in", fmtDateTime(b.nextCheckin))}
            <div class="btn-row mt10">
              <button class="btn sm" data-action="acct-advance" data-id="4">+ 4 hours</button>
              <button class="btn sm" data-action="acct-advance" data-id="168">+ 1 week</button>
            </div>
            <div class="btn-row mt8">
              <button class="btn sm ghost" data-action="acct-weekly">Hold weekly now</button>
              <button class="btn sm ghost" data-action="acct-auto">${b.auto ? "Pause" : "Auto-run"}</button>
            </div>
            <div class="tiny dim mt8">Auto-run moves the clock an hour every few seconds, so check-ins land every four hours and the weekly review arrives on schedule.</div>
          </div>
          <div class="card">
            <div class="card-head"><h3>GST position</h3><div class="right">${badge(`# ${gst.gstNo}`, "muted")}</div></div>
            ${kv("GST collected (5%)", money(gst.collected))}
            ${kv("Input tax credits", money(gst.itc))}
            ${kv("Net remittance", `<b>${money(gst.net)}</b>`)}
            <div class="tiny dim mt10">${gst.office ? `5% of every invoice the office holds, and 5% of the materials every job buys, plus the tax on every bill, trip and expense the office holds, less what has already been remitted${gst.noCost ? `; ${gst.noCost} job${gst.noCost === 1 ? "" : "s"} still to be costed, so the credits are short by that tax` : ""}.` : "The entries on this device; the office has not answered its books yet."}</div>
          </div>
          ${cashCard()}
          <div class="card">
            <div class="card-head"><h3>Overhead &amp; tax</h3><div class="right">${badge(monthLabel(ohMonth), "muted")}</div></div>
            ${kv("Monthly overhead", money(monthlyOverhead))}
            ${kv("Owner salary (2.5%)", money(salaryMonth.amount))}
            ${kv("CRA set-aside (11%)", money(craMonth.amount))}
            ${kv("GST next due", `${gstP.key} \xB7 ${fmtDate(gstP.due)}`)}
            <button class="btn sm subtle mt10" data-action="acct-tab" data-id="overhead">${icon("bill")}Open overhead &amp; tax</button>
          </div>
        </div>
      </div>`,
      banking: () => {
        const bank = bankView();
        const cashAccounts = accountList().filter((a) => ["1000", "1010"].includes(a.code));
        const recent = bank.rows.slice(0, 40);
        /* What is still to clear: the book less the lines already ticked. It is the
           difference between the statement and the book, signed the way the book
           moves, so statement plus outstanding items is the book balance. */
        const outstanding = round2(bank.book - bank.cleared);
        return `
      <div class="grid g4 mb18">
        ${stat({ k: "Operating cash", v: money(bank.book), s: "account 1000 \xB7 live bank register" })}
        ${stat({ k: "Statement balance", v: money(bank.statement), s: `${bank.bank.statementDate ? `as at ${fmtDate(bank.bank.statementDate)}` : "not set"}` })}
        ${stat({ k: "Cleared activity", v: money(bank.cleared), s: `${bank.rows.length - bank.uncleared} of ${bank.rows.length} entries cleared` })}
        ${stat({ k: "Difference", v: money(bank.difference), s: Math.abs(bank.difference) < 0.01 ? bank.uncleared ? `${bank.uncleared} outstanding item${bank.uncleared === 1 ? "" : "s"}` : "reconciled to the cent" : "cleared lines do not add to the statement" })}
      </div>
      ${bankImportCard()}
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>Bank register</h3><div class="right btn-row"><button class="btn sm primary" data-action="acct-bank-open">${icon("plus")}Add transaction</button><button class="btn sm ghost" data-action="acct-bank-statement">${icon("settings")}Statement balance</button></div></div>
          <div class="small muted mb10">Every entry that touches the operating account, newest first. Clear a line when it appears on the bank statement; the reconciliation below follows the cleared lines, not just the book balance.</div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Cleared</th><th>Date</th><th>Entry</th><th>Memo</th><th>Source</th><th class="r">In / out</th><th class="r">Balance</th></tr></thead><tbody>
            ${recent.map((r) => `<tr>
              <td><button class="btn xs ${r.cleared ? "primary" : "ghost"}" data-action="acct-bank-cleared" data-id="${esc(r.e.id)}" title="${r.cleared ? "Mark uncleared" : "Mark cleared"}">${r.cleared ? icon("check") + "Cleared" : "Clear"}</button></td>
              <td class="small nowrap">${fmtDate(r.e.date)}</td>
              <td class="tiny dim">${esc(r.e.id)}</td>
              <td class="small">${esc(r.e.memo)}</td>
              <td>${badge(r.e.source === "manual" ? "Manual" : r.e.source || "auto", r.e.source === "manual" ? "tiger" : "muted")}</td>
              <td class="r num" style="color:${r.amount >= 0 ? "var(--ok)" : "var(--bad)"}">${r.amount >= 0 ? "+" : ""}${money(r.amount)}</td>
              <td class="r num">${money(r.balance)}</td>
            </tr>`).join("") || `<tr><td colspan="7">${emptyState("No bank activity", "Post a customer receipt, a supplier payment or a manual bank transaction.")}</td></tr>`}
          </tbody></table></div>
          <div class="tiny dim mt10">Showing the latest ${recent.length} of ${bank.rows.length} cash entries. Clear lines one at a time or use the statement balance to check the whole account.</div>
        </div>
        <div class="col gap16">
          ${bankRulesCard()}
          <div class="card">
            <div class="card-head"><h3>Reconcile the bank</h3><div class="right">${badge(Math.abs(bank.difference) < 0.01 ? bank.uncleared ? "Statement matches" : "Reconciled" : "In progress", Math.abs(bank.difference) < 0.01 ? "ok" : "warn")}</div></div>
            ${kv("Statement date", bank.bank.statementDate ? fmtDate(bank.bank.statementDate) : "Not set")}
            ${kv("Last reconciled", bank.bank.lastReconciledAt ? fmtDateTime(bank.bank.lastReconciledAt) : "Not yet")}
            ${kv("Statement balance", money(bank.statement))}
            ${kv("Outstanding items", `${outstanding >= 0 ? "+" : ""}${money(outstanding)} \xB7 ${bank.uncleared} line${bank.uncleared === 1 ? "" : "s"}`)}
            ${kv("Book balance", `<b>${money(bank.book)}</b>`)}
            ${kv("Cleared activity", money(bank.cleared))}
            ${kv("Difference", `<b style="color:${Math.abs(bank.difference) < 0.01 ? "var(--ok)" : "var(--bad)"}">${money(bank.difference)}</b>`)}
            <div class="btn-row mt12">
              <button class="btn sm primary" data-action="acct-bank-finish" ${Math.abs(bank.difference) >= 0.01 ? "disabled" : ""}>${icon("check")}Finish reconciliation</button>
              <button class="btn sm ghost" data-action="acct-bank-statement">Change statement</button>
            </div>
            <div class="tiny dim mt10">When the cleared lines add up to the statement, the statement balance plus the outstanding items is the book balance. Finish only when the difference is zero; the date and balance are then recorded as this account's last reconciliation.</div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Cash accounts</h3><div class="right">${badge(`${cashAccounts.length} accounts`, "muted")}</div></div>
            ${cashAccounts.map((a) => {
          const row2 = tb.rows.find((r) => r.code === a.code);
          return kv(`${esc(a.code)} \xB7 ${esc(a.name)}`, money(row2 ? row2.bal : 0));
        }).join("")}
            <div class="tiny dim mt10">Operating cash is the bank account. The tax account holds GST and income tax set aside until it is remitted.</div>
          </div>
        </div>
      </div>`;
      },
      close: () => {
        const months = closeMonths();
        const checks = closeChecks();
        const late = months.flatMap((m) => m.late.map((l) => ({ ...l, month: m.label })));
        const last = months.find((m) => m.close);
        const auto = autoBooks();
        return `
      <div class="grid g4 mb18">
        ${stat({ k: "Open month", v: monthLabel(monthKeyNow()), s: "current month \xB7 still posting" })}
        ${stat({ k: "Last closed", v: last ? last.label : "None", s: last ? `signed ${fmtDateTime(last.close.at)} by ${last.close.by}` : "close a month to lock it" })}
        ${stat({ k: "Cash carried forward", v: money(last ? last.close.cash : cashThrough(monthEnd(monthKeyNow()))), s: last ? `at the ${last.label} close` : "through today" })}
        ${stat({ k: "Late postings", v: String(late.length), s: late.length ? "landed inside a closed month" : "nothing arrived after a close", tone: late.length ? "warn" : "ok" })}
      </div>
      <div class="card mb18">
        <div class="card-head"><h3>Month-end close</h3><div class="right btn-row">${badge(auto.on ? (auto.to ? `Auto-send to ${auto.to}` : "Auto-send needs an address") : "Auto-send off", auto.on && auto.to ? "ok" : auto.on ? "warn" : "muted")}<button class="btn sm subtle" data-action="acct-close-auto">Accountant email</button><button class="btn sm primary" data-action="acct-close-open">${icon("lock")}Close a month</button></div></div>
        <div class="small muted mb10">Closing a month records its revenue, cost, net and cash as they stood, stops manual journal and bank entries being dated inside it, and keeps the checklist that was true on the day. Automatic postings still rebuild from the jobs, so anything that lands in that month afterwards is flagged as late rather than quietly rewriting history. Reopen a month if it genuinely needs correcting.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Month</th><th class="r">Revenue</th><th class="r">Cost &amp; expenses</th><th class="r">Net</th><th class="r">Cash carried forward</th><th>Books</th><th>Status</th><th class="r">Action</th></tr></thead><tbody>
          ${months.map((m) => `<tr>
            <td><b>${esc(m.label)}</b>${m.close ? `<div class="tiny dim">signed ${fmtDate(String(m.close.at).slice(0, 10))} by ${esc(m.close.by)}</div>` : ""}</td>
            <td class="r num">${money(m.revenue)}</td>
            <td class="r num">${money(round2(m.cogs + m.expenses))}</td>
            <td class="r num">${money(m.net)}</td>
            <td class="r num">${money(m.close ? m.close.cash : m.cash)}</td>
            <td>${m.close ? `${m.close.booksSent ? `${badge(m.close.booksSent.ok ? (m.close.booksSent.simulated ? "Captured" : "Sent") : "Failed", m.close.booksSent.ok ? (m.close.booksSent.simulated ? "warn" : "ok") : "bad")}<div class="tiny dim">${esc(m.close.booksSent.to)}</div>` : badge("Not sent", "muted")}<button class="btn xs ghost mt6" data-action="acct-books-resend" data-id="${esc(m.key)}">${icon("send")}${m.close.booksSent ? "Resend" : "Send"}</button>` : `<span class="tiny dim">-</span>`}</td>
            <td>${m.close ? badge(m.late.length ? `Closed \xB7 ${m.late.length} late` : "Closed", m.late.length ? "warn" : "ok") : badge("Open", "muted")}</td>
            <td class="r">${m.close ? `<button class="btn xs ghost" data-action="acct-close-reopen" data-id="${esc(m.key)}">Reopen</button>` : `<button class="btn xs subtle" data-action="acct-close-open" data-id="${esc(m.key)}">Close</button>`}</td>
          </tr>`).join("")}
        </tbody></table></div>
      </div>
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>What the close checks</h3><div class="right">${badge(checks.every((c) => c.ok) ? "Ready" : `${checks.filter((c) => !c.ok).length} to fix`, checks.every((c) => c.ok) ? "ok" : "warn")}</div></div>
          ${checks.map((c) => kv(`${c.ok ? "OK" : "Check"} \xB7 ${esc(c.label)}`, esc(c.note))).join("")}
          <div class="tiny dim mt10">The four conditions an accountant checks before a period is signed: the books balance, the bank reconciles, nothing is parked in the uncoded account, and the cash in the app is the cash on the books.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Posted after the close</h3><div class="right">${badge(String(late.length), late.length ? "warn" : "ok")}</div></div>
          ${late.length ? late.slice(0, 8).map((l) => kv(`${esc(l.e.date)} \xB7 ${esc(l.e.memo)}`, money(l.cash))).join("") + (late.length > 8 ? `<div class="tiny dim mt6">and ${late.length - 8} more</div>` : "") : `<div class="small muted">Nothing has landed inside a closed month since the close. That is what a closed period should look like.</div>`}
          <div class="tiny dim mt10">A late posting is not an error by itself \u2014 a supplier bill can arrive after the month is signed. It is flagged so the month can be reviewed and, if it matters, reopened.</div>
        </div>
      </div>`;
      },
      financials: () => {
        const jf = jobFinancials();
        const t = jf.totals;
        const cell = (v, tone) => `<td class="r num"${tone ? ` style="color:${tone}"` : ""}>${money(v)}</td>`;
        const tone = (v) => v >= 0 ? "var(--ok)" : "var(--bad)";
        return `
      <div class="grid g4 mb18">
        ${stat({ k: "Prime contracts", v: money(t.revised), s: `${money(t.original)} sold \xB7 ${money(t.changes)} approved changes` })}
        ${stat({ k: "Billed to date", v: money(t.billed), s: `${money(t.retainage)} holdback held \xB7 ${money(t.balanceToBill)} still to bill` })}
        ${stat({ k: "Committed costs", v: money(t.committed), s: `${money(t.invoiced)} invoiced \xB7 ${money(t.paid)} paid` })}
        ${stat({ k: "Projected over / under", v: `${t.overUnder >= 0 ? "+" : ""}${money(t.overUnder)}`, s: `${money(t.budget)} budget against ${money(t.projected)} projected`, tone: t.overUnder >= 0 ? "ok" : "bad" })}
      </div>
      <div class="card mb18">
        <div class="card-head"><h3>Job financials \xB7 contract to projected cost</h3><div class="right">${badge(`${jf.rows.length} job${jf.rows.length === 1 ? "" : "s"}`, "muted")}</div></div>
        <div class="small muted mb10">The construction chain in one line: the contract plus its approved change orders is what can be billed; billed less the 10% holdback is collectable; the subcontract and the material orders are the commitments; committed less invoiced is still to come; and the budget less cost to date and open commitments is the projected over or under.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr>
          <th>Job</th><th class="r">Contract</th><th class="r">Billed</th><th class="r">Holdback</th><th class="r">To bill</th><th class="r">Committed</th><th class="r">Invoiced</th><th class="r">Owed</th><th class="r">Budget</th><th class="r">Cost to date</th><th class="r">Open commitment</th><th class="r">Over / under</th>
        </tr></thead><tbody>
          ${jf.rows.map((r) => `<tr>
            <td><b>${esc(r.w.id)}</b><div class="tiny dim">${esc(r.w.address || "")}</div></td>
            ${cell(r.revised)}
            ${cell(r.billed)}
            ${cell(r.retainage)}
            ${cell(r.balanceToBill)}
            ${cell(r.committed)}
            ${cell(r.invoiced)}
            ${cell(r.owed, r.owed > 5e-3 ? "var(--warn)" : "")}
            ${cell(r.budget)}
            ${cell(r.actual)}
            ${cell(r.openCommitment)}
            ${cell(r.overUnder, tone(r.overUnder))}
          </tr>`).join("") || `<tr><td colspan="12">${emptyState("No jobs on the books yet", "Sign a job and raise its invoice; its contract, commitments and cost then appear here.")}</td></tr>`}
        </tbody>
        <tfoot><tr>
          <td><b>Total</b></td>
          ${cell(t.revised)}${cell(t.billed)}${cell(t.retainage)}${cell(t.balanceToBill)}${cell(t.committed)}${cell(t.invoiced)}${cell(t.owed)}${cell(t.budget)}${cell(t.actual)}${cell(t.openCommitment)}${cell(t.overUnder, tone(t.overUnder))}
        </tr></tfoot>
        </table></div>
        <div class="tiny dim mt10">Holdback is 10% of the value of work done and materials furnished and releases 60 days after the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete. Owed is what the books still show to pay on the job after its invoices and payments. Over / under is the budget less cost to date and open commitments, so a positive figure is margin still expected.</div>
      </div>
      ${(() => {
        const pb = progressBilling();
        return `<div class="card mb18">
        <div class="card-head"><h3>Progress billing</h3><div class="right"><button class="btn sm primary" data-action="acct-claim-open">${icon("plus")}Bill a claim</button></div></div>
        <div class="small muted mb10">Bill by how much of the contract is done instead of waiting for the end. A claim becomes a real invoice, so it shows in the receivables, the revenue, the GST return and the customer's statement the moment it is raised. Retainage is the 10% the customer holds back from each payment.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Job</th><th class="r">Contract</th><th class="r">Billed</th><th class="r">% done</th><th class="r">Retainage held</th><th class="r">Balance to finish</th><th class="r">Claims</th><th></th></tr></thead><tbody>
          ${pb.rows.map((r) => `<tr>
            <td><b>${esc(r.w.id)}</b><div class="tiny dim">${esc(r.w.address || "")}</div></td>
            <td class="r num">${money(r.revised)}</td>
            <td class="r num">${money(r.billed)}</td>
            <td class="r num">${pc(r.pct)}</td>
            <td class="r num">${money(r.retainage)}</td>
            <td class="r num" style="color:${r.balance > 5e-3 ? "var(--warn)" : "inherit"}">${money(r.balance)}</td>
            <td class="r num">${r.claims.length ? `${r.claims.length}` : "\u2014"}</td>
            <td class="r">${r.balance > 5e-3 ? `<button class="btn xs subtle" data-action="acct-claim-open" data-id="${esc(r.w.id)}">Bill</button>` : badge("Fully billed", "ok")}</td>
          </tr>`).join("") || `<tr><td colspan="8">${emptyState("No contracts to bill yet", "A job with an estimate appears here, ready for its first progress claim.")}</td></tr>`}
        </tbody>
        <tfoot><tr><td><b>Total</b></td><td class="r num"><b>${money(pb.totals.revised)}</b></td><td class="r num"><b>${money(pb.totals.billed)}</b></td><td class="r num"><b>${pc(pb.totals.revised ? (pb.totals.billed / pb.totals.revised) * 100 : 0)}</b></td><td class="r num"><b>${money(pb.totals.retainage)}</b></td><td class="r num"><b>${money(pb.totals.balance)}</b></td><td colspan="2"></td></tr></tfoot>
        </table></div>
        <div class="tiny dim mt10">A claim bills the work done since the last one. Retainage stays on the job until the holdback register releases it, 60 days after the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete. The customer statement, the aged receivables and the GST collected all follow the claims automatically.</div>
      </div>`;
      })()}`;
      },
      cashflow: () => {
        const f = cashForecast();
        const portals = portalPostings();
        const labels = { customer: "Customers", contractor: "Contractors", supplier: "Suppliers", sales: "Sales desk", office: "Office bills", tax: "CRA \xB7 GST", bank: "Loans" };
        const totals = {};
        f.weeks.forEach((w) => w.items.forEach((it) => {
          totals[it.source] = totals[it.source] || { in: 0, out: 0 };
          totals[it.source][it.kind] = round2(totals[it.source][it.kind] + it.amount);
        }));
        const sources = Object.entries(totals).sort((a, c) => c[1].in + c[1].out - (a[1].in + a[1].out));
        const thisWeek = f.weeks[0];
        return `
      <div class="grid g4 mb18">
        ${stat({ k: "Cash today", v: money(f.opening), s: "operating account \xB7 account 1000" })}
        ${stat({ k: "Lowest balance", v: money(f.low.closing), s: `week of ${fmtDate(f.low.start)}` })}
        ${stat({ k: "First short week", v: f.short ? fmtDate(f.short.start) : "None", s: f.short ? `closing ${money(f.short.closing)}` : "cash stays positive for 13 weeks" })}
        ${stat({ k: "13-week net", v: money(f.net), s: `${money(f.inflow)} in \xB7 ${money(f.outflow)} out` })}
      </div>
      <div class="card mb18">
        <div class="card-head"><h3>Thirteen-week rolling forecast</h3><div class="right">${badge(f.office ? "From the office" : "From this device", f.office ? "ok" : "warn")}${badge(`week of ${fmtDate(f.today)}`, "muted")}</div></div>
        <div class="small muted mb10">The office works out this forecast from every invoice, bill, loan and GST period it holds. Money in follows each invoice's due date, with the statutory 10% holdback shown when its holdback period closes rather than when the bill falls due. Money out follows the supplier bills and contractor payouts still owed, the monthly bills on their billing day, the GST remittance and the loan payments.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Week</th><th>Dates</th><th class="r">Money in</th><th class="r">Money out</th><th class="r">Net</th><th class="r">Closing cash</th></tr></thead><tbody>
          ${f.weeks.map((r) => `<tr${r.index === 0 ? ' style="background:rgba(255,255,255,.03)"' : ""}>
            <td class="small nowrap">${r.index === 0 ? "This week" : `Week ${r.index + 1}`}</td>
            <td class="small nowrap">${fmtDate(r.start)} \u2013 ${fmtDate(r.end)}</td>
            <td class="r num" style="color:${r.inflow > 0 ? "var(--ok)" : "inherit"}">${money(r.inflow)}</td>
            <td class="r num" style="color:${r.outflow > 0 ? "var(--bad)" : "inherit"}">${money(r.outflow)}</td>
            <td class="r num">${money(r.net)}</td>
            <td class="r num" style="color:${r.closing < -5e-3 ? "var(--bad)" : r.index === f.low.index ? "var(--warn)" : "inherit"};font-weight:${r.index === f.low.index ? 700 : 400}">${money(r.closing)}</td>
          </tr>`).join("")}
        </tbody></table></div>
        <div class="tiny dim mt10">The lowest point is the week of ${fmtDate(f.low.start)} at ${money(f.low.closing)}${f.short ? `, and the account goes short in the week of ${fmtDate(f.short.start)}` : ""}.</div>
      </div>
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>This week, line by line</h3><div class="right">${badge(`${thisWeek.items.length} items`, "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Date</th><th>What</th><th class="r">Amount</th></tr></thead><tbody>
            ${thisWeek.items.slice().sort((a, c) => a.kind === c.kind ? c.amount - a.amount : a.kind === "in" ? -1 : 1).map((it) => `<tr><td class="small nowrap">${fmtDate(it.date)}</td><td class="small">${esc(it.label)}</td><td class="r num" style="color:${it.kind === "in" ? "var(--ok)" : "var(--bad)"}">${it.kind === "in" ? "+" : "-"}${money(it.amount)}</td></tr>`).join("") || `<tr><td colspan="3">${emptyState("Nothing falls in this week", "No invoice, bill or payment is dated inside the current week.")}</td></tr>`}
          </tbody></table></div>
        </div>
        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>Where the money comes from</h3><div class="right">${badge("13 weeks", "muted")}</div></div>
            ${sources.map(([id, t]) => kv(esc(labels[id] || id), `${t.in ? `${money(t.in)} in` : ""}${t.in && t.out ? " \xB7 " : ""}${t.out ? `${money(t.out)} out` : ""}`)).join("")}
            <div class="tiny dim mt10">Every figure is read from the office's books, so the customer portal, the contractor payouts, the supplier bills, the sales commissions and the office overhead all land in the same forecast.</div>
          </div>
          <div class="card">
            <div class="card-head"><h3>What each portal has posted</h3><div class="right">${badge(`${portals.reduce((n4, p) => n4 + p.entries, 0)} entries`, "muted")}</div></div>
            ${portals.map((p) => kv(p.label, `${p.entries} ${p.entries === 1 ? "entry" : "entries"} \xB7 ${money(p.cash)}`)).join("")}
            <div class="tiny dim mt10">Cash moved is the effect on the operating account. A portal with entries but no cash moved posted an accrual \u2014 a bill or a holdback \u2014 that a later payment settles.</div>
          </div>
        </div>
      </div>
      <div class="note mt14">The forecast is a planning tool, not a promise: it leaves out owner salary, the income-tax set-aside and any holdback that releases past week 13, because those follow profit the business has not made yet. Cash is the operating account only; the tax account sits on the balance sheet. The office works it out from the records it holds, so a phone shows the same thirteen weeks it does.</div>`;
      },
      chart: () => {
        const groups = ["asset", "liability", "equity", "revenue", "cogs", "expense"];
        const all = accountList();
        const custom = all.filter((a) => a.custom);
        return `
      <div class="grid g4 mb18">
        ${stat({ k: "Accounts", v: String(all.length), s: "active chart of accounts" })}
        ${stat({ k: "Custom accounts", v: String(custom.length), s: "added by the office" })}
        ${stat({ k: "Revenue accounts", v: String(all.filter((a) => a.type === "revenue").length), s: "one per trade plus other income" })}
        ${stat({ k: "Expense accounts", v: String(all.filter((a) => a.type === "expense").length), s: "including cost of sales" })}
      </div>
      <div class="card">
        <div class="card-head"><h3>Chart of accounts</h3><div class="right btn-row"><button class="btn sm primary" data-action="acct-account-open">${icon("plus")}Add account</button><button class="btn sm ghost" data-action="acct-tab" data-id="balance">${icon("chart")}Balance sheet</button></div></div>
        <div class="small muted mb14">The chart is the spine of the books: every journal line, report and budget points at one of these accounts. Add an account when the business needs a line the template does not carry; it is available immediately in the journal and budgets.</div>
        ${groups.map((type) => {
          const list2 = all.filter((a) => a.type === type);
          if (!list2.length) return "";
          const total = list2.reduce((n4, a) => {
            const row2 = tb.rows.find((r) => r.code === a.code);
            return n4 + (row2 ? NORMAL_DEBIT.has(a.type) ? row2.bal : -row2.bal : 0);
          }, 0);
          return `<div class="mt16">
            <div class="between" style="gap:10px;margin-bottom:6px"><div class="eyebrow">${esc(TYPE_LABEL[type] || type)}</div><div class="small num">${money(total)}</div></div>
            <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Code</th><th>Account</th><th>Type</th><th class="r">Balance</th></tr></thead><tbody>
              ${list2.map((a) => {
            const row2 = tb.rows.find((r) => r.code === a.code);
            const amount = row2 ? NORMAL_DEBIT.has(a.type) ? row2.bal : -row2.bal : 0;
            return `<tr><td class="tiny dim">${esc(a.code)}</td><td><b>${esc(a.name)}</b>${a.custom ? ` ${badge("Custom", "viking")}` : ""}</td><td class="small">${esc(TYPE_LABEL[a.type] || a.type)}</td><td class="r num">${money(amount)}</td></tr>`;
          }).join("")}
            </tbody></table></div>
          </div>`;
        }).join("")}
        <div class="tiny dim mt14">Balances are the normal balance for the account type: debit balances for assets, cost of sales and expenses; credit balances for liabilities, equity and revenue.</div>
      </div>`;
      },
      budgets: () => {
        const bv = budgetView();
        const rows = bv.rows;
        const revenue = rows.filter((r) => r.type === "revenue");
        const spending = rows.filter((r) => r.type !== "revenue");
        const revBudget = round2(revenue.reduce((n4, r) => n4 + r.budget, 0));
        const revActual = round2(revenue.reduce((n4, r) => n4 + r.actual, 0));
        const spendBudget = round2(spending.reduce((n4, r) => n4 + r.budget, 0));
        const spendActual = round2(spending.reduce((n4, r) => n4 + r.actual, 0));
        return `
      <div class="grid g4 mb18">
        ${stat({ k: "Month", v: monthLabel(bv.key), s: `${rows.filter((r) => r.budget).length} accounts with a target` })}
        ${stat({ k: "Revenue", v: money(revActual), s: `of ${money(revBudget)} budget` })}
        ${stat({ k: "Spending", v: money(spendActual), s: `of ${money(spendBudget)} budget` })}
        ${stat({ k: "Net", v: money(round2(revActual - spendActual)), s: `${money(round2(revBudget - spendBudget))} budget` })}
      </div>
      <div class="card">
        <div class="card-head"><h3>Monthly budget vs actual</h3><div class="right">${badge(monthLabel(bv.key), "muted")}</div></div>
        <div class="small muted mb10">Set a monthly target on any revenue, cost of sales or expense account. Actuals come straight from the journal, so the comparison is live \u2014 no spreadsheet to update and no copy of the books to keep in sync.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Account</th><th>Type</th><th class="r">Budget</th><th class="r">Actual</th><th class="r">Variance</th><th></th></tr></thead><tbody>
          ${rows.map((r) => {
          const good = r.type === "revenue" ? r.variance >= 0 : r.variance <= 0;
          const label = r.type === "revenue" ? r.variance >= 0 ? "ahead" : "behind" : r.variance <= 0 ? "under" : "over";
          return `<tr>
              <td><b>${esc(r.code)} \xB7 ${esc(r.name)}</b></td>
              <td class="small">${esc(TYPE_LABEL[r.type] || r.type)}</td>
              <td class="r num">${r.budget ? money(r.budget) : "\u2014"}</td>
              <td class="r num">${money(r.actual)}</td>
              <td class="r num" style="color:${r.budget ? good ? "var(--ok)" : "var(--bad)" : "var(--dim)"}">${r.budget ? `${money(r.variance)} ${label}` : "not set"}</td>
              <td class="r"><button class="btn xs ghost" data-action="acct-budget-open" data-id="${esc(r.code)}">${r.budget ? "Edit" : "Set"}</button></td>
            </tr>`;
        }).join("")}
        </tbody></table></div>
        <div class="tiny dim mt10">Revenue variance is favourable when actual is above budget; cost and expense variance is favourable when actual is below budget. Budgets do not post to the ledger \u2014 they are a target, not a transaction.</div>
      </div>`;
      },
      income: () => {
        const range = acctIncomeRange();
        const inc = profitAndLoss(range);
        const pctOf = (v) => inc.rev >= 1e3 ? share(v, inc.rev) : "\u2014";
        const incRow = (a) => `<tr><td>${esc(a.code)} \xB7 ${esc(a.name)}</td><td class="r num">${money(a.amount)}</td><td class="r num">${pctOf(a.amount)}</td></tr>`;
        return `
      <form class="card mb18" data-action="acct-income-range" id="acct-income-filter">
        <div class="card-head"><h3>${icon("bill")}Income statement dates</h3><div class="right small dim">${esc(range.label)}</div></div>
        <div class="grid g3">
          <label class="field" for="acct-income-from"><span>From</span><input id="acct-income-from" name="from" type="date" value="${esc(acctIncomeFrom)}"></label>
          <label class="field" for="acct-income-to"><span>To</span><input id="acct-income-to" name="to" type="date" value="${esc(acctIncomeTo)}"></label>
          <div class="field"><span>Apply the dates</span><div class="btn-row"><button class="btn primary" type="submit">${icon("check")}Apply dates</button><button class="btn ghost" type="button" data-action="acct-income-clear">Clear</button></div></div>
        </div>
        <div class="acct-presets" id="acct-income-presets" role="group" aria-label="Month and quarter presets">
          <span class="tiny dim">Presets</span>
          ${[["this-month", "This month"], ["last-month", "Last month"], ["this-quarter", "This quarter"], ["last-quarter", "Last quarter"]].map(([pid, label]) => { const b = acctDatePreset(pid); const on = Boolean(b && range.from === b.from && range.to === b.to); return `<button class="btn xs ${on ? "primary" : "ghost"} acct-preset" type="button" data-action="acct-income-preset" data-id="${pid}" id="acct-preset-${pid}" aria-pressed="${on}" title="${esc(b ? b.label : label)}">${label}</button>`; }).join("")}
        </div>
        <div class="tiny dim mt10">Leave both dates empty for the whole book to date. Pick a From and a To date, or press a month or quarter preset above, to read, print or download one month, one quarter or any other range. Both dates are included.</div>
      </form>
      <div class="grid g3 mb18">
        ${stat({ k: "Total revenue", v: money(inc.rev), s: range.active ? range.label : "billed work" })}
        ${stat({ k: "Gross profit", v: money(inc.gross), s: inc.rev >= 1e3 ? pc(inc.grossPct) : "no revenue billed yet" })}
        ${stat({ k: "Net income", v: money(inc.net), s: inc.rev >= 1e3 ? pc(inc.netPct) : "costs only so far", tone: inc.net >= 0 ? "ok" : "bad" })}
      </div>
      <div class="card">
        <div class="card-head"><h3>Income statement</h3><div class="right btn-row">${badge(inc.office ? "Office figures" : "This device", "muted")}<button class="btn xs ghost" type="button" data-action="acct-income-csv">${icon("download")}Download CSV</button><button class="btn xs ghost" type="button" data-action="acct-income-print">${icon("bill")}Print</button></div></div>
        <div class="small muted mb10">For ${esc(range.active ? range.label : "the whole book to date")}, on an accrual basis. GST is excluded from revenue. Cost of sales is the 5000 group; operating expenses are the 6000 group.</div>
        <div class="tbl-wrap"><table class="tbl compact fit" id="acct-income-table">
          <thead><tr><th>Account</th><th class="r">Amount</th><th class="r">% of revenue</th></tr></thead>
          <tbody>
            <tr><td><b>Revenue</b></td><td></td><td></td></tr>
            ${inc.revenue.length ? inc.revenue.map(incRow).join("") : `<tr><td class="dim">No revenue posted yet</td><td></td><td></td></tr>`}
            <tr><td><b>Total revenue</b></td><td class="r num"><b>${money(inc.rev)}</b></td><td class="r num">${inc.rev >= 1e3 ? "100.0%" : "\u2014"}</td></tr>
            <tr><td><b>Cost of sales</b></td><td></td><td></td></tr>
            ${inc.cogs.length ? inc.cogs.map(incRow).join("") : `<tr><td class="dim">No cost of sales yet</td><td></td><td></td></tr>`}
            <tr><td><b>Total cost of sales</b></td><td class="r num"><b>${money(inc.cogsTotal)}</b></td><td class="r num">${pctOf(inc.cogsTotal)}</td></tr>
            <tr><td><b>Gross profit</b></td><td class="r num"><b>${money(inc.gross)}</b></td><td class="r num"><b>${pctOf(inc.gross)}</b></td></tr>
            <tr><td><b>Operating expenses</b></td><td></td><td></td></tr>
            ${inc.expenses.length ? inc.expenses.map(incRow).join("") : `<tr><td class="dim">No operating expenses yet</td><td></td><td></td></tr>`}
            <tr><td><b>Total operating expenses</b></td><td class="r num"><b>${money(inc.expTotal)}</b></td><td class="r num">${pctOf(inc.expTotal)}</td></tr>
            <tr><td><b>Net income</b></td><td class="r num"><b>${money(inc.net)}</b></td><td class="r num"><b>${pctOf(inc.net)}</b></td></tr>
          </tbody>
        </table></div>
        <div class="tiny dim mt10">Revenue is recognised when the invoice is issued, not when the cash arrives. GST is excluded from revenue and sits as a liability until remitted.${inc.noCost ? ` ${inc.noCost} job${inc.noCost === 1 ? " has" : "s have"} a material with no stored unit cost, so that line counts zero.` : ""}</div>
      </div>`;
      },
      pl: () => `
      <div class="grid g3 mb18">
        ${stat({ k: "Revenue", v: money(pl.rev), s: "billed work" })}
        ${stat({ k: "Gross profit", v: money(pl.gross), s: pl.rev >= 1e3 ? pc(pl.grossPct) : "no revenue billed yet" })}
        ${stat({ k: "Net income", v: money(pl.net), s: pl.rev >= 1e3 ? pc(pl.netPct) : "costs only so far" })}
      </div>
      <div class="card"><div class="card-head"><h3>Profit &amp; loss</h3><div class="right">${badge("Accrual basis", "muted")}</div></div>${plTable(pl)}
      <div class="tiny dim mt10">Revenue is recognised when the invoice is issued, not when the cash arrives. GST is excluded from revenue and sits as a liability until remitted. The procurement fee (4250) and the office fee (4270) are billed to the customer and post to their own income lines, separate from trade revenue; job profit still includes them because they are billed on the invoice.</div>
      <div class="tiny dim mt10">Revenue, materials, crew labour, the sales commission, the wages of every pay run and the employer's CPP and EI are added up by the office over every invoice, job and pay run it holds; so are the expenses, the trips, the overhead, the owner salary and the income tax set-aside, over every record it holds. The revenue, the gross margin and the net income do not depend on the page this device has read. The invoice side of the trial balance \u2014 the bills, the fees, the GST, the customer's money and the escrow movements \u2014 is the office's own figures too, and so are the loans, the bank activity, the GST remittances, the manual journal entries and their reversals; the assets at cost, the assets bought since and their depreciation are the office's own entries too, built from the owned list it holds; so are the opening cash line, the typed and imported bank feed, the sales payments and expenses, the supplier payouts, the partner receipt paybacks and the customer credit notes. Every line of the cash flow and every line of the GST position is added up by the office from those same entries, so neither paper depends on the page this device has read.${pl.noCost ? ` ${pl.noCost} job${pl.noCost === 1 ? " has" : "s have"} a material with no stored unit cost, so that line counts zero.` : ""}</div></div>`,
      balance: () => `
      <div class="grid g3 mb18">
        ${stat({ k: "Assets", v: money(bs.assetsTotal), s: "cash, receivables, assets at book value" })}
        ${stat({ k: "Liabilities", v: money(bs.liabilitiesTotal), s: "contractors, GST, holdback" })}
        ${stat({ k: "Equity", v: money(bs.equityTotal), s: bs.balanced ? "ties to assets" : "does not tie" })}
      </div>
      <div class="grid g2">
        <div class="card"><div class="card-head"><h3>Assets</h3></div>
          <div class="tbl-wrap"><table class="tbl compact fit"><tbody>${bs.assets.map((a) => `<tr><td>${esc(a.code)} \xB7 ${esc(a.name)}</td><td class="r num">${money(a.amount)}</td></tr>`).join("")}
            <tr><td class="small">Property &amp; equipment at book value <span class="tiny dim">\u2014 land, buildings, iron less depreciation</span></td><td class="r num">${money(bs.bookValue)}</td></tr>
            <tr><td><b>Total assets</b></td><td class="r num"><b>${money(bs.assetsTotal)}</b></td></tr></tbody></table></div>
        </div>
        <div class="card"><div class="card-head"><h3>Liabilities &amp; equity</h3></div>
          <div class="tbl-wrap"><table class="tbl compact fit"><tbody>
            ${bs.liabilities.map((a) => `<tr><td>${esc(a.code)} \xB7 ${esc(a.name)}</td><td class="r num">${money(a.amount)}</td></tr>`).join("")}
            ${bs.equity.map((a) => `<tr><td>${esc(a.code)} \xB7 ${esc(a.name)}</td><td class="r num">${money(a.amount)}</td></tr>`).join("")}
            <tr><td>Current year earnings</td><td class="r num">${money(bs.earnings)}</td></tr>
            <tr><td><b>Total liabilities &amp; equity</b></td><td class="r num"><b>${money(bs.liabilitiesTotal + bs.equityTotal)}</b></td></tr>
          </tbody></table></div>
        </div>
      </div>
      <div class="tiny dim mt10">Every account the office posts is the office's own figure, read over every bill, job, pay run, expense, trip, closed month, loan, bank line, GST period, manual entry and reversal it holds. The opening asset balances, the assets bought since and their depreciation are the office's own entries, built from the owned list it holds: the asset side of the opening at cost with the owner's equity that paid for it, each later purchase out of the bank, and one month's depreciation to 6350 against 1490 or 1590. The opening cash line, the typed and imported bank feed, the sales payments and expenses, the supplier payouts, the partner receipt paybacks and the customer credit notes are posted by the office too, so a phone that has read a page shows them all; an entry the office has not saved yet still counts on this device until it does. The current year earnings are that same book's revenue less its costs, so the sheet ties to the cent.</div>
      <div class="card mt14"><div class="card-head"><h3>Trial balance</h3><div class="right">${badge(tb.balanced ? "Debits equal credits" : "Out of balance", tb.balanced ? "ok" : "bad")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Code</th><th>Account</th><th class="r">Debit</th><th class="r">Credit</th></tr></thead><tbody>
          ${tb.rows.map((r) => `<tr><td class="tiny dim">${esc(r.code)}</td><td>${esc(r.name)}</td><td class="r num">${r.dr ? money(r.dr) : "\u2014"}</td><td class="r num">${r.cr ? money(r.cr) : "\u2014"}</td></tr>`).join("")}
          <tr><td></td><td><b>Totals</b></td><td class="r num"><b>${money(tb.dr)}</b></td><td class="r num"><b>${money(tb.cr)}</b></td></tr>
        </tbody></table></div>
        <div class="tiny dim mt10">The invoice side of these accounts \u2014 the bills, the fees, the GST, the customer's deposits and payments and the escrow movements \u2014 is posted by the office from every invoice it holds, so a device that has read a page still shows the whole invoice side. The job materials, the crew contract, the crew payouts, the holdback and the sales commission are posted by the office from every job it holds, so those are the whole book too. The wages, the employer's CPP and EI, the income tax held back and the CPP and EI owed to CRA are posted by the office from every live pay run it holds, and a voided run is left out. The expenses, the trips, the month's overhead bills, the owner salary and the 11% income tax set-aside are posted by the office from every record it holds too. So are the loans, the bank activity, the GST remittances, the manual journal entries and their reversals: each is posted from the office's own loan, bank, GST and journal records. The opening asset balances, the assets bought since and their depreciation are the office's own entries, built from the owned list it holds: the asset side of the opening at cost with the owner's equity that paid for it, each later purchase out of the bank, and one month's depreciation to 6350 against 1490 or 1590. The opening cash line, the typed and imported bank feed, the sales payments and expenses, the supplier payouts, the partner receipt paybacks and the customer credit notes are posted by the office too, so a phone that has read a page shows them all; an entry the office has not saved yet still counts on this device until it does.${tb.officeUncosted ? ` ${tb.officeUncosted} job${tb.officeUncosted === 1 ? " has" : "s have"} no measured materials, so ${tb.officeUncosted === 1 ? "its" : "their"} materials and crew cost stay on this device.` : ""}</div>
      </div>`,
      jobs: () => {
        const byTrade = profitByTrade();
        const tigerPctLabel = `${Math.round(tigerPctFor("roofing") * 1e3) / 10}%`;
        const procLabel = `${Math.round(procurementPct() * 1e3) / 10}%`;
        return `
      <div class="card mb18">
        <div class="card-head"><h3>What each trade actually earns</h3><div class="right">${badge(`${byTrade.rows.length} trade${byTrade.rows.length === 1 ? "" : "s"} billed`, "viking")}</div></div>
        <div class="small muted mb12">Every billed job rolled up by trade. Materials are the ordered takeoff quantities (waste included) and are costed from the takeoff; labour is what the crew was paid; the sales commission is the 8% paid to the associate. What is left is kept by Tiger Striped \u2014 the ${tigerPctLabel} company share on every job, plus whatever the auction held back against the labour pool. A job that loses money is carried by Tiger Striped, not by the crew or the customer.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Trade</th><th class="r">Jobs</th><th class="r">Revenue</th><th class="r">Materials</th><th class="r">Crew labour</th><th class="r">Commission</th><th class="r">Tiger keeps</th><th class="r">Margin</th></tr></thead><tbody>
          ${byTrade.rows.map((t) => `<tr>
            <td><b>${esc(t.label)}</b><div class="tiny dim">${tigerPctLabel} cut ${money(t.tiger)} \xB7 auction saving ${money(t.auction)}</div></td>
            <td class="r num">${t.jobs}</td>
            <td class="r num">${money(t.revenue)}</td>
            <td class="r num">(${money(t.materials)})</td>
            <td class="r num">(${money(t.labour)})</td>
            <td class="r num">(${money(t.commission)})</td>
            <td class="r num"><b>${money(t.profit)}</b></td>
            <td class="r num">${pc(t.margin)}</td>
          </tr>`).join("") || `<tr><td colspan="8">${emptyState("No trade has billed yet", "Issue the first invoice and each trade shows what it earns here.")}</td></tr>`}
          ${byTrade.rows.length ? `<tr><td><b>All trades</b></td><td class="r num"><b>${byTrade.total.jobs}</b></td><td class="r num"><b>${money(byTrade.total.revenue)}</b></td><td class="r num"><b>(${money(byTrade.total.materials)})</b></td><td class="r num"><b>(${money(byTrade.total.labour)})</b></td><td class="r num"><b>(${money(byTrade.total.commission)})</b></td><td class="r num"><b>${money(byTrade.total.profit)}</b></td><td class="r num"><b>${pc(byTrade.total.margin)}</b></td></tr>` : ""}
        </tbody></table></div>
        <div class="tiny dim mt10">Sorted by what the trade kept. A negative ${tigerPctLabel} cut is a loss on that trade, and it is Tiger Striped that carries it. A negative auction saving means the crew was paid more than the job's labour pool, so part of the ${tigerPctLabel} share went with it. A job with no crew contract yet carries no labour, so its trade reads high until the crew is awarded and the contract is posted. GST is excluded \u2014 it is collected for CRA, not earned.</div>
      </div>
      <div class="card"><div class="card-head"><h3>Job costing</h3><div class="right">${badge(`${jobs.length} billed jobs`, "muted")}</div></div>
      ${phoneDeck(jobs.slice(0, 12).map((j) => ({
          href: `#/job/${esc(j.w.id)}`,
          tags: `${badge(j.w.trade || "roofing", "viking")}${badge(pc(j.margin), j.margin >= 0 ? "ok" : "bad")}`,
          title: esc(j.w.address || j.w.id),
          sub: `${esc(j.w.id)} \xB7 ${esc(j.w.city || "Alberta")}`,
          value: money(j.profit),
          valueKey: "kept by Tiger",
          lines: [["Revenue", money(j.revenue)], ["Materials", `(${money(j.materials)})`], ["Labour", `(${money(j.labour)})`], ["Commission", `(${money(j.commission)})`], ["Procurement fee", money(j.procurement)], ["Office fee", money(j.officeFee)]],
          metaKey: "Tiger share",
          meta: money(j.tiger),
          cta: "Open the job"
        })), "Swipe for the next job")}
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Job</th><th>Trade</th><th class="r">Revenue</th><th class="r">Materials</th><th class="r">Labour</th><th class="r">Commission</th><th class="r">Procurement ${procLabel}</th><th class="r">Office fee</th><th class="r">Tiger's ${tigerPctLabel}</th><th class="r">Kept by Tiger</th><th class="r">Margin</th></tr></thead><tbody>
        ${jobs.map((j) => `<tr>
          <td><a href="#/job/${esc(j.w.id)}">${esc(j.w.id)}</a><div class="tiny dim">${esc(j.w.address || "")}</div></td>
          <td>${badge(j.w.trade || "roofing", "viking")}</td>
          <td class="r num">${money(j.revenue)}</td>
          <td class="r num">(${money(j.materials)})</td>
          <td class="r num">(${money(j.labour)})</td>
          <td class="r num">(${money(j.commission)})</td>
          <td class="r num" style="color:var(--ok)">${money(j.procurement)}</td>
          <td class="r num" style="color:var(--ok)">${money(j.officeFee)}</td>
          <td class="r num" style="color:var(--tiger)">${money(j.tiger)}</td>
          <td class="r num"><b>${money(j.profit)}</b></td>
          <td class="r num">${pc(j.margin)}</td>
        </tr>`).join("") || `<tr><td colspan="11">${emptyState("Nothing billed yet", "Job costing fills in as invoices are issued.")}</td></tr>`}
      </tbody></table></div>
      <div class="tiny dim mt10">Materials are the ordered takeoff quantities (waste included) and are costed from the takeoff. Labour is the contractor payout. The sales commission is 8% of trade revenue (the invoice subtotal less the procurement and office fees). The procurement fee is ${procLabel} of the job's materials and the office fee is a flat ${money(OFFICE_FEE)} on the job; both are billed to the customer on the invoice and kept whole by Tiger Striped. Tiger's ${tigerPctLabel} cut is not an extra cost on top: it is part of what Tiger keeps in the last column, along with the procurement fee and any auction saving. When a job loses money, that loss is deducted from Tiger Striped's share.</div></div>`;
      },
      statements: () => {
        const picked = statementPick();
        const led = statementLedger(picked ? picked.key : "");
        return `${statementCard(led)}${statementWhoOwesCard(led)}`;
      },
      t5018: () => {
        const year = t5018Year();
        const rows = t5018Rows(year);
        const total = round2(rows.reduce((n4, r) => n4 + r.paid, 0));
        const missing = rows.filter((r) => !r.bn);
        const d = t5018Deadlines(year);
        const company = t5018Company();
        return `
      <div class="grid g4 mb18">
        ${stat({ k: `Box 22 payments for ${year}`, v: money(total), s: `${rows.length} subcontractor${rows.length === 1 ? "" : "s"} above the $500 threshold · recorded payouts` })}
        ${stat({ k: "Slips to issue", v: String(rows.length), s: missing.length ? `${missing.length} still need a business number` : "every slip has a business number", tone: missing.length ? "warn" : "ok" })}
        ${stat({ k: "Return to the CRA", v: fmtDate(d.ret), s: d.retDays >= 0 ? `${d.retDays} days left` : "past due", tone: d.retDays >= 0 ? "ok" : "bad" })}
        ${stat({ k: "Electronic filing", v: rows.length > 5 ? "Required" : "Optional", s: rows.length > 5 ? "more than 5 slips must be filed electronically" : "5 or fewer slips may go on paper" })}
      </div>
      <div class="card mb18">
        <div class="card-head"><h3>T5018 \xB7 Statement of contract payments</h3><div class="right">${t5018Years().slice(0, 4).map((y) => `<button class="btn xs ${y === year ? "primary" : "ghost"}" data-action="acct-t5018-year" data-id="${y}">${y}</button>`).join(" ")}</div></div>
        <div class="small muted mb10">Partners paid for construction work in the year. Box 22 reports recorded payouts; GST is added only when it is recorded on the payout, never invented. Crew holdback is included only once it is actually released and paid. A slip is required when payments to one subcontractor exceed $500 in the period, excluding GST/HST. The return is due 30 June after a calendar year.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Subcontractor</th><th>Business number</th><th class="r">Box 22 payments</th><th class="r">Jobs</th><th class="r">Holdback still held</th><th class="r">Last paid</th><th></th></tr></thead><tbody>
          ${rows.map((r) => `<tr>
            <td><b>${esc(r.name)}</b><div class="tiny dim">${esc(r.id)}${r.email ? ` \xB7 ${esc(r.email)}` : ""}</div></td>
            <td class="small">${r.bn ? esc(r.bn) : `<span class="tiny" style="color:var(--warn)">Not on file</span>`}</td>
            <td class="r num">${money(r.paid)}<div class="tiny dim">${money(r.paidExGst)} + ${money(r.gst)} GST</div></td>
            <td class="r num">${r.jobs}</td>
            <td class="r num">${money(r.holdbackHeld)}</td>
            <td class="small nowrap">${fmtDate(r.last)}</td>
            <td class="r"><div class="flex gap6" style="justify-content:flex-end;flex-wrap:wrap">
              <button class="btn xs ${r.bn ? "ghost" : "subtle"}" data-action="acct-t5018-bn" data-id="${esc(r.id)}">${r.bn ? "Edit BN" : "Add BN"}</button>
              <button class="btn xs ghost" data-action="acct-t5018-slip" data-id="${esc(r.id)}">Slip</button>
            </div></td>
          </tr>`).join("") || `<tr><td colspan="7">${emptyState(`No reportable subcontractor payments in ${year}`, "A slip is needed when payments to one partner exceed $500 excluding GST.")}</td></tr>`}
        </tbody>
        ${rows.length ? `<tfoot><tr><td><b>Total</b></td><td></td><td class="r num"><b>${money(total)}</b></td><td class="r num"><b>${rows.reduce((n4, r) => n4 + r.jobs, 0)}</b></td><td class="r num"><b>${money(round2(rows.reduce((n4, r) => n4 + r.holdbackHeld, 0)))}</b></td><td colspan="2"></td></tr></tfoot>` : ""}
        </table></div>
        <div class="btn-row mt12">
          <button class="btn ghost sm" data-action="acct-t5018-csv" ${rows.length ? "" : "disabled"}>${icon("download")}Download every slip as a spreadsheet</button>
          <span class="tiny dim">Payer: ${esc(company.name)} \xB7 BN ${esc(company.bn || "not set in Company details")}</span>
        </div>
      </div>
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>What goes on the slip</h3><div class="right">${badge("CRA", "muted")}</div></div>
          ${kv("Who is included", "Every subcontractor paid for construction services \u2014 crews, partners and trade subcontractors. Employees go on a T4, not here.")}
          ${kv("What is reported", "Box 22: recorded payouts in the calendar year, including GST only when it is recorded on the payout. The app does not add a 5% GST that was never paid. If a subcontractor charged GST separately, record that GST on the payout before filing. Crew holdback counts only once it is actually released and paid, which is why unreleased holdback shows separately. The $500 threshold is tested before GST.")}
          ${kv("Minimum", "A slip is required when total payments to one subcontractor exceed $500 in the period, excluding GST/HST.")}
          ${kv("Deadlines", "The return is due six months after the period ends, so 30 June for a calendar year. Copies to subcontractors are optional; the CRA does not require them.")}
          ${kv("If it is late", "Under the CRA's reduced penalty schedule: $100 flat for 1-5 slips; 6-10 slips $5 a day up to $500; 11-50 slips $10 a day up to $1,000; 51-500 slips $15 a day up to $1,500; 501-2,500 slips $25 a day up to $2,500. More than 5 slips must be filed electronically.")}
          ${kv("Keep it", "Six years, with the payout records behind it.")}
        </div>
        <div class="card">
          <div class="card-head"><h3>Before you file</h3><div class="right">${badge(missing.length ? `${missing.length} to fix` : "Ready", missing.length ? "warn" : "ok")}</div></div>
          ${missing.length ? missing.slice(0, 6).map((r) => kv(esc(r.name), `<button class="btn xs subtle" data-action="acct-t5018-bn" data-id="${esc(r.id)}">Add the BN</button>`)).join("") : `<div class="small muted">Every subcontractor has a business number on file. The slips are ready to print and the return is ready to file.</div>`}
          <div class="tiny dim mt10">A slip without the business number is still filed, but the CRA cannot match it to the subcontractor's account, and the partner cannot claim the expense cleanly. Ask for the number when you take a partner on.</div>
        </div>
      </div>`;
      },
      "tool-delivery": () => {
        const rep = toolDeliveryReport();
        const rows = rep.completion;
        const manualRows = rep.manual;
        const rangeNote = rep.range.active ? rep.range.label : "All payout dates";
        const filteredOn = rep.filtered;
        const scopeNote = rep.driverActive ? (rep.range.active ? `${rep.driverLabel} \xB7 ${rangeNote}` : `${rep.driverLabel} (all payout dates)`) : rangeNote;
        const driverOptionsForSelect = [{ value: "", label: "All drivers" }, ...rep.driverOptions.map((d) => ({ value: d.key, label: d.company ? `${d.driver} \xB7 ${d.company}` : d.driver }))];
        if (rep.driverActive && !rep.driverOptions.some((d) => d.key === rep.driver)) driverOptionsForSelect.push({ value: rep.driver, label: rep.driverLabel });
        const filterEmpty = (what) => rep.range.active && rep.driverActive
          ? { title: `No ${what} for this driver in this date range`, help: `Clear the filters or pick wider dates and another driver to see ${what}.` }
          : rep.range.active
          ? { title: `No ${what} in this date range`, help: `Clear the date filter or pick wider dates to see ${what}.` }
          : rep.driverActive
          ? { title: `No ${what} for this driver`, help: `Clear the driver filter or pick another driver to see ${what}.` }
          : null;
        const emptyDrivers = filterEmpty("driver payouts");
        const emptyCompletion = filterEmpty("completion payouts");
        const emptyManual = filterEmpty("manual payouts");
        const footFilter = `${rep.driverActive ? ` \xB7 ${esc(rep.driverLabel)}` : ""}${rep.range.active ? ` \xB7 ${esc(rangeNote)}` : ""}`;
        const jobCell = (r) => `<td><b><a href="#/tool-delivery">${esc(r.id)}</a></b><div class="tiny dim">${esc(r.pickup)} \u2192 ${esc(r.job)}</div>${r.customer ? `<div class="tiny dim">Booked by ${esc(r.customer)}</div>` : ""}${r.woId ? `<div class="tiny mt4"><a href="#/job/${esc(r.woId)}"><b>Work order ${esc(r.woId)}</b></a>${r.woStatus ? ` <span class="dim">\xB7 ${esc(r.woStatus)}</span>` : ""}</div>` : `<div class="tiny dim mt4">No linked work order</div>`}</td>`;
        const driverCell = (r) => `<td><b>${esc(r.driver)}</b>${r.driverCompany ? `<div class="tiny dim">${esc(r.driverCompany)}</div>` : ""}${r.driverId ? `<div class="tiny dim">${esc(r.driverId)}</div>` : ""}</td>`;
        const rowHtml = (r) => `<tr>
            <td class="small nowrap">${r.paidAt ? fmtDate(r.paidAt, true) : "\u2014"}</td>
            ${jobCell(r)}
            ${driverCell(r)}
            <td class="r num"><b>${money(r.amount)}</b><div class="tiny dim">${r.manual ? "manual payout" : "driver payout"}</div></td>
            <td class="r">${r.manual ? `<span class="pill warn">Manual</span> ` : ""}<a class="btn xs ghost" href="#/tool-delivery">Open Tool Delivery</a></td>
          </tr>`;
        return `
      <div class="card mb18 td-summary" id="acct-tool-delivery-summary">
        <div class="card-head"><h3>Payout summary</h3><div class="right">${badge(rep.filterState, filteredOn ? "tiger" : "muted")}</div></div>
        ${kv("Total payouts", `<b class="num">${money(rep.grandTotal)}</b>`)}
        ${kv("Completion payouts", `<b class="num">${rows.length}</b> payout${rows.length === 1 ? "" : "s"}`)}
        ${kv("Manual payouts", `<b class="num">${manualRows.length}</b> payout${manualRows.length === 1 ? "" : "s"}`)}
        ${rep.driverActive ? kv("Driver", `<b>${esc(rep.driverLabel)}</b>`) : ""}
        ${kv("Date range", `<b>${esc(rangeNote)}</b>`)}
      </div>
      <div class="card mb18" id="acct-tool-delivery-filter">
        <div class="card-head"><h3>Payout filters</h3><div class="right">${badge(rep.filtered ? rep.filterLabel : "All payout dates", filteredOn ? "tiger" : "muted")}</div></div>
        <div class="grid g3">
          ${field({ label: "From date", id: "td-payout-from", type: "date", value: rep.range.from })}
          ${field({ label: "To date", id: "td-payout-to", type: "date", value: rep.range.to })}
          ${field({ label: "Driver", id: "td-payout-driver", type: "select", value: rep.driver, options: driverOptionsForSelect })}
        </div>
        <div class="btn-row mt12">
          <button class="btn sm primary" type="button" data-action="acct-tool-delivery-filter">${icon("check")}Apply filters</button>
          <button class="btn sm ghost" type="button" data-action="acct-tool-delivery-clear">Clear filters</button>
          <button class="btn sm ghost" type="button" data-action="acct-tool-delivery-csv" ${rep.all.length ? "" : "disabled"}>${icon("download")}Export CSV</button>
          <button class="btn sm ghost" type="button" data-action="acct-tool-delivery-pdf">${icon("download")}Download PDF</button>
        </div>
        <div class="tiny dim mt8">Both dates count. Leave both dates empty and Driver on All drivers to show every payout. The filters apply to the totals, the driver summary, the CSV and the PDF.</div>
      </div>
      <div class="grid g4 mb18">
        ${stat({ k: "Total payouts", v: money(rep.grandTotal), s: `${rep.all.length} payout${rep.all.length === 1 ? "" : "s"} \xB7 ${esc(scopeNote)}` })}
        ${stat({ k: "Paid on completion", v: money(rep.total), s: `${rows.length} delivery job${rows.length === 1 ? "" : "s"} released at completion` })}
        ${stat({ k: "Paid manually", v: money(rep.manualTotal), s: `${manualRows.length} manual payout${manualRows.length === 1 ? "" : "s"} marked paid by the office` })}
        ${stat({ k: "Drivers paid", v: String(rep.driversPaid), s: "across both payout lists" })}
      </div>
      <div class="card mb18" id="acct-tool-delivery-driver-totals">
        <div class="card-head"><h3>Driver payout totals</h3><div class="right">${badge(`${rep.drivers.length} driver${rep.drivers.length === 1 ? "" : "s"}`, "tiger")}</div></div>
        <div class="small muted mb12">Total paid to each driver for ${esc(scopeNote.toLowerCase())}, split into completion payouts and manual payouts.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Driver</th><th class="r">Payouts</th><th class="r">Paid on completion</th><th class="r">Paid manually</th><th class="r">Total paid</th><th>Last paid</th></tr></thead><tbody>
          ${rep.drivers.map((d) => `<tr>
            <td><b>${esc(d.driver)}</b>${d.company ? `<div class="tiny dim">${esc(d.company)}</div>` : ""}${d.driverId ? `<div class="tiny dim">${esc(d.driverId)}</div>` : ""}</td>
            <td class="r num">${d.count}<div class="tiny dim">${d.completionCount} completion \xB7 ${d.manualCount} manual</div></td>
            <td class="r num">${money(d.completion)}</td>
            <td class="r num">${money(d.manual)}</td>
            <td class="r num"><b>${money(d.total)}</b></td>
            <td class="small nowrap">${d.lastPaid ? fmtDate(d.lastPaid) : "\u2014"}</td>
          </tr>`).join("") || `<tr><td colspan="6">${emptyState(emptyDrivers ? emptyDrivers.title : "No driver payouts yet", emptyDrivers ? emptyDrivers.help.replace("driver payouts", "drivers and their totals") : "A completion payout or a manual payout will start the driver totals.")}</td></tr>`}
        </tbody>
        ${rep.drivers.length ? `<tfoot><tr><td data-label="Driver"><b>All drivers</b></td><td data-label="Payouts" class="r num"><b>${rep.all.length}</b></td><td data-label="Paid on completion" class="r num"><b>${money(rep.total)}</b></td><td data-label="Paid manually" class="r num"><b>${money(rep.manualTotal)}</b></td><td data-label="Total paid" class="r num"><b>${money(rep.grandTotal)}</b></td><td data-label=""></td></tr></tfoot>` : ""}
        </table></div>
      </div>
      <div class="card" id="acct-tool-delivery-payouts">
        <div class="card-head"><h3>Tool Delivery driver payouts released on completion</h3><div class="right">${badge(`${rows.length} payout${rows.length === 1 ? "" : "s"}`, "tiger")}</div></div>
        <div class="small muted mb12">Every Tool Delivery driver payout released automatically when a job was completed for a move to a new job site, for ${esc(scopeNote.toLowerCase())}. Each row shows the Tool Delivery job, its linked work order when one matches the job address, the driver and the amount paid. Payouts the office marked paid by hand are listed in the separate <b>Manual payouts</b> section below.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Date paid</th><th>Tool Delivery job</th><th>Driver</th><th class="r">Amount paid</th><th></th></tr></thead><tbody>
          ${rows.map(rowHtml).join("") || `<tr><td colspan="5">${emptyState(emptyCompletion ? emptyCompletion.title : "No completion payouts yet", emptyCompletion ? emptyCompletion.help : "A clean Tool Delivery move to a new job site releases the driver payout when the job is completed.")}</td></tr>`}
        </tbody>
        ${rows.length ? `<tfoot><tr><td colspan="3" data-label=""><b>Total paid on completion${footFilter}</b></td><td data-label="Amount paid" class="r num"><b>${money(rep.total)}</b></td><td data-label=""></td></tr></tfoot>` : ""}
        </table></div>
        <div class="tiny dim mt10">Built from Tool Delivery jobs with a payout released on completion. The same amounts post to 5110 Tool delivery driver pay and 1000 Cash in the journal.</div>
      </div>
      <div class="card mt18" id="acct-tool-delivery-manual-payouts">
        <div class="card-head"><h3>Manual payouts marked paid by the office</h3><div class="right">${badge(`Manual \xB7 ${manualRows.length} payout${manualRows.length === 1 ? "" : "s"}`, "warn")}</div></div>
        <div class="small muted mb12"><b>Manual payouts</b> are Tool Delivery driver payouts the office marked paid by hand, for ${esc(scopeNote.toLowerCase())}. They were not released automatically on completion. They are shown here separately from the completion payouts above. Each row shows the Tool Delivery job, its linked work order when one matches the job address, the driver and the amount paid.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Date paid</th><th>Tool Delivery job</th><th>Driver</th><th class="r">Amount paid</th><th></th></tr></thead><tbody>
          ${manualRows.map(rowHtml).join("") || `<tr><td colspan="5">${emptyState(emptyManual ? emptyManual.title : "No manual payouts yet", emptyManual ? emptyManual.help : "Payouts the office marks paid by hand appear here, separate from completion payouts.")}</td></tr>`}
        </tbody>
        ${manualRows.length ? `<tfoot><tr><td colspan="3" data-label=""><b>Total paid manually${footFilter}</b></td><td data-label="Amount paid" class="r num"><b>${money(rep.manualTotal)}</b></td><td data-label=""></td></tr></tfoot>` : ""}
        </table></div>
        <div class="tiny dim mt10">These are marked paid by hand in Tool Delivery, not released on completion. They are kept separate so they do not mix with completion payouts.</div>
      </div>`;
      },
      tax: () => `
      <div class="grid g3 mb18">
        ${stat({ k: "GST collected", v: money(gst.collected), s: "Every invoice, bill, trip and expense the office holds" })}
        ${stat({ k: "Input tax credits", v: money(gst.itc), s: "5% of the materials every job buys" })}
        ${stat({ k: "Net remittance", v: money(gst.net), s: "5% GST \xB7 every 2 months" })}
      </div>
      <div class="card mb18">
        <div class="card-head"><h3>Procurement and office fees \u2014 taxable income ${esc(taxYear)}</h3><div class="right">${badge("Included in revenue", "ok")}</div></div>
        <div class="small muted">Both fees are billed to the customer inside the invoice, so they are taxable income and they carry GST like every other dollar of the sale. They post to their own income accounts \u2014 4250 procurement, 4270 office \u2014 and the figures below are the journal for the calendar year.</div>
        <div class="tbl-wrap mt12"><table class="tbl compact fit"><tbody>
          <tr><td>4250 \xB7 Procurement fee income</td><td class="r num">${money(yearProcurementFee)}</td></tr>
          <tr><td>4270 \xB7 Office fee income</td><td class="r num">${money(yearOfficeFee)}</td></tr>
          <tr><td><b>Fee income in the year's taxable revenue</b></td><td class="r num"><b>${money(yearFeeIncome)}</b></td></tr>
          <tr><td>GST charged on the fees at 5% <span class="tiny dim">\u2014 inside GST collected and the return</span></td><td class="r num">${money(yearFeeGst)}</td></tr>
          <tr><td>Share of the 11% CRA set-aside <span class="tiny dim">\u2014 the reserve is calculated on net income, which includes the fees</span></td><td class="r num">${money(round2(yearFeeIncome * CRA_SHARE))}</td></tr>
        </tbody></table></div>
        <div class="tiny dim mt10">GST is not income: the tax on the fees is collected for CRA and sits in 2100 until it is remitted. The fee income itself is revenue, so it flows through the profit &amp; loss into net income and into the income tax reserve and the T2 year-end figures.</div>
      </div>
      <div class="grid g2">
        <div class="card"><div class="card-head"><h3>Statutory holdback \u2014 10% (PPCLA s.18)</h3><div class="right">${badge("Owner-side retention", "muted")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Job</th><th class="r">Holdback</th><th>Release</th><th>Holdback period</th></tr></thead><tbody>
            ${holdbacks.slice(0, 12).map((h) => `<tr><td>${esc(h.w.id)}<div class="tiny dim">${esc(h.w.address || "")}</div></td><td class="r num">${money(h.holdback)}</td><td class="small">${fmtDate(h.release)}</td><td>${badge(h.lienExpired ? "Closed" : `${h.daysLeft} days left`, h.lienExpired ? "ok" : "warn")}</td></tr>`).join("")}
          </tbody></table></div>
          <div class="tiny dim mt10">Alberta's Prompt Payment and Construction Lien Act lets an owner hold back 10% of the value of work done and materials furnished. The holdback is released 60 days after the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete. That retention is the owner's fund, not ours: revenue is recognised when the invoice is issued, and any holdback a customer keeps is cash that arrives later. The 10% Tiger withholds from its own crews is a payable in account 2200 and is listed on W9.</div>
        </div>
        <div class="card"><div class="card-head"><h3>Receivables</h3><div class="right">${badge(money(officeAr.total), officeAr.total > 0 ? "warn" : "ok")}</div></div>
          <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Invoice</th><th class="r">Total</th><th class="r">Age</th></tr></thead><tbody>
            ${ar.rows.slice(0, 10).map((r) => `<tr><td>${esc(r.inv.id)}<div class="tiny dim">${esc(r.inv.address || "")}</div></td><td class="r num">${money(r.total)}</td><td class="r num">${r.days}d</td></tr>`).join("") || '<tr><td colspan="3">Nothing outstanding.</td></tr>'}
          </tbody></table></div>
          <div class="tiny dim mt10">${officeAr.count > ar.rows.length ? `The office holds ${officeAr.count} open invoices; this list shows the first ${ar.rows.length} on this device. ` : ""}A proper invoice is payable in 28 days from receipt by the owner under the prompt payment rules. Notice of non-payment stops the clock and opens adjudication.</div>
        </div>
      </div>`,
      overhead: () => {
        const oh = ensureOverhead(b);
        const month = monthKeyNow();
        const bills = overheadBills();
        const active = bills.filter((x) => x.active);
        const total = overheadTotal();
        const itc = round2(active.reduce((n4, x) => n4 + overheadGst(x), 0));
        const posted = oh.months[month];
        const salary = ownerSalaryForMonth(month);
        const cra = craForMonth(month);
        const qKey = gstPeriodNow();
        const q = gstForPeriod(qKey);
        const qPaid = oh.gst[qKey];
        const taxCash = round2(((balanceSheet().assets || []).find((a) => a.code === "1010") || {}).amount || 0);
        const year = String((/* @__PURE__ */ new Date()).getFullYear());
        const taxPaid = round2(b.journal.filter((e) => /^(cra-pay|gst-remit)-/.test(e.key) && String(e.date || "").startsWith(year)).reduce((n4, e) => n4 + (Number(e.total) || 0), 0));
        const monthsBack = Object.entries(oh.months).sort((a, c) => String(c[0]).localeCompare(String(a[0]))).slice(0, 4);
        return `
      <div class="grid g4 mb18">
        ${stat({ k: "Monthly overhead", v: money(total), s: `${active.length} bills \xB7 technology, utilities and online costs` })}
        ${stat({ k: "CRA set-aside (11%)", v: money(cra.amount), s: cra.posted ? "paid this month" : `11% of ${money(cra.net)} after owner salary` })}
        ${stat({ k: "Tax paid this year", v: money(taxPaid), s: "income tax + two-month GST" })}
        ${stat({ k: "GST next due", v: fmtDate(q.due, true), s: `${q.key} \xB7 ${qPaid ? "remitted" : q.net > 0 ? money(q.net) : "nothing owing yet"}` })}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Monthly overhead \u2014 ${esc(monthLabel(month))}</h3><div class="right">${posted ? badge(`Posted ${fmtDate(posted.at)}`, "ok") : badge("Ready to post", "warn")}</div></div>
        <div class="small muted">The recurring cost of running the business online: hosting, domains, email, software, phones, internet, power, gas, water, insurance, card fees, advertising and office supplies. Posting the month writes each bill to its own expense account and takes the cash out of the operating account. The amounts are what the vendor charges including GST, and the 5% on every bill except exempt insurance comes back as an input tax credit.</div>
        <div class="tbl-wrap mt12"><table class="tbl compact">
          <thead><tr><th>Bill</th><th>Vendor</th><th>Category</th><th>Day</th><th>Account</th><th class="r">Amount</th><th class="r">GST back</th></tr></thead>
          <tbody>${bills.map((x) => `<tr>
            <td><b>${esc(x.label)}</b>${x.active ? "" : '<div class="tiny dim">paused</div>'}</td>
            <td class="small muted">${esc(x.vendor)}</td>
            <td class="small">${esc(x.category)}</td>
            <td class="small">${x.day}</td>
            <td class="tiny dim">${esc(x.code)} \xB7 ${esc(acct(x.code).name)}</td>
            <td class="r num">${money(x.amount)}</td>
            <td class="r num">${x.gst === false ? '<span class="dim">exempt</span>' : money(overheadGst(x))}</td>
          </tr>`).join("")}
          <tr><td colspan="5"><b>Monthly total</b></td><td class="r num"><b>${money(total)}</b></td><td class="r num"><b>${money(itc)}</b></td></tr>
          </tbody>
        </table></div>
        <div class="btn-row mt12">
          <button class="btn primary" data-action="acct-overhead-post" ${posted ? "disabled" : ""}>${icon("bill")}${posted ? `Posted for ${esc(monthLabel(month))}` : `Post ${esc(monthLabel(month))} overhead`}</button>
          <span class="tiny dim">${posted ? `${posted.count} bills \xB7 ${money(posted.total)} in the journal` : "One click books the whole month"}</span>
        </div>
        ${monthsBack.length ? `<div class="tbl-wrap mt14"><table class="tbl compact fit"><thead><tr><th>Month</th><th class="r">Bills posted</th><th class="r">Overhead</th></tr></thead><tbody>
          ${monthsBack.map(([key, row2]) => `<tr><td>${esc(monthLabel(key))}</td><td class="r num">${row2.count || 0}</td><td class="r num">${money(row2.total || 0)}</td></tr>`).join("")}
        </tbody></table></div>` : ""}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Owner salary \u2014 ${ownerShort()}</h3><div class="right">${salary.posted ? badge(`Paid ${fmtDate(salary.posted.at)}`, "ok") : badge("2.5% of net income", "viking")}</div></div>
        <div class="small muted">${ownerShort() === "the owner" ? "The owner" : ownerShort()} is the owner and administrator of Tiger Striped. Each month the books pay them 2.5% of that month's positive net income as salary. It is recorded as a real salary expense (6010) and paid out of the operating account, not treated as a tax payment or a contractor payout.</div>
        <div class="receipt mt12">
          ${kv(`${esc(monthLabel(month))} net income before salary`, money(salary.net))}
          ${kv("Owner share \u2014 2.5%", `<b>${money(salary.amount)}</b>`)}
          ${kv("Paid to", `${ownerShort()} \xB7 ${OWNER_ROLE}`)}
          ${salary.posted ? kv("Paid on", fmtDateTime(salary.posted.at)) : ""}
        </div>
        <div class="btn-row mt12">
          <button class="btn primary" data-action="acct-owner-salary-post" ${salary.posted || salary.amount <= 0 ? "disabled" : ""}>${icon("user")}${salary.posted ? "Owner salary paid" : salary.amount > 0 ? `Pay ${money(salary.amount)} to ${ownerShort()}` : "No salary owing"}</button>
        </div>
        <div class="tiny dim mt8">Post this before the CRA set-aside so the 11% is calculated on net income after the owner's salary.</div>
      </div>

      <div class="grid g2">
        <div class="card" style="border-color:rgba(226,149,63,.3)">
          <div class="card-head"><h3>Income tax \u2014 11% of net income (9% federal + 2% Alberta)</h3><div class="right">${cra.posted ? badge("Paid this month", "ok") : cra.amount > 0 ? badge("Not set aside yet", "warn") : badge("No tax owing", "muted")}</div></div>
          <div class="small muted">Every month the books work out the month's net income, set 11% of it aside as income tax and move it out of operating cash into the tax account, then pay it: 9% federal to CRA and 2% Alberta to Alberta Tax and Revenue Administration. Setting the money aside as the work is billed is what stops a tax bill from eating the next month's payroll.</div>
          <div class="receipt mt12">
            ${kv(`${esc(monthLabel(month))} net income`, money(cra.net))}
            ${kv("11% set-aside", `<b>${money(cra.amount)}</b>`)}
            ${kv("Tax account after payment", money(taxCash))}
            ${cra.posted ? kv("Paid on", fmtDateTime(cra.posted.at)) : ""}
          </div>
          <div class="btn-row mt12">
            <button class="btn primary" data-action="acct-cra-post" ${cra.posted || cra.amount <= 0 ? "disabled" : ""}>${icon("send")}${cra.posted ? "Sent to CRA" : cra.amount > 0 ? `Send ${money(cra.amount)} to CRA` : "No income tax owing"}</button>
          </div>
          <div class="tiny dim mt8">Run the overhead bills and the owner salary first \u2014 the 11% is calculated on net income after both, and the payment is recorded against CRA income tax payable (2220).</div>
        </div>

        <div class="card">
          <div class="card-head"><h3>GST account \u2014 5%, paid every 2 months</h3><div class="right">${qPaid ? badge("Remitted", "ok") : badge(`Due ${fmtDate(q.due, true)}`, "warn")}</div></div>
          <div class="small muted">GST collected on invoices is a liability, not revenue. Every two months the net GST is moved from operating cash into the tax account and paid to CRA, leaving the account clear for the next period. The return is due one month after the period ends.</div>
          <div class="receipt mt12">
            ${kv("Period", `${q.key} \xB7 ${q.months.map((m) => monthLabel(m)).join(", ")}`)}
            ${qPaid ? `
              ${kv("GST remitted", `<b>${money(qPaid.amount)}</b>`)}
              ${kv("Collected / credits", `${money(qPaid.collected ?? q.collected)} / ${money(qPaid.itc ?? q.itc)}`)}
              ${kv("Paid on", fmtDateTime(qPaid.at))}
            ` : `
              ${kv("GST collected", money(q.collected))}
              ${kv("Input tax credits", money(q.itc))}
              ${kv("Net GST to remit", `<b>${money(q.net)}</b>`)}
              ${kv("Filing due", fmtDate(q.due, true))}
            `}
          </div>
          <div class="btn-row mt12">
            <button class="btn primary" data-action="acct-gst-post" data-id="${esc(q.key)}" ${qPaid || q.net <= 0 ? "disabled" : ""}>${icon("send")}${qPaid ? "GST remitted" : q.net > 0 ? `Remit ${money(q.net)} GST` : "Nothing to remit"}</button>
          </div>
          <div class="tiny dim mt8">GST/HST payable (2100) is reduced by the payment; the cash leaves the tax account (1010). The next two-month period starts at zero.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>Suppliers owed \u2014 materials</h3><div class="right">${suppliers.length ? badge(`${money(supplierOwing)} owing`, "warn") : badge("All suppliers paid", "ok")}</div></div>
        <div class="small muted">When a job is invoiced, its ordered materials (takeoff quantities including waste) are booked as a bill from the supplier (account 2050). Recording the payment here takes the money out of the operating account and clears the bill, so the aged payables sheet and the balance sheet stay true.</div>
        ${suppliers.length ? `<div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Job</th><th>Address</th><th class="r">Supplier bill</th><th class="r">Paid</th><th class="r">Owing</th><th></th></tr></thead><tbody>
          ${suppliers.map((r) => `<tr>
            <td class="small"><b>${esc(r.woId)}</b></td>
            <td class="small muted">${esc(r.address || "\u2014")}</td>
            <td class="r num">${money(r.billed)}</td>
            <td class="r num">${money(r.paid)}</td>
            <td class="r num"><b>${money(r.owing)}</b></td>
            <td class="r nowrap">${r.owing > 9e-3 ? `<button class="btn xs primary" data-action="acct-supplier-open" data-id="${esc(r.woId)}">Pay ${money(r.owing)}</button>` : '<span class="tiny dim">Settled</span>'}</td>
          </tr>`).join("")}
          <tr><td colspan="4"><b>Total owing to suppliers</b></td><td class="r num"><b>${money(supplierOwing)}</b></td><td></td></tr>
        </tbody></table></div>` : '<div class="small muted mt12">No supplier bills outstanding. Every materials bill raised by an invoice has been paid.</div>'}
        <div class="tiny dim mt10">A payment posts to the journal as a debit to 2050 Materials payable and a credit to 1000 Cash, and the same amount leaves the company money in the app.</div>
      </div>`;
      },
      loans: () => `
      <div class="grid g4 mb18">
        ${stat({ k: "Borrowed", v: money(debt.rows.reduce((n4, r) => n4 + (Number(r.loan.principal) || 0), 0)), s: `${debt.rows.length} loan${debt.rows.length === 1 ? "" : "s"} on the books` })}
        ${stat({ k: "Balance owing", v: money(debt.total), s: `${debt.monthly ? `${money(debt.monthly)} a month` : "nothing due"}` })}
        ${stat({ k: "Interest paid", v: money(debt.interestPaid), s: "charged to the P&L" })}
        ${stat({ k: "Average rate", v: `${debt.weighted.toFixed(2)}%`, s: "weighted by balance" })}
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>What money costs in Alberta</h3><div class="right">${badge("2026 posted rates", "viking")}</div></div>
        <div class="grid g3">
          ${LOAN_PRODUCTS.map((lp) => `<div class="card" style="background:rgba(255,255,255,.03)">
            <div class="between"><div style="font-weight:700">${esc(lp.name)}</div>${badge(`${lp.rate.toFixed(2)}%`, "tiger")}</div>
            <div class="tiny dim">${esc(lp.lender)}</div>
            <div class="small muted mt8">${esc(lp.note)}</div>
            <div class="tiny dim mt8">Up to ${money(lp.max)} \xB7 ${lp.terms.map((t) => `${t} mo`).join(" / ")}${lp.interestOnly ? " \xB7 interest only" : ""}</div>
            <div class="mt10"><button class="btn sm primary" data-action="loan-open" data-id="${esc(lp.id)}">${icon("wallet")}Take a loan</button></div>
          </div>`).join("")}
        </div>
        <div class="tiny dim mt12">Rates are the posted Alberta small-business market: prime 5.45%, equipment money a little under 8.5%, titled trucks cheaper than an unsecured term loan. Interest is charged monthly on the declining balance and posted to 6300 Interest &amp; bank charges.</div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Loan register</h3><div class="right">${badge(`${money(debt.total)} owed`, debt.total ? "warn" : "ok")}</div></div>
        ${debt.rows.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Loan</th><th class="r">Rate</th><th class="r">Advance</th><th class="r">Balance</th><th class="r">Payment</th><th>Next due</th><th class="r">Paid</th><th></th></tr></thead><tbody>
          ${debt.rows.map((r) => `<tr>
            <td class="small"><b>${esc(r.loan.name)}</b><div class="tiny dim">${esc(r.loan.lender)}</div></td>
            <td class="r num">${(Number(r.loan.rate) || 0).toFixed(2)}%</td>
            <td class="r num">${money(r.loan.principal)}</td>
            <td class="r num"><b>${money(r.balance)}</b></td>
            <td class="r num">${money(r.loan.payment)}</td>
            <td class="small">${r.balance > 9e-3 && r.nextDue ? fmtDate(r.nextDue) : "\u2014"}<div class="tiny dim">${r.balance > 9e-3 ? `interest ${money(r.next?.interest || 0)}` : "paid off"}</div></td>
            <td class="r num">${r.paid} / ${r.schedule.length}</td>
            <td class="r nowrap">
              ${r.balance > 9e-3 ? `<button class="btn xs primary" data-action="loan-pay" data-id="${esc(r.loan.id)}">Pay ${money(r.next?.payment || 0)}</button>
              <button class="btn xs ghost" data-action="loan-payoff" data-id="${esc(r.loan.id)}">Pay off</button>` : `<span class="tiny dim">Settled</span>`}
            </td>
          </tr>`).join("")}
        </tbody></table></div>` : `<div class="small muted">Nothing borrowed yet. Pick a lender above and the money lands in the operating account, with the debt on the balance sheet.</div>`}
        <div class="tiny dim mt10">Every advance and payment posts to the journal: cash against the loan, the principal off the balance and the interest through the P&amp;L. The balance sheet liability always equals the loan register.</div>
      </div>`,
      spend: () => `
      <div class="grid g4 mb18">
        ${stat({ k: "Trips logged", v: String(trips.rows.length), s: `${numFmt(trips.km)} km driven` })}
        ${stat({ k: "Trip costs", v: money(trips.total), s: "fuel, meals and lodging" })}
        ${stat({ k: "Written off", v: money(trips.writtenOff + exp.writtenOff), s: "trips and expenses claimed" })}
        ${stat({ k: "Not deductible", v: money(exp.notDeductible + (trips.total - trips.writtenOff)), s: "kept out of the claim" })}
      </div>

      <div class="card mb18">
        <div class="between wrap" style="gap:12px">
          <div><h3>Trips &amp; expenses</h3><div class="small muted mt4">Log a run to a job or a bill the office paid, then choose whether it is written off. Fuel carries GST back as an input tax credit; meals are only half deductible under the CRA rules.</div></div>
          <div class="btn-row"><button class="btn primary sm" data-action="trip-open">${icon("pin")}Log a trip</button><button class="btn ghost sm" data-action="expense-open">${icon("bill")}Log an expense</button></div>
        </div>
      </div>

      <div class="card mb18">
        <div class="card-head"><h3>Trips</h3><div class="right">${badge(`${trips.rows.length} logged \xB7 ${money(trips.total)}`, "muted")}</div></div>
        ${trips.rows.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Date</th><th>Route</th><th>Job</th><th class="r">Km</th><th class="r">Fuel</th><th class="r">Meals</th><th class="r">Lodging</th><th class="r">Total</th><th>Claim</th></tr></thead><tbody>
          ${trips.rows.slice(0, 20).map((t) => `<tr>
            <td class="small nowrap">${fmtDate(t.at)}</td>
            <td class="small"><b>${esc(t.from)} \u2192 ${esc(t.to)}</b><div class="tiny dim">${esc(t.driver || "Crew")}${t.note ? ` \xB7 ${esc(t.note)}` : ""}</div></td>
            <td class="small">${t.jobId ? `<a href="#/job/${esc(t.jobId)}">${esc(t.jobId)}</a>` : "\u2014"}</td>
            <td class="r num">${numFmt(t.km)}</td>
            <td class="r num">${money(t.fuel)}</td>
            <td class="r num">${money(t.meals)}</td>
            <td class="r num">${money(t.lodging)}</td>
            <td class="r num"><b>${money(trips.cost(t))}</b></td>
            <td>${badge(t.deductible === false ? "Not claimed" : "Written off", t.deductible === false ? "muted" : "ok")}</td>
          </tr>`).join("")}
        </tbody></table></div>` : '<div class="small muted">No trips yet. Log the run to a job and the fuel, meals and hotel come off the books as a write-off.</div>'}
      </div>

      <div class="card">
        <div class="card-head"><h3>Expenses</h3><div class="right">${badge(`${exp.rows.length} logged \xB7 ${money(exp.total)}`, "muted")}</div></div>
        ${exp.rows.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Date</th><th>Vendor</th><th>Category</th><th class="r">Amount</th><th class="r">GST</th><th>Claim</th></tr></thead><tbody>
          ${exp.rows.slice(0, 20).map((x) => `<tr>
            <td class="small nowrap">${fmtDate(x.at)}</td>
            <td class="small"><b>${esc(x.vendor || "\u2014")}</b>${x.note ? `<div class="tiny dim">${esc(x.note)}</div>` : ""}</td>
            <td class="small">${esc(x.category || "Other")}</td>
            <td class="r num">${money(x.amount)}</td>
            <td class="r num">${money((Number(x.amount) || 0) * GST_RATE2)}</td>
            <td>${badge(x.deductible === false ? "Not deductible" : "Written off", x.deductible === false ? "muted" : "ok")}</td>
          </tr>`).join("")}
        </tbody></table></div>` : '<div class="small muted">No expenses yet. Log a bill, tick whether it is a write-off, and it posts to the right account with the GST back.</div>'}
        <div class="tiny dim mt10">Written-off expenses post to their own account \u2014 6100 office, 6200 fuel, 6500 rent, 6600 insurance, 6400 travel. Anything not claimed sits in 6900 Non-deductible, so the P&amp;L still shows it without it ever reaching the tax return.</div>
      </div>`,
      journal: () => `
      <div class="card"><div class="card-head"><h3>General journal</h3><div class="right btn-row"><button class="btn sm primary" data-action="acct-journal-open">${icon("plus")}New journal entry</button>${badge(`${b.journal.length} entries \xB7 ${tb.balanced ? "balanced" : "out"}`, tb.balanced ? "ok" : "bad")}</div></div>
        <div class="small muted mb10">Every posting in the books, newest first, with its source and double-entry lines. Manual entries and reversals sit beside the automatic postings from invoices, payouts, bank activity and tax.</div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Entry</th><th>Date</th><th>Memo</th><th>Source</th><th>Debit</th><th>Credit</th><th></th></tr></thead><tbody>
          ${b.journal.slice(0, 100).map((e) => `<tr>
            <td class="tiny dim">${esc(e.id)}</td>
            <td class="small nowrap">${fmtDate(e.date)}</td>
            <td class="small">${esc(e.memo)}<div class="tiny dim">${e.lines.map((l) => `${esc(l.code)} ${l.dr ? `Dr ${money(l.dr)}` : `Cr ${money(l.cr)}`}`).join(" \xB7 ")}</div></td>
            <td>${badge(e.source || "auto", e.source === "manual" || e.source === "manual-reversal" ? "tiger" : "muted")}</td>
            <td class="r num">${money(e.total)}</td>
            <td class="r num">${money(e.total)}</td>
            <td class="r">${e.source === "manual" ? `<button class="btn xs ghost" data-action="acct-journal-reverse" data-id="${esc(e.id)}" title="Post the opposite entry">Reverse</button>` : '<span class="tiny dim">Auto</span>'}</td>
          </tr>`).join("")}
        </tbody></table></div>
        <div class="tiny dim mt10">The journal is append-only. A mistake is corrected with a reversing entry so the audit trail keeps the original posting and the correction.</div>
      </div>`,
      exports: () => {
        const b = books();
        const owing = booksOwingCustomers();
        const reachable = booksEmailCustomers();
        const skipped = owing.filter((c) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c.email || "")));
        const log = (Array.isArray(b.exportLog) ? b.exportLog : []).slice(0, 8);
        return `
      <div class="grid g3 mb18">
        ${stat({ k: "Books as at", v: fmtDate(todayISO()), s: `${b.journal.length} journal entries \xB7 ${b.journal.reduce((n4, e) => n4 + (e.lines || []).length, 0)} lines` })}
        ${stat({ k: "Owing to you", v: money(round2(owing.reduce((n4, c) => n4 + c.balance, 0))), s: `${owing.length} customer${owing.length === 1 ? "" : "s"} \xB7 ${reachable.length} with an email` })}
        ${stat({ k: "Last out the door", v: log[0] ? fmtDate(log[0].at) : "Nothing yet", s: log[0] ? String(log[0].what) : "the books have not left the app" })}
      </div>
      <div class="card mb18">
        <div class="card-head"><h3>Take the books with you</h3><div class="right">${badge("Files", "tiger")}</div></div>
        <div class="small muted mb12">Three files, each built from the same ledger the accounting tabs read. Nothing is typed twice and nothing is rounded differently.</div>
        <div class="grid g3">
          <div class="note" style="padding:14px">
            <div style="font-weight:650">Accounting PDF</div>
            <div class="small muted" style="margin:6px 0 10px">The full statement: profit and loss, balance sheet, trial balance, GST, job margins, the holdback register and Tool Delivery driver payouts. One file for the accountant.</div>
            <button class="btn sm primary" data-action="acct-export-pdf">${icon("download")}Download PDF</button>
          </div>
          <div class="note" style="padding:14px">
            <div style="font-weight:650">Workbook</div>
            <div class="small muted" style="margin:6px 0 10px">Every spreadsheet in one CSV that opens in Excel: the trade workbooks and the sixteen accountant workpapers, one after another.</div>
            <button class="btn sm primary" data-action="acct-export-csv">${icon("download")}Download workbook</button>
          </div>
          <div class="note" style="padding:14px">
            <div style="font-weight:650">Backup file</div>
            <div class="small muted" style="margin:6px 0 10px">Every journal entry, invoice and bank rule in one file you can keep off the device, for a safe deposit box or a cloud folder.</div>
            <button class="btn sm primary" data-action="acct-export-json">${icon("download")}Download backup</button>
          </div>
        </div>
      </div>
      <div class="card mb18" id="acct-accounting-export">
        <div class="card-head"><h3>QuickBooks or Xero</h3><div class="right">${badge("One zip", "tiger")}</div></div>
        <div class="small muted mb12">One zip built from the same invoices, payments and pay runs the books hold. Choose the accounting program and download invoices.csv, payments.csv and payroll.csv together. Leave the dates empty for all records.</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;align-items:end">
          <div class="field"><span>Accounting program</span><select id="acct-export-system"><option value="quickbooks"${acctExportPick.system === "quickbooks" ? " selected" : ""}>QuickBooks Online</option><option value="xero"${acctExportPick.system === "xero" ? " selected" : ""}>Xero</option></select></div>
          <div class="field"><span>From (optional)</span><input id="acct-export-from" type="date" value="${esc(acctExportPick.from)}"></div>
          <div class="field"><span>To (optional)</span><input id="acct-export-to" type="date" value="${esc(acctExportPick.to)}"></div>
          <div class="field"><span>&nbsp;</span><button class="btn sm primary" data-action="acct-export-accounting">${icon("download")}Download export</button></div>
        </div>
        <div class="tiny dim mt10">Invoices use the importer columns for the chosen program; payments use payment columns for QuickBooks or a bank statement layout for Xero. Payroll is a register by pay run and employee. GST is 5% and amounts are in Canadian dollars. Check the account, item and tax names against your own company file before you import.</div>
      </div>
      <div class="grid g2">
        <div class="card">
          <div class="card-head"><h3>Email the books</h3><div class="right">${badge(b.exportEmail ? "Address saved" : "No address yet", b.exportEmail ? "ok" : "muted")}</div></div>
          <div class="small muted mb12">Sends the accounting PDF to your bookkeeper or accountant, with the headline figures written into the message so it can be read on a phone before the file is opened.</div>
          ${b.exportEmail ? kv("Goes to", `<b>${esc(b.exportEmail)}</b>`) : ""}
          <button class="btn sm primary mt10" data-action="acct-export-email">${icon("send")}Email the PDF</button>
          <div class="tiny dim mt10">The PDF is attached, never linked, so it still opens when the message is filed somewhere else. This is the electronic copy for year-end: no printing and no courier.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>Bulk email statements</h3><div class="right">${badge(`${reachable.length} ready`, reachable.length ? "tiger" : "muted")}</div></div>
          <div class="small muted mb12">One statement of account per customer who owes money, each built from their own invoices and payments, in a single pass.</div>
          ${owing.length ? owing.slice(0, 5).map((c) => `<div class="between small" style="gap:8px;padding:4px 0"><span>${esc(c.name)}${c.email ? "" : ` <span class="tiny dim">no email</span>`}</span><span class="flex gap8"><b class="num">${money(c.balance)}</b>${c.email ? badge("ready", "ok") : badge("skip", "muted")}</span></div>`).join("") : `<div class="small muted">Every customer is paid up. There is nothing to send.</div>`}
          ${owing.length > 5 ? `<div class="tiny dim mt6">and ${owing.length - 5} more</div>` : ""}
          <button class="btn sm primary mt10" data-action="acct-export-bulk" ${reachable.length ? "" : "disabled"}>${icon("send")}Email ${reachable.length || ""} statement${reachable.length === 1 ? "" : "s"}</button>
          ${skipped.length ? `<div class="tiny dim mt10">${skipped.length} customer${skipped.length === 1 ? " has" : "s have"} no email on file, so they are skipped. Add it on the job and they join the next batch.</div>` : owing.length ? `<div class="tiny dim mt10">Every customer who owes money has an address to send to.</div>` : ""}
        </div>
      </div>
      ${log.length ? `<div class="card mt18">
        <div class="card-head"><h3>What has left the app</h3><div class="right">${badge(`${log.length} recent`, "muted")}</div></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>When</th><th>What</th><th>Where it went</th><th>Result</th></tr></thead><tbody>
          ${log.map((x) => `<tr><td class="small nowrap">${fmtDateTime(x.at)}</td><td class="small">${esc(x.what)}</td><td class="small">${esc(x.to || "")}</td><td>${badge(x.mode === "download" ? "Saved" : x.mode === "postbox" ? "Captured" : x.ok ? "Sent" : "Failed", x.mode === "download" ? "ok" : x.mode === "postbox" ? "muted" : x.ok ? "ok" : "bad")}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="tiny dim mt10">A captured entry means the site has no mail key yet, so the message was kept in the outbox instead of delivered. The download buttons always work.</div>
      </div>` : ""}`;
      },
      sheets: () => {
        const set = sheetSet();
        const current = set.find((x) => x.id === sheetPick) || set[0];
        const trades = set.filter((x) => x.group === "Trade");
        const papers = set.filter((x) => x.group === "Workpapers");
        const pill = (sheet) => `<button class="btn sm ${sheet.id === current.id ? "primary" : "subtle"}" data-action="acct-sheet" data-id="${esc(sheet.id)}">${esc(sheet.title.replace(/ — .*/, ""))}</button>`;
        return `
      <div class="card mb14">
        <div class="card-head"><h3>What is in the file</h3><div class="right">${badge(`${set.length} spreadsheets`, "viking")}</div></div>
        <div class="small muted">Sixteen trade workbooks, one for every trade, a combined margin summary, and the sixteen working papers an accountant prepares at year end. Every figure is derived from the same ledger as the reports, and each sheet downloads as a CSV that opens straight in Excel.</div>
        <div class="tiny dim mt10">Trade workbooks</div>
        <div class="btn-row mt6">${trades.map(pill).join("")}</div>
        <div class="tiny dim mt12">Accountant workpapers</div>
        <div class="btn-row mt6" style="flex-wrap:wrap">${papers.map(pill).join("")}</div>
      </div>
      <div class="card">
        <div class="card-head">
          <div><h3>${esc(current.title)}</h3><div class="tiny dim mt4">${esc(current.subtitle || "")}</div></div>
          <div class="right btn-row">
            <button class="btn sm ghost" data-action="acct-sheet-dl" data-id="${esc(current.id)}">${icon("download")}Download sheet</button>
            <button class="btn sm subtle" data-action="acct-sheet-all">${icon("download")}Whole workbook</button>
          </div>
        </div>
        ${sheetTable(current)}
        <div class="tiny dim mt10">${esc(current.note || "")}</div>
      </div>`;
      },
      meetings: () => `
      <div class="card mb18">
        <div class="card-head"><h3>${esc(ACCOUNTANT.name)} \xB7 ${esc(ACCOUNTANT.title)}</h3><div class="right">${badge("Admin only", "tiger")}</div></div>
        <div class="small muted">${esc(ACCOUNTANT.bio)}</div>
        ${kv("Next weekly review", fmtDateTime(b.nextWeekly))}
        ${kv("Next four-hour check-in", fmtDateTime(b.nextCheckin))}
        <div class="btn-row mt10">
          <button class="btn sm" data-action="acct-weekly">Hold the weekly now</button>
          <button class="btn sm ghost" data-action="acct-advance" data-id="168">Skip a week</button>
          <button class="btn sm ghost" data-action="acct-advance" data-id="4">Skip four hours</button>
        </div>
      </div>
      ${b.meetings.length ? b.meetings.slice(0, 8).map((m) => meetingCard(m)).join("") : `<div class="card">${emptyState("No meetings yet", "Hold the weekly review and the accountant will open the books with you.")}</div>`}`
    };
    return {
      title: "Accounting & bookkeeping",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div><h1>Accounting &amp; bookkeeping</h1><div class="lede">Double-entry books, job costing, GST and the holdback register \u2014 with the week's books closed and the bank reconciled against the receipts before anything is filed.</div></div>
        <div class="actions">
          <button class="btn sm ghost" data-action="acct-pdf" title="Download the whole statement as a PDF">${icon("download")}Save as PDF</button>
          ${badge(tb.balanced ? "Books balanced" : "Out of balance", tb.balanced ? "ok" : "bad")}
        </div>
      </div>
      <div class="tabs" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">
        ${tabs().map(([id, label]) => `<button class="btn sm ${acctTab === id ? "primary" : "subtle"}" data-action="acct-tab" data-id="${id}">${esc(label)}</button>`).join("")}
      </div>
      ${(body[acctTab] || body.overview)()}`
    };
  }
  var handlers = {
    "acct-tab": (id) => {
      acctTab = id || "overview";
      const want = acctTab === "overview" ? "#/accounting" : `#/accounting/${acctTab}`;
      const here = location.hash || "";
      if ((here === "#/accounting" || here.startsWith("#/accounting/")) && here !== want) {
        location.hash = want;
        return;
      }
    },
    /* The whole statement as a PDF: the same figures the tabs show, in one file the
       office can email to the accountant or print for the year-end binder. */
    "acct-pdf": () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      try {
        const data = booksPdfData();
        const filename = saveAccountingPdf(data);
        toast("Accounting statement saved", `${filename} \xB7 revenue ${money(data.pl.rev)} \xB7 net ${money(data.pl.net)}`, "ok");
      } catch (err) {
        console.warn("The accounting PDF could not be built", err);
        toast("The statement could not be saved", "Try again, or print the page instead.", "bad");
      }
    },
    "acct-income-range": (id, form) => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      const from = String(form?.querySelector("#acct-income-from")?.value || "").trim();
      const to = String(form?.querySelector("#acct-income-to")?.value || "").trim();
      if ((from && !acctDateOk(from)) || (to && !acctDateOk(to))) return toast("Check the dates", "Use a valid date in both boxes.", "warn");
      if (from && to && from > to) return toast("Check the dates", "The From date must be on or before the To date.", "warn");
      acctIncomeFrom = from;
      acctIncomeTo = to;
      acctTab = "income";
      const range = acctIncomeRange();
      toast("Income statement dates set", range.active ? range.label : "Whole book to date", "ok");
    },
    "acct-income-preset": (id) => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      const preset = acctDatePreset(id);
      if (!preset) return;
      acctIncomeFrom = preset.from;
      acctIncomeTo = preset.to;
      acctTab = "income";
      toast("Income statement dates set", preset.label, "ok");
    },
    "acct-income-clear": () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      acctIncomeFrom = "";
      acctIncomeTo = "";
      acctTab = "income";
      toast("Income statement dates cleared", "Showing the whole book to date.", "ok");
    },
    "acct-income-csv": () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      const range = acctIncomeRange();
      const inc = profitAndLoss(range);
      const cell = (v) => {
        let s = v === undefined || v === null ? "" : String(v);
        if (/^[=+@]/.test(s) || /^-(?![\d.,])/.test(s)) s = `'${s}`;
        return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const amount = (v) => (Number(v) || 0).toFixed(2);
      const pct = (v) => inc.rev >= 1e3 ? `${(v / inc.rev * 100).toFixed(1)}%` : "";
      const lines = [
        ["Tiger Striped", "Income statement"],
        ["Period", range.label],
        ["From", range.from || "Start of book"],
        ["To", range.to || todayISO()],
        ["Basis", `${range.active ? range.label : "Whole book to date"}, accrual, GST excluded`],
        ["Printed", todayISO()],
        [],
        ["Account", "Amount", "% of revenue"],
        ["Revenue", "", ""]
      ];
      inc.revenue.forEach((a) => lines.push([`${a.code} ${a.name}`, amount(a.amount), pct(a.amount)]));
      lines.push(["Total revenue", amount(inc.rev), inc.rev >= 1e3 ? "100.0%" : ""]);
      lines.push(["Cost of sales", "", ""]);
      inc.cogs.forEach((a) => lines.push([`${a.code} ${a.name}`, amount(a.amount), pct(a.amount)]));
      lines.push(["Total cost of sales", amount(inc.cogsTotal), pct(inc.cogsTotal)]);
      lines.push(["Gross profit", amount(inc.gross), pct(inc.gross)]);
      lines.push(["Operating expenses", "", ""]);
      inc.expenses.forEach((a) => lines.push([`${a.code} ${a.name}`, amount(a.amount), pct(a.amount)]));
      lines.push(["Total operating expenses", amount(inc.expTotal), pct(inc.expTotal)]);
      lines.push(["Net income", amount(inc.net), pct(inc.net)]);
      const slug = range.active ? `${range.from || "start"}-to-${range.to || todayISO()}` : todayISO();
      download(`Tiger-Striped-income-statement-${slug}.csv`, `\uFEFF${lines.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`, "text/csv");
      toast("Income statement saved", `${range.label} \xB7 Revenue ${money(inc.rev)} \xB7 Net income ${money(inc.net)}`, "ok");
    },
    "acct-income-print": () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      const range = acctIncomeRange();
      const inc = profitAndLoss(range);
      const table = document.getElementById("acct-income-table");
      if (!table) return toast("Nothing to print", "Open the Income statement tab first.", "warn");
      const sheet = window.open("", "_blank");
      if (!sheet) return toast("Allow pop-ups to print", "The income statement opens in a new tab, then prints.", "warn");
      sheet.document.write(`<!doctype html><html><head><title>Tiger Striped \xB7 Income statement${range.active ? ` \xB7 ${esc(range.label)}` : ""}</title><style>
    body{font:13px/1.45 -apple-system,Segoe UI,Roboto,Helvetica,sans-serif;margin:28px;color:#111}
    h1{font-size:19px;margin:0 0 2px}
    .meta{color:#555;font-size:12px;margin-bottom:10px}
    table{width:100%;border-collapse:collapse;margin:8px 0 14px}
    th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
    th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#555}
    td.r,th.r{text-align:right}
  </style></head><body>
    <h1>Tiger Striped</h1>
    <div class="meta">Income statement \xB7 ${esc(range.active ? range.label : "whole book to date")}, accrual, GST excluded \xB7 Printed ${esc(todayISO())}</div>
    ${table.outerHTML}
    <div class="meta">Revenue ${esc(money(inc.rev))} \xB7 Gross profit ${esc(money(inc.gross))} \xB7 Net income ${esc(money(inc.net))}</div>
  </body></html>`);
      sheet.document.close();
      sheet.focus();
      sheet.print();
    },
    "acct-bank-open": () => {
      const accounts2 = accountList().filter((a) => !["1000", "1990"].includes(a.code));
      const bankNow = bankView();
      openModal({
        title: "Add a bank transaction",
        subtitle: "Money in, money out, or a transfer between cash accounts",
        submitLabel: "Post to the bank",
        action: "acct-bank-submit",
        body: `<div class="grid g2">
          ${field({ label: "Date", id: "bank-date", type: "date", value: todayISO() })}
          ${field({ label: "Direction", id: "bank-direction", type: "select", options: [
          { value: "in", label: "Money in \u2014 receipt" },
          { value: "out", label: "Money out \u2014 payment" }
        ] })}
        </div>
        <div class="grid g2">
          ${field({ label: "Account", id: "bank-account", type: "select", options: accounts2.map((a) => ({ value: a.code, label: `${a.code} \xB7 ${a.name}`, selected: a.code === "4300" })) })}
          ${field({ label: "Amount", id: "bank-amount", type: "number", value: 0, min: 0.01, step: 0.01 })}
        </div>
        ${field({ label: "Memo", id: "bank-memo", placeholder: "What the bank transaction was for" })}
        <div class="note">The entry posts to the operating account and the account you choose. A receipt debits cash and credits the chosen account; a payment does the opposite. A transfer moves cash to the tax account without touching the P&amp;L.</div>
        ${liveAcctPanel("bank", [
          { label: "Operating cash now", key: "cash", value: money(bankNow.book) },
          { label: "Cash after posting", key: "after", value: money(bankNow.book) }
        ])}`
      });
    },
    "acct-bank-import-post": () => bankPostDraft(),
    "acct-bank-import-cancel": () => {
      bankSetDraft(null);
      render();
      toast("Import cancelled", "Nothing was posted.", "info");
    },
    "acct-bank-rule-open": (id) => {
      const draft = bankDraft();
      const row = draft && draft.rows.find((r) => r.id === id);
      if (!row) return toast("Pick a line first", "Open a statement and choose a line to code.", "warn");
      openModal({
        title: "Code this line every time",
        subtitle: row.description,
        submitLabel: "Save the rule",
        action: "acct-bank-rule-save",
        body: `${field({ label: "When the description contains", id: "rule-match", value: row.description.slice(0, 40) })}
          ${field({ label: "Code it to", id: "rule-account", type: "select", options: accountList().filter((a) => a.code !== "1000").map((a) => ({ value: a.code, label: `${a.code} \xB7 ${a.name}`, selected: a.code === row.account })) })}
          <div class="note mt10">The rule is saved for next month too. Anything on a statement whose description contains that text is coded to this account before you even look at it.</div>`
      });
    },
    "acct-bank-rule-save": () => {
      const b = books();
      const match = String(val("rule-match") || "").trim().toLowerCase();
      const account = String(val("rule-account") || "");
      if (match.length < 3) return toast("Too short", "A rule needs at least three letters to match on.", "warn");
      b.bankRules = bankRules();
      b.bankRules.unshift({ id: uid("BR"), match, account, label: acct(account).name, at: todayISO() });
      const draft = bankDraft();
      if (draft) {
        draft.rows.filter((r) => r.status === "new" && !r.ruleId).forEach((r) => {
          const rule = bankRuleFor(r.description);
          if (rule) { r.account = rule.account; r.ruleId = rule.id; }
        });
      }
      save();
      closeModal();
      render();
      toast("Rule saved", `Anything with “${match}” is coded to ${acct(account).code}`, "ok");
    },
    "acct-bank-rule-del": (id) => {
      const b = books();
      b.bankRules = bankRules().filter((r) => r.id !== id);
      save();
      render();
      toast("Rule removed", "The lines it already coded stay as they are.", "info");
    },
    "acct-bank-submit": () => {
      const amount = round2(Number(val("bank-amount")) || 0);
      const code = String(val("bank-account") || "4300");
      const direction = String(val("bank-direction") || "in");
      const date = val("bank-date") || todayISO();
      const shut = monthClosed(date);
      if (shut) {
        closeModal();
        return toast("That month is closed", `${monthLabel(monthKeyOf(date))} was signed ${fmtDate(String(shut.at).slice(0, 10))}. Post it in the open month, or reopen the period.`, "warn");
      }
      const target = acct(code);
      if (!amount || amount <= 0) {
        closeModal();
        return toast("Enter an amount", "A bank transaction needs a positive amount.", "warn");
      }
      if (!target || target.code === "1000") {
        closeModal();
        return toast("Choose an account", "Pick the account this transaction belongs to.", "warn");
      }
      const memo = String(val("bank-memo") || "").trim() || `${direction === "in" ? "Bank receipt" : "Bank payment"} \u2014 ${target.name}`;
      const out = direction === "out";
      const lines = out ? [{ code: target.code, dr: amount }, { code: "1000", cr: amount }] : [{ code: "1000", dr: amount }, { code: target.code, cr: amount }];
      const entry = post(`manual-bank:${uid("BT")}`, date, memo, "BANK", lines, "manual");
      if (!entry) {
        closeModal();
        return toast("Could not post", "The entry did not balance. Nothing was saved.", "warn");
      }
      syncCashEntry(entry);
      reconcile();
      save();
      closeModal();
      acctTab = "banking";
      toast("Bank transaction posted", `${entry.id} \xB7 ${memo} \xB7 ${money(amount)}`, "ok");
    },
    "acct-bank-cleared": (id) => {
      const bank = books().bank;
      if (!bank.cleared) bank.cleared = {};
      bank.cleared[id] = !bank.cleared[id];
      save();
      toast(bank.cleared[id] ? "Marked cleared" : "Marked uncleared", `${id} \xB7 bank reconciliation`, "info");
    },
    "acct-bank-statement": () => {
      const bank = books().bank;
      const bankNow = bankView();
      openModal({
        title: "Bank statement balance",
        subtitle: "What the bank says the operating account held on the statement date",
        submitLabel: "Save statement",
        action: "acct-bank-statement-submit",
        body: `<div class="grid g2">
          ${field({ label: "Statement date", id: "stmt-date", type: "date", value: bank.statementDate || todayISO() })}
          ${field({ label: "Ending balance", id: "stmt-balance", type: "number", value: Number(bank.statementBalance) || 0, step: 0.01 })}
        </div>
        <div class="note">Enter the ending balance from the bank statement. Then clear each line that appears on the statement; when cleared activity matches this number, the account is reconciled.</div>
        ${liveAcctPanel("statement", [
          { label: "Cleared so far", key: "cleared", value: money(bankNow.cleared) },
          { label: "Difference at this balance", key: "difference", value: money(round2((Number(bank.statementBalance) || 0) - bankNow.cleared)) }
        ])}`
      });
    },
    "acct-bank-statement-submit": () => {
      const bank = books().bank;
      bank.statementDate = val("stmt-date") || todayISO();
      bank.statementBalance = round2(Number(val("stmt-balance")) || 0);
      bank.manual = true;
      save();
      closeModal();
      acctTab = "banking";
      toast("Statement saved", `${fmtDate(bank.statementDate)} \xB7 ${money(bank.statementBalance)}`, "ok");
    },
    "acct-bank-finish": () => {
      const bank = bankView();
      if (Math.abs(bank.difference) >= 0.01) {
        return toast("Not reconciled yet", `${money(bank.difference)} is still outstanding. Clear the missing lines or correct the statement balance.`, "warn");
      }
      bank.bank.lastReconciledAt = (/* @__PURE__ */ new Date()).toISOString();
      bank.bank.lastStatementBalance = bank.statement;
      save();
      acctTab = "banking";
      toast("Bank reconciled", `${fmtDate(bank.bank.statementDate)} \xB7 ${money(bank.statement)} \xB7 cleared`, "ok");
    },
    "acct-statement-pick": (key) => {
      const b = books();
      b.statementCustomer = String(key || "");
      save();
      render();
    },
    "acct-statement-period": (period) => {
      const b = books();
      b.statementPeriod = String(period || "year");
      save();
      render();
    },
    "acct-statement-pdf": () => {
      const picked = statementPick();
      if (!picked) return toast("No statements yet", "Bill a job and the statement builds itself.", "warn");
      const led = statementLedger(picked.key);
      try {
        const name = saveStatementPdf(statementPdfData(led));
        toast("Statement downloaded", `${picked.name} \xB7 ${money(led.closing)} \xB7 ${name}`, "ok");
      } catch (err) {
        toast("The statement could not be built", String(err && err.message ? err.message : err), "warn");
      }
    },
    "acct-statement-csv": () => {
      const picked = statementPick();
      if (!picked) return toast("No statements yet", "Bill a job and the statement builds itself.", "warn");
      const led = statementLedger(picked.key);
      const clean = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const rows = ["Date,Reference,Detail,Billed,Paid,Balance"];
      if (Math.abs(led.opening) > 5e-3) rows.push(`${clean("")},${clean("")},${clean("Balance brought forward")},,,${led.opening.toFixed(2)}`);
      led.lines.forEach((l) => rows.push(`${clean(l.date)},${clean(l.ref)},${clean(l.desc)},${l.debit ? l.debit.toFixed(2) : ""},${l.credit ? l.credit.toFixed(2) : ""},${l.balance.toFixed(2)}`));
      rows.push(`${clean("")},${clean("")},${clean("Balance due")},${led.billed.toFixed(2)},${led.paid.toFixed(2)},${led.closing.toFixed(2)}`);
      download(`Statement-${picked.key}-${todayISO()}.csv`, rows.join("\n"), "text/csv");
      toast("Spreadsheet downloaded", `${picked.name} \xB7 ${led.lines.length} line${led.lines.length === 1 ? "" : "s"}`, "ok");
    },
    "acct-statement-sent": () => {
      const picked = statementPick();
      if (!picked) return;
      const b = books();
      b.statementSent = b.statementSent || {};
      b.statementSent[picked.key] = { at: todayISO(), period: statementPeriod(), to: picked.email || "" };
      save();
      render();
      toast("Marked as sent", `${picked.name} \xB7 ${fmtDate(todayISO())} \xB7 ${picked.email || "no email on file"}`, "ok");
    },
    "acct-statement-email": () => {
      const picked = statementPick();
      if (!picked) return toast("No statements yet", "Bill a job and the statement builds itself.", "warn");
      const led = statementLedger(picked.key);
      const sent = (books().statementSent || {})[picked.key];
      openModal({
        title: `Email the statement \xB7 ${picked.name}`,
        subtitle: `${money(led.closing)} owing \xB7 ${led.range.label}`,
        submitLabel: "Send the statement",
        action: "acct-statement-email-submit",
        body: `${field({ label: "Send to", id: "statement-email", type: "email", value: picked.email || "", placeholder: "customer@example.com", hint: "The customer's address is filled in when it is on file. Change it here for this send only." })}
          <div class="note">The statement is attached as a PDF: the balance brought forward, every invoice and every payment in the period, and how old what is still owed is. ${sent ? `The last statement went out ${fmtDate(sent.at)}.` : "Nothing has been sent to this customer yet."}</div>`
      });
    },
    "acct-statement-email-submit": async () => {
      const picked = statementPick();
      if (!picked) return;
      const to = String(val("statement-email") || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast("Check the address", "That does not look like an email address.", "warn");
      const led = statementLedger(picked.key);
      const data = statementPdfData(led);
      let sent = null;
      try {
        sent = await deliverEmail({
          to,
          subject: `Your statement of account \u2014 ${money(led.closing)} owing`,
          text: statementEmailText(led),
          attachments: [pdfEmailAttachment(statementPdfName(data), buildStatementPdf(data))]
        });
      } catch (err) {
        sent = { ok: false, reason: String(err && err.message ? err.message : err) };
      }
      const status = await mailStatus();
      const captured = Boolean(sent && sent.ok) && Boolean(status && status.mode === "postbox");
      const b = books();
      if (sent && sent.ok) {
        b.statementSent = b.statementSent || {};
        b.statementSent[picked.key] = { at: todayISO(), period: statementPeriod(), to, simulated: captured };
      }
      exportLog({ what: `Statement \xB7 ${picked.name}`, to, ok: Boolean(sent && sent.ok), mode: captured ? "postbox" : sent && sent.ok ? "sent" : "failed" });
      save();
      closeModal();
      if (sent && sent.ok) {
        if (captured) toast("Email is in test mode", `No mail key is set, so the statement was captured for ${to} instead of delivered. The PDF still downloads from this card.`, "warn");
        else toast("Statement emailed", `${picked.name} \xB7 ${money(led.closing)} owing \xB7 ${to}`, "ok");
      } else {
        toast("The statement could not be emailed", `${to} \xB7 ${emailReason(sent && sent.reason)}`, "bad");
      }
      render();
    },
    "acct-t5018-year": (year) => {
      const b = books();
      b.t5018Year = String(year || "");
      save();
      render();
    },
    "acct-t5018-slip": (id) => {
      const year = t5018Year();
      const row = t5018Rows(year).find((r) => String(r.id) === String(id));
      if (!row) return toast("Slip not found", "That subcontractor has no payments in this year.", "warn");
      openModal({
        title: `T5018 slip \xB7 ${row.name}`,
        subtitle: `${year} \xB7 Box 22 ${money(row.paid)}${row.gst > 0 ? ` (${money(row.gst)} GST recorded)` : " · recorded payouts"}`,
        submitLabel: "Close",
        action: "t5018-close",
        body: `<pre class="t5018-slip" style="white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:12.5px;line-height:1.5;margin:0">${esc(t5018SlipText(row, year))}</pre>
          <div class="btn-row mt12"><button class="btn sm ghost" type="button" data-action="acct-t5018-download" data-id="${esc(row.id)}">${icon("download")}Download this slip</button></div>`
      });
    },
    "acct-t5018-download": (id) => {
      const year = t5018Year();
      const row = t5018Rows(year).find((r) => String(r.id) === String(id));
      if (!row) return;
      download(`T5018-${year}-${row.id}.txt`, t5018SlipText(row, year));
      toast("Slip downloaded", `${row.name} \xB7 ${money(row.paid)} \xB7 ${year}`, "ok");
    },
    "acct-t5018-csv": () => {
      const year = t5018Year();
      const rows = t5018Rows(year);
      if (!rows.length) return toast("Nothing to file", `No subcontractor payments were recorded in ${year}.`, "warn");
      const csvClean = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const csv = ["Contractor,Business number,Year,Box 22 payments,Payments excluding GST,GST recorded,Holdback still held,Jobs", ...rows.map((r) => `${csvClean(r.name)},${csvClean(r.bn)},${csvClean(year)},${r.paid.toFixed(2)},${r.paidExGst.toFixed(2)},${r.gst.toFixed(2)},${(Number(r.holdbackHeld) || 0).toFixed(2)},${r.jobs}`)].join("\n");
      download(`T5018-${year}.csv`, csv, "text/csv");
      toast("Spreadsheet downloaded", `${rows.length} slip${rows.length === 1 ? "" : "s"} \xB7 ${year}`, "ok");
    },
    "acct-t5018-bn": (id) => {
      const s2 = get();
      const c = (s2.roofing?.contractors || []).find((x) => String(x.id) === String(id));
      if (!c) return toast("Contractor not found", "That partner is not on the roster.", "warn");
      books().t5018Editing = String(id);
      openModal({
        title: `Business number \xB7 ${c.company || c.name || id}`,
        subtitle: "It prints on the T5018 slip and is what the CRA matches",
        submitLabel: "Save the number",
        action: "acct-t5018-bn-save",
        body: `${field({ label: "Business number (BN)", id: "t5018-bn", value: c.bn || c.gstNo || "", placeholder: "123456789RT0001", hint: "Nine digits, then RT and four digits. Leave it blank if they have not given it to you yet." })}
          <div class="note mt10">A slip without the subcontractor's business number is still filed, but the CRA cannot match it to their account. Ask for it when you take them on.</div>`
      });
    },
    "acct-t5018-bn-save": () => {
      const s2 = get();
      const id = String(books().t5018Editing || "");
      const c = (s2.roofing?.contractors || []).find((x) => String(x.id) === id);
      if (!c) return toast("Contractor not found", "That partner is not on the roster.", "warn");
      const bn = String(val("t5018-bn") || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 15);
      c.bn = bn;
      delete books().t5018Editing;
      save();
      closeModal();
      render();
      toast(bn ? "Business number saved" : "Number cleared", bn ? `${c.company || c.name || id} \xB7 ${bn}` : "The slip will print without it.", bn ? "ok" : "warn");
    },
    "t5018-close": () => closeModal(),
    "acct-claim-open": (id) => {
      const pb = progressBilling();
      const jobs = pb.rows.filter((r) => r.balance > 0.5);
      if (!jobs.length) return toast("Nothing left to bill", "Every contract on the books is fully billed. An approved change order on a job opens it up again.", "warn");
      const pick = jobs.find((r) => r.w.id === id) || jobs[0];
      const suggest = Math.max(5, Math.min(100, Math.ceil((pick.pct + 5) / 5) * 5));
      const firstAmount = Math.min(pick.balance, Math.max(0, round2(pick.revised * suggest / 100 - pick.billed)));
      openModal({
        title: "Bill a progress claim",
        subtitle: `${pick.w.id} \xB7 ${pick.w.address || ""} \xB7 ${money(pick.balance)} still to bill`,
        submitLabel: "Raise the claim",
        action: "acct-claim-submit",
        body: `
          ${field({ label: "Job", id: "claim-job", type: "select", options: jobs.map((r) => ({ value: r.w.id, label: `${r.w.id} \xB7 ${r.w.address || "job"} \xB7 ${money(r.balance)} to bill`, selected: r.w.id === pick.w.id })) })}
          ${field({ label: "How much of the contract is done", id: "claim-pct", type: "number", value: suggest, hint: `Billed so far is ${pc(pick.pct)}. The claim bills the gap up to this percentage.` })}
          ${field({ label: "Or bill this amount instead", id: "claim-amount", type: "number", value: 0, hint: "Leave it at 0 to bill by percentage" })}
          ${field({ label: "Issue date", id: "claim-date", type: "date", value: todayISO() })}
          <div class="note mt10">Retainage is 10% of the claim. The customer is billed the full amount and withholds that 10% until the holdback register releases it, 60 days after the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete.</div>
          ${liveAcctPanel("claim", [
            { label: "Job balance", key: "balance", value: money(pick.balance) },
            { label: "This claim", key: "claim", value: money(firstAmount) },
            { label: "Retainage held", key: "retainage", value: money(round2(firstAmount * HOLDBACK_RATE)) }
          ])}
        `
      });
    },
    "acct-claim-submit": () => {
      const s2 = get();
      const pb = progressBilling();
      const jobId = val("claim-job");
      const row = pb.rows.find((r) => r.w.id === jobId);
      if (!row) return toast("Pick a job", "That job is not on the billing list any more.", "warn");
      const pct = Math.max(0, Math.min(100, Number(val("claim-pct")) || 0));
      const typed = round2(Number(val("claim-amount")) || 0);
      let amount = typed > 0 ? typed : round2((row.revised * pct) / 100 - row.billed);
      if (amount <= 0) {
        return toast("Nothing to bill", pct > 0 ? `The job is already billed to ${pc(row.pct)} of the contract.` : "Enter a percentage or an amount.", "warn");
      }
      if (amount > row.balance + 5e-3) {
        toast("That is more than is left", `Only ${money(row.balance)} is still unbilled on ${row.w.id}. The claim was cut to the balance.`, "warn");
        amount = row.balance;
      }
      const issued = String(val("claim-date") || todayISO()).slice(0, 10);
      const no = row.claims.length + 1;
      const gst = gstOf(amount);
      const inv = {
        id: `INV-${issued.slice(0, 4)}-${row.w.id.replace(/\D/g, "")}-C${no}`,
        woId: row.w.id,
        customer: row.w.customer,
        address: row.w.address,
        city: row.w.city,
        description: `Progress claim ${no} \u2014 ${pc(pct)} complete`,
        amount,
        gst,
        total: round2(amount + gst),
        issued,
        due: addDays(issued, 28),
        status: "unpaid",
        createdBy: currentPersona().name || "Office",
        progress: true,
        claimNo: no,
        pctComplete: pct,
        retainage: round2(amount * HOLDBACK_RATE),
        retainageRate: HOLDBACK_RATE,
        procurement: 0,
        officeFee: 0
      };
      s2.invoices = Array.isArray(s2.invoices) ? s2.invoices : [];
      s2.invoices.unshift(inv);
      save();
      closeModal();
      reconcile();
      addAudit({ action: "Progress claim raised", subject: `${row.w.id} \xB7 ${inv.id}`, outcome: `${money(amount)} at ${pc(pct)} complete \xB7 retainage ${money(inv.retainage)} \xB7 ${money(row.balance - amount)} still to bill` });
      addAlert({ tone: "viking", title: "Progress claim raised", body: `${inv.id} \xB7 ${row.w.id} \xB7 ${money(inv.total)} including GST \xB7 ${pc(pct)} complete.`, icon: "bill", link: "#/accounting" });
      toast("Claim raised", `${inv.id} bills ${money(amount)} plus GST on ${row.w.id}. Retainage ${money(inv.retainage)} stays held.`, "ok");
      return inv;
    },
    "acct-close-open": (id) => {
      const months = closeMonths().filter((m) => !m.close);
      if (!months.length) return toast("Every month is closed", "There is no open month left to close.", "info");
      const pick = id || months[0].key;
      const checks = closeChecks();
      openModal({
        title: "Close a month",
        subtitle: "Record the balances, lock manual postings and keep the checklist",
        submitLabel: "Close the month",
        action: "acct-close-submit",
        body: `<div class="grid g2">
          ${field({ label: "Month", id: "close-month", type: "select", options: months.map((m) => ({ value: m.key, label: m.label, selected: m.key === pick })) })}
          ${field({ label: "Note", id: "close-note", placeholder: "Optional: what was reviewed" })}
        </div>
        <div class="note">${checks.map((c) => `${c.ok ? "OK" : "Check"} \u2014 ${esc(c.label)}: ${esc(c.note)}`).join("<br>")}</div>
        <div class="tiny dim mt8">Closing records the month's revenue, cost, net and cash and stops manual journal and bank entries being dated inside it. Automatic postings from jobs and invoices still rebuild; anything that lands after the close is flagged as late.</div>
        <div class="note">${autoBooks().on ? `When this month is closed the books are emailed straight to ${esc(autoBooks().to || "the saved accountant address")}.` : "The books are not emailed when a month closes. Use Accountant email to turn that on."}</div>`
      });
    },
    "acct-close-submit": () => {
      const key = String(val("close-month") || "");
      if (!/^\d{4}-\d{2}$/.test(key)) {
        closeModal();
        return toast("Choose a month", "Pick the month to close.", "warn");
      }
      const record = closeMonthRecord(key);
      closeModal();
      if (!record) return toast("Already closed", `${monthLabel(key)} is already closed.`, "warn");
      acctTab = "close";
      sendBooksOnClose(key);
      toast("Month closed", `${monthLabel(key)} \xB7 revenue ${money(record.revenue)} \xB7 cash ${money(record.cash)}`, "ok");
    },
    "acct-close-auto": () => {
      const cfg = autoBooks();
      openModal({
        title: "Books to the accountant",
        subtitle: "Send the accounting package the moment a month is closed",
        submitLabel: "Save",
        action: "acct-close-auto-submit",
        body: `<div class="grid g2">
          ${field({ label: "Send on close", id: "auto-on", type: "select", options: [
          { value: "on", label: "Yes - email the books when a month closes", selected: cfg.on },
          { value: "off", label: "No - only when I ask", selected: !cfg.on }
        ] })}
          ${field({ label: "Accountant email", id: "auto-to", type: "email", value: cfg.to, placeholder: "accountant@example.com" })}
        </div>
        <div class="note">The message carries the accounting PDF - profit and loss, balance sheet, trial balance, GST, job margins and holdbacks - and repeats revenue, net, cash and GST so it can be read on a phone. Each closed month records whether its package went, in the Books column of the month-end table, and it can be sent again from that column or from the alert without reopening the month.</div>`
      });
    },
    "acct-close-auto-submit": () => {
      const b = books();
      const on = String(val("auto-on") || "") === "on";
      const to = String(val("auto-to") || "").trim();
      if (on && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast("Check the address", "Add the accountant's email, or switch the send off.", "warn");
      b.autoBooks = { on, to: to || String((b.autoBooks && b.autoBooks.to) || "") };
      if (b.autoBooks.to) b.exportEmail = b.autoBooks.to;
      save();
      closeModal();
      acctTab = "close";
      if (on) toast("Books will send on close", `Every month close emails ${b.autoBooks.to}.`, "ok");
      else toast("Auto-send off", "You can still email the books by hand from Export & email.", "info");
      render();
    },
    "acct-close-reopen": (id) => {
      const b = books();
      if (!id || !b.closes || !b.closes[id]) return toast("Not a closed month", "That month is not closed.", "warn");
      delete b.closes[id];
      save();
      acctTab = "close";
      toast("Month reopened", `${monthLabel(id)} is open for postings again.`, "ok");
    },
    /* Sending a month's package again after a failure used to mean reopening
       the month, which unlocked its postings for no reason. This repeats the
       same export on the closed month and leaves the close untouched. */
    "acct-books-resend": async (id) => {
      const key = String(id || "");
      if (!/^\d{4}-\d{2}$/.test(key) || !(books().closes || {})[key] || !books().closes[key]) return toast("Not a closed month", "Only a closed month has a package to send again.", "warn");
      const to = autoBooks().to || String(books().exportEmail || "");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
        toast("No accountant address", "Save the accountant email and this button sends the package.", "warn");
        handlers["acct-close-auto"]();
        return;
      }
      closeModal();
      toastProgress("Sending the books", `${monthLabel(key)} to ${to}`);
      let out = null;
      try {
        out = await booksSendForMonth(key);
      } catch (err) {
        out = { ok: false, reason: String(err && err.message ? err.message : "network"), to };
      }
      acctTab = "close";
      if (out && out.ok) {
        booksSendClear(key);
        if (out.captured) toast("Books captured for the accountant", `No mail key is set, so the ${monthLabel(key)} package was captured for ${out.to}.`, "warn");
        else toast("Books sent to the accountant", `${monthLabel(key)} to ${out.to}`, "ok");
      } else {
        booksSendAlert(key, out && out.reason);
        toast("The books still did not send", `${monthLabel(key)}: ${emailReason(out && out.reason)}`, "bad");
      }
    },
    "acct-account-open": () => {
      openModal({
        title: "Add an account",
        subtitle: "A new line in the chart of accounts",
        submitLabel: "Add to the chart",
        action: "acct-account-submit",
        body: `<div class="grid g2">
          ${field({ label: "Account code", id: "acct-code", placeholder: "e.g. 6110", hint: "Four digits, not already in use" })}
          ${field({ label: "Account type", id: "acct-type", type: "select", options: [
          { value: "expense", label: "Expense" },
          { value: "cogs", label: "Cost of sales" },
          { value: "revenue", label: "Revenue" },
          { value: "asset", label: "Asset" },
          { value: "liability", label: "Liability" },
          { value: "equity", label: "Equity" }
        ] })}
        </div>
        ${field({ label: "Account name", id: "acct-name", placeholder: "e.g. Safety training & certification" })}
        <div class="note">The account is available immediately in manual journal entries and budgets, and it appears in the trial balance, P&amp;L and balance sheet once it has activity.</div>`
      });
    },
    "acct-account-submit": () => {
      const b = books();
      const code = String(val("acct-code") || "").trim();
      const name = String(val("acct-name") || "").trim();
      const type = String(val("acct-type") || "expense");
      if (!/^\d{4,5}$/.test(code)) {
        closeModal();
        return toast("Check the code", "Use four or five digits, for example 6110.", "warn");
      }
      if (name.length < 2) {
        closeModal();
        return toast("Name the account", "Give the account a clear name.", "warn");
      }
      if (accountList().some((a) => a.code === code)) {
        closeModal();
        return toast("Code already used", `${code} is already in the chart.`, "warn");
      }
      b.customAccounts.push({ code, name, type, custom: true, createdAt: (/* @__PURE__ */ new Date()).toISOString() });
      save();
      closeModal();
      acctTab = "chart";
      toast("Account added", `${code} \xB7 ${name} \xB7 ${TYPE_LABEL[type] || type}`, "ok");
    },
    "acct-journal-open": () => {
      const options2 = accountList().map((a) => ({ value: a.code, label: `${a.code} \xB7 ${a.name}` }));
      const line2 = (n4) => `<div class="grid g3">
      ${field({ label: `Line ${n4} account`, id: `je-account-${n4}`, type: "select", options: [{ value: "", label: "\u2014 no line \u2014" }, ...options2], required: false })}
      ${field({ label: "Debit", id: `je-dr-${n4}`, type: "number", value: 0, min: 0, step: 0.01 })}
      ${field({ label: "Credit", id: `je-cr-${n4}`, type: "number", value: 0, min: 0, step: 0.01 })}
    </div>`;
      openModal({
        title: "New journal entry",
        subtitle: "A manual double-entry posting",
        submitLabel: "Post the entry",
        action: "acct-journal-submit",
        wide: true,
        body: `<div class="grid g2">
          ${field({ label: "Date", id: "je-date", type: "date", value: todayISO() })}
          ${field({ label: "Memo", id: "je-memo", placeholder: "Why this entry is being posted" })}
        </div>
        <div class="tiny dim mt12 mb4">Debits must equal credits. Leave a line blank if it is not needed.</div>
        ${line2(1)}${line2(2)}${line2(3)}${line2(4)}
        <div class="note">This posts directly to the general journal as a manual entry. It is not tied to an invoice or a bank feed, so use it for adjustments, opening balances, corrections and accountant entries.</div>
        ${liveAcctPanel("journal", [
          { label: "Debits", key: "dr", value: money(0) },
          { label: "Credits", key: "cr", value: money(0) },
          { label: "Difference", key: "diff", value: "Balanced" }
        ])}`
      });
    },
    "acct-journal-submit": () => {
      const date = val("je-date") || todayISO();
      const shut = monthClosed(date);
      if (shut) {
        closeModal();
        return toast("That month is closed", `${monthLabel(monthKeyOf(date))} was signed ${fmtDate(String(shut.at).slice(0, 10))}. Post it in the open month, or reopen the period.`, "warn");
      }
      const memo = String(val("je-memo") || "").trim();
      if (memo.length < 3) return toast("Add a memo", "Say why this entry is being posted.", "warn");
      const lines = [];
      for (let n4 = 1; n4 <= 4; n4 += 1) {
        const code = String(val(`je-account-${n4}`) || "");
        const dr2 = round2(Number(val(`je-dr-${n4}`)) || 0);
        const cr2 = round2(Number(val(`je-cr-${n4}`)) || 0);
        if (!code && !dr2 && !cr2) continue;
        if (!code) return toast("Choose an account", `Line ${n4} has an amount but no account.`, "warn");
        if (dr2 && cr2) return toast("One side per line", `Line ${n4} has both a debit and a credit.`, "warn");
        if (dr2 || cr2) lines.push({ code, dr: dr2, cr: cr2 });
      }
      if (lines.length < 2) return toast("Two lines needed", "A journal entry needs at least one debit and one credit.", "warn");
      const dr = round2(lines.reduce((n4, l) => n4 + l.dr, 0));
      const cr = round2(lines.reduce((n4, l) => n4 + l.cr, 0));
      if (Math.abs(dr - cr) >= 0.01) return toast("Not balanced", `Debits ${money(dr)} do not equal credits ${money(cr)}.`, "warn");
      const entry = post(`manual:${uid("MJE")}`, date, memo, "MANUAL", lines, "manual");
      if (!entry) return toast("Could not post", "The entry did not balance. Nothing was saved.", "warn");
      syncCashEntry(entry);
      reconcile();
      save();
      closeModal();
      acctTab = "journal";
      toast("Journal entry posted", `${entry.id} \xB7 ${money(entry.total)} \xB7 ${lines.length} lines`, "ok");
    },
    "acct-journal-reverse": (id) => {
      const e = books().journal.find((x) => x.id === id);
      if (!e) return;
      if (e.source !== "manual") {
        return toast("Automatic entry", "Reverse this from the document that created it, not from the general journal.", "warn");
      }
      if (books().journal.some((x) => x.key === `manual-rev:${e.id}`)) {
        return toast("Already reversed", `${e.id} has a reversing entry.`, "info");
      }
      const reversed = post(`manual-rev:${e.id}`, todayISO(), `Reversal of ${e.id} \u2014 ${e.memo}`, e.id, e.lines.map((l) => ({ code: l.code, dr: l.cr, cr: l.dr })), "manual-reversal");
      if (!reversed) return toast("Could not reverse", "The original entry could not be read.", "warn");
      syncCashEntry(reversed);
      reconcile();
      save();
      acctTab = "journal";
      toast("Reversing entry posted", `${reversed.id} reverses ${e.id}`, "ok");
    },
    "acct-budget-open": (id) => {
      const a = acct(id);
      if (!a) return;
      const actual = monthActualFor(a.code, monthKeyNow());
      const budget = round2(Number(books().budgets[a.code]) || 0);
      const variance = round2(actual - budget);
      openModal({
        title: `Budget \u2014 ${a.name}`,
        subtitle: `${a.code} \xB7 monthly target for ${monthLabel(monthKeyNow())}`,
        submitLabel: "Save budget",
        action: "acct-budget-submit",
        body: `${field({ label: "Monthly budget", id: "budget-amount", type: "number", value: Number(books().budgets[a.code]) || 0, min: 0, step: 0.01 })}
        <input type="hidden" id="budget-code" value="${esc(a.code)}">
        <div class="note">Actuals are read from the journal for the current month. Set the amount to zero to clear the target.</div>
        ${liveAcctPanel("budget", [
          { label: "Actual this month", key: "actual", value: money(actual) },
          { label: "Budget", key: "budget", value: money(budget) },
          { label: "Variance", key: "variance", value: budget ? `${variance >= 0 ? "+" : ""}${money(variance)}` : "\u2014" }
        ])}`
      });
    },
    "acct-budget-submit": () => {
      const b = books();
      const code = String(val("budget-code") || "");
      if (!acct(code)) {
        closeModal();
        return toast("Account not found", "Pick an account from the chart.", "warn");
      }
      b.budgets[code] = round2(Math.max(0, Number(val("budget-amount")) || 0));
      save();
      closeModal();
      acctTab = "budgets";
      toast("Budget saved", `${code} \xB7 ${money(b.budgets[code])} a month`, "ok");
    },
    "acct-sheet": (id) => {
      sheetPick = id || "trade-summary";
      acctTab = "sheets";
    },
    "acct-sheet-dl": (id) => {
      const sheet = sheetSet().find((x) => x.id === id) || sheetSet()[0];
      download(sheetName(sheet), sheetCsv(sheet), "text/csv");
      toast("Spreadsheet downloaded", `${sheet.title} \xB7 CSV`, "ok");
    },
    "acct-sheet-all": () => {
      const set = sheetSet();
      download(`tiger-striped-workpapers-${todayISO()}.csv`, workbookCsv(set), "text/csv");
      toast("Workbook downloaded", `${set.length} sheets in one file`, "ok");
    },
    "acct-tool-delivery-filter": () => {
      let from = val("td-payout-from");
      let to = val("td-payout-to");
      if (from && to && from > to) {
        const swap = from;
        from = to;
        to = swap;
      }
      acctTdFrom = from;
      acctTdTo = to;
      acctTdDriver = val("td-payout-driver");
      acctTab = "tool-delivery";
      const rep = toolDeliveryReport();
      render();
      toast("Payout filters applied", `${rep.filterLabel} \xB7 ${rep.all.length} payout${rep.all.length === 1 ? "" : "s"} \xB7 ${money(rep.grandTotal)}`, "ok");
    },
    "acct-tool-delivery-clear": () => {
      acctTdFrom = "";
      acctTdTo = "";
      acctTdDriver = "";
      acctTab = "tool-delivery";
      render();
      toast("Payout filters cleared", "Showing every payout date and every driver.", "ok");
    },
    "acct-tool-delivery-csv": () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      const rep = toolDeliveryReport();
      const cell = (v) => {
        let text = v === undefined || v === null ? "" : String(v);
        if (/^[=+@]/.test(text) || /^-(?![\d.,])/.test(text)) text = `'${text}`;
        return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
      };
      const amount = (v) => (Number(v) || 0).toFixed(2);
      const lines = [
        ["Tiger Striped", "Tool Delivery driver payouts"],
        ["Payout dates", rep.range.label],
        ["Driver filter", rep.driverLabel],
        ["From", rep.range.from || "Start of book"],
        ["To", rep.range.to || todayISO()],
        ["Printed", todayISO()],
        [],
        ["Type", "Date paid", "Tool Delivery job", "Pickup", "Drop-off job", "Work order", "Work order status", "Customer", "Driver", "Driver company", "Driver ID", "Amount paid", "Customer total", "Tiger fee"]
      ];
      rep.all.forEach((r) => lines.push([
        r.manual ? "Manual" : "Completion",
        r.paidAt ? String(r.paidAt).slice(0, 10) : "",
        r.id,
        r.pickup,
        r.job,
        r.woId || "",
        r.woStatus || "",
        r.customer,
        r.driver,
        r.driverCompany,
        r.driverId,
        amount(r.amount),
        amount(r.customerTotal),
        amount(r.tigerFee)
      ]));
      lines.push([], ["Driver totals"], ["Driver", "Payouts", "Paid on completion", "Paid manually", "Total paid"]);
      rep.drivers.forEach((d) => lines.push([d.driver, d.count, amount(d.completion), amount(d.manual), amount(d.total)]));
      lines.push([], ["Totals"], ["Paid on completion", amount(rep.total)], ["Paid manually", amount(rep.manualTotal)], ["Total payouts", amount(rep.grandTotal)]);
      const driverSlug = rep.driverActive ? String(rep.driverLabel || "driver").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "driver" : "";
      const slug = rep.range.active ? `${rep.range.from || "start"}-to-${rep.range.to || todayISO()}` : todayISO();
      download(`Tiger-Striped-tool-delivery-payouts-${driverSlug ? `${driverSlug}-` : ""}${slug}.csv`, `\uFEFF${lines.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`, "text/csv");
      toast("Tool delivery payouts saved", `${rep.filterLabel} \xB7 ${rep.all.length} payout${rep.all.length === 1 ? "" : "s"} \xB7 ${money(rep.grandTotal)}`, "ok");
    },
    "acct-tool-delivery-pdf": () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      try {
        const rep = toolDeliveryReport();
        const name = saveAccountingPdf(booksPdfData(), accountingPdfName(new Date(), rep));
        exportLog({ what: "Accounting PDF \xB7 Tool Delivery payouts", to: "this device", ok: true, mode: "download" });
        save();
        toast("Accounting PDF saved", `Tool Delivery payouts \xB7 ${rep.filterLabel} \xB7 ${name}`, "ok");
      } catch (err) {
        toast("The statement could not be built", String(err && err.message ? err.message : err), "bad");
      }
    },
    "acct-export-pdf": () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      try {
        const name = saveAccountingPdf(booksPdfData());
        exportLog({ what: "Accounting PDF", to: "this device", ok: true, mode: "download" });
        save();
        toast("Accounting PDF saved", name, "ok");
      } catch (err) {
        toast("The statement could not be built", String(err && err.message ? err.message : err), "bad");
      }
    },
    "acct-export-csv": () => {
      const set = sheetSet();
      download(`Tiger-Striped-Workbook-${todayISO()}.csv`, workbookCsv(set), "text/csv");
      exportLog({ what: "Workbook CSV", to: "this device", ok: true, mode: "download" });
      save();
      toast("Workbook saved", `${set.length} sheets in one CSV`, "ok");
    },
    "acct-export-json": () => {
      const b = books();
      const payload = {
        app: "Tiger Striped",
        kind: "books-backup",
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        books: b,
        invoices: get().invoices || []
      };
      download(`Tiger-Striped-Books-${todayISO()}.json`, JSON.stringify(payload, null, 2), "application/json");
      exportLog({ what: "Backup file", to: "this device", ok: true, mode: "download" });
      save();
      toast("Backup saved", `${b.journal.length} journal entries \xB7 ${payload.invoices.length} invoices`, "ok");
    },
    "acct-export-accounting": async () => {
      if (get().role !== "admin") return toast("Administrator only", "The books are closed to this role.", "warn");
      const system = String(val("acct-export-system") || acctExportPick.system || "quickbooks").toLowerCase() === "xero" ? "xero" : "quickbooks";
      acctExportPick.system = system;
      const from = String(val("acct-export-from") || acctExportPick.from || "");
      const to = String(val("acct-export-to") || acctExportPick.to || "");
      acctExportPick.from = from;
      acctExportPick.to = to;
      if (from && to && from > to) return toast("Check the dates", "The start date must be on or before the end date.", "warn");
      const query = new URLSearchParams({ system });
      if (from) query.set("from", from);
      if (to) query.set("to", to);
      const label = system === "xero" ? "Xero" : "QuickBooks Online";
      let named = `tiger-striped-${system}-${todayISO()}.zip`;
      let counts = null;
      try {
        const res = await fetch(`/api/export/accounting?${query.toString()}`, { credentials: "same-origin", cache: "no-store" });
        if (res.status !== 200) {
          const why = await res.json().catch(() => ({}));
          return toast("The export did not come down", why.error || `The office answered ${res.status}.`, "warn");
        }
        const drop = res.headers.get("content-disposition") || "";
        named = (drop.match(/filename="([^"]+)"/) || [])[1] || named;
        try { counts = JSON.parse(res.headers.get("x-tiger-counts") || "null"); } catch { counts = null; }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = named;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } catch (err) {
        return toast("The export did not come down", "The office could not be reached. Try again when you are online.", "warn");
      }
      exportLog({ what: `Accounting export (${label})`, to: named, ok: true, mode: "download" });
      save();
      const bits = counts ? `${counts.invoices} invoices \xB7 ${counts.payments} payments \xB7 ${counts.payroll} payroll lines` : "invoices, payments and payroll in one zip";
      toast(`${label} export downloaded`, bits, "ok");
    },
    "acct-export-email": () => {
      const b = books();
      openModal({
        title: "Email the books",
        subtitle: "The accounting PDF, attached to a short message",
        submitLabel: "Send the books",
        action: "acct-export-email-submit",
        body: `${field({ label: "Send to", id: "export-email", type: "email", value: b.exportEmail || "", placeholder: "bookkeeper@example.com", hint: "The address is saved after the first send, so next time it is one click." })}
          <div class="note">The PDF leaves with profit and loss, the balance sheet, the trial balance, GST, job margins and holdbacks. The message repeats revenue, net, cash and GST so it can be read without opening the file.</div>`
      });
    },
    "acct-export-email-submit": async () => {
      const to = String(val("export-email") || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast("Check the address", "That does not look like an email address.", "warn");
      const b = books();
      const data = booksPdfData();
      b.exportEmail = to;
      let sent = null;
      try {
        sent = await deliverEmail({
          to,
          subject: `Tiger Striped books \u2014 ${todayLabel2()}`,
          text: booksEmailText(data),
          attachments: [pdfEmailAttachment(accountingPdfName(), buildAccountingPdfString(data))]
        });
      } catch (err) {
        sent = { ok: false, reason: String(err && err.message ? err.message : err) };
      }
      const status = await mailStatus();
      const captured = Boolean(sent && sent.ok) && Boolean(status && status.mode === "postbox");
      exportLog({ what: "Accounting PDF", to, ok: Boolean(sent && sent.ok), mode: captured ? "postbox" : sent && sent.ok ? "sent" : "failed" });
      save();
      closeModal();
      if (sent && sent.ok) {
        if (captured) toast("Email is in test mode", `No mail key is set, so the PDF was captured for ${to} instead of delivered. The download buttons always work.`, "warn");
        else toast("Books emailed", `${to} \xB7 net ${money(data.pl.net)}`, "ok");
      } else {
        toast("The books could not be emailed", `${to} \xB7 ${emailReason(sent && sent.reason)}`, "bad");
      }
      render();
    },
    "acct-export-bulk": () => {
      const list = booksEmailCustomers();
      if (!list.length) return toast("No one to email", "Every customer who owes money is missing an email address, or everyone is paid up.", "warn");
      const total = round2(list.reduce((n4, c) => n4 + c.balance, 0));
      openModal({
        title: `Email ${list.length} statement${list.length === 1 ? "" : "s"}`,
        subtitle: `${money(total)} owing across ${list.length} customer${list.length === 1 ? "" : "s"}`,
        submitLabel: `Send ${list.length} statement${list.length === 1 ? "" : "s"}`,
        action: "acct-export-bulk-submit",
        body: `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Customer</th><th>Email</th><th class="r">Owing</th></tr></thead><tbody>
          ${list.map((c) => `<tr><td>${esc(c.name)}</td><td class="small">${esc(c.email)}</td><td class="r num">${money(c.balance)}</td></tr>`).join("")}
        </tbody></table></div>
        <div class="note mt10">Each customer receives only their own statement, built from their own invoices and payments for ${esc(statementRange().label.toLowerCase())}. The send is recorded against each account, so the statements tab shows it.</div>`
      });
    },
    "acct-export-bulk-submit": async () => {
      const list = booksEmailCustomers();
      closeModal();
      if (!list.length) return toast("No one to email", "There is no customer with an address and a balance.", "warn");
      const b = books();
      b.statementSent = b.statementSent || {};
      const status = await mailStatus();
      const captured = Boolean(status && status.mode === "postbox");
      const total = round2(list.reduce((n4, c) => n4 + c.balance, 0));
      const progress = toastProgress("Emailing statements", `0 of ${list.length}`);
      const failed = [];
      let sent = 0;
      for (let i = 0; i < list.length; i += 1) {
        const c = list[i];
        const led = statementLedger(c.key);
        const data = statementPdfData(led);
        let out = null;
        try {
          out = await deliverEmail({
            to: c.email,
            subject: `Your statement of account \u2014 ${money(led.closing)} owing`,
            text: statementEmailText(led),
            attachments: [pdfEmailAttachment(statementPdfName(data), buildStatementPdf(data))]
          });
        } catch (err) {
          out = { ok: false, reason: String(err && err.message ? err.message : err) };
        }
        if (out && out.ok) {
          sent += 1;
          b.statementSent[c.key] = { at: todayISO(), period: statementPeriod(), to: c.email, simulated: captured };
        } else {
          failed.push(c.name);
        }
        save();
        progress.update("Emailing statements", `${i + 1} of ${list.length}`);
      }
      progress.done();
      exportLog({ what: "Customer statements", to: `${sent} of ${list.length} customers`, ok: failed.length === 0, mode: captured ? "postbox" : failed.length === list.length ? "failed" : "sent" });
      save();
      if (captured) toast("Statements held in the outbox", `Email is in test mode, so ${sent} statement${sent === 1 ? "" : "s"} were captured instead of delivered. Each one still downloads from the statements tab.`, "warn");
      else if (failed.length) toast("Some statements did not send", `${sent} sent \xB7 ${failed.length} could not go (${failed.slice(0, 3).join(", ")}). Try them one at a time from the statements tab.`, "warn");
      else toast("Statements emailed", `${sent} customer${sent === 1 ? "" : "s"} \xB7 ${money(total)} owing`, "ok");
      render();
    },
    "acct-advance": (id) => {
      advanceClock(Number(id) || 4);
    },
    "acct-supplier-open": (id) => {
      reconcile();
      const rows = supplierBalances().filter((r) => r.owing > 9e-3);
      const row2 = rows.find((r) => r.woId === id) || rows[0];
      if (!row2) return toast("Nothing owing", "Every supplier bill has been paid.", "info");
      openModal({
        title: "Pay a supplier",
        subtitle: `${row2.woId} \xB7 ${row2.address || "materials"}`,
        submitLabel: "Record the payment",
        action: "acct-supplier-submit",
        body: `<div class="grid g2">
          ${field({ label: "Supplier bill", id: "sup-job", type: "select", options: rows.map((r) => ({ value: r.woId, label: `${r.woId} \xB7 ${money(r.owing)} owing`, selected: r.woId === row2.woId })) })}
          ${field({ label: "Amount paid", id: "sup-amount", type: "number", value: row2.owing, min: 0.01, step: 0.01 })}
        </div>
        <div class="grid g2">
          ${field({ label: "Supplier", id: "sup-supplier", value: "Building supply", required: false })}
          ${field({ label: "Method", id: "sup-method", type: "select", options: ["e-transfer", "card", "cheque", "cash"].map((m) => ({ value: m, label: m })) })}
        </div>
        ${field({ label: "Note", id: "sup-note", required: false, placeholder: "What the payment covers" })}
        <div class="note">This job was billed ${money(row2.billed)} for materials and ${money(row2.paid)} has been paid, so ${money(row2.owing)} is still owing. Paying it clears account 2050 for this job and takes the same money out of the operating account. A part payment is fine \u2014 the rest stays on the list.</div>`
      });
    },
    "acct-supplier-submit": () => {
      const s2 = get();
      const b = books();
      const woId = val("sup-job");
      const amount = round2(Number(val("sup-amount")) || 0);
      const supplier = val("sup-supplier") || "Building supply";
      const method = val("sup-method") || "e-transfer";
      const note = val("sup-note") || "";
      const row2 = supplierBalances().find((r) => r.woId === woId);
      if (!row2) {
        closeModal();
        return toast("Pick a job", "Choose the supplier bill this payment settles.", "warn");
      }
      if (amount <= 0) {
        closeModal();
        return toast("Enter an amount", "A supplier payment needs a dollar figure.", "warn");
      }
      if (amount > row2.owing + 5e-3) {
        closeModal();
        return toast("More than is owing", `${money(row2.owing)} is left on ${woId}. Paying more would leave a credit on the supplier account.`, "warn");
      }
      if (amount > (Number(s2.store?.funds) || 0) + 5e-3) {
        closeModal();
        return toast("Not enough company money", `That payment is ${money(amount)} and ${money(s2.store?.funds || 0)} is in the account.`, "warn");
      }
      b.supplierPayments = b.supplierPayments || [];
      b.supplierPayments.unshift({
        id: uid("SUP"),
        at: (/* @__PURE__ */ new Date()).toISOString(),
        woId,
        amount,
        supplier,
        method,
        note
      });
      /* The money leaves the app's bank at the same moment the journal pays it. */
      storeBank(-amount);
      reconcile();
      save();
      closeModal();
      acctTab = "overhead";
      toast("Supplier paid", `${money(amount)} to ${supplier} \xB7 ${money(round2(row2.owing - amount))} left on ${woId}`, "ok");
    },
    "acct-overhead-post": () => {
      const r = postOverheadMonth(monthKeyNow());
      if (!r) return toast("Already posted", "This month's overhead is already in the books.", "info");
      toast("Overhead posted", `${r.count} bills \xB7 ${money(r.total)} booked to the expense accounts, ${money(r.itc)} claimed back as input tax credits.`, "ok");
      acctTab = "overhead";
    },
    "acct-owner-salary-post": () => {
      const key = monthKeyNow();
      const r = postOwnerSalaryMonth(key);
      if (!r) return toast("Already paid", `The owner salary for ${monthLabel(key)} is already recorded.`, "info");
      if (!r.amount) return toast("No salary owing", `There is no positive net income to pay a salary from for ${monthLabel(key)}.`, "info");
      toast("Owner salary paid", `${money(r.amount)} to ${ownerShort()} for ${monthLabel(key)}.`, "ok");
    },
    "acct-cra-post": () => {
      const r = postCraMonth(monthKeyNow());
      if (!r) return toast("Already set aside", "The 11% CRA set-aside for this month is already paid.", "info");
      if (!r.amount) return toast("Nothing to set aside", "This month has no positive net income yet, so there is no 11% to move.", "info");
      toast("CRA set-aside paid", `11% of ${money(r.net)} net income = ${money(r.amount)} moved to the tax account and paid out.`, "ok");
      acctTab = "overhead";
    },
    "acct-gst-post": (id) => {
      const key = id || gstPeriodNow();
      const r = postGstPeriod(key);
      if (!r) return toast("Already remitted", `GST for ${key} is already paid.`, "info");
      if (!r.amount) return toast("Nothing to remit", `No net GST is owing for ${key}.`, "info");
      toast("GST remitted", `${money(r.amount)} for ${key} paid to CRA from the tax account.`, "ok");
      acctTab = "overhead";
    },
    "acct-weekly": () => {
      runWeeklyMeeting();
      acctTab = "meetings";
    },
    "acct-auto": () => {
      const b = books();
      b.auto = !b.auto;
      save();
      toast(b.auto ? "Business clock running" : "Business clock paused", b.auto ? "Check-ins every four hours, weekly review on schedule." : "The clock stays where it is.", "info");
    },
    "loan-open": (id) => {
      const product = loanProduct(id);
      const startAmount = Math.min(product.max, product.id === "mortgage" ? 6e5 : 9e4);
      const startPayment = product.interestOnly ? round2(startAmount * product.rate / 1200) : monthlyPayment(startAmount, product.rate, product.months);
      openModal({
        title: product.name,
        subtitle: `${product.lender} \xB7 ${product.rate.toFixed(2)}% fixed`,
        submitLabel: "Take the loan",
        action: "loan-submit",
        body: `<div class="small muted">${esc(product.note)}</div>
        <div class="grid g2 mt14">
          ${field({ label: "Amount", id: "loan-amount", type: "number", value: startAmount, min: 1e3, max: product.max, step: 500 })}
          ${field({ label: "Amortization", id: "loan-term", type: "select", options: product.terms.map((t) => ({ value: String(t), label: `${t} months (${Math.round(t / 12)} yr)`, selected: t === product.months })) })}
        </div>
        <div class="note">The advance lands in the operating account today. Interest is charged monthly on the declining balance${product.interestOnly ? "; this facility is interest only, so the balance stays open until you pay it off" : ""}. Maximum ${money(product.max)}.</div>
        ${liveAcctPanel("loan", [
          { label: "Advance", key: "amount", value: money(startAmount) },
          { label: "Monthly payment", key: "payment", value: money(startPayment) }
        ])}
        <input type="hidden" id="loan-product" value="${esc(product.id)}">`
      });
    },
    "loan-submit": () => {
      const s2 = get();
      const b = books();
      const product = loanProduct(val("loan-product"));
      const amount = round2(Number(val("loan-amount")) || 0);
      const months = Math.max(1, Number(val("loan-term")) || product.months);
      if (!amount || amount < 1e3) {
        closeModal();
        return toast("Enter an amount", "The smallest advance on this facility is $1,000.", "warn");
      }
      if (amount > product.max) {
        closeModal();
        return toast("Above the facility limit", `${product.name} tops out at ${money(product.max)}.`, "warn");
      }
      const interestOnly = Boolean(product.interestOnly);
      const payment = interestOnly ? round2(amount * product.rate / 1200) : monthlyPayment(amount, product.rate, months);
      b.loans.unshift({
        id: uid("LN"),
        productId: product.id,
        name: product.name,
        lender: product.lender,
        principal: amount,
        rate: product.rate,
        months,
        payment,
        interestOnly,
        paid: 0,
        openedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      s2.store = s2.store || { funds: 0, city: "Calgary", owned: [] };
      s2.store.funds = round2((Number(s2.store.funds) || 0) + amount);
      reconcile();
      save();
      closeModal();
      toast("Loan funded", `${money(amount)} at ${product.rate.toFixed(2)}% \xB7 ${money(payment)} a month \xB7 ${product.lender}`, "ok");
    },
    "loan-pay": (id) => {
      const s2 = get();
      const b = books();
      const loan = b.loans.find((x) => x.id === id);
      if (!loan) return;
      const schedule = loanSchedule(loan);
      const row2 = schedule[Math.min(Number(loan.paid) || 0, schedule.length)];
      if (!row2) return toast("Loan already paid off", loan.name, "info");
      if (row2.payment > (Number(s2.store?.funds) || 0)) return toast("Not enough company money", `${money(row2.payment)} is due but ${money(s2.store?.funds || 0)} is in the account.`, "warn");
      s2.store.funds = round2((Number(s2.store.funds) || 0) - row2.payment);
      loan.paid = (Number(loan.paid) || 0) + 1;
      reconcile();
      save();
      toast("Loan payment posted", `${money(row2.payment)} \xB7 ${money(row2.interest)} interest \xB7 ${money(loanBalance(loan))} left owing`, "ok");
    },
    "loan-payoff": (id) => {
      const s2 = get();
      const b = books();
      const loan = b.loans.find((x) => x.id === id);
      if (!loan) return;
      const owed = loanBalance(loan);
      if (owed <= 9e-3) return toast("Nothing owing", loan.name, "info");
      if (owed > (Number(s2.store?.funds) || 0)) return toast("Not enough company money", `${money(owed)} would clear it but ${money(s2.store?.funds || 0)} is in the account.`, "warn");
      s2.store.funds = round2((Number(s2.store.funds) || 0) - owed);
      loan.payoffAmount = owed;
      loan.closedAt = (/* @__PURE__ */ new Date()).toISOString();
      reconcile();
      save();
      toast("Loan paid off", `${loan.name} \xB7 ${money(owed)} cleared, no future interest`, "ok");
    },
    "trip-open": () => {
      const s2 = get();
      const cities = ALBERTA_PLACES.filter((p) => p.kind === "city").map((p) => p.name);
      const jobs = (s2.roofing?.workOrders || []).filter((w) => w.status !== "draft").slice(0, 40);
      openModal({
        title: "Log a trip",
        subtitle: "Fuel, meals and lodging for a run to a job",
        submitLabel: "Save the trip",
        action: "trip-submit",
        body: `<div class="grid g2">
          ${field({ label: "From", id: "trip-from", type: "select", options: cities.map((c) => ({ value: c, label: c })) })}
          ${field({ label: "To", id: "trip-to", type: "select", options: cities.map((c) => ({ value: c, label: c, selected: c === "Red Deer" })) })}
        </div>
        <div class="grid g2">
          ${field({ label: "Distance (km)", id: "trip-km", type: "number", value: 148, min: 0, step: 1 })}
          ${field({ label: "Driver", id: "trip-driver", value: currentPersona().name })}
        </div>
        ${field({ label: "Job (optional)", id: "trip-job", type: "select", required: false, options: [{ value: "", label: "No job \u2014 general run" }, ...jobs.map((w) => ({ value: w.id, label: `${w.id} \xB7 ${w.address}` }))] })}
        <div class="grid g2">
          ${field({ label: "Fuel", id: "trip-fuel", type: "number", value: 96, min: 0, step: 0.01 })}
          ${field({ label: "Meals", id: "trip-meals", type: "number", value: 42, min: 0, step: 0.01 })}
        </div>
        <div class="grid g2">
          ${field({ label: "Lodging", id: "trip-lodging", type: "number", value: 0, min: 0, step: 0.01 })}
          ${field({ label: "Other (parking, ferry)", id: "trip-other", type: "number", value: 0, min: 0, step: 0.01 })}
        </div>
        <label class="field" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="trip-deductible" checked style="width:auto"><span>Write this trip off against income</span></label>
        <div class="tiny dim">Meals are claimed at 50% under the CRA rules; fuel brings the 5% GST back as an input tax credit.</div>
        ${liveAcctPanel("trip", [
          { label: "Cost before GST", key: "cost", value: money(138) },
          { label: "GST back", key: "gst", value: money(6.9) },
          { label: "Cash out", key: "total", value: money(144.9) }
        ])}`
      });
    },
    "trip-submit": () => {
      const s2 = get();
      const b = books();
      const fuel = round2(Number(val("trip-fuel")) || 0);
      const meals = round2(Number(val("trip-meals")) || 0);
      const lodging = round2(Number(val("trip-lodging")) || 0);
      const other = round2(Number(val("trip-other")) || 0);
      const total = round2(fuel + meals + lodging + other);
      if (!total) {
        closeModal();
        return toast("Nothing to claim", "Add at least one cost to the trip.", "warn");
      }
      /* Fuel, lodging and meals all carry GST. The bank has to leave with the
         same amount the journal pays, or the reconciliation drifts. */
      const gst = round2((fuel + lodging + meals) * GST_RATE2);
      if (round2(total + gst) > (Number(s2.store?.funds) || 0)) {
        closeModal();
        return toast("Not enough company money", `The trip costs ${money(total + gst)} and ${money(s2.store?.funds || 0)} is in the account.`, "warn");
      }
      const from = val("trip-from") || "Calgary";
      const to = val("trip-to") || "Red Deer";
      const claim = checked("trip-deductible");
      b.trips.unshift({
        id: uid("TRIP"),
        at: (/* @__PURE__ */ new Date()).toISOString(),
        from,
        to,
        km: round2(Number(val("trip-km")) || 0),
        driver: val("trip-driver") || currentPersona().name,
        jobId: val("trip-job") || "",
        fuel,
        meals,
        lodging,
        other,
        deductible: claim
      });
      s2.store.funds = round2((Number(s2.store.funds) || 0) - (total + gst));
      reconcile();
      save();
      closeModal();
      toast("Trip logged", `${from} to ${to} \xB7 ${money(total)}${claim ? " written off" : " not claimed"}`, "ok");
    },
    "expense-open": () => {
      openModal({
        title: "Log an expense",
        subtitle: "A bill the office paid, claimed or not",
        submitLabel: "Save the expense",
        action: "expense-submit",
        body: `<div class="grid g2">
          ${field({ label: "Vendor", id: "exp-vendor", placeholder: "e.g. Home Depot Calgary" })}
          ${field({ label: "Category", id: "exp-category", type: "select", options: ["Materials", "Tools", "Fuel", "Vehicles", "Insurance", "Rent & yard", "Office", "Software", "Licences", "Travel", "Other"].map((c) => ({ value: c, label: c })) })}
        </div>
        <div class="grid g2">
          ${field({ label: "Amount before GST", id: "exp-amount", type: "number", value: 250, min: 1, step: 0.01 })}
          ${field({ label: "Note", id: "exp-note", required: false, placeholder: "What it was for" })}
        </div>
        <label class="field" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="exp-gst" checked style="width:auto"><span>GST was charged (claim the input tax credit)</span></label>
        <label class="field" style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="exp-deductible" checked style="width:auto"><span>Write this expense off against income</span></label>
        <div class="tiny dim">Unticked write-offs still post to the books, but they sit in 6900 Non-deductible instead of the expense account.</div>
        ${liveAcctPanel("expense", [
          { label: "Amount", key: "amount", value: money(250) },
          { label: "GST input credit", key: "gst", value: money(12.5) },
          { label: "Cash out", key: "total", value: money(262.5) }
        ])}`
      });
    },
    "expense-submit": () => {
      const s2 = get();
      const b = books();
      const amount = round2(Number(val("exp-amount")) || 0);
      if (amount <= 0) {
        closeModal();
        return toast("Enter an amount", "An expense needs a dollar figure.", "warn");
      }
      const gst = checked("exp-gst") ? round2(amount * GST_RATE2) : 0;
      if (round2(amount + gst) > (Number(s2.store?.funds) || 0)) {
        closeModal();
        return toast("Not enough company money", `That expense is ${money(amount + gst)} and ${money(s2.store?.funds || 0)} is in the account.`, "warn");
      }
      const category = val("exp-category") || "Other";
      const claim = checked("exp-deductible");
      b.expenses.unshift({
        id: uid("EXP"),
        at: (/* @__PURE__ */ new Date()).toISOString(),
        vendor: val("exp-vendor") || "Office",
        category,
        amount,
        note: val("exp-note"),
        gst: checked("exp-gst"),
        deductible: claim
      });
      s2.store.funds = round2((Number(s2.store.funds) || 0) - (amount + gst));
      reconcile();
      save();
      closeModal();
      toast("Expense logged", `${money(amount)}${claim ? " written off" : " not deductible"} \xB7 ${category}`, "ok");
    },
    "acct-answer": (id) => {
      const [meetingId, ti, oi] = String(id || "").split("|");
      const b = books();
      const m = b.meetings.find((x) => x.id === meetingId);
      if (!m) return;
      const topic = m.topics[Number(ti)];
      const option = topic && topic.options[Number(oi)];
      if (!option) return;
      b.answers[meetingId] = b.answers[meetingId] || {};
      if (b.answers[meetingId][Number(ti)] != null) return;
      b.answers[meetingId][Number(ti)] = Number(oi);
      b.actionItems.unshift({ at: (/* @__PURE__ */ new Date()).toISOString(), meeting: meetingId, action: option.action });
      save();
      toast("Noted in the minutes", option.action, "ok");
    }
  };
  var tick = () => {
    const b = get().accounting;
    if (!b || !b.auto) return false;
    const ran = advanceClock(1, { silent: true });
    return ran > 0;
  };

  /* The statement file and the account picker are wired once, here, rather than
     on every render. The file is read as text in the browser; it is never sent
     anywhere. */
  if (typeof document !== "undefined" && document && typeof document.addEventListener === "function") {
    document.addEventListener("change", (ev) => {
      const el = ev.target;
      if (!el || !el.tagName) return;
      if (el.id === "statement-cust") {
        const b = books();
        b.statementCustomer = String(el.value || "");
        save();
        render();
        return;
      }
      if (el.id === "bank-file") {
        const file = el.files && el.files[0];
        el.value = "";
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => bankStartImport(String(reader.result || ""), file.name);
        reader.onerror = () => toast("That file did not open", "Save the statement again and open the new file.", "warn");
        reader.readAsText(file);
        return;
      }
      if (el.getAttribute && el.getAttribute("data-bank-acct")) {
        const draft = bankDraft();
        if (!draft) return;
        const row = draft.rows.find((r) => r.id === el.getAttribute("data-bank-acct"));
        if (row) {
          row.account = el.value;
          row.ruleId = "";
          save();
        }
      }
    });
    const paintFromEvent = (ev) => {
      if (!ev.target || !ev.target.closest) return;
      const panel = ev.target.closest("[data-live-acct]") || document.querySelector("[data-live-acct]");
      if (panel) paintLiveAcct(panel);
    };
    document.addEventListener("input", paintFromEvent);
    document.addEventListener("change", paintFromEvent);
  }

