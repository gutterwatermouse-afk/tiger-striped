/* Simulation ecosystem -----------------------------------------------------
   A temporary, clearly marked set of test accounts an administrator can
   create and delete in one step. Every record made here carries
   `simulation: true`, so deleting the ecosystem never touches real records. */
var SIM_ACCOUNT_COUNT = 50;
var SIM_FIRST = ["Avery", "Brooks", "Cameron", "Dana", "Elliot", "Finley", "Gray", "Harper", "Indigo", "Jordan", "Kai", "Logan", "Morgan", "Nolan", "Oakley", "Parker", "Quinn", "Reese", "Sage", "Taylor", "Umber", "Vale", "Wren", "Xen", "Yael", "Zane", "Blair", "Casey", "Devon", "Emery", "Frankie", "Glenn", "Hollis", "Ira", "Jesse", "Kerry", "Lane", "Micah", "Noel", "Ollie", "Penn", "Remy", "Shay", "Tori", "Uma", "Vinnie", "Wiley", "Yuki", "Zion", "Arden"];
var SIM_LAST = ["Adams", "Bennett", "Carter", "Dawson", "Ellis", "Foster", "Grant", "Hayes", "Irving", "Jensen", "Keller", "Lawson", "Mercer", "Nash", "Olsen", "Porter", "Quincy", "Reeves", "Sawyer", "Turner", "Underwood", "Vance", "Walker", "Young", "Zimmerman", "Ashford", "Bramwell", "Caldwell", "Dunlop", "Easton", "Fairbanks", "Goodwin", "Hartley", "Ingram", "Joyner", "Kingsley", "Lockhart", "Marston", "North", "Orton", "Prescott", "Rowan", "Sinclair", "Thorne", "Upton", "Vaughn", "Weston", "Yates", "Zeller", "Aldridge"];
var SIM_COMPANY_PRE = ["Maple", "Spruce", "Summit", "Northstar", "Riverbend", "Cedar", "Foothills", "Boreal", "Ridgeline", "Copper", "Granite", "Willow", "Aurora", "Trident", "Beacon", "Kodiak", "Sundance", "Parkland", "Highland", "Silver"];
var SIM_COMPANY_SUF = ["Roofing", "Roof Works", "Exteriors", "Contracting", "Shingle Co", "Roof & Gutters", "Building Envelope", "Home Exteriors", "Roofing & Siding", "Trade Crews"];
var SIM_CITIES = ["Calgary", "Edmonton", "Red Deer", "Lethbridge", "Medicine Hat", "Grande Prairie", "Airdrie", "Cochrane", "Okotoks", "St. Albert", "Sherwood Park", "Spruce Grove", "Fort McMurray", "Camrose", "Brooks"];
var SIM_STREETS = ["Maple Ridge Way", "Birchwood Close", "Shannon Drive SE", "Aspen Grove", "Riverside Crescent", "Spruce Hollow", "Cedar Glen", "Willow Bend", "Foothills Drive", "Parkland Terrace", "Lakeview Rise", "Canyon Meadows"];
var SIM_CREW_TAGS = ["A", "B", "C", "D"];

function simulationCrewCount(i) {
  let count = 1;
  if (i % 2 === 0) count += 1;
  if (i % 3 === 0) count += 1;
  if (i % 10 === 0) count += 1;
  return Math.min(4, count);
}

function simulationSummary(s2 = get()) {
  const r = (s2 && s2.roofing) || {};
  const simSales = (r.salesStaff || []).filter((x) => x && x.simulation === true);
  const simPartners = (r.contractors || []).filter((x) => x && x.simulation === true);
  const simCustomers = (s2.customers || []).filter((x) => x && x.simulation === true);
  const simStaff = (s2.staffAccounts || []).filter((x) => x && x.simulation === true && x.role === "admin");
  const crews = simPartners.reduce((n, c) => n + (Array.isArray(c.crews) && c.crews.length ? c.crews.length : 1), 0);
  const workers = (s2.staffAccounts || []).filter((x) => x && x.simulation === true && x.role === "worker").length;
  const multiCrew = simPartners.filter((c) => Array.isArray(c.crews) && c.crews.length > 1).length;
  const active = Boolean(s2.simulation) || simSales.length + simPartners.length + simCustomers.length + simStaff.length > 0;
  return {
    active,
    builtAt: s2.simulation && s2.simulation.builtAt || "",
    admins: simStaff.length,
    sales: simSales.length,
    partners: simPartners.length,
    crews,
    workers,
    multiCrew,
    customers: simCustomers.length,
    total: simStaff.length + simSales.length + simPartners.length + workers + simCustomers.length
  };
}

