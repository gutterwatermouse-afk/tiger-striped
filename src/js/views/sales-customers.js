  // files/js/views/sales-customers.js
  var clean5 = (v) => String(v == null ? "" : v).trim();
  var firstName2 = (name) => clean5(name).split(/\s+/)[0] || "there";
  var contactLinks = (c, associate) => {
    const subject = `Tiger Striped \u2014 ${c.address || c.name}`;
    const body = `Hi ${firstName2(c.name)}, this is ${firstName2(associate?.name)} from Tiger Striped about ${c.address || "your property"}.`;
    const mail = mailtoHref(c.email, subject, body);
    const text = smsHref(c.phone, body);
    return `<div class="flex wrap gap8">
    ${mail ? `<a class="btn xs ghost" href="${mail}">${icon("mail")}Email</a>` : ""}
    ${text ? `<a class="btn xs ghost" href="${text}">${icon("send")}Text</a>` : ""}
    ${c.phone ? `<a class="btn xs ghost" href="tel:${esc(c.phone.replace(/[^0-9+]/g, ""))}">${icon("phone")}Call</a>` : ""}
  </div>`;
  };
  var customerRow = (c, showAssociate) => {
    const stage = stageForCustomer(c);
    const latest = customerLatest(c);
    const a = customerSales(c);
    const count = messageCount(c);
    return `<a class="list-item contract-row" href="#/sales-customer/${esc(c.id)}">
    <div class="ico">${icon("user")}</div>
    <div class="main">
      <div class="t">${esc(c.name)} ${badge(stage.label, stage.tone)}</div>
      <div class="s">${esc(c.address || "No property address")}${c.city ? `, ${esc(c.city)}` : ""} \xB7 ${esc(c.email || "No email")}${c.phone ? ` \xB7 ${esc(c.phone)}` : ""}</div>
      <div class="s mt4">${latest ? `${esc(latest.label)} \xB7 ${timeAgo(latest.at)}` : "No activity yet"}${count ? ` \xB7 ${icon("chat")} ${count} saved message${count === 1 ? "" : "s"}` : ""}</div>
    </div>
    <div class="right">
      ${showAssociate ? `<div class="tiny dim">Associate</div><div class="small">${esc(a?.name || "Unassigned")}</div>` : ""}
      <div class="tiny dim mt4">${esc(c.id)}</div>
    </div>
  </a>`;
  };
  var timelineCard = (c) => {
    const events2 = customerEvents(c);
    return `<div class="card">
    <div class="card-head"><h3>${icon("clock")}All-time customer history</h3><div class="right">${badge(`${events2.length} records`, "muted")}</div></div>
    <div class="small muted">Every quote, auction, crew award, progress note, invoice, payment and saved message on this customer's file \u2014 newest first.</div>
    ${events2.length ? `<div class="timeline mt12">${events2.map((e, i) => `<div class="tl-item ${i === 0 ? "now" : "done"}">
      <span class="tl-dot"></span>
      <div>
        <div class="t">${icon(e.icon)} ${esc(e.label)}</div>
        <div class="s">${esc(e.detail)}</div>
        <div class="tiny dim mt2">${esc(fmtDateTime(e.at))} \xB7 ${esc(e.type)}</div>
      </div>
    </div>`).join("")}</div>` : emptyState("No history yet", "A quote request, call, auction or message will appear here automatically.")}
  </div>`;
  };
  var quotesAndJobs = (c) => {
    const quotes2 = customerQuotes(c);
    const orders = customerOrders(c);
    const invoices = customerInvoices(c);
    return `<div class="card">
    <div class="card-head"><h3>${icon("file")}Quotes &amp; jobs</h3><div class="right">${badge(`${quotes2.length} quote${quotes2.length === 1 ? "" : "s"} \xB7 ${orders.length} job${orders.length === 1 ? "" : "s"}`, "muted")}</div></div>
    ${quotes2.length ? `<div class="tiny dim mb6">Quote requests</div>${quotes2.map((q) => `<div class="list-item">
      <div class="ico">${icon("inbox")}</div><div class="main"><div class="t">${esc(q.trade || "Roofing")} \xB7 ${esc(q.address || "Address pending")}</div><div class="s">${esc(q.id)} \xB7 ${esc(q.status || "New")} \xB7 ${esc(fmtDate(q.at))}</div></div>
      <div class="right"><a class="btn xs ghost" href="#/quotes">Open</a></div>
    </div>`).join("")}` : ""}
    ${orders.length ? `<div class="tiny dim mb6 mt12">Work orders</div>${orders.map((w) => `<div class="list-item">
      <div class="ico">${icon("hammer")}</div><div class="main"><div class="t">${esc(w.id)} \xB7 ${esc(w.address)}</div><div class="s">${esc(w.trade || "roofing")} \xB7 ${esc(w.status || "draft")} \xB7 ${money(w.estimate)} \xB7 ${esc(fmtDate(w.createdAt))}</div></div>
      <div class="right"><a class="btn xs ghost" href="#/job/${esc(w.id)}">Job file</a></div>
    </div>`).join("")}` : ""}
    ${invoices.length ? `<div class="tiny dim mb6 mt12">Invoices</div>${invoices.map((inv) => `<div class="list-item">
      <div class="ico">${icon("bill")}</div><div class="main"><div class="t">${esc(inv.id)} ${badge(inv.status === "paid" ? "Paid" : inv.status === "escrow" ? "In escrow" : "Unpaid", inv.status === "paid" ? "ok" : inv.status === "escrow" ? "viking" : "warn")}</div><div class="s">${esc(inv.woId)} \xB7 issued ${esc(fmtDate(inv.issued))}${inv.status === "escrow" ? ` \xB7 in escrow${Number(inv.amountPaid) > 0 ? ` ${esc(money(inv.amountPaid))}` : ""}` : inv.paidAt ? ` \xB7 paid ${esc(fmtDate(inv.paidAt))}` : ` \xB7 due ${esc(fmtDate(inv.due))}`}</div></div>
      <div class="right num">${money(inv.total ?? round2((Number(inv.amount) || 0) + round2((Number(inv.amount) || 0) * 0.05)))}</div>
    </div>`).join("")}` : ""}
    ${!quotes2.length && !orders.length ? emptyState("No quote or job yet", "When this customer asks for a quote, the request and work order land here.") : ""}
  </div>`;
  };
  var threadCard = (c, associate) => {
    const thread = threadForCustomer(c);
    const messages = thread?.messages || [];
    return `<div class="card">
    <div class="card-head"><h3>${icon("chat")}Messenger with ${esc(c.name)}</h3><div class="right">${badge(`${messages.length} saved`, messages.length ? "ok" : "muted")}</div></div>
    <div class="small muted">Written messages stay on this customer's file permanently. The customer sees the same thread in their portal.</div>
    <div class="chat msg-chat" id="customer-messages">
      ${messages.length ? messages.map((m) => `<div class="msg ${m.from === "sales" ? "me" : ""}">
        <div class="avatar ${m.from === "sales" ? "tiger" : "viking"}" style="width:30px;height:30px;border-radius:9px;font-size:12.4px">${m.from === "sales" ? "You" : "C"}</div>
        <div><div class="who">${esc(m.author || (m.from === "sales" ? associate?.name || "Sales" : c.name))} \xB7 ${timeAgo(m.at)}</div><div class="bubble">${esc(m.body)}</div></div>
      </div>`).join("") : `<div class="note">No messages yet. Say hello, confirm the quote or give the customer the next step.</div>`}
    </div>
    <form class="chat-input" data-action="sales-customer-send">
      <input type="hidden" id="sc-customer" value="${esc(c.id)}">
      <input id="sc-body" placeholder="Message ${esc(firstName2(c.name))}\u2026" aria-label="Message ${esc(c.name)}" autocomplete="off">
      <button class="btn primary" type="submit">${icon("send")}Send</button>
    </form>
    <div class="flex wrap gap8 mt10">
      ${c.email ? `<a class="btn xs ghost" href="${mailtoHref(c.email, `Tiger Striped \u2014 ${c.address || c.name}`, `Hi ${firstName2(c.name)}, this is ${firstName2(associate?.name)} from Tiger Striped about ${c.address || "your property"}.`)}">${icon("mail")}Email instead</a>` : ""}
      ${c.phone ? `<a class="btn xs ghost" href="${smsHref(c.phone, `Hi ${firstName2(c.name)}, this is ${firstName2(associate?.name)} from Tiger Striped about ${c.address || "your property"}.`)}">${icon("send")}Text instead</a>` : ""}
      <button class="btn xs ghost" data-action="sales-log-contact" data-id="${esc(c.id)}">${icon("file")}Log an email or text</button>
    </div>
    <div class="tiny dim mt6">Email and text open your own mail or messages app. The Messenger thread above is the copy that stays saved here.</div>
  </div>`;
  };
  var detail = (c) => {
    const s2 = get();
    const a = customerSales(c);
    const contact = salesContact(a);
    const stage = stageForCustomer(c);
    const orders = customerOrders(c);
    const quotes2 = customerQuotes(c);
    const latest = customerLatest(c);
    const deliveries = customerDeliveries(c);
    return {
      title: `${c.name} \u2014 customer file`,
      eyebrow: "Sales customer book",
      html: `
      <div class="crumbs"><a href="#/sales-customers">Customer book</a> / ${esc(c.id)}</div>
      <div class="page-head">
        <div>
          <div class="flex wrap gap8 mb8">${badge("Customer file", "tiger")}${badge(stage.label, stage.tone)}${badge(`${orders.length} job${orders.length === 1 ? "" : "s"}`, "muted")}</div>
          <h1>${esc(c.name)}</h1>
          <div class="lede">${esc(c.address || "No property address")}${c.city ? `, ${esc(c.city)}` : ""} \xB7 ${esc(c.email || "No email on file")}${c.phone ? ` \xB7 ${esc(c.phone)}` : ""}</div>
        </div>
        <div class="actions">${contactLinks(c, a)}<a class="btn ghost" href="#/sales-customers">${icon("arrow-left")}All customers</a></div>
      </div>

      <div class="grid g-2-1">
        <div class="col gap16">
          ${timelineCard(c)}
          ${quotesAndJobs(c)}
        </div>
        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>${icon("user")}Customer details</h3><div class="right"><button class="btn xs subtle" data-action="sales-customer-details-open" data-id="${esc(c.id)}">${icon("user")}Edit</button></div></div>
            <div class="receipt">
              ${kv("Name", c.name)}
              ${kv("Email", c.email || "Not on file")}
              ${kv("Phone", c.phone || "Not on file")}
              ${kv("Property", c.address || "Not on file")}
              ${kv("City", c.city || "\u2014")}
              ${kv("Postal code", c.postal || "Not on file")}
              ${kv("Customer since", c.since || "\u2014")}
              ${kv("Review texts", c.reviewTextOptIn ? "Customer agreed" : "No agreement on file")}
              ${kv("Record", c.id)}
              ${cfCustomerRows(get(), c)}
            </div>
          </div>

          <div class="card" id="customer-tool-km" data-deliveries="${deliveries.length}">
            <div class="card-head"><h3>${icon("truck")}Tool delivery km</h3><div class="right">${badge(deliveries.length ? `${deliveries.length} delivery${deliveries.length === 1 ? "" : "ies"}` : "None yet", deliveries.length ? "tiger" : "muted")}</div></div>
            ${deliveries.length ? deliveries.map((r) => {
  const typed = Number(r.kmRequested ?? r.distanceKm ?? 0);
  const current = Number(r.distanceKm ?? 0);
  const pending = r.kmStatus === "pending";
  const total = Number(r.rate?.customerTotal ?? 0);
  return `<div class="receipt customer-delivery-km" data-request-id="${esc(r.id)}" data-km-status="${esc(pending ? "pending" : "accepted")}" data-km-typed="${typed.toFixed(1)}" data-km-current="${current.toFixed(1)}" data-km-changed="${r.kmChanged ? "1" : ""}">
                <div class="between wrap" style="gap:8px"><b>${esc(r.id)}</b>${badge(pending ? "km to confirm" : r.kmChanged ? "km changed" : "km confirmed", pending ? "warn" : r.kmChanged ? "tiger" : "ok")}</div>
                <div class="small muted mt4">${esc(r.pickupAddress || "")} \u2192 ${esc(r.dropoffAddress || "")}</div>
                <div class="mt6">
                  ${kv("Customer typed", `${typed.toFixed(1)} km`)}
                  ${kv("Distance on file", `${current.toFixed(1)} km`)}
                  ${kv("Status", esc(deliveryKmLine(r)))}
                  ${total > 0 ? kv("Customer total", money(total)) : ""}
                </div>
              </div>`;
}).join("") : `<div class="small muted">No tool delivery request is on file for this customer yet. The km shows here when the customer books a tool delivery.</div>`}
            <div class="btn-row mt10"><a class="btn xs ghost" href="#/tool-delivery">${icon("truck")}Open tool delivery</a></div>
          </div>

          <div class="card">
            <div class="card-head"><h3>${icon("star")}Your sales associate</h3><div class="right">${badge(a?.id || "Unassigned", "tiger")}</div></div>
            ${a ? `<div class="flex gap10" style="align-items:center"><span class="avatar tiger">${esc((a.name || "S").split(/\s+/).map((x) => x[0]).slice(0, 2).join(""))}</span><div><div style="font-weight:650">${esc(a.name)}</div><div class="tiny dim">${esc(a.region || "Alberta")} \xB7 ${esc(a.email || contact?.email || "")}</div></div></div>
            <div class="receipt mt12">${kv("Email", contact?.email || a.email || "Not on file")}${kv("Phone", contact?.phone || a.phone || "Not on file")}${kv("Associate", a.id)}</div>
            <div class="btn-row mt12">${contact?.email ? `<a class="btn xs ghost" href="${mailtoHref(contact.email, `Customer file \u2014 ${c.name}`, `Hi ${firstName2(a.name)}, a note about ${c.name} at ${c.address || "their property"}.`)}">${icon("mail")}Email associate</a>` : ""}${contact?.phone ? `<a class="btn xs ghost" href="${smsHref(contact.phone, `Customer file \u2014 ${c.name}`)}">${icon("send")}Text associate</a>` : ""}</div>` : `<div class="note">No associate is linked yet. The book assigns one automatically when the next quote or job is opened.</div>`}
          </div>

          <div class="card">
            <div class="card-head"><h3>${icon("home")}Address history</h3><div class="right">${badge(`${(c.addressHistory || []).length} change${(c.addressHistory || []).length === 1 ? "" : "s"}`, (c.addressHistory || []).length ? "tiger" : "muted")}</div></div>
            ${(c.addressHistory || []).length ? addressHistoryRows(c, 6) : `<div class="small muted">No address change has been made from the customer's portal yet.</div>`}
          </div>

          <div class="card">
            <div class="card-head"><h3>${icon("bell")}Latest update</h3><div class="right">${badge(latest ? timeAgo(latest.at) : "None", "muted")}</div></div>
            ${latest ? `<div class="small" style="font-weight:600">${esc(latest.label)}</div><div class="small muted mt4">${esc(latest.detail)}</div><div class="tiny dim mt6">${esc(fmtDateTime(latest.at))}</div>` : `<div class="small muted">No activity has been filed yet.</div>`}
            <div class="tiny dim mt10">${s2.role === "admin" ? "As administrator you can read every associate\u2019s customer file." : "This file is linked to you. The office can also read it."}</div>
          </div>
        </div>
      </div>

      ${threadCard(c, a)}
    `
    };
  };
  function salesCustomers(param) {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) {
      return {
        title: "Customer book",
        eyebrow: "Sales",
        html: `<div class="page-head"><div><h1>Customer book</h1><div class="lede">The sales desk keeps one file per customer.</div></div></div><div class="card"><div class="card-head"><h3>Sales and office only</h3><div class="right">${badge("Restricted", "muted")}</div></div><div class="small muted">The customer book opens for sales associates and administrators. Sign in with one of those accounts to open it.</div></div>`
      };
    }
    ensureCustomerBook();
    if (param) {
      const c = customerByAny(param);
      if (!c) return { title: "Customer not found", eyebrow: "Sales", html: `<div class="page-head"><div><h1>Customer not found</h1><div class="lede">That customer is not in the book.</div></div><a class="btn ghost" href="#/sales-customers">${icon("arrow-left")}All customers</a></div>` };
      if (s2.role !== "admin" && c.salesId !== mySalesAssociate().id) {
        return { title: "Customer file", eyebrow: "Sales", html: `<div class="page-head"><div><h1>That customer belongs to another associate</h1><div class="lede">Your book only opens your own customers. The office can open any file.</div></div><a class="btn ghost" href="#/sales-customers">${icon("arrow-left")}My customers</a></div>` };
      }
      return detail(c);
    }
    const me2 = s2.role === "admin" ? null : mySalesAssociate();
    const list2 = customersForSales(me2).slice().sort((x, y) => {
      const ax = customerLatest(x)?.at || "";
      const ay = customerLatest(y)?.at || "";
      return String(ay).localeCompare(String(ax));
    });
    const open = list2.filter((c) => ["Quote stage", "New lead"].includes(stageForCustomer(c).label)).length;
    const active = list2.filter((c) => ["In auction", "Auction prep", "Work in progress"].includes(stageForCustomer(c).label)).length;
    const done = list2.filter((c) => stageForCustomer(c).label === "Completed").length;
    const messages = list2.reduce((n4, c) => n4 + messageCount(c), 0);
    return {
      title: "Customer book",
      eyebrow: "Sales",
      html: `
      <div class="page-head">
        <div>
          <div class="flex wrap gap8 mb8">${badge("Sales customer book", "tiger")}${badge(s2.role === "admin" ? "All associates" : "Your customers", s2.role === "admin" ? "viking" : "ok")}${badge("Append-only history", "muted")}</div>
          <h1>${s2.role === "admin" ? "Every customer. Every handoff." : "Your customers, start to finish."}</h1>
          <div class="lede">Each customer is linked to a sales associate. Open a file to see every quote, auction, crew update, invoice, payment and saved message in one place.</div>
        </div>
        <div class="actions">${rowsMoreButton("customers")}<a class="btn ghost" href="#/sales-den">${icon("star")}Sales den</a></div>
      </div>

      <div class="grid g4 gap12">
        ${stat({ k: "Customers", v: String(list2.length), s: s2.role === "admin" ? "on every associate\u2019s book" : "linked to you" })}
        ${stat({ k: "Quote stage", v: String(open), s: "new or waiting on a quote" })}
        ${stat({ k: "Active jobs", v: String(active), s: "auction, award or work in progress" })}
        ${stat({ k: "Saved messages", v: String(messages), s: "customer conversations on file" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("users")}Customer files</h3><div class="right">${badge(`${list2.length} customer${list2.length === 1 ? "" : "s"}`, "muted")}</div></div>
        ${list2.length ? list2.map((c) => customerRow(c, s2.role === "admin")).join("") : emptyState("No customers yet", "A quote request or work order creates the customer file automatically.", { icon: "user", href: "#/quote", label: "Request the first quote" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("check")}What stays on the file</h3><div class="right">${badge("Permanent", "viking")}</div></div>
        <div class="grid g3 gap14">
          <div><div class="small" style="font-weight:650">Quote to completion</div><div class="small muted">The request, work order, auction, winning crew, daily progress, safety sign-offs, invoice and payment are assembled from the records already in the app.</div></div>
          <div><div class="small" style="font-weight:650">Two-way messages</div><div class="small muted">Messages sent from the customer portal and from this page land in the same thread. The customer gets a notification and the associate gets one back.</div></div>
          <div><div class="small" style="font-weight:650">Email and SMS</div><div class="small muted">The Email and Text buttons open the phone's own apps with the customer and property already filled in. Messenger keeps the in-app copy.</div></div>
        </div>
      </div>
    `
    };
  }
  var handlers18 = {
    "sales-log-contact": (id) => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return toast("Sales only", "Only the sales desk can log a customer message.", "warn");
      const c = customerByAny(id);
      if (!c) return toast("Customer not found", "Open the customer file and try again.", "warn");
      openModal({
        title: "Log an email or text",
        subtitle: `${c.name} \xB7 saved on the customer file`,
        action: "sales-log-contact-save",
        submitLabel: "Save to the file",
        body: `<input type="hidden" id="lc-customer" value="${esc(c.id)}">
        ${field({ label: "Channel", id: "lc-channel", type: "select", options: ["Email", "Text message"] })}
        ${field({ label: "Message you sent or received", id: "lc-body", type: "textarea", rows: 4, placeholder: "Paste the email or text so the next person can read it." })}
        <div class="note mt10">This keeps a copy on the customer's permanent history. It does not send anything or notify the customer.</div>`
      });
    },
    "sales-log-contact-save": () => {
      const c = customerByAny(val("lc-customer"));
      if (!c) return closeModal();
      const channel = val("lc-channel") || "Email";
      const res = sendCustomerThreadMessage(c, "sales", val("lc-body"), { notify: false, channel });
      if (!res.ok) return toast("Not saved", res.error, "warn");
      closeModal();
      toast("Copy saved", `${c.name}'s file now has the ${channel.toLowerCase()} record.`, "ok");
    },
    "sales-customer-send": () => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return toast("Sales only", "Only the sales desk can message a customer from this page.", "warn");
      const c = customerByAny(val("sc-customer"));
      const res = sendCustomerThreadMessage(c, "sales", val("sc-body"));
      if (!res.ok) return toast("Message not sent", res.error, "warn");
      toast("Message saved", `${c.name} has been notified in their customer portal.`, "ok");
    }
  };

