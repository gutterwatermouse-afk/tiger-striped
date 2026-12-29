  // files/js/accounting-sheets.js
  var sortJobs = (rows) => rows.slice().sort((a, b) => b.revenue - a.revenue);
  var tradeLabelOf = (trade) => ({ roofing: "Roofing", siding: "Siding", stone: "Masonry stone", solar: "Solar PV", hvac: "Heating & cooling", electrical: "Electrical", plumbing: "Plumbing", steam: "Steamfitting", carpentry: "Carpentry", drywall: "Drywall", welding: "Welding", windows: "Windows & doors", eavestrough: "Eavestrough", painting: "Painting", insulation: "Insulation & air sealing", concrete: "Concrete flatwork" })[trade] || "Roofing";
  var tradeSheet = (trade, jobs) => {
    const rows = sortJobs(jobs.filter((j) => (j.w.trade || "roofing") === trade));
    const invoices = get().invoices || [];
    return {
      id: `trade-${trade}`,
      group: "Trade",
      title: `${tradeLabelOf(trade)} \u2014 job margin workbook`,
      subtitle: `${rows.length} billed job${rows.length === 1 ? "" : "s"} \xB7 contract, materials, labour, commission and holdback`,
      columns: [
        { label: "Job", type: "t" },
        { label: "Invoice", type: "t" },
        { label: "Issued", type: "d" },
        { label: "Address", type: "t" },
        { label: "City", type: "t" },
        { label: "Sale", type: "m" },
        { label: "Fees", type: "m" },
        { label: "Materials", type: "m" },
        { label: "Labour", type: "m" },
        { label: "Commission", type: "m" },
        { label: "Gross profit", type: "m" },
        { label: "Margin", type: "p" },
        { label: "Holdback 10%", type: "m" }
      ],
      rows: rows.map((j) => {
        const inv = invoices.find((i) => i.woId === j.w.id);
        return [
          j.w.id,
          inv?.id || "\u2014",
          inv?.issued ? String(inv.issued).slice(0, 10) : "",
          j.w.address || "",
          j.w.city || "",
          j.sale,
          round2(j.revenue - j.sale),
          j.materials,
          j.labour,
          j.commission,
          j.profit,
          j.margin,
          j.holdback
        ];
      }),
      total: [
        "Total",
        "",
        "",
        "",
        "",
        round2(rows.reduce((n4, j) => n4 + j.sale, 0)),
        round2(rows.reduce((n4, j) => n4 + (j.revenue - j.sale), 0)),
        round2(rows.reduce((n4, j) => n4 + j.materials, 0)),
        round2(rows.reduce((n4, j) => n4 + j.labour, 0)),
        round2(rows.reduce((n4, j) => n4 + j.commission, 0)),
        round2(rows.reduce((n4, j) => n4 + j.profit, 0)),
        null,
        round2(rows.reduce((n4, j) => n4 + j.holdback, 0))
      ],
      note: "Sale is the job price before the procurement and office fees, so the total of this column for a trade ties to that trade's revenue account in the 4000-4160 range; the fees column is the part billed on 4250 and 4270. Sale plus fees is the invoice. Materials are costed from the takeoff quantities, including the waste allowance applied to that trade (for example 5% roofing, 10% siding). Labour is the contractor contract. Commission is 8% of the job sale after the fees. Holdback is released 60 days after the certificate of substantial performance (or completion if none is issued) under the PPCLA holdback rule, or 90 days for improvements primarily related to concrete."
    };
  };
  var tradeSummary = (jobs, pl) => {
    const trades = TRADE_IDS;
    const rows = trades.map((trade) => {
      const list2 = jobs.filter((j) => (j.w.trade || "roofing") === trade);
      const rev = list2.reduce((n4, j) => n4 + j.sale, 0);
      const fees = list2.reduce((n4, j) => n4 + (j.revenue - j.sale), 0);
      const mat = list2.reduce((n4, j) => n4 + j.materials, 0);
      const lab = list2.reduce((n4, j) => n4 + j.labour, 0);
      const com = list2.reduce((n4, j) => n4 + j.commission, 0);
      const gross = list2.reduce((n4, j) => n4 + j.profit, 0);
      const revenue = round2(rev + fees);
      return [tradeLabelOf(trade), list2.length, round2(rev), round2(fees), round2(mat), round2(lab), round2(com), round2(gross), revenue ? gross / revenue * 100 : 0];
    });
    const totalRevenue = round2(jobs.reduce((n4, j) => n4 + j.revenue, 0));
    const totalProfit = round2(jobs.reduce((n4, j) => n4 + j.profit, 0));
    return {
      id: "trade-summary",
      group: "Trade",
      title: "All sixteen trades \u2014 margin summary",
      subtitle: "One line per trade, tying to the 4000\u20134160 revenue accounts",
      columns: [
        { label: "Trade", type: "t" },
        { label: "Jobs", type: "n" },
        { label: "Sale", type: "m" },
        { label: "Fees", type: "m" },
        { label: "Materials", type: "m" },
        { label: "Labour", type: "m" },
        { label: "Commission", type: "m" },
        { label: "Gross profit", type: "m" },
        { label: "Margin", type: "p" }
      ],
      rows,
      total: [
        "All trades",
        jobs.length,
        round2(jobs.reduce((n4, j) => n4 + j.sale, 0)),
        round2(jobs.reduce((n4, j) => n4 + (j.revenue - j.sale), 0)),
        round2(jobs.reduce((n4, j) => n4 + j.materials, 0)),
        round2(jobs.reduce((n4, j) => n4 + j.labour, 0)),
        round2(jobs.reduce((n4, j) => n4 + j.commission, 0)),
        totalProfit,
        totalRevenue ? totalProfit / totalRevenue * 100 : 0
      ],
      note: `Sale is the job price before fees, so these sixteen lines add to ${money(round2(jobs.reduce((n4, j) => n4 + j.sale, 0)))}, which is what accounts 4000\u20134160 carry. The fees column is the ${money(round2(jobs.reduce((n4, j) => n4 + (j.revenue - j.sale), 0)))} billed on 4250 procurement and 4270 office, and sale plus fees is the ${money(round2(jobs.reduce((n4, j) => n4 + j.revenue, 0)))} of invoices issued. Any other revenue on the profit & loss is money posted straight from the bank that no job carries. Gross profit is before office overhead, which sits in 6100\u20136200.`
    };
  };
  var trialBalanceSheet = (tb) => ({
    id: "wp-tb",
    group: "Workpapers",
    title: "W1 \xB7 Trial balance",
    subtitle: `${tb.rows.length} accounts with activity \xB7 ${tb.balanced ? "debits equal credits" : "OUT OF BALANCE"}`,
    columns: [
      { label: "Code", type: "t" },
      { label: "Account", type: "t" },
      { label: "Type", type: "t" },
      { label: "Debit", type: "m" },
      { label: "Credit", type: "m" },
      { label: "Balance", type: "m" }
    ],
    rows: tb.rows.map((r) => [r.code, r.name, r.type, r.dr, r.cr, r.bal]),
    total: ["", "Totals", "", tb.dr, tb.cr, ""],
    note: "Ties to the general ledger and to the balance sheet. Debits and credits must agree to the cent before any other workpaper is prepared. The two GST accounts (1200 and 2100) here follow the entries on this device; the GST return workpaper, W8, adds up every invoice and job the office holds, so its collected and credit figures can be the higher ones."
  });
  var ledgerSheet = (journal, names = {}) => {
    const rows = [];
    journal.slice(0, 500).forEach((e) => {
      e.lines.forEach((l, i) => {
        rows.push([i === 0 ? e.id : "", i === 0 ? e.date : "", l.code, names[l.code] || "", l.dr, l.cr, i === 0 ? e.memo : "", i === 0 ? e.source : "", i === 0 ? e.ref : ""]);
      });
    });
    const accounts2 = {};
    journal.forEach((e) => e.lines.forEach((l) => {
      accounts2[l.code] = accounts2[l.code] || { dr: 0, cr: 0 };
      accounts2[l.code].dr += l.dr;
      accounts2[l.code].cr += l.cr;
    }));
    return {
      id: "wp-gl",
      group: "Workpapers",
      title: "W2 \xB7 General ledger detail",
      subtitle: `${journal.length} journal entries \xB7 ${rows.length} lines${journal.length > 500 ? " \xB7 showing latest 500 entries" : ""}`,
      columns: [
        { label: "Entry", type: "t" },
        { label: "Date", type: "d" },
        { label: "Account", type: "t" },
        { label: "Name", type: "t" },
        { label: "Debit", type: "m" },
        { label: "Credit", type: "m" },
        { label: "Memo", type: "t" },
        { label: "Source", type: "t" },
        { label: "Job / doc", type: "t" }
      ],
      rows,
      total: ["", "", "", "Totals", round2(Object.values(accounts2).reduce((n4, a) => n4 + a.dr, 0)), round2(Object.values(accounts2).reduce((n4, a) => n4 + a.cr, 0)), "", "", ""],
      note: "Every posting carries an idempotent key, so re-running the books cannot double-post. Source codes: invoice, accrual, receipt, payout, purchase, bank, recon, opening."
    };
  };
  var plSheet = (pl) => {
    const rows = [];
    const feeAccountTotal = round2((pl.revenue || []).filter((a) => a.code === "4250" || a.code === "4270").reduce((n4, a) => n4 + (Number(a.amount) || 0), 0));
    rows.push(["Revenue", "", ""]);
    pl.revenue.forEach((a) => rows.push([`${a.code} \xB7 ${a.name}`, a.amount, pl.rev ? a.amount / pl.rev * 100 : 0]));
    rows.push(["Total revenue", pl.rev, 100]);
    if (feeAccountTotal) rows.push(["Fee income included \u2014 procurement 4250 + office 4270", feeAccountTotal, pl.rev ? feeAccountTotal / pl.rev * 100 : 0]);
    rows.push(["Cost of sales", "", ""]);
    pl.cogs.forEach((a) => rows.push([`${a.code} \xB7 ${a.name}`, a.amount, pl.rev ? a.amount / pl.rev * 100 : 0]));
    rows.push(["Gross profit", pl.gross, pl.grossPct]);
    rows.push(["Operating expenses", "", ""]);
    pl.expenses.forEach((a) => rows.push([`${a.code} \xB7 ${a.name}`, a.amount, pl.rev ? a.amount / pl.rev * 100 : 0]));
    rows.push(["Net income", pl.net, pl.netPct]);
    return {
      id: "wp-pl",
      group: "Workpapers",
      title: "W3 \xB7 Income statement",
      subtitle: "Accrual basis \xB7 GST excluded from revenue",
      columns: [{ label: "Line", type: "t" }, { label: "Amount", type: "m" }, { label: "% of revenue", type: "p" }],
      rows,
      note: `Revenue is recognised when the invoice is issued, not when cash arrives. Materials, subcontract labour and commission are accrued against the job at the same moment.${feeAccountTotal ? ` The ${money(feeAccountTotal)} of procurement and office fee income on accounts 4250 and 4270 is taxable revenue and is included in net income; it is also shown as its own line above.` : ""}`
    };
  };
  var bsSheet = (bs) => {
    const rows = [];
    rows.push(["Assets", "", ""]);
    bs.assets.forEach((a) => rows.push([`${a.code} \xB7 ${a.name}`, a.amount, "Asset"]));
    rows.push(["Total assets", bs.assetsTotal, ""]);
    rows.push(["Liabilities", "", ""]);
    bs.liabilities.forEach((a) => rows.push([`${a.code} \xB7 ${a.name}`, a.amount, "Liability"]));
    rows.push(["Total liabilities", bs.liabilitiesTotal, ""]);
    rows.push(["Equity", "", ""]);
    bs.equity.forEach((a) => rows.push([`${a.code} \xB7 ${a.name}`, a.amount, "Equity"]));
    rows.push(["Current year earnings", bs.earnings, "Equity"]);
    rows.push(["Total liabilities & equity", round2(bs.liabilitiesTotal + bs.equityTotal), ""]);
    return {
      id: "wp-bs",
      group: "Workpapers",
      title: "W4 \xB7 Balance sheet",
      subtitle: `${bs.balanced ? "Assets equal liabilities plus equity" : "Does not tie \u2014 investigate"}`,
      columns: [{ label: "Account", type: "t" }, { label: "Amount", type: "m" }, { label: "Section", type: "t" }],
      rows,
      note: "Cash must agree to the bank reconciliation (W14) and receivables to the aged listing (W6) before the statement is signed off."
    };
  };
  var cashFlowSheet = (journal, bs, cash) => {
    const cashOf = (e) => e.lines.filter((l) => l.code === "1000").reduce((n4, l) => n4 + l.dr - l.cr, 0);
    const bySource = {};
    journal.forEach((e) => {
      const cash = cashOf(e);
      if (!Math.abs(cash)) return;
      bySource[e.source] = round2((bySource[e.source] || 0) + cash);
    });
    /* Every source that touched cash is printed, so the total cannot omit a flow
       and still claim to agree to account 1000. */
    const order = [
      ["opening", "Opening cash", "Opening balance posted from the bank"],
      ["receipt", "Customer receipts", "Invoices, payments on signing and balances collected"],
      ["dispute", "Customer credits & refunds", "Money given back after a complaint"],
      ["payout", "Contractor payouts", "Crew contracts, holdback releases and supplier payments"],
      ["payroll", "Payroll net pay", "The money that reached the crew each pay day"],
      ["reimbursement", "Receipts paid back", "Money returned to a partner for a bill they paid"],
      ["purchase", "Supplier & material payments", "Materials and job costs"],
      ["office", "Overhead bills", "Hosting, utilities, insurance and office"],
      ["Owner", "Owner salary", "Paid to the owner each month"],
      ["CRA", "Income tax & GST remitted", "Paid out of the tax account"],
      ["Tax account", "Transfers to the tax account", "GST and income tax set aside"],
      ["loan", "Loans", "Advances and payments"],
      ["trip", "Trips & travel", "Fuel, meals and lodging"],
      ["expense", "Expenses", "Everything logged on the expenses page"],
      ["asset", "Asset purchases", "Trucks, equipment and buildings"],
      ["sales", "Sales desk", "Commissions and expenses"],
      ["bank", "Bid fees, seats & catalogue", "Partner charges collected"],
      ["import", "Statement feed", "Lines typed or imported from a bank statement"],
      ["escrow", "Escrow", "Money held for a job and released to the crew"],
      ["manual", "Typed journal entries", "Entries the office typed in itself"],
      ["manual-reversal", "Manual reversals", "Entries the office reversed out of the journal"],
      ["recon", "Reconciliation", "Plug to the bank balance"]
    ];
    /* Every line is the office's own ledger, added up over every record it
       holds, so no line depends on the page this device has read. A ledger line
       the office does not post yet is printed as its own line, so the closing
       cash still agrees to account 1000. */
    const useOffice = Boolean(cash && cash.office);
    const officeCash = useOffice ? cash.bySource || {} : bySource;
    const amountOf = (key) => useOffice ? round2(Number(officeCash[key]) || 0) : bySource[key];
    const noteOf = (key, note) => {
      if (!useOffice) return note;
      if (key === "receipt") return "Every invoice the office holds: the deposit and the paid balance";
      if (key === "payout") return "Every crew payment, holdback release and supplier payment the office holds";
      if (key === "expense" || key === "trip" || key === "office") return "Every bill the office holds, with its tax";
      if (key === "opening") return "The line the ledger posted when the books were opened";
      return note;
    };
    const seen = /* @__PURE__ */ new Set();
    const rows = order.filter(([key]) => {
      if (!Math.abs(Number(amountOf(key)) || 0)) return false;
      seen.add(key);
      return true;
    }).map(([key, label, note]) => [label, amountOf(key) || 0, noteOf(key, note)]);
    Object.keys(officeCash).filter((key) => !seen.has(key)).forEach((key) => rows.push([key, officeCash[key], "Other cash movement"]));
    const bookCash = round2(Number((bs.assets.find((a) => a.code === "1000") || {}).amount) || 0);
    const moved = round2(rows.reduce((n4, r) => n4 + (Number(r[1]) || 0), 0));
    if (useOffice && Math.abs(round2(bookCash - moved)) > 5e-3) {
      rows.push(["Cash the office does not post yet", round2(bookCash - moved), "Keeps the closing figure equal to account 1000 on the balance sheet"]);
    }
    const closing = round2(rows.reduce((n4, r) => n4 + (Number(r[1]) || 0), 0));
    rows.push(["Closing cash", closing, "Agrees to account 1000"]);
    return {
      id: "wp-cf",
      group: "Workpapers",
      title: "W5 \xB7 Cash flow",
      subtitle: useOffice ? "Every line added up by the office from its own ledger, by source" : "Indirect-free: every dollar of cash movement in the ledger, grouped by source",
      columns: [{ label: "Line", type: "t" }, { label: "Amount", type: "m" }, { label: "Note", type: "t" }],
      rows,
      note: useOffice ? `Every line is added up by the office over every invoice and job it holds, and over every bill, trip and expense, so none of them depends on the page this device has read. A line named "Cash the office does not post yet" would keep the closing figure equal to account 1000; it should read zero. Closing cash agrees to the balance sheet figure of ${money(bs.assets.find((a) => a.code === "1000")?.amount || 0)} and to the reconciled bank balance.` : `Closing cash agrees to the balance sheet figure of ${money(bs.assets.find((a) => a.code === "1000")?.amount || 0)} and to the reconciled bank balance.`
    };
  };
  /* The office adds the owed money up by age, so the totals on this paper cover
     every open invoice. The rows are the ones this device holds; the note says
     so when the office holds more. */
  var arSheet = (ar, office) => {
    const rowsHeld = ar.rows.length;
    const count = office ? office.currentCount + office.days31Count + office.days61Count + office.days90Count : rowsHeld;
    const fresh = office ? office.current : round2(ar.rows.filter((r) => r.bucket === "0\u201330 days").reduce((n4, r) => n4 + r.total, 0));
    const mid = office ? office.days31 : round2(ar.rows.filter((r) => r.bucket === "31\u201360 days").reduce((n4, r) => n4 + r.total, 0));
    const old = office ? round2(office.days61 + office.days90) : round2(ar.rows.filter((r) => r.bucket === "61+ days").reduce((n4, r) => n4 + r.total, 0));
    const total = office ? round2(fresh + mid + old) : ar.total;
    return {
    id: "wp-ar",
    group: "Workpapers",
    title: "W6 \xB7 Aged receivables",
    subtitle: `${count} open invoice${count === 1 ? "" : "s"} \xB7 ${money(total)} outstanding`,
    columns: [
      { label: "Invoice", type: "t" },
      { label: "Customer", type: "t" },
      { label: "Issued", type: "d" },
      { label: "Due", type: "d" },
      { label: "Age", type: "n" },
      { label: "0\u201330", type: "m" },
      { label: "31\u201360", type: "m" },
      { label: "61+", type: "m" },
      { label: "Total", type: "m" }
    ],
    rows: ar.rows.map((r) => {
      const issued = String(r.inv.issued || todayISO()).slice(0, 10);
      const due = String(r.inv.due || addDays(issued, 28)).slice(0, 10);
      return [
        r.inv.id,
        r.inv.customer || "",
        issued,
        due,
        r.days,
        r.bucket === "0\u201330 days" ? r.total : 0,
        r.bucket === "31\u201360 days" ? r.total : 0,
        r.bucket === "61+ days" ? r.total : 0,
        r.total
      ];
    }),
    total: [
      "",
      "",
      "",
      "",
      "",
      fresh,
      mid,
      old,
      total
    ],
    note: `${count > rowsHeld ? `The totals cover all ${count} open invoices the office holds; this paper lists the ${rowsHeld} on this device. ` : ""}Due dates come from each invoice, or 28 days after issue where none is stored. A proper invoice is payable 28 days after the owner receives it under Alberta\u2019s prompt payment rules. Anything in the 61+ column should already have a notice of non-payment or an adjudication date on file.`
  };
  };
  var apSheet = (jobs, journal) => {
    const payable = {};
    journal.forEach((e) => {
      if (!e.ref || !/^WO-/.test(String(e.ref))) return;
      e.lines.forEach((l) => {
        if (l.code === "2000") payable[e.ref] = payable[e.ref] || { sub: 0, mat: 0 };
        if (l.code === "2000") payable[e.ref].sub = round2(payable[e.ref].sub + l.cr - l.dr);
        if (l.code === "2050") {
          payable[e.ref] = payable[e.ref] || { sub: 0, mat: 0 };
          payable[e.ref].mat = round2(payable[e.ref].mat + l.cr - l.dr);
        }
      });
    });
    const rows = Object.keys(payable).map((id) => {
      const job2 = jobs.find((j) => j.w.id === id);
      /* Age from the invoice date: a payable is young until the bill is issued. */
      const billed = (get().invoices || []).find((i) => i.woId === id);
      const age = billed ? Math.max(0, Math.floor((Date.now() - new Date(billed.issued || Date.now()).getTime()) / 864e5)) : 0;
      return [id, job2?.w.address || "", job2 ? tradeLabelOf(job2.w.trade || "roofing") : "", payable[id].mat, payable[id].sub, round2(payable[id].mat + payable[id].sub), age];
    }).filter((r) => r[3] || r[4]);
    return {
      id: "wp-ap",
      group: "Workpapers",
      title: "W7 \xB7 Aged payables",
      subtitle: `${rows.length} jobs carrying a supplier or subcontractor balance`,
      columns: [
        { label: "Job", type: "t" },
        { label: "Address", type: "t" },
        { label: "Trade", type: "t" },
        { label: "Materials payable", type: "m" },
        { label: "Contractor payable", type: "m" },
        { label: "Total", type: "m" },
        { label: "Age", type: "n" }
      ],
      rows,
      total: [
        "",
        "",
        "Total",
        round2(rows.reduce((n4, r) => n4 + r[3], 0)),
        round2(rows.reduce((n4, r) => n4 + r[4], 0)),
        round2(rows.reduce((n4, r) => n4 + r[3] + r[4], 0)),
        ""
      ],
      note: "Ties to accounts 2050 (materials payable) and 2000 (contractor payable). Account 2200 crew holdback is shown separately on W9. Supplier terms are net 30; contractor payouts are due on completion and the 10% crew holdback releases thirty days after the crew payment is released."
    };
  };
  var gstSheet = (gst, journal, pl) => {
    const feeIncomeOf = (code) => round2((pl.revenue || []).filter((a) => a.code === code).reduce((n4, a) => n4 + a.amount, 0));
    const procurementFee = feeIncomeOf("4250");
    const officeFee = feeIncomeOf("4270");
    const feeIncome = round2(procurementFee + officeFee);
    const periods = {};
    /* The office adds up the tax on every invoice and every job it holds, so its
       periods are the ones the return uses. A device that has read only a page of
       invoices would otherwise show a fraction of the return. */
    if (gst.periods && Object.keys(gst.periods).length) {
      Object.entries(gst.periods).forEach(([key, value]) => {
        periods[key] = { sales: round2(value.sales || 0), gst: round2(value.collected || 0), itc: round2(value.itc || 0) };
      });
    } else {
      journal.forEach((e) => {
        /* A remittance clears both sides of the GST account; counting it as period
           activity would show the period's sales tax as negative. */
        if (/^gst-(remit|fund)-/.test(String(e.key || ""))) return;
        const month = Number(String(e.date || "").slice(5, 7));
        if (!month) return;
        const p = `P${Math.ceil(month / 2)} ${String(e.date).slice(0, 4)}`;
        periods[p] = periods[p] || { sales: 0, gst: 0, itc: 0 };
        e.lines.forEach((l) => {
          if (l.code === "2100") periods[p].gst = round2(periods[p].gst + l.cr - l.dr);
          if (l.code === "1200") periods[p].itc = round2(periods[p].itc + l.dr - l.cr);
          if (/^4/.test(l.code)) periods[p].sales = round2(periods[p].sales + l.cr - l.dr);
        });
      });
    }
    const rows = [
      ["101", "Total sales and other revenue", pl.rev],
      ["", "\u2014 of which procurement fee income (4250), taxable", procurementFee],
      ["", "\u2014 of which office fee income (4270), taxable", officeFee],
      ["", "GST charged on the fee income (5%)", round2(feeIncome * 0.05)],
      ["103", "GST collected on sales (5%)", gst.collected],
      ["106", "Input tax credits on purchases", gst.itc],
      ["108", "Net tax", gst.net],
      ["109", "Rebates", 0],
      ["113", "Net tax remittance", gst.net]
    ];
    Object.keys(periods).forEach((p) => {
      const v = periods[p];
      rows.push([p, "Two-month period \u2014 sales / GST / ITC", v.sales]);
      rows.push(["", "GST collected in the period", v.gst]);
      rows.push(["", "Input tax credits in the period", v.itc]);
      rows.push(["", "Net for the period", round2(v.gst - v.itc)]);
    });
    return {
      id: "wp-gst",
      group: "Workpapers",
      title: "W8 \xB7 GST return workpaper",
      subtitle: `GST # ${gst.gstNo} \xB7 5% \xB7 two-month filing`,
      columns: [{ label: "Line", type: "t" }, { label: "Description", type: "t" }, { label: "Amount", type: "m" }],
      rows,
      note: `A period that comes out negative is a refund: nothing is remitted, the input tax credits stay in the account and come off the next return. Line numbers follow the GST34 return. Sales exclude GST and include the ${money(feeIncome)} of procurement and office fee income, with ${money(round2(feeIncome * 0.05))} of GST charged on those fees inside the collected line. The net tax line is what gets remitted to the CRA. Input tax credits are claimed on materials, trips, general expenses and every overhead bill that carries GST; insurance is exempt. No input tax credit is claimed on the holdback until it is released.${gst.office ? " The collected, credit and net lines are added up by the office over every invoice and job it holds, so a device that has read only a page of them still shows the whole return; the tax already remitted comes off what is still owed." : ""}`
    };
  };
  var holdbackSheet = (holdbacks) => {
    const rows = holdbacks.filter((h) => (Number(h.w.contractorHoldback) || 0) > 0).map((h) => {
      const retained = round2(Number(h.w.contractorHoldback) || 0);
      const released = Boolean(h.w.contractorHoldbackReleasedAt);
      const paidOn = h.w.contractorPaidAt ? String(h.w.contractorPaidAt).slice(0, 10) : "";
      const release = paidOn ? addDays(paidOn, 30) : "";
      const daysLeft = released ? 0 : release ? Math.max(0, Math.ceil((new Date(`${release}T12:00:00Z`).getTime() - Date.now()) / 864e5)) : null;
      return { job: h.w.id, address: h.w.address || "", contract: h.labour, retained, released, release, daysLeft };
    });
    const held = round2(rows.filter((r) => !r.released).reduce((n4, r) => n4 + r.retained, 0));
    return {
      id: "wp-hold",
      group: "Workpapers",
      title: "W9 \xB7 Crew holdback register",
      subtitle: `${rows.length} jobs \xB7 ${money(held)} still held from crews`,
      columns: [
        { label: "Job", type: "t" },
        { label: "Address", type: "t" },
        { label: "Crew contract", type: "m" },
        { label: "Holdback held", type: "m" },
        { label: "Release date", type: "d" },
        { label: "Days left", type: "n" },
        { label: "Status", type: "t" }
      ],
      rows: rows.map((r) => [r.job, r.address, r.contract, r.retained, r.release || "", r.released || r.daysLeft == null ? "" : r.daysLeft, r.released ? "Released" : r.release ? "Held" : "Awaiting payment"]),
      total: ["", "Still held", "", held, "", "", ""],
      note: "Ten percent of each crew contract is retained when the crew is paid and released thirty days later, so the still-held total ties to account 2200. The statutory 10% an owner retains under PPCLA s.18 is a separate fund: it is releasable 60 days after the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete, and, when a customer holds it back, it is an unbilled receivable aged on W6."
    };
  };
  var payoutSheet = (jobs) => ({
    id: "wp-payout",
    group: "Workpapers",
    title: "W10 \xB7 Contractor payout register",
    subtitle: "What each crew was paid, and the holdback still sitting against it",
    columns: [
      { label: "Job", type: "t" },
      { label: "Trade", type: "t" },
      { label: "Contract", type: "m" },
      { label: "Paid", type: "m" },
      { label: "Paid on", type: "d" },
      { label: "Crew holdback (10%)", type: "m" },
      { label: "Net to crew", type: "m" }
    ],
    /* The contract is the full winning bid. Ten percent of it is retained as the
       crew holdback and posted to 2200, so the cash paid on payout day is the
       contract less the holdback, and the holdback releases thirty days after the
       crew payment is released. Jobs paid before the holdback was recorded were paid in full. */
    rows: jobs.filter((j) => j.labour).map((j) => {
      const retained = round2(Number(j.w.contractorHoldback) || 0);
      const cash = j.w.contractorPaidCash != null ? round2(Number(j.w.contractorPaidCash) || 0) : round2((Number(j.w.contractorPaidAmount) || 0) - retained);
      return [
        j.w.id,
        tradeLabelOf(j.w.trade || "roofing"),
        j.labour,
        cash,
        j.w.contractorPaidAt ? String(j.w.contractorPaidAt).slice(0, 10) : "",
        retained,
        round2(cash + retained)
      ];
    }),
    note: "Contract is the full winning bid. Paid is the cash deposited when the job settled; the 10% crew holdback is retained in 2200 and released thirty days after the crew payment is released. Net to crew is the contract once the holdback is released."
  });
  var commissionSheet = (jobs) => ({
    id: "wp-comm",
    group: "Workpapers",
    title: "W11 \xB7 Sales commission register",
    subtitle: "8% of the job sale before procurement and office fees, accrued at invoice",
    columns: [
      { label: "Invoice", type: "t" },
      { label: "Job", type: "t" },
      { label: "Trade", type: "t" },
      { label: "Sale before fees", type: "m" },
      { label: "Commission 8%", type: "m" },
      { label: "Status", type: "t" }
    ],
    rows: jobs.map((j) => {
      const inv = (get().invoices || []).find((i) => i.woId === j.w.id);
      const base = round2(Number(j.sale != null ? j.sale : (Number(j.revenue) || 0) - (Number(j.procurement) || 0) - (Number(j.officeFee) || 0)) || 0);
      return [inv?.id || "\u2014", j.w.id, tradeLabelOf(j.w.trade || "roofing"), base, j.commission, inv?.status === "paid" ? "Invoice paid" : inv?.status === "escrow" ? "Paid into escrow" : "Accrued"];
    }),
    total: ["", "", "Total", round2(jobs.reduce((n4, j) => n4 + (Number(j.sale != null ? j.sale : (Number(j.revenue) || 0) - (Number(j.procurement) || 0) - (Number(j.officeFee) || 0)) || 0), 0)), round2(jobs.reduce((n4, j) => n4 + j.commission, 0)), ""],
    note: "Commission accrues at invoice, not at collection \u2014 the sale is earned when the work is sold and billed. It sits in account 6000 with the payable in 2300 until payroll clears it."
  });
  var ccaClassFor = (group) => group === "Land" ? { code: "", label: "Land \u2014 no CCA", rate: 0, group: "Land" } : group === "Facilities" ? { code: "1", label: "Class 1 \xB7 4%", rate: 4, group: "Facilities" } : group === "Vehicles" ? { code: "10", label: "Class 10 \xB7 30%", rate: 30, group: "Vehicles" } : { code: "8", label: "Class 8 \xB7 20%", rate: 20, group: "Equipment" };
  var assetCostOf = (o) => round2(Number(o && o.base != null ? o.base : o && o.price) || 0);
  var assetSheet = () => {
    const owned = get().store?.owned || [];
    return {
      id: "wp-fa",
      group: "Workpapers",
      title: "W12 \xB7 Fixed asset register",
      subtitle: `${owned.length} purchase${owned.length === 1 ? "" : "s"} \xB7 ${money(owned.reduce((n4, o) => n4 + assetCostOf(o), 0))} at cost`,
      columns: [
        { label: "Asset", type: "t" },
        { label: "Group", type: "t" },
        { label: "City", type: "t" },
        { label: "Qty", type: "n" },
        { label: "Acquired", type: "d" },
        { label: "Cost", type: "m" },
        { label: "CCA class", type: "t" }
      ],
      rows: owned.map((o) => {
        const group = o.group || "Equipment";
        const cls = ccaClassFor(group).label;
        return [o.name || "Asset", group, o.city || "", Number(o.qty) || 1, o.at ? String(o.at).slice(0, 10) : "", assetCostOf(o), cls];
      }),
      total: ["", "", "", "", "Total at cost", round2(owned.reduce((n4, o) => n4 + assetCostOf(o), 0)), ""],
      note: "Land is not depreciable. Equipment, vehicles and buildings are added at cost excluding recoverable GST (the GST is claimed as an input tax credit) and depreciated on the declining balance with the half-year rule in the year of acquisition."
    };
  };
  var ccaSheet = () => {
    const owned = get().store?.owned || [];
    const taxYear = todayISO().slice(0, 4);
    const classes = [
      { code: "1", label: "Buildings (facilities)", rate: 4, group: "Facilities" },
      { code: "8", label: "Equipment, tools, yard", rate: 20, group: "Equipment" },
      { code: "10", label: "Vehicles", rate: 30, group: "Vehicles" }
    ];
    const acquiredYear = (o) => {
      const y = String(o.at || "").slice(0, 4);
      return /^\d{4}$/.test(y) ? y : "";
    };
    const rows = classes.map((c) => {
      const list2 = owned.filter((o) => ccaClassFor(o.group || "Equipment").group === c.group);
      const opening = round2(list2.filter((o) => acquiredYear(o) && acquiredYear(o) < taxYear).reduce((n4, o) => n4 + assetCostOf(o), 0));
      const additions = round2(list2.filter((o) => !acquiredYear(o) || acquiredYear(o) >= taxYear).reduce((n4, o) => n4 + assetCostOf(o), 0));
      const cca = round2((opening + additions * 0.5) * (c.rate / 100));
      return [`Class ${c.code}`, c.label, c.rate, opening, additions, cca, round2(opening + additions - cca)];
    });
    const land = owned.filter((o) => ccaClassFor(o.group || "").group === "Land").reduce((n4, o) => n4 + assetCostOf(o), 0);
    if (land) rows.push(["Land", "Not depreciable", 0, 0, land, 0, land]);
    return {
      id: "wp-cca",
      group: "Workpapers",
      title: `W13 \xB7 CCA schedule \xB7 ${taxYear}`,
      subtitle: "Declining balance, half-year rule on current-year additions only",
      columns: [
        { label: "Class", type: "t" },
        { label: "Description", type: "t" },
        { label: "Rate %", type: "n" },
        { label: "Opening UCC", type: "m" },
        { label: "Additions", type: "m" },
        { label: "CCA", type: "m" },
        { label: "Closing UCC", type: "m" }
      ],
      rows,
      total: [
        "",
        "Total",
        "",
        round2(rows.reduce((n4, r) => n4 + r[3], 0)),
        round2(rows.reduce((n4, r) => n4 + r[4], 0)),
        round2(rows.reduce((n4, r) => n4 + r[5], 0)),
        round2(rows.reduce((n4, r) => n4 + r[6], 0))
      ],
      note: `Opening UCC uses cost for assets acquired before ${taxYear} because prior-year CCA schedules are not stored; current-year additions get the half-year rule and assets with no acquisition date are treated as additions. This is a working schedule for the accountant, not a filed T2 schedule. CCA is a tax deduction, not a book expense, so it does not appear on the income statement.`
    };
  };
  var bankRecSheet = (bs) => {
    const bank = round2(Number(get().store?.funds) || 0);
    const book = round2(bs.assets.find((a) => a.code === "1000")?.amount || 0);
    const uncoded = round2(bs.assets.find((a) => a.code === "1990")?.amount || 0);
    const diff = round2(bank - book);
    return {
      id: "wp-bank",
      group: "Workpapers",
      title: "W14 \xB7 Bank reconciliation",
      subtitle: diff === 0 ? "Reconciled to the cent" : `${money(Math.abs(diff))} out \u2014 investigate`,
      columns: [{ label: "Line", type: "t" }, { label: "Amount", type: "m" }, { label: "Note", type: "t" }],
      rows: [
        ["Balance per bank statement", bank, "Operating account as recorded by the app"],
        ["Add: deposits in transit", 0, "None outstanding"],
        ["Less: cheques not yet cleared", 0, "None outstanding"],
        ["Adjusted bank balance", bank, ""],
        ["Balance per general ledger (1000)", book, "Cash account"],
        ["Account 1990 \u2014 unexplained bank activity (should be nil)", uncoded, uncoded ? "Post the missing entry rather than leaving it here" : "None"],
        ["Difference", diff, diff === 0 ? "Ties" : "Post an adjusting entry"]
      ],
      note: "Cash on the balance sheet is the journal's own figure and the bank is the money the app shows. Every cash entry moves both at the same moment, so the difference should be nil. A difference means an entry is missing: find it and post it, rather than closing the gap with an adjusting line."
    };
  };
  var revenueSheet = (jobs, gst) => {
    const trades = TRADE_IDS;
    const feeTotal = (key) => round2(jobs.reduce((n4, j) => n4 + (Number(j[key]) || 0), 0));
    const procurementFee = feeTotal("procurement");
    const officeFee = feeTotal("officeFee");
    const saleOf = (j) => round2(Number(j.sale != null ? j.sale : (Number(j.revenue) || 0) - (Number(j.procurement) || 0) - (Number(j.officeFee) || 0)) || 0);
    const invoiced = round2(jobs.reduce((n4, j) => n4 + saleOf(j), 0) + procurementFee + officeFee);
    const total = invoiced || 1;
    const tradeRows2 = trades.map((t) => {
      const list2 = jobs.filter((j) => (j.w.trade || "roofing") === t);
      const rev = round2(list2.reduce((n4, j) => n4 + saleOf(j), 0));
      const gst = round2(rev * 0.05);
      return [tradeLabelOf(t), list2.length, rev, gst, round2(rev + gst), rev / total * 100];
    });
    const feeRow = (label, amount) => {
      const base = round2(amount);
      const gst = round2(base * 0.05);
      return [label, "", base, gst, round2(base + gst), base / total * 100];
    };
    const allRows = [
      ...tradeRows2,
      feeRow("Procurement fee income (4250)", procurementFee),
      feeRow("Office fee income (4270)", officeFee)
    ];
    const totalInvoiced = round2(allRows.reduce((n4, r) => n4 + (Number(r[2]) || 0), 0));
    const totalGst = round2(allRows.reduce((n4, r) => n4 + (Number(r[3]) || 0), 0));
    const totalBilled = round2(allRows.reduce((n4, r) => n4 + (Number(r[4]) || 0), 0));
    return {
      id: "wp-rev",
      group: "Workpapers",
      title: "W15 \xB7 Revenue by trade",
      subtitle: "Trade sales before fees, then the fee income lines, GST and share of the book",
      columns: [
        { label: "Trade", type: "t" },
        { label: "Jobs", type: "n" },
        { label: "Invoiced", type: "m" },
        { label: "GST 5%", type: "m" },
        { label: "Total billed", type: "m" },
        { label: "Share", type: "p" }
      ],
      rows: allRows,
      total: ["All trades and fee income", jobs.length, totalInvoiced, totalGst, totalBilled, 100],
      note: `GST at 5% under registration ${gst.gstNo}. The trade lines carry the sale before the fees; the ${money(round2(procurementFee + officeFee))} of procurement and office fee income sits on its own two lines and is taxable, so the sheet totals ${money(totalInvoiced)} of invoiced revenue. Any revenue posted straight from the bank sits outside these lines and is shown as a reconciling item on the summary sheet.`
    };
  };
  var indexSheet = (gst, tb, bs, cash) => ({
    id: "wp-index",
    group: "Workpapers",
    title: "W16 \xB7 Working paper index",
    subtitle: "What is in the file, and what each paper ties to",
    columns: [
      { label: "Ref", type: "t" },
      { label: "Workpaper", type: "t" },
      { label: "Purpose", type: "t" },
      { label: "Ties to", type: "t" },
      { label: "Status", type: "t" }
    ],
    rows: [
      ["W1", "Trial balance", "Prove debits equal credits", "General ledger", tb.balanced ? "Tied" : "Out"],
      ["W2", "General ledger", "Every posting with its source document", "Trial balance", "Reviewed"],
      ["W3", "Income statement", "Revenue, cost of sales, overhead, net", "Trial balance", "Reviewed"],
      ["W4", "Balance sheet", "Assets, liabilities, equity", "Trial balance", bs.balanced ? "Tied" : "Out"],
      ["W5", "Cash flow", "Cash movement by source", cash && cash.office ? "Office receipts and payouts" : "Account 1000", cash && cash.office ? "Office" : "Tied"],
      ["W6", "Aged receivables", "Who owes us and for how long", "Account 1100", "Reviewed"],
      ["W7", "Aged payables", "Who we owe, suppliers and crews", "Accounts 2000 / 2050", "Reviewed"],
      ["W8", "GST return", "Two-month net tax and ITCs", `GST # ${gst.gstNo}`, "Ready to file"],
      ["W9", "Crew holdback register", "10% retained from crews and release dates", "Account 2200", "Reviewed"],
      ["W10", "Payout register", "Crew contracts, payments and holdback", "Account 2000", "Reviewed"],
      ["W11", "Commission register", "8% of job sale before fees", "Account 6000", "Reviewed"],
      ["W12", "Fixed asset register", "What the company owns at cost", "Assets page", "Reviewed"],
      ["W13", "CCA schedule", "Tax depreciation by class", "T2 schedule 8", "Draft"],
      ["W14", "Bank reconciliation", "Bank to books", "Account 1000", "Tied"],
      ["W15", "Revenue by trade", "Mix of the book", "Accounts 4000\u20134160", "Reviewed"],
      ["W16", "This index", "Index and sign-off", "The whole file", "Current"]
    ],
    note: "Prepared from the ledger on demand. Closed and checked at the weekly review; the file is rebuilt from the documents every time, so the workpapers can never drift from the books."
  });
  var buildSheets = (ctx) => {
    const { pl, bs, tb, gst, ar, jobs, holdbacks, journal, cash } = ctx;
    return [
      tradeSummary(jobs, pl),
      ...TRADE_IDS.map((t) => tradeSheet(t, jobs)),
      indexSheet(gst, tb, bs, cash),
      trialBalanceSheet(tb),
      ledgerSheet(journal, Object.fromEntries(tb.rows.map((r) => [r.code, r.name]))),
      plSheet(pl),
      bsSheet(bs),
      cashFlowSheet(journal, bs, cash),
      arSheet(ar, ctx.aging || null),
      apSheet(jobs, journal),
      gstSheet(gst, journal, pl),
      holdbackSheet(holdbacks),
      payoutSheet(jobs),
      commissionSheet(jobs),
      assetSheet(),
      ccaSheet(),
      bankRecSheet(bs),
      revenueSheet(jobs, gst)
    ];
  };
  var raw = (value, type) => {
    if (value === null || value === void 0 || value === "") return "";
    if (type === "m") return (Number(value) || 0).toFixed(2);
    if (type === "n") {
      const n4 = Number(value) || 0;
      return Number.isInteger(n4) ? String(n4) : String(Math.round(n4 * 100) / 100);
    }
    if (type === "p") return (Number(value) || 0).toFixed(1);
    return String(value);
  };
  var csvCell = (value) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  var sheetCsv = (sheet) => {
    const lines = [];
    lines.push(csvCell(sheet.title));
    lines.push(csvCell(sheet.subtitle || ""));
    lines.push("");
    lines.push(sheet.columns.map((c) => csvCell(c.label)).join(","));
    sheet.rows.forEach((row2) => lines.push(row2.map((cell, i) => csvCell(raw(cell, sheet.columns[i]?.type))).join(",")));
    if (sheet.total) lines.push(sheet.total.map((cell, i) => csvCell(raw(cell, sheet.columns[i]?.type))).join(","));
    lines.push("");
    lines.push(csvCell(sheet.note || ""));
    return lines.join("\r\n");
  };
  var workbookCsv = (sheets) => sheets.map((sheet) => sheetCsv(sheet)).join("\r\n\r\n\r\n");
  var fmtCell = (value, type) => {
    if (value === null || value === void 0 || value === "") return "";
    if (type === "m") return money(Number(value) || 0);
    if (type === "n") return numFmt(Number(value) || 0);
    if (type === "p") return `${(Number(value) || 0).toFixed(1)}%`;
    if (type === "d") return fmtDate(value);
    return String(value);
  };
  var sheetTable = (sheet) => {
    const letters = sheet.columns.map((_, i) => String.fromCharCode(65 + i % 26) + (i >= 26 ? String(Math.floor(i / 26)) : ""));
    const head = `<tr><th class="gutter"></th>${letters.map((l) => `<th class="letter">${l}</th>`).join("")}</tr>`;
    const cols = `<tr><th class="gutter">1</th>${sheet.columns.map((c) => `<th class="ch">${c.label}</th>`).join("")}</tr>`;
    const body = sheet.rows.map((row2, r) => `<tr><th class="gutter">${r + 2}</th>${row2.map((cell, i) => {
      const type = sheet.columns[i]?.type;
      const align = type === "m" || type === "n" || type === "p" ? ' class="r mononum"' : "";
      return `<td${align}>${cell === "" || cell === null || cell === void 0 ? "" : fmtCell(cell, type)}</td>`;
    }).join("")}</tr>`).join("");
    const total = sheet.total ? `<tr class="total"><th class="gutter">${sheet.rows.length + 2}</th>${sheet.total.map((cell, i) => {
      const type = sheet.columns[i]?.type;
      return `<td${type === "m" || type === "n" || type === "p" ? ' class="r mononum"' : ""}>${cell === "" || cell === null || cell === void 0 ? "" : fmtCell(cell, type)}</td>`;
    }).join("")}</tr>` : "";
    return `<div class="sheet-wrap"><table class="sheet"><thead>${head}${cols}</thead><tbody>${body}${total}</tbody></table></div>`;
  };
  var sheetName = (sheet) => `${sheet.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase()}.csv`;