function buildSimulationEcosystem() {
  const s2 = get();
  if (s2.role !== "admin") return { ok: false, error: "Only an administrator can create the simulation ecosystem." };
  const r = s2.roofing || (s2.roofing = {});
  if (simulationSummary(s2).active) return { ok: false, error: "A simulation ecosystem already exists. Delete it first to build a fresh one." };
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const today = todayISO();
  const year = new Date().getFullYear();
  s2.customers = Array.isArray(s2.customers) ? s2.customers : [];
  s2.staffAccounts = Array.isArray(s2.staffAccounts) ? s2.staffAccounts : [];
  r.salesStaff = Array.isArray(r.salesStaff) ? r.salesStaff : [];
  r.contractors = Array.isArray(r.contractors) ? r.contractors : [];
  r.workerSeats = Number(r.workerSeats) || 0;
  r.salesSeats = Number(r.salesSeats) || 0;
  const ownerName = currentPersona().name || s2.ownerName || "Owner";
  /* One temporary administrator account so the ecosystem has an admin seat. */
  const adminEmail = "sim.admin@simulation.tigerstriped.ca";
  s2.staffAccounts.unshift({
    id: "SIM-ADMIN-01",
    name: "Sim Admin",
    email: adminEmail,
    role: "admin",
    company: "Tiger Striped",
    city: "Calgary",
    created: now,
    appointedAt: now,
    appointedBy: ownerName,
    appointed: true,
    status: "active",
    active: true,
    source: "simulation",
    simulation: true
  });
  let workerCount = 0;
  let multiCrew = 0;
  let crewTotal = 0;
  for (let n = 1; n <= SIM_ACCOUNT_COUNT; n += 1) {
    const i = n - 1;
    const pad = String(n).padStart(2, "0");
    const city = SIM_CITIES[i % SIM_CITIES.length];
    const personName = `${SIM_FIRST[i % SIM_FIRST.length]} ${SIM_LAST[(i * 7 + 3) % SIM_LAST.length]}`;
    /* Sales staff */
    const salesId = `SIM-S-${pad}`;
    const salesEmail = `sales${pad}@simulation.tigerstriped.ca`;
    r.salesStaff.push({
      id: salesId,
      name: personName,
      role: "sales",
      company: "Tiger Striped",
      region: city,
      city,
      email: salesEmail,
      phone: `(403) 555-${String(1200 + n * 7).slice(-4)}`,
      rating: round2(4.5 + ((i * 13) % 5) / 10),
      reviews: 14 + (i * 11) % 180,
      dealsMonth: 2 + (i * 5) % 18,
      revenueMonth: 38e3 + ((i * 7919) % 24) * 1e4,
      bundlesSold: 120 + (i * 173) % 1900,
      bidFeesPaid: 0,
      subscription: "active",
      seatPaidMonth: monthKey(),
      last4: String(4100 + n * 17).slice(-4),
      joined: addDays(today, -(45 + (i * 9) % 500)),
      active: true,
      simulation: true,
      source: "simulation"
    });
    s2.staffAccounts.push({
      id: `SIM-SA-${pad}`,
      name: personName,
      email: salesEmail,
      role: "sales",
      refId: salesId,
      company: "Tiger Striped",
      city,
      created: now,
      appointedAt: now,
      appointedBy: ownerName,
      appointed: true,
      status: "active",
      active: true,
      source: "simulation",
      simulation: true
    });
    /* Partner contractors with one or more crews */
    const partnerName = `${SIM_FIRST[(i * 3 + 11) % SIM_FIRST.length]} ${SIM_LAST[(i * 11 + 5) % SIM_LAST.length]}`;
    const company = `${SIM_COMPANY_PRE[i % SIM_COMPANY_PRE.length]} ${SIM_COMPANY_SUF[i % SIM_COMPANY_SUF.length]} ${city}`;
    const partnerId = `SIM-C-${pad}`;
    const partnerEmail = `partner${pad}@simulation.tigerstriped.ca`;
    const crewCount = simulationCrewCount(i + 1);
    const crews = SIM_CREW_TAGS.slice(0, crewCount).map((tag) => `Crew ${tag}`);
    if (crewCount > 1) multiCrew += 1;
    crewTotal += crewCount;
    r.contractors.push({
      id: partnerId,
      name: partnerName,
      company,
      email: partnerEmail,
      phone: `(403) 555-${String(1400 + n * 11).slice(-4)}`,
      city,
      crew: crewCount * 4,
      crews,
      crewCount,
      trade: "roofing",
      trades: ["roofing", "siding", "eavestrough"],
      rating: round2(4.4 + ((i * 7) % 7) / 10),
      reviews: 16 + (i * 13) % 320,
      jobsDone: 24 + (i * 17) % 280,
      bundlesDay: 18 + (i * 7) % 60,
      bundlesWeek: 130 + (i * 31) % 300,
      bundlesMonth: 540 + (i * 47) % 900,
      revenueMonth: 42e3 + (i * 2917) % 17 * 1e4,
      onTime: 90 + (i * 3) % 10,
      safety: i % 6 === 5 ? "B" : "A",
      bidFeesPaid: 0,
      walletBalance: 2400,
      walletTxns: [],
      last4: String(5200 + n * 13).slice(-4),
      accountType: "TSF Free Business Chequing",
      subscription: "active",
      seatPaidMonth: monthKey(),
      joined: addDays(today, -(70 + (i * 13) % 640)),
      perDay: Array.from({ length: 14 }, (_, d) => 18 + ((i * 17 + d * 9) % 58)),
      active: true,
      simulation: true,
      source: "simulation"
    });
    s2.staffAccounts.push({
      id: `SIM-CA-${pad}`,
      name: partnerName,
      email: partnerEmail,
      role: "contractor",
      refId: partnerId,
      company,
      city,
      created: now,
      appointedAt: now,
      appointedBy: ownerName,
      appointed: true,
      status: "active",
      active: true,
      source: "simulation",
      simulation: true
    });
    crews.forEach((crewName, ci) => {
      workerCount += 1;
      const tag = String.fromCharCode(97 + ci);
      const workerName = `${SIM_FIRST[(i * 5 + ci * 7 + 19) % SIM_FIRST.length]} ${SIM_LAST[(i * 9 + ci * 5 + 23) % SIM_LAST.length]}`;
      s2.staffAccounts.push({
        id: `SIM-W-${pad}-${ci + 1}`,
        name: workerName,
        email: `crew${pad}.${tag}@simulation.tigerstriped.ca`,
        role: "worker",
        refId: partnerId,
        company,
        city,
        crew: crewName,
        created: now,
        appointedAt: now,
        appointedBy: ownerName,
        appointed: true,
        status: "active",
        active: true,
        source: "simulation",
        simulation: true
      });
    });
    /* Customers */
    const customerName = `${SIM_FIRST[(i * 9 + 7) % SIM_FIRST.length]} ${SIM_LAST[(i * 3 + 17) % SIM_LAST.length]}`;
    const street = SIM_STREETS[i % SIM_STREETS.length];
    s2.customers.push({
      id: `SIM-CUS-${pad}`,
      name: customerName,
      email: `customer${pad}@simulation.tigerstriped.ca`,
      phone: `(403) 555-${String(1600 + n * 11).slice(-4)}`,
      address: `${100 + i * 7} ${street}`,
      city,
      province: "AB",
      postalCode: `T${1 + (i % 7)}B ${1 + (i % 9)}${String.fromCharCode(65 + i % 26)}${i % 10}`,
      since: String(year),
      stage: "new",
      source: "simulation",
      created: now,
      simulation: true
    });
  }
  /* Keep any real staff in place and add the simulation roster on top. */
  s2.simulation = {
    builtAt: now,
    builtBy: ownerName,
    accounts: {
      admins: 1,
      sales: SIM_ACCOUNT_COUNT,
      partners: SIM_ACCOUNT_COUNT,
      crews: crewTotal,
      workers: workerCount,
      multiCrew,
      customers: SIM_ACCOUNT_COUNT
    }
  };
  if (typeof syncSubscriptionTotals === "function") syncSubscriptionTotals(s2);
  addAudit({
    action: "Simulation ecosystem created",
    subject: "Temporary accounts",
    outcome: `1 admin \u00B7 ${SIM_ACCOUNT_COUNT} sales \u00B7 ${SIM_ACCOUNT_COUNT} partners \u00B7 ${crewTotal} crews \u00B7 ${SIM_ACCOUNT_COUNT} customers`
  });
  save();
  return { ok: true };
}

