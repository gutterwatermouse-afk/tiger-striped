  // files/js/reno.js
  var RENO = {
    name: "Reno",
    title: "AI controller & site maintenance",
    bio: "Reno is the AI controller that keeps the workspace tidy and the books honest. Once a day it sweeps every portal \u2014 the books, purchase orders, escrow, invoices, payroll, jobs, auctions, quotes, people, trade pages, the feed, the messenger, documents and storage \u2014 and writes an AI issues file for the administrator. It also runs a live check every ten minutes, fixes safe things by itself, and tells you the shortest path to anything that still needs a person."
  };
  var EVERY_MS = 10 * 60 * 1e3;
  var KEEP_RUNS = 24;
  var KEEP_REPORTS = 7;
  var DAY = 864e5;
  var renoPage = (route, fallbackLabel, fallbackHref) => {
    const key = String(route || "").replace(/^#\//, "").split("?")[0];
    const page = typeof pageEntry === "function" ? pageEntry(key) : null;
    return page ? { label: page.label, href: page.href, route: page.route } : { label: fallbackLabel, href: fallbackHref || `#/${key}`, route: key };
  };
  var RENO_TRADES_RAW = [
    ["roofing", "Roofing portal", "#/roofing"],
    ["siding", "Siding portal", "#/rhino"],
    ["stone", "Masonry stone portal", "#/honeybadger"],
    ["solar", "Solar portal", "#/solar"],
    ["hvac", "Heating & cooling", "#/hvac"],
    ["electrical", "Electrical", "#/electrical"],
    ["plumbing", "Plumbing", "#/plumbing"],
    ["steam", "Steamfitting", "#/steam"],
    ["carpentry", "Carpentry", "#/carpentry"],
    ["drywall", "Drywall", "#/drywall"],
    ["welding", "Welding", "#/welding"],
    ["windows", "Windows & doors", "#/windows"],
    ["eavestrough", "Eavestrough", "#/eavestrough"],
    ["painting", "Painting", "#/painting"],
    ["insulation", "Insulation", "#/insulation"],
    ["concrete", "Concrete flatwork", "#/concrete"]
  ];
  var RENO_PORTALS_RAW = [
    { id: "today", label: "Today", href: "#/today", checks: ["setup", "sample"] },
    { id: "morning", label: "Owner morning", href: "#/morning", checks: [] },
    { id: "work-orders", label: "Work orders & estimates", href: "#/work-orders", checks: ["drafts", "records", "dupes", "billing", "trade-pricing"] },
    { id: "quotes", label: "Quote requests", href: "#/quote-portal", checks: ["quotes"] },
    { id: "auctions", label: "Auctions", href: "#/auctions", checks: ["auctions"] },
    { id: "jobs", label: "Jobs in progress", href: "#/jobs-in-progress", checks: ["schedule"] },
    { id: "customers", label: "Customer book", href: "#/sales-customers", checks: ["contacts"] },
    { id: "partners", label: "Partners", href: "#/partners", checks: ["applications"] },
    { id: "purchase-orders", label: "Purchase orders", href: "#/purchase-orders", checks: ["po-math"] },
    { id: "escrow", label: "Escrow register", href: "#/escrow-register", checks: ["escrow-check"] },
    { id: "invoices", label: "Invoices", href: "#/accounting", checks: ["invoice-match", "invoice-value", "invoice-math", "overdue"] },
    { id: "accounting", label: "Accounting & books", href: "#/accounting", checks: ["books", "holdback", "supplier-match", "job-costing"] },
    { id: "accounting-portal", label: "Accounting portal", href: "#/accounting-portal", checks: [] },
    { id: "payroll", label: "Payroll", href: "#/payroll", checks: ["payroll-check"] },
    { id: "receipts", label: "Receipts", href: "#/receipts", checks: [] },
    { id: "documents", label: "Documents & invoices", href: "#/roofing-documents", checks: ["storage", "filed"] },
    { id: "supplier-prices", label: "Supplier prices", href: "#/supplier-prices", checks: [] },
    { id: "team", label: "Team & access", href: "#/team", checks: ["people", "trials"] },
    { id: "subscriptions", label: "Subscription revenue", href: "#/subscriptions", checks: ["subscription-check"] },
    { id: "health-safety", label: "Health & safety", href: "#/health-safety", checks: ["safety-check"] },
    { id: "messenger", label: "Messenger", href: "#/messenger", checks: ["messenger"] },
    { id: "tradesbook", label: "The Chalk Line", href: "#/tradesbook", checks: ["chalk"] },
    { id: "store", label: "Tiger Store", href: "#/tiger-store", checks: ["store-check"] },
    { id: "inbox", label: "Inbox & alerts", href: "#/inbox", checks: ["inbox-check"] },
    { id: "customer-portal", label: "Customer portal", href: "#/customer", checks: ["customer-check"] },
    { id: "crew-portal", label: "Crew portal", href: "#/crew", checks: ["crew-check"] },
    { id: "audit", label: "Audit trail", href: "#/audit", checks: ["audit"] },
    { id: "roof-finishes", label: "Roof finishes", href: "#/roof-finishes", checks: ["finishes-check"] },
    { id: "roof3d", label: "3D Roof Studio", href: "#/roof3d", checks: ["roof3d-check"] },
    { id: "estimator", label: "Estimate portal", href: "#/estimator", checks: ["estimator-check"] },
    { id: "manual-estimate", label: "Manual estimate", href: "#/manual-estimate", checks: ["manual-check"] },
    { id: "measure-roof", label: "Measure roof", href: "#/measure-roof", checks: ["measure-check"] },
    { id: "partner-receipts", label: "Partner receipts", href: "#/partner-receipts", checks: ["partner-receipts-check"] }
  ];
  var RENO_TRADES = RENO_TRADES_RAW.slice();
  var RENO_PORTALS = [];
  /* Every portal link and name comes from the shared page list, so the Reno
     page and AI insights cannot point at a route the app does not have. This
     runs once more after the app defines ROUTES, NAV and ROUTE_ROLES. */
  function renoBindPages() {
    RENO_TRADES = RENO_TRADES_RAW.map(([id, label, href]) => {
      const page = renoPage(href, label, href);
      return [id, page.label, page.href];
    });
    RENO_PORTALS = RENO_PORTALS_RAW.map((p) => {
      const page = renoPage(p.href, p.label, p.href);
      const keep = p.id === "invoices";
      return { ...p, label: keep ? p.label : page.label, href: page.href, route: page.route };
    }).concat(RENO_TRADES.map(([id, label, href]) => ({ id: `trade-${id}`, label, href, route: String(href).replace(/^#\//, ""), checks: [`trade-${id}`], trade: id })));
  }
  var r2 = (value) => Math.round((Number(value) || 0) * 100) / 100;
  var renoDay = (value) => {
    const d = value ? new Date(value) : /* @__PURE__ */ new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  var OUTDATED_COPY = [
    [/\blorem ipsum\b/i, "Lorem ipsum placeholder"],
    [/\bTODO\b/, "unfinished TODO text"],
    [/\bTBD\b/, "unfinished TBD text"],
    [/\bundefined\b/, "literal undefined text"],
    [/\bNaN\b/, "literal NaN text"],
    [/\[object Object\]/, "unreadable object text"],
    [/\b7% removed\b/i, "old 7% pricing note"],
    [/\bless 7%\b/i, "old 7% pricing note"],
    [/\bwith 7% removed\b/i, "old 7% pricing note"],
    [/\b7% reduction\b/i, "old 7% pricing note"],
    [/\balready removed\b/i, "old pricing note"],
    [/\b5% waste allowance on top\b/i, "old double-waste note"],
    [/\bprice\b[^\n]{0,30}\$450\b/i, "old roofing price"]
  ];
  var log = () => {
    const s2 = get();
    if (!s2.reno || typeof s2.reno !== "object" || Array.isArray(s2.reno)) s2.reno = {};
    if (!Array.isArray(s2.reno.runs)) s2.reno.runs = [];
    if (!Array.isArray(s2.reno.reports)) s2.reno.reports = [];
    if (!s2.reno.portalDays || typeof s2.reno.portalDays !== "object" || Array.isArray(s2.reno.portalDays)) s2.reno.portalDays = {};
    if (typeof s2.reno.sweeps !== "number") s2.reno.sweeps = 0;
    return s2.reno;
  };
  var ago = (value) => value ? Date.now() - new Date(value).getTime() : Infinity;
  var stampOf = (value) => {
    const t = new Date(value || 0).getTime();
    return Number.isFinite(t) && t > 0 ? t : NaN;
  };
  var isDraft = (w) => String(w.status || "").toLowerCase() === "draft";
  var isLive = (w) => ["in_auction", "auction", "awarded", "in_progress", "scheduled"].includes(String(w.status || "").toLowerCase());
  var isBilled = (w, invoices) => invoices.some((i) => i.woId === w.id);
  var finding = (id, label, status2, detail2, extra = {}) => ({ id, label, status: status2, detail: detail2, ...extra });
  var attempt = (id, label, fn) => {
    try {
      return fn();
    } catch (err) {
      return finding(id, label, "warn", `Reno could not read this: ${String(err.message || err).slice(0, 120)}`);
    }
  };
  function checks() {
    const s2 = get();
    const roof = s2.roofing || {};
    const invoices = Array.isArray(s2.invoices) ? s2.invoices : [];
    const jobs = Array.isArray(roof.workOrders) ? roof.workOrders : [];
    const quotes2 = Array.isArray(roof.quoteRequests) ? roof.quoteRequests : [];
    const docs = Array.isArray(roof.documents) ? roof.documents : [];
    const out = [];
    out.push(attempt("books", "The books balance", () => {
      const tb = trialBalance();
      return tb.balanced ? finding("books", "The books balance", "ok", `Debits ${money(tb.dr)} match credits ${money(tb.cr)} across ${tb.rows.length} accounts.`) : finding("books", "The books balance", "bad", `Debits ${money(tb.dr)} against credits ${money(tb.cr)} \u2014 out by ${money(tb.dr - tb.cr)}. Reno will re-post the ledger.`, { fix: true });
    }));
    out.push(attempt("invoice-match", "Every invoice matches a job", () => {
      const orphan = invoices.filter((i) => i.woId && !jobs.some((w) => w.id === i.woId));
      return orphan.length ? finding("invoice-match", "Every invoice matches a job", "warn", `${orphan.length} invoice${orphan.length === 1 ? "" : "s"} point at a work order that is no longer on file (${orphan.slice(0, 3).map((i) => i.id).join(", ")}).`, { href: "#/accounting" }) : finding("invoice-match", "Every invoice matches a job", "ok", `${invoices.length} invoice${invoices.length === 1 ? "" : "s"} on file, every one tied to its work order.`);
    }));
    out.push(attempt("invoice-value", "Every invoice has a value", () => {
      const empty2 = invoices.filter((i) => !(Number(i.amount) > 0));
      return empty2.length ? finding("invoice-value", "Every invoice has a value", "warn", `${empty2.length} invoice${empty2.length === 1 ? "" : "s"} carry no amount (${empty2.slice(0, 3).map((i) => i.id).join(", ")}).`, { href: "#/accounting" }) : finding("invoice-value", "Every invoice has a value", "ok", "No blank or zero-dollar invoices are sitting on the books.");
    }));
    out.push(attempt("overdue", "No invoice is far overdue", () => {
      const late = invoices.filter((i) => i.status !== "paid" && ago(i.issued) > 45 * DAY);
      return late.length ? finding("overdue", "No invoice is far overdue", "warn", `${late.length} unpaid invoice${late.length === 1 ? "" : "s"} issued more than 45 days ago.`, { href: "#/accounting" }) : finding("overdue", "No invoice is far overdue", "ok", "Every unpaid invoice is inside the 45-day window.");
    }));
    out.push(attempt("holdback", "Holdback is released on time", () => {
      const held = jobs.filter((w) => ["complete", "completed"].includes(w.status) && isBilled(w, invoices));
      const holdDays = (w) => (w.trade === "concrete" ? 90 : 60);
      const due = held.filter((w) => {
        const done = w.completedAt || w.completionAcceptance?.acceptedAt || w.substantialPerformanceAt;
        return done && ago(done) > holdDays(w) * DAY && !w.holdbackReleased;
      });
      return due.length ? finding("holdback", "Holdback is released on time", "warn", `${due.length} completed job${due.length === 1 ? "" : "s"} past the Alberta holdback period (60 days from substantial performance, or 90 days for concrete) with holdback still held (${due.slice(0, 3).map((w) => w.id).join(", ")}).`, { href: "#/accounting" }) : finding("holdback", "Holdback is released on time", "ok", "Nothing is held past the Alberta holdback period: 60 days from substantial performance, or 90 days for concrete.");
    }));
    out.push(attempt("drafts", "No job is stuck in draft", () => {
      const stale = jobs.filter((w) => isDraft(w) && ago(w.updatedAt || w.createdAt || w.savedAt) > 14 * DAY);
      return stale.length ? finding("drafts", "No job is stuck in draft", "warn", `${stale.length} draft work order${stale.length === 1 ? "" : "s"} untouched for over two weeks (${stale.slice(0, 3).map((w) => w.id).join(", ")}). Send them to auction or clear them out.`, { href: "#/saved-work-orders" }) : finding("drafts", "No job is stuck in draft", "ok", "Nothing has been sitting in draft for two weeks.");
    }));
    out.push(attempt("auctions", "Auctions are drawing bids", () => {
      const ending = jobs.filter((w) => w.status === "in_auction" && w.auction?.endsAt).filter((w) => {
        const left = new Date(w.auction.endsAt).getTime() - Date.now();
        return left > 0 && left < DAY && !(w.auction.bids || []).length;
      });
      return ending.length ? finding("auctions", "Auctions are drawing bids", "warn", `${ending.length} auction${ending.length === 1 ? "" : "s"} close${ending.length === 1 ? "s" : ""} within a day with no bids (${ending.slice(0, 3).map((w) => w.id).join(", ")}).`, { href: "#/auctions" }) : finding("auctions", "Auctions are drawing bids", "ok", "Every auction closing in the next day has bids on it.");
    }));
    out.push(attempt("quotes", "Quote requests get answered", () => {
      const cold = quotes2.filter((q) => (q.status || "New") === "New" && ago(q.sentAt || q.createdAt || q.at) > 3 * DAY);
      return cold.length ? finding("quotes", "Quote requests get answered", "warn", `${cold.length} quote request${cold.length === 1 ? "" : "s"} have waited more than three days (${cold.slice(0, 3).map((q) => q.id).join(", ")}).`, { href: "#/quote-portal" }) : finding("quotes", "Quote requests get answered", "ok", "No quote request has been waiting more than three days.");
    }));
    out.push(attempt("records", "Live jobs have a name and a place", () => {
      const thin = jobs.filter((w) => isLive(w) && (!w.customer || !w.address));
      return thin.length ? finding("records", "Live jobs have a name and a place", "warn", `${thin.length} live job${thin.length === 1 ? "" : "s"} missing a customer or an address (${thin.slice(0, 3).map((w) => w.id).join(", ")}).`, { href: "#/roofing" }) : finding("records", "Live jobs have a name and a place", "ok", "Every live job carries the customer and the address the crew needs.");
    }));
    out.push(attempt("storage", "There is room for more files", () => {
      const used = docs.reduce((n4, d) => n4 + (Number(d.bytes) || 0), 0);
      const share2 = MAX_STORAGE_BYTES ? used / MAX_STORAGE_BYTES : 0;
      const detail2 = `${money(used)} of files in ${docs.length} document${docs.length === 1 ? "" : "s"} \u2014 ${Math.round(share2 * 100)}% of the ${STORAGE_MB} MB workspace.`;
      if (share2 >= 0.95) return finding("storage", "There is room for more files", "bad", `${detail2} Uploads will start being refused.`, { href: "#/roofing-documents" });
      if (share2 >= 0.8) return finding("storage", "There is room for more files", "warn", `${detail2} Time to clear out old uploads.`, { href: "#/roofing-documents" });
      return finding("storage", "There is room for more files", "ok", detail2);
    }));
    out.push(attempt("smooth", "Nothing holds the scroll", () => {
      const t = tidyReport();
      const held = t.traps + t.smooth + t.blur;
      if (!held) return finding("smooth", "Nothing holds the scroll", "ok", "No panel on this screen grabs the gesture and keeps it, and nothing blurred is drawn over content that moves.");
      return finding("smooth", "Nothing holds the scroll", "ok", `Reno freed ${t.traps} scroll panel${t.traps === 1 ? "" : "s"}, switched ${t.smooth} smooth scroll${t.smooth === 1 ? "" : "s"} to instant and flattened ${t.blur} blurred bar${t.blur === 1 ? "" : "s"} on the last screen it tidied.`, { tidy: true });
    }));
    out.push(attempt("clutter", "No card is on the page twice", () => {
      const t = tidyReport();
      const cleared = t.dupes + t.empty;
      if (!cleared) return finding("clutter", "No card is on the page twice", "ok", "Every card on this screen is there once and carries something.");
      return finding("clutter", "No card is on the page twice", "ok", `Reno hid ${t.dupes} repeated card${t.dupes === 1 ? "" : "s"} and cleared ${t.empty} empty card${t.empty === 1 ? "" : "s"} on the last screen it tidied.`, { tidy: true });
    }));
    out.push(attempt("dupes", "No job or invoice is on file twice", () => {
      const keyOf = (w) => `${String(w.customer || "").toLowerCase()}|${String(w.address || "").toLowerCase()}|${String(w.trade || "roofing")}`;
      const jobsSeen = /* @__PURE__ */ new Map();
      const jobDupes = [];
      jobs.forEach((w) => {
        if (!w.customer || !w.address) return;
        const key = keyOf(w);
        if (jobsSeen.has(key)) jobDupes.push(w.id);
        else jobsSeen.set(key, w);
      });
      const invSeen = /* @__PURE__ */ new Map();
      const invDupes = [];
      invoices.forEach((i) => {
        if (!i.woId) return;
        const key = `${i.woId}|${Number(i.amount) || 0}`;
        if (invSeen.has(key)) invDupes.push(i.id);
        else invSeen.set(key, i);
      });
      const all = [...jobDupes, ...invDupes];
      return all.length ? finding("dupes", "No job or invoice is on file twice", "warn", `${jobDupes.length} job${jobDupes.length === 1 ? "" : "s"} and ${invDupes.length} invoice${invDupes.length === 1 ? "" : "s"} look like a second copy (${all.slice(0, 3).join(", ")}). Reno will not delete a record \u2014 open them and clear the spare yourself.`, { href: "#/saved-work-orders" }) : finding("dupes", "No job or invoice is on file twice", "ok", "Every job and invoice on file is the only copy.");
    }));
    out.push(attempt("applications", "Every application gets an answer", () => {
      const apps = Array.isArray(s2.contractorApplications) ? s2.contractorApplications : [];
      const overdue = apps.filter((a) => {
        const stage = String(a.status || "").toLowerCase();
        if (/hired|declined|rejected|withdrawn|approved|active|closed/.test(stage)) return false;
        const promised = stampOf(a.expected) || stampOf(a.submitted);
        return Number.isFinite(promised) && promised < Date.now() - DAY;
      });
      return overdue.length ? finding("applications", "Every application gets an answer", "warn", `${overdue.length} application${overdue.length === 1 ? "" : "s"} went past the date you promised an answer (${overdue.slice(0, 3).map((a) => a.id || a.company).join(", ")}).`, { href: "#/contractor-applications" }) : finding("applications", "Every application gets an answer", "ok", `${apps.length} application${apps.length === 1 ? "" : "s"} on file, none past its answer date.`);
    }));
    out.push(attempt("messenger", "No message is left waiting", () => {
      const threads = Array.isArray(s2.messenger?.threads) ? s2.messenger.threads : [];
      const stale = threads.filter((t) => !/closed|resolved|done|archived/i.test(String(t.status || ""))).filter((t) => {
        const last = stampOf(t.updatedAt || t.createdAt);
        return Number.isFinite(last) && last < Date.now() - 3 * DAY;
      });
      return stale.length ? finding("messenger", "No message is left waiting", "warn", `${stale.length} conversation${stale.length === 1 ? "" : "s"} in the messenger have had no reply for three days (${stale.slice(0, 3).map((t) => t.subject || t.partyName || t.id).join(", ")}).`, { href: "#/messenger" }) : finding("messenger", "No message is left waiting", "ok", threads.length ? `All ${threads.length} conversations have been answered in the last three days.` : "No conversations are open in the messenger.");
    }));
    out.push(attempt("people", "Every person has an email and a role", () => {
      const staff = Array.isArray(s2.staffAccounts) ? s2.staffAccounts : [];
      const thin = staff.filter((p) => !String(p.email || "").trim() || !String(p.role || "").trim());
      return thin.length ? finding("people", "Every person has an email and a role", "warn", `${thin.length} account${thin.length === 1 ? "" : "s"} in People & access are missing an email or a role (${thin.slice(0, 3).map((p) => p.name || p.id).join(", ")}), so they cannot sign in or be paid.`, { href: "#/team" }) : finding("people", "Every person has an email and a role", "ok", `${staff.length} account${staff.length === 1 ? "" : "s"} on file, every one with an email and a role.`);
    }));
    out.push(attempt("contacts", "Every customer has an email and a phone", () => {
      const customers = Array.isArray(s2.customers) ? s2.customers : [];
      const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
      const phoneOk = (v) => String(v || "").replace(/\D/g, "").length >= 10;
      if (!customers.length) return finding("contacts", "Every customer has an email and a phone", "ok", "No customers are on file yet, so there is no one to reach.");
      const noEmail = customers.filter((c) => !emailOk(c.email));
      const noPhone = customers.filter((c) => !phoneOk(c.phone));
      if (!noEmail.length && !noPhone.length) return finding("contacts", "Every customer has an email and a phone", "ok", `${customers.length} customer${customers.length === 1 ? "" : "s"} on file, every one with an email and a phone number.`);
      const who = (list2) => list2.slice(0, 3).map((c) => c.name || c.id).join(", ");
      const parts = [];
      if (noEmail.length) parts.push(`${noEmail.length} customer${noEmail.length === 1 ? " has" : "s have"} no usable email (${who(noEmail)})`);
      if (noPhone.length) parts.push(`${noPhone.length} ${noPhone.length === 1 ? "has" : "have"} no phone number${noEmail.length ? "" : ` (${who(noPhone)})`}`);
      return finding("contacts", "Every customer has an email and a phone", "warn", `The customer file has contact gaps: ${parts.join(", and ")}. Quotes, invoices and job updates cannot reach them until the office fills it in.`, { href: "#/sales-customers" });
    }));
    out.push(attempt("trials", "A trial turns into a paid seat", () => {
      const staff = Array.isArray(s2.staffAccounts) ? s2.staffAccounts : [];
      const over = staff.filter((p) => {
        if (!p.trial) return false;
        const end = trialEndsAt(p);
        return end && new Date(end).getTime() < Date.now();
      });
      return over.length ? finding("trials", "A trial turns into a paid seat", "warn", `${over.length} free trial${over.length === 1 ? " has" : "s have"} run past its 14 days and is still not on a paid seat (${over.slice(0, 3).map((p) => p.name || p.email).join(", ")}).`, { href: "#/subscriptions" }) : finding("trials", "A trial turns into a paid seat", "ok", "No free trial is running past its 14 days.");
    }));
    out.push(attempt("chalk", "Every post in The Chalk Line has an author", () => {
      const posts = Array.isArray(s2.tradesbook?.posts) ? s2.tradesbook.posts : [];
      const broken = posts.filter((p) => !(p.author?.name || p.author?.email || p.by) || !String(p.body || "").trim());
      const replies = posts.reduce((n4, p) => n4 + (Array.isArray(p.comments) ? p.comments.filter((c) => !String(c.body || c.text || "").trim()).length : 0), 0);
      const all = broken.length + replies;
      return all ? finding("chalk", "Every post in The Chalk Line has an author", "warn", `${all} item${all === 1 ? "" : "s"} in the feed ${all === 1 ? "is" : "are"} missing an author or a body (${broken.slice(0, 3).map((p) => p.id).join(", ") || `${replies} blank repl${replies === 1 ? "y" : "ies"}`}), so the crew sees an empty line with nobody behind it.`, { href: "#/tradesbook" }) : finding("chalk", "Every post in The Chalk Line has an author", "ok", `${posts.length} post${posts.length === 1 ? "" : "s"} in the feed, every one with an author and a body.`);
    }));
    out.push(attempt("filed", "Every document is filed to a job", () => {
      const loose = docs.filter((d) => d.woId && !jobs.some((w) => w.id === d.woId));
      return loose.length ? finding("filed", "Every document is filed to a job", "warn", `${loose.length} document${loose.length === 1 ? "" : "s"} point at a job that is no longer on file (${loose.slice(0, 3).map((d) => d.name || d.id).join(", ")}).`, { href: "#/roofing-documents" }) : finding("filed", "Every document is filed to a job", "ok", `${docs.length} document${docs.length === 1 ? "" : "s"} on file, every one that names a job names one that exists.`);
    }));
    out.push(attempt("billing", "Finished jobs get an invoice", () => {
      const done = jobs.filter((w) => String(w.status || "").toLowerCase() === "complete" && !isBilled(w, invoices));
      const late = done.filter((w) => {
        const t = stampOf(w.completedAt || w.updatedAt || w.createdAt);
        return !Number.isFinite(t) || t < Date.now() - 7 * DAY;
      });
      return late.length ? finding("billing", "Finished jobs get an invoice", "warn", `${late.length} finished job${late.length === 1 ? "" : "s"} have had no invoice for a week (${late.slice(0, 3).map((w) => w.id).join(", ")}).`, { href: "#/accounting" }) : finding("billing", "Finished jobs get an invoice", "ok", "Every completed job has its invoice on the books.");
    }));
    out.push(attempt("schedule", "Nothing is booked in the past", () => {
      const past = jobs.filter((w) => ["scheduled", "in_progress"].includes(String(w.status || "").toLowerCase())).filter((w) => {
        const t = stampOf(w.scheduledFor || w.startDate || w.scheduled);
        return Number.isFinite(t) && t < Date.now() - DAY;
      });
      return past.length ? finding("schedule", "Nothing is booked in the past", "warn", `${past.length} job${past.length === 1 ? "" : "s"} are still marked as booked for a day that has gone by (${past.slice(0, 3).map((w) => w.id).join(", ")}).`, { href: "#/jobs-in-progress" }) : finding("schedule", "Nothing is booked in the past", "ok", "Every job on the board is booked for today or later.");
    }));
    out.push(attempt("setup", "The company details are filled in", () => {
      const prof = s2.profile || {};
      const missing = [
        ["name", "a company name"],
        ["email", "an email"],
        ["phone", "a phone number"],
        ["address", "an address"]
      ].filter(([k]) => !String(prof[k] || "").trim()).map(([, label]) => label);
      return missing.length ? finding("setup", "The company details are filled in", "warn", `Company setup is missing ${missing.join(", ")}. Quotes, invoices and work orders print with that gap on them.`, { href: "#/setup" }) : finding("setup", "The company details are filled in", "ok", "The name, email, phone and address print on every quote and invoice.");
    }));
    out.push(attempt("audit", "The office keeps an audit trail", () => {
      const trail = Array.isArray(s2.audit) ? s2.audit : [];
      const apps = Array.isArray(s2.contractorApplications) ? s2.contractorApplications.length : 0;
      const busy = jobs.length + invoices.length + apps + docs.length;
      if (!busy) return finding("audit", "The office keeps an audit trail", "ok", "No records yet, so there is nothing to write down.");
      return trail.length ? finding("audit", "The office keeps an audit trail", "ok", `${trail.length} entr${trail.length === 1 ? "y" : "ies"} written across ${busy} records.`) : finding("audit", "The office keeps an audit trail", "warn", `${busy} records are on file but the audit trail is empty \u2014 open a record and save it so the change is written down.`, { href: "#/audit" });
    }));
    out.push(attempt("sample", "The business is running on real data", () => {
      const sampleOn = Boolean(s2.sampleMode) || jobs.some((w) => w.sample);
      return sampleOn ? finding("sample", "The business is running on real data", "warn", "The sample company is loaded. Clear it from the banner so the books and the job board only show real work.", { href: "#/welcome" }) : finding("sample", "The business is running on real data", "ok", "No practice data is mixed in with the company records.");
    }));

    /* ---------- Financial integrity: purchase orders, suppliers, escrow, GST and invoices ---------- */
    out.push(attempt("po-math", "Every purchase order adds up", () => {
      const pos = Array.isArray(s2.purchaseOrders) ? s2.purchaseOrders : [];
      const bad = [];
      pos.forEach((p) => {
        if (!p || !p.id) return;
        const lines = Array.isArray(p.lines) ? p.lines : [];
        const lineSum = r2(lines.reduce((n4, l) => n4 + Number(l.amount != null ? l.amount : r2((Number(l.qty) || 0) * (Number(l.cost) || 0))), 0));
        const qtyBad = lines.some((l) => l.amount != null && Math.abs(Number(l.amount) - r2((Number(l.qty) || 0) * (Number(l.cost) || 0))) > 0.02);
        const sub = r2(p.subtotal);
        const gst = r2(p.gst);
        const tot = r2(p.total);
        if (Math.abs(lineSum - sub) > 0.02 || Math.abs(sub + gst - tot) > 0.02 || Math.abs(gst - r2(sub * 0.05)) > 0.02 || qtyBad) bad.push(p.id);
      });
      const orphan = pos.filter((p) => p && p.woId && !jobs.some((w) => w.id === p.woId));
      if (bad.length || orphan.length) return finding("po-math", "Every purchase order adds up", "bad", `${bad.length} purchase order${bad.length === 1 ? "" : "s"} do not add up (${bad.slice(0, 3).join(", ") || "none"}) and ${orphan.length} point at a missing job. Lines, subtotal, 5% GST and total must match.`, { href: "#/purchase-orders" });
      return finding("po-math", "Every purchase order adds up", "ok", `${pos.length} purchase order${pos.length === 1 ? "" : "s"} checked: lines, subtotal, 5% GST and total all match.`);
    }));
    out.push(attempt("supplier-match", "Supplier bills match the purchase orders", () => {
      const pos = Array.isArray(s2.purchaseOrders) ? s2.purchaseOrders : [];
      const pays = Array.isArray(s2.accounting?.supplierPayments) ? s2.accounting.supplierPayments : [];
      const bills = typeof supplierBalances === "function" ? supplierBalances() : [];
      const poByJob = {};
      pos.forEach((p) => { if (p && p.woId) poByJob[p.woId] = r2((poByJob[p.woId] || 0) + Number(p.total)); });
      const paidByJob = {};
      pays.forEach((p) => { if (p && p.woId) paidByJob[p.woId] = r2((paidByJob[p.woId] || 0) + Number(p.amount)); });
      const mismatches = [];
      Object.keys(poByJob).forEach((woId) => {
        const po = poByJob[woId];
        const paid = r2(paidByJob[woId] || 0);
        const row = bills.find((b) => b.woId === woId);
        const billed = r2(row ? row.billed : 0);
        if (paid > po + 0.02) mismatches.push(`${woId} paid ${money(paid)} on a ${money(po)} order`);
        else if (billed > po + 0.02) mismatches.push(`${woId} bill ${money(billed)} on a ${money(po)} order`);
      });
      if (mismatches.length) return finding("supplier-match", "Supplier bills match the purchase orders", "bad", `${mismatches.length} job${mismatches.length === 1 ? "" : "s"} carry a supplier bill or payment above the purchase-order total: ${mismatches.slice(0, 3).join("; ")}. The bill must equal the PO subtotal plus its GST.`, { href: "#/accounting" });
      return finding("supplier-match", "Supplier bills match the purchase orders", "ok", `${Object.keys(poByJob).length} ordered job${Object.keys(poByJob).length === 1 ? "" : "s"} checked: no supplier bill or payment is above the purchase-order total.`);
    }));
    out.push(attempt("job-costing", "Job material cost matches the purchase orders", () => {
      const entries = Array.isArray(s2.accounting?.journal) ? s2.accounting.journal : [];
      const byKey = /* @__PURE__ */ new Map(entries.map((e) => [e.key, e]));
      const pos = Array.isArray(s2.purchaseOrders) ? s2.purchaseOrders : [];
      const bad = [];
      const jobsWithPo = [...new Set(pos.map((p) => p && p.woId).filter(Boolean))];
      jobsWithPo.forEach((woId) => {
        const jobPos = pos.filter((p) => p && p.woId === woId);
        const sub = r2(jobPos.reduce((n4, p) => n4 + Number(p.subtotal), 0));
        const gst = r2(jobPos.reduce((n4, p) => n4 + Number(p.gst), 0));
        const tot = r2(jobPos.reduce((n4, p) => n4 + Number(p.total), 0));
        const entry = byKey.get(`job:${woId}:materials`);
        if (!entry) {
          if (invoices.some((i) => i.woId === woId)) bad.push(`${woId} has no materials ledger entry`);
          return;
        }
        const net = (code) => r2((entry.lines || []).filter((l) => l.code === code).reduce((n4, l) => n4 + (Number(l.dr) || 0) - (Number(l.cr) || 0), 0));
        if (Math.abs(net("5000") - sub) > 0.03 || Math.abs(net("1200") - gst) > 0.03 || Math.abs(-net("2050") - tot) > 0.03) {
          bad.push(`${woId} ledger cost ${money(net("5000"))} + ITC ${money(net("1200"))} vs PO ${money(sub)} + ${money(gst)}`);
        }
      });
      if (bad.length) return finding("job-costing", "Job material cost matches the purchase orders", "bad", `${bad.length} job${bad.length === 1 ? "" : "s"} carry a ledger materials cost or GST credit that does not match the purchase orders: ${bad.slice(0, 2).join("; ")}.`, { href: "#/accounting" });
      return finding("job-costing", "Job material cost matches the purchase orders", "ok", `${jobsWithPo.length} ordered job${jobsWithPo.length === 1 ? "" : "s"} checked: materials expense equals PO subtotal, input tax credit equals PO GST, and the payable equals the PO total.`);
    }));
    out.push(attempt("escrow-check", "Escrow balances and material releases match", () => {
      const list2 = Array.isArray(s2.escrows) ? s2.escrows : [];
      const bad = [];
      list2.forEach((e) => {
        if (!e) return;
        const funded = r2(typeof escrowFunded === "function" ? escrowFunded(e) : (e.funded != null ? e.funded : e.amount));
        const mat = r2(e.materialReleased);
        const rel = r2(e.releasedAmount);
        const ref = r2(e.refundedAmount);
        const out = r2(mat + rel + ref);
        if (mat > funded + 0.02 || out > funded + 0.02) bad.push(`${e.woId || e.id} pays out more than was funded`);
        if (String(e.status || "") === "released" && Math.abs(out - funded) > 0.05) bad.push(`${e.woId || e.id} is closed but out by ${money(funded - out)}`);
        const pos = (s2.purchaseOrders || []).filter((p) => p && p.woId === e.woId && ["sent", "received"].includes(p.status));
        if (pos.length) {
          const poTotal = r2(pos.reduce((n4, p) => n4 + Number(p.total), 0));
          const invMat = r2(e.materialInvoice);
          if (Math.abs(invMat - poTotal) > 0.02) bad.push(`${e.woId || e.id} material invoice ${money(invMat)} vs PO ${money(poTotal)}`);
          if (mat > poTotal + 0.02) bad.push(`${e.woId || e.id} material release ${money(mat)} above PO ${money(poTotal)}`);
        }
      });
      if (bad.length) return finding("escrow-check", "Escrow balances and material releases match", "bad", `${bad.length} escrow problem${bad.length === 1 ? "" : "s"}: ${bad.slice(0, 3).join("; ")}.`, { href: "#/escrow-register" });
      return finding("escrow-check", "Escrow balances and material releases match", "ok", `${list2.length} escrow account${list2.length === 1 ? "" : "s"} checked: funded = material release + completion release + refund, and every material release equals its purchase orders.`);
    }));
    out.push(attempt("invoice-math", "Every invoice adds up", () => {
      const bad = invoices.filter((i) => {
        if (!i) return false;
        const amount = r2(i.amount);
        const gst = r2(i.gst);
        const total = r2(i.total);
        if (Math.abs(gst - r2(amount * 0.05)) > 0.02) return true;
        if (Math.abs(total - (amount + gst)) > 0.02) return true;
        const lines = Array.isArray(i.lines) ? i.lines : [];
        if (lines.length && lines.every((l) => l && l.amount != null)) {
          const lineSum = r2(lines.reduce((n4, l) => n4 + Number(l.amount), 0));
          if (Math.abs(lineSum - amount) > 0.05) return true;
        }
        return false;
      }).map((i) => i.id);
      if (bad.length) return finding("invoice-math", "Every invoice adds up", "bad", `${bad.length} invoice${bad.length === 1 ? "" : "s"} do not add up (${bad.slice(0, 3).join(", ")}): the lines, subtotal, 5% GST and total must agree.`, { href: "#/accounting" });
      return finding("invoice-math", "Every invoice adds up", "ok", `${invoices.length} invoice${invoices.length === 1 ? "" : "s"} checked: lines = subtotal, GST = 5%, total = subtotal + GST.`);
    }));
    out.push(attempt("trade-pricing", "Roofing rates match the current city table", () => {
      const table = typeof ALBERTA_ROOF_PRICES !== "undefined" && Array.isArray(ALBERTA_ROOF_PRICES) ? ALBERTA_ROOF_PRICES : [];
      const known = new Set(table.map((row) => String(row.city || "").toLowerCase()));
      const rows = [...jobs, ...quotes2, ...(Array.isArray(roof.estimates) ? roof.estimates : [])];
      const missing = rows.filter((r) => r && (!r.trade || r.trade === "roofing") && r.city && !known.has(String(r.city).toLowerCase()));
      if (table.length < 100) return finding("trade-pricing", "Roofing rates match the current city table", "bad", `The Alberta roof price table has only ${table.length} rows. Every Alberta city and town must carry a current rate.`, { href: "#/roofing" });
      if (missing.length) return finding("trade-pricing", "Roofing rates match the current city table", "warn", `${missing.length} roofing record${missing.length === 1 ? "" : "s"} use a city outside the current rate table (${missing.slice(0, 3).map((m) => m.city || m.id).join(", ")}).`, { href: "#/roofing" });
      return finding("trade-pricing", "Roofing rates match the current city table", "ok", `${table.length} Alberta city and town rates on file; every roofing record uses a city with a current rate.`);
    }));
    out.push(attempt("payroll-check", "Payroll runs have sane totals", () => {
      const runs = Array.isArray(s2.payroll?.runs) ? s2.payroll.runs : [];
      const employees = Array.isArray(s2.payroll?.employees) ? s2.payroll.employees : [];
      const bad = runs.filter((run) => {
        if (!run || run.voided === true || !run.totals) return false;
        const gross = Number(run.totals.gross) || 0;
        const net = Number(run.totals.net) || 0;
        return net < -0.02 || (gross > 0 && net > gross + 0.02);
      });
      if (bad.length) return finding("payroll-check", "Payroll runs have sane totals", "bad", `${bad.length} pay run${bad.length === 1 ? "" : "s"} show a negative net pay or net pay above gross.`, { href: "#/payroll" });
      return finding("payroll-check", "Payroll runs have sane totals", "ok", `${employees.length} employee${employees.length === 1 ? "" : "s"} and ${runs.length} pay run${runs.length === 1 ? "" : "s"} checked; no negative or over-gross net pay.`);
    }));
    out.push(attempt("subscription-check", "Subscription records are valid", () => {
      const raw2 = s2.roofing?.subscriptions;
      const rows = Array.isArray(raw2) ? raw2 : Array.isArray(raw2?.rows) ? raw2.rows : [];
      const bad = rows.filter((r) => r && (Number(r.amount) < 0 || Number(r.monthly) < 0 || Number(r.seats) < 0));
      if (bad.length) return finding("subscription-check", "Subscription records are valid", "warn", `${bad.length} subscription row${bad.length === 1 ? "" : "s"} carry a negative amount, monthly charge or seat count.`, { href: "#/subscriptions" });
      return finding("subscription-check", "Subscription records are valid", "ok", `${rows.length} subscription row${rows.length === 1 ? "" : "s"} checked; no negative amounts or seat counts.`);
    }));
    out.push(attempt("safety-check", "Safety records are complete", () => {
      const signs = Array.isArray(s2.roofing?.safetySignoffs) ? s2.roofing.safetySignoffs : [];
      const bad = signs.filter((x) => !x || !x.woId || !String(x.date || "").trim() || !String(x.name || "").trim());
      if (bad.length) return finding("safety-check", "Safety records are complete", "warn", `${bad.length} safety sign-off${bad.length === 1 ? "" : "s"} are missing a job, date or name.`, { href: "#/health-safety" });
      return finding("safety-check", "Safety records are complete", "ok", `${signs.length} safety sign-off${signs.length === 1 ? "" : "s"} checked; every one carries a job, date and name.`);
    }));
    out.push(attempt("store-check", "Tiger Store items are priced", () => {
      const items = Array.isArray(s2.tigerStore?.items) ? s2.tigerStore.items : [];
      const bad = items.filter((i) => i && (!String(i.name || "").trim() || !(Number(i.price) > 0)));
      if (bad.length) return finding("store-check", "Tiger Store items are priced", "warn", `${bad.length} store item${bad.length === 1 ? "" : "s"} are missing a name or a positive price.`, { href: "#/tiger-store" });
      return finding("store-check", "Tiger Store items are priced", "ok", `${items.length} store item${items.length === 1 ? "" : "s"} checked; every one has a name and a positive price.`);
    }));
    out.push(attempt("inbox-check", "Alerts are readable", () => {
      const alerts = Array.isArray(s2.alerts) ? s2.alerts : [];
      const bad = alerts.filter((a) => !a || (!String(a.title || "").trim() && !String(a.body || "").trim()));
      if (bad.length) return finding("inbox-check", "Alerts are readable", "warn", `${bad.length} alert${bad.length === 1 ? "" : "s"} carry no title or body.`, { href: "#/inbox" });
      return finding("inbox-check", "Alerts are readable", "ok", `${alerts.length} alert${alerts.length === 1 ? "" : "s"} checked; every one has text.`);
    }));
    out.push(attempt("customer-check", "Customer records are not duplicated", () => {
      const rows = Array.isArray(s2.customers) ? s2.customers : [];
      const seen = /* @__PURE__ */ new Set();
      const dupes = [];
      rows.forEach((c) => {
        const email = String(c?.email || "").trim().toLowerCase();
        if (!email) return;
        if (seen.has(email)) dupes.push(email);
        else seen.add(email);
      });
      if (dupes.length) return finding("customer-check", "Customer records are not duplicated", "warn", `${dupes.length} customer email${dupes.length === 1 ? "" : "s"} appear on more than one customer record.`, { href: "#/sales-customers" });
      return finding("customer-check", "Customer records are not duplicated", "ok", `${rows.length} customer${rows.length === 1 ? "" : "s"} checked; no duplicate customer email.`);
    }));
    out.push(attempt("crew-check", "Crew progress reports are filed", () => {
      const reports = Array.isArray(s2.roofing?.dailyProgress) ? s2.roofing.dailyProgress : [];
      const bad = reports.filter((x) => !x || !x.woId || !String(x.at || "").trim());
      if (bad.length) return finding("crew-check", "Crew progress reports are filed", "warn", `${bad.length} crew progress report${bad.length === 1 ? "" : "s"} are missing a job or time.`, { href: "#/crew" });
      return finding("crew-check", "Crew progress reports are filed", "ok", `${reports.length} crew progress report${reports.length === 1 ? "" : "s"} checked; every one names its job and time.`);
    }));
    RENO_TRADES.forEach(([trade, label, href]) => {
      const id = `trade-${trade}`;
      out.push(attempt(id, `${label} records`, () => {
        const list2 = jobs.filter((w) => (w.trade || "roofing") === trade && String(w.status || "").toLowerCase() !== "draft");
        const bad = list2.filter((w) => !w.customer || !w.address || !(Number(w.estimate) > 0));
        if (bad.length) return finding(id, `${label} records`, "warn", `${bad.length} ${label.toLowerCase()} job${bad.length === 1 ? "" : "s"} are missing a customer, address or price (${bad.slice(0, 3).map((w) => w.id).join(", ")}).`, { href });
        return finding(id, `${label} records`, "ok", `${list2.length} job${list2.length === 1 ? "" : "s"} on file; no stale or incomplete records found in this portal.`);
      }));
    });
    out.push(attempt("finishes-check", "Roof finishes are priced", () => {
      const list = typeof ROOF_FINISHES !== "undefined" && Array.isArray(ROOF_FINISHES) ? ROOF_FINISHES : [];
      const bad = list.filter((f) => !f || !f.label || !(Number(f.pricing && f.pricing.typical) > 0));
      if (list.length < 17) return finding("finishes-check", "Roof finishes are priced", "warn", `${list.length} roof finishes found; 17 are expected.`, { href: "#/roof-finishes" });
      if (bad.length) return finding("finishes-check", "Roof finishes are priced", "warn", `${bad.length} roof finish${bad.length === 1 ? "" : "es"} have no label or installed price.`, { href: "#/roof-finishes" });
      return finding("finishes-check", "Roof finishes are priced", "ok", `${list.length} roof finishes checked; every one has a name and installed price.`);
    }));
    out.push(attempt("roof3d-check", "3D Roof Studio designs are saved cleanly", () => {
      const studio = roof.roofStudio && typeof roof.roofStudio === "object" ? roof.roofStudio : {};
      const saved = Array.isArray(studio.saved) ? studio.saved : [];
      const bad = saved.filter((d) => !d || !d.id);
      if (bad.length) return finding("roof3d-check", "3D Roof Studio designs are saved cleanly", "warn", `${bad.length} saved 3D design${bad.length === 1 ? "" : "s"} are missing an id.`, { href: "#/roof3d" });
      return finding("roof3d-check", "3D Roof Studio designs are saved cleanly", "ok", `${saved.length} saved 3D design${saved.length === 1 ? "" : "s"} checked; every one has an id.`);
    }));
    out.push(attempt("estimator-check", "Estimates are complete", () => {
      const ests = Array.isArray(roof.estimates) ? roof.estimates : [];
      const bad = ests.filter((e) => !e || !String(e.customer || "").trim() || !String(e.address || "").trim() || !(Number(e.estimate) > 0));
      if (bad.length) return finding("estimator-check", "Estimates are complete", "warn", `${bad.length} estimate${bad.length === 1 ? "" : "s"} are missing a customer, address or price.`, { href: "#/estimator" });
      const signed = ests.filter((e) => e && e.signedAt && !e.woId).length;
      if (signed) return finding("estimator-check", "Estimates are complete", "warn", `${signed} signed estimate${signed === 1 ? " is" : "s are"} not turned into a work order yet.`, { href: "#/estimator" });
      return finding("estimator-check", "Estimates are complete", "ok", `${ests.length} estimate${ests.length === 1 ? "" : "s"} checked; all have a customer, address, price and a work order when signed.`);
    }));
    out.push(attempt("manual-check", "Manual estimates are complete", () => {
      const manual = jobs.filter((w) => w && w.manual === true);
      const bad = manual.filter((w) => !String(w.customer || "").trim() || !String(w.address || "").trim() || !(Number(w.estimate) > 0));
      if (bad.length) return finding("manual-check", "Manual estimates are complete", "warn", `${bad.length} manual estimate${bad.length === 1 ? "" : "s"} are missing a customer, address or price.`, { href: "#/manual-estimate" });
      return finding("manual-check", "Manual estimates are complete", "ok", `${manual.length} manual estimate${manual.length === 1 ? "" : "s"} checked; all have a customer, address and price.`);
    }));
    out.push(attempt("measure-check", "Roof measurements have an area and pitch", () => {
      const ests = Array.isArray(roof.estimates) ? roof.estimates : [];
      const snaps = ests.reduce((n4, e) => n4 + (Array.isArray(e && e.roofSnaps) ? e.roofSnaps.length : 0), 0);
      const tops = ests.filter((e) => e && e.sitePhotos && e.sitePhotos.top).length + jobs.filter((w) => w && w.sitePhotos && w.sitePhotos.top).length;
      const snapsBad = [];
      ests.forEach((e) => (Array.isArray(e && e.roofSnaps) ? e.roofSnaps : []).forEach((s) => { if (!s || !(Number(s.sqft) > 0) || !(Number(s.pitch) > 0)) snapsBad.push(s); }));
      if (snapsBad.length) return finding("measure-check", "Roof measurements have an area and pitch", "warn", `${snapsBad.length} roof snap${snapsBad.length === 1 ? "" : "s"} are missing an area or pitch.`, { href: "#/measure-roof" });
      return finding("measure-check", "Roof measurements have an area and pitch", "ok", `${snaps} roof snap${snaps === 1 ? "" : "s"} and ${tops} overhead top view${tops === 1 ? "" : "s"} on file; every snap has an area and pitch.`);
    }));
    out.push(attempt("partner-receipts-check", "Partner receipts are complete", () => {
      const scans = Array.isArray(s2.receiptScans) ? s2.receiptScans : [];
      const bad = scans.filter((r) => !r || !(Number(r.total ?? r.credited) > 0) || !String(r.vendor || "").trim() || !String(r.date || "").trim());
      const owed = scans.filter((r) => r && Number(r.credited) > 0 && !r.paidAt && !r.fundsCreditedAt && r.settled !== true).length;
      if (bad.length) return finding("partner-receipts-check", "Partner receipts are complete", "warn", `${bad.length} partner receipt${bad.length === 1 ? "" : "s"} are missing a store, date or amount.`, { href: "#/partner-receipts" });
      if (owed) return finding("partner-receipts-check", "Partner receipts are complete", "warn", `${owed} partner receipt${owed === 1 ? "" : "s"} are filed and waiting to be paid back.`, { href: "#/partner-receipts" });
      return finding("partner-receipts-check", "Partner receipts are complete", "ok", `${scans.length} partner receipt${scans.length === 1 ? "" : "s"} checked; every one has a store, date and amount.`);
    }));
    out.push(attempt("copy-audit", "No outdated or placeholder text is left", () => {
      const hits = copyAuditHits();
      if (hits.length) return finding("copy-audit", "No outdated or placeholder text is left", "warn", `${hits.length} outdated or placeholder text hit${hits.length === 1 ? "" : "s"} found (${hits.slice(0, 4).map((h) => `${h.what} in ${h.where}`).join("; ")}). Fix the wording so the portal shows current information.`, { href: "#/reno" });
      return finding("copy-audit", "No outdated or placeholder text is left", "ok", "No outdated pricing copy, placeholder text, undefined, NaN or unreadable object text found in the records or the open screen.");
    }));
    return out;
  }
  function copyAuditHits() {
    const hits = [];
    const test = (text, where) => {
      if (!text || hits.length >= 40) return;
      const value = String(text);
      if (value.length > 500) return;
      for (const [pattern, what] of OUTDATED_COPY) {
        if (pattern.test(value)) {
          hits.push({ where, what });
          break;
        }
      }
    };
    if (typeof document !== "undefined") {
      const view = document.querySelector(".view") || document.getElementById("view");
      if (view) {
        /* Leave Reno's own report and check list out, so the audit wording never
           flags itself (for example the words undefined or NaN in a description). */
        const clone = view.cloneNode(true);
        clone.querySelectorAll("#reno-report,.reno-list,.reno-check,.reno-ai-box,.reno-portals").forEach((el) => el.remove());
        const screenText = String(clone.textContent || "").replace(/\s+/g, " ").slice(0, 30000);
        test(screenText, "open screen");
      }
    }
    const s2 = get();
    const skip = /^(reno|audit|sessions|supportChat|whatsNew|preferences|authLog|cards|accounts|transactions|payroll|tigerStore|photos?|images?|avatar|logo|signature|photodata|photosdata|dataurl|password|pass|pin|secret|token|hash|salt|session|store|weather|geoCache|series|messenger|salesDesk|salesHistory|saleHistory|saleRoom|tradesbook|ring|outline|roofOutline|roofLookup|roofDims)$/i;
    const seen = /* @__PURE__ */ new Set();
    let scanned = 0;
    const walk = (value, path, depth) => {
      if (scanned > 3500 || hits.length >= 40 || depth > 7) return;
      if (typeof value === "string") {
        if (!value || value.length > 500) return;
        scanned += 1;
        test(value, path || "record");
        return;
      }
      if (Array.isArray(value)) {
        value.slice(0, 300).forEach((item, i) => walk(item, `${path}[${i}]`, depth + 1));
        return;
      }
      if (!value || typeof value !== "object") return;
      if (seen.has(value)) return;
      seen.add(value);
      Object.keys(value).forEach((key) => {
        if (skip.test(key)) return;
        walk(value[key], path ? `${path}.${key}` : key, depth + 1);
      });
    };
    walk(s2, "", 0);
    return hits;
  }
  var TRAPPING = [".fold-body", ".how-body", ".scope-steps", ".choice-buttons", ".chat", ".room-chat", ".msg-list", ".tbl-wrap", ".reno-list"];
  var MOVING_BARS = [".mobile-tabs", ".install-banner", ".topbar", ".sidebar", ".quote-decision", ".owner-wx", ".msg-list"];
  var KEEP_SCROLLING = ".modal-backdrop,.modal,.spick-menu,dialog";
  var blankTidy = () => ({ traps: 0, smooth: 0, blur: 0, dupes: 0, empty: 0, at: null });
  var lastTidy = null;
  var keptScroller = (el) => Boolean(el.closest && el.closest(KEEP_SCROLLING));
  var styleOf = (el) => typeof getComputedStyle === "function" ? getComputedStyle(el) : null;
  function tidyScreen() {
    const report = { ...blankTidy(), at: (/* @__PURE__ */ new Date()).toISOString() };
    if (typeof document === "undefined" || !document.querySelectorAll) {
      lastTidy = report;
      return report;
    }
    const seen = /* @__PURE__ */ new Set();
    TRAPPING.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (seen.has(el) || keptScroller(el)) return;
        seen.add(el);
        const cs = styleOf(el);
        if (!cs) return;
        const hold = String(cs.overscrollBehaviorY || cs.overscrollBehavior || "");
        if (hold === "contain" || hold === "none") {
          el.style.overscrollBehaviorY = "auto";
          el.style.overscrollBehaviorX = "auto";
          report.traps += 1;
        }
        if (String(cs.scrollBehavior || "") === "smooth") {
          el.style.scrollBehavior = "auto";
          report.smooth += 1;
        }
      });
    });
    const bars = /* @__PURE__ */ new Set();
    MOVING_BARS.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (bars.has(el) || keptScroller(el)) return;
        bars.add(el);
        const cs = styleOf(el);
        if (!cs || !/(fixed|sticky)/.test(String(cs.position || ""))) return;
        const blur = String(cs.backdropFilter || cs.webkitBackdropFilter || "");
        if (!blur || blur === "none") return;
        el.style.backdropFilter = "none";
        el.style.webkitBackdropFilter = "none";
        report.blur += 1;
      });
    });
    const scope = document.querySelector(".view") || document.body;
    if (scope) {
      const parents = /* @__PURE__ */ new Set();
      scope.querySelectorAll(".card").forEach((card) => {
        if (card.parentElement) parents.add(card.parentElement);
      });
      parents.forEach((parent) => {
        const cards = [...parent.children].filter((kid) => kid.classList && kid.classList.contains("card"));
        const printed = /* @__PURE__ */ new Map();
        cards.forEach((card) => {
          if (card.dataset.renoDup === "gone") return;
          const text = String(card.textContent || "").replace(/\s+/g, " ").trim();
          const signature = `${card.className}|${text}`;
          if (printed.has(signature) && text.length >= 40) {
            card.dataset.renoDup = "gone";
            card.style.display = "none";
            report.dupes += 1;
            return;
          }
          printed.set(signature, card);
          const inUse = card.querySelector("button,a,input,select,textarea,form,img,svg,table,canvas,video");
          if (!inUse && text.length < 12) {
            card.dataset.renoEmpty = "gone";
            card.style.display = "none";
            report.empty += 1;
          }
        });
      });
    }
    lastTidy = report;
    return report;
  }
  var tidyReport = () => lastTidy || blankTidy();
  var tidyLine = () => {
    const t = tidyReport();
    const parts = [];
    if (t.traps) parts.push(`${t.traps} scroll panel${t.traps === 1 ? "" : "s"} freed`);
    if (t.smooth) parts.push(`${t.smooth} smooth scroll${t.smooth === 1 ? "" : "s"} switched to instant`);
    if (t.blur) parts.push(`${t.blur} blurred bar${t.blur === 1 ? "" : "s"} flattened`);
    if (t.dupes) parts.push(`${t.dupes} repeated card${t.dupes === 1 ? "" : "s"} hidden`);
    if (t.empty) parts.push(`${t.empty} empty card${t.empty === 1 ? "" : "s"} cleared`);
    return parts.join(" \xB7 ");
  };
  function repair() {
    try {
      const before = trialBalance().balanced;
      reconcile();
      return !before && trialBalance().balanced ? 1 : 0;
    } catch (err) {
      console.warn("Reno could not rebuild the ledger", err);
      return 0;
    }
  }
  function summary(list2 = checks()) {
    const count = (status2) => list2.filter((c) => c.status === status2).length;
    return { ok: count("ok"), warn: count("warn"), bad: count("bad"), total: list2.length };
  }
  function financeSnapshot() {
    const s2 = get();
    const invoices = Array.isArray(s2.invoices) ? s2.invoices : [];
    const tb = typeof trialBalance === "function" ? trialBalance() : null;
    const net = (code) => {
      const row = (tb && Array.isArray(tb.rows) ? tb.rows : []).find((r) => String(r.code) === String(code));
      return row ? r2((Number(row.dr) || 0) - (Number(row.cr) || 0)) : 0;
    };
    const invoiced = r2(invoices.reduce((n4, i) => n4 + (Number(i.amount) || 0), 0));
    const gstInv = r2(invoices.reduce((n4, i) => n4 + (Number(i.gst) || 0), 0));
    const materials = tb ? net("5000") : 0;
    const labour = tb ? net("5100") : 0;
    const commission = tb ? net("6000") : 0;
    const gstCollected = tb ? -net("2100") : gstInv;
    const inputTaxCredits = tb ? net("1200") : 0;
    const supplierOwing = tb ? -net("2050") : 0;
    let outstanding = 0;
    try {
      if (typeof moneySummary === "function") outstanding = r2(moneySummary(s2).outstanding || 0);
    } catch (err) {}
    return {
      invoicedBeforeGst: invoiced,
      gstOnInvoices: gstInv,
      revenue: invoiced,
      materials,
      labour,
      commission,
      gstCollected: r2(gstCollected),
      inputTaxCredits: r2(inputTaxCredits),
      netGst: r2(gstCollected - inputTaxCredits),
      profit: r2(invoiced - materials - labour - commission),
      cash: r2(s2.store && s2.store.funds != null ? s2.store.funds : net("1000")),
      outstanding,
      supplierOwing: r2(supplierOwing)
    };
  }
  function buildReport(list2, counts) {
    const used = /* @__PURE__ */ new Set();
    const portals = RENO_PORTALS.map((p) => {
      const items = (p.checks || []).map((id) => list2.find((c) => c.id === id)).filter(Boolean);
      (p.checks || []).forEach((id) => used.add(id));
      const issues = items.filter((c) => c.status !== "ok");
      const bad = items.filter((c) => c.status === "bad").length;
      const warn = items.filter((c) => c.status === "warn").length;
      return {
        id: p.id,
        label: p.label,
        href: p.href,
        status: bad ? "bad" : warn ? "warn" : "ok",
        checked: items.length,
        issues: issues.map((c) => ({ id: c.id, label: c.label, status: c.status, detail: c.detail }))
      };
    });
    const globalChecks = list2.filter((c) => !used.has(c.id) && !["smooth", "clutter"].includes(c.id));
    const global2 = globalChecks.map((c) => ({ id: c.id, label: c.label, status: c.status, detail: c.detail }));
    const globalIssues = global2.filter((c) => c.status !== "ok").length;
    const day = renoDay();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    return {
      date: day,
      at: now,
      by: "Reno AI",
      summary: {
        portals: portals.length,
        clean: portals.filter((p) => p.status === "ok").length,
        issues: portals.filter((p) => p.status !== "ok").length,
        globalIssues,
        ok: counts.ok,
        warn: counts.warn,
        bad: counts.bad,
        total: counts.total
      },
      finance: financeSnapshot(),
      portals,
      global: global2,
      ai: { status: "local", mode: "local", summary: "Rule checks complete. AI review has not run yet.", findings: [] }
    };
  }
  function compactReport(report) {
    return {
      date: report.date,
      summary: report.summary,
      finance: report.finance,
      portals: report.portals.filter((p) => p.status !== "ok").map((p) => ({ portal: p.label, status: p.status, issues: p.issues.map((x) => `${x.label}: ${x.detail}`) })),
      clean: report.portals.filter((p) => p.status === "ok").map((p) => p.label),
      global: (report.global || []).map((c) => ({ check: c.label, status: c.status, detail: c.detail }))
    };
  }
  function aiIssuesMarkdown(report) {
    const s2 = report.summary || {};
    const f = report.finance || {};
    const ai = report.ai || {};
    const lines = [];
    lines.push(`# Reno AI issues report - ${report.date}`);
    lines.push("");
    lines.push(`Generated ${report.at || report.date} by Reno AI for the administrator.`);
    lines.push("");
    lines.push("## Summary");
    lines.push(`- Portals swept: ${s2.portals || 0} (${s2.clean || 0} clear, ${s2.issues || 0} with items)`);
    lines.push(`- Checks: ${s2.ok || 0} ok, ${s2.warn || 0} to watch, ${s2.bad || 0} broken`);
    lines.push(`- Issues outside a single portal: ${s2.globalIssues || 0}`);
    lines.push(`- AI review: ${ai.status === "done" ? `done (${ai.model || "AI model"})` : "built-in rules only"}`);
    lines.push("");
    lines.push("## Financial snapshot");
    lines.push(`- Invoiced before GST: ${money(f.revenue)}`);
    lines.push(`- Materials: ${money(f.materials)}`);
    lines.push(`- Labour: ${money(f.labour)}`);
    lines.push(`- Sales commission: ${money(f.commission)}`);
    lines.push(`- Profit: ${money(f.profit)}`);
    lines.push(`- GST collected: ${money(f.gstCollected)}`);
    lines.push(`- Input tax credits: ${money(f.inputTaxCredits)}`);
    lines.push(`- Net GST: ${money(f.netGst)}`);
    lines.push(`- Cash in the books: ${money(f.cash)}`);
    lines.push(`- Outstanding invoices: ${money(f.outstanding)}`);
    lines.push(`- Suppliers owing: ${money(f.supplierOwing)}`);
    lines.push("");
    lines.push("## Financial checks");
    const finIds = ["po-math", "supplier-match", "job-costing", "escrow-check", "invoice-math", "trade-pricing", "payroll-check", "books"];
    const finSeen = /* @__PURE__ */ new Set();
    finIds.forEach((id) => {
      const p = report.portals.find((x) => x.issues.some((i) => i.id === id));
      if (p) {
        p.issues.filter((i) => i.id === id).forEach((item) => {
          if (finSeen.has(id)) return;
          finSeen.add(id);
          lines.push(`- [${item.status.toUpperCase()}] ${item.label} - ${item.detail}`);
        });
      } else {
        const portal = (RENO_PORTALS.find((x) => (x.checks || []).includes(id)) || {});
        if (portal && !finSeen.has(id)) {
          finSeen.add(id);
          lines.push(`- [OK] ${id === "books" ? "The books balance" : (id === "supplier-match" ? "Supplier bills match the purchase orders" : id === "job-costing" ? "Job material cost matches the purchase orders" : id === "escrow-check" ? "Escrow balances and material releases match" : id === "invoice-math" ? "Every invoice adds up" : id === "trade-pricing" ? "Roofing rates match the current city table" : id === "payroll-check" ? "Payroll runs have sane totals" : "Every purchase order adds up")} - passed`);
        }
      }
    });
    lines.push("");
    lines.push("## Issues that need the administrator");
    let issueCount = 0;
    report.portals.forEach((p) => {
      p.issues.forEach((item) => {
        issueCount += 1;
        const mark = item.status === "bad" ? "BROKEN" : "WATCH";
        lines.push(`- [${mark}] ${p.label}: ${item.label} - ${item.detail}`);
      });
    });
    (report.global || []).filter((c) => c.status !== "ok").forEach((c) => {
      issueCount += 1;
      const mark = c.status === "bad" ? "BROKEN" : "WATCH";
      lines.push(`- [${mark}] All portals: ${c.label} - ${c.detail}`);
    });
    if (!issueCount) lines.push("- None. Every check passed.");
    lines.push("");
    lines.push("## AI review");
    if (ai.status === "done") {
      lines.push(ai.summary || "AI review complete.");
      if (ai.financeNote) lines.push("");
      if (ai.financeNote) lines.push(`Finance note: ${ai.financeNote}`);
      (ai.findings || []).forEach((item) => lines.push(`- [${String(item.severity || "info").toUpperCase()}] ${item.portal || "All portals"}: ${item.finding}${item.action ? ` Action: ${item.action}` : ""}`));
    } else {
      lines.push(ai.summary || "Reno AI could not be reached, so this report uses Reno's built-in checks.");
    }
    lines.push("");
    lines.push("## Every portal");
    lines.push("| Portal | Status | Checks | Notes |");
    lines.push("|---|---|---:|---|");
    report.portals.forEach((p) => {
      const note = p.status === "ok" ? "Clear" : p.issues.map((x) => x.label).join("; ");
      lines.push(`| ${p.label} | ${p.status.toUpperCase()} | ${p.checked} | ${note.replace(/\|/g, "/")} |`);
    });
    lines.push("");
    lines.push("This file was written by Reno AI from the office records for the administrator. Reno never changes a price, bid or contract, and never sends a message to a customer or partner.");
    return lines.join("\n");
  }
  var renoAiBusy = false;
  var renoStatusInfo = null;
  var renoStatusBusy = false;
  function renoStatusLoad() {
    if (renoStatusInfo || renoStatusBusy || typeof fetch !== "function") return;
    renoStatusBusy = true;
    fetch(`./api/reno-status?role=${encodeURIComponent((get().role || ""))}`)
      .then((res) => res.json().catch(() => null))
      .then((data) => { renoStatusInfo = data && typeof data === "object" ? data : { ok: false }; })
      .catch(() => { renoStatusInfo = { ok: false }; })
      .then(() => {
        renoStatusBusy = false;
        if (typeof render === "function" && typeof parseHash === "function" && parseHash().route === "reno") render();
      });
  }
  /* Administrators see which server lane and models the AI tools use. */
  function renoStatusHtml() {
    if (!renoStatusInfo) {
      renoStatusLoad();
      return `<div class="card reno-ai-status" data-reno-ai-status><div class="small muted">Checking which AI model is set for the tools\u2026</div></div>`;
    }
    if (!renoStatusInfo.ok) {
      return `<div class="card reno-ai-status" data-reno-ai-status><div class="flex gap8 wrap" style="align-items:center">${icon("spark")}<b>AI model in use</b>${badge("Built-in rules only", "muted")}</div><div class="small muted mt6">No AI lane answered the status check. Built-in checks still run. Add a key or try again in a moment.</div></div>`;
    }
    const chain = Array.isArray(renoStatusInfo.providers) ? renoStatusInfo.providers : [];
    const vision = Array.isArray(renoStatusInfo.vision) ? renoStatusInfo.vision : [];
    const head = renoStatusInfo.keyless
      ? `${badge("Keyless AI", "ok")}<span class="small"><b>Free lane, no API key.</b> Each answer shows the model that actually replied.</span>`
      : `${badge("Keyed AI", "viking")}<span class="small"><b>Model: ${esc(renoStatusInfo.model || renoStatusInfo.label || "AI model")}</b></span>`;
    const textList = chain.length
      ? `<div class="tiny dim mt6"><b>Text models tried in order:</b> ${chain.map((p) => `<span class="reno-ai-model" title="${esc(p.model || "")}">${esc(p.label || p.model || "")}</span>`).join(" \xB7 ")}</div>`
      : "";
    const visionList = vision.length
      ? `<div class="tiny dim mt4"><b>Picture models for satellite, roof photos and receipts:</b> ${vision.map((p) => `<span class="reno-ai-model" title="${esc(p.model || "")}">${esc(p.label || p.model || "")}</span>`).join(" \xB7 ")}</div>`
      : "";
    const privacyNote = renoStatusInfo.keyless
      ? `<div class="small muted mt6" data-reno-ai-privacy>By default, questions, screen text and needed company or customer records can leave Tiger Striped to a free public third-party AI provider. Set a company AI key on the server to keep text AI requests on a company account; with a company AI key, no free public AI provider is used for text AI.</div>`
      : `<div class="small muted mt6" data-reno-ai-privacy>Ask Reno, Atlas and AI insights send text to the configured provider outside Tiger Striped. With a company AI key, no free public AI provider is used for text AI. Keep passwords and payment card numbers out of prompts.</div>`;
    return `<div class="card reno-ai-status" data-reno-ai-status><div class="flex gap8 wrap" style="align-items:center">${icon("spark")}<b>AI model in use</b>${head}</div>${privacyNote}${textList}${visionList}</div>`;
  }
  function askAiReview(report, { silent = true } = {}) {
    if (!report || renoAiBusy || typeof fetch !== "function") return;
    renoAiBusy = true;
    report.ai = { ...(report.ai || {}), status: "asking" };
    const entry = log();
    if (entry.report && entry.report.date === report.date) entry.report.ai = report.ai;
    save();
    fetch("./api/reno-sweep", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: get().role || "", report: compactReport(report) })
    })
      .then((res) => res.json().catch(() => null))
      .then((data) => {
        if (data && data.ok) {
          report.ai = {
            status: "done",
            mode: data.mode || "ai",
            model: data.model || "",
            label: data.label || data.model || "",
            provider: data.provider || "",
            keyless: Boolean(data.keyless),
            summary: data.summary || "AI review complete.",
            financeNote: data.financeNote || "",
            findings: Array.isArray(data.findings) ? data.findings : [],
            at: (/* @__PURE__ */ new Date()).toISOString()
          };
        } else {
          report.ai = {
            status: "local",
            mode: "local",
            summary: data && data.error === "not-configured" ? "Reno AI could not be reached, so this report uses Reno's built-in checks." : "The AI review is not available right now, so this report uses Reno's built-in checks.",
            findings: [],
            at: (/* @__PURE__ */ new Date()).toISOString()
          };
        }
      })
      .catch(() => {
        report.ai = { status: "local", mode: "local", summary: "The AI review is not available right now, so this report uses Reno's built-in checks.", findings: [], at: (/* @__PURE__ */ new Date()).toISOString() };
      })
      .then(() => {
        renoAiBusy = false;
        const e2 = log();
        if (e2.report && e2.report.date === report.date) {
          e2.report = report;
          e2.reports = (e2.reports || []).map((r) => r && r.date === report.date ? report : r);
        }
        save();
        if (!silent) toast("Reno AI review finished", report.ai.status === "done" ? `${report.ai.summary.slice(0, 160)}` : "The built-in report is ready.", report.ai.status === "done" ? "ok" : "info");
        if (typeof render === "function" && typeof parseHash === "function" && parseHash().route === "reno") render();
      });
  }
  var renoBooksBusy = false;
  /* Everything the bookwork and law audit needs: the books, the trial balance, the
     invoices, purchase orders, and every current and finished job. */
  function booksSnapshot() {
    const s2 = get();
    const roof = s2.roofing || {};
    const jobs = Array.isArray(roof.workOrders) ? roof.workOrders : (Array.isArray(s2.workOrders) ? s2.workOrders : []);
    const invoices = Array.isArray(s2.invoices) ? s2.invoices : [];
    const estimates = Array.isArray(roof.estimates) ? roof.estimates : [];
    const tb = typeof trialBalance === "function" ? trialBalance() : null;
    const brief = (w) => ({
      id: w.id, status: w.status || "", customer: w.customer || "", address: w.address || "", trade: w.trade || "",
      estimate: Number(w.estimate) || 0, areaSqft: w.areaSqft || 0, pitch: w.pitch || 0, roofType: w.roofType || "",
      bundles: w.bundles || 0, squares: w.squares || 0, wastePct: w.wastePct,
      invoiceId: w.invoiceId || "", createdAt: w.createdAt || w.at || "", finishedAt: w.finishedAt || w.completedAt || "", paid: Boolean(w.paid)
    });
    const last = log().report;
    const portalIssues = last && Array.isArray(last.portals)
      ? last.portals.flatMap((p) => (p.issues || []).map((x) => `${p.label}: ${x.label} - ${x.detail}`)).slice(0, 30)
      : [];
    return {
      today: renoDay(),
      business: "Tiger Striped, roofing and trades, Alberta, Canada",
      gstRatePct: 5,
      finance: financeSnapshot(),
      trialBalance: tb ? { balanced: Boolean(tb.balanced), dr: r2(tb.dr || 0), cr: r2(tb.cr || 0), rows: (tb.rows || []).map((r) => ({ code: r.code, name: r.name, dr: r2(r.dr || 0), cr: r2(r.cr || 0) })) } : null,
      invoices: invoices.slice(-60).map((i) => ({ id: i.id, woId: i.woId || "", customer: i.customer || "", status: i.status || "", amount: Number(i.amount) || 0, gst: Number(i.gst) || 0, total: Number(i.total) || 0, paid: Number(i.paid) || 0, issued: i.issued || "", due: i.due || "" })),
      purchaseOrders: (Array.isArray(s2.purchaseOrders) ? s2.purchaseOrders : []).slice(-40).map((p) => ({ id: p.id, woId: p.woId || "", supplier: p.supplier || "", subtotal: Number(p.subtotal ?? p.amount) || 0, gst: Number(p.gst) || 0, total: Number(p.total) || 0, status: p.status || "" })),
      escrow: (Array.isArray(s2.escrow) ? s2.escrow : []).slice(-30),
      payroll: (Array.isArray(s2.payroll) ? s2.payroll : []).slice(-20),
      jobsCurrent: jobs.filter((w) => w.status !== "complete" && w.status !== "closed").slice(-40).map(brief),
      jobsFinished: jobs.filter((w) => w.status === "complete" || w.status === "closed").slice(-40).map(brief),
      estimates: estimates.slice(-30).map((e) => ({ id: e.id, customer: e.customer || "", address: e.address || "", areaSqft: e.areaSqft || 0, estimate: Number(e.estimate) || 0, signedAt: e.signedAt || "", woId: e.woId || "" })),
      portalIssues
    };
  }
  function askBooksSweep({ silent = true, force = false } = {}) {
    if (renoBooksBusy || typeof fetch !== "function") return;
    const day = renoDay();
    const entry0 = log();
    if (!force && entry0.books && entry0.books.date === day && entry0.books.status === "done") return;
    renoBooksBusy = true;
    const report = ensureReport();
    report.books = { ...(report.books || {}), status: "asking", date: day };
    entry0.report = report;
    save();
    if (typeof render === "function" && typeof parseHash === "function" && parseHash().route === "reno") render();
    const finish = (out) => {
      report.books = out;
      const e2 = log();
      e2.books = out;
      if (e2.report && e2.report.date === report.date) e2.report.books = out;
      e2.reports = (e2.reports || []).map((r) => r && r.date === report.date ? { ...r, books: out } : r);
      save();
      renoBooksBusy = false;
      if (!silent) {
        const bad = (out.findings || []).some((f) => f.severity === "bad");
        toast(out.status === "done" ? "AI books sweep finished" : "AI books sweep unavailable", out.status === "done" ? String(out.summary || "").slice(0, 170) : "The built-in checks still run.", out.status === "done" ? (bad ? "warn" : "ok") : "info");
      }
      if (typeof render === "function" && typeof parseHash === "function" && parseHash().route === "reno") render();
    };
    fetch("./api/reno-sweep", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "books", role: get().role || "", report: booksSnapshot() })
    })
      .then((res) => res.json().catch(() => null))
      .then((data) => {
        if (data && data.ok) {
          finish({ status: "done", date: day, mode: data.mode || "books", model: data.model || "", label: data.label || data.model || "", provider: data.provider || "", keyless: Boolean(data.keyless), summary: data.summary || "Books swept.", financeNote: data.financeNote || "", legalNote: data.legalNote || "", findings: Array.isArray(data.findings) ? data.findings : [], at: (/* @__PURE__ */ new Date()).toISOString() });
        } else {
          finish({ status: "local", date: day, summary: "The AI books sweep is not available right now. The built-in checks still run.", findings: [], at: (/* @__PURE__ */ new Date()).toISOString() });
        }
      })
      .catch(() => finish({ status: "local", date: day, summary: "The AI books sweep is not available right now. The built-in checks still run.", findings: [], at: (/* @__PURE__ */ new Date()).toISOString() }));
  }
  function runDaily({ silent = true, askAi = true } = {}) {
    const fixed = repair();
    tidyScreen();
    const list2 = checks();
    const counts = summary(list2);
    const entry = log();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const report = buildReport(list2, counts);
    entry.lastRun = now;
    entry.dailyDate = report.date;
    entry.dailyAt = now;
    entry.sweeps += 1;
    entry.runs.unshift({ at: now, ...counts, fixed, by: "Reno AI" });
    entry.runs = entry.runs.slice(0, KEEP_RUNS);
    entry.last = { ...counts, fixed };
    entry.report = report;
    entry.reports = [report, ...(entry.reports || []).filter((r) => r && r.date !== report.date)].slice(0, KEEP_REPORTS);
    entry.portalDays = entry.portalDays || {};
    entry.portalDays[report.date] = { at: now, portals: report.summary.portals, clear: report.summary.clean, issues: report.summary.issues, bad: counts.bad, warn: counts.warn };
    Object.keys(entry.portalDays).sort().slice(0, -30).forEach((key) => { delete entry.portalDays[key]; });
    save();
    if (askAi) { askAiReview(report, { silent: true }); askBooksSweep({ silent: true }); }
    if (!silent) toast("Reno AI swept every portal", `${report.summary.portals} portals \xB7 ${report.summary.clean} clear \xB7 ${counts.bad} broken \xB7 ${counts.warn} to watch \xB7 AI issues file ready`, counts.bad ? "bad" : counts.warn ? "warn" : "ok");
    return { list: list2, counts, fixed, report };
  }
  function sweep({ silent = true } = {}) {
    const fixed = repair();
    tidyScreen();
    const list2 = checks();
    const counts = summary(list2);
    const entry = log();
    entry.lastRun = (/* @__PURE__ */ new Date()).toISOString();
    entry.sweeps += 1;
    entry.runs.unshift({ at: entry.lastRun, ...counts, fixed, by: "Reno" });
    entry.runs = entry.runs.slice(0, KEEP_RUNS);
    entry.last = { ...counts, fixed };
    save();
    if (!silent) toast("Reno finished the check", `${counts.ok} healthy \xB7 ${counts.warn} to watch \xB7 ${counts.bad} broken`, counts.bad ? "bad" : counts.warn ? "warn" : "ok");
    return { list: list2, counts, fixed };
  }
  function ensureReport() {
    const entry = log();
    const list2 = checks();
    const counts = summary(list2);
    const stored = entry.report && entry.report.date === renoDay() ? entry.report : null;
    const report = buildReport(list2, counts);
    if (stored && stored.ai) report.ai = stored.ai;
    entry.report = report;
    entry.reports = [report, ...(entry.reports || []).filter((r) => r && r.date !== report.date)].slice(0, KEEP_REPORTS);
    entry.dailyDate = report.date;
    save();
    return report;
  }
  function renoDailySoon() {
    setTimeout(() => {
      try {
        const s2 = get();
        if (s2 && s2.role === "admin" && log().dailyDate !== renoDay()) {
          const out = tick2();
          if (out && out.ran && typeof render === "function") render();
        }
      } catch (err) {}
    }, 1200);
  }
  var lastSpoke = "";
  function tick2() {
    const entry = log();
    const s2 = get();
    if (s2 && s2.role === "admin" && entry.dailyDate !== renoDay()) {
      const out = runDaily({ silent: true, askAi: true });
      const { counts } = out;
      const key = `daily:${counts.bad}:${counts.warn}`;
      const speak = counts.bad > 0 && key !== lastSpoke;
      if (speak) {
        lastSpoke = key;
        toast("Reno AI found something", `${counts.bad} thing${counts.bad === 1 ? "" : "s"} need${counts.bad === 1 ? "s" : ""} a hand \u2014 open Reno to read the AI issues file`, "warn");
      }
      return { ran: true, ...out, speak };
    }
    if (entry.lastRun && Date.now() - new Date(entry.lastRun).getTime() < EVERY_MS) return { ran: false };
    const result = sweep({ silent: true });
    const { counts } = result;
    const key = `${counts.bad}:${counts.warn}`;
    const speak = counts.bad > 0 && key !== lastSpoke;
    if (speak) {
      lastSpoke = key;
      toast("Reno found something", `${counts.bad} thing${counts.bad === 1 ? "" : "s"} need${counts.bad === 1 ? "s" : ""} a hand \u2014 open Reno to see it`, "warn");
    }
    return { ran: true, ...result, speak };
  }
  function status() {
    const entry = log();
    const last = entry.last || entry.runs[0] || null;
    if (!last) return { tone: "muted", text: "Reno has not run yet", title: "Reno \xB7 no sweep yet" };
    const broken = Number(last.bad) || 0;
    const watch = Number(last.warn) || 0;
    if (broken) {
      return {
        tone: "bad",
        text: `${broken} thing${broken === 1 ? "" : "s"} need${broken === 1 ? "s" : ""} a hand`,
        title: `Reno \xB7 ${broken} broken${watch ? ` \xB7 ${watch} to watch` : ""} \u2014 open Reno`
      };
    }
    if (watch) {
      return {
        tone: "warn",
        text: `${watch} thing${watch === 1 ? "" : "s"} to watch`,
        title: `Reno \xB7 ${watch} to watch, nothing broken \u2014 open Reno`
      };
    }
    return { tone: "ok", text: "All checks passing", title: "Reno \xB7 everything is running smoothly \u2014 open Reno" };
  }
  function headline() {
    const state2 = status();
    const entry = log();
    const last = entry.last || entry.runs[0] || null;
    if (!last) return { tone: "muted", text: "has not swept the site yet \u2014 the first check runs when the app opens" };
    const total = Number(last.total) || 0;
    const broken = Number(last.bad) || 0;
    const watch = Number(last.warn) || 0;
    const checks2 = total ? `${total} checks` : "the checks";
    const swept = entry.lastRun ? `swept ${timeAgo(entry.lastRun)}` : "no sweep time on record";
    const text = broken ? `${broken} thing${broken === 1 ? "" : "s"} need${broken === 1 ? "s" : ""} a hand across ${checks2} \xB7 ${swept}` : watch ? `nothing broken \xB7 ${watch} thing${watch === 1 ? "" : "s"} to watch across ${checks2} \xB7 ${swept}` : `all ${checks2} passing \xB7 ${swept}`;
    return { tone: state2.tone, text };
  }
  function glance() {
    if (get().role !== "admin" || get().adminView) return "";
    const state2 = status();
    return `<a class="reno-glance" href="#/reno" data-status="${esc(state2.tone)}" aria-label="Reno: ${esc(state2.text)}" title="${esc(state2.title)}">
    <span class="reno-dot ${state2.tone === "muted" ? "" : esc(state2.tone)}" aria-hidden="true"></span>
  </a>`;
  }
  var DOT = { ok: "ok", warn: "warn", bad: "bad" };
  var checkRow = (c) => `
  <div class="reno-check" data-status="${esc(c.status)}">
    <span class="reno-dot ${DOT[c.status] || "ok"}"></span>
    <div class="reno-check-body">
      <div class="reno-check-title">${esc(c.label)}${c.fix ? ` ${badge("Reno can fix this", "tiger")}` : ""}</div>
      <div class="tiny muted">${esc(c.detail)}</div>
    </div>
    ${c.href ? `<a class="btn xs ghost" href="${esc(c.href)}">Open</a>` : ""}
  </div>`;
  function reno() {
    const list2 = checks();
    const counts = summary(list2);
    const entry = log();
    const last = entry.runs[0] || null;
    const s2 = get();
    const docs = s2.roofing?.documents || [];
    const used = docs.reduce((n4, d) => n4 + (Number(d.bytes) || 0), 0);
    const share2 = MAX_STORAGE_BYTES ? Math.min(100, Math.round(used / MAX_STORAGE_BYTES * 100)) : 0;
    const cleaned = tidyLine();
    const headline2 = counts.bad ? `${counts.bad} thing${counts.bad === 1 ? "" : "s"} need${counts.bad === 1 ? "s" : ""} a hand` : counts.warn ? `${counts.warn} thing${counts.warn === 1 ? "" : "s"} to watch` : "Everything is running smoothly";
    if (s2.role !== "admin") {
      return {
        title: "Reno",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Reno \xB7 AI controller</h1><div class="lede">Reno sweeps every portal once a day and keeps the workspace tidy. It is open to the administrator.</div></div></div>
        <div class="card"><div class="card-head"><h3>Administrator only</h3></div><div class="small muted">Sign in with the administrator account to run the sweep. Reno reads invoices and the books, so the page stays closed to sales, partners and customers.</div></div>`
      };
    }
    if (entry.dailyDate !== renoDay()) renoDailySoon();
    const storedReport = entry.report && entry.report.date === renoDay() ? entry.report : null;
    const report = buildReport(list2, counts);
    if (storedReport && storedReport.ai) report.ai = storedReport.ai;
    const ai = report.ai || {};
    const aiWord = ai.status === "done" ? "AI reviewed" : ai.status === "asking" ? "AI reading" : "Rules only";
    const aiName = ai.label || ai.model || "AI model";
    const aiDetail = ai.status === "done" ? `${aiName}${ai.keyless ? " \xB7 keyless" : ""} \xB7 ${ai.findings && ai.findings.length ? `${ai.findings.length} extra finding${ai.findings.length === 1 ? "" : "s"}` : "no extra findings"}` : ai.status === "asking" ? "reading the sweep now" : "model not connected or not run";
    const issueTotal = (report.summary.issues || 0) + (report.summary.globalIssues || 0);
    const issueTone = report.summary.bad ? "bad" : counts.warn || issueTotal ? "warn" : "ok";
    const issueWord = report.summary.bad ? `${report.summary.bad} broken \xB7 ${report.summary.warn} to watch` : issueTotal ? `${issueTotal} to watch` : "All clear";
    const finance = report.finance || {};
    const books = entry.books || report.books || {};
    const booksBusy = renoBooksBusy || books.status === "asking";
    const booksBox = booksBusy
      ? `<div class="small muted mt12" data-reno-books>The AI books and law sweep is reading the books and every current and finished job\u2026</div>`
      : books.status === "done"
        ? `<div class="reno-ai-box mt12" data-reno-books><div class="flex gap8" style="align-items:center;flex-wrap:wrap">${badge("AI books and law sweep complete", "ok")}${books.label ? `<span class="tiny dim">${esc(books.label)}${books.keyless ? " \xB7 keyless" : ""}</span>` : ""}</div><div class="small mt6">${esc(books.summary || "")}</div>${books.financeNote ? `<div class="tiny muted mt4"><b>Bookkeeping:</b> ${esc(books.financeNote)}</div>` : ""}${books.legalNote ? `<div class="tiny muted mt4"><b>Legal:</b> ${esc(books.legalNote)}</div>` : ""}${(books.findings || []).length ? `<ul class="tiny mt6" style="margin:6px 0 0 16px;padding:0">${books.findings.map((f) => `<li><b>[${esc(String(f.severity || "info").toUpperCase())}] ${esc(f.portal || "Books")}:</b> ${esc(f.finding || "")}${f.action ? ` \u2014 ${esc(f.action)}` : ""}</li>`).join("")}</ul>` : `<div class="tiny dim mt4">No errors found in the books or the work.</div>`}</div>`
        : "";
    const aiBox = ai.status === "done" || ai.status === "local"
      ? `<div class="reno-ai-box mt12"><div class="flex gap8" style="align-items:center;flex-wrap:wrap">${badge(ai.status === "done" ? "AI review complete" : "Built-in rules", ai.status === "done" ? "ok" : "muted")}${ai.model || ai.label ? `<span class="tiny dim" data-reno-ai-model title="${esc(ai.model || "")}">Model: ${esc(ai.label || ai.model)}${ai.keyless ? " \xB7 keyless" : ""}</span>` : ""}</div><div class="small muted mt6">${esc(ai.summary || "")}</div>${ai.financeNote ? `<div class="tiny dim mt6">Finance: ${esc(ai.financeNote)}</div>` : ""}${(ai.findings || []).length ? `<ul class="tiny muted" style="margin:6px 0 0 16px;padding:0">${ai.findings.map((f) => `<li>${esc(f.portal || "All portals")}: ${esc(f.finding || "")}${f.action ? ` \u2014 ${esc(f.action)}` : ""}</li>`).join("")}</ul>` : ""}</div>`
      : `<div class="small muted mt8">${ai.status === "asking" ? "Reno AI is reading the sweep now. The built-in report is already saved." : "The built-in report is ready. Ask AI to add its own financial review."}</div>`;
    return {
      title: "Reno",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div class="reno-head">
          ${renoTigerFace("lg")}
          <div>
          <h1>Reno \xB7 AI controller</h1>
          <div class="lede">${esc(headline2)}. Reno sweeps every portal once a day \u2014 pricing, jobs, auctions, purchase orders, escrow, invoices, accounting, payroll, people, trade pages, documents and storage \u2014 and writes an AI issues file for the administrator. It also runs a live check every ten minutes.</div>
          </div>
        </div>
        <div class="actions">
          <button class="btn sm primary" data-action="reno-run">${icon("check")}Sweep every portal now</button>
          <button class="btn sm ghost" data-action="reno-tidy">${icon("broom")}Tidy this screen</button>
          <button class="btn sm ghost" data-action="reno-fix">${icon("shield")}Fix what is safe</button>
        </div>
      </div>

      ${renoStatusHtml()}

      <div class="grid g3 reno-stats mb18">
        ${stat({ k: "Checks passing", v: `${counts.ok}/${counts.total}`, s: counts.total ? `${Math.round(counts.ok / counts.total * 100)}% healthy` : "nothing to check yet" })}
        ${stat({ k: "Needs a hand", v: String(counts.warn + counts.bad + (report.summary.globalIssues || 0)), s: counts.bad ? `${counts.bad} broken \xB7 ${counts.warn} to watch` : counts.warn ? `${counts.warn} to watch \xB7 nothing broken` : "nothing outside the checks" })}
        ${stat({ k: "Portals swept", v: `${report.summary.clean}/${report.summary.portals}`, s: `once a day \xB7 ${report.summary.issues} portal${report.summary.issues === 1 ? "" : "s"} with items` })}
        ${stat({ k: "AI review", v: aiWord, s: aiDetail })}
        ${stat({ k: "Last daily sweep", v: entry.dailyAt ? timeAgo(entry.dailyAt) : "not yet", s: entry.dailyAt ? fmtDateTime(entry.dailyAt) : "runs on the first admin visit today" })}
        ${stat({ k: "Books", v: trialBalance().balanced ? "Balanced" : "Out", s: `live check ${last ? timeAgo(last.at) : "not yet"} \xB7 ${share2}% files` })}
      </div>

      <div class="card mb18" id="reno-report">
        <div class="card-head">
          <div><h3>${icon("shield")}AI issues file \xB7 ${esc(report.date)}</h3><div class="tiny dim mt4">Every portal swept once a day. This report is for administrators.</div></div>
          <div class="right">${badge(issueWord, issueTone)}</div>
        </div>
        <div class="small muted">Reno AI checked ${report.summary.portals} portals. ${report.summary.clean} are clear and ${report.summary.issues} carry an item for you. The safe fixes are already done; only the items below need a person.</div>
        <div class="reno-finance mt12">
          ${kv("Invoiced before GST", money(finance.revenue))}
          ${kv("Materials", money(finance.materials))}
          ${kv("Labour", money(finance.labour))}
          ${kv("Profit", money(finance.profit))}
          ${kv("GST collected", money(finance.gstCollected))}
          ${kv("Input tax credits", money(finance.inputTaxCredits))}
          ${kv("Net GST", money(finance.netGst))}
          ${kv("Cash in the books", money(finance.cash))}
          ${kv("Outstanding invoices", money(finance.outstanding))}
          ${kv("Suppliers owing", money(finance.supplierOwing))}
        </div>
        <div class="btn-row mt12">
          <button class="btn sm primary" data-action="reno-issues-download">${icon("file")}Download AI issues file</button>
          <button class="btn sm ghost" data-action="reno-ai-review" ${ai.status === "asking" ? "disabled" : ""}>${icon("spark")}${ai.status === "asking" ? "AI reviewing\u2026" : "Ask AI to review now"}</button>
          <button class="btn sm primary" type="button" data-action="reno-books-sweep" ${booksBusy ? "disabled" : ""}>${icon("spark")}${booksBusy ? "AI sweeping books\u2026" : "AI sweep the books and work"}</button>
          <button class="btn sm ghost" data-action="reno-portals-run">${icon("check")}Sweep every portal now</button>
        </div>
        ${aiBox}
        ${booksBox}
        <div class="reno-portals mt14">
          ${report.portals.map((p) => `<a class="reno-portal" href="${esc(p.href)}" data-status="${esc(p.status)}">
            <span class="reno-portal-text"><b>${esc(p.label)}</b><span class="tiny ${p.status === "ok" ? "dim" : "muted"}">${p.status === "ok" ? `${p.checked || 0} check${p.checked === 1 ? "" : "s"} clear` : esc(p.issues.map((x) => x.label).join(" \xB7 "))}</span></span>
            <span class="reno-portal-badge">${badge(p.status === "bad" ? "Broken" : p.status === "warn" ? "Watch" : "Clear", p.status)}</span>
          </a>`).join("")}
        </div>
        <div class="tiny dim mt10">Report file: ai-issues-${esc(report.date)}.md \xB7 kept for ${KEEP_REPORTS} days in this workspace. AI findings are advice for you; Reno never changes a price, bid or contract.</div>
      </div>

      <div class="card mb18">
        <div class="card-head">
          <div><h3>What Reno checks</h3><div class="tiny dim mt4">Checked just now, live from the workspace</div></div>
          <div class="right">${badge(headline2, counts.bad ? "bad" : counts.warn ? "warn" : "ok")}</div>
        </div>
        <div class="reno-list">
          ${list2.map(checkRow).join("")}
        </div>
      </div>

      <div class="card mb18">
        <div class="card-head">
          <div><h3>${icon("broom")}What Reno tidied on this screen</h3><div class="tiny dim mt4">Every time a screen opens, before you touch it</div></div>
          <div class="right">${badge(cleaned ? "Tidied just now" : "Nothing to tidy", cleaned ? "ok" : "muted")}</div>
        </div>
        <div class="small muted">${esc(cleaned || "Nothing on this screen was holding the scroll, printed twice or left empty.")}</div>
        <div class="mt14 small">
          <div style="font-weight:650">Reno tidies without asking</div>
          <ul class="tiny muted" style="margin:6px 0 0 16px;padding:0">
            <li>Frees a panel that grabs the scroll and will not hand it back.</li>
            <li>Flattens a blurred bar drawn over content that moves, so a phone stops stuttering.</li>
            <li>Hides a card printed twice and clears one left empty by a filter.</li>
          </ul>
        </div>
      </div>

      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>Recent sweeps</h3><div class="right">${badge(`keeps the last ${KEEP_RUNS}`, "muted")}</div></div>
          ${entry.runs.length ? `<div class="tbl-wrap"><table class="tbl compact reno-runs"><thead><tr><th>When</th><th class="r">Healthy</th><th class="r">Watch</th><th class="r">Broken</th><th class="r">Fixes</th></tr></thead><tbody>
            ${entry.runs.map((r) => `<tr>
              <td class="small nowrap">${esc(fmtDateTime(r.at))}<div class="tiny dim">${esc(timeAgo(r.at))}</div></td>
              <td class="r num">${r.ok}</td>
              <td class="r num">${r.warn}</td>
              <td class="r num">${r.bad}</td>
              <td class="r num">${r.fixed || 0}</td>
            </tr>`).join("")}
          </tbody></table></div>` : '<div class="small muted">Reno has not finished a sweep yet. Press \u201CRun a check now\u201D.</div>'}
        </div>
        <div class="card">
          <div class="card-head"><h3 class="reno-name">${renoTigerFace("sm")}${esc(RENO.name)} \xB7 ${esc(RENO.title)}</h3><div class="right">${badge("Always on", "ok")}</div></div>
          <div class="small muted">${esc(RENO.bio)}</div>
          <div class="mt14 small">
            <div style="font-weight:650">Reno will</div>
            <ul class="tiny muted" style="margin:6px 0 0 16px;padding:0">
              <li>Sweep every portal once a day and write the AI issues file for the administrator.</li>
              <li>Check the financial side first: PO lines, supplier bills, escrow releases, invoice math, GST and input tax credits, payroll totals and material cost.</li>
              <li>Re-post the ledger when the books stop balancing and tidy every screen it draws.</li>
              <li>Flag outdated or placeholder wording, stale pricing and missing company or customer details.</li>
              <li>Point you at the job, invoice, auction, application, post or conversation that needs a hand.</li>
              <li>Keep a short history of its sweeps and reports for the office.</li>
            </ul>
            <div class="mt10" style="font-weight:650">Reno will never</div>
            <ul class="tiny muted" style="margin:6px 0 0 16px;padding:0">
              <li>Change a price, a bid or a contract.</li>
              <li>Delete a job, an invoice or a document.</li>
              <li>Remove a record when it tidies a screen \u2014 it only hides the spare card.</li>
              <li>Email or text a customer or a partner.</li>
            </ul>
          </div>
        </div>
      </div>`
    };
  }
  function renoInboxFile() {
    const report = ensureReport();
    const text = aiIssuesMarkdown(report);
    try {
      const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ai-issues-${report.date}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      return report;
    } catch (err) {
      if (typeof copyText === "function") copyText(text);
      return report;
    }
  }
  var handlers14 = {
    "reno-pop": () => renoPop(),
    "reno-run": () => {
      if (get().role !== "admin") return toast("Administrator only", "Reno is closed to this role.", "warn");
      renoTigerRun();
      runDaily({ silent: false, askAi: true });
      if (typeof render === "function") render();
    },
    "reno-portals-run": () => {
      if (get().role !== "admin") return toast("Administrator only", "Reno is closed to this role.", "warn");
      renoTigerRun();
      runDaily({ silent: false, askAi: true });
      if (typeof render === "function") render();
    },
    "reno-tidy": () => {
      if (get().role !== "admin") return toast("Administrator only", "Reno is closed to this role.", "warn");
      renoTigerRun(3.4);
      const t = tidyScreen();
      const count = t.traps + t.smooth + t.blur + t.dupes + t.empty;
      toast(
        count ? "Reno tidied this screen" : "This screen was already tidy",
        count ? tidyLine() : "Nothing here was holding the scroll or printed twice.",
        "ok"
      );
    },
    "reno-fix": () => {
      if (get().role !== "admin") return toast("Administrator only", "Reno is closed to this role.", "warn");
      renoTigerRun();
      const result = runDaily({ silent: true, askAi: true });
      const left = result.counts.bad + result.counts.warn;
      const tidied = tidyLine();
      toast(
        result.fixed ? "Reno put the books back in order" : "Nothing needed Reno\u2019s hand",
        [left ? `${left} thing${left === 1 ? "" : "s"} still need you \u2014 the list is below.` : "Everything checks out. Reno is watching.", tidied ? `Screen: ${tidied}.` : ""].filter(Boolean).join(" "),
        result.counts.bad ? "warn" : "ok"
      );
      if (typeof render === "function") render();
    },
    "reno-ai-review": () => {
      if (get().role !== "admin") return toast("Administrator only", "Reno is closed to this role.", "warn");
      renoTigerRun();
      const report = ensureReport();
      if (renoAiBusy || report.ai?.status === "asking") return toast("Reno AI is already reading", "The review will finish in a moment.", "info");
      askAiReview(report, { silent: false });
      if (typeof render === "function") render();
    },
    "reno-books-sweep": () => {
      if (get().role !== "admin") return toast("Administrator only", "Reno is closed to this role.", "warn");
      askBooksSweep({ silent: false, force: true });
    },
    "reno-issues-download": () => {
      if (get().role !== "admin") return toast("Administrator only", "Reno is closed to this role.", "warn");
      const report = renoInboxFile();
      toast("AI issues file ready", `ai-issues-${report.date}.md \xB7 ${report.summary.issues} portal${report.summary.issues === 1 ? "" : "s"} with items`, "ok");
    }
  };
  /* On an admin device the daily sweep runs by itself once a day, even if the
     simulation tick is idle. Safe fixes run on the same pass. */
  if (typeof window !== "undefined") {
    setTimeout(() => {
      try { if (typeof renoDailySoon === "function") renoDailySoon(); } catch (err) {}
    }, 2500);
    setInterval(() => {
      try {
        const s2 = typeof get === "function" ? get() : null;
        if (!s2 || s2.role !== "admin") return;
        const out = tick2();
        if (out && out.ran && typeof render === "function" && typeof parseHash === "function" && parseHash().route === "reno") render();
      } catch (err) {}
    }, 60000);
  }

