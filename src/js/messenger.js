  // files/js/messenger.js
  var TOPICS = ["Work order", "Schedule", "Payment / commission", "Safety", "Quote", "Documents", "Training", "Other"];
  var clean6 = (v) => String(v == null ? "" : v).trim();
  var lower2 = (v) => clean6(v).toLowerCase();
  /* The two invented sample conversations belong to the demo company only.
     Real companies must never see fake threads as permanent office records. */
  var seededSampleThread = (t) => {
    if (!t || typeof t !== "object") return false;
    const msgs = Array.isArray(t.messages) ? t.messages : [];
    const first = String(msgs[0]?.body || "");
    if (t.sample === true && (String(t.id) === "MSG-001" || String(t.id) === "MSG-002")) return true;
    if (String(t.id) === "MSG-001" && String(t.subject || "").startsWith("Fenwick hail claim") && msgs.length === 3 && first.startsWith("Morning. The Fenwick adjuster report is in.")) return true;
    if (String(t.id) === "MSG-002" && String(t.subject || "").startsWith("Crew window at 42 Grove Meadow") && msgs.length === 3 && first.startsWith("We have the duplex at 42 Grove Meadow ready for a tear-off.")) return true;
    return false;
  };
  var officeLabel = () => {
    const name = clean6(currentPersona().name);
    return name && !/^(sales associate|administrator|contractor|customer|office)$/i.test(name) ? name : "Tiger Striped office";
  };
  var ensure2 = () => {
    const s2 = get();
    if (!s2.messenger || typeof s2.messenger !== "object") s2.messenger = {};
    if (!Array.isArray(s2.messenger.threads)) s2.messenger.threads = [];
    let repaired = false;
    s2.messenger.threads.forEach((t) => (t.messages || []).forEach((m) => {
      if (m.from === "admin" && /^(sales associate|administrator|contractor|customer|office)$/i.test(String(m.author || ""))) {
        m.author = "Tiger Striped office";
        repaired = true;
      }
    }));
    if (!s2.sampleMode) {
      const before = s2.messenger.threads.length;
      s2.messenger.threads = s2.messenger.threads.filter((t) => !seededSampleThread(t));
      if (s2.messenger.threads.length !== before) repaired = true;
    }
    if (!s2.messenger.seeded) {
      if (s2.sampleMode) {
        seed(s2.messenger);
        repaired = true;
      }
      s2.messenger.seeded = true;
      repaired = true;
    }
    if (repaired) save();
    return s2.messenger;
  };
  var addMessage = (thread, from, body, author, photo = "") => {
    const at = (/* @__PURE__ */ new Date()).toISOString();
    const m = { id: uid("MM"), from, at, body: clean6(body), author: clean6(author) || (from === "admin" ? "Tiger Striped office" : ""), photo: String(photo || "") };
    thread.messages.push(m);
    thread.updatedAt = at;
    return m;
  };
  var seed = (box) => {
    const s2 = get();
    const sales = (s2.roofing?.salesStaff || [])[0];
    const contractor = (s2.roofing?.contractors || [])[0];
    if (!sales || !contractor) return;
    const ago2 = (h) => new Date(Date.now() - h * 36e5).toISOString();
    const salesThread = {
      id: "MSG-001",
      sample: true,
      partyType: "sales",
      partyId: sales.id,
      partyName: sales.name,
      topic: "Work order",
      subject: "Fenwick hail claim \u2014 adjuster scope and start window",
      status: "Open",
      createdAt: ago2(30),
      updatedAt: ago2(5),
      createdBy: officeLabel(),
      messages: []
    };
    addMessage(salesThread, "admin", "Morning. The Fenwick adjuster report is in. Please confirm the ridge vent upgrade is on the approved scope before you quote the customer.", officeLabel());
    addMessage(salesThread, "party", "It is approved. I measured 38 feet of valley ice and water and added the ridge vent line. Customer wants the quote split into roof and gutters.", sales.name);
    addMessage(salesThread, "admin", "Good. Keep the gutters as a separate option and do not promise a crew date until I confirm the weather window. I have logged the scope under this thread.", "Tiger Striped office");
    const contractorThread = {
      id: "MSG-002",
      sample: true,
      partyType: "contractor",
      partyId: contractor.id,
      partyName: contractor.name,
      topic: "Schedule",
      subject: "Crew window at 42 Grove Meadow \u2014 duplex tear-off",
      status: "Open",
      createdAt: ago2(52),
      updatedAt: ago2(22),
      createdBy: officeLabel(),
      messages: []
    };
    addMessage(contractorThread, "admin", "We have the duplex at 42 Grove Meadow ready for a tear-off. Can your crew hold the 18th, weather permitting?", officeLabel());
    addMessage(contractorThread, "party", "The 18th works. We need the dumpster on site the night before and the rear parking cleared for the conveyor.", contractor.name);
    addMessage(contractorThread, "admin", "Logged. Dumpster is booked for the 17th and the parking note is on the work order. I will confirm the day before.", "Tiger Striped office");
    box.threads.push(salesThread, contractorThread);
  };
  var partyFor = (type, id) => {
    if (type === "sales") {
      const a = salesById(id);
      return a ? { type: "sales", id: a.id, name: a.name, sub: a.region || "Sales associate", company: "Tiger Striped sales" } : null;
    }
    const c = contractorById(id);
    return c ? { type: "contractor", id: c.id, name: c.name, sub: c.company || "Contractor", company: c.company || "" } : null;
  };
  var myContractor2 = () => {
    const s2 = get();
    const p = currentPersona();
    const list2 = s2.roofing?.contractors || [];
    const byId = s2.staffContractorId ? list2.find((c) => c.id === s2.staffContractorId) : null;
    const session2 = lower2(s2.staffSession);
    const bySession = session2 ? list2.find((c) => lower2(c.email) === session2 || lower2(c.name) === session2) : null;
    const byName = p.name ? list2.find((c) => lower2(c.name) === lower2(p.name)) : null;
    return byId || bySession || byName || list2[0] || null;
  };
  var currentParty = () => {
    const s2 = get();
    if (s2.role === "admin") return { type: "admin", id: "ADMIN", name: currentPersona().name || "Tiger Striped office" };
    if (s2.role === "sales") {
      const a = mySalesAssociate();
      return a ? { type: "sales", id: a.id, name: a.name } : null;
    }
    if (s2.role === "contractor") {
      const c = myContractor2();
      return c ? { type: "contractor", id: c.id, name: c.name } : null;
    }
    return null;
  };
  var canUse = () => ["admin", "sales", "contractor"].includes(get().role);
  var partyOptions = () => {
    const s2 = get();
    return [
      ...(s2.roofing?.salesStaff || []).map((a) => ({ type: "sales", id: a.id, name: a.name, sub: a.region || "Sales associate", group: "Sales associates" })),
      ...(s2.roofing?.contractors || []).map((c) => ({ type: "contractor", id: c.id, name: c.name, sub: c.company || "Contractor", group: "Contractors" }))
    ];
  };
  var threadsForCurrent = () => {
    const box = ensure2();
    const s2 = get();
    const party = currentParty();
    const rows = s2.role === "admin" ? box.threads.slice() : box.threads.filter((t) => party && t.partyType === party.type && t.partyId === party.id);
    return rows.map((t) => ({
      ...t,
      messages: t.messages.slice(),
      last: t.messages[t.messages.length - 1] || null,
      unread: s2.role === "admin" ? t.messages.filter((m) => m.from === "party").length : t.messages.filter((m) => m.from === "admin").length
    })).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  };
  var threadForCurrent = (id) => threadsForCurrent().find((t) => t.id === id) || null;
  var ensureWelcome = () => {
    const s2 = get();
    if (s2.role === "admin") return;
    const party = currentParty();
    if (!party) return;
    const box = ensure2();
    const existing = box.threads.find((t) => t.partyType === party.type && t.partyId === party.id);
    if (existing) return;
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const thread = {
      id: nextId(box),
      partyType: party.type,
      partyId: party.id,
      partyName: party.name,
      topic: "Welcome",
      subject: "Welcome to the Tiger Striped office",
      status: "Open",
      createdAt: now,
      updatedAt: now,
      createdBy: "Tiger Striped office",
      messages: []
    };
    addMessage(thread, "admin", `Welcome, ${party.name}. This is your private line to the office. Use it for schedule changes, paperwork, pay questions or anything that needs a written answer. Every message stays in this thread.`, "Tiger Striped office");
    box.threads.unshift(thread);
    save();
  };
  var nextId = (box) => {
    const nums = (box.threads || []).map((t) => Number(String(t.id || "").replace(/[^0-9]/g, "")) || 0);
    return `MSG-${String(Math.max(0, ...nums) + 1).padStart(3, "0")}`;
  };
  /* The office keeps one conversation per person and subject. When another
     phone started the same conversation first, the office refuses this phone's
     thread and answers with the thread it kept. This phone drops its own copy
     (or, when the refused thread was a change to a thread the office already
     had, puts the office's copy back), takes the thread the office kept, points
     alert links that opened its own thread at the one the office kept, saves,
     draws the screen, and says so, so every phone and the office show one
     conversation. */
  var applyThreadLock = (locked) => {
    const drops = Array.isArray(locked) ? locked : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.messenger = s2.messenger && typeof s2.messenger === "object" ? s2.messenger : {};
    s2.messenger.threads = Array.isArray(s2.messenger.threads) ? s2.messenger.threads : [];
    const list2 = s2.messenger.threads;
    const findOne = (id) => list2.findIndex((t) => t && String(t.id) === id);
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = findOne(id);
      if (one && one.oldThread && one.oldThread.id) {
        if (at >= 0) list2[at] = { ...one.oldThread };
        else list2.unshift({ ...one.oldThread });
        return;
      }
      if (at >= 0) list2.splice(at, 1);
      if (typeof rowRemoved === "function") rowRemoved("messengerThreads", id);
      const keep = one && one.thread;
      const keepId = keep && keep.id ? String(keep.id) : "";
      if (keep && keep.id) {
        const at2 = findOne(keepId);
        if (at2 >= 0) list2[at2] = { ...keep };
        else list2.unshift({ ...keep });
      }
      /* Alert links that opened this phone's refused conversation open the
         conversation the office kept. */
      if (keepId) {
        (Array.isArray(s2.alerts) ? s2.alerts : []).forEach((a) => {
          if (a && typeof a.link === "string" && a.link.endsWith(`/messenger/${id}`)) a.link = a.link.slice(0, -`/messenger/${id}`.length) + `/messenger/${keepId}`;
        });
      }
    });
    save();
    if (typeof render === "function") render();
    else if (typeof rerender === "function") rerender();
    if (typeof toast === "function") {
      toast("Conversation saved on another phone", `Another phone started ${drops.length === 1 ? "this conversation" : `${drops.length} of these conversations`} first. The office kept one thread, and this phone took the office's copy.`, "warn");
    }
    return drops.length;
  };
  var startThread = ({ partyType, partyId, topic, subject, body }) => {
    const s2 = get();
    if (s2.role !== "admin") return { ok: false, error: "Only the office can start a new conversation." };
    const person = partyFor(partyType, partyId);
    if (!person) return { ok: false, error: "Choose a sales associate or contractor." };
    const title = clean6(subject);
    const message = clean6(body);
    if (title.length < 3) return { ok: false, error: "Write what the conversation is about." };
    if (!message) return { ok: false, error: "Write the first message." };
    const box = ensure2();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const thread = {
      id: nextId(box),
      partyType,
      partyId,
      partyName: person.name,
      topic: TOPICS.includes(topic) ? topic : "Other",
      subject: title,
      status: "Open",
      createdAt: now,
      updatedAt: now,
      createdBy: officeLabel(),
      messages: []
    };
    addMessage(thread, "admin", message, officeLabel());
    box.threads.unshift(thread);
    addAudit({ actor: officeLabel(), action: "messenger-thread-started", subject: `${thread.id} \xB7 ${person.name}`, outcome: `${thread.topic} \xB7 ${title}` });
    save();
    return { ok: true, thread };
  };
  var sendMessage = (threadId, body, photo = "") => {
    const s2 = get();
    const text = clean6(body);
    const shot = String(photo || "");
    if (!text && !shot) return { ok: false, error: "Write a message or add a picture first." };
    const thread = threadForCurrent(threadId);
    if (!thread) return { ok: false, error: "That conversation is not in your book." };
    const box = ensure2();
    const live2 = box.threads.find((t) => t.id === thread.id);
    if (!live2) return { ok: false, error: "That conversation was not found." };
    const party = currentParty();
    const from = s2.role === "admin" ? "admin" : "party";
    const author = s2.role === "admin" ? officeLabel() : party?.name || live2.partyName;
    addMessage(live2, from, text, author, shot);
    addAudit({ actor: author, action: "messenger-message-sent", subject: `${live2.id} \xB7 ${live2.partyName}`, outcome: text ? text.slice(0, 90) : "Picture reply" });
    save();
    return { ok: true, thread: live2 };
  };

