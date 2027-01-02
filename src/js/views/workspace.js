  // files/js/views/workspace.js
  var company = () => {
    const s2 = get();
    return {
      name: s2.profile?.company || s2.remote?.company || "Tiger Striped",
      email: s2.auth?.email || s2.profile?.email || s2.remote?.email || "",
      phone: s2.profile?.phone || ""
    };
  };
  var setupState = () => {
    const s2 = get();
    s2.setup = s2.setup && typeof s2.setup === "object" ? s2.setup : {};
    s2.setup.done = s2.setup.done && typeof s2.setup.done === "object" ? s2.setup.done : {};
    return s2.setup;
  };
  var autoDone = (s2) => ({
    profile: Boolean(company().email && (s2.profile?.name || s2.remote?.name)),
    area: Boolean(s2.profile?.city || s2.remote?.city || (s2.roofing?.workOrders || []).some((w) => w.city)),
    trades: Boolean((s2.roofing?.contractors || []).length || (s2.roofing?.workOrders || []).length),
    pricing: Boolean((s2.roofing?.estimates || []).length || (s2.roofing?.workOrders || []).length),
    partners: Boolean((s2.roofing?.contractors || []).length),
    money: Boolean((s2.invoices || []).length),
    notifications: Boolean(s2.notifications?.enabled || s2.preferences?.notifications),
    firstJob: Boolean((s2.roofing?.workOrders || []).length)
  });
  var setupProgress = () => {
    const s2 = get();
    const stored = setupState().done;
    const auto = autoDone(s2);
    const keys = ["profile", "area", "trades", "pricing", "partners", "money", "notifications", "firstJob"];
    const done = keys.filter((k) => stored[k] || auto[k]).length;
    return { done, total: keys.length, complete: done === keys.length };
  };
  function setup() {
    const s2 = get();
    const stored = setupState().done;
    const auto = autoDone(s2);
    const items = [
      { key: "profile", title: "Company profile", body: s2.role === "admin" ? "Name, work email and phone number the customer sees." : "Name, work email and phone number the customer sees. An administrator changes these.", href: s2.role === "admin" ? "#/team" : "", icon: "user" },
      { key: "area", title: "Service area", body: "The cities and towns you want work in.", href: "#/work-orders", icon: "pin" },
      { key: "trades", title: "Trades you run", body: "Roofing, windows and doors, eavestrough, painting, insulation, concrete, siding, stone, solar, HVAC, electrical, plumbing, steam, carpentry, drywall and welding.", href: "#/roofing", icon: "hammer" },
      { key: "pricing", title: "Pricing defaults", body: "City rates, material takeoff and the margin you expect on a normal job.", href: "#/estimator", icon: "bill" },
      { key: "partners", title: "Partner roster", body: "The crews you want bidding on your work.", href: "#/contractors", icon: "users" },
      { key: "money", title: "Money and payouts", body: "Where customer money lands and how partners are paid.", href: "#/money", icon: "wallet" },
      { key: "notifications", title: "Notifications", body: "Choose who hears about quotes, bids, payments and messages.", href: "#/today", icon: "bell" },
      { key: "firstJob", title: "First live job", body: "Create a work order, post it to the auction, award it and take it through to payment.", href: "#/work-orders", icon: "check" }
    ];
    const rows = items.map((x) => {
      const ok = Boolean(stored[x.key] || auto[x.key]);
      return `<div class="setup-row ${ok ? "done" : ""}">
      <span class="setup-tick">${ok ? icon("check") : icon(x.icon)}</span>
      <div class="setup-copy"><b>${esc(x.title)}</b><div>${esc(x.body)}</div></div>
      <div class="setup-actions">
        ${x.href ? `<a class="btn xs ghost" href="${x.href}">Open</a>` : ""}
        ${ok ? badge("Done", "ok") : `<button class="btn xs primary" data-action="setup-done" data-id="${x.key}">${icon("check")}Mark done</button>`}
      </div>
    </div>`;
    }).join("");
    const progress2 = setupProgress();
    return {
      title: "Company setup",
      eyebrow: "Tiger Striped \xB7 Getting started",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${badge(`${progress2.done} of ${progress2.total}`, progress2.complete ? "ok" : "warn")}</div><h1>Set up Tiger Striped</h1><div class="lede">Work down this list once. Each step opens the screen where the setting actually lives \u2014 nothing is duplicated here.</div></div>
        <div class="actions"><a class="btn ghost" href="#/onboarding">${icon("check")}First-week checklist</a><a class="btn ghost" href="#/today">${icon("home")}Back to Today</a></div>
      </div>
      <div class="card setup-card">
        <div class="progress"><span style="width:${Math.round(progress2.done / progress2.total * 100)}%"></span></div>
        <div class="setup-list mt14">${rows}</div>
      </div>
      <div class="note mt18">${icon("shield")} A new company should be able to finish this list and put one real job through the system before inviting customers. The sample company, if loaded, stays separate and can be cleared from the banner at the top of the app.</div>`
    };
  }
  var visibleAlert = (s2, a) => {
    const email = String(s2.customerSession || s2.auth?.email || "").toLowerCase();
    /* The crew inbox carries only crew notices; office and partner alerts hold
       pay, invoices and fees that a crew login must never read. */
    if (s2.role === "worker") return Boolean(a.roles && a.roles.includes("worker"));
    if (s2.role === "customer") return Boolean(a.customerEmail) && String(a.customerEmail).toLowerCase() === email;
    /* The partner's Inbox shows exactly what their bell shows, so the two can
       never disagree about which notices the partner has. */
    if (s2.role === "contractor") return visibleAlerts(s2).includes(a);
    if (s2.role === "sales" && partnerPayAlert(a)) return false;
    return !a.roles || a.roles.includes(s2.role);
  };
  function inbox() {
    const s2 = get();
    const items = [];
    (s2.alerts || []).filter((a) => visibleAlert(s2, a)).forEach((a) => items.push({
      at: a.at,
      kind: "Notification",
      title: a.title,
      body: a.body,
      href: a.link || "#/today",
      icon: a.icon || "bell",
      tone: a.tone
    }));
    if (["sales", "admin"].includes(s2.role)) {
      (s2.roofing?.quoteRequests || []).forEach((q) => items.push({
        at: q.at,
        kind: "Quote request",
        title: `${q.name || "Customer"} \xB7 ${q.trade || "Roofing"}`,
        body: `${q.address || ""}${q.phone ? ` \xB7 ${q.phone}` : ""}`,
        href: "#/quotes",
        icon: "inbox",
        tone: "tiger"
      }));
      (s2.roofing?.workOrders || []).forEach((w) => {
        const chat = Array.isArray(w.crewChat) ? w.crewChat : [];
        const last = chat[chat.length - 1];
        if (last) items.push({ at: last.at, kind: "Job message", title: `${w.id} \xB7 ${w.address || "Job"}`, body: `${last.author || "Crew"}: ${last.body || ""}`, href: `#/job-chat/${w.id}`, icon: "chat", tone: "viking" });
      });
    }
    if (["sales", "admin"].includes(s2.role)) (s2.roofing?.workOrders || []).forEach((w) => {
      const ticket = w.ticket;
      if (!ticket) return;
      const steps = Array.isArray(ticket.steps) ? ticket.steps : Object.values(ticket.steps || {});
      const step2 = steps.find((x) => x && typeof x === "object" && !x.done);
      if (!step2) return;
      items.push({ at: ticket.updatedAt || w.createdAt, kind: "Customer ticket", title: `${w.id} \xB7 ${step2.t || "Next step"}`, body: `${w.address || ""}, ${w.city || ""}`, href: "#/customer-tickets", icon: "check", tone: "muted" });
    });
    items.sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
    const unread = items.filter((x) => !x.at || Date.now() - new Date(x.at).getTime() < 7 * 864e5).length;
    const office2 = ["sales", "admin"].includes(s2.role);
    const feedback = office2 && Array.isArray(s2.feedback) ? s2.feedback : [];
    const newFeedback = feedback.filter((f) => feedbackStatus(f) === "new").length;
    const feedbackCard = !office2 ? "" : `<div class="card mb18">
        <div class="card-head"><h3>${icon("chat")}Feedback from the field</h3><div class="right">${newFeedback ? badge(`${newFeedback} new`, "warn") : badge(`${feedback.length} on file`, "muted")}</div></div>
        ${feedback.length ? `<div class="fb-list">${feedback.slice(0, 20).map((f) => {
      const status2 = feedbackStatus(f);
      return `<div class="fb-row">
          <span class="today-ico ${status2 === "new" ? "tiger" : status2 === "replied" ? "ok" : ""}">${icon("chat")}</span>
          <div class="fb-copy">
            <b>${esc(feedbackKindLabel(f.kind))}${feedbackStatusBadge(status2)}</b>
            <div class="tiny dim">${esc(feedbackWho(f))} \xB7 ${esc(String(f.page || "#/welcome").replace(/^#/, ""))} \xB7 ${f.at ? timeAgo(f.at) : ""}</div>
            <div class="fb-word">${esc(f.text || "")}</div>
            ${f.photo ? `<details class="fb-shot"><summary><img src="${esc(f.photo)}" alt="" loading="lazy" decoding="async"><span>Picture attached \xB7 open</span></summary><img src="${esc(f.photo)}" alt="Picture attached to this note" loading="lazy" decoding="async"></details>` : ""}
            ${f.reply ? `<div class="fb-reply"><b>Office reply${f.reply.by ? ` \xB7 ${esc(f.reply.by)}` : ""}</b>${esc(f.reply.text || "")}<div class="tiny dim mt4">${f.reply.at ? fmtDateTime(f.reply.at) : ""}</div></div>` : ""}
          </div>
          <div class="fb-actions">
            ${status2 === "new" ? `<button class="btn xs ghost" type="button" data-action="feedback-read" data-id="${esc(f.id)}">${icon("check")}Mark read</button>` : ""}
            <button class="btn xs ${status2 === "replied" ? "ghost" : "subtle"}" type="button" data-action="feedback-reply" data-id="${esc(f.id)}">${icon("send")}${status2 === "replied" ? "Reply again" : "Reply"}</button>
          </div>
        </div>`;
    }).join("")}</div>` : emptyState("No feedback yet", "Every note sent from the app lands here with the page it came from, the person's role and their own words.", { icon: "chat" })}
      </div>`;
    const deletionQueue = s2.role === "admin" ? (Array.isArray(s2.cases) ? s2.cases : []).filter((c) => c && c.deletion && c.deletion.status === "requested") : [];
    const deletionCard = !deletionQueue.length ? "" : `<div class="card mb18">
        <div class="card-head"><h3>${icon("lock")}Account deletion requests</h3><div class="right">${badge(`${deletionQueue.length} waiting`, "warn")}</div></div>
        <div class="fb-list">${deletionQueue.map((c) => `<div class="fb-row">
          <span class="today-ico warn">${icon("lock")}</span>
          <div class="fb-copy">
            <b>${esc(c.deletion.name || c.deletion.email)}${badge("Waiting", "warn")}</b>
            <div class="tiny dim">${esc(c.deletion.email)} \xB7 ${esc(c.deletion.role || "account")} \xB7 case ${esc(c.id)} \xB7 ${c.deletion.at || c.openedAt ? timeAgo(c.deletion.at || c.openedAt) : ""}</div>
            <div class="fb-word">${esc(c.deletion.note || "No note added.")}</div>
          </div>
          <div class="fb-actions">
            <button class="btn xs subtle" type="button" data-action="deletion-approve" data-id="${esc(c.id)}">${icon("check")}Close account</button>
            <button class="btn xs ghost" type="button" data-action="deletion-decline" data-id="${esc(c.id)}">Keep account</button>
          </div>
        </div>`).join("")}</div>
        <div class="tiny dim mt10">Closing an account removes the sign-in on every device and the roster row. Jobs, invoices and the audit trail stay on the books, and the decision is written down with your name.</div>
      </div>`;
    return {
      title: "Inbox",
      eyebrow: "One place for what arrived",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${badge(`${items.length} item${items.length === 1 ? "" : "s"}`, "tiger")}${badge(`${unread} this week`, "muted")}${office2 && feedback.length ? badge(`${newFeedback} feedback`, newFeedback ? "warn" : "muted") : ""}</div><h1>Inbox</h1><div class="lede">Quote requests, job messages, customer tickets, feedback and notifications in one place, newest first. Open one and you land on the record that owns it.</div></div>
        <div class="actions">${office2 ? `<a class="btn ghost" href="#/quotes">${icon("inbox")}Quote requests</a><a class="btn ghost" href="#/customer-tickets">${icon("check")}Tickets</a>` : ""}${["worker", "customer"].includes(s2.role) ? "" : `<a class="btn ghost" href="#/messenger">${icon("chat")}Messenger</a>`}</div>
      </div>
      ${deletionCard}${feedbackCard}
      <div class="card">
        ${items.length ? items.slice(0, 80).map((x) => `<a class="inbox-row" href="${esc(x.href)}">
          <span class="today-ico ${esc(x.tone || "")}">${icon(x.icon)}</span>
          <span class="inbox-copy"><b>${esc(x.title)}</b><em>${esc(x.body || "")}</em></span>
          <span class="inbox-meta"><span class="badge muted">${esc(x.kind)}</span><span class="tiny dim">${x.at ? timeAgo(x.at) : ""}</span></span>
        </a>`).join("") : `<div class="empty"><b>Inbox empty</b>New quote requests, messages and tickets will appear here.</div>`}
      </div>`
    };
  }
  var timelineDate = (value) => {
    const d = new Date(value || 0);
    return Number.isFinite(d.getTime()) ? d : null;
  };
  function customerTimeline(key) {
    const s2 = get();
    const decoded = decodeURIComponent(String(key || "")).trim();
    const customer = (s2.customers || []).find((c) => String(c.email || "").toLowerCase() === decoded.toLowerCase()) || (s2.customers || []).find((c) => String(c.id || "") === decoded) || (s2.customers || []).find((c) => String(c.name || "").toLowerCase() === decoded.toLowerCase());
    const email = String(customer?.email || decoded).toLowerCase();
    const name = String(customer?.name || "").toLowerCase();
    /* An empty email must never match every record with no customer email:
       that would put the whole office's history on an unnamed timeline. */
    const matches = (x) => {
      const ce = String(x?.customerEmail || "").toLowerCase();
      if (ce) return ce === email;
      return Boolean(name) && String(x?.customer || "").toLowerCase() === name;
    };
    const events2 = [];
    const push = (at, title, body, href, ic, tone = "") => {
      const d = timelineDate(at);
      if (!d) return;
      events2.push({ at: d, title, body, href, icon: ic, tone });
    };
    (s2.roofing?.estimates || []).filter(matches).forEach((e) => {
      push(e.at, `Estimate ${e.id}`, `${tradeLabel(e)} \xB7 ${money(e.estimate || 0)} \xB7 ${e.address || ""}`, "#/quote-portal", "file", "tiger");
      if (e.quoteId) push(e.sentAt || e.quotedAt, `Quote ${e.quoteId} sent`, `Emailed to ${e.customerEmail || email}`, "#/quote-portal", "send", "viking");
      if (e.signedAt) push(e.signedAt, `Quote ${e.quoteId || e.id} accepted`, `Signed by ${e.signedBy || customer?.name || "customer"}`, e.woId ? `#/job/${e.woId}` : "#/quote-portal", "check", "ok");
    });
    (s2.roofing?.workOrders || []).filter(matches).forEach((w) => {
      push(w.createdAt, `Work order ${w.id} opened`, `${w.address || ""}, ${w.city || ""} \xB7 ${money(w.estimate || 0)}`, `#/job/${w.id}`, "hammer", "tiger");
      if (w.auction?.postedAt) push(w.auction.postedAt, `${w.id} sent to auction`, `${w.auction.bids?.length || 0} partner${w.auction.bids?.length === 1 ? "" : "s"} bidding`, `#/job/${w.id}`, "gavel", "viking");
      if (w.auction?.awardedAt) push(w.auction.awardedAt, `${w.id} awarded`, `Winning partner chosen from sealed bids`, `#/job/${w.id}`, "check", "ok");
      if (w.contractorPaidAt && s2.role !== "sales") push(w.contractorPaidAt, `${w.id} crew paid`, "Labour released and job closed", `#/job/${w.id}`, "wallet", "ok");
      (w.crewChat || []).forEach((m) => push(m.at, `Message on ${w.id}`, `${m.author || "Crew"}: ${m.body || ""}`, `#/job-chat/${w.id}`, "chat", "muted"));
    });
    (s2.invoices || []).filter(matches).forEach((i) => {
      push(i.issued || i.at, `Invoice ${i.id} issued`, `${money(i.total || i.amount || 0)} incl GST`, `#/job/${i.woId || ""}`, "bill", "warn");
      if (i.paidAt) push(i.paidAt, `Invoice ${i.id} paid`, `${money(i.total || i.amount || 0)} received`, "#/roofing-documents/receipts", "check", "ok");
    });
    (s2.roofing?.documents || []).filter((d) => matches(d) && !(s2.role === "sales" && d.kind === "payout")).forEach((d) => push(d.at, d.name || d.id, d.typeLabel || d.kind || "Document", "#/roofing-documents", "file", "muted"));
    /* Only this customer's own notices, and only the ones their role may read:
       a contractor-only "you won" notice is not a sales associate's history. */
    (s2.alerts || []).filter((a) => email && String(a.customerEmail || "").toLowerCase() === email && (!a.roles || a.roles.includes(s2.role))).forEach((a) => push(a.at, a.title, a.body, a.link || "#/today", a.icon || "bell", a.tone));
    events2.sort((a, b) => b.at - a.at);
    /* A sales associate reads the customer's history, not what the partner was paid. */
    const events3 = s2.role === "sales" ? events2.filter((e) => !/holdback|payment papers|payment receipt|payout|contractor paid|crew paid|partner subcontractor agreement|contract labour/i.test(`${e.title || ""} ${e.body || ""}`)) : events2;
    const label = customer?.name || decoded || "Customer";
    const wos = (s2.roofing?.workOrders || []).filter(matches);
    const open = wos.filter((w) => !w.contractorPaidAt);
    return {
      title: "Customer timeline",
      eyebrow: "One customer \xB7 one history",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${badge(customer?.email || decoded, "tiger")}${open.length ? badge(`${open.length} open`, "warn") : badge("All closed", "ok")}</div><h1>${esc(label)}</h1><div class="lede">${customer?.address ? `${esc(customer.address)}${customer.city ? `, ${esc(customer.city)}` : ""} \xB7 ` : ""}Every quote, job, invoice, document and message for this customer, newest first.</div></div>
        <div class="actions"><a class="btn ghost" href="#/sales-customers">${icon("users")}Customer book</a><a class="btn ghost" href="#/inbox">${icon("inbox")}Inbox</a></div>
      </div>
      <div class="grid g4 mb18">
        ${stat({ k: "Quotes", v: String((s2.roofing?.estimates || []).filter(matches).length), s: "Sent or saved" })}
        ${stat({ k: "Work orders", v: String(wos.length), s: `${open.length} still open` })}
        ${stat({ k: "Invoices", v: String((s2.invoices || []).filter(matches).length), s: "Issued on this account" })}
        ${stat({ k: "Documents", v: String((s2.roofing?.documents || []).filter((d) => matches(d) && !(s2.role === "sales" && d.kind === "payout")).length), s: "Filed on the jobs" })}
      </div>
      <div class="card">
        ${events3.length ? `<div class="timeline">${events3.map((e) => `<div class="timeline-row">
          <span class="timeline-dot ${esc(e.tone || "")}">${icon(e.icon)}</span>
          <div class="timeline-body"><a href="${esc(e.href)}"><b>${esc(e.title)}</b></a><div>${esc(e.body || "")}</div><div class="tiny dim mt4">${fmtDateTime(e.at)}</div></div>
        </div>`).join("")}</div>` : `<div class="empty"><b>No history yet</b>This customer has no quote, job, invoice or document on file.</div>`}
      </div>`
    };
  }
  /* Feedback sent from anywhere in the app: the office reads it in the inbox,
     marks it read, and answers it. A signed-in sender gets the answer in their
     own inbox; a guest note keeps the reply on the note itself. */
  var feedbackStatus = (f) => f && f.status ? String(f.status) : "new";
  var feedbackKindLabel = (kind) => ({ problem: "Something is off", idea: "An idea", praise: "A compliment", note: "Note" })[kind] || "Feedback";
  var feedbackStatusBadge = (status2) => status2 === "replied" ? badge("Replied", "ok") : status2 === "read" ? badge("Read", "muted") : badge("New", "warn");
  var feedbackWho = (f) => f.by ? `${f.by} \xB7 ${f.role || "signed in"}` : `Sent from this browser${f.role && f.role !== "guest" ? ` \xB7 ${f.role}` : ""}`;
  var feedbackById = (id) => (Array.isArray(get().feedback) ? get().feedback : []).find((f) => String(f.id) === String(id));
  var officeOnly2 = () => ["sales", "admin"].includes(get().role);
  var handlers5 = {
    "feedback-read": (id) => {
      if (!officeOnly2()) return toast("Office only", "Feedback replies are for the office.", "warn");
      const f = feedbackById(id);
      if (!f) return toast("That note is gone", "It is no longer in this browser.", "warn");
      f.status = "read";
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "feedback-reply": (id) => {
      if (!officeOnly2()) return toast("Office only", "Feedback replies are for the office.", "warn");
      const f = feedbackById(id);
      if (!f) return toast("That note is gone", "It is no longer in this browser.", "warn");
      openModal({
        title: "Reply to feedback",
        subtitle: `${feedbackKindLabel(f.kind)} \xB7 ${feedbackWho(f)}`,
        body: `<input type="hidden" id="fb-reply-id" value="${esc(f.id)}">
          <div class="note mb14" style="white-space:pre-wrap">${esc(f.text || "")}</div>
          <label class="field" for="fb-reply-text"><span>Your reply</span><textarea id="fb-reply-text" rows="4" required placeholder="What changed, what happens next, or a thank you."></textarea><em>${f.by ? `This lands in ${esc(f.by)}'s own inbox.` : "Guest feedback has no account to reach, so the reply is kept on the note."}</em></label>`,
        action: "feedback-reply-send",
        submitLabel: "Send reply"
      });
    },
    "feedback-reply-send": () => {
      if (!officeOnly2()) return toast("Office only", "Feedback replies are for the office.", "warn");
      const f = feedbackById(document.getElementById("fb-reply-id")?.value);
      const text = String(document.getElementById("fb-reply-text")?.value || "").trim();
      if (!text) return;
      if (!f) return toast("That note is gone", "It is no longer in this browser.", "warn");
      const at = (/* @__PURE__ */ new Date()).toISOString();
      const s2 = get();
      f.reply = { text: text.slice(0, 1200), at, by: s2.profile?.email || s2.auth?.email || "" };
      f.status = "replied";
      const delivered = Boolean(f.by);
      if (delivered) {
        s2.alerts = Array.isArray(s2.alerts) ? s2.alerts : [];
        const mail = String(f.by || "").toLowerCase();
        const staff = (s2.staffAccounts || []).find((x) => x && String(x.email || "").toLowerCase() === mail);
        const sales = f.role === "sales" ? (s2.roofing?.salesStaff || []).find((x) => x && String(x.email || "").toLowerCase() === mail) : null;
        const notice = {
          at,
          title: "Reply to your feedback",
          body: f.reply.text,
          icon: "chat",
          tone: "tiger",
          roles: [f.role || "customer"],
          customerEmail: f.role === "customer" ? f.by : "",
          link: "#/inbox"
        };
        if (f.role === "contractor" && staff?.refId) notice.contractorId = staff.refId;
        if (f.role === "sales") {
          const salesId = staff?.refId || sales?.id;
          if (salesId) notice.salesId = salesId;
        }
        s2.alerts.unshift(notice);
        if (s2.alerts.length > 300) s2.alerts.length = 300;
      }
      save();
      closeModal();
      toast(delivered ? "Reply sent" : "Reply saved", delivered ? "It is in their inbox now." : "Guest feedback has no account to reach, so the reply stays on the note.", delivered ? "ok" : "info");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "setup-done": (key) => {
      if (!["sales", "admin"].includes(get().role)) return toast("Office only", "Company setup is for sales and admins.", "warn");
      const s2 = get();
      const st = setupState();
      st.done[key] = true;
      save();
      toast("Setup step saved", "The checklist is updated.", "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

