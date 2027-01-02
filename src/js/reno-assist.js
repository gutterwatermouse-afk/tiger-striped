  // files/js/reno-assist.js
  /* Reno, the AI helper at the bottom right. Ask by typing or talking; general
     questions can search the live web through Atlas and show their sources, and
     the office can ask Reno to add or change customers, jobs and job notes.
     Record changes are planned on the server, checked here, then saved with the
     normal save, audit trail and cloud sync. Nothing is deleted. */

  var renoAssistOpen = false;
  var renoAssistBusy = false;
  var renoAssistListening = false;
  var renoAssistRec = null;
  var renoAssistSeq = 0;
  var renoAssistMessages = [];
  var renoAssistLastUndo = null;
  var renoAssistWebOn = (() => {
    try {
      if (typeof localStorage !== "undefined" && localStorage.getItem("tsf-reno-assist-web") === "0") return false;
    } catch (err) {}
    return true;
  })();

  function raStr(v, n) {
    return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, n || 160);
  }
  function raBlock(v, n) {
    return String(v == null ? "" : v)
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .filter(Boolean)
      .join("\n")
      .slice(0, n || 2000);
  }
  function raNorm(v) {
    return String(v || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  }
  function raEmailOk(value) {
    const v = String(value || "").trim();
    return !v || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  }
  function raCity(value, fallback) {
    const list = typeof CITY_LIST !== "undefined" && Array.isArray(CITY_LIST) ? CITY_LIST : ["Calgary"];
    const hit = list.find((city) => String(city).toLowerCase() === String(value || "").trim().toLowerCase());
    if (hit) return hit;
    const back = list.find((city) => String(city).toLowerCase() === String(fallback || "").trim().toLowerCase());
    return back || "Calgary";
  }
  function raSafeUrl(value) {
    const raw = String(value || "").trim();
    return /^https?:\/\//i.test(raw) ? raw : "";
  }
  function renoAssistRole() {
    try {
      const s = get();
      const viewed = s && s.adminView && s.adminView.role;
      return String(viewed || (s && s.role) || "worker").toLowerCase();
    } catch (err) {
      return "worker";
    }
  }
  function renoAssistOffice() {
    return ["admin", "sales"].includes(renoAssistRole());
  }
  function renoAssistRoute() {
    try {
      if (typeof parseHash === "function") return parseHash().route || "";
    } catch (err) {}
    return "";
  }
  function renoAssistWebSave() {
    try {
      localStorage.setItem("tsf-reno-assist-web", renoAssistWebOn ? "1" : "0");
    } catch (err) {}
    if (typeof accountDataPut === "function") accountDataPut("reno.assistWeb", Boolean(renoAssistWebOn));
  }

  function renoAssistHistoryPairs() {
    const pairs = [];
    let lastUser = "";
    renoAssistMessages.forEach((m) => {
      if (m.who === "user") lastUser = m.text || "";
      else if (m.who === "reno" && lastUser) {
        pairs.push({ q: lastUser, a: String(m.text || "").slice(0, 400) });
        lastUser = "";
      }
    });
    return pairs.slice(-4);
  }

  function renoAssistIsEdit(text) {
    const q = String(text || "").trim().toLowerCase();
    if (!q) return false;
    if (/^(how|where|what|why|when|who|which|search|look up|google|tell me|explain|show me|find|list)\b/.test(q) && !/^can you (?:please )?(?:add|create|make|update|change|edit|set|rename|move|save|put|write|append|register)\b/.test(q)) return false;
    if (/\b(search the web|search online|on the internet|google|web search)\b/.test(q)) return false;
    if (!/\b(add|create|make|new|update|change|edit|set|rename|move|save|put|write|append|register|note)\b/.test(q)) return false;
    return /\b(customer|client|homeowner|job|work order|workorder|scope|address|estimate|title|phone|email|postal|city|note|notes|record|file|wo-\d+)\b/.test(q);
  }

  function renoAssistIsAppQ(text) {
    const q = String(text || "").toLowerCase();
    if (!q) return false;
    if (/\bwo-\d{3,}\b/i.test(q)) return true;
    if (/\b(tiger striped|tradesbook|this app|the app|my (?:account|profile|settings|jobs?|customers?|work orders?|invoices?|schedule|payroll|books?|money|dashboard|today|day|reports?|tickets?|alerts?|notifications?|messages?|leads?|quotes?|estimates?|bids?|auctions?|crew|partners?))\b/i.test(q)) return true;
    if (/\b(where is|where do i|how do i|how can i|what does the|what is on|show me the|open the|go to the|find the|find my|list the|list my|navigate to)\b/i.test(q) && /\b(page|screen|tab|button|link|report|invoice|job|customer|order|book|dashboard|today|money|payroll|schedule|estimate|auction|bid|ticket|alert)\b/i.test(q)) return true;
    if (/\b(jobs?|work orders?|customers?|invoices?|estimates?|quotes?|bids?|auctions?|payroll|payments?|tickets?|alerts?)\b/i.test(q) && /\b(what|which|who|show|list|any|how many|open|active|outstanding|new|today|this week|status)\b/i.test(q)) return true;
    if (/\b(outstanding|overdue|unpaid|revenue|profit|total balance|account balance)\b/i.test(q)) return true;
    return false;
  }

  function renoAssistShouldUseWeb(text) {
    const q = String(text || "");
    if (renoAssistIsAppQ(q)) return false;
    if (/\b(search the web|search online|on the internet|google|web search|latest news|current news|weather|who is|what is the|tell me about|explain|how does|why does|history of|price of|cost of)\b/i.test(q)) return true;
    return renoAssistWebOn;
  }

  function raFriendlyError(res, data) {
    if (res && res.status === 401) return "Sign in to ask Reno. Your session may have ended.";
    if (res && res.status === 429) return "Reno is busy right now. Wait a moment and ask again.";
    if (data && data.error) return String(data.error);
    return res && res.status === 403 ? "Your account cannot do that." : "Reno could not finish that request.";
  }

  async function renoAssistFetchJson(url, payload, timeoutMs) {
    if (typeof fetch !== "function") throw new Error("This browser cannot reach Reno.");
    const stop = typeof AbortController === "function" ? new AbortController() : null;
    const timer = stop ? setTimeout(() => stop.abort(), timeoutMs || 30000) : null;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: stop ? stop.signal : undefined,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error(raFriendlyError(res, data));
      return data;
    } catch (err) {
      if (err && err.name === "AbortError") throw new Error("Reno took too long. Try a shorter question or ask again.");
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function renoAssistRenoAnswer(text) {
    const s = get();
    const payload = {
      question: text,
      bot: "reno",
      role: renoAssistRole(),
      route: renoAssistRoute(),
      deep: false,
      matched: false,
      stream: false,
      history: renoAssistHistoryPairs(),
      pages: typeof askPageContext === "function" ? askPageContext(text) : [{ key: "today", label: "Today", path: "Today", what: "The first screen of the day." }],
      screen: typeof askScreenText === "function" ? askScreenText() : "",
      books: "",
      records: "",
    };
    if (renoAssistOffice()) {
      try {
        if (typeof askBooksText === "function") payload.books = askBooksText();
        if (typeof askRecordsText === "function") payload.records = askRecordsText(text);
      } catch (err) {}
    }
    const data = await renoAssistFetchJson("./api/reno", payload, 34000);
    return { who: "reno", path: "Reno · app help", text: String(data.answer || "No answer came back.") };
  }

  async function renoAssistWebAnswer(text) {
    const payload = {
      question: text,
      mode: "research",
      role: renoAssistRole(),
      route: renoAssistRoute(),
      deep: true,
      assistants: ["web", "memory"],
      memory: [],
      history: renoAssistHistoryPairs(),
    };
    const data = await renoAssistFetchJson("./api/atlas", payload, 52000);
    return {
      who: "reno",
      path: "Reno · deep web search",
      text: String(data.answer || "Here is what I found in the live web sources."),
      sources: Array.isArray(data.sources) ? data.sources.slice(0, 8) : [],
    };
  }

  function renoAssistWorkspace() {
    const s = get();
    const customers = (Array.isArray(s.customers) ? s.customers : []).slice(0, 250).map((c) => ({
      id: c.id || "",
      name: c.name || "",
      email: c.email || "",
      phone: c.phone || "",
      address: c.address || "",
      city: c.city || "",
    }));
    const list = s.roofing && Array.isArray(s.roofing.workOrders) ? s.roofing.workOrders : [];
    const workOrders = list.slice(0, 260).map((w) => ({
      id: w.id || "",
      customer: w.customer || "",
      address: w.address || "",
      city: w.city || "",
      status: w.status || "",
      title: w.title || "",
    }));
    return { customers, workOrders };
  }

  async function renoAssistAction(text) {
    if (!renoAssistOffice()) {
      return {
        who: "reno",
        path: "Reno · records",
        text: "Only an office account (admin or sales) can add or change records in Tiger Striped. I can still answer questions for you.",
      };
    }
    const payload = {
      question: text,
      route: renoAssistRoute(),
      history: renoAssistHistoryPairs(),
      workspace: renoAssistWorkspace(),
    };
    const data = await renoAssistFetchJson("./api/reno-action", payload, 36000);
    if (!data.action) {
      return { who: "reno", path: "Reno · records", text: String(data.answer || "Tell me what you would like to change.") };
    }
    const applied = renoAssistApply(data.action);
    if (!applied.ok) {
      return { who: "reno", path: "Reno · records", text: applied.message };
    }
    renoAssistLastUndo = applied.undo || null;
    return {
      who: "reno",
      path: "Reno · records",
      text: applied.message,
      done: applied.done || "Saved to the workspace and audit trail.",
      link: applied.link || "",
      linkLabel: applied.linkLabel || "",
      undo: applied.undo || null,
    };
  }

  function raFail(message) {
    return { ok: false, message };
  }
  function raCustomerList() {
    const s = get();
    s.customers = Array.isArray(s.customers) ? s.customers : [];
    return s.customers;
  }
  function raWoList() {
    const s = get();
    s.roofing = s.roofing || {};
    s.roofing.workOrders = Array.isArray(s.roofing.workOrders) ? s.roofing.workOrders : [];
    return s.roofing.workOrders;
  }
  function raFindCustomer(query, id) {
    const list = raCustomerList();
    if (id) {
      const hit = list.find((c) => String(c.id || "").toLowerCase() === String(id).toLowerCase());
      return hit ? { hit } : { hit: null, missingId: id };
    }
    const q = String(query || "").trim().toLowerCase();
    if (!q) return { hit: null };
    const exact = list.filter((c) => String(c.name || "").toLowerCase() === q || String(c.email || "").toLowerCase() === q);
    if (exact.length === 1) return { hit: exact[0] };
    if (exact.length > 1) return { hits: exact };
    const nq = raNorm(q);
    if (nq.length >= 3) {
      const part = list.filter((c) => raNorm(c.name).includes(nq) || raNorm(c.email).includes(nq) || raNorm(c.phone).includes(nq) || raNorm(c.address).includes(nq));
      if (part.length === 1) return { hit: part[0] };
      if (part.length > 1) return { hits: part };
    }
    return { hit: null };
  }
  function raFindWo(query, id) {
    const list = raWoList();
    if (id) {
      const idq = String(id).trim().toUpperCase();
      const hit = list.find((w) => {
        const wid = String(w.id || "").toUpperCase();
        return wid === idq || wid === `WO-${idq}`;
      });
      return hit ? { hit } : { hit: null, missingId: id };
    }
    const q = String(query || "").trim().toLowerCase();
    if (!q) return { hit: null };
    const nums = q.match(/^(?:wo[-\s]?)?(\d{2,})$/);
    if (nums) {
      const hit = list.find((w) => String(w.id || "").toLowerCase() === `wo-${nums[1]}`);
      if (hit) return { hit };
    }
    const exact = list.filter((w) => String(w.id || "").toLowerCase() === q || String(w.customer || "").toLowerCase() === q || String(w.address || "").toLowerCase() === q);
    if (exact.length >= 1) return { hit: exact[0] };
    const nq = raNorm(q);
    if (nq.length >= 3) {
      const part = list.filter((w) => raNorm(w.id).includes(nq) || raNorm(w.customer).includes(nq) || raNorm(w.address).includes(nq) || raNorm(w.title).includes(nq));
      if (part.length === 1) return { hit: part[0] };
      if (part.length > 1) return { hits: part };
    }
    return { hit: null };
  }
  function raAmbiguous(kind, query, hits) {
    const names = (hits || []).slice(0, 5).map((row) => `${row.id} (${row.name || row.customer || "record"}${row.address ? `, ${row.address}` : ""})`).join("; ");
    return `${kind === "customer" ? "customers" : "jobs"} match "${raStr(query, 60)}": ${names}. Please give the ${kind === "customer" ? "customer id" : "job number"}.`;
  }
  function raLinkedJobs(customer) {
    const name = String(customer.name || "").toLowerCase();
    const email = String(customer.email || "").toLowerCase();
    return raWoList().filter((w) => (email && String(w.customerEmail || "").toLowerCase() === email) || (name && String(w.customer || "").toLowerCase() === name));
  }
  function raAudit(action, subject, outcome) {
    if (typeof addAudit === "function") addAudit({ action, subject, outcome });
  }
  function raRefresh(title, detail) {
    try {
      if (typeof save === "function") save();
    } catch (err) {}
    try {
      if (typeof render === "function") render();
    } catch (err) {}
    try {
      renoAssistReseat();
    } catch (err) {}
    if (typeof toast === "function") {
      try {
        toast(title, detail, "ok");
      } catch (err) {}
    }
  }

  function raApplyCustomerChanges(customer, rawChanges, auditAction) {
    const allowed = ["name", "email", "phone", "address", "city", "postal", "notes"];
    const changes = {};
    Object.keys(rawChanges || {}).forEach((key) => {
      if (!allowed.includes(key)) return;
      if (key === "name") {
        const v = raStr(rawChanges[key], 100);
        if (v) changes.name = v;
      } else if (key === "email") {
        const v = raStr(rawChanges[key], 120);
        if (v) {
          if (!raEmailOk(v)) changes._badEmail = v;
          else changes.email = v;
        }
      } else if (key === "city") {
        const v = raStr(rawChanges[key], 60);
        if (v) changes.city = raCity(v, customer.city || "Calgary");
      } else if (key === "phone") {
        const v = raStr(rawChanges[key], 40);
        if (v) changes.phone = v;
      } else if (key === "address") {
        const v = raStr(rawChanges[key], 160);
        if (v) changes.address = v;
      } else if (key === "postal") {
        const v = raStr(rawChanges[key], 20);
        if (v) changes.postal = v;
      } else if (key === "notes") {
        const v = raBlock(rawChanges[key], 1400);
        if (v) changes.notes = v;
      }
    });
    if (changes._badEmail) return raFail(`"${raStr(changes._badEmail, 80)}" does not look like a valid email address, so I did not change the customer.`);
    delete changes._badEmail;
    if (!Object.keys(changes).length) return raFail("Tell me what should change on that customer.");
    const linked = raLinkedJobs(customer);
    const jobMap = { name: "customer", email: "customerEmail", phone: "customerPhone", address: "address", city: "city", postal: "postal" };
    const jobBefore = [];
    const before = {};
    Object.keys(changes).forEach((key) => {
      before[key] = customer[key] == null ? "" : customer[key];
    });
    linked.forEach((w) => {
      const snap = { id: w.id, fields: {} };
      Object.keys(changes).forEach((key) => {
        const jobKey = jobMap[key];
        if (!jobKey) return;
        snap.fields[jobKey] = w[jobKey] == null ? "" : w[jobKey];
      });
      jobBefore.push(snap);
    });
    Object.keys(changes).forEach((key) => {
      customer[key] = changes[key];
    });
    linked.forEach((w) => {
      Object.keys(changes).forEach((key) => {
        const jobKey = jobMap[key];
        if (jobKey) w[jobKey] = changes[key];
      });
    });
    const fields = Object.keys(changes).join(", ");
    raAudit(auditAction || "Reno updated a customer", customer.id, `${customer.name || "Customer"} · ${fields}${linked.length ? ` · ${linked.length} linked job${linked.length === 1 ? "" : "s"}` : ""}`);
    raRefresh("Customer updated", `${customer.name || customer.id} · ${fields}`);
    return {
      ok: true,
      message: `Updated customer ${customer.name} (${customer.id}): ${fields}.`,
      done: "Saved to the customer book and audit trail.",
      link: `#/sales-customer/${customer.id}`,
      linkLabel: "Open customer",
      undo: { kind: "customer-update", id: customer.id, fields: before, jobs: jobBefore },
    };
  }

  function raCreateCustomer(fields) {
    const list = raCustomerList();
    let id = "";
    try {
      id = typeof nextCustomerId2 === "function" ? nextCustomerId2() : "";
    } catch (err) {
      id = "";
    }
    if (!id) {
      let n = 1000;
      while (list.some((c) => String(c.id) === `CUST-${n}`)) n += 1;
      id = `CUST-${n}`;
    }
    const customer = {
      id,
      name: fields.name,
      email: fields.email || "",
      phone: fields.phone || "",
      address: fields.address || "",
      city: fields.city || "Calgary",
      postal: fields.postal || "",
      since: String(new Date().getFullYear()),
    };
    list.push(customer);
    return customer;
  }

  function raCustomerChangesFromArgs(args) {
    const out = {};
    ["name", "email", "phone", "address", "city", "postal", "notes"].forEach((key) => {
      if (args[key] != null && String(args[key]).trim() !== "") out[key] = args[key];
    });
    return out;
  }

  function raAddCustomer(args) {
    const name = raStr(args.name, 100);
    if (!name) return raFail("Tell me the customer's name so I can add them.");
    const email = raStr(args.email, 120);
    if (!raEmailOk(email)) return raFail(`"${email}" does not look like a valid email address. Give me a valid email or leave it out.`);
    const list = raCustomerList();
    const existing = (email && list.find((c) => String(c.email || "").toLowerCase() === email.toLowerCase())) || list.find((c) => String(c.name || "").toLowerCase() === name.toLowerCase());
    if (existing) {
      const changes = raCustomerChangesFromArgs(args);
      return raApplyCustomerChanges(existing, changes, "Reno updated a customer");
    }
    const customer = raCreateCustomer({
      name,
      email,
      phone: raStr(args.phone, 40),
      address: raStr(args.address, 160),
      city: raCity(args.city, "Calgary"),
      postal: raStr(args.postal, 20),
    });
    if (args.notes) customer.notes = raBlock(args.notes, 1400);
    raAudit("Reno added a customer", customer.id, `${customer.name} · ${customer.email || "no email"} · ${customer.city || "Calgary"}`);
    raRefresh("Customer added", `${customer.name} · ${customer.id}`);
    return {
      ok: true,
      message: `Added customer ${customer.name} (${customer.id}${customer.email ? `, ${customer.email}` : ""}${customer.address ? `, ${customer.address}` : ""}).`,
      done: "Saved to the customer book and audit trail.",
      link: `#/sales-customer/${customer.id}`,
      linkLabel: "Open customer",
      undo: { kind: "customer-add", id: customer.id },
    };
  }

  function raUpdateCustomer(args) {
    const changes = args.changes && typeof args.changes === "object" ? args.changes : {};
    const find = raFindCustomer(args.match || changes.name || changes.email, args.id);
    if (find.missingId) return raFail(`I could not find customer ${raStr(find.missingId, 40)}. Ask me to list the customer name or id first.`);
    if (find.hits) return raFail(raAmbiguous("customer", args.match || args.id, find.hits));
    if (!find.hit) return raFail(`I could not find a customer matching "${raStr(args.match || args.id, 80)}". Give me their full name or customer id.`);
    return raApplyCustomerChanges(find.hit, changes, "Reno updated a customer");
  }

  function raMatchCustomerForJob(args) {
    const list = raCustomerList();
    const email = String(args.customerEmail || "").toLowerCase();
    if (email) {
      const hit = list.find((c) => String(c.email || "").toLowerCase() === email);
      if (hit) return hit;
    }
    const normAddr = raNorm(args.address);
    if (normAddr) {
      const hit = list.find((c) => raNorm(c.address) === normAddr);
      if (hit) return hit;
    }
    return list.find((c) => String(c.name || "").toLowerCase() === String(args.customer || "").toLowerCase()) || null;
  }

  function raBuildWorkOrder(args, customerRecord, customerId) {
    const id = typeof nextWoId === "function" ? nextWoId() : `WO-${Date.now().toString().slice(-5)}`;
    let d = {};
    try {
      if (typeof newDraft === "function") d = newDraft() || {};
    } catch (err) {
      d = {};
    }
    const customer = raStr(args.customer, 100) || (customerRecord && customerRecord.name) || "Customer pending";
    const address = raStr(args.address, 160);
    const city = raCity(args.city, (customerRecord && customerRecord.city) || d.city || "Calgary");
    const title = raStr(args.title, 140) || `Roof replacement — ${customer}`;
    let areaSqft = Number(args.areaSqft);
    if (!Number.isFinite(areaSqft) || areaSqft < 200 || areaSqft > 30000) areaSqft = Number(d.areaSqft) || 2400;
    let pitch = Number(args.pitch);
    if (!Number.isFinite(pitch) || pitch < 1 || pitch > 16) pitch = Number(d.pitch) || 6;
    const names = typeof SHINGLE_LABELS !== "undefined" && Array.isArray(SHINGLE_LABELS) ? SHINGLE_LABELS : [];
    const wantedProduct = raStr(args.product, 80);
    const product = wantedProduct && (!names.length || names.includes(wantedProduct)) ? wantedProduct : (d.product || names[0] || "GAF · Timberline HDZ");
    let colour = raStr(args.colour, 40) || d.colour || "";
    if (!colour) {
      try {
        colour = typeof defaultColour === "function" ? defaultColour("roofing", product) : "Charcoal";
      } catch (err) {
        colour = "Charcoal";
      }
    }
    const finish = d.finish || "charcoal";
    const wantedType = raStr(args.roofType, 20).toLowerCase();
    const roofType = ["gable", "hip", "shed", "pyramid", "flat"].includes(wantedType) ? wantedType : (d.roofType || "gable");
    let base = null;
    try {
      if (typeof takeoff === "function") {
        base = takeoff({ id, title, address, areaSqft, roofType, pitch, product, finish, wastePct: d.wastePct });
      }
    } catch (err) {
      base = null;
    }
    const bundles = base && Number(base.bundles) > 0 ? base.bundles : (Number(d.bundles) || 60);
    let rate = Number(d.rate) || 0;
    try {
      if (typeof cityBaseRate === "function" && typeof roofFinishRateFactor === "function") {
        rate = cityBaseRate(city) * roofFinishRateFactor(finish);
      }
    } catch (err) {}
    let estimate = Number(args.estimate);
    if (!Number.isFinite(estimate) || estimate <= 0) {
      estimate = 0;
      try {
        if (typeof pitchEstimate === "function") estimate = pitchEstimate(bundles, rate, pitch);
      } catch (err) {
        estimate = 0;
      }
    }
    if (!(estimate > 0)) estimate = Number(d.estimate) || 15000;
    estimate = Math.round(estimate * 100) / 100;
    let econ = null;
    try {
      if (typeof jobEconomics === "function") econ = jobEconomics(estimate, bundles);
    } catch (err) {
      econ = null;
    }
    let listed = Number(d.listedPerBundle) || 70;
    let reserve = Number(d.reservePerBundle) || 55;
    try {
      if (econ) {
        if (typeof auctionStartPrice === "function") listed = auctionStartPrice(econ.perBundle);
        if (typeof auctionReservePrice === "function") reserve = auctionReservePrice(econ.perBundle, "roofing");
      }
    } catch (err) {}
    let matQty = base && base.matQty && typeof base.matQty === "object" ? base.matQty : (d.matQty || {});
    let matCost = {};
    try {
      if (typeof roofingMaterialCosts === "function") matCost = roofingMaterialCosts(product, finish);
      else matCost = d.matCost || {};
    } catch (err) {
      matCost = d.matCost || {};
    }
    let personaName = "Sales desk";
    try {
      if (typeof currentPersona === "function") personaName = (currentPersona() && currentPersona().name) || personaName;
    } catch (err) {}
    let roof = base && base.roof ? base.roof : (d.roof || null);
    try {
      if (roof && typeof withRuns === "function") roof = withRuns(roof, {});
    } catch (err) {}
    const state = get();
    state.roofing = state.roofing || {};
    const order = {
      id,
      customerRecordId: customerRecord ? customerRecord.id : customerId || "",
      requestId: "",
      trade: "roofing",
      title,
      workScope: raBlock(args.workScope, 2000),
      address,
      city,
      postal: raStr(args.postal, 20) || "—",
      customer,
      customerEmail: raStr(args.customerEmail, 120) || (customerRecord && customerRecord.email) || "",
      customerPhone: raStr(args.customerPhone, 40) || (customerRecord && customerRecord.phone) || "",
      product,
      colour,
      bundles,
      pitch,
      measurePhotos: [],
      estimatePhotos: [],
      estimate,
      rate,
      matQty,
      matCost,
      matChoice: {},
      equipment: [],
      roofPanels: [],
      sitePhotos: {},
      measure: typeof blankMeasure === "function" ? blankMeasure() : (d.measure || {}),
      roofOutline: [],
      quoteTyped: Boolean(Number(args.estimate) > 0),
      roof,
      runs: {},
      areaSqft: base && base.roof && Number(base.roof.areaSqft) ? base.roof.areaSqft : areaSqft,
      roofType: base && base.roof && base.roof.type ? base.roof.type : roofType,
      squares: base && Number(base.squares) ? base.squares : (Number(d.squares) || 0),
      wastePct: base && Number.isFinite(Number(base.waste)) ? Math.round(Number(base.waste) * 100) : (Number(d.wastePct) || 10),
      createdAt: new Date().toISOString(),
      createdBy: personaName,
      soldBy: d.soldBy || personaName,
      status: "draft",
      installed: {},
      crewSize: 0,
      notes: raBlock(args.notes, 1400) || "Added by Reno. Saved as a draft — no auction launched yet.",
      auction: {
        status: "draft",
        pricingUnit: "bundle",
        listedPerBundle: listed,
        reservePerBundle: reserve,
        bidFee: state.roofing.bidFee,
        hold: null,
        postedAt: null,
        endsAt: null,
        bids: [],
        winnerId: null,
        awardedAt: null,
      },
    };
    delete order.customerRecordId;
    raWoList().unshift(order);
    return order;
  }

  function raAddWorkOrder(args) {
    const customer = raStr(args.customer, 100);
    const address = raStr(args.address, 160);
    if (!customer) return raFail("Tell me the customer's name for the job.");
    if (!address) return raFail("Tell me the property address for the job.");
    const email = raStr(args.customerEmail, 120);
    if (!raEmailOk(email)) return raFail(`"${email}" does not look like a valid email address. Give me a valid email or leave it out.`);
    const args2 = Object.assign({}, args, { customer, address, customerEmail: email });
    let customerRecord = raMatchCustomerForJob(args2);
    let createdCustomerId = "";
    if (!customerRecord) {
      const phone = raStr(args.customerPhone, 40);
      customerRecord = raCreateCustomer({ name: customer, email, phone, address, city: raCity(args.city, "Calgary"), postal: raStr(args.postal, 20) });
      createdCustomerId = customerRecord.id;
      raAudit("Reno added a customer", customerRecord.id, `${customerRecord.name} · from a new work order`);
    }
    const order = raBuildWorkOrder(args2, customerRecord, createdCustomerId);
    raAudit("Reno added a work order", order.id, `${order.customer} · ${order.address}, ${order.city} · ${order.title} · draft · $${Number(order.estimate || 0).toFixed(2)}`);
    raRefresh("Work order added", `${order.id} · ${order.address} · saved as a draft`);
    return {
      ok: true,
      message: `Added work order ${order.id} for ${order.customer} at ${order.address}, ${order.city}${order.workScope ? " with scope of work" : ""}. It is saved as a draft with no auction launched.`,
      done: "Saved as a draft and logged in the audit trail.",
      link: `#/job/${order.id}`,
      linkLabel: "Open job",
      undo: { kind: "wo-add", id: order.id, customerId: createdCustomerId || "" },
    };
  }

  function raUpdateWorkOrder(args) {
    const find = raFindWo(args.match, args.id);
    if (find.missingId) return raFail(`I could not find job ${raStr(find.missingId, 40)}. Give me the job number, customer name or address.`);
    if (find.hits) return raFail(raAmbiguous("job", args.match || args.id, find.hits));
    if (!find.hit) return raFail(`I could not find a job matching "${raStr(args.match || args.id, 80)}". Give me the job number, customer name or address.`);
    const w = find.hit;
    const raw = args.changes && typeof args.changes === "object" ? args.changes : {};
    const allowed = ["customer", "customerEmail", "customerPhone", "address", "city", "postal", "title", "workScope", "notes", "estimate"];
    const changes = {};
    Object.keys(raw).forEach((key) => {
      if (!allowed.includes(key)) return;
      if (key === "estimate") {
        const n = Number(raw[key]);
        if (Number.isFinite(n) && n > 0) changes.estimate = Math.round(n * 100) / 100;
      } else if (key === "workScope") {
        const v = raBlock(raw[key], 2000);
        if (v) changes.workScope = v;
      } else if (key === "notes") {
        const v = raBlock(raw[key], 1400);
        if (v) changes.notes = v;
      } else {
        const v = raStr(raw[key], key === "customerEmail" ? 120 : key === "address" ? 160 : key === "title" ? 140 : 100);
        if (v) changes[key] = v;
      }
    });
    if (changes.customerEmail && !raEmailOk(changes.customerEmail)) return raFail(`"${changes.customerEmail}" does not look like a valid email address, so I did not change the job.`);
    if (["customer", "address", "title"].some((key) => key in changes && !changes[key])) return raFail("The customer name, address and job title cannot be blank.");
    if ("city" in changes) changes.city = raCity(changes.city, w.city || "Calgary");
    if (!Object.keys(changes).length) return raFail("Tell me what should change on that job.");
    const before = {};
    Object.keys(changes).forEach((key) => {
      before[key] = w[key] == null ? "" : w[key];
    });
    Object.keys(changes).forEach((key) => {
      w[key] = changes[key];
    });
    const fields = Object.keys(changes).join(", ");
    raAudit("Reno updated a work order", w.id, `${w.customer} · ${fields}`);
    raRefresh("Work order updated", `${w.id} · ${fields}`);
    return {
      ok: true,
      message: `Updated job ${w.id} (${w.customer}, ${w.address}): ${fields}.`,
      done: "Saved to the job and audit trail.",
      link: `#/job/${w.id}`,
      linkLabel: "Open job",
      undo: { kind: "wo-update", id: w.id, fields: before },
    };
  }

  function raAddNote(args) {
    const find = raFindWo(args.match, args.id);
    if (find.missingId) return raFail(`I could not find job ${raStr(find.missingId, 40)}. Give me the job number, customer name or address.`);
    if (find.hits) return raFail(raAmbiguous("job", args.match || args.id, find.hits));
    if (!find.hit) return raFail(`I could not find a job matching "${raStr(args.match || args.id, 80)}". Give me the job number, customer name or address.`);
    const w = find.hit;
    const note = raBlock(args.note, 1400);
    if (!note) return raFail("Tell me what note to add to the job.");
    const before = w.notes == null ? "" : String(w.notes);
    const stamp = new Date().toISOString().slice(0, 10);
    w.notes = `${before ? `${before}\n` : ""}[Reno ${stamp}] ${note}`;
    raAudit("Reno added a job note", w.id, `${w.customer} · ${raStr(note, 160)}`);
    raRefresh("Job note added", `${w.id} · ${w.customer}`);
    return {
      ok: true,
      message: `Added a note to job ${w.id} (${w.customer}).`,
      done: "Saved to the job notes and audit trail.",
      link: `#/job/${w.id}`,
      linkLabel: "Open job",
      undo: { kind: "wo-update", id: w.id, fields: { notes: before } },
    };
  }

  function renoAssistApply(action) {
    if (!renoAssistOffice()) return raFail("Only an office account (admin or sales) can add or change records in Tiger Striped.");
    if (!action || typeof action !== "object") return raFail("Reno did not send a readable change.");
    const name = raStr(action.name, 40);
    const args = action.args && typeof action.args === "object" ? action.args : {};
    try {
      if (name === "add_customer") return raAddCustomer(args);
      if (name === "update_customer") return raUpdateCustomer(args);
      if (name === "add_work_order") return raAddWorkOrder(args);
      if (name === "update_work_order") return raUpdateWorkOrder(args);
      if (name === "add_note") return raAddNote(args);
    } catch (err) {
      return raFail(`Reno could not save that change: ${err && err.message ? err.message : "unexpected error"}. Nothing was changed.`);
    }
    return raFail("Reno can add or update customers, work orders and job notes. That action is not available.");
  }

  function renoAssistUndo() {
    const undo = renoAssistLastUndo;
    if (!undo) return;
    if (!renoAssistOffice()) {
      if (typeof toast === "function") toast("Office only", "Only admin or sales can undo record changes.", "warn");
      return;
    }
    const customers = raCustomerList();
    const wos = raWoList();
    try {
      if (undo.kind === "customer-add") {
        const at = customers.findIndex((c) => String(c.id) === String(undo.id));
        if (at >= 0) customers.splice(at, 1);
        raAudit("Reno change undone", String(undo.id), "Removed the customer added by Reno");
      } else if (undo.kind === "wo-add") {
        const at = wos.findIndex((w) => String(w.id) === String(undo.id));
        if (at >= 0) wos.splice(at, 1);
        if (undo.customerId) {
          const cat = customers.findIndex((c) => String(c.id) === String(undo.customerId));
          if (cat >= 0) customers.splice(cat, 1);
        }
        raAudit("Reno change undone", String(undo.id), "Removed the draft job added by Reno");
      } else if (undo.kind === "customer-update") {
        const c = customers.find((row) => String(row.id) === String(undo.id));
        if (c && undo.fields) Object.keys(undo.fields).forEach((key) => { c[key] = undo.fields[key]; });
        (undo.jobs || []).forEach((snap) => {
          const w = wos.find((row) => String(row.id) === String(snap.id));
          if (w && snap.fields) Object.keys(snap.fields).forEach((key) => { w[key] = snap.fields[key]; });
        });
        raAudit("Reno change undone", String(undo.id), `Restored customer ${c ? c.name : undo.id}`);
      } else if (undo.kind === "wo-update") {
        const w = wos.find((row) => String(row.id) === String(undo.id));
        if (w && undo.fields) Object.keys(undo.fields).forEach((key) => { w[key] = undo.fields[key]; });
        raAudit("Reno change undone", String(undo.id), `Restored job ${undo.id}`);
      }
    } catch (err) {
      if (typeof toast === "function") toast("Undo failed", err && err.message ? err.message : "The record could not be restored.", "bad");
      return;
    }
    renoAssistLastUndo = null;
    raRefresh("Change undone", "Reno put the record back the way it was before.");
    if (renoAssistOpen) renoAssistRenderMessages();
  }

  function renoAssistSourcesHtml(sources) {
    const rows = (sources || []).map((s) => {
      const url = raSafeUrl(s && s.url);
      const title = raStr((s && (s.title || s.host)) || "Source", 140);
      const host = raStr((s && (s.host || s.sourceLabel)) || "", 60);
      const meta = host ? ` <span class="reno-ai-src-meta">${esc(host)}</span>` : "";
      return url ? `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a>${meta}</li>` : `<li>${esc(title)}${meta}</li>`;
    }).join("");
    if (!rows) return "";
    return `<div class="reno-ai-sources"><b>Live web sources</b><ol>${rows}</ol></div>`;
  }

  function renoAssistMsgHtml(m) {
    if (m.who === "user") {
      return `<div class="reno-ai-msg user" data-msg="${m.id}"><div class="reno-ai-bubble">${esc(m.text || "")}</div></div>`;
    }
    const face = typeof renoTigerFace === "function" ? renoTigerFace("xs") : icon("spark");
    const lines = String(m.text || "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
    let html = `<div class="reno-ai-msg reno" data-msg="${m.id}"><div class="reno-ai-msg-face" aria-hidden="true">${face}</div><div class="reno-ai-bubble">`;
    html += `<div class="reno-ai-path">${esc(m.path || "Reno")}</div>`;
    html += lines.length ? lines.map((line) => `<p>${esc(line)}</p>`).join("") : "<p></p>";
    if (Array.isArray(m.sources) && m.sources.length) html += renoAssistSourcesHtml(m.sources);
    if (m.done) {
      const undoBtn = m.undo && renoAssistLastUndo === m.undo
        ? `<button type="button" class="reno-ai-undo" data-reno-undo>Undo</button>`
        : "";
      const link = m.link ? `<a class="reno-ai-link" href="${esc(m.link)}" data-reno-link>${esc(m.linkLabel || "Open")}</a>` : "";
      html += `<div class="reno-ai-done">${icon("check")}<span>${esc(m.done)}</span>${link}${undoBtn}</div>`;
    }
    html += `</div></div>`;
    return html;
  }

  function renoAssistRenderMessages() {
    const log = document.getElementById("reno-assist-log");
    if (!log) return;
    let html = renoAssistMessages.map(renoAssistMsgHtml).join("");
    if (renoAssistBusy) {
      const face = typeof renoTigerFace === "function" ? renoTigerFace("xs") : icon("spark");
      html += `<div class="reno-ai-msg reno" id="reno-assist-wait"><div class="reno-ai-msg-face" aria-hidden="true">${face}</div><div class="reno-ai-bubble"><div class="reno-ai-path">Reno</div><p><span class="reno-ai-dots" aria-hidden="true"><em></em><em></em><em></em></span> <span id="reno-assist-wait-text">Reno is thinking…</span></p></div></div>`;
    }
    log.innerHTML = html;
    log.scrollTop = log.scrollHeight;
  }

  function renoAssistSetWait(text) {
    const el = document.getElementById("reno-assist-wait-text");
    if (el) el.textContent = text;
  }

  function renoAssistPush(message) {
    message.id = ++renoAssistSeq;
    renoAssistMessages.push(message);
    renoAssistRenderMessages();
    return message;
  }

  function renoAssistUpdateWebUI() {
    const btn = document.getElementById("reno-assist-web");
    const label = document.getElementById("reno-assist-web-label");
    const hint = document.getElementById("reno-assist-mode-hint");
    if (btn) {
      btn.setAttribute("aria-pressed", renoAssistWebOn ? "true" : "false");
      btn.classList.toggle("on", renoAssistWebOn);
    }
    if (label) label.textContent = renoAssistWebOn ? "Deep web: On" : "Deep web: Off";
    if (hint) hint.textContent = renoAssistWebOn
      ? "General questions search live web sources and show links."
      : "Off: Reno answers without live web sources.";
  }

  function renoAssistToggleWeb() {
    renoAssistWebOn = !renoAssistWebOn;
    renoAssistWebSave();
    renoAssistUpdateWebUI();
  }

  function renoAssistRecognition() {
    if (typeof window === "undefined") return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function renoAssistSetTalkUI(listening, label) {
    const btn = document.getElementById("reno-assist-talk");
    const text = document.getElementById("reno-assist-talk-label");
    if (btn) {
      btn.dataset.listening = listening ? "1" : "0";
      btn.setAttribute("aria-pressed", listening ? "true" : "false");
      btn.setAttribute("aria-label", listening ? "Stop listening" : "Talk to Reno");
    }
    if (text) text.textContent = label || (listening ? "Listening…" : "Talk");
  }

  function renoAssistTalkNotice(text) {
    const existing = document.getElementById("reno-assist-talk-note");
    if (existing) existing.remove();
    const form = document.getElementById("reno-assist-form");
    if (!form) return;
    const note = document.createElement("div");
    note.id = "reno-assist-talk-note";
    note.className = "reno-ai-talk-note";
    note.setAttribute("role", "alert");
    note.textContent = text;
    form.insertAdjacentElement("beforebegin", note);
    setTimeout(() => { try { note.remove(); } catch (err) {} }, 7000);
  }

  function renoAssistTalkStop() {
    const rec = renoAssistRec;
    renoAssistRec = null;
    renoAssistListening = false;
    renoAssistSetTalkUI(false, "Talk");
    if (rec && typeof rec.abort === "function") {
      try { rec.abort(); } catch (err) {}
    } else if (rec && typeof rec.stop === "function") {
      try { rec.stop(); } catch (err) {}
    }
  }

  function renoAssistTalkToggle() {
    if (renoAssistListening) {
      renoAssistTalkStop();
      return;
    }
    const Recognition = renoAssistRecognition();
    if (!Recognition) {
      renoAssistTalkNotice("Talk is not available in this browser. Type your question below, or open Chrome or Edge to talk.");
      return;
    }
    const input = document.getElementById("reno-assist-input");
    let transcript = "";
    let finalHeard = false;
    let sent = false;
    let rec = null;
    try {
      rec = new Recognition();
      rec.lang = "en-CA";
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        renoAssistListening = true;
        renoAssistSetTalkUI(true, "Listening…");
      };
      rec.onresult = (event) => {
        let heard = "";
        let finished = "";
        const results = event && event.results ? event.results : [];
        const start = event && Number.isFinite(Number(event.resultIndex)) ? Number(event.resultIndex) : 0;
        for (let i = start; i < results.length; i += 1) {
          const row = results[i];
          const piece = row && row[0] && row[0].transcript ? String(row[0].transcript) : "";
          heard += piece;
          if (row && row.isFinal) finished += piece;
        }
        const best = (finished || heard).replace(/\s+/g, " ").trim();
        if (best) {
          transcript = best;
          if (input) input.value = best;
        }
        if (finished.trim()) finalHeard = true;
      };
      rec.onerror = (event) => {
        const code = event && event.error ? String(event.error) : "";
        if (code === "aborted") return;
        if (code === "not-allowed" || code === "service-not-allowed") renoAssistTalkNotice("Microphone access is blocked. Allow the microphone in your browser and tap Talk again.");
        else if (code === "no-speech") renoAssistTalkNotice("I did not hear a question. Tap Talk and try again.");
        else if (code === "audio-capture") renoAssistTalkNotice("No microphone was found. Type your question below instead.");
        else if (code === "network") renoAssistTalkNotice("Talk needs an internet connection for speech recognition. Type your question instead.");
        else renoAssistTalkNotice("Talk stopped. Type your question below or tap Talk to try again.");
      };
      rec.onend = () => {
        if (renoAssistRec === rec) renoAssistRec = null;
        renoAssistListening = false;
        renoAssistSetTalkUI(false, "Talk");
        const heard = String(transcript || "").replace(/\s+/g, " ").trim();
        if (heard && finalHeard && !sent) {
          sent = true;
          renoAssistSend(heard);
        } else if (heard && input) {
          try { input.focus({ preventScroll: true }); } catch (err) {}
        }
      };
      renoAssistRec = rec;
      renoAssistSetTalkUI(true, "Listening…");
      rec.start();
    } catch (err) {
      renoAssistRec = null;
      renoAssistListening = false;
      renoAssistSetTalkUI(false, "Talk");
      renoAssistTalkNotice("Talk could not start. Type your question below instead.");
    }
  }

  async function renoAssistSend(text) {
    const q = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
    if (!q) {
      const input = document.getElementById("reno-assist-input");
      if (input) input.focus();
      return;
    }
    if (renoAssistBusy) return;
    if (renoAssistListening) renoAssistTalkStop();
    const input = document.getElementById("reno-assist-input");
    if (input) input.value = "";
    renoAssistPush({ who: "user", text: q });
    renoAssistBusy = true;
    renoAssistRenderMessages();
    try {
      let result = null;
      if (renoAssistIsEdit(q)) {
        renoAssistSetWait("Reno is planning the change…");
        result = await renoAssistAction(q);
      } else if (renoAssistShouldUseWeb(q)) {
        renoAssistSetWait("Reno is searching live web sources…");
        result = await renoAssistWebAnswer(q);
      } else {
        renoAssistSetWait("Reno is checking the app…");
        result = await renoAssistRenoAnswer(q);
      }
      if (result) renoAssistPush(result);
    } catch (err) {
      renoAssistPush({
        who: "reno",
        path: "Reno",
        text: `I could not finish that. ${err && err.message ? err.message : "Check your connection and try again."}`,
      });
    } finally {
      renoAssistBusy = false;
      renoAssistRenderMessages();
    }
  }

  function renoAssistSendFromInput() {
    const input = document.getElementById("reno-assist-input");
    const text = input ? String(input.value || "") : "";
    if (!String(text).trim()) {
      if (input) input.focus();
      return;
    }
    renoAssistSend(text);
  }

  function renoAssistGreeting() {
    return {
      who: "reno",
      path: "Reno · AI help",
      text: "Hi, I'm Reno — say it like renovation. Ask me anything. I can search the live web for answers with sources, answer questions about Tiger Striped, or add and change customers, jobs and job notes for you. Type below or tap Talk.",
    };
  }

  function renoAssistOpenPanel() {
    renoAssistMount();
    const panel = document.getElementById("reno-assist-panel");
    if (!panel) return;
    renoAssistOpen = true;
    panel.hidden = false;
    document.body.classList.add("reno-assist-open");
    const fab = document.getElementById("reno-assist-button");
    if (fab) fab.setAttribute("aria-expanded", "true");
    if (!renoAssistMessages.length) renoAssistMessages.push(renoAssistGreeting());
    renoAssistRenderMessages();
    renoAssistUpdateWebUI();
    renoAssistSetTalkUI(renoAssistListening, renoAssistListening ? "Listening…" : "Talk");
    const input = document.getElementById("reno-assist-input");
    if (input) {
      setTimeout(() => {
        try { input.focus({ preventScroll: true }); } catch (err) {}
      }, 30);
    }
  }

  function renoAssistClose() {
    if (renoAssistListening) renoAssistTalkStop();
    renoAssistOpen = false;
    const panel = document.getElementById("reno-assist-panel");
    if (panel) panel.hidden = true;
    document.body.classList.remove("reno-assist-open");
    const fab = document.getElementById("reno-assist-button");
    if (fab) {
      fab.setAttribute("aria-expanded", "false");
      try { fab.focus({ preventScroll: true }); } catch (err) {}
    }
  }

  function renoAssistShellHtml() {
    const face = typeof renoTigerFace === "function" ? renoTigerFace("sm") : icon("spark");
    return `<div class="reno-ai-dock" id="reno-ai-dock">
  <section class="reno-ai-panel" id="reno-assist-panel" role="dialog" aria-modal="false" aria-label="Reno AI assistant" hidden>
    <header class="reno-ai-head">
      <span class="reno-ai-mark" aria-hidden="true">${face}</span>
      <div class="reno-ai-head-copy">
        <b>Reno <span class="reno-ai-say">like renovation</span></b>
        <span>Ask anything · deep web search · add or change records</span>
      </div>
      <button type="button" class="reno-ai-x" data-reno-close aria-label="Close Reno">${icon("x")}</button>
    </header>
    <div class="reno-ai-tools">
      <button type="button" class="reno-ai-mode" id="reno-assist-web" data-reno-web aria-pressed="true"><span id="reno-assist-web-label">Deep web: On</span></button>
      <span class="reno-ai-mode-hint" id="reno-assist-mode-hint"></span>
    </div>
    <div class="reno-ai-log" id="reno-assist-log" aria-live="polite"></div>
    <div class="reno-ai-chips">
      <button type="button" class="reno-ai-chip" data-reno-chip data-text="Search the web: how do I stop ice dams on a roof?">Search the web for ice dams</button>
      <button type="button" class="reno-ai-chip" data-reno-chip data-text="What jobs are open?">What jobs are open?</button>
      <button type="button" class="reno-ai-chip" data-reno-chip data-text="Add customer Jane Doe, 12 Maple Ave SW, Calgary, jane@example.com">Add a customer</button>
    </div>
    <form class="reno-ai-form" id="reno-assist-form" autocomplete="off">
      <input class="reno-ai-input" id="reno-assist-input" name="q" type="text" placeholder="Ask Reno anything…" aria-label="Ask Reno anything" autocapitalize="sentences" maxlength="800">
      <button type="button" class="reno-ai-talk" id="reno-assist-talk" data-reno-talk aria-label="Talk to Reno" aria-pressed="false" title="Ask by voice"><span class="reno-ai-talk-ic">${icon("mic")}</span><span id="reno-assist-talk-label">Talk</span></button>
      <button type="submit" class="reno-ai-send" id="reno-assist-send" aria-label="Send to Reno">${icon("send")}</button>
    </form>
    <div class="reno-ai-safe">${icon("shield")} Questions go to a third-party AI provider outside Tiger Striped. Do not type passwords or card numbers. Record changes need an admin or sales account and are saved in the audit trail.</div>
  </section>
</div>`;
  }

  function renoAssistMount() {
    if (typeof document === "undefined" || !document.body) return;
    let dock = document.getElementById("reno-ai-dock");
    if (!dock) {
      document.body.insertAdjacentHTML("beforeend", renoAssistShellHtml());
      dock = document.getElementById("reno-ai-dock");
    }
    if (!dock) return;
    if (dock.dataset.renoWired !== "1") {
      dock.dataset.renoWired = "1";
      dock.addEventListener("click", (event) => {
        const target = event.target && event.target.closest ? event.target.closest("[data-reno-toggle],[data-reno-close],[data-reno-talk],[data-reno-web],[data-reno-chip],[data-reno-undo],[data-reno-link]") : null;
        if (!target) return;
        if (target.hasAttribute("data-reno-toggle")) {
          if (renoAssistOpen) renoAssistClose();
          else renoAssistOpenPanel();
          return;
        }
        if (target.hasAttribute("data-reno-close")) {
          renoAssistClose();
          return;
        }
        if (target.hasAttribute("data-reno-talk")) {
          renoAssistTalkToggle();
          return;
        }
        if (target.hasAttribute("data-reno-web")) {
          renoAssistToggleWeb();
          return;
        }
        if (target.hasAttribute("data-reno-chip")) {
          const text = target.getAttribute("data-text") || "";
          renoAssistOpenPanel();
          renoAssistSend(text);
          return;
        }
        if (target.hasAttribute("data-reno-undo")) {
          renoAssistUndo();
          return;
        }
        if (target.hasAttribute("data-reno-link")) {
          renoAssistClose();
          return;
        }
      });
      dock.addEventListener("submit", (event) => {
        if (event.target && event.target.id === "reno-assist-form") {
          event.preventDefault();
          renoAssistSendFromInput();
        }
      });
      dock.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && renoAssistOpen) {
          event.preventDefault();
          renoAssistClose();
        }
      });
    }
    renoAssistUpdateWebUI();
    const talk = document.getElementById("reno-assist-talk");
    if (talk && !renoAssistRecognition()) talk.title = "Talk needs Chrome or Edge. Type your question below.";
    const panel = document.getElementById("reno-assist-panel");
    if (panel) panel.hidden = !renoAssistOpen;
    document.body.classList.toggle("reno-assist-open", renoAssistOpen);
  }

  /* Called after every page draw and on resize, like the Voice pill. Keeps the
     bottom-right button seated without disturbing an open chat. */
  function renoAssistReseat() {
    if (typeof document === "undefined" || !document.body) return;
    if (!document.getElementById("reno-ai-dock")) {
      renoAssistMount();
      if (renoAssistOpen) {
        if (!renoAssistMessages.length) renoAssistMessages.push(renoAssistGreeting());
        renoAssistRenderMessages();
      }
    }
  }

  /* The deep web switch follows the account to another device. */
  if (typeof accountDataRegister === "function") {
    accountDataRegister("reno.assistWeb", {
      apply: (value) => {
        if (typeof value !== "boolean") return;
        renoAssistWebOn = value;
        try { localStorage.setItem("tsf-reno-assist-web", value ? "1" : "0"); } catch (err) {}
        try { renoAssistUpdateWebUI(); } catch (err) {}
      },
      read: () => {
        try {
          const raw = localStorage.getItem("tsf-reno-assist-web");
          return raw === "1" ? true : raw === "0" ? false : null;
        } catch (err) {
          return null;
        }
      },
    });
  }

  if (typeof window !== "undefined") {
    window.addEventListener("load", () => {
      try { renoAssistMount(); } catch (err) {}
    });
  }
