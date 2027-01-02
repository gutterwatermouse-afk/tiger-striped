  // files/js/sales-desk.js
  var EXPENSE_ACCOUNTS = {
    Fuel: "6200",
    "Vehicle": "6200",
    Meals: "6400",
    Travel: "6400",
    Parking: "6400",
    Marketing: "6150",
    "Phone": "6100",
    Supplies: "6100",
    Other: "6100"
  };
  var EXPENSE_CATEGORIES = Object.keys(EXPENSE_ACCOUNTS);
  var CRA_RATES = { incomeTax: 0.25, cpp: 0.119, gst: GST_RATE2 };
  var SEAT_MONTH = typeof SALES_SEAT === "number" ? SALES_SEAT : 400;
  var clean3 = (v) => String(v == null ? "" : v).trim();
  var number = (v) => Math.max(0, round2(Number(v) || 0));
  var sum6 = (list2, fn = (x) => x) => round2(list2.reduce((n4, x) => n4 + (Number(fn(x)) || 0), 0));
  var ensureDesk = () => {
    const s2 = get();
    if (!s2.salesDesk || typeof s2.salesDesk !== "object") s2.salesDesk = {};
    const d = s2.salesDesk;
    ["calls", "notes", "appointments", "leads", "expenses", "closeouts", "payouts"].forEach((k) => {
      if (!Array.isArray(d[k])) d[k] = [];
    });
    if (!Array.isArray(d.seededAssociates)) d.seededAssociates = [];
    d.seeded = true;
    return d;
  };
  var nextSalesId = (roster2) => `S-${String(nextNumber("sales", { taken: (n4) => (roster2 || []).some((a) => String(a.id) === `S-${String(n4).padStart(2, "0")}`) })).padStart(2, "0")}`;
  var genericName = (name) => /^(sales associate|administrator|contractor|customer|office|sales desk)$/i.test(clean3(name));
  var properName = (persona) => {
    const raw2 = clean3(persona.name);
    if (raw2 && !genericName(raw2)) return raw2;
    const email = clean3(persona.email);
    if (email.includes("@")) {
      const fromEmail = email.split("@")[0].split(/[._-]+/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
      if (fromEmail) return fromEmail;
    }
    return "Sales desk";
  };
  var salesRoster = () => get().roofing?.salesStaff || [];
  var mySalesAssociate = () => {
    ensureDesk();
    const s2 = get();
    const p = currentPersona();
    const roster2 = salesRoster();
    const name = properName(p);
    const byId = s2.staffContractorId ? roster2.find((a2) => a2.id === s2.staffContractorId) : null;
    const session2 = clean3(s2.staffSession).toLowerCase();
    const bySession = session2 ? roster2.find((a2) => clean3(a2.email).toLowerCase() === session2 || clean3(a2.name).toLowerCase() === session2) : null;
    const byName = roster2.find((a2) => clean3(a2.name).toLowerCase() === name.toLowerCase()) || (p.name ? roster2.find((a2) => clean3(a2.name).toLowerCase() === clean3(p.name).toLowerCase()) : null);
    let a = byId || bySession || byName;
    if (a && genericName(a.name) && name) {
      a.name = name;
      a.email = a.email || p.email || "";
      save();
    }
    if (!a && roster2.length) {
      a = roster2[0];
      if (genericName(a.name) && name) a.name = name;
    }
    if (!a) {
      if (!s2.staffSession || s2.role !== "sales") {
        return {
          id: "local-sales",
          name,
          email: p.email || "",
          region: "\u2014",
          rating: 0,
          reviews: 0,
          dealsMonth: 0,
          revenueMonth: 0,
          bundlesSold: 0,
          subscription: "inactive",
          joined: todayISO()
        };
      }
      a = {
        id: nextSalesId(roster2),
        name,
        email: p.email || "",
        region: "Calgary",
        rating: 5,
        reviews: 0,
        dealsMonth: 0,
        revenueMonth: 0,
        bundlesSold: 0,
        subscription: "active",
        joined: todayISO()
      };
      roster2.push(a);
      s2.roofing.salesStaff = roster2;
      save();
    }
    return a;
  };
  var salesAssociateFor = (id) => {
    const s2 = get();
    ensureDesk();
    if (s2.role !== "admin") return mySalesAssociate();
    const roster2 = salesRoster().slice().sort((a, b) => (Number(String(a.id).replace(/[^0-9]/g, "")) || 0) - (Number(String(b.id).replace(/[^0-9]/g, "")) || 0));
    return roster2.find((a) => a.id === id) || roster2[0] || mySalesAssociate();
  };
  var jobFullyCollected = (woId) => {
    const invs = (get().invoices || []).filter((i) => i && i.woId === woId);
    return invs.length > 0 && invs.every((i) => i.status === "paid");
  };
  var commissionLedger = (salesId) => {
    const desk = ensureDesk();
    const a = salesRoster().find((x) => x.id === salesId);
    if (!a) return [];
    const invoices = get().invoices || [];
    const rows = jobCosting().filter((j) => String(j.w.soldBy || "").toLowerCase() === String(a.name || "").toLowerCase() && jobFullyCollected(j.w.id)).map((j) => {
      const inv = invoices.filter((i) => i.woId === j.w.id).slice().sort((x, y) => String(x.issued || x.paidAt || "").localeCompare(String(y.issued || y.paidAt || ""))).slice(-1)[0];
      return {
        woId: j.w.id,
        invId: inv?.id || "",
        address: j.w.address || "",
        trade: j.w.trade || "roofing",
        invoiceAt: inv?.paidAt || inv?.escrowReleasedAt || inv?.issued || j.w.completedAt || j.w.createdAt || "",
        commission: round2(j.commission),
        paid: 0
      };
    }).sort((x, y) => String(x.invoiceAt).localeCompare(String(y.invoiceAt)));
    const payouts = desk.payouts.filter((p) => p.salesId === salesId);
    /* A payout can carry commission and a receipt reimbursement together. Only
       the commission part is applied to the commission ledger; the receipt part
       clears the separate liability it was posted to. */
    const commissionPart = (p) => round2(p.commissionAmount != null ? Number(p.commissionAmount) || 0 : (Number(p.amount) || 0) - (Number(p.receiptAmount) || 0));
    payouts.filter((p) => p.woId).forEach((p) => {
      const row2 = rows.find((r) => r.woId === p.woId);
      if (row2) row2.paid = round2(row2.paid + commissionPart(p));
    });
    let lump = round2(payouts.filter((p) => !p.woId).reduce((n4, p) => n4 + commissionPart(p), 0));
    rows.forEach((r) => {
      if (lump <= 5e-3) return;
      const gap = round2(Math.max(0, r.commission - r.paid));
      const take = Math.min(gap, lump);
      if (take > 0) {
        r.paid = round2(r.paid + take);
        lump = round2(lump - take);
      }
    });
    return rows.map((r) => ({ ...r, due: round2(Math.max(0, r.commission - r.paid)) }));
  };
  var salesAssociateForJob = (w) => {
    const name = String(w?.soldBy || "").trim().toLowerCase();
    if (!name) return null;
    return salesRoster().find((a) => String(a.name || "").trim().toLowerCase() === name) || null;
  };
  var jobCommissionStatus = (w) => {
    if (!w || !w.id) return null;
    const a = salesAssociateForJob(w);
    if (!a) return null;
    const row2 = commissionLedger(a.id).find((r) => r.woId === w.id);
    if (!row2) return null;
    return { ...row2, salesId: a.id, name: a.name };
  };
  var todayFor = (salesId, date = todayISO()) => ({
    calls: ensureDesk().calls.filter((x) => x.salesId === salesId && x.date === date),
    notes: ensureDesk().notes.filter((x) => x.salesId === salesId && x.date === date),
    leads: ensureDesk().leads.filter((x) => x.salesId === salesId && x.date === date),
    expenses: ensureDesk().expenses.filter((x) => x.salesId === salesId && x.date === date)
  });
  var closeoutFor = (salesId, date = todayISO()) => ensureDesk().closeouts.find((x) => x.salesId === salesId && x.date === date) || null;
  var streaks = (salesId) => {
    const rows = ensureDesk().closeouts.filter((x) => x.salesId === salesId).map((x) => x.date);
    const set = new Set(rows);
    let n4 = 0;
    let day = todayISO();
    if (!set.has(day)) day = addDays(day, -1);
    while (set.has(day) && n4 < 400) {
      n4 += 1;
      day = addDays(day, -1);
    }
    return n4;
  };
  var statsFor = (a, jobs, desk, ranking = {}) => {
    const myJobs2 = jobs.filter((j) => String(j.w.soldBy || "").toLowerCase() === String(a.name || "").toLowerCase());
    const billedRevenue = sum6(myJobs2, (j) => j.revenue);
    const postedCommission = sum6(myJobs2, (j) => j.commission);
    const sold = (get().roofing?.workOrders || []).filter((w) => String(w.soldBy || "").toLowerCase() === String(a.name || "").toLowerCase() && w.status !== "draft");
    const soldRevenue = sum6(sold, (w) => w.estimate);
    const collectedJobs = jobs.filter((j) => String(j.w.soldBy || "").toLowerCase() === String(a.name || "").toLowerCase() && jobFullyCollected(j.w.id));
    const grossCommission = sum6(collectedJobs, (j) => j.commission);
    const expenses = desk.expenses.filter((x) => x.salesId === a.id);
    const netOf = (x) => round2(x.subtotal != null ? Number(x.subtotal) || 0 : Number(x.amount) || 0);
    const personalExpenses = sum6(expenses.filter((x) => x.paidBy === "Me"), netOf);
    const netCommission = round2(grossCommission - personalExpenses);
    const paid = sum6(desk.payouts.filter((x) => x.salesId === a.id), (x) => x.commissionAmount != null ? Number(x.commissionAmount) || 0 : Number(x.amount) || 0);
    const due = round2(commissionLedger(a.id).reduce((n4, r) => n4 + r.due, 0));
    const taxable = Math.max(0, netCommission);
    const incomeTax = round2(taxable * CRA_RATES.incomeTax);
    const cpp = round2(taxable * CRA_RATES.cpp);
    const gstRegistered = a.gstRegistered === true;
    const gst = gstRegistered ? round2(grossCommission * CRA_RATES.gst) : 0;
    const cra = round2(incomeTax + cpp + gst);
    const takeHome = round2(netCommission - incomeTax - cpp);
    const todayCalls = desk.calls.filter((x) => x.salesId === a.id && x.date === todayISO());
    const todayLeads = desk.leads.filter((x) => x.salesId === a.id && x.date === todayISO());
    const wins = todayLeads.filter((x) => x.result === "Won");
    const losses = todayLeads.filter((x) => x.result === "Lost");
    const allLeads = desk.leads.filter((x) => x.salesId === a.id);
    const wonAll = allLeads.filter((x) => x.result === "Won");
    const closeout = closeoutFor(a.id);
    return {
      ...a,
      rank: ranking.rank || null,
      rankOf: ranking.rankOf || 0,
      myJobs: myJobs2,
      soldJobs: sold.length,
      soldRevenue,
      billedRevenue,
      postedCommission,
      grossCommission,
      expenses: sum6(expenses, netOf),
      expenseRows: expenses,
      personalExpenses,
      netCommission,
      gstRegistered,
      paid,
      due,
      incomeTax,
      cpp,
      gst,
      cra,
      takeHome,
      callsToday: todayCalls.length,
      calls: todayCalls,
      notes: todayFor(a.id).notes,
      leadsToday: todayLeads,
      winsToday: wins.length,
      lossesToday: losses.length,
      winsValue: sum6(wins, (x) => x.value),
      lossesValue: sum6(losses, (x) => x.value),
      winRate: allLeads.length ? Math.round(wonAll.length / allLeads.length * 100) : 0,
      closeout,
      closeStreak: streaks(a.id),
      open: !closeout,
      seat: typeof salesSubscriptionFee === "function" ? salesSubscriptionFee(((get().roofing || {}).salesStaff || []).length) : SEAT_MONTH,
      tomorrow: desk.appointments.filter((x) => x.salesId === a.id && x.date === addDays(todayISO(), 1) && x.status !== "Cancelled"),
      appointments: desk.appointments.filter((x) => x.salesId === a.id && x.status !== "Cancelled"),
      payouts: desk.payouts.filter((x) => x.salesId === a.id)
    };
  };
  var salesStaffBooks = () => {
    const desk = ensureDesk();
    const jobs = jobCosting();
    const stats2 = salesRoster().map((a) => statsFor(a, jobs, desk));
    const ranked = stats2.slice().sort((a, b) => b.soldRevenue - a.soldRevenue || b.soldJobs - a.soldJobs || a.name.localeCompare(b.name)).slice(0, 50);
    const rankFor = new Map(ranked.map((r, i) => [r.id, i + 1]));
    return stats2.map((r) => ({ ...r, rank: rankFor.get(r.id) || null, rankOf: ranked.length }));
  };
  var salesStats = (salesId) => {
    const rows = salesStaffBooks();
    return rows.find((r) => r.id === salesId) || rows[0] || null;
  };
  var tomorrowAppointments = (salesId) => ensureDesk().appointments.filter((x) => x.salesId === salesId && x.date === addDays(todayISO(), 1) && x.status !== "Cancelled");
  var upcomingAppointments = (salesId, days = 8) => {
    const today2 = todayISO();
    const end = addDays(today2, days);
    return ensureDesk().appointments.filter((x) => x.salesId === salesId && x.status !== "Cancelled" && x.date >= today2 && x.date <= end).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  };
  var logCall = (salesId, input = {}) => {
    const desk = ensureDesk();
    const contact = clean3(input.contact);
    const topic = clean3(input.topic);
    if (!contact) return { ok: false, error: "Who did you speak with?" };
    if (!topic) return { ok: false, error: "Add what the call was about." };
    const now = /* @__PURE__ */ new Date();
    const row2 = {
      id: uid("SC"),
      salesId,
      date: todayISO(),
      at: now.toISOString(),
      contact,
      phone: clean3(input.phone),
      direction: input.direction === "Inbound" ? "Inbound" : "Outbound",
      topic,
      notes: clean3(input.notes),
      outcome: clean3(input.outcome) || "Follow-up",
      followUp: clean3(input.followUp) || "",
      createdAt: now.toISOString()
    };
    desk.calls.unshift(row2);
    save();
    addAudit({
      actor: currentPersona().name,
      action: "sales-call-logged",
      subject: `${salesId} \xB7 ${contact}`,
      outcome: "ok"
    });
    return { ok: true, row: row2 };
  };
  var logNote = (salesId, input = {}) => {
    const text = clean3(input.text);
    if (text.length < 3) return { ok: false, error: "Write the note first." };
    const now = /* @__PURE__ */ new Date();
    const row2 = {
      id: uid("SN"),
      salesId,
      date: todayISO(),
      at: now.toISOString(),
      tag: clean3(input.tag) || "General",
      text,
      createdAt: now.toISOString()
    };
    ensureDesk().notes.unshift(row2);
    save();
    return { ok: true, row: row2 };
  };
  var logAppointment = (salesId, input = {}) => {
    const date = clean3(input.date);
    const contact = clean3(input.contact);
    if (!date || date < todayISO()) return { ok: false, error: "Pick today or a future date." };
    if (!contact) return { ok: false, error: "Who is the appointment with?" };
    const now = /* @__PURE__ */ new Date();
    const row2 = {
      id: uid("SA"),
      salesId,
      date,
      time: clean3(input.time) || "09:00",
      type: clean3(input.type) || "Meeting",
      contact,
      phone: clean3(input.phone),
      location: clean3(input.location),
      notes: clean3(input.notes),
      status: "Booked",
      createdAt: now.toISOString()
    };
    ensureDesk().appointments.push(row2);
    save();
    addAudit({
      actor: currentPersona().name,
      action: "sales-appointment-set",
      subject: `${salesId} \xB7 ${contact} \xB7 ${date} ${row2.time}`,
      outcome: "ok"
    });
    return { ok: true, row: row2 };
  };
  var logLead = (salesId, input = {}) => {
    const name = clean3(input.name);
    if (!name) return { ok: false, error: "Add the lead or customer name." };
    if (!["Won", "Lost"].includes(input.result)) return { ok: false, error: "Say whether the lead was won or lost." };
    const result = input.result;
    const value = number(input.value);
    if (value <= 0) return { ok: false, error: "Add the value of the lead." };
    const now = /* @__PURE__ */ new Date();
    const row2 = {
      id: uid("SL"),
      salesId,
      date: todayISO(),
      at: now.toISOString(),
      name,
      value,
      source: clean3(input.source) || "Phone call",
      result,
      reason: clean3(input.reason),
      createdAt: now.toISOString()
    };
    ensureDesk().leads.unshift(row2);
    save();
    addAudit({
      actor: currentPersona().name,
      action: result === "Won" ? "sales-lead-won" : "sales-lead-lost",
      subject: `${salesId} \xB7 ${name} \xB7 ${value}`,
      outcome: "ok"
    });
    return { ok: true, row: row2 };
  };
  var logExpense = (salesId, input = {}) => {
    const category = EXPENSE_CATEGORIES.includes(input.category) ? input.category : "Other";
    const amount = number(input.amount);
    if (amount <= 0) return { ok: false, error: "Enter an expense amount above zero." };
    const vendor = clean3(input.vendor) || "Unknown vendor";
    const paidBy = input.paidBy === "Me" ? "Me" : input.paidBy === "associate" ? "associate" : "Tiger";
    const rawDate = clean3(input.date);
    if (rawDate) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDate);
      const check = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
      const real = Boolean(check && check.getUTCFullYear() === Number(m[1]) && check.getUTCMonth() === Number(m[2]) - 1 && check.getUTCDate() === Number(m[3]));
      if (!real) return { ok: false, error: "Enter a valid expense date (YYYY-MM-DD)." };
    }
    if (rawDate && rawDate > todayISO()) return { ok: false, error: "The expense date cannot be in the future." };
    const now = /* @__PURE__ */ new Date();
    const gstPart = input.gst != null ? round2(Number(input.gst) || 0) : round2(amount * GST_RATE2 / (1 + GST_RATE2));
    const net = round2(Math.max(0, amount - gstPart));
    const row2 = {
      id: uid("SE"),
      salesId,
      date: rawDate || todayISO(),
      at: now.toISOString(),
      category,
      vendor,
      amount,
      gst: gstPart,
      subtotal: net,
      paidBy,
      notes: clean3(input.notes),
      receipt: clean3(input.receipt),
      account: EXPENSE_ACCOUNTS[category] || "6100",
      posted: false,
      journalId: "",
      createdAt: now.toISOString()
    };
    if (paidBy === "Tiger" || paidBy === "associate") {
      const entry = postSalesExpense({
        id: row2.id,
        date: row2.date,
        amount: row2.amount,
        gst: row2.gst,
        account: row2.account,
        payable: paidBy === "associate",
        name: salesAssociateFor(salesId).name,
        memo: `${category} \xB7 ${vendor}`
      });
      if (entry) {
        row2.posted = true;
        row2.journalId = entry.id;
      }
    }
    ensureDesk().expenses.unshift(row2);
    save();
    addAudit({
      actor: currentPersona().name,
      action: "sales-expense-logged",
      subject: `${salesId} \xB7 ${vendor} \xB7 ${amount}`,
      outcome: row2.posted ? "posted" : paidBy === "Me" ? "personal" : "unposted"
    });
    return { ok: true, row: row2 };
  };
  var closeDay = (salesId, input = {}) => {
    const desk = ensureDesk();
    if (closeoutFor(salesId)) return { ok: false, error: "Today is already closed. The record stays as written." };
    const notes = clean3(input.notes);
    if (notes.length < 4) return { ok: false, error: "Write a short end-of-day summary." };
    const today2 = todayFor(salesId);
    const wins = today2.leads.filter((x) => x.result === "Won");
    const losses = today2.leads.filter((x) => x.result === "Lost");
    const now = /* @__PURE__ */ new Date();
    const row2 = {
      id: uid("SD"),
      salesId,
      date: todayISO(),
      at: now.toISOString(),
      calls: today2.calls.length,
      appointmentsSet: desk.appointments.filter((x) => x.salesId === salesId && x.createdAt?.slice(0, 10) === todayISO()).length,
      wins: wins.length,
      losses: losses.length,
      wonValue: sum6(wins, (x) => x.value),
      lostValue: sum6(losses, (x) => x.value),
      notes,
      tomorrow: clean3(input.tomorrow),
      blocker: clean3(input.blocker),
      createdAt: now.toISOString()
    };
    desk.closeouts.unshift(row2);
    save();
    addAudit({
      actor: currentPersona().name,
      action: "sales-day-closed",
      subject: `${salesId} \xB7 ${row2.date}`,
      outcome: "ok"
    });
    return { ok: true, row: row2 };
  };
  var salesReceiptRows = (salesId) => {
    const s2 = get();
    return (Array.isArray(s2.receiptScans) ? s2.receiptScans : []).filter((r) => r && r.personKind === "sales" && String(r.personId) === String(salesId) && !r.paidAt && !r.fundsCreditedAt && r.settled !== "funds");
  };
  var payCommission = (salesId) => {
    const stats2 = salesStats(salesId);
    if (!stats2) return { ok: false, error: "Associate not found." };
    const receiptRows = salesReceiptRows(salesId);
    const receiptTotal = sum6(receiptRows, (r) => Number(r.credited != null ? r.credited : r.total) || 0);
    if (stats2.due <= 0 && receiptTotal <= 0) return { ok: false, error: "There is no commission or receipt credit due to pay." };
    const now = /* @__PURE__ */ new Date();
    const totalDue = round2(stats2.due + receiptTotal);
    const payout = {
      id: uid("SP"),
      salesId,
      name: stats2.name,
      amount: totalDue,
      commissionAmount: stats2.due,
      receiptAmount: receiptTotal,
      date: todayISO(),
      at: now.toISOString(),
      by: currentPersona().name,
      memo: "Subcontractor commission payment"
    };
    const entry = postSalesCommission({
      id: payout.id,
      date: payout.date,
      amount: payout.amount,
      name: stats2.name,
      memo: payout.memo
    });
    if (!entry) return { ok: false, error: "The books did not accept that payment. Nothing was changed." };
    payout.journalId = entry.id;
    ensureDesk().payouts.unshift(payout);
    receiptRows.forEach((r) => {
      r.paidAt = payout.at;
      r.paidBy = payout.by;
      r.settled = "commission";
      r.payoutId = payout.id;
    });
    save();
    addAudit({
      actor: currentPersona().name,
      action: "sales-commission-paid",
      subject: `${salesId} \xB7 ${stats2.name} \xB7 ${payout.amount}`,
      outcome: "posted"
    });
    return { ok: true, payout };
  };
  var payJobCommission = (salesId, woId) => {
    const assoc = salesRoster().find((a) => a.id === salesId);
    if (!assoc) return { ok: false, error: "Associate not found." };
    const row2 = commissionLedger(salesId).find((r) => r.woId === woId);
    if (!row2) return { ok: false, error: `There is no commission for ${woId} in this book.` };
    if (row2.due <= 0) return { ok: false, error: `The 8% on ${woId} has already been paid.` };
    const now = /* @__PURE__ */ new Date();
    const payout = {
      id: uid("SP"),
      salesId,
      name: assoc.name,
      woId,
      invId: row2.invId || "",
      amount: row2.due,
      commissionAmount: row2.due,
      receiptAmount: 0,
      date: todayISO(),
      at: now.toISOString(),
      by: currentPersona().name,
      memo: `Sales commission 8% \xB7 ${woId}`
    };
    const entry = postSalesCommission({
      id: payout.id,
      date: payout.date,
      amount: payout.amount,
      name: payout.name,
      memo: payout.memo
    });
    if (!entry) return { ok: false, error: "The books did not accept that payment. Nothing was changed." };
    payout.journalId = entry.id;
    ensureDesk().payouts.unshift(payout);
    save();
    addAudit({
      actor: currentPersona().name,
      action: "sales-commission-paid",
      subject: `${salesId} \xB7 ${assoc.name} \xB7 ${payout.amount}`,
      outcome: `posted \xB7 ${woId}`
    });
    return { ok: true, payout };
  };
  /* Reimburse the unpaid sales receipts on their own, without touching the
     commission ledger. The office uses this from Who to pay. */
  var paySalesReceipts = (salesId) => {
    const rows2 = salesReceiptRows(salesId);
    const total = sum6(rows2, (r) => Number(r.credited != null ? r.credited : r.total) || 0);
    if (!rows2.length || total <= 0) return { ok: false, error: "There are no receipt credits to pay." };
    const assoc = salesAssociateFor(salesId);
    const name = assoc?.name || rows2[0].personName || "Sales associate";
    const now = /* @__PURE__ */ new Date();
    const payout = {
      id: uid("SP"),
      salesId,
      name,
      amount: total,
      commissionAmount: 0,
      receiptAmount: total,
      receiptOnly: true,
      date: todayISO(),
      at: now.toISOString(),
      by: currentPersona().name,
      memo: `Receipt reimbursement \xB7 ${rows2.length} receipt${rows2.length === 1 ? "" : "s"}`
    };
    const entry = postSalesCommission({
      id: payout.id,
      date: payout.date,
      amount: payout.amount,
      name,
      memo: payout.memo
    });
    if (!entry) return { ok: false, error: "The books did not accept that payment. Nothing was changed." };
    payout.journalId = entry.id;
    ensureDesk().payouts.unshift(payout);
    rows2.forEach((r) => {
      r.paidAt = payout.at;
      r.paidBy = payout.by;
      r.settled = "commission";
      r.payoutId = payout.id;
    });
    save();
    addAudit({
      actor: currentPersona().name || "Office",
      action: "Receipts paid back",
      subject: `${salesId} \xB7 ${name}`,
      outcome: `${money(total)} \xB7 ${rows2.length} receipt${rows2.length === 1 ? "" : "s"} \xB7 reimbursed with commission payout ${payout.id}`
    });
    return { ok: true, payout, count: rows2.length, total };
  };
  var moneyHistory = (salesId) => {
    const stats2 = salesStats(salesId);
    if (!stats2) return [];
    const rows = [
      ...stats2.expenseRows.map((x) => ({ id: x.id, date: x.date, kind: "Expense", label: `${x.category} \u2014 ${x.vendor}`, amount: -netOf(x), detail: x.paidBy === "Tiger" ? "Paid by Tiger \xB7 posted to the books" : "Paid personally \xB7 credited back on your next commission payout" })),
      ...stats2.payouts.map((x) => ({ id: x.id, date: x.date, kind: "Commission paid", label: "Subcontractor payment", amount: -x.amount, detail: `${x.memo} \xB7 ${x.journalId || "journal posted"}` })),
      ...stats2.myJobs.map((j) => ({ id: j.w.id, date: j.w.invoiceAt || j.w.createdAt || "", kind: "Commission earned", label: `${j.w.id} \u2014 ${j.w.address || j.w.title || "job"}`, amount: j.commission, detail: "8% of the invoice subtotal \xB7 posted to 6000 / 2300" }))
    ];
    return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  };
  var revenueByTrade = (salesId) => {
    const stats2 = salesStats(salesId);
    if (!stats2) return [];
    const rows = /* @__PURE__ */ new Map();
    (get().roofing?.workOrders || []).filter((w) => String(w.soldBy || "").toLowerCase() === String(stats2.name || "").toLowerCase() && w.status !== "draft").forEach((w) => {
      const key = w.trade || "roofing";
      rows.set(key, round2((rows.get(key) || 0) + (Number(w.estimate) || 0)));
    });
    return [...rows.entries()].sort((a, b) => b[1] - a[1]);
  };
  var salesDeskSummary = () => {
    const rows = salesStaffBooks();
    return {
      rows,
      staff: rows.length,
      revenue: sum6(rows, (r) => r.soldRevenue),
      commission: sum6(rows, (r) => r.grossCommission),
      expenses: sum6(rows, (r) => r.expenses),
      paid: sum6(rows, (r) => r.paid),
      due: sum6(rows, (r) => r.due),
      cra: sum6(rows, (r) => r.cra),
      openDays: rows.filter((r) => r.open).length
    };
  };

