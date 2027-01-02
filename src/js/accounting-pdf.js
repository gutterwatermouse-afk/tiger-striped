  // files/js/accounting-pdf.js
  var PAGE_W2 = 612;
  var M2 = 54;
  var RIGHT2 = PAGE_W2 - M2;
  var WIDTH = RIGHT2 - M2;
  var BOTTOM = 84;
  var TOP = 748;
  var moneyPdf2 = (value) => {
    const n4 = Number(value) || 0;
    const sign = n4 < 0 ? "-" : "";
    return `${sign}$${Math.abs(n4).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  var pctPdf = (value) => `${(Number(value) || 0).toFixed(1)}%`;
  var dayLabel = (value) => {
    const bare = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const d = value ? new Date(bare ? `${value}T12:00:00Z` : value) : /* @__PURE__ */ new Date();
    if (Number.isNaN(d.getTime())) return String(value || "");
    return d.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric", timeZone: bare ? "UTC" : "America/Edmonton" });
  };
  var todayLabel2 = () => (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Edmonton" });
  function buildAccountingPdfString(data = {}) {
    const pl = data.pl || { revenue: [], cogs: [], expenses: [], rev: 0, cogsTotal: 0, expTotal: 0, gross: 0, net: 0, grossPct: 0, netPct: 0 };
    const bs = data.bs || { assets: [], liabilities: [], equity: [], assetsTotal: 0, liabilitiesTotal: 0, equityTotal: 0, earnings: 0, balanced: true };
    const tb = data.tb || { rows: [], dr: 0, cr: 0, balanced: true };
    const gst = data.gst || { collected: 0, itc: 0, net: 0, gstNo: "", rate: 0.05 };
    const ar = data.ar || { rows: [], total: 0 };
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    const holdbacks = Array.isArray(data.holdbacks) ? data.holdbacks : [];
    const expenses = data.expenses || { rows: [], total: 0, writtenOff: 0, byCategory: [] };
    const td = data.toolDelivery || { completion: [], manual: [], all: [], drivers: [], total: 0, manualTotal: 0, grandTotal: 0, range: { label: "All payout dates", active: false } };
    const tdRows = Array.isArray(td.all) ? td.all : [...(td.completion || []), ...(td.manual || [])];
    const tdDrivers = Array.isArray(td.drivers) ? td.drivers : [];
    const cash = Number(data.cash) || 0;
    const feeAmountOf = (code) => (pl.revenue || []).filter((a) => a.code === code).reduce((sum8, a) => sum8 + (Number(a.amount) || 0), 0);
    const procurementFeeIncome = feeAmountOf("4250");
    const officeFeeIncome = feeAmountOf("4270");
    const feeIncome = procurementFeeIncome + officeFeeIncome;
    const pages = [];
    let ops = [];
    let y = TOP;
    const write = (value, { size = 10, bold = false, x = M2, align = "left", color = "0 0 0", yy = null } = {}) => {
      const font = bold ? "F2" : "F1";
      const xx = align === "right" ? RIGHT2 - textWidth(value, size, bold, font) : x;
      ops.push(`BT ${color} rg /${font} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 15) => {
      y -= gap;
    };
    const rule = (gap = 10, shade = "0.78 0.78 0.78") => {
      ops.push(`${shade} RG 0.7 w ${M2} ${y.toFixed(1)} m ${RIGHT2} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const flushPage = () => {
      ops.push(`0.78 0.78 0.78 RG 0.7 w ${M2} 62 m ${RIGHT2} 62 l S`);
      const label = "Tiger Striped \xB7 Alberta \xB7 Accounting statement";
      const yy = 50;
      ops.push(`BT 0.45 0.45 0.45 rg /F1 7.5 Tf 1 0 0 1 ${M2} ${yy} Tm (${pdfText(label)}) Tj ET`);
      ops.push(`BT 0.45 0.45 0.45 rg /F1 7.5 Tf 1 0 0 1 ${RIGHT2 - 40} 50 Tm (page ${pages.length + 1}) Tj ET`);
      pages.push(ops.join("\n"));
      ops = [];
    };
    const newPage = () => {
      flushPage();
      const slim = pdfBrandSlim({ right: "ACCOUNTING STATEMENT" });
      ops.push(...slim.ops);
      y = slim.bottom - 14;
    };
    const ensure3 = (need = 24) => {
      if (y - need < BOTTOM) newPage();
    };
    const section = (title) => {
      ensure3(60);
      line2(8);
      rule(16);
      write(title, { size: 8, bold: true, color: "0.35 0.35 0.35" });
      line2(14);
    };
    const row2 = (label, value, { bold = false, size = 9.5, color = "0 0 0" } = {}) => {
      ensure3(14);
      write(label, { size, bold, color });
      write(value, { size, bold, align: "right", color });
      line2(13.5);
    };
    const heading2 = (label) => {
      ensure3(16);
      write(label, { size: 8, bold: true, color: "0.4 0.4 0.4" });
      line2(13);
    };
    const note = (text, size = 8) => {
      wrap(text, size, WIDTH).forEach((rowText) => {
        ensure3(11);
        write(rowText, { size, color: "0.4 0.4 0.4" });
        line2(10.5);
      });
    };
    const table = (cols, rows) => {
      const at = (index19) => cols.slice(0, index19).reduce((sum8, c) => sum8 + c[1], 0);
      const drawRow = (cells, { bold = false, size = 8.5, color = "0 0 0" } = {}) => {
        cells.forEach((cell, i) => {
          const col = cols[i];
          if (!col) return;
          const text = String(cell ?? "");
          if (col[2] === "right") {
            write(text, { size, bold, x: M2 + at(i) + col[1], align: "right", color });
          } else {
            const room = col[1] - (i === cols.length - 1 ? 0 : 8);
            const clipped = textWidth(text, size, bold) > room ? `${text}`.slice(0, Math.max(4, Math.floor(room / (size * 0.5)) - 1)) : text;
            write(clipped, { size, bold, x: M2 + at(i), color });
          }
        });
        line2(size + 4.5);
      };
      ensure3(20);
      drawRow(cols.map((c) => c[0]), { bold: true, size: 7.5, color: "0.45 0.45 0.45" });
      rule(11, "0.86 0.86 0.86");
      rows.forEach((cells) => {
        ensure3(16);
        drawRow(cells);
      });
    };
    /* Same letterhead as the quotes, work orders, invoices and receipts. */
    const brand = pdfBrandHeader({ office: pdfOfficeDetails() });
    ops.push(...brand.ops);
    y = brand.bottom;
    write("Accounting statement", { size: 21, bold: true });
    write(todayLabel2(), { size: 9, align: "right", color: "0.35 0.35 0.35" });
    line2(17);
    write(`Books as at ${todayLabel2()} \xB7 GST no. ${gst.gstNo || "\u2014"}`, { size: 9, color: "0.35 0.35 0.35" });
    line2(20);
    section("SUMMARY");
    heading2("Fees earned before the profit and loss");
    row2("Procurement fee income (4250)", moneyPdf2(procurementFeeIncome));
    row2("Office fee income (4270)", moneyPdf2(officeFeeIncome));
    row2("Total fees earned", moneyPdf2(feeIncome), { bold: true });
    if (pl.rev > 0) row2("  as a share of revenue billed", pctPdf(feeIncome / pl.rev * 100));
    note(`Both fees are billed to the customer inside the invoice and kept whole by Tiger Striped. They post to their own income accounts and are already included in the revenue billed below, so the profit and loss reconciles without counting them twice.`);
    rule(13);
    heading2("Revenue and result for the period");
    row2("Revenue billed", moneyPdf2(pl.rev), { bold: true });
    row2("  of which fee income", moneyPdf2(feeIncome));
    row2("Cost of sales", moneyPdf2(pl.cogsTotal));
    row2("Gross margin", `${moneyPdf2(pl.gross)}  (${pctPdf(pl.grossPct)})`);
    row2("Overhead and expenses", moneyPdf2(pl.expTotal));
    row2("Net income", `${moneyPdf2(pl.net)}  (${pctPdf(pl.netPct)})`, { bold: true });
    row2("Cash in the operating account", moneyPdf2(cash));
    row2("Receivables outstanding", `${moneyPdf2(ar.total)}  (${ar.rows.length} open)`);
    row2("GST owing", moneyPdf2(gst.net));
    row2("Books", tb.balanced ? "Balanced" : "Out of balance");
    note(`Figures are in Canadian dollars and come from the same double-entry ledger the accounting screen reads. Nothing here is re-keyed by hand. The procurement and office fees are billed to the customer inside the invoice and are taxable income: ${moneyPdf2(feeIncome)} of the revenue above, carried on its own income accounts.`);
    section("PROFIT AND LOSS");
    heading2("Revenue");
    (pl.revenue || []).forEach((a) => row2(`${a.code} \xB7 ${a.name}`, moneyPdf2(a.amount)));
    if (!(pl.revenue || []).length) row2("No revenue posted yet", moneyPdf2(0));
    row2("Total revenue", moneyPdf2(pl.rev), { bold: true });
    heading2("Cost of sales");
    (pl.cogs || []).forEach((a) => row2(`${a.code} \xB7 ${a.name}`, moneyPdf2(a.amount)));
    row2("Total cost of sales", moneyPdf2(pl.cogsTotal), { bold: true });
    rule(13);
    row2("Gross margin", moneyPdf2(pl.gross), { bold: true });
    heading2("Overhead and expenses");
    (pl.expenses || []).slice(0, 14).forEach((a) => row2(`${a.code} \xB7 ${a.name}`, moneyPdf2(a.amount)));
    if ((pl.expenses || []).length > 14) row2(`+ ${pl.expenses.length - 14} more expense accounts`, moneyPdf2((pl.expenses || []).slice(14).reduce((sum8, a) => sum8 + a.amount, 0)));
    row2("Total expenses", moneyPdf2(pl.expTotal), { bold: true });
    rule(13);
    row2("Net income", moneyPdf2(pl.net), { bold: true, size: 10.5 });
    section("BALANCE SHEET");
    heading2("Assets");
    (bs.assets || []).forEach((a) => row2(`${a.code} \xB7 ${a.name}`, moneyPdf2(a.amount)));
    row2("Total assets", moneyPdf2(bs.assetsTotal), { bold: true });
    heading2("Liabilities");
    (bs.liabilities || []).forEach((a) => row2(`${a.code} \xB7 ${a.name}`, moneyPdf2(a.amount)));
    row2("Total liabilities", moneyPdf2(bs.liabilitiesTotal), { bold: true });
    heading2("Equity");
    (bs.equity || []).forEach((a) => row2(`${a.code} \xB7 ${a.name}`, moneyPdf2(a.amount)));
    row2("Current earnings", moneyPdf2(bs.earnings));
    row2("Total equity", moneyPdf2(bs.equityTotal), { bold: true });
    rule(13);
    row2("Liabilities and equity", moneyPdf2(bs.liabilitiesTotal + bs.equityTotal), { bold: true });
    note(bs.balanced ? "The balance sheet ties to the cent: assets equal liabilities plus equity." : "The balance sheet does not tie. Check the journal before this statement is filed.");
    section("JOB MARGINS");
    if (jobs.length) {
      table(
        [["Job", 150, "left"], ["Revenue", 80, "right"], ["Materials", 78, "right"], ["Labour", 78, "right"], ["Profit", 70, "right"], ["Margin", 48, "right"]],
        jobs.slice(0, 24).map((j) => [
          `${j.w.id} \xB7 ${j.w.customer || j.w.address || "Job"}`,
          moneyPdf2(j.revenue),
          moneyPdf2(j.materials),
          moneyPdf2(j.labour),
          moneyPdf2(j.profit),
          pctPdf(j.margin)
        ])
      );
      if (jobs.length > 24) note(`+ ${jobs.length - 24} more billed jobs in the ledger`, 8);
      const totalProfit = jobs.reduce((sum8, j) => sum8 + j.profit, 0);
      const totalRevenue = jobs.reduce((sum8, j) => sum8 + j.revenue, 0);
      row2("All billed jobs", `${moneyPdf2(totalRevenue)} revenue \xB7 ${moneyPdf2(totalProfit)} profit`, { bold: true, size: 9 });
    } else {
      note("No invoices have been billed yet, so there are no job margins to report.", 9);
    }
    section("HOLDBACK REGISTER");
    if (holdbacks.length) {
      note("Estimated customer holdback: 10% of each completed job, held under the PPCLA holdback rule \u2014 60 days from the certificate of substantial performance (or completion if none is issued), or 90 days for improvements primarily related to concrete.", 8);
      table(
        [["Job", 170, "left"], ["Completed", 92, "left"], ["Held", 92, "right"], ["Releases", 92, "left"], ["Status", 64, "right"]],
        holdbacks.slice(0, 20).map((h) => [
          `${h.w.id} \xB7 ${h.w.customer || h.w.address || "Job"}`,
          dayLabel(h.w.completedAt || h.w.completionAcceptance?.customerAt || h.w.completionAcceptance?.officeAt || ""),
          moneyPdf2(h.holdback),
          dayLabel(h.release),
          h.lienExpired ? "Released" : `${h.daysLeft}d left`
        ])
      );
      row2("Estimated customer holdback", moneyPdf2(holdbacks.reduce((sum8, h) => sum8 + h.holdback, 0)), { bold: true });
    } else {
      note("No completed jobs with a completion date on the books yet, so no customer holdback is scheduled.", 9);
    }
    section("GST POSITION");
    const feeGst = feeIncome * (gst.rate || 0.05);
    row2("GST collected on sales", moneyPdf2(gst.collected));
    row2("Input tax credits claimed", moneyPdf2(gst.itc));
    row2("Net GST owing", moneyPdf2(gst.net), { bold: true });
    row2("Taxable fee income \u2014 procurement and office", moneyPdf2(feeIncome));
    row2("GST charged on the fee income", moneyPdf2(feeGst));
    note(`GST is posted at ${((gst.rate || 0.05) * 100).toFixed(0)}% on every invoice and every deductible bill. The procurement and office fees are billed inside the invoice, so they are taxable income and their GST is already inside the collected figure above.`);
    if ((expenses.rows || []).length) {
      section("EXPENSES AND WRITE-OFFS");
      (expenses.byCategory || []).slice(0, 10).forEach(([category, amount]) => row2(category, moneyPdf2(amount)));
      row2("Total logged", moneyPdf2(expenses.total), { bold: true });
      row2("Claimed as write-offs", moneyPdf2(expenses.writtenOff));
      row2("Not deductible", moneyPdf2(expenses.notDeductible));
    }
    const tdCompletion = Array.isArray(td.completion) ? td.completion : tdRows.filter((r) => !r.manual);
    const tdManualRows = Array.isArray(td.manual) ? td.manual : tdRows.filter((r) => r.manual);
    const tdRangeLabel = td.range?.label || "All payout dates";
    const tdDriverLabel = td.driverActive ? String(td.driverLabel || "Selected driver") : "";
    section(td.driverActive ? `TOOL DELIVERY DRIVER PAYOUTS \u2014 DRIVER FILTER: ${tdDriverLabel.toUpperCase()}` : "TOOL DELIVERY DRIVER PAYOUTS");
    if (td.driverActive) note(`Filtered report: only payouts to driver ${tdDriverLabel} are included in this Tool Delivery section.`, 9);
    heading2("Payout summary");
    if (td.driverActive) row2("Driver filter", `${tdDriverLabel} \u2014 only this driver's payouts`, { bold: true });
    row2("Total payouts", moneyPdf2(td.grandTotal), { bold: true });
    row2("Completion payouts", `${tdCompletion.length} payout${tdCompletion.length === 1 ? "" : "s"}`);
    row2("Manual payouts", `${tdManualRows.length} payout${tdManualRows.length === 1 ? "" : "s"}`);
    row2("Date range", tdRangeLabel, { bold: true });
    note(`Payout summary follows the payout date and driver filters. Manual payouts are payouts the office marked paid by hand, kept separate from payouts released automatically on completion.`, 8);
    row2("Paid on completion", moneyPdf2(td.total));
    row2("Paid manually", moneyPdf2(td.manualTotal));
    row2("Total driver payouts", moneyPdf2(td.grandTotal), { bold: true });
    if (tdRows.length) {
      heading2("Payouts by job and driver");
      table(
        [["Date paid", 50, "left"], ["Tool Delivery job", 105, "left"], ["Work order", 64, "left"], ["Driver", 155, "left"], ["Type", 60, "left"], ["Amount", 70, "right"]],
        tdRows.map((r) => [
          r.paidAt ? dayLabel(r.paidAt) : "\u2014",
          `${r.id} \xB7 ${r.job || r.pickup || ""}`,
          r.woId || "\u2014",
          r.driver || "Driver",
          r.manual ? "Manual" : "Completion",
          moneyPdf2(r.amount)
        ])
      );
    } else {
      note(td.driverActive ? `No Tool Delivery driver payouts for ${tdDriverLabel} fall in this payout date range.` : "No Tool Delivery driver payouts fall in this payout date range.", 9);
    }
    if (tdDrivers.length) {
      heading2(td.driverActive ? `Driver totals \u2014 ${tdDriverLabel}` : "Driver totals");
      table(
        [["Driver", 185, "left"], ["Payouts", 50, "right"], ["Completion", 90, "right"], ["Manual", 90, "right"], ["Total paid", 89, "right"]],
        tdDrivers.map((d) => [
          d.driver || "Driver",
          String(d.count || 0),
          moneyPdf2(d.completion || 0),
          moneyPdf2(d.manual || 0),
          moneyPdf2(d.total || 0)
        ])
      );
      row2(td.driverActive ? `Driver filter: ${tdDriverLabel}` : "All drivers", `${tdRows.length} payouts \xB7 ${moneyPdf2(td.grandTotal)}`, { bold: true, size: 9 });
    }
    section("TRIAL BALANCE");
    row2("Total debits", moneyPdf2(tb.dr));
    row2("Total credits", moneyPdf2(tb.cr));
    row2("Difference", moneyPdf2(tb.dr - tb.cr), { bold: true });
    note(`${tb.rows.length} accounts carry a balance. ${tb.balanced ? "Debits equal credits." : "Debits and credits do not agree \u2014 do not file this until they do."}`);
    note("Prepared from the Tiger Striped ledger. Keep this with the invoices, receipts and GST return for the period.");
    flushPage();
    return pdfBytesFromPages(pages.length ? pages : [""], pdfBrandImages(), { title: "Accounting statement" });
  }
  function accountingPdfName(date = /* @__PURE__ */ new Date(), toolDelivery = null) {
    const stamp2 = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    if (toolDelivery && toolDelivery.driverActive) {
      const driverSlug = String(toolDelivery.driverLabel || "driver").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "driver";
      const range = toolDelivery.range || {};
      const rangeSlug = range.active ? `${range.from || "start"}-to-${range.to || stamp2}` : "all-dates";
      return `Tiger-Striped-Accounting-${driverSlug}-${rangeSlug}.pdf`;
    }
    return `Tiger-Striped-Accounting-${stamp2}.pdf`;
  }
  function saveAccountingPdf(data = {}, filename = "") {
    const blob = new Blob([buildAccountingPdfString(data)], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || accountingPdfName();
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4e3);
    return a.download;
  }
  /* The customer's statement of account: what was billed, what was paid and what
     is still owed, in the same letterhead as the invoice it goes with, so a
     homeowner or a builder can read it without the office explaining it. */
  function buildStatementPdf(data = {}) {
    const customer = data.customer || { name: "Customer" };
    const period = data.period || { from: "", to: "", label: "" };
    const lines = Array.isArray(data.lines) ? data.lines : [];
    const aging = Array.isArray(data.aging) ? data.aging : [];
    const totals = data.totals || { billed: 0, paid: 0, closing: 0 };
    const pages = [];
    let ops = [];
    let y = TOP;
    const write = (value, { size = 10, bold = false, x = M2, align = "left", color = "0 0 0", yy = null } = {}) => {
      if (value == null || value === "") return;
      const font = bold ? "F2" : "F1";
      const xx = align === "right" ? RIGHT2 - textWidth(value, size, bold, font) : x;
      ops.push(`BT ${color} rg /${font} ${size} Tf 1 0 0 1 ${xx.toFixed(1)} ${(yy == null ? y : yy).toFixed(1)} Tm (${pdfText(value)}) Tj ET`);
    };
    const line2 = (gap = 15) => {
      y -= gap;
    };
    const rule = (gap = 10, shade = "0.78 0.78 0.78") => {
      ops.push(`${shade} RG 0.7 w ${M2} ${y.toFixed(1)} m ${RIGHT2} ${y.toFixed(1)} l S`);
      y -= gap;
    };
    const flushPage = () => {
      ops.push(`0.78 0.78 0.78 RG 0.7 w ${M2} 62 m ${RIGHT2} 62 l S`);
      ops.push(`BT 0.45 0.45 0.45 rg /F1 7.5 Tf 1 0 0 1 ${M2} 50 Tm (${pdfText("Tiger Striped \xB7 Alberta \xB7 Statement of account")}) Tj ET`);
      ops.push(`BT 0.45 0.45 0.45 rg /F1 7.5 Tf 1 0 0 1 ${RIGHT2 - 40} 50 Tm (page ${pages.length + 1}) Tj ET`);
      pages.push(ops.join("\n"));
      ops = [];
    };
    const newPage = () => {
      flushPage();
      const slim = pdfBrandSlim({ right: `${customer.name} \xB7 statement continued` });
      ops.push(...slim.ops);
      y = slim.bottom - 14;
    };
    const ensure3 = (need = 20) => {
      if (y - need < BOTTOM) newPage();
    };
    const shortDate = (v) => {
      const s = String(v || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      return new Date(`${s}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    };
    const cols = [[62, "left"], [52, "left"], [212, "left"], [58, "right"], [58, "right"], [62, "right"]];
    const atX = (i) => M2 + cols.slice(0, i).reduce((sum8, c) => sum8 + c[0], 0);
    const rowCells = (cells, { bold = false, size = 8.5, color = "0 0 0" } = {}) => {
      ensure3(16);
      cells.forEach((cell, i) => {
        const col = cols[i];
        if (!col) return;
        const text = String(cell == null ? "" : cell);
        if (!text) return;
        const room = col[0] - 6;
        let out = text;
        if (textWidth(out, size, bold) > room) {
          while (out.length > 3 && textWidth(out, size, bold) > room - 8) out = out.slice(0, -1);
          out = `${out}..`;
        }
        const x = col[1] === "right" ? atX(i) + col[0] - textWidth(out, size, bold) : atX(i);
        write(out, { size, bold, x, color });
      });
      line2(size + 4.5);
    };
    const brand = pdfBrandHeader({ office: pdfOfficeDetails() });
    ops.push(...brand.ops);
    y = brand.bottom;
    write("Statement of account", { size: 21, bold: true });
    write(`As at ${shortDate(data.asOf || todayISO())}`, { size: 9, align: "right", color: "0.35 0.35 0.35" });
    line2(18);
    write(customer.name, { size: 11, bold: true });
    write(period.label || `${shortDate(period.from)} to ${shortDate(period.to)}`, { size: 9, align: "right", color: "0.35 0.35 0.35" });
    line2(14);
    if (customer.email) {
      write(customer.email, { size: 9, color: "0.35 0.35 0.35" });
      line2(12);
    }
    if (customer.address) {
      write(customer.address, { size: 9, color: "0.35 0.35 0.35" });
      line2(12);
    }
    line2(12);
    rule(12);
    rowCells(["DATE", "REFERENCE", "DETAIL", "BILLED", "PAID", "BALANCE"], { bold: true, size: 7.5, color: "0.45 0.45 0.45" });
    rule(8, "0.86 0.86 0.86");
    if (Math.abs(Number(data.opening) || 0) > 5e-3) {
      rowCells(["", "", "Balance brought forward", "", "", moneyPdf2(data.opening)], { color: "0.35 0.35 0.35" });
    }
    if (!lines.length) {
      rowCells(["", "", "Nothing billed in this period", "", "", ""], { color: "0.45 0.45 0.45" });
    }
    lines.forEach((l) => {
      rowCells([shortDate(l.date), l.ref || "", l.desc || "", l.debit ? moneyPdf2(l.debit) : "", l.credit ? moneyPdf2(l.credit) : "", moneyPdf2(l.balance)]);
    });
    rule(10);
    rowCells(["", "", "Total billed", moneyPdf2(totals.billed), "", ""], { bold: true });
    rowCells(["", "", "Total paid", "", moneyPdf2(totals.paid), ""], { bold: true });
    rule(10);
    rowCells(["", "", "Balance due", "", "", moneyPdf2(totals.closing)], { bold: true, size: 9.5 });
    line2(10);
    if (aging.length) {
      ensure3(70);
      rule(14);
      write("HOW OLD THE BALANCE IS", { size: 8, bold: true, color: "0.35 0.35 0.35" });
      line2(15);
      const width = WIDTH / aging.length;
      aging.forEach((bucket, i) => {
        const x = M2 + i * width;
        write(bucket.label, { size: 7.5, x, color: "0.45 0.45 0.45" });
        write(moneyPdf2(bucket.amount), { size: 10, bold: true, x, yy: y - 12 });
      });
      line2(28);
    }
    if (Number(data.overdue) > 5e-3) {
      ensure3(28);
      write(`${moneyPdf2(data.overdue)} of this balance is past its due date.`, { size: 9, bold: true });
      line2(14);
    }
    ensure3(60);
    rule(14);
    wrap(data.terms || "Payment is due 28 days from the invoice date.", 8.5, WIDTH).forEach((rowText) => {
      write(rowText, { size: 8.5, color: "0.35 0.35 0.35" });
      line2(11);
    });
    write("Questions about this statement? Reply to the office and it will be looked at the same day.", { size: 8, color: "0.45 0.45 0.45" });
    line2(11);
    flushPage();
    return pdfBytesFromPages(pages.length ? pages : [""], pdfBrandImages(), { title: `Statement of account ${(data.customer && data.customer.name) || ""}`.trim() });
  }
  function statementPdfName(data = {}) {
    const who = String((data.customer && data.customer.name) || "customer").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "customer";
    const day = String(data.asOf || "").slice(0, 10) || "statement";
    return `Tiger-Striped-Statement-${who}-${day}.pdf`;
  }
  function saveStatementPdf(data = {}) {
    const blob = new Blob([buildStatementPdf(data)], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = statementPdfName(data);
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4e3);
    return a.download;
  }

