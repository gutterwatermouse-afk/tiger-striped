  // files/js/sales-crm.js
  var clean = (v) => String(v == null ? "" : v).trim();
  var lower = (v) => clean(v).toLowerCase();
  var norm = (v) => lower(v).replace(/[^a-z0-9]/g, "");
  var slug = (v) => lower(v).replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "") || "associate";
  var roster = () => (get().roofing?.salesStaff || []).filter((a) => a && a.id);
  var hash2 = (text) => String(text || "").split("").reduce((n4, ch) => n4 * 31 + ch.charCodeAt(0) >>> 0, 7);
  var salesEmailFor = (a) => clean(a?.email) || `${slug(a?.name || "associate")}@tigerstriped.ca`;
  var salesPhoneFor = (a) => {
    const known = clean(a?.phone);
    if (known) return known;
    const nums = String(a?.id || "").replace(/\D/g, "");
    const n4 = 1200 + (Number(nums) || hash2(a?.name)) % 7800;
    return `(403) 555-${String(n4).padStart(4, "0")}`;
  };
  var findCustomer = ({ email, address }) => {
    const list2 = get().customers || [];
    const mail = lower(email);
    const addr = norm(address);
    const byMail = mail ? list2.find((c) => lower(c.email) === mail) : null;
    if (byMail) return byMail;
    const byAddress = addr ? list2.find((c) => norm(c.address) === addr) : null;
    return byAddress || null;
  };
  var nextCustomerId = () => {
    const list2 = get().customers || [];
    return `CUST-${nextNumber("customer", { floor: 1e3, taken: (n4) => list2.some((c) => String(c.id) === `CUST-${n4}`) })}`;
  };
  var cityFromAddress = (address, fallback = "Calgary") => {
    const text = lower(address);
    const match = ["Calgary", "Edmonton", "Red Deer", "Lethbridge", "Airdrie", "Cochrane", "Okotoks", "Spruce Grove", "St. Albert", "Grande Prairie", "Medicine Hat", "Brooks", "Camrose", "Whitecourt", "Stettler", "Sylvan Lake", "Fort McMurray"].find((city) => text.includes(lower(city)));
    return match || fallback;
  };
  var ensureCustomerBook = () => {
    const s2 = get();
    if (!Array.isArray(s2.customers)) s2.customers = [];
    s2.roofing = s2.roofing || {};
    s2.roofing.quoteRequests = Array.isArray(s2.roofing.quoteRequests) ? s2.roofing.quoteRequests : [];
    s2.roofing.workOrders = Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : [];
    let changed = false;
    roster().forEach((a, i) => {
      if (!a.email) {
        a.email = `${slug(a.name)}@tigerstriped.ca`;
        changed = true;
      }
      if (!a.phone) {
        a.phone = `(403) 555-${String(1200 + i * 137 % 7800).padStart(4, "0")}`;
        changed = true;
      }
    });
    const makeCustomer = (name, address, city, email, phone, source) => {
      const c = {
        id: nextCustomerId(),
        name: clean(name) || "Homeowner",
        email: clean(email),
        phone: clean(phone),
        address: clean(address),
        city: clean(city) || cityFromAddress(address),
        since: String((/* @__PURE__ */ new Date()).getFullYear()),
        source
      };
      s2.customers.push(c);
      changed = true;
      return c;
    };
    const assign = (c, preferredName = "") => {
      let a = c.salesId ? salesById(c.salesId) : null;
      if (!a && preferredName) a = roster().find((x) => lower(x.name) === lower(preferredName));
      if (!a) {
        const list2 = roster();
        const mail = lower(s2.auth?.email || s2.profile?.email || s2.staffSession);
        const mine = s2.role === "sales" ? list2.find((x) => x.id === s2.staffContractorId) || list2.find((x) => mail && lower(x.email) === mail) || list2.find((x) => lower(x.name) === lower(s2.profile?.name)) || list2[0] : null;
        a = mine || (list2.length ? list2[hash2(c.id) % list2.length] : null);
      }
      if (!a) return null;
      if (c.salesId !== a.id) {
        c.salesId = a.id;
        changed = true;
      }
      if (!c.salesEmail) {
        c.salesEmail = salesEmailFor(a);
        changed = true;
      }
      return a;
    };
    s2.roofing.quoteRequests.forEach((q) => {
      /* A guest has not made an account yet; the quote request itself is the
         record. It becomes a customer only when the guest creates an account. */
      if (q.guest) return;
      let c = findCustomer(q);
      if (!c) c = makeCustomer(q.name, q.address, q.city, q.email, q.phone, q.source || "Quote request");
      if (!q.customerId) {
        q.customerId = c.id;
        changed = true;
      }
      if (!c.salesId && q.salesId && salesById(q.salesId)) {
        c.salesId = q.salesId;
        c.salesEmail = q.salesEmail || salesEmailFor(salesById(q.salesId));
        changed = true;
      }
      assign(c);
      if (!q.salesId && c.salesId) {
        q.salesId = c.salesId;
        q.salesEmail = c.salesEmail;
        changed = true;
      }
    });
    s2.roofing.workOrders.forEach((w) => {
      if (!w) return;
      let c = findCustomer({ email: w.customerEmail, name: w.customer, address: w.address });
      if (!c) c = makeCustomer(w.customer, w.address, w.city, w.customerEmail, w.customerPhone, "Work order");
      if (!w.customerId) {
        w.customerId = c.id;
        changed = true;
      }
      assign(c, w.soldBy || w.createdBy);
      if (!w.salesId && c.salesId) {
        w.salesId = c.salesId;
        changed = true;
      }
    });
    s2.customers.forEach((c) => assign(c));
    if (changed) save();
    return s2.customers;
  };
  var customerByAny = (id) => {
    ensureCustomerBook();
    const key = lower(id);
    return (get().customers || []).find((c) => lower(c.id) === key) || (get().customers || []).find((c) => lower(c.email) === key) || null;
  };
  var customersForSales = (associate) => {
    ensureCustomerBook();
    const list2 = get().customers || [];
    if (!associate) return list2.slice();
    const id = associate.id;
    const email = lower(associate.email);
    return list2.filter((c) => c.salesId === id || email && lower(c.salesEmail) === email);
  };
  var customerSales = (c) => {
    if (!c) return null;
    const found = c.salesId ? salesById(c.salesId) : null;
    if (found) return found;
    const list2 = roster();
    return list2.length ? list2[hash2(c.id) % list2.length] : null;
  };
  var salesContact = (a) => a ? {
    name: a.name,
    email: salesEmailFor(a),
    phone: salesPhoneFor(a),
    region: a.region || "Alberta",
    id: a.id
  } : null;
  var customerQuotes = (c) => {
    if (!c) return [];
    const mail = lower(c.email);
    const addr = norm(c.address);
    return (get().roofing?.quoteRequests || []).filter((q) => c.id && q.customerId === c.id || mail && lower(q.email) === mail || addr && norm(q.address) === addr);
  };
  var customerOrders = (c) => {
    if (!c) return [];
    const mail = lower(c.email);
    const addr = norm(c.address);
    return (get().roofing?.workOrders || []).filter((w) => c.id && w.customerId === c.id || mail && lower(w.customerEmail) === mail || addr && norm(w.address) === addr);
  };
  var customerInvoices = (c) => {
    const ids = new Set(customerOrders(c).map((w) => w.id));
    return (get().invoices || []).filter((inv) => ids.has(inv.woId));
  };
  /* Tool delivery requests that belong to this customer, matched on the
     customer record id, the email on the request or the name signed on it. */
  var customerDeliveries = (c) => {
    if (!c) return [];
    const mail = lower(c.email);
    const name = lower(c.name);
    const list2 = (get().toolDelivery?.requests || []).filter((r) => {
      if (!r) return false;
      if (c.id && r.customerId === c.id) return true;
      if (mail && [r.contactEmail, r.email, r.requestedByEmail].some((x) => lower(x) === mail)) return true;
      return Boolean(name) && (lower(r.party) === name || lower(r.requestedByName) === name);
    });
    return list2.slice().sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  };
  /* One line for a tool delivery request: the km the customer typed and the km
     Tiger Striped accepts or changed it to. */
  var deliveryKmLine = (r) => {
    const typed = Number(r.kmRequested ?? r.distanceKm ?? 0);
    const current = Number(r.distanceKm ?? 0);
    if (r.kmStatus === "pending") return `Customer typed ${typed.toFixed(1)} km · waiting for Tiger Striped to confirm`;
    if (r.kmChanged) return `Customer typed ${typed.toFixed(1)} km · changed to ${current.toFixed(1)} km${r.kmApprovedBy ? ` by ${r.kmApprovedBy}` : ""}`;
    return `${current.toFixed(1)} km confirmed${r.kmApprovedBy ? ` by ${r.kmApprovedBy}` : ""}`;
  };
  var stageForCustomer = (c) => {
    const orders = customerOrders(c);
    const quotes2 = customerQuotes(c);
    if (orders.some((w) => w.status === "completed")) return { label: "Completed", tone: "ok" };
    if (orders.some((w) => w.status === "awarded" || w.status === "progress")) return { label: "Work in progress", tone: "tiger" };
    if (orders.some((w) => auctionOpen(w.auction))) return { label: "In auction", tone: "viking" };
    if (orders.length) return { label: "Auction prep", tone: "warn" };
    if (quotes2.length) return { label: "Quote stage", tone: "muted" };
    return { label: "New lead", tone: "muted" };
  };
  var pushEvent = (rows, at, type, label, detail2, tone = "muted", icon2 = "file") => {
    if (!at) return;
    const date = new Date(at);
    if (Number.isNaN(date.getTime())) return;
    rows.push({ at: date.toISOString(), type, label: clean(label), detail: clean(detail2), tone, icon: icon2 });
  };
  var customerEvents = (c) => {
    if (!c) return [];
    const s2 = get();
    const rows = [];
    const orders = customerOrders(c);
    const woIds = orders.map((w) => w.id);
    const quotes2 = customerQuotes(c);
    quotes2.forEach((q) => {
      pushEvent(rows, q.at, "quote", `Quote requested \u2014 ${q.trade || "Roofing"}`, `${q.status || "New"} \xB7 ${q.description || q.address || ""}`, q.status === "New" ? "warn" : "viking", "inbox");
    });
    orders.forEach((w) => {
      const unit = tradeOf(w.trade || "roofing").unitMany || "units";
      pushEvent(rows, w.createdAt, "job", `Work order opened \u2014 ${w.id}`, `${w.address}, ${w.city} \xB7 ${w.trade || "roofing"} \xB7 ${numFmt(w.bundles || 0)} ${unit}`, "viking", "hammer");
      if (w.auction?.postedAt) pushEvent(rows, w.auction.postedAt, "auction", "Posted to the contractor auction", `${w.id} \xB7 ${w.auction.bids?.length || 0} bid${w.auction.bids?.length === 1 ? "" : "s"} received`, "tiger", "gavel");
      const winner = w.auction?.winnerId ? contractorById(w.auction.winnerId) : null;
      if (w.auction?.awardedAt) pushEvent(rows, w.auction.awardedAt, "award", `Crew assigned \u2014 ${winner?.company || winner?.name || "winning crew"}`, `${w.id} \xB7 ${winner?.contact || winner?.name || "foreman"}${winner?.crew ? ` \xB7 ${winner.crew} workers` : ""}`, "ok", "user");
      (s2.roofing?.dailyProgress || []).filter((r) => r.woId === w.id).forEach((r) => {
        pushEvent(rows, r.at, "progress", `Progress update \u2014 ${r.pct}% complete`, `${w.id} \xB7 ${r.note || "Crew report filed"}${r.photos?.length ? ` \xB7 ${r.photos.length} photo${r.photos.length === 1 ? "" : "s"}` : ""}`, "tiger", "camera");
      });
      (s2.roofing?.safetySignoffs || []).filter((x) => x.woId === w.id).forEach((x) => {
        pushEvent(rows, x.at, "safety", `Safety sign-off \u2014 ${x.name}`, `${w.id} \xB7 ${(x.docs || []).join(" + ") || "site safety plan"}`, "ok", "shield");
      });
      if (w.completedAt || w.reportedAt) pushEvent(rows, w.completedAt || w.reportedAt, "complete", `Job completed \u2014 ${w.id}`, `${w.address}${w.completedBy ? ` \xB7 signed off by ${w.completedBy}` : ""}`, "ok", "check");
      (get().invoices || []).filter((inv) => inv.woId === w.id).forEach((inv) => {
        const invStatus = inv.status === "paid" ? "paid" : inv.status === "escrow" ? "paid into escrow" : inv.status === "void" ? "void" : "awaiting payment";
        const invMeta = invStatus === "paid into escrow" || invStatus === "void" ? invStatus : `${invStatus} \xB7 due ${fmtDate(inv.due)}`;
        pushEvent(rows, inv.issued, "invoice", `Invoice issued \u2014 ${inv.id}`, `${w.id} \xB7 ${invMeta}`, ["paid", "escrow"].includes(inv.status) ? "ok" : inv.status === "void" ? "muted" : "warn", "bill");
        if (inv.paidAt) pushEvent(rows, inv.paidAt, "payment", `Payment received \u2014 ${inv.id}`, `${w.id} \xB7 ${inv.method || "customer payment"}`, "ok", "wallet");
      });
    });
    emailsForCustomer(woIds).forEach((m) => {
      pushEvent(rows, m.at, "email", `Email sent \u2014 ${m.subject || "customer update"}`, `to ${m.to || c.email}${m.stepLabel ? ` \xB7 ${m.stepLabel}` : ""}`, "violet", "mail");
    });
    (s2.salesDesk?.calls || []).filter((call) => c.name && lower(call.contact) === lower(c.name) || c.phone && clean(call.phone).replace(/\D/g, "") === clean(c.phone).replace(/\D/g, "")).forEach((call) => {
      pushEvent(rows, call.at, "call", `Sales call \u2014 ${call.outcome || "logged"}`, `${call.direction || "Call"} \xB7 ${call.topic || ""}${call.notes ? ` \xB7 ${call.notes}` : ""}`, "muted", "phone");
    });
    customerDeliveries(c).forEach((r) => {
      const pending = r.kmStatus === "pending";
      pushEvent(rows, r.at, "delivery", `Tool delivery \u2014 ${r.id}`, `${r.tools || "Tools"} \xB7 ${r.pickupAddress || ""} \u2192 ${r.dropoffAddress || ""} \xB7 ${deliveryKmLine(r)}`, pending ? "warn" : r.kmChanged ? "tiger" : "ok", "truck");
    });
    const thread = (s2.salesChats || {})[String(c.id)] || null;
    (thread?.messages || []).forEach((m) => {
      const channel = m.channel || "Messenger";
      pushEvent(rows, m.at, "message", `${channel} ${m.from === "sales" ? "sent" : "received"} \u2014 ${m.from === "sales" ? c.name : m.author || c.name}`, m.body, m.from === "sales" ? "tiger" : "viking", channel === "Email" ? "mail" : channel === "Text message" ? "send" : "chat");
    });
    return rows.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 120);
  };
  var customerLatest = (c) => customerEvents(c)[0] || null;
  var ensureChats = () => {
    const s2 = get();
    if (!s2.salesChats || typeof s2.salesChats !== "object") s2.salesChats = {};
    return s2.salesChats;
  };
  var threadForCustomer = (c) => {
    if (!c) return null;
    const chats = ensureChats();
    const key = String(c.id || c.email);
    if (!chats[key]) {
      const at = (/* @__PURE__ */ new Date()).toISOString();
      chats[key] = {
        id: uid("CCHAT"),
        customerId: c.id,
        customerEmail: c.email || "",
        salesId: c.salesId || "",
        createdAt: at,
        updatedAt: at,
        messages: []
      };
      save();
    }
    const t = chats[key];
    t.customerEmail = c.email || t.customerEmail;
    t.salesId = c.salesId || t.salesId;
    return t;
  };
  var sendCustomerThreadMessage = (c, side, body, { notify = true, channel = "Messenger" } = {}) => {
    const text = clean(body);
    if (!c) return { ok: false, error: "Customer not found." };
    if (side !== "sales" && side !== "customer") return { ok: false, error: "Choose who is sending." };
    if (!text) return { ok: false, error: "Write a message first." };
    if (text.length > 2e3) return { ok: false, error: "Keep the message under 2,000 characters." };
    const a = customerSales(c);
    const thread = threadForCustomer(c);
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const author = side === "sales" ? a?.name || "Tiger Striped sales" : c.name || "Customer";
    thread.messages.push({ id: uid("CM"), from: side, at, body: text, author, channel: clean(channel) || "Messenger" });
    thread.updatedAt = at;
    addAudit({
      actor: author,
      action: side === "sales" ? "sales-customer-message-sent" : "customer-sales-message-sent",
      subject: `${c.id} \xB7 ${c.name}`,
      outcome: text.slice(0, 90)
    });
    if (side === "sales" && notify) {
      if (c.email) addAlert({
        tone: "info",
        title: `New message from ${a?.name || "your Tiger Striped partner"}`,
        body: `${c.name} \xB7 ${text.length > 130 ? `${text.slice(0, 127)}\u2026` : text}`,
        icon: "chat",
        link: "#/customer-sales",
        roles: ["customer"],
        customerEmail: c.email,
        kind: "sales-message"
      });
    } else if (side === "customer" && a) {
      addAlert({
        tone: "info",
        title: `New message from ${c.name}`,
        body: `${c.address || c.city || "Customer"} \xB7 ${text.length > 130 ? `${text.slice(0, 127)}\u2026` : text}`,
        icon: "chat",
        link: `#/sales-customer/${c.id}`,
        roles: ["sales"],
        salesId: a.id,
        salesEmail: salesEmailFor(a),
        kind: "sales-message"
      });
    }
    save();
    return { ok: true, thread, message: thread.messages[thread.messages.length - 1] };
  };
  var messageCount = (c) => (threadForCustomer(c)?.messages || []).length;