function clearSimulationEcosystem() {
  const s2 = get();
  if (s2.role !== "admin") return { ok: false, error: "Only an administrator can delete the simulation ecosystem." };
  if (!simulationSummary(s2).active) return { ok: false, error: "There is no simulation ecosystem to delete." };
  const r = s2.roofing || {};
  const lower = (v) => String(v || "").trim().toLowerCase();
  const isSim = (x) => Boolean(x && x.simulation === true);
  const emails = /* @__PURE__ */ new Set();
  const ids = /* @__PURE__ */ new Set();
  const names = /* @__PURE__ */ new Set();
  const collect = (list) => {
    (list || []).forEach((x) => {
      if (!isSim(x)) return;
      if (x.email) emails.add(lower(x.email));
      if (x.id) ids.add(x.id);
      if (x.name) names.add(lower(x.name));
    });
  };
  collect(s2.staffAccounts);
  collect(s2.customers);
  collect(r.salesStaff);
  collect(r.contractors);
  /* Partner names and emails are what the company's money ledger puts on bid
     fees, seat charges and partner-funds top-ups. */
  const partnerKeys = /* @__PURE__ */ new Set();
  (r.contractors || []).forEach((c) => {
    if (!isSim(c)) return;
    [c.company, c.email].forEach((v) => {
      const t = lower(v);
      if (t) partnerKeys.add(t);
    });
  });
  /* Every job tied to a simulated customer, partner, salesperson or admin. */
  const simWo = /* @__PURE__ */ new Set();
  (r.workOrders || []).forEach((w) => {
    if (!w) return;
    if (isSim(w) || ids.has(w.customerId) || names.has(lower(w.customer)) || emails.has(lower(w.customerEmail)) || ids.has(w.winnerId) || ids.has(w.contractorId) || emails.has(lower(w.contractorEmail)) || names.has(lower(w.soldBy))) simWo.add(w.id);
  });
  (r.savedWorkOrders || []).forEach((w) => {
    if (w && (isSim(w) || simWo.has(w.id))) simWo.add(w.id);
  });
  const linked = (x) => {
    if (!x || typeof x !== "object") return false;
    if (isSim(x)) return true;
    return Boolean(simWo.has(x.woId) || simWo.has(x.workOrderId) || simWo.has(x.jobId));
  };
  const simInvoiceIds = /* @__PURE__ */ new Set();
  (s2.invoices || []).forEach((i) => {
    if (i && linked(i) && i.id) simInvoiceIds.add(i.id);
  });
  const hasSimRefText = (value) => {
    const text = String(value || "");
    if (!text) return false;
    for (const id of simWo) if (id && text.includes(id)) return true;
    const low = text.toLowerCase();
    for (const key of partnerKeys) if (key && low.includes(key)) return true;
    return false;
  };
  /* Money that moved through company funds for simulated work: customer escrow
     funded and later refunded, material suppliers paid and net crew cash paid.
     Deleting the simulation removes that money movement too, so the company
     account returns to what it held before the test. */
  let simJobCash = 0;
  (r.workOrders || []).forEach((w) => {
    if (!w || !simWo.has(w.id)) return;
    const inv = (s2.invoices || []).find((i) => i && i.woId === w.id);
    const esc = (s2.escrows || []).find((e) => e && e.woId === w.id);
    const funded = round2(Number(esc?.funded != null ? esc.funded : esc?.amount) || 0);
    const refund = round2(Number(esc?.refundedAmount) || 0);
    const supplierPaid = round2((s2.accounting?.supplierPayments || []).filter((p) => p && p.woId === w.id).reduce((n4, p) => n4 + (Number(p.amount) || 0), 0));
    const crewCash = round2(Number(w.contractorPaidCash != null ? w.contractorPaidCash : Math.max(0, (Number(w.contractorPaidAmount) || 0) - (Number(w.contractorHoldback) || 0))));
    simJobCash = round2(simJobCash + funded - refund - supplierPaid - crewCash);
    inv;
  });
  const simLedgerRows = (s2.store?.ledger || []).filter((row) => row && hasSimRefText(row.note));
  const simLedgerCash = round2(simLedgerRows.reduce((n4, row) => n4 + (row.cash === false ? 0 : Number(row.amount) || 0), 0));
  s2.staffAccounts = (s2.staffAccounts || []).filter((x) => !linked(x) && !emails.has(lower(x.email)) && !ids.has(x.id));
  s2.customers = (s2.customers || []).filter((x) => !linked(x) && !emails.has(lower(x.email)) && !ids.has(x.id));
  r.salesStaff = (r.salesStaff || []).filter((x) => !linked(x) && !emails.has(lower(x.email)) && !ids.has(x.id));
  r.contractors = (r.contractors || []).filter((x) => !linked(x) && !emails.has(lower(x.email)) && !ids.has(x.id));
  /* Jobs and every paper attached to them. */
  ["workOrders", "savedWorkOrders", "estimates", "quotes", "quoteRequests", "documents", "receipts", "dailyProgress", "safetySignoffs", "crewLog", "watchlist", "reviews", "disputes", "payouts", "workerSeatLog", "submissions"].forEach((key) => {
    if (Array.isArray(r[key])) r[key] = r[key].filter((x) => !linked(x) && !(x && simWo.has(x.id) && key !== "crewLog"));
  });
  ["invoices", "escrows", "purchaseOrders", "roofingQuotes", "roofingEstimates", "roofingContractors", "roofingReviews", "alerts", "emailOutbox", "notifications"].forEach((key) => {
    if (Array.isArray(s2[key])) s2[key] = s2[key].filter((x) => !linked(x) && !emails.has(lower(x && x.email)) && !ids.has(x && x.id));
  });
  if (r.subscriptions && Array.isArray(r.subscriptions.invoices)) {
    r.subscriptions.invoices = r.subscriptions.invoices.filter((i) => !ids.has(i && i.contractorId) && !isSim(i));
  }
  if (r.subscriptions && Array.isArray(r.subscriptions.seatPayments)) {
    r.subscriptions.seatPayments = r.subscriptions.seatPayments.filter((p) => !ids.has(p && p.contractorId) && !ids.has(p && p.refId) && !emails.has(lower(p && p.email)) && !isSim(p));
  }
  if (s2.accounting) {
    const a = s2.accounting;
    if (Array.isArray(a.supplierPayments)) a.supplierPayments = a.supplierPayments.filter((p) => !linked(p) && !simWo.has(p && p.woId));
    if (Array.isArray(a.expenses)) a.expenses = a.expenses.filter((x) => !linked(x) && !hasSimRefText(x && (x.note || x.memo || x.vendor)));
    if (Array.isArray(a.journal)) {
      a.journal = a.journal.filter((e) => {
        if (!e) return false;
        if (linked(e)) return false;
        if (simInvoiceIds.has(e.ref) || simWo.has(e.ref || e.sourceId || e.jobId)) return false;
        if (hasSimRefText(e.memo) || hasSimRefText(e.key)) return false;
        if (emails.has(lower(e.email))) return false;
        return true;
      });
    }
  }
  if (s2.store) {
    if (Array.isArray(s2.store.ledger)) {
      const drop = /* @__PURE__ */ new Set(simLedgerRows);
      s2.store.ledger = s2.store.ledger.filter((row) => !drop.has(row));
    }
    const reversal = round2(simJobCash + simLedgerCash);
    if (reversal) s2.store.funds = round2((Number(s2.store.funds) || 0) - reversal);
  }
  if (s2.payroll && Array.isArray(s2.payroll.employees)) {
    s2.payroll.employees = s2.payroll.employees.filter((e) => !linked(e) && !emails.has(lower(e && e.email)) && !ids.has(e && e.id));
  }
  if (s2.audit && Array.isArray(s2.audit)) {
    s2.audit = s2.audit.filter((a) => !isSim(a) && !simWo.has(a && a.subject) && !emails.has(lower(a && a.actorEmail)));
  }
  delete s2.simulation;
  if (typeof syncSubscriptionTotals === "function") syncSubscriptionTotals(s2);
  /* Rebuild the books from the remaining real records so opening cash, invoice
     signatures and the bank all agree again straight after the deletion. */
  if (typeof reconcile === "function") {
    try {
      reconcile();
    } catch (err) {
    }
  }
  addAudit({
    action: "Simulation ecosystem deleted",
    subject: "Temporary accounts",
    outcome: "All simulated accounts, crews, customers, jobs and papers removed"
  });
  save();
  return { ok: true };
}

