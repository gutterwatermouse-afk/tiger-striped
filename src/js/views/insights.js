  // files/js/views/insights.js
  var invoiceTotal2 = (i) => {
    const stored = Number(i.total);
    if (Number.isFinite(stored) && stored > 0) return round2(stored);
    const amount = round2(Number(i.amount) || 0);
    return round2(amount + round2(amount * 0.05));
  };
  var invoicePaid2 = (i) => {
    if (!i) return 0;
    const total = invoiceTotal2(i);
    const recorded = Number(i.amountPaid);
    const amountPaid = Number.isFinite(recorded) && recorded > 0 ? recorded : 0;
    if (i.status === "paid") return round2(Math.min(total, amountPaid > 0 ? amountPaid : total));
    const deposit = i.depositPaidAt ? round2(Math.min(total, Number(i.depositAmountPaid) || 0)) : 0;
    const part = Array.isArray(i.payments) ? round2(i.payments.reduce((n4, p) => n4 + (Number(p && p.amount) || 0), 0)) : 0;
    return round2(Math.min(total, Math.max(amountPaid, deposit + part)));
  };
  var invoiceValue2 = (i) => round2(Math.max(0, invoiceTotal2(i) - invoicePaid2(i)));
  var withGst2 = (amount) => {
    const base = round2(Number(amount) || 0);
    return round2(base + round2(base * 0.05));
  };
  var paidInvoice = (i) => i && (i.status === "paid" || i.paidAt);
  var openJob = (w) => !w.completedAt && !w.archivedAt;
  var daysBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 864e5));
  var monthKey2 = (d) => {
    const x = d ? new Date(d) : /* @__PURE__ */ new Date();
    if (Number.isNaN(x.getTime())) return "";
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
  };
  var metric = (label, value, sub, tone = "") => `<div class="card">
  <div class="tiny dim" style="text-transform:uppercase;letter-spacing:.06em;font-weight:650">${esc(label)}</div>
  <div style="font-size:27px;font-weight:760;letter-spacing:-.02em;margin-top:4px" class="num">${value}</div>
  <div class="small muted mt4">${sub}</div>
  ${tone ? `<div class="mt8">${badge(tone.text, tone.kind || "muted")}</div>` : ""}
</div>`;
  function ownerDashboard() {
    const s2 = get();
    const orders = s2.roofing?.workOrders || [];
    const estimates2 = s2.roofing?.estimates || [];
    const invoices = s2.invoices || [];
    const contractors = s2.roofing?.contractors || [];
    const now = Date.now();
    const quoted = estimates2.filter((e) => e.sentAt || e.quoteId);
    const signed2 = quoted.filter((e) => e.signedAt);
    const pipelineRows = quoted.filter((e) => !e.signedAt);
    /* The office counts the quotes and adds up the money with customers, so the
       conversion and the pipeline cover every quote and not the page of quotes
       this device holds. */
    const officeQuotes = typeof officeEstimateSums === "function" ? officeEstimateSums() : null;
    const quotedCount = officeQuotes && officeQuotes.quoted != null ? officeQuotes.quoted : quoted.length;
    const signedCount = officeQuotes && officeQuotes.signed != null ? officeQuotes.signed : signed2.length;
    const openQuotes = Math.max(0, quotedCount - signedCount);
    const pipeline = officeQuotes && officeQuotes.pipelineSigning != null ? officeQuotes.pipelineSigning : round2(pipelineRows.reduce((n4, e) => n4 + withGst2(e.estimate), 0));
    const conversion = quotedCount ? Math.round(signedCount / quotedCount * 100) : 0;
    const acceptanceDays = officeQuotes && officeQuotes.acceptDays != null && signedCount ? Math.round(officeQuotes.acceptDays / signedCount) : signed2.length ? Math.round(signed2.reduce((n4, e) => n4 + daysBetween(e.sentAt || e.createdAt || e.signedAt, e.signedAt), 0) / signed2.length) : 0;
    const unpaid = invoices.filter((i) => invoiceValue2(i) > 5e-3);
    const outstanding = round2(unpaid.reduce((n4, i) => n4 + invoiceValue2(i), 0));
    /* The office adds up every invoice it holds, so the money and the count here
       are exact on a device that has read only a page. */
    const officeSumsNow = typeof officeInvoiceSums === "function" ? officeInvoiceSums() : null;
    const officeOutstanding = officeSumsNow ? officeSumsNow.outstanding : outstanding;
    const officeUnpaid = officeSumsNow ? officeSumsNow.unpaidCount : unpaid.length;
    const held = [
      { label: "Current", max: 30, rows: [] },
      { label: "31\u201360 days", max: 60, rows: [] },
      { label: "61\u201390 days", max: 90, rows: [] },
      { label: "90+ days", max: Infinity, rows: [] }
    ];
    unpaid.forEach((i) => {
      const age = daysBetween(i.issued || i.createdAt || (/* @__PURE__ */ new Date()).toISOString(), (/* @__PURE__ */ new Date()).toISOString());
      const bucket = held.find((b) => age <= b.max) || held[held.length - 1];
      bucket.rows.push({ ...i, age });
    });
    /* The office adds up the owed money by age, so the buckets cover every
       invoice and not the page this device holds. Each bucket is the money still
       owed, so the four add up to the outstanding figure above. */
    const officeAging = typeof officeAgingSums === "function" ? officeAgingSums() : null;
    const buckets = officeAging ? [
      { label: "Current", max: 30, value: officeAging.current, count: officeAging.currentCount },
      { label: "31\u201360 days", max: 60, value: officeAging.days31, count: officeAging.days31Count },
      { label: "61\u201390 days", max: 90, value: officeAging.days61, count: officeAging.days61Count },
      { label: "90+ days", max: Infinity, value: officeAging.days90, count: officeAging.days90Count }
    ] : held.map((b) => ({
      label: b.label,
      max: b.max,
      value: round2(b.rows.reduce((n4, i) => n4 + invoiceValue2(i), 0)),
      count: b.rows.length
    }));
    const over60 = round2(buckets.filter((b) => b.max > 60).reduce((n4, b) => n4 + b.value, 0));
    const settled = orders.filter((w) => w.jobProfit != null && w.contractorPaidAmount != null);
    const settledRevenue = (w) => {
      const invs = invoices.filter((i) => i.woId === w.id);
      const billed = round2(invs.reduce((n4, i) => n4 + (Number(i.amount) || 0), 0));
      return billed > 0 ? billed : round2(Number(w.estimate) || 0);
    };
    const byTrade = {};
    settled.forEach((w) => {
      const key = tradeLabel(w);
      byTrade[key] = byTrade[key] || { trade: key, revenue: 0, labour: 0, profit: 0, jobs: 0 };
      byTrade[key].revenue += settledRevenue(w);
      byTrade[key].labour += Number(w.contractorPaidAmount) || 0;
      byTrade[key].profit += Number(w.jobProfit) || 0;
      byTrade[key].jobs += 1;
    });
    /* The office adds up every settled job it holds, trade by trade too, so the
       profit and the trade table do not depend on the jobs this device has read. */
    const officeJobs = typeof officeJobSums === "function" ? officeJobSums() : null;
    const officeSettled = officeJobs && officeJobs.settled ? officeJobs.settled : null;
    const settledCount = officeSettled ? officeSettled.count : settled.length;
    const tradeRows2 = officeSettled && officeSettled.byTrade ? Object.entries(officeSettled.byTrade).map(([trade, value]) => ({ trade: tradeLabel(trade), jobs: value.jobs, revenue: value.revenue, labour: value.labour, profit: value.profit })).sort((a, b) => b.revenue - a.revenue) : Object.values(byTrade).sort((a, b) => b.revenue - a.revenue);
    const totalProfit = officeSettled ? officeSettled.profit : round2(settled.reduce((n4, w) => n4 + (Number(w.jobProfit) || 0), 0));
    const totalRevenue = officeSettled ? officeSettled.revenue : round2(settled.reduce((n4, w) => n4 + settledRevenue(w), 0));
    const companyMargin = totalRevenue ? Math.round(totalProfit / totalRevenue * 100) : 0;
    /* The office adds up the fees it raised, by invoice month and by the month
       the money came in, so the fee card covers every invoice and not the page
       this device holds. The office's month is used for the heading too, so the
       card and the table always talk about the same month. */
    const officeFees = typeof officeFeeSums === "function" ? officeFeeSums() : null;
    const thisMonth = officeFees && officeFees.month ? officeFees.month : monthKey2(/* @__PURE__ */ new Date());
    const monthName = (/* @__PURE__ */ new Date(`${thisMonth}-02T12:00:00`)).toLocaleString("en-CA", { month: "long" });
    const feeInvoices = invoices.filter((i) => Number(i.procurement) > 0 || Number(i.officeFee) > 0);
    const feeSum = (list2) => round2(list2.reduce((n4, i) => n4 + (Number(i.procurement) || 0), 0));
    const feeBilledRows = feeInvoices.filter((i) => monthKey2(i.issued) === thisMonth);
    const feeCollectedRows = feeInvoices.filter((i) => paidInvoice(i) && monthKey2(i.paidAt || i.issued) === thisMonth);
    const feeToCollectRows = feeBilledRows.filter((i) => !paidInvoice(i));
    const feeMonth = officeFees && officeFees.months ? officeFees.months[thisMonth] || {} : null;
    const feeCollected = feeMonth ? round2(Number(feeMonth.collected) || 0) : feeSum(feeCollectedRows);
    const feeBilled = feeMonth ? round2(Number(feeMonth.procurement) || 0) : feeSum(feeBilledRows);
    const feeToCollect = feeMonth ? round2(Number(feeMonth.unpaid) || 0) : feeSum(feeToCollectRows);
    const feeBilledJobs = feeMonth ? Number(feeMonth.jobs) || 0 : feeBilledRows.length;
    const year = thisMonth.slice(0, 4);
    const feeYear = officeFees && officeFees.months ? round2(Object.entries(officeFees.months).filter(([key]) => key.slice(0, 4) === year).reduce((n4, [, part]) => n4 + (Number(part.collected) || 0), 0)) : feeSum(feeInvoices.filter((i) => paidInvoice(i) && monthKey2(i.paidAt || i.issued).slice(0, 4) === year));
    const feeMonths = Array.from({ length: 12 }, (_, i) => {
      const key = `${year}-${String(i + 1).padStart(2, "0")}`;
      const label = (/* @__PURE__ */ new Date(`${key}-02T12:00:00`)).toLocaleString("en-CA", { month: "short" });
      if (officeFees && officeFees.months) {
        const part = officeFees.months[key] || {};
        return { key, label, procurement: round2(Number(part.procurement) || 0), office: round2(Number(part.office) || 0), total: round2(Number(part.total) || 0), jobs: Number(part.jobs) || 0 };
      }
      const rows = feeInvoices.filter((inv) => monthKey2(inv.issued) === key);
      return {
        key,
        label,
        procurement: feeSum(rows),
        office: round2(rows.reduce((n4, inv) => n4 + (Number(inv.officeFee) || 0), 0)),
        total: round2(feeSum(rows) + rows.reduce((n4, inv) => n4 + (Number(inv.officeFee) || 0), 0)),
        jobs: rows.length
      };
    });
    const feeMonthsTotal = round2(feeMonths.reduce((n4, m) => n4 + m.total, 0));
    const feeMonthsPeak = Math.max(1, ...feeMonths.map((m) => m.total));
    /* The partner response table: the office counts every bid a partner placed
       and every job they won over every job it holds, and names each partner, so
       a device that has read a page still lists the whole table. The rating still
       comes from the partner record this device holds. */
    const officePartners = typeof officePartnerSums === "function" ? officePartnerSums() : null;
    const partnerRows = (officePartners && Array.isArray(officePartners.rows) && officePartners.rows.length ? officePartners.rows.map((r2) => {
      const one = contractors.find((c) => c && c.id === r2.id) || {};
      const bids = Number(r2.bids) || 0;
      const wins = Number(r2.wins) || 0;
      const name = r2.name || one.company || one.name || r2.id;
      return { c: { id: r2.id, company: name, name, city: r2.city || one.city || "", rating: one.rating }, bids, wins, winRate: bids ? Math.round(wins / bids * 100) : 0, wonValue: 0, rating: Number(one.rating) || 0 };
    }) : contractors.map((c) => {
      const bids = orders.flatMap((w) => (w.auction?.bids || []).filter((b) => b.contractorId === c.id).map((b) => ({ ...b, woId: w.id })));
      const wins = orders.filter((w) => w.auction?.winnerId === c.id).length;
      const wonValue = orders.filter((w) => w.auction?.winnerId === c.id).reduce((n4, w) => n4 + (Number(w.contractorPaidAmount) || 0), 0);
      return { c, bids: bids.length, wins, winRate: bids.length ? Math.round(wins / bids.length * 100) : 0, wonValue, rating: Number(c.rating) || 0 };
    })).sort((a, b) => b.bids - a.bids).slice(0, 8);
    const partnerCount = officePartners && Number(officePartners.total) > 0 ? Number(officePartners.total) : contractors.length;
    const officeJobsRisk = typeof officeJobSums === "function" ? officeJobSums() : null;
    /* The job cards come from the office too, the jobs with the most flags first,
       so a device that has read a page still lists the jobs that need a look. */
    const officeRiskCards = officeJobsRisk && Array.isArray(officeJobsRisk.riskRows) && officeJobsRisk.riskRows.length ? officeJobsRisk.riskRows : null;
    const pageRiskRows = orders.filter(openJob).map((w) => {
      const age = w.quoteAcceptedAt ? daysBetween(w.quoteAcceptedAt, (/* @__PURE__ */ new Date()).toISOString()) : 0;
      const invoice = invoices.find((i) => i.woId === w.id && !paidInvoice(i));
      const invoiceAge = invoice ? daysBetween(invoice.issued || invoice.createdAt || (/* @__PURE__ */ new Date()).toISOString(), (/* @__PURE__ */ new Date()).toISOString()) : 0;
      const flags = [];
      if (!w.auction?.winnerId && age >= 3) flags.push(`No partner after ${age} days`);
      if (w.auction?.winnerId && !w.contractorPaidAt && age >= 21) flags.push(`Open ${age} days`);
      if (invoiceAge > 30) flags.push(`Invoice ${invoiceAge} days old`);
      return { w, flags };
    }).filter((r) => r.flags.length).sort((a, b) => b.flags.length - a.flags.length);
    const riskRows = officeRiskCards ? officeRiskCards.map((r2) => ({ w: { id: r2.id, address: r2.address, customer: r2.customer }, flags: Array.isArray(r2.flags) ? r2.flags : [] })) : pageRiskRows;
    /* The jobs at risk count comes from the office, which holds every job, so a
       device that has read a page still shows how many jobs need a look. */
    const riskCount = officeJobsRisk && officeJobsRisk.atRisk != null ? Number(officeJobsRisk.atRisk) || 0 : riskRows.length;
    return { title: "Owner dashboard", eyebrow: "Decision dashboard", html: `<div class="page-head">
    <div><h1>${icon("chart")}Owner dashboard</h1><p class="muted">Where the money, the pipeline and the partners actually stand. Calculated live from the company records \u2014 no separate spreadsheet.</p></div>
    <div class="right"><a class="btn primary sm" href="#/insights">${icon("spark")}AI insights</a><a class="btn ghost sm" href="#/money">Open money</a><a class="btn ghost sm" href="#/reviews">Reviews</a></div>
  </div>

  <div class="grid g4 mt18 owner-dash-grid">
    ${metric("Quotes with customers", money(pipeline), `${openQuotes} open quote${openQuotes === 1 ? "" : "s"} \xB7 ${signedCount} of ${quotedCount} accepted`, { text: `${conversion}% accepted`, kind: conversion >= 50 ? "ok" : "warn" })}
    ${metric("Average time to accept", `${acceptanceDays} day${acceptanceDays === 1 ? "" : "s"}`, "From the quote reaching the customer to the signature")}
    ${metric("Outstanding invoices", money(officeOutstanding), `${officeUnpaid} unpaid \xB7 ${money(over60)} over 60 days`, { text: over60 ? "Collect the old ones first" : "Nothing past 60 days", kind: over60 ? "bad" : "ok" })}
    ${metric("Settled job profit", money(totalProfit), `${settledCount} settled job${settledCount === 1 ? "" : "s"} \xB7 ${companyMargin}% of job revenue`, { text: companyMargin < 0 ? "Losing money" : "Gross contribution", kind: companyMargin < 0 ? "bad" : "ok" })}
    ${metric(`Procurement fees \xB7 ${monthName}`, money(feeCollected), `${money(feeBilled)} billed on ${feeBilledJobs} job${feeBilledJobs === 1 ? "" : "s"} \xB7 ${money(feeToCollect)} still to collect \xB7 ${money(feeYear)} collected this year`, { text: `${Math.round(procurementPct(s2) * 1e3) / 10}% of materials \xB7 kept by Tiger`, kind: "ok" })}
  </div>

  <div class="card mt18">
    <div class="card-head"><h3>${icon("chart")}Fees by month \xB7 ${year}</h3><div class="right">${badge(`${money(feeMonthsTotal)} raised this year`, feeMonthsTotal ? "ok" : "muted")}</div></div>
    <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Month</th><th class="r">Jobs</th><th class="r">Procurement</th><th class="r">Office fee</th><th class="r">Total</th><th style="width:32%">Share of the year</th></tr></thead><tbody>
      ${feeMonths.map((m) => `<tr${m.total ? "" : ' class="muted"'}>
        <td><b>${esc(m.label)}</b></td>
        <td class="r num">${m.jobs || "\u2014"}</td>
        <td class="r num">${m.procurement ? money(m.procurement) : "\u2014"}</td>
        <td class="r num">${m.office ? money(m.office) : "\u2014"}</td>
        <td class="r num"><b>${m.total ? money(m.total) : "\u2014"}</b></td>
        <td>${m.total ? bar(m.total, feeMonthsPeak, "tiger", true, false) : ""}</td>
      </tr>`).join("")}
    </tbody></table></div>
    <div class="tiny dim mt10">Every fee raised on an invoice in that month: the materials procurement fee and the flat office fee. Paid and unpaid invoices both count, because the fee is earned when the job is billed. The office adds these figures up over every invoice it holds, so a device that has read a page still shows the whole year. The bars are scaled to the best month of the year.</div>
  </div>

  <div class="grid g2 mt18">
    <div class="card">
      <div class="card-head"><h3>${icon("wallet")}Margin by trade</h3><div class="right">${badge("Settled jobs only", "muted")}</div></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Trade</th><th class="r">Jobs</th><th class="r">Revenue</th><th class="r">Labour paid</th><th class="r">Profit</th><th class="r">Margin</th></tr></thead><tbody>
        ${tradeRows2.length ? tradeRows2.map((r) => {
      const pct3 = r.revenue ? Math.round(r.profit / r.revenue * 100) : 0;
      return `<tr><td><b>${esc(r.trade)}</b></td><td class="r num">${r.jobs}</td><td class="r num">${money(r.revenue)}</td><td class="r num">${money(r.labour)}</td><td class="r num" style="color:${r.profit < 0 ? "var(--bad)" : "var(--ok)"}">${money(r.profit)}</td><td class="r num">${pct3}%</td></tr>`;
    }).join("") : `<tr><td colspan="6" class="tiny dim">No settled jobs yet. Profit appears here after a job is paid out.</td></tr>`}
      </tbody></table></div>
      <div class="tiny dim mt10">Profit follows the book's own formula: invoice \u2212 labour \u2212 ordered materials (takeoff quantities including waste) \u2212 the 8% sales commission. Unpaid jobs stay out instead of being estimated. The office adds these figures up over every settled job it holds, so a device that has read a page still shows the whole company.</div>
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon("clock")}Receivables aging</h3><div class="right">${badge(money(officeOutstanding), officeOutstanding ? "warn" : "ok")}</div></div>
      <div class="col gap10">
        ${buckets.map((b) => {
      const value = round2(b.value);
      const pct3 = officeOutstanding ? Math.round(value / officeOutstanding * 100) : 0;
      return `<div><div class="between small"><span>${b.label}</span><b class="num">${money(value)} <span class="tiny dim">(${b.count})</span></b></div><div class="mt6">${bar(pct3, 100, b.max > 60 ? "bad" : b.max > 30 ? "warn" : "viking", true, false)}</div></div>`;
    }).join("")}
      </div>
      <div class="btn-row mt14"><a class="btn ghost sm" href="#/roofing-documents">${icon("file")}Open invoices</a></div>
    </div>
  </div>

  <div class="grid g2 mt18">
    <div class="card">
      <div class="card-head"><h3>${icon("users")}Partner response</h3><div class="right">${badge(`${partnerCount} partner${partnerCount === 1 ? "" : "s"}`, "viking")}</div></div>
      <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Partner</th><th class="r">Bids</th><th class="r">Wins</th><th class="r">Win rate</th><th class="r">Rating</th></tr></thead><tbody>
        ${partnerRows.length ? partnerRows.map((r) => `<tr><td><b>${esc(r.c.company || r.c.name || r.c.id)}</b><div class="tiny dim">${esc(r.c.city || "")}</div></td><td class="r num">${r.bids}</td><td class="r num">${r.wins}</td><td class="r num">${r.winRate}%</td><td class="r num">${r.rating ? r.rating.toFixed(2) : "\u2014"}</td></tr>`).join("") : `<tr><td colspan="5" class="tiny dim">No partners yet.</td></tr>`}
      </tbody></table></div>
      <div class="tiny dim mt10">Bids that came in, jobs won, and the rating the review program keeps. The office counts every bid and every win over every job it holds, so a device that has read a page still lists the whole table. The rating comes from the partner record this device holds. A partner with bids but no wins needs a call, not another auction.</div>
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon("alert")}Jobs at risk</h3><div class="right">${riskCount ? badge(`${riskCount} to look at`, "warn") : badge("Nothing stuck", "ok")}</div></div>
      <div class="col gap10">
        ${riskRows.length ? riskRows.slice(0, 6).map((r) => `<div style="border:1px solid var(--line);border-radius:10px;padding:10px 12px">
          <div class="between wrap" style="gap:6px"><a href="#/job/${esc(r.w.id)}" class="small" style="font-weight:650">${esc(r.w.id)} \xB7 ${esc(r.w.address)}</a><span class="tiny dim">${esc(r.w.customer || "")}</span></div>
          <div class="tiny mt6" style="color:var(--warn)">${r.flags.map(esc).join(" \xB7 ")}</div>
        </div>`).join("") : `<div class="small muted">No job is waiting on a partner, an invoice or a payout longer than the thresholds.</div>`}
      </div>
      <div class="tiny dim mt10">The office counts every open job against the three rules \u2014 no partner after 3 days, payout open after 21 days, an unpaid invoice older than 30 days \u2014 and lists the jobs with the most flags first. The cards above are the first jobs the office names.</div>
      <div class="btn-row mt12"><a class="btn ghost sm" href="#/work-orders">${icon("hammer")}Open work orders</a></div>
    </div>
  </div>

  <div class="note mt18">${icon("shield")}This dashboard reads the same records as Money, Work orders and Reviews. It never edits or pays anything \u2014 use the linked pages for the action, where the permission and audit trail apply.</div>` };
  }

  /* ============ AI insights, subject by subject ============ */
  var aiInsightRunning = false;
  var aiInsightAutoDay = "";
  var aiInsightDayKey = (d) => {
    const x = d ? new Date(d) : /* @__PURE__ */ new Date();
    if (Number.isNaN(x.getTime())) return "";
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  };
  var aiInsightPlural = (n4, one, many) => `${numFmt(Number(n4) || 0)} ${Number(n4) === 1 ? one : many || `${one}s`}`;
  var aiInsightFacts = () => {
    const out = {};
    const add = (id, lines) => { out[id] = (Array.isArray(lines) ? lines : []).filter(Boolean); };
    try {
      const s2 = get();
      const roof = s2.roofing || {};
      const jobs = Array.isArray(roof.workOrders) ? roof.workOrders : [];
      const invoices = Array.isArray(s2.invoices) ? s2.invoices : [];
      const estimates2 = Array.isArray(roof.estimates) ? roof.estimates : [];
      const quoteRequests = Array.isArray(roof.quoteRequests) ? roof.quoteRequests : [];
      const customers = Array.isArray(s2.customers) ? s2.customers : [];
      const contractors = Array.isArray(roof.contractors) ? roof.contractors : [];
      const docs = Array.isArray(roof.documents) ? roof.documents : [];
      const receipts = Array.isArray(roof.receipts) ? roof.receipts : [];
      const escrows = Array.isArray(s2.escrows) ? s2.escrows : [];
      const alerts = Array.isArray(s2.alerts) ? s2.alerts : [];
      const staff = Array.isArray(s2.staffAccounts) ? s2.staffAccounts : [];
      const safety = Array.isArray(roof.safetySignoffs) ? roof.safetySignoffs : [];
      const disputes = Array.isArray(roof.disputes) ? roof.disputes : [];
      const pos = Array.isArray(s2.purchaseOrders) ? s2.purchaseOrders : Array.isArray(roof.purchaseOrders) ? roof.purchaseOrders : [];
      const audit = Array.isArray(s2.audit) ? s2.audit : [];
      const sum = (rows, fn) => round2(rows.reduce((n4, x) => n4 + (Number(fn(x)) || 0), 0));
      const invTotal = (i) => typeof invoiceTotal2 === "function" ? invoiceTotal2(i) : round2((Number(i.amount) || 0) * 1.05);
      const invOwed = (i) => typeof invoiceValue2 === "function" ? invoiceValue2(i) : invTotal(i);
      const paid = (i) => typeof paidInvoice === "function" ? paidInvoice(i) : Boolean(i && (i.status === "paid" || i.paidAt));
      const todayKey = aiInsightDayKey();
      const monthStart = /* @__PURE__ */ new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const inMonth = (d) => {
        const t = new Date(d || 0).getTime();
        return Number.isFinite(t) && t > 0 && t >= monthStart.getTime();
      };
      const completed = (w) => Boolean(w && (w.completedAt || String(w.status || "").toLowerCase() === "completed"));
      const openJobs = jobs.filter((w) => w && !completed(w) && !w.archivedAt);
      const doneJobs = jobs.filter(completed);
      const unpaid = invoices.filter((i) => invOwed(i) > 5e-3);
      const outstanding = round2(unpaid.reduce((n4, i) => n4 + invOwed(i), 0));
      const overdue = unpaid.filter((i) => {
        const t = new Date(i.issued || i.createdAt || 0).getTime();
        return Number.isFinite(t) && t > 0 && Date.now() - t > 30 * 864e5;
      });
      const totalInvoiced = sum(invoices, invTotal);
      const paidTotal = sum(invoices.filter(paid), (i) => invTotal(i));
      const monthInvoices = invoices.filter((i) => inMonth(i.issued || i.createdAt));
      const monthInvoiced = sum(monthInvoices, invTotal);
      const ledger = (() => {
        try { return typeof trialBalance === "function" ? trialBalance() : null; } catch (err) { return null; }
      })();
      const ledgerRows = ledger && Array.isArray(ledger.rows) ? ledger.rows.length : 0;
      const ledgerBalanced = Boolean(ledger && ledger.balanced);
      const ratings = contractors.map((c) => Number(c && c.rating) || 0).filter((x) => x > 0);
      const avgRating = ratings.length ? (ratings.reduce((n4, x) => n4 + x, 0) / ratings.length).toFixed(2) : "0.00";
      const held = escrows.filter((e) => e && String(e.status || "") === "held");
      const released = escrows.filter((e) => e && String(e.status || "") === "released");
      const todaySafety = safety.filter((x) => String(x && (x.date || x.at) || "").slice(0, 10) === todayKey).length;
      const posts = (() => {
        try { return Array.isArray(s2.tradesbook?.posts) ? s2.tradesbook.posts : Array.isArray(roof.tradesbook?.posts) ? roof.tradesbook.posts : []; } catch (err) { return []; }
      })();
      const messages = (() => {
        try { return Array.isArray(s2.messenger?.threads) ? s2.messenger.threads.length : Array.isArray(roof.messenger?.threads) ? roof.messenger.threads.length : 0; } catch (err) { return 0; }
      })();
      const store = s2.store && typeof s2.store === "object" ? s2.store : {};
      const storeOrders = Array.isArray(store.orders) ? store.orders.length : 0;
      const payrollRuns = (() => {
        try { return Array.isArray(s2.payroll?.runs) ? s2.payroll.runs : Array.isArray(roof.payroll?.runs) ? roof.payroll.runs : []; } catch (err) { return []; }
      })();
      const subs = roof.subscriptions && typeof roof.subscriptions === "object" ? roof.subscriptions : {};
      const latestAudit = audit.slice().sort((a, b) => new Date(b && (b.at || b.when) || 0) - new Date(a && (a.at || a.when) || 0))[0] || null;
      const liveAuctions = jobs.filter((w) => w && w.auction && w.auction.status === "open").length;
      const totalBids = sum(jobs, (w) => (w.auction?.bids || []).length);

      add("today", [
        `${aiInsightPlural(openJobs.length, "open job")} and ${aiInsightPlural(doneJobs.length, "completed job")} on file.`,
        `Money still owed: ${money(outstanding)} across ${aiInsightPlural(unpaid.length, "unpaid invoice")}.`,
        `${aiInsightPlural(alerts.length, "notice")} in the inbox and ${aiInsightPlural(disputes.length, "dispute")} on file.`
      ]);
      add("morning", [
        `Invoiced this month: ${money(monthInvoiced)} across ${aiInsightPlural(monthInvoices.length, "invoice")}.`,
        `Collected against invoices: ${money(paidTotal)}; still owed: ${money(outstanding)}.`,
        `${aiInsightPlural(openJobs.length, "open job")}; ${aiInsightPlural(contractors.length, "partner")} on the roster.`
      ]);
      add("work-orders", [
        `${aiInsightPlural(jobs.length, "work order")}: ${openJobs.length} open and ${doneJobs.length} completed.`,
        `${aiInsightPlural(estimates2.length, "estimate")} on file; ${estimates2.filter((e) => e && (e.sentAt || e.quoteId)).length} sent to a customer.`,
        `Work value on file: ${money(sum(jobs, (w) => Number(w && w.estimate) || 0))} before GST.`
      ]);
      const openRequests = quoteRequests.filter((q) => q && !/won|lost|closed|accepted|declined|cancelled/i.test(String(q.status || "")));
      add("quotes", [
        `${aiInsightPlural(quoteRequests.length, "quote request")} on file; ${openRequests.length} still open.`,
        `${estimates2.filter((e) => e && (e.sentAt || e.quoteId) && !e.signedAt).length} sent quote(s) waiting for a customer signature.`
      ]);
      add("auctions", [
        `${aiInsightPlural(liveAuctions, "auction")} open now; ${aiInsightPlural(totalBids, "bid")} placed across all jobs.`,
        `${jobs.filter((w) => w && w.auction && w.auction.status && w.auction.status !== "open" && !w.auction.winnerId && !completed(w)).length} closed auction(s) without a winner yet.`
      ]);
      add("jobs", [
        `${aiInsightPlural(openJobs.length, "job")} in progress; ${jobs.filter((w) => w && !completed(w) && !w.auction?.winnerId).length} still waiting for a partner.`,
        `${doneJobs.filter((w) => inMonth(w.completedAt)).length} job(s) completed this month.`,
        `${aiInsightPlural(safety.filter((x) => inMonth(x && (x.at || x.date))).length, "safety sign-off")} filed this month.`
      ]);
      add("customers", [
        `${aiInsightPlural(customers.length, "customer")} on file; ${customers.filter((c) => c && c.email).length} with an email and ${customers.filter((c) => c && c.phone).length} with a phone number.`,
        `${aiInsightPlural(new Set(jobs.map((w) => String(w && w.customer || "").trim().toLowerCase()).filter(Boolean)).size, "customer name")} linked to work orders.`
      ]);
      add("partners", [
        `${aiInsightPlural(contractors.length, "partner")} on file; average rating ${avgRating} stars.`,
        `${contractors.filter((c) => c && (jobs.some((w) => w && w.auction?.winnerId === c.id) || jobs.some((w) => (w?.auction?.bids || []).some((b) => b && b.contractorId === c.id)))).length} partner(s) have bid or won at least one job.`
      ]);
      add("purchase-orders", [
        `${aiInsightPlural(pos.length, "purchase order")} on file worth ${money(sum(pos, (p) => Number(p && (p.total ?? p.amount ?? p.value)) || 0))}.`,
        `${pos.filter((p) => !/received|paid|closed|complete/i.test(String(p && p.status || ""))).length} purchase order(s) not marked received or paid.`
      ]);
      add("escrow", [
        `${aiInsightPlural(held.length, "escrow")} still held with ${money(sum(held, (e) => Number(e && (e.funded ?? e.amount)) || 0))} funded.`,
        `${aiInsightPlural(released.length, "escrow")} released totalling ${money(sum(released, (e) => Number(e && (e.releasedAmount ?? e.amount)) || 0))}.`,
        `${held.filter((e) => e && doneJobs.some((w) => w && w.id === e.woId)).length} held escrow(s) belong to a completed job.`
      ]);
      add("invoices", [
        `${aiInsightPlural(invoices.length, "invoice")} on file totalling ${money(totalInvoiced)} with GST.`,
        `${aiInsightPlural(unpaid.length, "unpaid invoice")} worth ${money(outstanding)}; ${overdue.length} older than 30 days.`,
        `${invoices.filter((i) => i && paid(i) && inMonth(i.paidAt || i.issued)).length} paid this month.`
      ]);
      add("accounting", [
        `Invoiced: ${money(totalInvoiced)}; collected: ${money(paidTotal)}; still owed: ${money(outstanding)}.`,
        `The books ${ledgerBalanced ? "balance" : ledgerRows ? "do not balance yet" : "have no ledger rows yet"}; ${aiInsightPlural(ledgerRows, "ledger account")} on file.`
      ]);
      add("accounting-portal", [
        `GST billed on invoices: ${money(sum(invoices, (i) => Number(i && i.gst) || round2((Number(i && i.amount) || 0) * 0.05)))}.`,
        `${aiInsightPlural(ledgerRows, "ledger account")} in the trial balance; debits ${ledgerBalanced ? "equal" : "do not equal"} credits.`
      ]);
      add("payroll", payrollRuns.length ? [
        `${aiInsightPlural(payrollRuns.length, "payroll run")} on record; ${aiInsightPlural(staff.length, "staff account")} on file.`,
        `Latest run total: ${money(Number(payrollRuns[0]?.total ?? payrollRuns[0]?.net ?? 0))}.`
      ] : [
        `${aiInsightPlural(staff.length, "staff account")} on file; no payroll run recorded yet.`,
        `${staff.filter((a) => a && a.trial).length} account(s) on a trial seat.`
      ]);
      add("receipts", [
        `${aiInsightPlural(receipts.length, "receipt")} on file totalling ${money(sum(receipts, (r) => Number(r && (r.total ?? r.amount)) || 0))}.`,
        `${receipts.filter((r) => inMonth(r && (r.at || r.date || r.createdAt))).length} added this month.`
      ]);
      add("documents", [
        `${aiInsightPlural(docs.length, "document")} filed; ${docs.filter((d) => inMonth(d && (d.at || d.uploadedAt || d.createdAt))).length} added this month.`,
        `${jobs.filter((w) => w && w.contract?.signedAt).length} signed customer contract(s) on file.`
      ]);
      add("supplier-prices", [
        `${aiInsightPlural(new Set(pos.map((p) => String(p && p.supplier || "").trim()).filter(Boolean)).size, "supplier")} appear on purchase orders; ${aiInsightPlural(pos.length, "purchase order")} can be compared with price records.`,
        `Work orders carry ${money(sum(jobs, (w) => sum(Array.isArray(w && w.materials) ? w.materials : [], (m) => (Number(m && m.qty) || 0) * (Number(m && m.cost) || 0))))} of material cost before waste.`
      ]);
      add("team", [
        `${aiInsightPlural(staff.length, "team account")} on file: ${staff.filter((a) => a && a.role === "admin").length} admin, ${staff.filter((a) => a && a.role === "sales").length} sales, ${staff.filter((a) => a && a.role === "worker").length} crew.`,
        `${staff.filter((a) => a && a.trial).length} account(s) on a free trial seat.`
      ]);
      add("subscriptions", [
        `Recurring revenue on record: ${money(Number(subs.mrr) || 0)} a month.`,
        `${aiInsightPlural(Array.isArray(subs.invoices) ? subs.invoices.length : 0, "subscription invoice")} on file; ${aiInsightPlural(Array.isArray(subs.history) ? subs.history.length : 0, "history point")} tracked.`
      ]);
      add("health-safety", [
        `${aiInsightPlural(safety.length, "safety sign-off")} on file; ${todaySafety} dated today.`,
        `${aiInsightPlural(Array.isArray(roof.incidents) ? roof.incidents.length : 0, "incident")} on file.`
      ]);
      add("messenger", [
        `${aiInsightPlural(messages, "message thread")} on record.`,
        `${aiInsightPlural(customers.length, "customer")} and ${aiInsightPlural(contractors.length, "partner")} can be messaged from the office.`
      ]);
      add("tradesbook", [
        `${aiInsightPlural(posts.length, "post")} in The Chalk Line; ${aiInsightPlural(sum(posts, (p) => Array.isArray(p && p.comments) ? p.comments.length : 0), "reply", "replies")} on them.`
      ]);
      add("store", [
        `${aiInsightPlural(storeOrders, "store order")} on file; store cash balance ${money(Number(store.funds) || 0)}.`
      ]);
      add("inbox", [
        `${aiInsightPlural(alerts.length, "notice")} on file; ${alerts.filter((a) => a && inMonth(a.at || a.createdAt)).length} created this month.`,
        `Latest notice: ${alerts.length ? String(alerts[alerts.length - 1]?.title || alerts[alerts.length - 1]?.body || "Notice on file").slice(0, 90) : "none yet"}.`
      ]);
      add("customer-portal", [
        `${aiInsightPlural(customers.length, "customer account")} on file; ${openJobs.length} job(s) in progress they can follow.`,
        `${customers.filter((c) => c && jobs.some((w) => w && String(w.customer || "").trim().toLowerCase() === String(c.name || "").trim().toLowerCase())).length} customer(s) linked by name to a job.`
      ]);
      add("crew-portal", [
        `${aiInsightPlural(staff.filter((a) => a && a.role === "worker").length, "crew login")} on file; ${todaySafety} safety sign-off(s) dated today.`,
        `${aiInsightPlural(openJobs.filter((w) => w && w.auction?.winnerId).length, "assigned job")} in progress with a partner.`
      ]);
      add("audit", [
        `${aiInsightPlural(audit.length, "audit entry", "audit entries")} on file.`,
        `Latest activity: ${latestAudit ? `${String(latestAudit.action || "Activity").slice(0, 70)} on ${aiInsightDayKey(latestAudit.at || latestAudit.when || latestAudit.date)}` : "none recorded yet"}.`
      ]);
      const finishes = typeof ROOF_FINISHES !== "undefined" && Array.isArray(ROOF_FINISHES) ? ROOF_FINISHES : [];
      const studio = roof.roofStudio && typeof roof.roofStudio === "object" ? roof.roofStudio : {};
      const designs = Array.isArray(studio.saved) ? studio.saved : [];
      const manualJobs = jobs.filter((w) => w && w.manual === true);
      const snapsTotal = estimates2.reduce((n4, e) => n4 + (Array.isArray(e && e.roofSnaps) ? e.roofSnaps.length : 0), 0);
      const topViews = estimates2.filter((e) => e && e.sitePhotos && e.sitePhotos.top).length + jobs.filter((w) => w && w.sitePhotos && w.sitePhotos.top).length;
      const scans = Array.isArray(s2.receiptScans) ? s2.receiptScans : [];
      const finishSorted = finishes.slice().sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
      const fam = (name) => finishes.filter((f) => f && f.family === name).length;
      const finishTypical = finishes.map((f) => Number(f && f.pricing && f.pricing.typical) || 0).filter((n4) => n4 > 0);
      add("roof-finishes", [
        `${aiInsightPlural(finishes.length, "roof finish", "roof finishes")} on file: ${fam("asphalt")} asphalt, ${fam("metal")} metal, ${fam("tile")} clay tile, ${fam("slate")} slate, ${fam("cedar")} cedar.`,
        finishSorted.length ? `Top scored: ${finishSorted.slice(0, 3).map((f) => `${f.label} (${Number(f.score).toFixed(1)}/10)`).join(", ")}.` : "No roof finishes on file yet.",
        finishTypical.length ? `Typical installed price runs from ${money(Math.min(...finishTypical))} to ${money(Math.max(...finishTypical))} per square.` : ""
      ]);
      add("roof3d", [
        `${aiInsightPlural(designs.length, "saved 3D design")} on file${studio.current ? "; a working design is open." : "; no working design is open."}`,
        `${aiInsightPlural(estimates2.filter((e) => e && e.roofLookup).length, "measured outline")} can feed the 3D model, blueprint and quote drawings.`
      ]);
      add("estimator", [
        `${aiInsightPlural(estimates2.length, "estimate")} on file; ${estimates2.filter((e) => e && e.signedAt).length} signed and ${estimates2.filter((e) => e && e.signedAt && !e.woId).length} signed with no work order yet.`,
        `Value on estimates: ${money(sum(estimates2, (e) => Number(e && e.estimate) || 0))} before GST; ${estimates2.filter((e) => e && e.sitePhotos && e.sitePhotos.top).length} carry a satellite top view.`
      ]);
      add("manual-estimate", [
        `${aiInsightPlural(manualJobs.length, "manual estimate")} on file worth ${money(sum(manualJobs, (w) => Number(w && w.estimate) || 0))} before GST.`,
        `${manualJobs.filter((w) => w && w.auction && w.auction.status === "open").length} posted to the auction feed.`
      ]);
      add("measure-roof", [
        `${aiInsightPlural(snapsTotal, "roof snap")} and ${aiInsightPlural(topViews, "overhead top view")} on file.`,
        `${aiInsightPlural(estimates2.filter((e) => e && Array.isArray(e.roofSnaps) && e.roofSnaps.length).length, "estimate")} measured from an on-roof picture.`
      ]);
      add("partner-receipts", [
        `${aiInsightPlural(scans.length, "partner receipt")} on file worth ${money(sum(scans, (r) => Number(r && (r.credited ?? r.total)) || 0))}.`,
        `${scans.filter((r) => r && !r.paidAt && Number(r.credited) > 0).length} waiting for the office to pay back; ${scans.filter((r) => r && r.paidAt).length} paid.`
      ]);
      if (typeof RENO_TRADES !== "undefined" && Array.isArray(RENO_TRADES)) {
        RENO_TRADES.forEach(([id, label]) => {
          const tradeJobs = jobs.filter((w) => w && String(w.trade || "") === id);
          const tradeOpen = tradeJobs.filter((w) => !completed(w)).length;
          const tradeDone = tradeJobs.filter(completed).length;
          add(`trade-${id}`, [
            tradeJobs.length ? `${aiInsightPlural(tradeJobs.length, "job")} on file for ${label}: ${tradeOpen} open and ${tradeDone} completed.` : `No ${label} job on file yet \u2014 the portal is ready for the first quote or work order.`,
            tradeJobs.length ? `Work value on file: ${money(sum(tradeJobs, (w) => Number(w.estimate) || 0))} before GST.` : ""
          ]);
        });
      }
    } catch (err) {
      /* Built-in facts never block the page; every card still shows its checks. */
    }
    return out;
  };
  var aiInsightReport = () => {
    let list2 = [];
    let report = null;
    try {
      list2 = typeof checks === "function" ? checks() : [];
      report = typeof buildReport === "function" ? buildReport(list2, typeof summary === "function" ? summary(list2) : {}) : null;
    } catch (err) {
      report = null;
    }
    return report;
  };
  var aiInsightSubjects = () => {
    const report = aiInsightReport();
    const facts = aiInsightFacts();
    const cached = get().reno?.insights || null;
    const aiMap = {};
    const dailyMap = {};
    if (cached && Array.isArray(cached.subjects)) cached.subjects.forEach((x) => { if (x && x.id) aiMap[x.id] = x; });
    const daily = get().reno?.report?.ai;
    if (daily && daily.status === "done" && Array.isArray(daily.findings)) {
      daily.findings.forEach((f) => {
        const label = String(f && f.portal || "").toLowerCase();
        if (label) dailyMap[label] = f;
      });
    }
    const portals = typeof RENO_PORTALS !== "undefined" && Array.isArray(RENO_PORTALS) ? RENO_PORTALS : [];
    return portals.map((p) => {
      const route = p.route || String(p.href || "").replace(/^#\//, "").split("?")[0];
      const page = typeof pageEntry === "function" ? pageEntry(route) : null;
      const href = page ? page.href : p.href || "#/insights";
      const label = p.id === "invoices" ? p.label : page ? page.label : p.label;
      const row = report && Array.isArray(report.portals) ? report.portals.find((x) => x && x.id === p.id) : null;
      const issues = row && Array.isArray(row.issues) ? row.issues : [];
      const dailyHit = dailyMap[String(p.label || "").toLowerCase()] || null;
      const ai = aiMap[p.id] || (dailyHit ? { id: p.id, severity: dailyHit.severity === "bad" ? "risk" : dailyHit.severity === "warn" ? "watch" : "ok", insight: dailyHit.finding || "", action: dailyHit.action || "", fromDaily: true } : null);
      return {
        id: p.id,
        label,
        href,
        status: row ? row.status : "ok",
        checked: row ? Number(row.checked) || 0 : 0,
        issues,
        facts: Array.isArray(facts[p.id]) ? facts[p.id] : [],
        ai,
        fromDaily: Boolean(ai && ai.fromDaily)
      };
    });
  };
  var aiInsightGroupOf = (id) => {
    const moneyIds = new Set(["today", "morning", "work-orders", "quotes", "auctions", "jobs", "purchase-orders", "escrow", "invoices", "accounting", "accounting-portal", "payroll", "receipts", "supplier-prices", "subscriptions", "roof-finishes", "roof3d", "estimator", "manual-estimate", "measure-roof", "partner-receipts"]);
    if (String(id).startsWith("trade-")) return "trades";
    if (moneyIds.has(id)) return "money";
    return "people";
  };
  var aiInsightIcon = (id) => {
    if (id === "today" || id === "morning") return "sun";
    if (id === "work-orders" || id === "jobs" || String(id).startsWith("trade-")) return "hammer";
    if (id === "quotes" || id === "invoices" || id === "documents") return "file";
    if (id === "auctions") return "gavel";
    if (id === "customers" || id === "partners" || id === "team" || id === "crew-portal") return "users";
    if (id === "escrow" || id === "subscriptions") return "lock";
    if (id === "accounting" || id === "accounting-portal") return "chart";
    if (id === "payroll" || id === "money") return "wallet";
    if (id === "roof-finishes" || id === "roof3d") return "roof";
    if (id === "estimator" || id === "manual-estimate" || id === "measure-roof") return "hammer";
    if (id === "partner-receipts") return "camera";
    if (id === "receipts" || id === "purchase-orders" || id === "supplier-prices") return "bill";
    if (id === "health-safety" || id === "audit" || id === "reno") return "shield";
    if (id === "messenger" || id === "tradesbook") return "chat";
    if (id === "store") return "star";
    if (id === "inbox") return "inbox";
    if (id === "customer-portal") return "home";
    return "spark";
  };
  var aiInsightCard = (x) => {
    const tone = x.status === "bad" ? "bad" : x.status === "warn" ? "warn" : "ok";
    const statusWord = x.status === "bad" ? "Action needed" : x.status === "warn" ? "Watch" : "Clear";
    const aiSev = x.ai ? x.ai.severity === "risk" ? "bad" : x.ai.severity === "watch" ? "warn" : "ok" : "ok";
    const aiWord = x.ai ? x.ai.severity === "risk" ? "Risk" : x.ai.severity === "watch" ? "Watch" : "Steady" : "";
    return `<div class="card ai-insight-card" id="ai-subject-${esc(x.id)}" data-subject="${esc(x.id)}">
      <div class="card-head"><h3>${icon(aiInsightIcon(x.id))}${esc(x.label)}</h3><div class="right">${badge(statusWord, tone)}</div></div>
      ${x.ai ? `<div class="ai-insight-box mt10" data-ai-subject="${esc(x.id)}">
        <div class="flex gap8 wrap" style="align-items:center">${badge(x.fromDaily ? "Reno AI review" : "Reno AI insight", "viking")}${x.fromDaily ? "" : badge(aiWord, aiSev)}</div>
        <div class="small mt6" style="line-height:1.55">${esc(x.ai.insight || "")}</div>
        ${x.ai.action ? `<div class="tiny dim mt6"><b>Next step:</b> ${esc(x.ai.action)}</div>` : ""}
      </div>` : ""}
      ${x.facts.length ? `<div class="ai-insight-facts mt10">${x.facts.map((f) => `<div class="small"><span class="tiny dim">\u2022</span> ${esc(f)}</div>`).join("")}</div>` : `<div class="small muted mt10">No records in this subject yet. Add data and the insight appears here.</div>`}
      ${x.issues.length ? `<div class="ai-insight-issues mt10"><div class="tiny dim" style="text-transform:uppercase;letter-spacing:.05em;font-weight:700">Built-in check${x.issues.length === 1 ? "" : "s"}</div>${x.issues.slice(0, 3).map((i) => `<div class="tiny" style="margin-top:4px;color:var(--${i.status === "bad" ? "bad" : "warn"})">${esc(i.label)}: ${esc(i.detail)}</div>`).join("")}</div>` : ""}
      <div class="btn-row mt10" style="margin-top:auto;padding-top:10px"><a class="btn xs ghost" href="${esc(x.href)}">Open ${esc(x.label)}</a>${x.checked ? `<span class="tiny dim">${x.checked} check${x.checked === 1 ? "" : "s"} run</span>` : ""}</div>
    </div>`;
  };
  /* One small insight card at the top of each main subject page, so the subject
     a person is working in shows its own insight, check and next step there. */
  var AI_INSIGHT_ROUTE = {
    today: ["today"],
    morning: ["morning"],
    "work-orders": ["work-orders"],
    quotes: ["quotes"],
    "quote-portal": ["quotes"],
    auctions: ["auctions"],
    "auction-portal": ["auctions"],
    "jobs-in-progress": ["jobs"],
    "sales-customers": ["customers"],
    "sales-customer": ["customers"],
    partners: ["partners"],
    "main-partner": ["partners"],
    "purchase-orders": ["purchase-orders"],
    escrow: ["escrow"],
    "escrow-register": ["escrow"],
    accounting: ["accounting", "invoices"],
    "accounting-portal": ["accounting-portal"],
    payroll: ["payroll"],
    receipts: ["receipts"],
    documents: ["documents"],
    "roofing-documents": ["documents"],
    "supplier-prices": ["supplier-prices"],
    team: ["team"],
    subscriptions: ["subscriptions"],
    "health-safety": ["health-safety"],
    messenger: ["messenger"],
    tradesbook: ["tradesbook"],
    store: ["store"],
    "tiger-store": ["store"],
    inbox: ["inbox"],
    customer: ["customer-portal"],
    crew: ["crew-portal"],
    audit: ["audit"],
    roofing: ["trade-roofing"],
    roof3d: ["roof3d", "trade-roofing"],
    "roof-finishes": ["roof-finishes"],
    estimator: ["estimator", "quotes"],
    "manual-estimate": ["manual-estimate", "estimator"],
    "measure-roof": ["measure-roof", "trade-roofing"],
    "partner-receipts": ["partner-receipts", "receipts"],
    schedule: ["crew-portal"],
    crew: ["crew-portal"],
    "on-site": ["jobs"],
    payroll: ["payroll"],
    "supplier-prices": ["supplier-prices"],
    "whats-new": ["today"],
    scan: ["jobs"],
    usage: ["documents"],
    roles: ["team"],
    rhino: ["trade-siding"],
    honeybadger: ["trade-stone"],
    solar: ["trade-solar"],
    hvac: ["trade-hvac"],
    electrical: ["trade-electrical"],
    plumbing: ["trade-plumbing"],
    steam: ["trade-steam"],
    carpentry: ["trade-carpentry"],
    drywall: ["trade-drywall"],
    welding: ["trade-welding"],
    windows: ["trade-windows"],
    eavestrough: ["trade-eavestrough"],
    painting: ["trade-painting"],
    insulation: ["trade-insulation"],
    concrete: ["trade-concrete"]
  };
  var aiInsightModelTag = () => {
    try {
      const c = get().reno && get().reno.insights;
      if (!c || !(c.label || c.model)) return "";
      return `<span class="tiny dim ai-strip-model" data-ai-strip-model title="${esc(c.model || "")}">Model: ${esc(c.label || c.model)}${c.keyless ? " \xB7 keyless" : ""}</span>`;
    } catch (err) {
      return "";
    }
  };
  var aiInsightStripRow = (x) => {
    const tone = x.status === "bad" ? "bad" : x.status === "warn" ? "warn" : "ok";
    const statusWord = x.status === "bad" ? "Action needed" : x.status === "warn" ? "Watch" : "Clear";
    const aiSev = x.ai ? x.ai.severity === "risk" ? "bad" : x.ai.severity === "watch" ? "warn" : "ok" : "ok";
    const aiWord = x.ai ? x.ai.severity === "risk" ? "Risk" : x.ai.severity === "watch" ? "Watch" : "Steady" : "";
    const issue = x.issues[0] || null;
    const facts = x.facts.slice(0, 2);
    const lead = x.ai && x.ai.insight ? x.ai.insight : issue ? `${issue.label}: ${issue.detail}` : facts[0] || "No records in this subject yet. Add data and the insight appears here.";
    const hasAction = Boolean(x.ai && x.ai.action);
    const next = hasAction ? x.ai.action : issue ? facts[0] || "" : facts[1] || "";
    return `<div class="ai-strip-row" data-ai-strip-subject="${esc(x.id)}" data-status="${esc(x.status)}">
      <div class="ai-strip-title">${icon(aiInsightIcon(x.id))}<b>${esc(x.label)}</b>${badge(statusWord, tone)}${x.ai ? badge(x.fromDaily ? "Reno AI review" : "Reno AI insight", "viking") : ""}${x.ai ? badge(aiWord, aiSev) : ""}</div>
      <div class="ai-strip-text">${esc(lead)}</div>
      ${next ? `<div class="ai-strip-next"><b>${hasAction ? "Next step:" : issue ? "On file:" : "Live fact:"}</b> ${esc(next)}</div>` : ""}
    </div>`;
  };
  var aiInsightStripHtml = (route) => {
    const ids = AI_INSIGHT_ROUTE[String(route || "")];
    if (!ids || !ids.length) return "";
    let subjects = [];
    try {
      subjects = aiInsightSubjects().filter((x) => ids.includes(x.id));
    } catch (err) {
      return "";
    }
    if (!subjects.length) return "";
    const aiSev = (x) => x.ai ? x.ai.severity === "risk" ? "bad" : x.ai.severity === "watch" ? "warn" : "ok" : "ok";
    const bad = subjects.filter((x) => x.status === "bad" || aiSev(x) === "bad").length;
    const warn = subjects.filter((x) => x.status !== "bad" && aiSev(x) !== "bad" && (x.status === "warn" || aiSev(x) === "warn")).length;
    return `<div class="card ai-insight-strip" data-ai-strip="${esc(route)}" data-ai-strip-subjects="${esc(subjects.map((x) => x.id).join(","))}">
      <div class="ai-strip-top">
        <div class="ai-strip-kicker">${icon("spark")}AI insight${subjects.length > 1 ? "s" : ""} for this page${bad ? ` ${badge(`${bad} action needed`, "bad")}` : warn ? ` ${badge(`${warn} to watch`, "warn")}` : ` ${badge("All clear", "ok")}`}</div>
        <div class="ai-strip-links"><span class="tiny dim">Built from the live records on this device</span>${aiInsightModelTag()}<a class="btn xs ghost" href="#/insights">${icon("spark")}All AI insights</a></div>
      </div>
      ${subjects.map(aiInsightStripRow).join("")}
    </div>`;
  };
  var aiInsightMountStrip = (route) => {
    try {
      const s2 = get();
      if (!s2 || s2.role !== "admin" || route === "insights") return;
      const host = document.getElementById("view");
      if (!host || host.querySelector(".ai-insight-strip")) return;
      const html = aiInsightStripHtml(route);
      if (!html) return;
      const head = host.querySelector(":scope > .page-head") || host.querySelector(".page-head");
      /* A page that opens with a phone swipe deck keeps the deck right under its
         heading, so the insight card goes just after the deck. */
      const next = head && head.nextElementSibling;
      const anchor = next && next.classList && next.classList.contains("phone-deck") ? next : head;
      if (anchor && anchor.parentNode) anchor.insertAdjacentHTML("afterend", html);
      else host.insertAdjacentHTML("afterbegin", html);
    } catch (err) {
      /* The insight card never blocks a subject page. */
    }
  };
  async function runAiInsights() {
    if (aiInsightRunning) return;
    if (get().role !== "admin") return toast("Administrator only", "AI insights are open to the administrator.", "warn");
    aiInsightRunning = true;
    if (typeof render === "function") render();
    const subjects = aiInsightSubjects();
    const payload = {
      role: (typeof get === "function" && get() && get().role) || "",
      date: aiInsightDayKey(),
      totals: {
        subjects: subjects.length,
        clear: subjects.filter((x) => x.status === "ok").length,
        watch: subjects.filter((x) => x.status === "warn").length,
        broken: subjects.filter((x) => x.status === "bad").length
      },
      subjects: subjects.map((x) => ({
        id: x.id,
        label: x.label,
        status: x.status,
        checked: x.checked,
        findings: x.issues.slice(0, 3).map((i) => `${i.label}: ${i.detail}`),
        facts: x.facts.slice(0, 4)
      }))
    };
    let saved = false;
    try {
      const res = await fetch("./api/reno-insights", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => null);
      const s2 = get();
      if (!s2.reno || typeof s2.reno !== "object") s2.reno = {};
      if (data && data.ok && Array.isArray(data.subjects)) {
        s2.reno.insights = {
          status: "done",
          mode: data.mode || "ai",
          model: data.model || "",
          label: data.label || data.model || "",
          provider: data.provider || "",
          keyless: Boolean(data.keyless),
          at: /* @__PURE__ */ new Date().toISOString(),
          summary: data.summary || "",
          total: subjects.length,
          count: data.subjects.length,
          incomplete: data.subjects.length < subjects.length,
          subjects: data.subjects
        };
        save();
        saved = true;
        toast("AI insights ready", data.subjects.length >= subjects.length ? `Written insights for all ${subjects.length} subjects.` : `Written insights for ${data.subjects.length} of ${subjects.length} subjects. Press Refresh AI insights to fill the rest.`, data.subjects.length >= subjects.length ? "ok" : "warn");
      } else if (data && data.error === "not-configured") {
        const old = s2.reno.insights;
        if (!old || !Array.isArray(old.subjects) || !old.subjects.length) {
          s2.reno.insights = {
            status: "local",
            mode: "local",
            at: /* @__PURE__ */ new Date().toISOString(),
            summary: "Built-in insights are live for every subject. Reno AI is not reachable right now, so these checks stay in place until it answers again.",
            subjects: []
          };
          save();
          saved = true;
        }
        toast("Built-in insights only", "Reno AI is not reachable right now. Every subject still has live built-in insights.", "info");
      } else {
        if (!s2.reno.insights) {
          s2.reno.insights = { status: "local", mode: "local", at: /* @__PURE__ */ new Date().toISOString(), summary: "Built-in insights are live for every subject. AI written insights are not available right now.", subjects: [] };
          save();
          saved = true;
        }
        toast("AI insights unavailable", "Showing built-in subject insights for now.", "warn");
      }
    } catch (err) {
      const s2 = get();
      if (!s2.reno || typeof s2.reno !== "object") s2.reno = {};
      if (!s2.reno.insights) {
        s2.reno.insights = { status: "local", mode: "local", at: /* @__PURE__ */ new Date().toISOString(), summary: "Built-in insights are live for every subject. AI written insights are not available right now.", subjects: [] };
        save();
        saved = true;
      }
      toast("AI insights unavailable", "Showing built-in subject insights for now.", "warn");
    } finally {
      aiInsightRunning = false;
      if (typeof render === "function" && typeof parseHash === "function" && parseHash().route === "insights") render();
    }
    return saved;
  }
  function maybeAutoRunAiInsights() {
    const s2 = get();
    if (s2.role !== "admin" || aiInsightRunning) return;
    const today = aiInsightDayKey();
    const cached = s2.reno?.insights;
    const total = typeof RENO_PORTALS !== "undefined" && Array.isArray(RENO_PORTALS) ? RENO_PORTALS.length : 0;
    const complete = Boolean(cached && (!total || (cached.total === total && cached.count === total)));
    /* Rerun a same-day pass saved by an older build or a partial run, but only
       once: a run that still comes back short marks itself incomplete. */
    if (cached && cached.at && aiInsightDayKey(cached.at) === today && (complete || cached.incomplete)) return;
    if (aiInsightAutoDay === today) return;
    aiInsightAutoDay = today;
    runAiInsights();
  }
  function aiInsightsPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "AI insights", eyebrow: "Administrator", html: `<div class="page-head"><div><h1>${icon("spark")}AI insights</h1><div class="lede">AI insights are open to the administrator.</div></div></div>` };
    }
    const subjects = aiInsightSubjects();
    const cached = s2.reno?.insights || null;
    const bad = subjects.filter((x) => x.status === "bad").length;
    const warn = subjects.filter((x) => x.status === "warn").length;
    const clear = subjects.length - bad - warn;
    const aiCount = subjects.filter((x) => x.ai).length;
    const groups = [
      { id: "money", label: "Money, jobs & office", icon: "chart", blurb: "Cash, jobs, quotes, auctions, escrow, invoices, books, payroll and subscriptions." },
      { id: "people", label: "Customers, people & field", icon: "users", blurb: "Customers, partners, team, safety, documents, messages, store, inbox and audit." },
      { id: "trades", label: "Trade portals", icon: "hammer", blurb: "Each trade portal gets its own subject insight from the jobs and value on file." }
    ];
    const aiSummary = cached && cached.summary ? String(cached.summary) : "";
    const aiWhen = cached && cached.at ? (() => { try { return typeof fmtDateTime === "function" ? fmtDateTime(cached.at) : aiInsightDayKey(cached.at); } catch (err) { return aiInsightDayKey(cached.at); } })() : "";
    if (typeof window !== "undefined" && !aiInsightRunning) {
      setTimeout(() => { try { maybeAutoRunAiInsights(); } catch (err) {} }, 700);
    }
    return {
      title: "AI insights",
      eyebrow: "AI insights",
      html: `<div class="page-head">
        <div><h1>${icon("spark")}AI insights</h1><p class="muted">Subject-by-subject insights for every area of Tiger Striped \u2014 built from the live records, with Reno AI writing the analysis and next step for every subject.</p></div>
        <div class="right"><button class="btn primary sm" type="button" data-action="insights-run-ai" ${aiInsightRunning ? "disabled" : ""}>${icon("spark")}${aiInsightRunning ? "Reno is reading every subject\u2026" : cached && Array.isArray(cached.subjects) && cached.subjects.length ? "Refresh AI insights" : "Ask AI to analyse all subjects"}</button><a class="btn ghost sm" href="#/owner-dashboard">${icon("chart")}Owner dashboard</a><a class="btn ghost sm" href="#/reno">${icon("shield")}Reno maintenance</a></div>
      </div>

      <div class="grid g4 mt18">
        ${metric("Subjects covered", numFmt(subjects.length), "Every portal and trade area in the app")}
        ${metric("Clear", numFmt(clear), "Built-in checks passed", { text: "Steady", kind: "ok" })}
        ${metric("Watch", numFmt(warn), "Built-in checks to watch", warn ? { text: "Review soon", kind: "warn" } : null)}
        ${metric("Action needed", numFmt(bad), "Built-in checks broken", bad ? { text: "Fix first", kind: "bad" } : { text: "Nothing broken", kind: "ok" })}
      </div>

      ${aiInsightRunning ? `<div class="note mt18">${icon("spark")}<b>Reno AI is reading every subject now.</b> Built-in insights are already below; written AI insights and next steps appear here when the pass finishes.</div>` : cached && (cached.status === "done" || aiCount) ? `<div class="note mt18"><div class="flex gap8 wrap" style="align-items:center">${icon("spark")}<b>AI insights are on</b>${badge(`${aiCount} of ${subjects.length} subjects have AI insight`, aiCount >= subjects.length ? "ok" : "viking")}${cached.label || cached.model ? `<span class="tiny dim" data-insights-model title="${esc(cached.model || "")}">Model: ${esc(cached.label || cached.model)}${cached.keyless ? " \xB7 keyless" : ""}</span>` : ""}${aiWhen ? `<span class="tiny dim">\xB7 ${esc(aiWhen)}</span>` : ""}</div><div class="small mt6">${esc(aiSummary || "Reno AI wrote one insight and one next step for each subject below. Press Refresh AI insights for a new pass after the records change.")}</div></div>` : `<div class="note mt18">${icon("spark")}<b>Built-in insights are live for every subject.</b> ${cached && cached.status === "local" && aiSummary ? esc(aiSummary) : "Press Ask AI to analyse all subjects to get a written insight and next step for every subject. With no company AI key, Reno AI runs on a free public third-party provider outside Tiger Striped, so the record snapshot can leave Tiger Striped. With a company AI key, Reno AI uses only your provider and no free public AI provider is used. If it cannot be reached, every subject still gets live built-in insights."}</div>`}

      ${groups.map((g) => {
        const rows = subjects.filter((x) => aiInsightGroupOf(x.id) === g.id);
        if (!rows.length) return "";
        return `<div class="mt18">
          <div class="card-head"><h3>${icon(g.icon)}${esc(g.label)}</h3><div class="right">${badge(`${rows.length} subject${rows.length === 1 ? "" : "s"}`, "muted")}</div></div>
          <div class="tiny dim mb10">${esc(g.blurb)}</div>
          <div class="ai-insight-grid">${rows.map(aiInsightCard).join("")}</div>
        </div>`;
      }).join("")}

      <div class="note mt18">${icon("shield")}AI insights only read the records and suggest next steps. Nothing here changes a price, bid, invoice, payment or message. Use the Open button on a card to act on that subject, where the normal permission and audit trail apply.</div>`
    };
  }
  var handlersInsights = {
    "insights-run-ai": () => { runAiInsights(); }
  };

