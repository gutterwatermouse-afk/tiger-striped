  // files/js/views/admin-edit.js
  var SECTIONS = [
    { key: "overview", label: "Overview", icon: "settings" },
    { key: "company", label: "Company", icon: "home" },
    { key: "work-orders", label: "Work orders", icon: "hammer" },
    { key: "auctions", label: "Auctions & bids", icon: "gavel" },
    { key: "contractors", label: "Contractors", icon: "users" },
    { key: "sales", label: "Sales team", icon: "star" },
    { key: "customers", label: "Customers", icon: "user" },
    { key: "money", label: "Money & settings", icon: "bill" },
    { key: "records", label: "Other records", icon: "file" },
    { key: "advanced", label: "Advanced JSON", icon: "settings" }
  ];
  var STATUSES = ["draft", "open", "awarded", "progress", "completed", "cancelled"];
  var AUCTION_STATUSES = ["draft", "open", "closed"];
  var BID_STATUSES = ["active", "won", "lost", "withdrawn"];
  var SUBSCRIPTIONS = ["active", "past due", "cancelled"];
  var PARTNER_PLANS = [
    { value: "solo", label: "Solo \u2014 no partner books" },
    { value: "crew", label: "Crew \u2014 partner books included" },
    { value: "multi", label: "Multi-crew \u2014 partner books included" }
  ];
  var tradingLabel = (id) => TRADES[id] && TRADES[id].label || id || "Trade";
  var n3 = (value, fallback = 0) => {
    const x = Number(value);
    return Number.isFinite(x) ? x : fallback;
  };
  var s = () => get();
  var woList = () => s().roofing && s().roofing.workOrders || [];
  var contractorList = () => s().roofing && s().roofing.contractors || [];
  var salesList = () => s().roofing && s().roofing.salesStaff || [];
  var customerList = () => s().customers || [];
  var auctionOf = (w) => w.auction = w.auction || {};
  var bidTotal = (w, b) => round2(n3(b.perBundle) * Math.max(1, n3(w.bundles, 1)));
  var dt = (iso) => toZoneInput(iso);
  var isoFrom = (value) => {
    if (!value) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const bare = /* @__PURE__ */ new Date(`${value}T12:00:00Z`);
      return Number.isFinite(bare.getTime()) ? bare.toISOString() : "";
    }
    const zoned = fromZoneInput(value);
    if (zoned) return zoned;
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d.toISOString() : "";
  };
  var hidden = (id, value) => `<input type="hidden" id="${id}" value="${esc(value == null ? "" : value)}">`;
  var options = (list2, selected) => list2.map((x) => ({ value: x, label: x, selected: x === selected }));
  var contractorOptions = (selected) => [{ value: "", label: "No winner yet", selected: !selected }, ...contractorList().map((c) => ({ value: c.id, label: `${c.name || c.id} \xB7 ${c.company || "Contractor"}`, selected: c.id === selected }))];
  var rowActions = (kind, id) => `<div class="btn-row" style="justify-content:flex-end;gap:5px"><button class="btn xs subtle" data-action="ae-edit" data-kind="${esc(kind)}" data-id="${esc(id)}">${icon("settings")}Edit</button><button class="btn xs ghost" data-action="ae-delete" data-kind="${esc(kind)}" data-id="${esc(id)}">${icon("minus")}Delete</button></div>`;
  var audit2 = (action, subject, outcome) => {
    addAudit({ action, subject, outcome });
    save();
  };
  var tabBar = (active) => `<div class="btn-row mb18" style="gap:6px;flex-wrap:wrap">
  ${SECTIONS.map((x) => `<a class="btn ${x.key === active ? "primary" : "ghost"} sm" href="#/admin-edit/${x.key}">${icon(x.icon)}${x.label}</a>`).join("")}
</div>`;
  var overview = () => {
    const state2 = s();
    const wos = woList();
    const open = wos.filter((w) => auctionOpen(w.auction)).length;
    return `
    <div class="page-head">
      <div><h1>Admin edit</h1><div class="lede">The owner's workbench. Correct company details, jobs, auction pricing, bids, people, customers, money settings and every stored record from one place. Nothing here needs a developer.</div></div>
      <div class="actions"><a class="btn ghost" href="#/roofing">${icon("roof")}Back to roofing</a><a class="btn ghost" href="#/audit">${icon("shield")}Audit trail</a></div>
    </div>
    <div class="grid g4 mt18">
      ${stat({ k: "Work orders", v: String(wos.length), s: `${open} auction${open === 1 ? "" : "s"} open` })}
      ${stat({ k: "Contractors", v: String(contractorList().length), s: "seats, pricing and contact details" })}
      ${stat({ k: "Sales team", v: String(salesList().length), s: "regions and commissions" })}
      ${stat({ k: "Customers", v: String(customerList().length), s: "homeowners and builders" })}
    </div>
    <div class="grid g2 mt18">
      <div class="card"><div class="card-head"><h3>${icon("hammer")}Jobs and auctions</h3>${badge("Most used", "tiger")}</div>
        <p class="small muted mt6">Edit the address, customer, trade, measurements, sold price, auction price, reserve, close time, winner and every bid \u2014 or add a job by hand.</p>
        <div class="btn-row mt14"><a class="btn primary" href="#/admin-edit/work-orders">${icon("hammer")}Edit work orders</a><a class="btn ghost" href="#/admin-edit/auctions">${icon("gavel")}Edit auctions &amp; bids</a></div>
      </div>
      <div class="card"><div class="card-head"><h3>${icon("users")}People and money</h3>${badge("Owner controls", "viking")}</div>
        <p class="small muted mt6">Correct contractor and sales details, customer files, bid fees, seat totals, company funds and account balances.</p>
        <div class="btn-row mt14"><a class="btn primary" href="#/admin-edit/contractors">${icon("users")}Contractors</a><a class="btn ghost" href="#/admin-edit/money">${icon("bill")}Money &amp; settings</a></div>
      </div>
    </div>
    <div class="card mt18"><div class="card-head"><h3>${icon("file")}Everything else</h3>${badge("Fallback editor", "muted")}</div>
      <p class="small muted mt6">Every record collection has an editor, and the Advanced JSON tab can reach any field in the company file. Use it when a record has no friendly form yet.</p>
      <div class="btn-row mt14"><a class="btn ghost" href="#/admin-edit/records">${icon("file")}Other records</a><a class="btn ghost" href="#/admin-edit/advanced">${icon("settings")}Advanced JSON</a></div>
    </div>
    <div class="note mt18">${icon("shield")} Every save is written to the audit trail with your name, the record and the change. ${esc(state2.ownerName || "The owner")} remains the account owner.</div>
  `;
  };
  var company2 = () => {
    const state2 = s();
    const p = state2.profile || {};
    return `
    <div class="page-head"><div><h1>Company details</h1><div class="lede">The name, contact details and owner profile used across the office, customer emails and contracts.</div></div></div>
    <div class="card mt18"><div class="card-head"><h3>${icon("home")}Owner and company profile</h3>${badge("Admin only", "tiger")}</div>
      <form data-action="ae-company-save" class="form-grid mt14">
        ${field({ label: "Owner name", id: "ae-owner-name", value: state2.ownerName || p.name || "" })}
        ${field({ label: "Company contact email", id: "ae-owner-email", type: "email", value: p.contactEmail || "", placeholder: "office@tigerstriped.ca", required: false, hint: "Replies, company mail and contracts use this address. It is separate from the sign-in identity below. Leave it blank to use office@tigerstriped.ca." })}
        ${field({ label: "Phone", id: "ae-owner-phone", value: p.phone || "", required: false })}
        ${field({ label: "Address", id: "ae-owner-address", value: p.address || "", required: false })}
        ${field({ label: "City", id: "ae-owner-city", value: p.city || "Calgary", required: false })}
        ${field({ label: "GST registration number", id: "ae-owner-gst", value: p.gstNo || "", required: false, hint: "Prints on invoices, receipts, quotes and purchase orders once it is set. Leave it blank and those documents simply leave it off." })}
        ${field({ label: "Google review link", id: "ae-owner-review", type: "url", value: (state2.roofing && state2.roofing.googleReviewUrl) || "", placeholder: "https://g.page/r/your-business/review", required: false, hint: "Paste the review link from your Google Business Profile. When a job is closed, the customer gets one short email asking for a review with this link. Leave it blank to turn review requests off." })}
        ${field({ label: "Language", id: "ae-owner-language", value: p.language || "English (Canada)", required: false })}
        <div class="field" style="grid-column:1/-1"><span>Sign-in email</span><div class="note">${esc(state2.auth && state2.auth.email ? state2.auth.email : "Not set")} \u2014 for safety this editor does not change the sign-in identity, password or the owner's administrator role. Use People &amp; access for login changes.</div></div>
        <div class="btn-row" style="grid-column:1/-1"><button class="btn primary" type="submit">${icon("check")}Save company details</button></div>
      </form>
    </div>
    <div class="note mt18">${icon("shield")} The owner name is shown on the audit trail and contracts. The owner email is used for company mail and replies.</div>
  `;
  };
  /* The stored status stays "open" until the office closes and awards the
     auction, so the badge follows the close time instead: an auction whose
     window has passed reads Bidding closed, exactly as the job page does. */
  var workOrdersSection = () => {
    const wos = woList().slice().sort((a, b) => String(b.id).localeCompare(String(a.id)));
    return `
    <div class="page-head"><div><h1>Work orders</h1><div class="lede">Every job in the company file. Change the scope, measurements, price, auction floor, status or winner \u2014 or add a job by hand.</div></div>
      <div class="actions"><a class="btn ghost" href="#/escrow">${icon("lock")}Escrow portal</a><button class="btn primary" data-action="ae-add" data-kind="wo">${icon("plus")}Add work order</button></div>
    </div>
    <div class="card mt18"><div class="card-head"><h3>${icon("hammer")}${wos.length} job${wos.length === 1 ? "" : "s"}</h3><span class="tiny dim">Click Edit on any row</span></div>
      <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Job</th><th>Customer</th><th>Trade</th><th>Status</th><th class="right">In escrow</th><th>Auction</th><th>Bids</th><th class="right">Actions</th></tr></thead><tbody>
        ${wos.length ? wos.map((w) => {
      const a = w.auction || {};
      const moneyHeld = escrowHeldForJob(w);
      return `<tr>
            <td><b>${esc(w.id)}</b><div class="tiny dim">${esc(w.title || "Untitled")}<br>${esc(w.address || "No address")}</div></td>
            <td>${esc(w.customer || "\u2014")}<div class="tiny dim">${esc(w.city || "")}</div></td>
            <td>${esc(tradingLabel(w.trade))}<div class="tiny dim">${numFmt(n3(w.bundles))} unit${n3(w.bundles) === 1 ? "" : "s"}</div></td>
            <td>${badge(w.status || "open", w.status === "completed" ? "viking" : w.status === "open" ? "tiger" : "muted")}</td>
            <td class="num"><b>${money(moneyHeld.held)}</b><div class="tiny dim">${moneyHeld.released ? "Released" : !moneyHeld.escrow ? "No escrow" : moneyHeld.funded <= 0 ? "Awaiting customer" : `${money(moneyHeld.funded)} paid in`}</div></td>
            <td>${a.listedPerBundle ? `$${n3(a.listedPerBundle).toFixed(2)} / unit` : "\u2014"}<div class="tiny dim">${esc(a.status ? auctionStateLabelOf(a) : "\u2014")}${a.reservePerBundle ? ` \xB7 floor $${n3(a.reservePerBundle).toFixed(2)}` : ""}</div></td>
            <td>${(a.bids || []).length}</td>
            <td>${rowActions("wo", w.id)}</td>
          </tr>`;
    }).join("") : `<tr><td colspan="8" class="muted">No work orders yet. Add the first one above.</td></tr>`}
      </tbody></table></div>
    </div>`;
  };
  var auctionsSection = () => {
    const wos = woList().filter((w) => w.auction).sort((a, b) => String(b.id).localeCompare(String(a.id)));
    return `
    <div class="page-head"><div><h1>Auctions &amp; bids</h1><div class="lede">The auction clock, posted price, reserve, winner and every sealed bid. Bid edits are recalculated against the job's unit count.</div></div></div>
    ${wos.length ? wos.map((w) => {
      const a = w.auction || {};
      const bids = a.bids || [];
      return `<div class="card mt18"><div class="card-head"><h3>${esc(w.id)} \xB7 ${esc(w.address || w.title || "")}</h3><div class="right">${badge(auctionStateLabelOf(a), auctionOpen(a) ? "tiger" : "muted")}<button class="btn xs subtle ml8" data-action="ae-edit" data-kind="wo" data-id="${esc(w.id)}">${icon("settings")}Edit auction</button></div></div>
        <div class="grid g4 mt12">
          ${stat({ k: "Posted / unit", v: `$${n3(a.listedPerBundle).toFixed(2)}`, s: "auction price" })}
          ${stat({ k: "Lowest accepted / unit", v: `$${n3(a.reservePerBundle).toFixed(2)}`, s: "office floor \xB7 hidden" })}
          ${stat({ k: "Bids", v: String(bids.length), s: `${new Set(bids.map((b) => b.contractorId)).size} contractor${new Set(bids.map((b) => b.contractorId)).size === 1 ? "" : "s"}` })}
          ${stat({ k: "Closes", v: a.endsAt ? esc(fmtDate(a.endsAt)) : "\u2014", s: a.endsAt ? fmtTime(a.endsAt) : "no close time" })}
        </div>
        <div class="between mt16"><span class="tiny dim">Sealed bids</span><button class="btn xs ghost" data-action="ae-add-bid" data-id="${esc(w.id)}">${icon("plus")}Add bid</button></div>
        <div class="tbl-wrap mt8"><table class="tbl compact"><thead><tr><th>Contractor</th><th>Rate</th><th>Total labour</th><th>Status</th><th>When</th><th class="right">Actions</th></tr></thead><tbody>
          ${bids.length ? bids.map((b) => {
        const c = contractorList().find((x) => x.id === b.contractorId);
        return `<tr><td><b>${esc(c ? c.name : b.contractorId)}</b><div class="tiny dim">${esc(c ? c.company : "")}</div></td><td>$${n3(b.perBundle).toFixed(2)}</td><td>$${bidTotal(w, b).toFixed(2)}</td><td>${badge(b.status || "active", b.status === "won" ? "viking" : b.status === "lost" ? "muted" : "tiger")}</td><td class="tiny dim">${b.at ? esc(fmtDate(b.at)) : "\u2014"}</td><td>${rowActions("bid", `${w.id}|${b.id}`)}</td></tr>`;
      }).join("") : `<tr><td colspan="6" class="muted">No bids on this job yet.</td></tr>`}
        </tbody></table></div>
      </div>`;
    }).join("") : `<div class="card mt18"><p class="muted">No auctions yet. Add a work order first.</p></div>`}`;
  };
  var contractorsSection = () => {
    const list2 = contractorList();
    return `
    <div class="page-head"><div><h1>Contractors</h1><div class="lede">Company name, contact details, crew size, rating, subscription and the paid-seat month used when a contractor bids.</div></div>
      <div class="actions"><button class="btn primary" data-action="ae-add" data-kind="contractor">${icon("plus")}Add contractor</button></div></div>
    <div class="card mt18"><div class="card-head"><h3>${icon("users")}${list2.length} contractor${list2.length === 1 ? "" : "s"}</h3></div>
      <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Contractor</th><th>Contact</th><th>Crew</th><th>Rating</th><th>Seat</th><th>Plan</th><th class="right">Actions</th></tr></thead><tbody>
        ${list2.length ? list2.map((c) => `<tr>
          <td><b>${esc(c.name || c.id)}</b><div class="tiny dim">${esc(c.company || "")} \xB7 ${esc(c.id)}</div></td>
          <td class="small">${esc(c.email || "\u2014")}<div class="tiny dim">${esc(c.phone || "")} \xB7 ${esc(c.city || "")}</div></td>
          <td>${esc(String(c.crew || 0))}</td>
          <td>${esc(String(c.rating || "\u2014"))} <span class="tiny dim">(${esc(String(c.reviews || 0))})</span></td>
          <td>${esc(c.seatPaidMonth || "not paid")}</td>
          <td>${badge(c.subscription || "active", c.subscription === "past due" ? "warn" : "viking")}</td>
          <td>${rowActions("contractor", c.id)}</td>
        </tr>`).join("") : `<tr><td colspan="7" class="muted">No contractors on file.</td></tr>`}
      </tbody></table></div>
    </div>`;
  };
  var salesSection = () => {
    const list2 = salesList();
    return `
    <div class="page-head"><div><h1>Sales team</h1><div class="lede">Regions, ratings, monthly numbers, subscription and contact details for every sales associate.</div></div>
      <div class="actions"><button class="btn primary" data-action="ae-add" data-kind="sales">${icon("plus")}Add sales associate</button></div></div>
    <div class="card mt18"><div class="card-head"><h3>${icon("star")}${list2.length} sales associate${list2.length === 1 ? "" : "s"}</h3></div>
      <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Name</th><th>Region</th><th>Rating</th><th>Deals this month</th><th>Revenue</th><th>Plan</th><th class="right">Actions</th></tr></thead><tbody>
        ${list2.length ? list2.map((x) => `<tr><td><b>${esc(x.name || x.id)}</b><div class="tiny dim">${esc(x.id)} \xB7 ${esc(x.email || "")}</div></td><td>${esc(x.region || "\u2014")}</td><td>${esc(String(x.rating || "\u2014"))}</td><td>${esc(String(x.dealsMonth || 0))}</td><td>$${numFmt(n3(x.revenueMonth))}</td><td>${badge(x.subscription || "active", x.subscription === "past due" ? "warn" : "viking")}</td><td>${rowActions("sales", x.id)}</td></tr>`).join("") : `<tr><td colspan="7" class="muted">No sales associates on file.</td></tr>`}
      </tbody></table></div>
    </div>`;
  };
  var customersSection = () => {
    const list2 = customerList();
    return `
    <div class="page-head"><div><h1>Customers</h1><div class="lede">Homeowners, builders and property managers. Fix a name, email, phone or address used by the customer portal.</div></div>
      <div class="actions"><button class="btn primary" data-action="ae-add" data-kind="customer">${icon("plus")}Add customer</button></div></div>
    <div class="card mt18"><div class="card-head"><h3>${icon("user")}${list2.length} customer${list2.length === 1 ? "" : "s"}</h3></div>
      <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Address</th><th>Since</th><th class="right">Actions</th></tr></thead><tbody>
        ${list2.length ? list2.map((c) => `<tr><td><b>${esc(c.name || c.id)}</b><div class="tiny dim">${esc(c.id)}</div></td><td class="small">${esc(c.email || "\u2014")}</td><td class="small">${esc(c.phone || "\u2014")}</td><td class="small">${esc(c.address || "\u2014")}<div class="tiny dim">${esc(c.city || "")}</div></td><td>${esc(String(c.since || "\u2014"))}</td><td>${rowActions("customer", c.id)}</td></tr>`).join("") : `<tr><td colspan="6" class="muted">No customers on file.</td></tr>`}
      </tbody></table></div>
    </div>`;
  };
  var moneySection = () => {
    const state2 = s();
    const r = state2.roofing || {};
    const store = state2.store || {};
    const seats = r.subscriptions || {};
    const tiers = r.feeTiers || [];
    return `
    <div class="page-head"><div><h1>Money &amp; settings</h1><div class="lede">Bid fees, seat pricing, company funds, customer-facing fee tiers and the account list. These are the values the rest of the app reads.</div></div></div>
    <div class="card mt18"><div class="card-head"><h3>${icon("bill")}Company settings</h3><span class="tiny dim">Saved to the company record</span></div>
      <form data-action="ae-settings-save" class="form-grid mt14">
        ${field({ label: "Company funds (CAD)", id: "ae-funds", type: "number", value: String(round2(n3(store.funds))), min: "0", step: "0.01" })}
        ${field({ label: "Standard bid fee before GST (CAD)", id: "ae-bid-fee", type: "number", value: String(round2(n3(r.bidFee))), min: "0", step: "0.01" })}
        ${field({ label: "Materials procurement fee (%)", id: "ae-procurement-pct", type: "number", value: String(Math.round(procurementPct(state2) * 1e3) / 10), min: "0", max: "25", step: "0.1", hint: "Charged on every job's materials, billed to the customer before GST and kept by Tiger Striped. 0 turns it off." })}
        ${field({ label: "Bid free until", id: "ae-bid-free", type: "date", value: state2.bidFreeUntil ? String(state2.bidFreeUntil).slice(0, 10) : "", required: false, hint: "Leave blank to end the free-bid window." })}
        <div class="field" style="grid-column:1/-1"><span>Subscription billing</span><div class="note">Partner crew seats: 1 seat ${money(SUB_PER_SEAT)} (up to 4 workers), 2 seats ${money(PARTNER_TWO_SEAT_FEE)} (up to 8 workers), or the 3+ seat package at ${money(PARTNER_PACKAGE_FEE)} (12+ workers). Sales seats: 1 salesman ${money(SALES_SEAT)}, 2 salesmen ${money(SALES_TWO_SEAT_FEE)}, 3+ salesmen ${money(SALES_PACKAGE_FEE)} (3 seats). A main partner advertising appointment is ${money(MAIN_PARTNER_FEE)} and an outside-the-trades advertising partner is ${money(MAIN_PARTNER_FEE)}, all plus 5% GST, as part of the signed agreements.</div></div>
        ${tiers.map((t, i) => field({ label: `Bid tier ${i + 1} fee (CAD)`, id: `ae-tier-${i}`, type: "number", value: String(round2(n3(t.fee))), min: "0", step: "0.01", hint: t.label || "" })).join("")}
        <div class="btn-row" style="grid-column:1/-1"><button class="btn primary" type="submit">${icon("check")}Save settings</button></div>
      </form>
    </div>
    <div class="card mt18"><div class="card-head"><h3>${icon("card")}Accounts</h3><button class="btn xs ghost" data-action="ae-add" data-kind="account">${icon("plus")}Add account</button></div>
      <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Account</th><th>Type</th><th>Number</th><th>Balance</th><th class="right">Actions</th></tr></thead><tbody>
        ${(state2.accounts || []).map((a) => `<tr><td><b>${esc(a.name || a.id)}</b><div class="tiny dim">${esc(a.id)}</div></td><td>${esc(a.type || "\u2014")}</td><td class="small">${esc(a.number || "\u2014")}</td><td>$${numFmt(n3(a.balance))}</td><td>${rowActions("account", a.id)}</td></tr>`).join("") || `<tr><td colspan="5" class="muted">No accounts on file.</td></tr>`}
      </tbody></table></div>
    </div>`;
  };
  var RECORD_GROUPS = [
    ["roofing.savedWorkOrders", "Saved work orders", "WO"],
    ["roofing.quoteRequests", "Quote requests", "QR"],
    ["roofing.documents", "Job documents", "DOC"],
    ["roofing.receipts", "Receipts", "RCT"],
    ["roofing.reviews", "Customer reviews", "REV"],
    ["roofing.disputes", "Disputes", "DSP"],
    ["roofing.dailyProgress", "Daily progress reports", "PR"],
    ["roofing.safetySignoffs", "Safety sign-offs", "SF"],
    ["roofing.crewLog", "Crew log", "CL"],
    ["roofing.estimates", "Estimates", "EST"],
    ["purchaseOrders", "Purchase orders", "PO"],
    ["invoices", "Invoices", "INV"],
    ["contractorApplications", "Contractor applications", "APP"],
    ["applications", "Job applications", "JOB"],
    ["referrals", "Referrals", "REF"],
    ["transactions", "Bank transactions", "TX"],
    ["alerts", "Alerts", "AL"]
  ];
  var objectGroups = [
    ["store", "Company funds & store"],
    ["accounting", "Accounting settings"],
    ["preferences", "Display preferences"],
    ["roofing.subscriptions", "Subscription settings"],
    ["roofing.stripe", "Stripe settings"]
  ];
  var readPath = (path) => path.split(".").reduce((x, key) => x == null ? null : x[key], s());
  var listLabel = (record) => record.name || record.title || record.customer || record.subject || record.label || record.id || "Record";
  var recordsSection = () => `
  <div class="page-head"><div><h1>Other records</h1><div class="lede">Every remaining collection and settings object. Open a record to edit its JSON, or add a new one. This is the fallback for fields the friendly forms do not cover yet.</div></div></div>
  <div class="grid g2 mt18">
    ${RECORD_GROUPS.map(([path, label, prefix]) => {
    const list2 = readPath(path);
    const count = Array.isArray(list2) ? list2.length : 0;
    return `<div class="card"><div class="card-head"><h3>${esc(label)}</h3><div class="right">${badge(String(count), "muted")}<button class="btn xs ghost ml8" data-action="ae-add-record" data-path="${esc(path)}" data-prefix="${esc(prefix)}">${icon("plus")}Add</button></div></div>
        ${count ? `<div class="tiny dim mt8" style="max-height:220px;overflow:auto">${list2.slice(0, 60).map((r) => `<div class="between" style="padding:5px 0;border-bottom:1px solid var(--line)"><span>${esc(listLabel(r))}</span><button class="btn xs subtle" data-action="ae-edit-record" data-path="${esc(path)}" data-id="${esc(r.id || "")}">Edit</button></div>`).join("")}</div>${count > 60 ? `<div class="tiny dim mt6">+ ${count - 60} more \u2014 open the collection below</div>` : ""}` : '<p class="tiny dim mt8">Empty.</p>'}
        <div class="btn-row mt10"><button class="btn xs ghost" data-action="ae-browse" data-path="${esc(path)}">${icon("file")}Open collection</button></div>
      </div>`;
  }).join("")}
  </div>
  <div class="card mt18"><div class="card-head"><h3>${icon("settings")}Settings objects</h3></div>
    <div class="grid g2 mt12">${objectGroups.map(([path, label]) => `<div class="between" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>${esc(label)}</span><button class="btn xs subtle" data-action="ae-edit-object" data-path="${esc(path)}">Edit JSON</button></div>`).join("")}</div>
  </div>`;
  var advanced = () => `
  <div class="page-head"><div><h1>Advanced JSON</h1><div class="lede">The whole company file. Use this only when a record needs a field no form exposes. Your sign-in identity and password are preserved.</div></div></div>
  <div class="card mt18"><div class="card-head"><h3>${icon("settings")}Raw company state</h3>${badge("Careful", "warn")}</div>
    <p class="small muted mt6">This is the exact object the app saves to the server. Keep it valid JSON. Auth, password and remote-session fields are kept from the current session so you cannot lock yourself out here.</p>
    <form data-action="ae-raw-save" class="mt14"><textarea id="ae-raw" rows="24" spellcheck="false" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:1.45">${esc(JSON.stringify(s(), null, 2))}</textarea>
      <div class="btn-row mt12"><button class="btn primary" type="submit">${icon("check")}Validate &amp; save whole file</button><span class="tiny dim">A bad document is rejected before anything is saved.</span></div>
    </form>
  </div>`;
  function adminEdit(param = "") {
    const state2 = s();
    if (state2.role !== "admin") {
      return {
        title: "Admin edit",
        eyebrow: "Restricted",
        html: `<div class="card"><div class="card-head"><h3>Only an administrator can edit the company file</h3>${badge("Restricted", "warn")}</div><p class="small muted mt6">Sign in with the administrator account to open the edit portal.</p><a class="btn subtle mt14" href="#/roofing">Back to the portal</a></div>`
      };
    }
    const key = SECTIONS.some((x) => x.key === param) ? param : "overview";
    const body = key === "company" ? company2() : key === "work-orders" ? workOrdersSection() : key === "auctions" ? auctionsSection() : key === "contractors" ? contractorsSection() : key === "sales" ? salesSection() : key === "customers" ? customersSection() : key === "money" ? moneySection() : key === "records" ? recordsSection() : key === "advanced" ? advanced() : overview();
    return { title: "Admin edit", eyebrow: "Owner controls", html: `
    <div class="page-head"><div><h1>Admin edit</h1><div class="lede">Change any company record without a developer. Every save is audited.</div></div><div class="actions"><span class="badge tiger">${icon("shield")}Administrator</span></div></div>
    ${tabBar(key)}
    ${body}
  ` };
  }
  var workOrderModal = (w, isNew = false) => {
    const a = auctionOf(w);
    const tradeId = w.trade || "roofing";
    const unitLabel = (typeof TRADES !== "undefined" && TRADES[tradeId] && TRADES[tradeId].unitMany) || "units";
    openModal({
      title: isNew ? "Add work order" : `Edit ${w.id}`,
      subtitle: isNew ? "A new job and its auction, created by hand." : `${w.address || "No address"} \xB7 ${tradingLabel(tradeId)}`,
      action: "ae-save",
      submitLabel: isNew ? "Create work order" : "Save work order",
      wide: true,
      body: `
      ${hidden("ae-kind", "wo")}${hidden("ae-id", w.id || "")}${hidden("ae-new", isNew ? "1" : "")}
      <div class="form-grid">
        ${field({ label: "Job ID", id: "ae-wo-id", value: w.id || "", hint: "Changing the ID can break links to documents and bids." })}
        ${field({ label: "Job title", id: "ae-wo-title", value: w.title || "" })}
        ${field({ label: "Property address", id: "ae-wo-address", value: w.address || "" })}
        ${field({ label: "City", id: "ae-wo-city", value: w.city || "Calgary" })}
        ${field({ label: "Customer", id: "ae-wo-customer", value: w.customer || "" })}
        ${field({ label: "Trade", id: "ae-wo-trade", type: "select", options: TRADE_IDS.map((id) => ({ value: id, label: tradingLabel(id), selected: id === tradeId })) })}
        ${field({ label: "Status", id: "ae-wo-status", type: "select", options: options(STATUSES, w.status || "open") })}
        ${field({ label: `Billed quantity (${unitLabel})`, id: "ae-wo-bundles", type: "number", value: String(n3(w.bundles, 1)), min: "1", step: "1" })}
        ${field({ label: "Measured area (sq ft)", id: "ae-wo-area", type: "number", value: String(n3(w.areaSqft)), min: "0", step: "1", required: false })}
        ${field({ label: "Rate / unit (CAD)", id: "ae-wo-rate", type: "number", value: String(round2(n3(w.rate))), min: "0", step: "0.01", required: false })}
        ${field({ label: "Sold price / estimate (CAD)", id: "ae-wo-estimate", type: "number", value: String(round2(n3(w.estimate))), min: "0", step: "0.01" })}
        ${field({ label: "Product", id: "ae-wo-product", value: w.product || "", required: false })}
        ${field({ label: "Colour", id: "ae-wo-colour", value: w.colour || "", required: false })}
        ${field({ label: "Pitch", id: "ae-wo-pitch", type: "number", value: String(n3(w.pitch, 6)), min: "2", max: "12", step: "1", required: false })}
        ${field({ label: "Auction price / unit (CAD)", id: "ae-wo-listed", type: "number", value: String(round2(n3(a.listedPerBundle))), min: "0", step: "0.01" })}
        ${field({ label: "Lowest accepted rate / unit (CAD) \u2014 hidden from partners", id: "ae-wo-reserve", type: "number", value: String(round2(n3(a.reservePerBundle))), min: "0", step: "0.01" })}
        ${field({ label: "Auction status", id: "ae-wo-auction-status", type: "select", options: options(AUCTION_STATUSES, a.status || "open") })}
        ${field({ label: "Auction closes", id: "ae-wo-ends", type: "datetime-local", value: dt(a.endsAt), required: false })}
        ${field({ label: "Bid fee before GST (CAD)", id: "ae-wo-fee", type: "number", value: String(n3(a.bidFee, s().roofing.bidFee)), min: "0", step: "0.01" })}
        ${field({ label: "Winner", id: "ae-wo-winner", type: "select", options: contractorOptions(a.winnerId || w.winnerId || ""), required: false })}
        <label class="field" style="grid-column:1/-1"><span>Notes</span><textarea id="ae-wo-notes" rows="2">${esc(w.notes || "")}</textarea></label>
        <label class="checkline" style="grid-column:1/-1"><input type="checkbox" id="ae-wo-manual" ${isNew || a.manualPricing === true ? "checked" : ""}> Lock these admin-edited values so automatic measurements and pricing do not overwrite them</label>
      </div>
      <div class="note mt12">${icon("shield")} Saving here writes directly to the company file and the audit trail. Bids stay sealed on the contractor side.</div>`
    });
  };
  var contractorModal = (c, isNew = false) => openModal({
    title: isNew ? "Add contractor" : `Edit ${c.name || c.id}`,
    subtitle: isNew ? "A contractor roster entry and bid seat." : `${c.company || ""} \xB7 ${c.id}`,
    action: "ae-save",
    submitLabel: isNew ? "Add contractor" : "Save contractor",
    wide: true,
    body: `${hidden("ae-kind", "contractor")}${hidden("ae-id", c.id || "")}${hidden("ae-new", isNew ? "1" : "")}
    <div class="form-grid">
      ${field({ label: "Contractor ID", id: "ae-c-id", value: c.id || "" })}
      ${field({ label: "Name", id: "ae-c-name", value: c.name || "" })}
      ${field({ label: "Company", id: "ae-c-company", value: c.company || "" })}
      ${field({ label: "Email", id: "ae-c-email", type: "email", value: c.email || "", required: false })}
      ${field({ label: "Phone", id: "ae-c-phone", value: c.phone || "", required: false })}
      ${field({ label: "City", id: "ae-c-city", value: c.city || "Calgary", required: false })}
      ${field({ label: "Crew size", id: "ae-c-crew", type: "number", value: String(n3(c.crew)), min: "0", step: "1" })}
      ${field({ label: "Rating (0\u20135)", id: "ae-c-rating", type: "number", value: String(n3(c.rating)), min: "0", max: "5", step: "0.1", required: false })}
      ${field({ label: "Reviews", id: "ae-c-reviews", type: "number", value: String(n3(c.reviews)), min: "0", step: "1", required: false })}
      ${field({ label: "Jobs done", id: "ae-c-jobs", type: "number", value: String(n3(c.jobsDone)), min: "0", step: "1", required: false })}
      ${field({ label: "Plan", id: "ae-c-plan", type: "select", options: PARTNER_PLANS.map((p) => ({ value: p.value, label: p.label, selected: p.value === (c.plan || "solo") })), hint: "Crew and Multi-crew include partner books. Solo does not." })}
      ${field({ label: "Subscription", id: "ae-c-subscription", type: "select", options: options(SUBSCRIPTIONS, c.subscription || "active") })}
      ${field({ label: "Seat paid month", id: "ae-c-seat", value: c.seatPaidMonth || "", hint: "YYYY-MM \u2014 blank means unpaid for the current month." })}
      ${field({ label: "Card last 4", id: "ae-c-last4", value: c.last4 || "", required: false })}
      ${field({ label: "Joined", id: "ae-c-joined", type: "date", value: String(c.joined || "").slice(0, 10), required: false })}
    </div>
    <div class="note mt12">${icon("users")} Crew seats follow crew size: 1 seat for up to 4 workers, 2 seats for up to 8 workers, and the 3+ seat package for 12+ workers (also covering 9 to 11). Saving this record updates the roster and the subscription total.</div>`
  });
  var salesModal = (x, isNew = false) => openModal({
    title: isNew ? "Add sales associate" : `Edit ${x.name || x.id}`,
    subtitle: isNew ? "A sales roster entry." : `${x.region || ""} \xB7 ${x.id}`,
    action: "ae-save",
    submitLabel: isNew ? "Add sales associate" : "Save sales associate",
    wide: true,
    body: `${hidden("ae-kind", "sales")}${hidden("ae-id", x.id || "")}${hidden("ae-new", isNew ? "1" : "")}
    <div class="form-grid">
      ${field({ label: "Sales ID", id: "ae-s-id", value: x.id || "" })}
      ${field({ label: "Name", id: "ae-s-name", value: x.name || "" })}
      ${field({ label: "Email", id: "ae-s-email", type: "email", value: x.email || "", required: false })}
      ${field({ label: "Region", id: "ae-s-region", value: x.region || "Calgary", required: false })}
      ${field({ label: "Rating (0\u20135)", id: "ae-s-rating", type: "number", value: String(n3(x.rating)), min: "0", max: "5", step: "0.1", required: false })}
      ${field({ label: "Reviews", id: "ae-s-reviews", type: "number", value: String(n3(x.reviews)), min: "0", step: "1", required: false })}
      ${field({ label: "Deals this month", id: "ae-s-deals", type: "number", value: String(n3(x.dealsMonth)), min: "0", step: "1", required: false })}
      ${field({ label: "Revenue this month (CAD)", id: "ae-s-revenue", type: "number", value: String(n3(x.revenueMonth)), min: "0", step: "0.01", required: false })}
      ${field({ label: "Bundles sold", id: "ae-s-bundles", type: "number", value: String(n3(x.bundlesSold)), min: "0", step: "1", required: false })}
      ${field({ label: "Subscription", id: "ae-s-subscription", type: "select", options: options(SUBSCRIPTIONS, x.subscription || "active") })}
      ${field({ label: "Card last 4", id: "ae-s-last4", value: x.last4 || "", required: false })}
      ${field({ label: "Joined", id: "ae-s-joined", type: "date", value: String(x.joined || "").slice(0, 10), required: false })}
    </div>`
  });
  var customerModal = (c, isNew = false) => openModal({
    title: isNew ? "Add customer" : `Edit ${c.name || c.id}`,
    subtitle: isNew ? "A homeowner or builder file." : `${c.email || ""} \xB7 ${c.id}`,
    action: "ae-save",
    submitLabel: isNew ? "Add customer" : "Save customer",
    body: `${hidden("ae-kind", "customer")}${hidden("ae-id", c.id || "")}${hidden("ae-new", isNew ? "1" : "")}
    <div class="form-grid">
      ${field({ label: "Customer ID", id: "ae-cu-id", value: c.id || "" })}
      ${field({ label: "Name", id: "ae-cu-name", value: c.name || "" })}
      ${field({ label: "Email", id: "ae-cu-email", type: "email", value: c.email || "" })}
      ${field({ label: "Phone", id: "ae-cu-phone", value: c.phone || "", required: false })}
      ${field({ label: "Address", id: "ae-cu-address", value: c.address || "", required: false })}
      ${field({ label: "City", id: "ae-cu-city", value: c.city || "Calgary", required: false })}
      ${field({ label: "Customer since", id: "ae-cu-since", value: c.since || "", required: false })}
    </div>
    <div class="note mt12">${icon("user")} The customer portal matches on email. Changing an email changes which messages and jobs follow that customer.</div>`
  });
  var accountModal = (a, isNew = false) => openModal({
    title: isNew ? "Add account" : `Edit ${a.name || a.id}`,
    action: "ae-save",
    submitLabel: isNew ? "Add account" : "Save account",
    body: `${hidden("ae-kind", "account")}${hidden("ae-id", a.id || "")}${hidden("ae-new", isNew ? "1" : "")}
    <div class="form-grid">
      ${field({ label: "Account ID", id: "ae-a-id", value: a.id || "" })}
      ${field({ label: "Name", id: "ae-a-name", value: a.name || "" })}
      ${field({ label: "Type", id: "ae-a-type", value: a.type || "chequing", required: false })}
      ${field({ label: "Number", id: "ae-a-number", value: a.number || "", required: false })}
      ${field({ label: "Balance (CAD)", id: "ae-a-balance", type: "number", value: String(round2(n3(a.balance))), step: "0.01" })}
    </div>`
  });
  var bidModal = (w, b, isNew = false) => openModal({
    title: isNew ? `Add bid \xB7 ${w.id}` : `Edit bid \xB7 ${b.contractorId}`,
    subtitle: `${w.address || w.id} \xB7 ${numFmt(n3(w.bundles))} units`,
    action: "ae-save",
    submitLabel: isNew ? "Add bid" : "Save bid",
    body: `${hidden("ae-kind", "bid")}${hidden("ae-id", `${w.id}|${b.id || ""}`)}${hidden("ae-new", isNew ? "1" : "")}${hidden("ae-bid-wo", w.id)}
    <div class="form-grid">
      ${field({ label: "Contractor", id: "ae-b-contractor", type: "select", options: contractorList().map((c) => ({ value: c.id, label: `${c.name} \xB7 ${c.company || ""}`, selected: c.id === b.contractorId })) })}
      ${field({ label: "Bid per unit (CAD)", id: "ae-b-rate", type: "number", value: String(round2(n3(b.perBundle))), min: "0", step: "0.01" })}
      ${field({ label: "Status", id: "ae-b-status", type: "select", options: options(BID_STATUSES, b.status || "active") })}
      ${field({ label: "Crew", id: "ae-b-crew", type: "number", value: String(n3(b.crew, 1)), min: "1", step: "1", required: false })}
      ${field({ label: "Fee paid (CAD)", id: "ae-b-fee", type: "number", value: String(n3(b.feePaid)), min: "0", step: "0.01", required: false })}
      ${field({ label: "Bid time", id: "ae-b-at", type: "datetime-local", value: dt(b.at), required: false })}
    </div>
    <div class="note mt12">${icon("lock")} The bid total is recalculated as rate \xD7 ${numFmt(n3(w.bundles))} units. Bid amounts stay hidden from other contractors.</div>`
  });
  var recordModal = (path, record, isNew = false) => openModal({
    title: isNew ? "Add record" : "Edit record",
    subtitle: path,
    action: "ae-save-record",
    submitLabel: isNew ? "Add record" : "Save record",
    wide: true,
    body: `${hidden("ae-record-path", path)}${hidden("ae-record-id", record && record.id ? record.id : "")}${hidden("ae-record-new", isNew ? "1" : "")}
    <label class="field"><span>Record JSON</span><textarea id="ae-record-json" rows="16" spellcheck="false" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px">${esc(JSON.stringify(record || {}, null, 2))}</textarea></label>
    <div class="note mt12">${icon("file")} Edit any field, add a field, or remove one. Invalid JSON is rejected before saving.</div>`
  });
  var objectModal = (path) => {
    const value = readPath(path);
    openModal({
      title: "Edit settings object",
      subtitle: path,
      action: "ae-save-object",
      submitLabel: "Save object",
      wide: true,
      body: `${hidden("ae-object-path", path)}
      <label class="field"><span>JSON</span><textarea id="ae-object-json" rows="16" spellcheck="false" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px">${esc(JSON.stringify(value == null ? {} : value, null, 2))}</textarea></label>
      <div class="note mt12">${icon("settings")} This replaces the whole ${esc(path)} object.</div>`
    });
  };
  var newWorkOrder = () => {
    const r = s().roofing || {};
    const now = /* @__PURE__ */ new Date();
    return {
      id: uid("WO"),
      trade: "roofing",
      title: "New work order",
      address: "",
      city: "Calgary",
      postal: "\u2014",
      customer: "",
      product: "GAF \xB7 Timberline HDZ",
      colour: "Charcoal",
      bundles: 100,
      areaSqft: 2400,
      pitch: 6,
      status: "open",
      estimate: 24e3,
      rate: 600,
      notes: "",
      createdAt: now.toISOString(),
      auction: { status: "open", pricingUnit: "bundle", listedPerBundle: 60, reservePerBundle: 50, bidFee: n3(r.bidFee, 8.5), postedAt: now.toISOString(), endsAt: new Date(now.getTime() + 6 * 36e5).toISOString(), bids: [], winnerId: null, manualPricing: true }
    };
  };
  var pad2 = (n4) => String(n4).padStart(2, "0");
  var nextContractorId = () => `C-${pad2(nextNumber("contractor", { taken: (n4) => contractorList().some((c) => String(c.id) === `C-${pad2(n4)}`) }))}`;
  var nextSalesId2 = () => `S-${pad2(nextNumber("sales", { taken: (n4) => salesList().some((x) => String(x.id) === `S-${pad2(n4)}`) }))}`;
  var nextCustomerId2 = () => `CUST-${nextNumber("customer", { floor: 1e3, taken: (n4) => customerList().some((x) => String(x.id) === `CUST-${n4}`) })}`;
  var recalcSeats = () => {
    const r = s().roofing;
    if (!r) return;
    r.subscriptions = r.subscriptions || {};
    syncSubscriptionTotals(s());
  };
  var saveWorkOrder = (isNew) => {
    const state2 = s();
    const oldId = val("ae-id");
    const id = val("ae-wo-id") || oldId || uid("WO");
    let w = woList().find((x) => x.id === oldId || x.id === id);
    if (!w) {
      w = { auction: { bids: [], status: "open" } };
      woList().unshift(w);
    }
    const old = { ...w, auction: { ...w.auction || {} } };
    const trade = val("ae-wo-trade") || "roofing";
    const bundles = Math.max(1, n3(numVal("ae-wo-bundles"), 1));
    const oldListed = n3(old.auction && old.auction.listedPerBundle);
    const listed = n3(numVal("ae-wo-listed"), oldListed);
    const reserve = n3(numVal("ae-wo-reserve"), n3(old.auction && old.auction.reservePerBundle));
    w.id = id;
    w.trade = trade;
    w.title = val("ae-wo-title");
    w.address = val("ae-wo-address");
    w.city = val("ae-wo-city");
    w.customer = val("ae-wo-customer");
    w.status = val("ae-wo-status");
    w.bundles = bundles;
    w.areaSqft = n3(numVal("ae-wo-area"));
    w.rate = n3(numVal("ae-wo-rate"));
    w.estimate = n3(numVal("ae-wo-estimate"));
    w.product = val("ae-wo-product");
    w.colour = val("ae-wo-colour");
    w.pitch = n3(numVal("ae-wo-pitch"), 6);
    w.notes = val("ae-wo-notes");
    w.auction = w.auction || {};
    w.auction.pricingUnit = "bundle";
    w.auction.listedPerBundle = listed;
    w.auction.reservePerBundle = reserve;
    if (w.auction.rules === "baf") w.auction.minimumPerBundle = reserve;
    w.auction.status = val("ae-wo-auction-status");
    w.auction.endsAt = isoFrom(val("ae-wo-ends")) || w.auction.endsAt;
    w.auction.bidFee = n3(numVal("ae-wo-fee"), n3(state2.roofing.bidFee));
    w.auction.winnerId = val("ae-wo-winner") || null;
    w.auction.manualPricing = document.getElementById("ae-wo-manual")?.checked || false;
    (w.auction.bids || []).forEach((b) => {
      b.amount = round2(n3(b.perBundle) * bundles);
    });
    if (Number(old.bundles) !== bundles) lockJobBundles(w);
    audit2(isNew ? "Admin created a work order" : "Admin edited a work order", id, `${w.address || "No address"} \xB7 ${tradingLabel(trade)} \xB7 ${numFmt(bundles)} units \xB7 auction $${listed.toFixed(2)} / floor $${reserve.toFixed(2)}`);
  };
  /* The office keeps one contractor file per email address. When another phone
     added the same contractor first, the office refuses this phone's contractor
     and answers with the contractor it kept. This phone drops its own copy (or,
     when the refused contractor was a change to a contractor the office already
     had, puts the office's copy back), takes the contractor the office kept,
     points staff logins, hiring files, job winners and bids, reviews, daily
     progress and invoices that named its own contractor at the one the office
     kept, and says so, so every phone and the office show one contractor. */
  var applyContractorLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.roofing = s2.roofing && typeof s2.roofing === "object" ? s2.roofing : {};
    s2.roofing.contractors = Array.isArray(s2.roofing.contractors) ? s2.roofing.contractors : [];
    const list2 = s2.roofing.contractors;
    const findOne = (id) => list2.findIndex((c) => c && String(c.id) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findOne(id);
      if (one && one.oldContractor && one.oldContractor.id) {
        if (at >= 0) list2[at] = { ...one.oldContractor };
        else list2.unshift({ ...one.oldContractor });
        return;
      }
      if (at >= 0) list2.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("roofingContractors", id);
      const keep = one && one.contractor;
      const keepId = keep && keep.id ? String(keep.id) : "";
      if (keep && keep.id) {
        const at2 = findOne(keepId);
        if (at2 >= 0) list2[at2] = { ...keep };
        else list2.unshift({ ...keep });
      }
      /* Staff logins, hiring files, job winners and bids, reviews, daily
         progress and invoices this phone pointed at its own refused contractor
         point at the contractor the office kept. */
      (Array.isArray(s2.staffAccounts) ? s2.staffAccounts : []).forEach((acct2) => {
        if (acct2 && String(acct2.refId || "") === id) acct2.refId = keepId;
      });
      (Array.isArray(s2.contractorApplications) ? s2.contractorApplications : []).forEach((app2) => {
        if (app2 && String(app2.contractorId || "") === id) app2.contractorId = keepId;
      });
      (Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : []).forEach((w) => {
        if (!w) return;
        if (w.auction) {
          if (String(w.auction.winnerId || "") === id) w.auction.winnerId = keepId;
          (Array.isArray(w.auction.bids) ? w.auction.bids : []).forEach((b) => {
            if (b && String(b.contractorId || "") === id) b.contractorId = keepId;
          });
          if (w.auction.autoCutOptIn && typeof w.auction.autoCutOptIn === "object" && Object.prototype.hasOwnProperty.call(w.auction.autoCutOptIn, id) && keepId) {
            w.auction.autoCutOptIn[keepId] = w.auction.autoCutOptIn[id];
            delete w.auction.autoCutOptIn[id];
          }
        }
        if (String(w.crewId || "") === id) w.crewId = keepId;
        if (String(w.contractorId || "") === id) w.contractorId = keepId;
      });
      (Array.isArray(s2.roofing.reviews) ? s2.roofing.reviews : []).forEach((rev) => {
        if (rev && String(rev.contractorId || "") === id) rev.contractorId = keepId;
      });
      (Array.isArray(s2.roofing.dailyProgress) ? s2.roofing.dailyProgress : []).forEach((rec2) => {
        if (rec2 && String(rec2.contractorId || "") === id) rec2.contractorId = keepId;
      });
      (Array.isArray(s2.invoices) ? s2.invoices : []).forEach((inv) => {
        if (inv && String(inv.crewId || "") === id) inv.crewId = keepId;
      });
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Contractor saved on another phone", `Another phone saved ${drops.length === 1 ? "this contractor" : `${drops.length} of these contractors`} first. The office kept one contractor file, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  var saveContractor = (isNew) => {
    const oldId = val("ae-id");
    const id = val("ae-c-id") || oldId || nextContractorId();
    let c = contractorList().find((x) => x.id === oldId || x.id === id);
    if (!c) {
      c = {};
      contractorList().push(c);
    }
    c.id = id;
    c.name = val("ae-c-name");
    c.company = val("ae-c-company");
    c.email = val("ae-c-email");
    c.phone = val("ae-c-phone");
    c.city = val("ae-c-city");
    c.crew = n3(numVal("ae-c-crew"));
    c.rating = n3(numVal("ae-c-rating"));
    c.reviews = n3(numVal("ae-c-reviews"));
    c.jobsDone = n3(numVal("ae-c-jobs"));
    c.plan = val("ae-c-plan") || "solo";
    c.subscription = val("ae-c-subscription");
    c.seatPaidMonth = val("ae-c-seat");
    c.last4 = val("ae-c-last4");
    c.joined = val("ae-c-joined");
    recalcSeats();
    audit2(isNew ? "Admin added a contractor" : "Admin edited a contractor", id, `${c.name || "Contractor"} \xB7 ${c.company || ""} \xB7 ${c.crew} crew \xB7 ${c.seatPaidMonth || "seat unpaid"}`);
  };
  var saveSales = (isNew) => {
    const oldId = val("ae-id");
    const id = val("ae-s-id") || oldId || nextSalesId2();
    let x = salesList().find((a) => a.id === oldId || a.id === id);
    if (!x) {
      x = {};
      salesList().push(x);
    }
    const previousName = String(x.name || "");
    x.id = id;
    x.name = val("ae-s-name");
    x.email = val("ae-s-email");
    x.region = val("ae-s-region");
    x.rating = n3(numVal("ae-s-rating"));
    x.reviews = n3(numVal("ae-s-reviews"));
    x.dealsMonth = n3(numVal("ae-s-deals"));
    x.revenueMonth = n3(numVal("ae-s-revenue"));
    x.bundlesSold = n3(numVal("ae-s-bundles"));
    x.subscription = val("ae-s-subscription");
    x.last4 = val("ae-s-last4");
    x.joined = val("ae-s-joined");
    recalcSeats();
    /* Commission is matched by name, so a corrected spelling has to travel with the
       jobs, quotes and customer files or the associate's book disappears. */
    const nextName = String(x.name || "");
    if (previousName && nextName && previousName.toLowerCase() !== nextName.toLowerCase()) {
      const s3 = get();
      (s3.roofing?.workOrders || []).forEach((w) => {
        if (String(w.soldBy || "").toLowerCase() === previousName.toLowerCase()) w.soldBy = nextName;
      });
      (s3.roofing?.estimates || []).forEach((e) => {
        ["salesRep", "createdBy"].forEach((k) => {
          if (String(e[k] || "").toLowerCase() === previousName.toLowerCase()) e[k] = nextName;
        });
      });
      (s3.customers || []).forEach((c) => {
        if (String(c.salesRep || "").toLowerCase() === previousName.toLowerCase()) c.salesRep = nextName;
      });
    }
    audit2(isNew ? "Admin added a sales associate" : "Admin edited a sales associate", id, `${x.name || "Sales associate"} \xB7 ${x.region || ""}`);
  };
  /* The office keeps one customer file per email address. When another phone
     added the same customer first, the office refuses this phone's customer and
     answers with the customer it kept. This phone drops its own copy (or, when
     the refused customer was a change to a customer the office already had,
     puts the office's copy back), takes the customer the office kept, points
     the jobs, quote requests and estimates that named its own customer at the
     customer the office kept, and says so, so every phone and the office show
     one customer file. */
  var applyCustomerLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.customers = Array.isArray(s2.customers) ? s2.customers : [];
    const people = s2.customers;
    const findOne = (id) => people.findIndex((c) => c && String(c.id) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findOne(id);
      if (one && one.oldCustomer && one.oldCustomer.id) {
        if (at >= 0) people[at] = { ...one.oldCustomer };
        else people.unshift({ ...one.oldCustomer });
        return;
      }
      if (at >= 0) people.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("customers", id);
      const keep = one && one.customer;
      const keepId = keep && keep.id ? String(keep.id) : "";
      if (keep && keep.id) {
        const at2 = findOne(keepId);
        if (at2 >= 0) people[at2] = { ...keep };
        else people.unshift({ ...keep });
      }
      /* Jobs, quote requests and estimates this phone linked to its own refused
         customer point at the customer the office kept. */
      const relink = (list2) => (Array.isArray(list2) ? list2 : []).forEach((rec2) => {
        if (rec2 && String(rec2.customerId || "") === id) rec2.customerId = keepId;
      });
      relink(s2.roofing && s2.roofing.workOrders);
      relink(s2.roofing && s2.roofing.quoteRequests);
      relink(s2.roofing && s2.roofing.estimates);
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Customer saved on another phone", `Another phone saved ${drops.length === 1 ? "this customer" : `${drops.length} of these customers`} first. The office kept one customer file, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  /* The office keeps one alert per set of words, link and audience. When
     another phone raised the same notice first, the office refuses this phone's
     alert and answers with the alert it kept. This phone drops its own copy (or,
     when the refused alert was a change to an alert the office already had, puts
     the office's copy back), takes the alert the office kept, saves, draws the
     screen, and says so, so every phone and the office show one alert. */
  var applyAlertLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.alerts = Array.isArray(s2.alerts) ? s2.alerts : [];
    const list2 = s2.alerts;
    const findOne = (id) => list2.findIndex((a) => a && String(a.id) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findOne(id);
      if (one && one.oldAlert && one.oldAlert.id) {
        if (at >= 0) list2[at] = { ...one.oldAlert };
        else list2.unshift({ ...one.oldAlert });
        return;
      }
      if (at >= 0) list2.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("alerts", id);
      const keep = one && one.alert;
      if (keep && keep.id) {
        const at2 = findOne(String(keep.id));
        if (at2 >= 0) list2[at2] = { ...keep };
        else list2.unshift({ ...keep });
      }
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Alert saved on another phone", `Another phone saved ${drops.length === 1 ? "this alert" : `${drops.length} of these alerts`} first. The office kept one alert, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  var saveCustomer = (isNew) => {
    const oldId = val("ae-id");
    const id = val("ae-cu-id") || oldId || nextCustomerId2();
    let c = customerList().find((x) => x.id === oldId || x.id === id);
    if (!c) {
      c = {};
      customerList().push(c);
    }
    c.id = id;
    c.name = val("ae-cu-name");
    c.email = val("ae-cu-email");
    c.phone = val("ae-cu-phone");
    c.address = val("ae-cu-address");
    c.city = val("ae-cu-city");
    c.since = val("ae-cu-since");
    audit2(isNew ? "Admin added a customer" : "Admin edited a customer", id, `${c.name || "Customer"} \xB7 ${c.email || "no email"}`);
  };
  var saveAccount = (isNew) => {
    const oldId = val("ae-id");
    const id = val("ae-a-id") || oldId || uid("ACC");
    const list2 = s().accounts || (s().accounts = []);
    let a = list2.find((x) => x.id === oldId || x.id === id);
    if (!a) {
      a = {};
      list2.push(a);
    }
    a.id = id;
    a.name = val("ae-a-name");
    a.type = val("ae-a-type");
    a.number = val("ae-a-number");
    a.balance = n3(numVal("ae-a-balance"));
    audit2(isNew ? "Admin added an account" : "Admin edited an account", id, `${a.name || "Account"} \xB7 $${a.balance.toFixed(2)}`);
  };
  var saveBid = (isNew) => {
    const [woId, oldBidId] = String(val("ae-id") || "").split("|");
    const w = woList().find((x) => x.id === woId);
    if (!w) return toast("Job not found", "That work order no longer exists.", "warn");
    const a = auctionOf(w);
    a.bids = a.bids || [];
    const bidId = oldBidId || uid("BID");
    let b = a.bids.find((x) => x.id === bidId);
    if (!b) {
      b = { id: bidId, at: (/* @__PURE__ */ new Date()).toISOString() };
      a.bids.push(b);
    }
    b.contractorId = val("ae-b-contractor");
    b.perBundle = n3(numVal("ae-b-rate"));
    b.amount = round2(b.perBundle * Math.max(1, n3(w.bundles, 1)));
    b.status = val("ae-b-status");
    b.crew = Math.max(1, n3(numVal("ae-b-crew"), 1));
    b.feePaid = n3(numVal("ae-b-fee"));
    b.at = isoFrom(val("ae-b-at")) || b.at;
    audit2(isNew ? "Admin added an auction bid" : "Admin edited an auction bid", w.id, `${b.contractorId} \xB7 $${b.perBundle.toFixed(2)} / unit \xB7 ${b.status}`);
  };
  var handlers21 = {
    "ae-add": (kind, el) => {
      kind = el && el.dataset && el.dataset.kind || kind;
      if (kind === "wo") return workOrderModal(newWorkOrder(), true);
      if (kind === "contractor") return contractorModal({ id: nextContractorId(), name: "", company: "", city: "Calgary", crew: 4, rating: 5, plan: "solo", subscription: "active", seatPaidMonth: monthKey(), joined: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) }, true);
      if (kind === "sales") return salesModal({ id: nextSalesId2(), name: "", region: "Calgary", rating: 5, subscription: "active", joined: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) }, true);
      if (kind === "customer") return customerModal({ id: nextCustomerId2(), name: "", email: "", city: "Calgary", since: String((/* @__PURE__ */ new Date()).getFullYear()) }, true);
      if (kind === "account") return accountModal({ id: uid("ACC"), name: "", type: "chequing", balance: 0 }, true);
    },
    "ae-edit": (raw2, el) => {
      const kind = el && el.dataset && el.dataset.kind || "";
      const id = String(raw2 || "");
      if (kind === "wo") {
        const w = woList().find((x) => x.id === id);
        if (w) return workOrderModal(w);
      }
      if (kind === "bid") {
        const [woId, bidId] = String(raw2 || "").split("|");
        const w = woList().find((x) => x.id === woId);
        const b = w && (w.auction?.bids || []).find((x) => x.id === bidId);
        if (w && b) return bidModal(w, b);
      }
      if (kind === "contractor") {
        const c = contractorList().find((x) => x.id === id);
        if (c) return contractorModal(c);
      }
      if (kind === "sales") {
        const x = salesList().find((a) => a.id === id);
        if (x) return salesModal(x);
      }
      if (kind === "customer") {
        const c = customerList().find((x) => x.id === id);
        if (c) return customerModal(c);
      }
      if (kind === "account") {
        const a = (s().accounts || []).find((x) => x.id === id);
        if (a) return accountModal(a);
      }
    },
    "ae-add-bid": (woId) => {
      const w = woList().find((x) => x.id === woId);
      if (!w) return;
      const liveFee = w.auction?.bidFee != null ? w.auction.bidFee : s().roofing?.bidFee;
      return bidModal(w, { id: uid("BID"), contractorId: contractorList()[0]?.id || "", perBundle: n3(w.auction?.listedPerBundle), status: "active", crew: 4, feePaid: n3(liveFee, 8.5), at: (/* @__PURE__ */ new Date()).toISOString() }, true);
    },
    "ae-save": () => {
      const kind = val("ae-kind");
      const isNew = val("ae-new") === "1";
      if (kind === "wo") saveWorkOrder(isNew);
      else if (kind === "contractor") saveContractor(isNew);
      else if (kind === "sales") saveSales(isNew);
      else if (kind === "customer") saveCustomer(isNew);
      else if (kind === "account") saveAccount(isNew);
      else if (kind === "bid") saveBid(isNew);
      closeModal();
      toast("Saved", "The company record has been updated and audited.", "ok");
    },
    "ae-delete": (raw2, el) => {
      const kind = el && el.dataset && el.dataset.kind || "";
      const id = String(raw2 || "");
      if (!kind || !id) return;
      const labels = { wo: "work order", bid: "bid", contractor: "contractor", sales: "sales associate", customer: "customer", account: "account" };
      openModal({
        title: `Delete this ${labels[kind] || "record"}?`,
        subtitle: id,
        action: "ae-delete-confirm",
        submitLabel: "Delete permanently",
        danger: true,
        body: `${hidden("ae-delete-kind", kind)}${hidden("ae-delete-id", raw2)}
        <div class="note warn">${icon("alert")} This removes the record from the company file. It cannot be undone from this screen. ${kind === "wo" ? "Bids, daily reports and safety records attached to the job are removed too." : ""}</div>`
      });
    },
    "ae-delete-confirm": () => {
      const kind = val("ae-delete-kind");
      const raw2 = val("ae-delete-id");
      const [id, bidId] = String(raw2).split("|");
      if (kind === "wo") {
        const w = woList().find((x) => x.id === id);
        s().roofing.workOrders = woList().filter((x) => x.id !== id);
        ["dailyProgress", "safetySignoffs", "crewLog"].forEach((key) => {
          if (Array.isArray(s().roofing[key])) s().roofing[key] = s().roofing[key].filter((r) => r.woId !== id);
        });
        if (w) audit2("Admin deleted a work order", id, `${w.address || ""} \xB7 ${w.customer || ""}`);
      } else if (kind === "bid") {
        const w = woList().find((x) => x.id === id);
        if (w) {
          w.auction.bids = (w.auction.bids || []).filter((b) => b.id !== bidId);
          audit2("Admin deleted an auction bid", w.id, `${bidId}`);
        }
      } else if (kind === "contractor") {
        const c = contractorList().find((x) => x.id === id);
        s().roofing.contractors = contractorList().filter((x) => x.id !== id);
        recalcSeats();
        if (c) audit2("Admin deleted a contractor", id, `${c.name || ""} \xB7 ${c.company || ""}`);
      } else if (kind === "sales") {
        const x = salesList().find((a) => a.id === id);
        s().roofing.salesStaff = salesList().filter((a) => a.id !== id);
        recalcSeats();
        if (x) audit2("Admin deleted a sales associate", id, x.name || "");
      } else if (kind === "customer") {
        const c = customerList().find((x) => x.id === id);
        s().customers = customerList().filter((x) => x.id !== id);
        if (c) audit2("Admin deleted a customer", id, `${c.name || ""} \xB7 ${c.email || ""}`);
      } else if (kind === "account") {
        s().accounts = (s().accounts || []).filter((x) => x.id !== id);
        audit2("Admin deleted an account", id, "");
      }
      save();
      closeModal();
      toast("Deleted", "The record was removed and the deletion was audited.", "ok");
    },
    "ae-company-save": () => {
      const state2 = s();
      const reviewUrl = val("ae-owner-review").trim();
      if (reviewUrl && !/^https?:\/\/\S+$/i.test(reviewUrl)) return toast("Check the review link", "Paste the full Google review link, starting with https://", "warn");
      state2.ownerName = val("ae-owner-name");
      state2.profile = state2.profile || {};
      state2.profile.name = state2.ownerName;
      state2.profile.contactEmail = val("ae-owner-email").toLowerCase();
      state2.profile.phone = val("ae-owner-phone");
      state2.profile.address = val("ae-owner-address");
      state2.profile.city = val("ae-owner-city");
      state2.profile.gstNo = val("ae-owner-gst");
      state2.roofing = state2.roofing || {};
      state2.roofing.googleReviewUrl = reviewUrl;
      state2.profile.language = val("ae-owner-language");
      audit2("Admin edited company details", state2.ownerName || "Company", `${state2.profile.contactEmail || ""} \xB7 ${state2.profile.phone || "no phone"}`);
      toast("Company saved", "The owner and contact details are updated.", "ok");
    },
    "ae-settings-save": () => {
      const state2 = s();
      const r = state2.roofing;
      state2.store = state2.store || {};
      state2.store.funds = n3(numVal("ae-funds"));
      r.bidFee = n3(numVal("ae-bid-fee"));
      const procPct = n3(numVal("ae-procurement-pct"), procurementPct(state2) * 100);
      r.procurementPct = round2(Math.min(25, Math.max(0, procPct))) / 100;
      r.subscriptions = r.subscriptions || {};
      state2.bidFreeUntil = val("ae-bid-free") || null;
      r.feeTiers = (r.feeTiers || []).map((t, i) => ({ ...t, fee: n3(numVal(`ae-tier-${i}`), n3(t.fee)) }));
      recalcSeats();
      audit2("Admin edited money settings", "Company settings", `Funds $${state2.store.funds.toFixed(2)} \xB7 bid fee $${r.bidFee.toFixed(2)} \xB7 procurement ${Math.round(r.procurementPct * 1e3) / 10}% \xB7 seat $${n3(r.subscriptions.perSeat, typeof SUB_PER_SEAT === "number" ? SUB_PER_SEAT : 400).toFixed(2)}`);
      toast("Settings saved", `Bid fees, the ${Math.round(r.procurementPct * 1e3) / 10}% procurement fee, free-bid window and company funds are updated.`, "ok");
    },
    "ae-edit-record": (raw2, el) => {
      const path = el && el.dataset && el.dataset.path || "";
      const list2 = readPath(path);
      const id = el && el.dataset && el.dataset.id || raw2 || "";
      if (!path || !Array.isArray(list2)) return;
      const record = list2.find((x) => String(x.id) === String(id)) || list2.find((x) => !x.id && listLabel(x) === id);
      if (record) recordModal(path, record);
    },
    "ae-add-record": (raw2, el) => {
      const path = el && el.dataset && el.dataset.path || "";
      const prefix = el && el.dataset && el.dataset.prefix || "REC";
      if (!path || !Array.isArray(readPath(path))) return;
      recordModal(path, { id: uid(prefix) }, true);
    },
    "ae-edit-object": (raw2, el) => {
      const path = el && el.dataset && el.dataset.path || "";
      if (path) objectModal(path);
    },
    "ae-save-record": () => {
      const path = val("ae-record-path");
      const list2 = readPath(path);
      if (!path || !Array.isArray(list2)) return toast("Collection not found", path, "warn");
      let record;
      try {
        record = JSON.parse(val("ae-record-json"));
      } catch (err) {
        return toast("Invalid JSON", String(err.message || err), "warn");
      }
      if (!record || typeof record !== "object" || Array.isArray(record)) return toast("Record must be an object", "Use an object with fields.", "warn");
      const oldId = val("ae-record-id");
      const id = record.id || oldId || uid("REC");
      record.id = id;
      const at = list2.findIndex((x) => String(x.id) === String(oldId || id));
      if (at >= 0) list2[at] = record;
      else list2.push(record);
      audit2("Admin saved a record", `${path} \xB7 ${id}`, listLabel(record));
      closeModal();
      toast("Record saved", `${path} \xB7 ${id}`, "ok");
    },
    "ae-browse": (raw2, el) => {
      const path = el && el.dataset && el.dataset.path || "";
      const list2 = readPath(path);
      if (!path || !Array.isArray(list2)) return toast("Collection not found", path, "warn");
      openModal({
        title: path.split(".").pop(),
        subtitle: `${list2.length} record${list2.length === 1 ? "" : "s"} \xB7 ${path}`,
        body: `<div class="btn-row mb12"><button type="button" class="btn subtle sm" data-action="ae-add-record" data-path="${esc(path)}" data-prefix="REC">${icon("plus")}Add record</button></div>
        ${list2.length ? list2.map((r) => `<div class="between" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${esc(listLabel(r))}</b><div class="tiny dim">${esc(r.id || "")}</div></span><button type="button" class="btn xs subtle" data-action="ae-edit-record" data-path="${esc(path)}" data-id="${esc(r.id || "")}">Edit JSON</button></div>`).join("") : '<p class="muted">No records in this collection.</p>'}`
      });
    },
    "ae-save-object": () => {
      const path = val("ae-object-path");
      let value;
      try {
        value = JSON.parse(val("ae-object-json"));
      } catch (err) {
        return toast("Invalid JSON", String(err.message || err), "warn");
      }
      const parts = path.split(".");
      let target = s();
      for (let i = 0; i < parts.length - 1; i += 1) {
        target[parts[i]] = target[parts[i]] || {};
        target = target[parts[i]];
      }
      target[parts[parts.length - 1]] = value;
      audit2("Admin replaced a settings object", path, "Saved through the advanced object editor");
      closeModal();
      toast("Object saved", path, "ok");
    },
    "ae-raw-save": () => {
      let next;
      try {
        next = JSON.parse(val("ae-raw"));
      } catch (err) {
        return toast("Invalid JSON", String(err.message || err), "warn");
      }
      if (!next || typeof next !== "object" || Array.isArray(next) || !next.roofing) return toast("Not a company file", "The document must be the full state object with a roofing section.", "warn");
      const current = s();
      const keep = {
        auth: current.auth,
        remote: current.remote,
        ownerEmail: current.ownerEmail,
        ownerName: current.ownerName,
        staffSession: current.staffSession,
        staffContractorId: current.staffContractorId,
        customerSession: current.customerSession,
        adminView: current.adminView,
        adminReturn: current.adminReturn
      };
      Object.keys(current).forEach((key) => {
        delete current[key];
      });
      Object.assign(current, next, keep);
      save();
      addAudit({ action: "Admin replaced the company file", subject: "Whole workspace", outcome: "Saved through the raw JSON editor" });
      toast("Company file saved", "The full state was validated and written.", "ok");
    }
  };