function simulationPage() {
  const s2 = get();
  if (s2.role !== "admin") return { title: "Simulation", eyebrow: "Owner controls", html: `<div class="empty">Administrators only.</div>` };
  const sum = simulationSummary(s2);
  const r = s2.roofing || {};
  const simPartners = (r.contractors || []).filter((x) => x && x.simulation === true);
  const simSales = (r.salesStaff || []).filter((x) => x && x.simulation === true);
  const simCustomers = (s2.customers || []).filter((x) => x && x.simulation === true);
  const when = sum.builtAt ? new Date(sum.builtAt).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" }) : "";
  const html = `
  <div class="page-head">
    <div>
      <div class="eyebrow">${icon("users")} Owner controls</div>
      <h1>Simulation ecosystem</h1>
      <p class="muted">Build a temporary test office of made-up accounts, run real jobs through the roofing portal with them, then delete every simulated account and its records in one step. Real records are never touched.</p>
    </div>
    <div class="actions">${badge(sum.active ? "Simulation active" : "No simulation", sum.active ? "tiger" : "ghost")}</div>
  </div>
  ${sum.active ? `
  <div class="card pad">
    <div class="card-head"><h3>${icon("shield")}Temporary ecosystem on this office</h3>${badge("Built " + esc(when), "ghost")}</div>
    <div class="grid four mt10">
      <div class="stat"><div class="stat-label">Administrator</div><div class="stat-value">${sum.admins}</div><div class="tiny dim">Sim Admin login</div></div>
      <div class="stat"><div class="stat-label">Sales staff</div><div class="stat-value">${sum.sales}</div><div class="tiny dim">sales01–sales50 @simulation</div></div>
      <div class="stat"><div class="stat-label">Partner contractors</div><div class="stat-value">${sum.partners}</div><div class="tiny dim">${sum.multiCrew} with multiple crews · ${sum.crews} crews total</div></div>
      <div class="stat"><div class="stat-label">Customers</div><div class="stat-value">${sum.customers}</div><div class="tiny dim">Homeowners ready for jobs</div></div>
    </div>
    <div class="note mt12">${icon("user")} ${sum.workers} crew logins were created, one for each crew, so every crew can sign in on its own. Delete the simulation to remove the 1 administrator, ${sum.sales} sales staff, ${sum.partners} partners, ${sum.workers} crew logins, ${sum.customers} customers and any jobs, invoices, PDFs and bookkeeping entries made with them.</div>
    <div class="flex gap8 mt12 wrap">
      <button type="button" class="btn danger" data-action="simulation-clear-open">${icon("trash")}Delete simulation ecosystem</button>
      <a class="btn ghost" href="#/team">${icon("users")}Open People &amp; access</a>
      <a class="btn ghost" href="#/contractors">${icon("star")}Open Partner cards</a>
    </div>
  </div>` : `
  <div class="card pad">
    <div class="card-head"><h3>${icon("plus")}Build the temporary ecosystem</h3></div>
    <p class="muted">One click creates: 1 simulation administrator, ${SIM_ACCOUNT_COUNT} sales staff, ${SIM_ACCOUNT_COUNT} partner contractors (one to four crews each), a sign-in for every crew, and ${SIM_ACCOUNT_COUNT} customers. All accounts use addresses ending in <strong>@simulation.tigerstriped.ca</strong> and are tagged so they can be deleted together.</p>
    <div class="grid four mt12">
      <div class="stat"><div class="stat-label">Administrator</div><div class="stat-value">1</div></div>
      <div class="stat"><div class="stat-label">Sales staff</div><div class="stat-value">${SIM_ACCOUNT_COUNT}</div></div>
      <div class="stat"><div class="stat-label">Partners + crews</div><div class="stat-value">${SIM_ACCOUNT_COUNT}</div><div class="tiny dim">single and multiple crews</div></div>
      <div class="stat"><div class="stat-label">Customers</div><div class="stat-value">${SIM_ACCOUNT_COUNT}</div></div>
    </div>
    <div class="flex gap8 mt12">
      <button type="button" class="btn primary" data-action="simulation-build">${icon("plus")}Create simulation ecosystem</button>
    </div>
  </div>`}
  ${sum.active ? `
  <div class="card pad mt12">
    <div class="card-head"><h3>${icon("users")}Partner crews in the simulation</h3><span class="tiny dim">${sum.partners} partners · ${sum.crews} crews</span></div>
    <div class="tbl-wrap"><table class="tbl compact">
      <thead><tr><th>Partner</th><th>City</th><th>Login</th><th class="r">Crews</th></tr></thead>
      <tbody>
        ${simPartners.slice(0, 12).map((c) => `<tr><td><strong>${esc(c.company)}</strong><div class="tiny dim">${esc(c.name)}</div></td><td>${esc(c.city || "")}</td><td class="small">${esc(c.email)}</td><td class="r">${(c.crews || []).map((x) => badge(esc(x), "ghost")).join(" ")}</td></tr>`).join("")}
      </tbody>
    </table></div>
    <div class="tiny dim mt8">Showing 12 of ${sum.partners} partners. All ${sum.partners} sales staff, ${sum.partners} partners, ${sum.workers} crew logins and ${sum.customers} customers are listed under People &amp; access.</div>
  </div>
  <div class="card pad mt12">
    <div class="card-head"><h3>${icon("users")}Sales staff and customers</h3></div>
    <div class="grid two">
      <div><div class="tiny dim mb6">Sales staff (${simSales.length})</div>${simSales.slice(0, 6).map((x) => `<div class="small">${esc(x.name)} · <span class="dim">${esc(x.email)}</span></div>`).join("")}<div class="tiny dim mt6">… and ${Math.max(0, simSales.length - 6)} more</div></div>
      <div><div class="tiny dim mb6">Customers (${simCustomers.length})</div>${simCustomers.slice(0, 6).map((x) => `<div class="small">${esc(x.name)} · <span class="dim">${esc(x.city || "")} · ${esc(x.address || "")}</span></div>`).join("")}<div class="tiny dim mt6">… and ${Math.max(0, simCustomers.length - 6)} more</div></div>
    </div>
  </div>` : ""}
  `;
  return { title: "Simulation ecosystem", eyebrow: "Owner controls", html };
}

var handlersSimulation = {
  "simulation-build": () => {
    const res = buildSimulationEcosystem();
    if (!res.ok) return toast("Simulation not created", res.error || "Try again.", "warn");
    const sum = simulationSummary();
    toast("Simulation ecosystem created", `${sum.sales} sales staff, ${sum.partners} partners (${sum.crews} crews) and ${sum.customers} customers are ready to use.`, "ok");
    render();
  },
  "simulation-clear-open": () => {
    const s2 = get();
    if (s2.role !== "admin") return;
    const sum = simulationSummary(s2);
    openModal({
      title: "Delete the simulation ecosystem?",
      subtitle: `${sum.admins} admin \u00B7 ${sum.sales} sales \u00B7 ${sum.partners} partners \u00B7 ${sum.crews} crews \u00B7 ${sum.customers} customers`,
      body: `<p class="muted">This removes every simulated account and the records made with them: the temporary administrator, sales staff, partner contractors with their crews, crew logins, customers, plus their jobs, estimates, invoices, receipts, PDFs, escrow rows and bookkeeping entries.</p>
        <div class="note bad mt10">${icon("alert")} Real staff, real customers, real jobs and the owner account stay exactly as they are. This cannot be undone.</div>`,
      action: "simulation-clear",
      submitLabel: "Yes, delete simulation",
      danger: true
    });
  },
  "simulation-clear": () => {
    const res = clearSimulationEcosystem();
    if (!res.ok) { closeModal(); return toast("Simulation not deleted", res.error || "Try again.", "warn"); }
    closeModal();
    toast("Simulation ecosystem deleted", "All simulated accounts, crews, customers, jobs and papers were removed. Real records are unchanged.", "ok");
    render();
  }
};
