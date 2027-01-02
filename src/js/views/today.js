  // files/js/views/today.js
  var liveAuction = (w) => w?.auction?.status === "open" && (!w.auction.endsAt || new Date(w.auction.endsAt).getTime() > Date.now());
  var invoiceValue = (i) => Number(i.total) || round2((Number(i.amount) || 0) + round2((Number(i.amount) || 0) * 0.05));
  var estimateAccepted = (e) => Boolean(e.signedAt || e.quoteAcceptedAt);
  var myCustomer = (s2) => (s2.customers || []).find((c) => String(c.email || "").toLowerCase() === String(s2.customerSession || "").toLowerCase()) || null;
  var alertsFor = (s2) => (s2.alerts || []).filter((a) => {
    /* Driver tracking and geofence alerts go only to office roles and the
       assigned driver. Check this before the generic role filter, which would
       hide them from the assigned contractor. */
    if (a.driverId) {
      const driver = typeof tdActiveDriverForView === "function" ? tdActiveDriverForView(s2) : null;
      const driverVisible = typeof tdAlertDriverVisible === "function" ? tdAlertDriverVisible(a, s2, driver) : (["admin", "sales"].includes(s2.role) ? (!a.roles || a.roles.includes(s2.role)) : Boolean(driver && driver.id === a.driverId));
      if (driverVisible !== null) return driverVisible;
    }
    if (a.roles && !a.roles.includes(s2.role)) return false;
    if (s2.role === "contractor" && officeMoneyAlert(a)) return false;
    /* A crew login sees only notices written for crew. Office and partner
       alerts carry pay, invoices and fees, so they never reach a crew Today. */
    if (s2.role === "worker") return Boolean(a.roles && a.roles.includes("worker"));
    if (s2.role === "sales" && partnerPayAlert(a)) return false;
    /* A homeowner only ever sees alerts addressed to their own email. Office alerts
       carry no addressee, so they must not leak onto a customer's Today screen. */
    if (s2.role === "customer") {
      return Boolean(a.customerEmail) && String(a.customerEmail).toLowerCase() === String(s2.customerSession || "").toLowerCase();
    }
    if (a.customerEmail) {
      return s2.role === "customer" && String(a.customerEmail).toLowerCase() === String(s2.customerSession || "").toLowerCase();
    }
    if (a.salesId || a.salesEmail) {
      if (s2.role === "admin") return true;
      if (s2.role !== "sales") return false;
      const me2 = typeof mySalesAssociate === "function" ? mySalesAssociate() : null;
      const mail = String(s2.auth?.email || s2.profile?.email || s2.staffSession || "").toLowerCase();
      return Boolean(me2 && a.salesId && a.salesId === me2.id || a.salesEmail && String(a.salesEmail).toLowerCase() === mail);
    }
    /* A notice addressed to one crew belongs to that crew only: every partner sees
       their own jobs, never another partner's. */
    if (a.contractorId) {
      if (s2.role !== "contractor") return false;
      const me2 = s2.staffContractorId || currentPersona()?.contractorId || "C-04";
      return a.contractorId === me2;
    }
    return true;
  });
  var warrantyMissing = (s2) => (s2.roofing?.workOrders || []).filter((w) => (w.trade || "roofing") === "roofing" && (String(w.status) === "completed" || Boolean(w.completedAt)) && !w.warrantyRegistered);
  var billingMissing = (s2) => {
    const invoices = s2.invoices || [];
    return (s2.roofing?.workOrders || []).filter((w) => String(w.status) === "completed" && !invoices.some((i) => i.woId === w.id));
  };
  var jobPaidInFull = (s2, w) => {
    const mine = (s2.invoices || []).filter((i) => i && i.woId === w.id);
    return mine.length > 0 && mine.every((i) => i.status === "paid");
  };
  var crewUnpaid = (s2) => {
    const jobs = s2.roofing?.workOrders || [];
    const invoices = s2.invoices || [];
    return jobs.filter((w) => !w.contractorPaidAt && jobPaidInFull(s2, w)).map((job) => ({ inv: invoices.find((i) => i.woId === job.id), job }));
  };
  var reminderRow = (item) => `<div class="between wrap" style="gap:8px;padding:9px 0;border-bottom:1px solid var(--line)">
        <span style="min-width:0"><b>${esc(item.id)}</b> \xB7 ${esc(item.address)}<div class="tiny dim">${esc(item.sub)}</div></span>
        <span class="flex gap6 wrap" style="align-items:center;justify-content:flex-end">${item.action || ""}<a class="btn xs ghost" href="${esc(item.href)}">Open job</a></span>
      </div>`;
  var reminderSection = (title, note, rows, left, bulk) => rows.length ? `<div class="between wrap mt14" style="gap:8px;align-items:flex-end"><div style="min-width:0"><div class="eyebrow">${esc(title)}</div><div class="tiny dim">${esc(note)}</div></div>${bulk ? `<button class="btn xs ghost" data-action="${esc(bulk.action)}">${icon("check")}${esc(bulk.label)}</button>` : ""}</div>
      ${rows.map(reminderRow).join("")}${left ? `<div class="tiny dim mt6">${left}</div>` : ""}` : "";
  var remindersCard = (s2) => {
    const warranty = warrantyMissing(s2);
    const unbilled = billingMissing(s2);
    const crew = crewUnpaid(s2);
    const total = warranty.length + unbilled.length + crew.length;
    if (!total) return "";
    return `<div class="card" id="office-reminders">
      <div class="card-head"><h3>${icon("shield")}Office reminders</h3><div class="right">${badge(`${total} to finish`, "warn")}<button class="btn xs ghost" data-action="reminders-email">${icon("mail")}Email summary</button></div></div>
      <div class="small muted">Paperwork the office still owes on finished jobs. Each line drops off once it is done.</div>
      ${reminderSection("Shingle warranty details not recorded", "Keep the proof of purchase and product details. Standard shingle warranties do not need registration; extended system warranties have their own rules.", warranty.slice(0, 6).map((w) => ({
      id: w.id,
      address: w.address || "Property",
      sub: `${w.customer || "Customer"} \xB7 finished ${w.completedAt ? fmtDate(w.completedAt) : "on file"}${w.product ? ` \xB7 ${w.product}` : ""}`,
      action: `<button class="btn xs primary" data-action="warranty-record-open" data-id="${esc(w.id)}">${icon("file")}Record</button>`,
      href: `#/job/${w.id}`
    })), warranty.length > 6 ? `${warranty.length - 6} more are waiting \u2014 open the work orders list to pick them off.` : "")}
      ${reminderSection("Finished, not billed", "The job is signed off and no invoice exists for it yet.", unbilled.slice(0, 6).map((w) => ({
      id: w.id,
      address: w.address || "Property",
      sub: `${w.customer || "Customer"} \xB7 finished ${w.completedAt ? fmtDate(w.completedAt) : "on file"}`,
      href: `#/job/${w.id}`
    })), unbilled.length > 6 ? `${unbilled.length - 6} more are waiting \u2014 open the money page to bill them.` : "", { action: "reminders-bill-all", label: `Bill all ${unbilled.length}` })}
      ${reminderSection("Crew payments to release", "The customer has paid and the partner crew is still waiting for theirs.", crew.slice(0, 6).map(({ inv, job }) => ({
      id: job.id,
      address: job.address || "Property",
      sub: `${job.customer || inv.customer || "Customer"} \xB7 ${money(invoiceValue(inv))} paid${inv.paidAt ? ` ${fmtDate(inv.paidAt)}` : ""}`,
      href: `#/job/${job.id}`
    })), crew.length > 6 ? `${crew.length - 6} more are waiting \u2014 open the money page to release them.` : "", can("payouts") ? { action: "reminders-pay-all", label: `Release all ${crew.length}` } : null)}
    </div>`;
  };
  /* One short message the office can send itself each morning. */
  var remindersDigest = (s2) => {
    const warranty = warrantyMissing(s2);
    const unbilled = billingMissing(s2);
    const crew = crewUnpaid(s2);
    const total = warranty.length + unbilled.length + crew.length;
    const line = (w, extra) => `- ${w.id} \xB7 ${w.address || "Property"} \xB7 ${w.customer || "Customer"}${extra ? ` \xB7 ${extra}` : ""}`;
    const finished = (w) => (w.completedAt ? `finished ${fmtDate(w.completedAt)}` : "finished");
    const out = [`Morning \u2014 ${total} piece${total === 1 ? "" : "s"} of paperwork still open on finished jobs.`, ""];
    if (warranty.length) out.push(`Shingle warranty details not recorded (${warranty.length})`, ...warranty.slice(0, 10).map((w) => line(w, finished(w))), "");
    if (unbilled.length) out.push(`Finished, not billed (${unbilled.length})`, ...unbilled.slice(0, 10).map((w) => line(w, finished(w))), "");
    if (crew.length) out.push(`Crew payments to release (${crew.length})`, ...crew.slice(0, 10).map(({ inv, job }) => line(job, `${money(invoiceValue(inv))} paid${inv.paidAt ? ` ${fmtDate(inv.paidAt)}` : ""}`)), "");
    out.push("Open Today in Tiger Striped to clear them off the list.", "Tiger Striped office reminders");
    return { total, subject: `Tiger Striped \xB7 morning summary \xB7 ${fmtDate(todayISO())}`, body: out.join("\n") };
  };
  var row = (item) => `<div class="today-row">
  <span class="today-ico ${esc(item.tone || "")}">${icon(item.icon || "activity")}</span>
  <div class="today-copy">
    <a href="${esc(item.href || "#/today")}"><b>${esc(item.title)}</b></a>
    <div>${esc(item.sub || "")}</div>
    ${item.meta ? `<div class="tiny dim mt4">${esc(item.meta)}</div>` : ""}
  </div>
  <div class="today-right">
    ${item.value ? `<div class="today-value num">${esc(item.value)}</div>` : ""}
    ${item.action ? `<button class="btn xs ${item.action.tone || "ghost"}" data-action="${esc(item.action.name)}" data-id="${esc(item.action.id || "")}">${esc(item.action.label)}</button>` : `<a class="today-go" href="${esc(item.href || "#/today")}" aria-label="Open ${esc(item.title)}">\u203A</a>`}
  </div>
</div>`;
  var empty = (title, sub) => `<div class="empty today-empty"><b>${esc(title)}</b>${esc(sub)}</div>`;
  var mailTrouble = (m) => {
    const id = m.providerId || (typeof m.delivered === "string" ? m.delivered : "");
    const ev = id ? mailStatusFor(id) : null;
    const kind = ev ? ev.kind : "";
    if (kind === "bounced") return { reason: "Bounced", detail: ev && ev.detail || "The address rejected it." };
    if (kind === "complained") return { reason: "Marked spam", detail: ev && ev.detail || "The customer marked it as spam." };
    if (kind === "failed") return { reason: "Failed", detail: ev && ev.detail || "The mail service could not take it." };
    if (m.deliveryError) return { reason: "Never sent", detail: `Not sent: ${m.deliveryError}` };
    if (m.simulated && !m.delivered) return { reason: "Never sent", detail: "Filed in the portal only \u2014 no email ever left." };
    return null;
  };
  var callList = (s2) => {
    const messages = [...s2.roofing?.emails || []].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0));
    const people = /* @__PURE__ */ new Map();
    messages.forEach((m) => {
      const key = String(m.to || m.customer || m.id || "").toLowerCase();
      if (!key) return;
      const trouble = mailTrouble(m);
      let p = people.get(key);
      if (!p) {
        p = { key, to: m.to || "", customer: m.customer || "Customer", count: 0, trouble: [], newest: trouble, last: null, at: "", oldestAt: "", jobs: [], subjects: [] };
        people.set(key, p);
      }
      if (p.count === 0) p.newest = trouble;
      p.count += 1;
      if (!trouble) return;
      if (!p.last) p.last = { woId: m.woId || "", subject: m.subject || "", body: m.body || "" };
      if (!p.at) p.at = m.at || "";
      p.oldestAt = m.at || p.oldestAt;
      p.trouble.push(trouble);
      if (m.woId && !p.jobs.includes(m.woId)) p.jobs.push(m.woId);
      if (m.subject && !p.subjects.includes(m.subject)) p.subjects.push(m.subject);
    });
    const callLog = s2.roofing && s2.roofing.callLog || {};
    return [...people.values()].filter((p) => p.newest).map((p) => ({
      key: p.key,
      to: p.to,
      customer: p.customer,
      called: callLog[p.key] || null,
      last: p.last,
      count: p.trouble.length,
      total: p.count,
      reason: p.newest.reason,
      detail: p.newest.detail,
      at: p.at,
      oldestAt: p.oldestAt,
      jobs: p.jobs,
      subjects: p.subjects
    })).sort((a, b) => b.count - a.count || new Date(b.at || 0) - new Date(a.at || 0));
  };
  var accountFor = (s2, r) => {
    const name = String(r.customer || "").trim().toLowerCase();
    const byName = (list2) => (list2 || []).find((x) => String(x.name || "").trim().toLowerCase() === name);
    const byEmail2 = (list2) => (list2 || []).find((x) => String(x.email || "").toLowerCase() === String(r.to || "").toLowerCase());
    const customer = byName(s2.customers) || byEmail2(s2.customers);
    if (customer) return { record: customer, list: "customer" };
    const quote2 = byName(s2.roofing?.quoteRequests) || byEmail2(s2.roofing?.quoteRequests);
    if (quote2) return { record: quote2, list: "quote" };
    return null;
  };
  var addressOnFile = (s2, r) => {
    const found = accountFor(s2, r);
    return String(found && found.record.email || r.to || "").trim();
  };
  var fixingKey = null;
  var callListCard = (s2) => {
    const all = callList(s2);
    const list2 = all.filter((r) => !r.called || r.count > (Number(r.called.count) || 0));
    const called = all.filter((r) => !list2.includes(r));
    const total = list2.reduce((n4, r) => n4 + r.count, 0);
    const phoneFor = (email) => {
      const c = (s2.customers || []).find((x) => String(x.email || "").toLowerCase() === String(email || "").toLowerCase());
      return c && c.phone || "";
    };
    return `<div class="card mt18" id="call-list">
    <div class="card-head"><h3>${icon("bell")}Customers to call</h3><div class="right">${list2.length ? badge(`${list2.length} to call`, "bad") : badge("Nobody waiting", "ok")}</div></div>
    ${list2.length ? `<div class="small muted mb12">These customers never got their email${total > list2.length ? ` \u2014 ${total} messages bounced or never left, across ${list2.length} customer${list2.length === 1 ? "" : "s"}` : ""}. Everything is still in their portal, but a call today beats a second email, and the address on file may need fixing before the next reminder goes out.</div>
      ${list2.map((r) => {
      const phone = phoneFor(r.to);
      const job2 = r.jobs[0];
      const current = addressOnFile(s2, r);
      const corrected = Boolean(current && r.to && current.toLowerCase() !== String(r.to).toLowerCase());
      const editing = fixingKey === r.key;
      return `<div style="padding:9px 0;border-bottom:1px solid var(--line)">
          <div class="between wrap" style="gap:10px">
            <span style="min-width:0">
              <b>${esc(r.customer)}</b> ${badge(r.reason, "bad")}${r.count > 1 ? ` ${badge(`${r.count} messages`, "warn")}` : ""}${corrected ? ` ${badge("Address fixed", "ok")}` : ""}
              <div class="tiny dim">${esc(current || "No address on file")}${r.detail ? ` \xB7 ${esc(r.detail)}` : ""}${r.at ? ` \xB7 ${esc(timeAgo(r.at))}` : ""}</div>
              <div class="tiny dim">${esc(r.subjects[0] || "Customer message")}${r.count > 1 ? ` \xB7 last of ${r.count}` : ""}${r.jobs.length ? ` \xB7 ${esc(r.jobs.join(", "))}` : ""}</div>
            </span>
            <span class="flex gap6 wrap" style="align-items:center;justify-content:flex-end">
              ${phone ? `<a class="btn xs ghost" href="tel:${esc(String(phone).replace(/[^0-9+]/g, ""))}">${icon("phone")}Call ${esc(phone)}</a>` : ""}
              ${job2 ? `<a class="btn xs subtle" href="#/job/${esc(job2)}">Open job</a>` : ""}
              ${corrected ? `<button class="btn xs primary" data-action="call-resend" data-id="${esc(r.key)}" title="Send the last message to the corrected address">${icon("send")}Resend</button>` : ""}
              <button class="btn xs ghost" data-action="call-fix" data-id="${esc(r.key)}" title="Correct the customer's email address">${icon("mail")}Fix email</button>
              <button class="btn xs ${corrected ? "subtle" : "primary"}" data-action="call-done" data-id="${esc(r.key)}" title="Tick off once you have rung them">${icon("check")}Called</button>
            </span>
          </div>
          ${editing ? `<div class="flex gap6 wrap mt8" style="align-items:center">
            <input class="input" id="call-fix-email" type="email" value="${esc(current)}" placeholder="name@example.com" aria-label="New email address for ${esc(r.customer)}" style="max-width:280px">
            <button class="btn xs primary" data-action="call-fix-save" data-id="${esc(r.key)}">${icon("check")}Save address</button>
            <button class="btn xs subtle" data-action="call-fix-cancel">Cancel</button>
          </div>` : ""}
        </div>`;
    }).join("")}` : `<div class="tiny dim">${icon("check")} ${called.length ? "Everyone whose email failed has been called, and nothing new has bounced since." : "No bounced or unsent email is on record. Messages with no delivery report yet are not counted either way."}</div>`}
    ${called.length ? `<div class="tiny dim mt12" style="border-top:1px solid var(--line);padding-top:10px">
      ${icon("phone")} Already called${called.length > 1 ? ` (${called.length})` : ""}:
      ${called.map((r) => `<span style="display:inline-flex;align-items:center;gap:6px;margin-right:14px">${esc(r.customer)}${r.called && r.called.at ? ` \xB7 ${esc(timeAgo(r.called.at))}` : ""}<button class="btn xs subtle" data-action="call-undo" data-id="${esc(r.key)}" title="Put them back on the list">Undo</button></span>`).join("")}
    </div>` : ""}
    <div class="tiny dim mt10">Bounce and failure reports come from the mail service; a message with no report yet is not counted here. A customer drops off this list when a later message reaches them, or when you tick them off as called \u2014 a fresh bounce puts them back.</div>
  </div>`;
  };
  var mailCard = () => {
    const st = cachedMailStatus();
    const live2 = typeof mailIsLive === "function" ? mailIsLive(st) : Boolean(st && st.configured && st.mode !== "postbox" && (st.provider === "smtp" || st.domainVerified || st.testSender));
    const postbox = Boolean(st && st.mode === "postbox");
    const tone = !st ? "muted" : live2 ? "ok" : "warn";
    const label = !st ? "Not checked" : live2 ? "Connected" : postbox ? "Not delivering" : st.configured ? "Finish the setup" : "Not connected";
    const detail2 = !st ? "Check the connection to see whether customer email is live." : !st.configured || postbox ? "Email is not connected, so quotes, invoices and reminders are filed in the app and the customer portal only. Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server, then check again." : live2 ? `Sending as ${st.address || "your verified address"}${st.testSender ? " \u2014 the Resend test sender, which only reaches the account owner" : ""}. Quotes, invoices, receipts and reminders leave from here.` : `The key works, but ${st.domain || "the sending domain"} is not verified yet. Verify it at resend.com/domains, then check again.`;
    return `<div class="card mt18" id="mail-connection">
    <div class="card-head"><h3>${icon("send")}Customer email</h3><div class="right">${badge(label, tone)}</div></div>
    <div class="small muted">${esc(detail2)}</div>
    ${st && st.error ? `<div class="note bad mt10">${icon("alert")} ${esc(st.error)}</div>` : ""}
    ${st && st.domains && st.domains.length ? `<div class="tiny dim mt8">Domains on this key: ${st.domains.map((d) => `${esc(d.name)} (${esc(d.status)})`).join(" \xB7 ")}</div>` : ""}
    <div class="flex gap8 wrap mt12" style="align-items:center">
      <button class="btn xs ghost" data-action="mail-check">${icon("check")}Check connection</button>
      <input class="input" id="mail-test-to" type="email" placeholder="you@yourcompany.ca" style="max-width:230px" aria-label="Send the test email to">
      <button class="btn xs subtle" data-action="mail-test">${icon("send")}Send test email</button>
    </div>
  </div>`;
  };
  var handlers6 = {
    "mail-check": async () => {
      const st = await mailStatus();
      const live2 = typeof mailIsLive === "function" ? mailIsLive(st) : Boolean(st.configured && st.mode !== "postbox" && (st.provider === "smtp" || st.domainVerified || st.testSender));
      if (live2) return toast("Customer email is connected", `Sending as ${st.address}.`, "ok");
      if (st.mode === "postbox") return toast("Customer email is not delivering yet", "Messages are filed in the site postbox only. Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server, then check again.", "warn");
      if (!st.configured) return toast("Customer email is not connected yet", "Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server, then check again.", "warn");
      toast("The key works \u2014 finish the domain", st.error || `Verify ${st.domain || "the sending domain"} at resend.com/domains.`, "warn");
    },
    /* Ticked off the Customers to call list: rung, even if the email is still
       broken. A new bounce for the same customer undoes it. */
    "call-done": (id) => {
      const s2 = get();
      const key = String(id || "");
      const p = callList(s2).find((r) => r.key === key);
      if (!p) return toast("Not on the call list", "That customer is not waiting on a call.", "info");
      s2.roofing.callLog = s2.roofing.callLog || {};
      s2.roofing.callLog[key] = {
        at: (/* @__PURE__ */ new Date()).toISOString(),
        by: (currentPersona() || {}).name || "Office",
        count: p.count,
        customer: p.customer
      };
      save();
      toast("Marked as called", `${p.customer} \xB7 ${p.count} message${p.count === 1 ? "" : "s"} off the list. A new bounce puts them back.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* Correct the address on the customer's own record, so every future message
       goes to the right place. The old failed address stays in the message history. */
    "call-fix": (id) => {
      fixingKey = String(id || "");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "call-fix-cancel": () => {
      fixingKey = null;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "call-fix-save": (id) => {
      const s2 = get();
      const r = callList(s2).find((x) => x.key === String(id || ""));
      if (!r) return toast("Not on the call list", "That customer is no longer waiting.", "info");
      const next = String(document.getElementById("call-fix-email")?.value || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(next)) {
        return toast("That address is not complete", "Type the whole address, like name@example.com.", "warn");
      }
      const found = accountFor(s2, r);
      if (found) {
        found.record.email = next;
      } else {
        s2.customers = s2.customers || [];
        s2.customers.push({ id: uid("CUS"), name: r.customer, email: next, phone: "", address: "", city: "" });
      }
      const broken = String(r.to || "").toLowerCase();
      [s2.customers, s2.roofing && s2.roofing.quoteRequests].forEach((list2) => (list2 || []).forEach((x) => {
        if (String(x.email || "").toLowerCase() === broken && (!found || x !== found.record)) x.email = next;
      }));
      save();
      fixingKey = null;
      toast("Address saved", `${r.customer} is now ${next}. Press Resend to send the last message there.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* Send the last failed message again, to the corrected address. It is a real
       send, recorded like any other, so a second bounce keeps them on the list. */
    "call-resend": (id) => {
      const s2 = get();
      const r = callList(s2).find((x) => x.key === String(id || ""));
      if (!r) return toast("Nothing to resend", "That customer is no longer waiting on a call.", "info");
      const to = addressOnFile(s2, r);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast("Add the right address first", "Use Fix email, then resend.", "warn");
      if (to.toLowerCase() === String(r.to || "").toLowerCase()) return toast("That is the address that failed", "Correct it with Fix email first, then resend.", "warn");
      const last = r.last || {};
      s2.roofing.emails = s2.roofing.emails || [];
      const email = {
        id: uid("MAIL"),
        key: `resend|${r.key}|${Date.now()}`,
        woId: last.woId || r.jobs[0] || "",
        to,
        customer: r.customer,
        subject: last.subject || "Your Tiger Striped message",
        body: last.body || `Hello ${r.customer},`,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        by: (currentPersona() || {}).name || "Office",
        simulated: true,
        resend: true
      };
      s2.roofing.emails.unshift(email);
      deliverRecordedEmail(email);
      save();
      toast("Sent again", `${r.customer} \xB7 ${last.subject || "the last message"} went to ${to}. If it fails again they stay on the list.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "call-undo": (id) => {
      const s2 = get();
      const key = String(id || "");
      if (s2.roofing && s2.roofing.callLog) delete s2.roofing.callLog[key];
      save();
      toast("Back on the call list", "They show again while their email is still failing.", "info");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* Clear a whole group at once. Invoices are safe to create in bulk; crew
       payments go through the same release as a single payment, after a confirm. */
    "reminders-bill-all": () => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return toast("Office only", "Only the office can bill finished jobs.", "warn");
      const jobs = billingMissing(s2);
      if (!jobs.length) return toast("Nothing to bill", "Every finished job already has an invoice.", "info");
      let made = 0;
      jobs.forEach((w) => {
        try {
          if (ensureInvoice(w)) made += 1;
        } catch (err) {
          console.warn("Could not bill", w.id, err);
        }
      });
      save();
      toast("Invoices created", `${made} invoice${made === 1 ? "" : "s"} for finished jobs. They are waiting on the money page.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "reminders-pay-all": () => {
      const s2 = get();
      if (!can("payouts")) return toast("Administrator only", "Partner payments are released by an administrator.", "warn");
      const rows = crewUnpaid(s2);
      if (!rows.length) return toast("Nothing to release", "Every paid job has its crew payment released.", "info");
      const cashFor = (job) => {
        const amount = round2(contractValueFor(job));
        return round2(amount - round2(amount * CREW_HOLDBACK_RATE));
      };
      const total = round2(rows.reduce((n4, { job }) => n4 + cashFor(job), 0));
      openModal({
        title: "Release crew payments",
        subtitle: `${rows.length} job${rows.length === 1 ? "" : "s"} \xB7 ${money(total)} by direct deposit`,
        action: "reminders-pay-all-confirm",
        submitLabel: `Release ${money(total)}`,
        danger: true,
        body: `<div class="note">Each job pays its labour contract less the ${Math.round(CREW_HOLDBACK_RATE * 100)}% holdback held for 30 days. Only an administrator can approve payouts.</div>
        <div class="receipt mt14">${rows.map(({ job }) => {
        const c = job.auction?.winnerId ? contractorById(job.auction.winnerId) : null;
        return kv(`${job.id} \xB7 ${job.address || "Property"}`, `${esc(c ? c.company || c.name : "Winning contractor")} \xB7 ${money(cashFor(job))}`);
      }).join("")}</div>`
      });
    },
    "reminders-pay-all-confirm": () => {
      const s2 = get();
      if (!can("payouts")) {
        closeModal();
        return toast("Administrator only", "Partner payments are released by an administrator.", "warn");
      }
      const rows = crewUnpaid(s2);
      let paid = 0;
      let cash = 0;
      const failed = [];
      rows.forEach(({ job }) => {
        let res = null;
        try {
          res = releaseContractorPayment(job);
        } catch (err) {
          res = { ok: false, title: "Could not release", note: String(err && err.message ? err.message : err), tone: "bad" };
        }
        if (res && res.ok) {
          paid += 1;
          cash = round2(cash + res.cash);
        } else {
          failed.push({ job, res: res || { ok: false, title: "Could not release", note: "No answer from the payout.", tone: "bad" } });
        }
      });
      closeModal();
      if (!paid) {
        const f = failed[0];
        return toast(
          f ? f.res.title : "Nothing to release",
          f ? `${f.job.id}: ${f.res.note}${failed.length > 1 ? ` · ${failed.length} jobs were not released` : ""}` : "Every paid job already has its crew payment released.",
          f ? f.res.tone : "info"
        );
      }
      if (failed.length) {
        const why = failed.slice(0, 3).map((f) => `${f.job.id}: ${f.res.title}`).join(" \u00B7 ");
        toast(`Released ${paid} of ${rows.length} crew payments`, `${money(cash)} sent by direct deposit. ${failed.length} not released \u2014 ${why}${failed.length > 3 ? ` \u00B7 +${failed.length - 3} more` : ""}.`, "warn");
      } else {
        toast("Crew payments released", `${money(cash)} to ${paid} job${paid === 1 ? "" : "s"} by direct deposit \u00B7 receipts saved in documents.`, "ok");
      }
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    /* Email the office the morning summary: finished jobs still waiting on a
       warranty record, an invoice or a crew payment, in one short message. */
    "reminders-email": async () => {
      const s2 = get();
      if (!["sales", "admin"].includes(s2.role)) return toast("Office only", "Only the office can send the summary.", "warn");
      const digest = remindersDigest(s2);
      if (!digest.total) return toast("Nothing to send", "Every finished job is squared away.", "info");
      const to = String(s2.roofing?.email || s2.ownerEmail || s2.profile?.email || s2.auth?.email || "").trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return toast("Add the office email first", "Set the company email on the office profile, then send the summary.", "warn");
      s2.roofing.emails = s2.roofing.emails || [];
      const email = {
        id: uid("MAIL"),
        key: `office-summary|${todayISO()}`,
        step: "office-summary",
        stepLabel: "Morning summary",
        to,
        customer: "Office",
        subject: digest.subject,
        body: digest.body,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        by: (currentPersona() || {}).name || "Office",
        simulated: true
      };
      s2.roofing.emails.unshift(email);
      save();
      const out = await deliverRecordedEmail(email);
      if (out && out.ok) {
        const status = cachedMailStatus();
        const filed = status && status.mode === "postbox";
        toast("Summary sent", `${digest.total} open item${digest.total === 1 ? "" : "s"} to ${to}.${filed ? " It is filed in the app mailbox \u2014 add a mail key to send it outside." : ""}`, "ok");
      } else {
        const link = mailtoHref(to, digest.subject, digest.body);
        if (link) window.location.href = link;
        toast("Summary saved", `It is in the mail log and a draft just opened for ${to}.`, "warn");
      }
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "mail-test": async () => {
      const input = document.getElementById("mail-test-to");
      const to = input ? input.value.trim() : "";
      const out = await sendTestEmail(to);
      if (out.ok) return toast("Test email sent", `Check ${to}. Quotes, invoices and reminders now leave the app the same way.`, "ok");
      const known = {
        "not-configured": "Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server first.",
        "no-address": "Type a real email address to send the test to.",
        network: "The app could not reach the server. Try again."
      };
      toast("Test email not sent", known[out.reason] || out.reason || "The mail service refused the message.", "warn");
    }
  };
  function staffQueues(s2) {
    const wos = (s2.roofing?.workOrders || []).slice();
    const estimates2 = (s2.roofing?.estimates || []).slice();
    const invoices = (s2.invoices || []).slice();
    const drafts = wos.filter((w) => w.status === "draft");
    const live2 = wos.filter(liveAuction);
    /* Nothing closes an auction window on its own: the office closes it by
       awarding it, so the stored status stays "open" after the close time. An
       auction whose window has passed with sealed bids on it is waiting on the
       office to pick the winner, so the queue follows the clock as well. */
    const toAward = wos.filter((w) => !w.auction?.winnerId && (w.auction?.status === "closed" || auctionPast(w.auction) && (w.auction?.bids || []).length > 0));
    const installing = wos.filter((w) => w.auction?.winnerId && Number(w.progress?.pct ?? w.bundleProgressPct ?? 100) < 100);
    const safetyDue = wos.filter((w) => w && w.auction?.winnerId && String(w.status) !== "completed" && w.contractorContract?.signedAt && !(s2.roofing?.safetySignoffs || []).some((x) => x && x.woId === w.id && x.date === todayISO()));
    const unquoted = estimates2.filter((e) => !e.quoteId);
    const waiting = estimates2.filter((e) => e.quoteId && !estimateAccepted(e));
    const unpaid = invoices.filter((i) => i.status !== "paid" && i.status !== "escrow");
    const alerts = alertsFor(s2).filter((a) => !a.read);
    const needs = [
      ...drafts.slice(0, 2).map((w) => ({
        title: `${w.id} is ready for the auction`,
        sub: `${w.address}, ${w.city} \xB7 ${w.customer || "Customer"} \xB7 ${money(w.estimate || 0)}`,
        meta: "Draft work order \xB7 post it so partners can bid",
        href: `#/job/${w.id}`,
        icon: "gavel",
        tone: "tiger",
        action: { name: "wo-send-auction", id: w.id, label: "Post", tone: "primary" }
      })),
      ...toAward.slice(0, 2).map((w) => ({
        title: `Award ${w.id}`,
        sub: `${w.address}, ${w.city} \xB7 bidding has closed`,
        meta: "Pick the winning sealed bid to hand the job to a crew",
        href: `#/job/${w.id}`,
        icon: "check",
        tone: "warn",
        action: { name: "award-job", id: w.id, label: "Award", tone: "primary" }
      })),
      ...safetyDue.slice(0, 2).map((w) => ({
        title: `Safety sign-off due today \xB7 ${w.id}`,
        sub: `${w.address}, ${w.city} \xB7 no crew signature dated today`,
        meta: "Daily sign-off \xB7 the crew signs every working day before work starts (the office can sign on the crew's behalf with written authority)",
        href: `#/job/${w.id}`,
        icon: "shield",
        tone: "warn",
        action: { name: "safety-open", id: w.id, label: "Sign", tone: "primary" }
      })),
      ...unquoted.slice(0, 2).map((e) => ({
        title: `Quote ${e.customer || "customer"}`,
        sub: `${e.address || "Property"} \xB7 ${money(e.estimate || 0)}`,
        meta: `${e.id} \xB7 ${tradeLabel(e)} estimate waiting to be sent`,
        href: "#/estimator",
        icon: "file",
        tone: "viking"
      })),
      ...unpaid.slice(0, 2).map((i) => {
        const balance = invoiceBalanceOf(i);
        const received = invoicePaid(i);
        return {
          title: `Collect ${i.id}`,
          sub: `${i.customer || "Customer"} \xB7 ${money(balance)} still due incl GST`,
          meta: received > 0 ? `${money(received)} received \xB7 balance ${i.due ? `due ${fmtDate(i.due)}` : "now due"}` : i.due ? `Due ${fmtDate(i.due)}` : "Invoice is out and unpaid",
          href: "#/roofing-documents/invoice",
          icon: "wallet",
          tone: "warn",
          value: money(balance)
        };
      }),
      ...alerts.slice(0, 3).map((a) => ({
        title: a.title,
        sub: a.body,
        meta: `${timeAgo(a.at)} \xB7 notification`,
        href: a.link || "#/today",
        icon: a.icon || "bell",
        tone: a.tone === "bad" ? "bad" : a.tone === "warn" ? "warn" : "tiger"
      }))
    ];
    const waitingOnOthers = [
      ...live2.slice(0, 3).map((w) => ({
        title: `${w.id} \xB7 ${w.auction.bids.length} bid${w.auction.bids.length === 1 ? "" : "s"} so far`,
        sub: `${w.address}, ${w.city} \xB7 closes ${w.auction.endsAt ? fmtDate(w.auction.endsAt) : "soon"}`,
        meta: "In auction \xB7 waiting on partners",
        href: `#/job/${w.id}`,
        icon: "gavel",
        tone: "tiger"
      })),
      ...waiting.slice(0, 2).map((e) => ({
        title: `${e.customer || "Customer"} has the quote`,
        sub: `${e.quoteId} \xB7 ${money(e.estimate || 0)} \xB7 ${e.address || "Property"}`,
        meta: "Waiting for the homeowner to accept",
        href: "#/quote-portal",
        icon: "send",
        tone: "viking"
      })),
      ...installing.slice(0, 2).map((w) => ({
        title: `${w.id} is in progress`,
        sub: `${w.address}, ${w.city} \xB7 ${Math.round(Number(w.progress?.pct ?? 0))}% complete`,
        meta: "Waiting on the crew report",
        href: `#/job/${w.id}`,
        icon: "hammer",
        tone: "ok"
      }))
    ];
    const done = [
      ...invoices.filter((i) => i.status === "paid").slice(0, 2).map((i) => ({
        title: `${i.id} paid`,
        sub: `${i.customer || "Customer"} \xB7 ${money(invoiceValue(i))}`,
        meta: i.paidAt ? `Paid ${fmtDate(i.paidAt)}` : "Payment recorded",
        href: "#/roofing-documents/receipts",
        icon: "check",
        tone: "ok"
      })),
      ...wos.filter((w) => ["completed", "complete"].includes(String(w.status || "")) || w.contractorPaidAt).slice(0, 2).map((w) => ({
        title: `${w.id} finished`,
        sub: `${w.address}, ${w.city} \xB7 ${w.customer || "Customer"}`,
        meta: "Crew settled and job closed",
        href: `#/job/${w.id}`,
        icon: "check",
        tone: "ok"
      })),
      ...estimates2.filter(estimateAccepted).slice(0, 2).map((e) => ({
        title: `${e.customer || "Customer"} accepted`,
        sub: `${e.quoteId || e.id} \xB7 ${money(e.estimate || 0)}`,
        meta: "Quote accepted \xB7 work order started",
        href: e.woId ? `#/job/${e.woId}` : "#/quote-portal",
        icon: "check",
        tone: "ok"
      }))
    ];
    return { needs, waiting: waitingOnOthers, done };
  }
  function contractorQueues(s2) {
    const wos = (s2.roofing?.workOrders || []).slice();
    const myId = s2.staffContractorId || currentPersona()?.contractorId || "C-04";
    const live2 = wos.filter((w) => liveAuction(w) && !(s2.roofing?.passed || []).includes(w.id));
    const mine = wos.filter((w) => w.auction?.winnerId === myId);
    const alerts = alertsFor(s2).filter((a) => !a.read);
    const bids = wos.reduce((n4, w) => n4 + (w.auction?.bids || []).filter((b) => b.contractorId === myId).length, 0);
    const safetyDue = mine.filter((w) => w && String(w.status) !== "completed" && w.contractorContract?.signedAt && !(s2.roofing?.safetySignoffs || []).some((x) => x && x.woId === w.id && x.date === todayISO()));
    return {
      needs: [
        ...safetyDue.slice(0, 3).map((w) => ({
          title: `Sign today's safety papers \xB7 ${w.id}`,
          sub: `${w.address}, ${w.city}`,
          meta: "Daily sign-off \xB7 a new signature sheet is needed every working day before the crew starts, not once per job",
          href: `#/job/${w.id}`,
          icon: "shield",
          tone: "warn",
          action: { name: "safety-open", id: w.id, label: "Sign", tone: "primary" }
        })),
        ...live2.slice(0, 3).map((w) => ({
          title: `${tradeLabel(w)} job in ${w.city}`,
          sub: `${w.address} \xB7 ${Number(w.bundles || 0)} ${tradeLabel(w).toLowerCase()} units`,
          meta: `Closes ${w.auction.endsAt ? fmtDate(w.auction.endsAt) : "soon"} \xB7 ${w.auction.bids.length} bids`,
          href: `#/job/${w.id}`,
          icon: "gavel",
          tone: "tiger",
          action: { name: "watch-job", id: w.id, label: "Watch", tone: "ghost" }
        })),
        ...mine.filter((w) => !w.contractorPaidAt).slice(0, 2).map((w) => ({
          title: `Report progress on ${w.id}`,
          sub: `${w.address}, ${w.city}`,
          meta: "Won job \xB7 keep the file and payment moving",
          href: `#/job/${w.id}`,
          icon: "hammer",
          tone: "ok"
        })),
        ...alerts.slice(0, 2).map((a) => ({
          title: a.title,
          sub: a.body,
          meta: timeAgo(a.at),
          href: a.link || "#/today",
          icon: a.icon || "bell",
          tone: "warn"
        }))
      ],
      waiting: live2.slice(3, 6).map((w) => ({
        title: `${w.id} \xB7 ${w.address}`,
        sub: `${w.auction.bids.length} bids \xB7 closes ${w.auction.endsAt ? fmtDate(w.auction.endsAt) : "soon"}`,
        meta: "Still open for bids",
        href: `#/job/${w.id}`,
        icon: "gavel",
        tone: "tiger"
      })),
      done: mine.filter((w) => w.contractorPaidAt).slice(0, 3).map((w) => ({
        title: `${w.id} paid`,
        sub: `${w.address}, ${w.city}`,
        meta: `Settled ${fmtDate(w.contractorPaidAt)}`,
        href: `#/job/${w.id}`,
        icon: "check",
        tone: "ok"
      })),
      extra: `${bids} bid${bids === 1 ? "" : "s"} placed`
    };
  }
  /* A crew login gets its own day: the work on its partner's jobs and the
     safety papers, never an invoice to collect or a partner payout. */
  function crewQueues(s2, trade, todayOnly) {
    const myId = s2.staffContractorId || currentPersona()?.contractorId || "";
    const onlyTrade = String(trade || "");
    const base = (s2.roofing?.workOrders || []).filter((w) => w && w.auction?.winnerId === myId && w.status !== "draft" && (!onlyTrade || String(w.trade || "roofing") === onlyTrade));
    /* Today only keeps jobs with units, a safety sign-off or a finish dated today. */
    const workedToday = (w) => {
      const today = todayISO();
      if (typeof xpJobDoneDay === "function" && xpJobDoneDay(w) === today) return true;
      const hasUnitsToday = (obj) => Object.entries(obj || {}).some(([day, units]) => String(day).slice(0, 10) === today && Number(units) > 0);
      if (hasUnitsToday(w.installed)) return true;
      if (Object.values(w.crewInstalled || {}).some((days) => hasUnitsToday(days))) return true;
      if ((s2.roofing?.safetySignoffs || []).some((x) => x && x.woId === w.id && String(x.date || "").slice(0, 10) === today)) return true;
      if (w.completedAt && String(w.completedAt).slice(0, 10) === today) return true;
      return false;
    };
    const mine = todayOnly ? base.filter(workedToday) : base;
    const open = mine.filter((w) => String(w.status) !== "completed" && !w.completedAt);
    const signedToday = (w) => (s2.roofing?.safetySignoffs || []).some((x) => x && x.woId === w.id && x.date === todayISO());
    const needs = [
      ...open.filter((w) => !signedToday(w)).slice(0, 2).map((w) => ({
        title: "Sign today's safety papers",
        sub: `${w.id} \xB7 ${w.address}, ${w.city}`,
        meta: "Daily sign-off \xB7 the crew signs before any work starts today (new sheet every working day)",
        href: `#/checkin/${w.id}`,
        icon: "shield",
        tone: "warn"
      })),
      ...open.filter((w) => signedToday(w)).slice(0, 2).map((w) => ({
        title: "Log today's progress",
        sub: `${w.id} \xB7 ${w.address}, ${w.city}`,
        meta: "Units installed, pictures and a note for the homeowner",
        href: `#/job/${w.id}`,
        icon: "hammer",
        tone: "tiger"
      }))
    ];
    return {
      needs,
      waiting: open.slice(0, 3).map((w) => ({
        title: `${w.id} \xB7 ${w.address}`,
        sub: `${w.city}, AB`,
        meta: "Your partner's job in progress",
        href: `#/job/${w.id}`,
        icon: "hammer",
        tone: "ok"
      })),
      done: mine.filter((w) => String(w.status) === "completed" || w.completedAt).slice(0, 3).map((w) => ({
        title: `${w.id} finished`,
        sub: `${w.address}, ${w.city}`,
        meta: "Signed off and filed",
        href: `#/job/${w.id}`,
        icon: "check",
        tone: "ok"
      }))
    };
  }
  function customerQueues(s2) {
    const c = myCustomer(s2);
    const email = String(c?.email || s2.customerSession || "").toLowerCase();
    const mine = c ? (s2.roofing?.workOrders || []).filter((w) => c.id && w.customerId === c.id || email && String(w.customerEmail || "").toLowerCase() === email) : [];
    const quotes2 = c ? (s2.roofing?.estimates || []).filter((e) => c.id && e.customerId === c.id || email && String(e.customerEmail || "").toLowerCase() === email) : [];
    const waiting = quotes2.filter((e) => e.quoteId && !estimateAccepted(e));
    const active = mine.filter((w) => w.auction?.winnerId && !w.contractorPaidAt);
    const alerts = alertsFor(s2).filter((a) => !a.read);
    return {
      needs: [
        ...waiting.map((e) => {
          const qd = typeof quoteDocFromRecord === "function" ? quoteDocFromRecord(e) : null;
          const quoteTotal = qd?.total ?? e.total ?? e.estimate ?? 0;
          return {
            title: "Your quote is ready to read",
            sub: `${e.address || c?.address || "Your property"} \xB7 ${money(quoteTotal)} incl. GST`,
            meta: `${e.quoteId || e.id} \xB7 review the full scope and accept when ready`,
            href: "#/customer-estimates",
            icon: "file",
            tone: "tiger",
            action: { name: "cust-estimate-open", id: e.id, label: "Read", tone: "primary" }
          };
        }),
        ...alerts.slice(0, 3).map((a) => {
          const raw = String(a.link || "");
          const job = raw.match(/^#\/(?:job|contractor-customer)\/([^/?]+)/);
          const href = job ? `#/customer-progress/${job[1]}` : /^#\/(customer|quote|contractor-apply|health-safety|outside-partner|privacy|welcome|today|inbox|job-chat)/.test(raw) ? raw : "#/customer";
          return { title: a.title, sub: a.body, meta: timeAgo(a.at), href, icon: a.icon || "bell", tone: "warn" };
        })
      ],
      waiting: active.map((w) => ({
        title: `${w.id} is moving`,
        sub: `${w.address}, ${w.city}`,
        meta: w.progress?.pct ? `${Math.round(Number(w.progress.pct))}% installed \xB7 we will update you` : "Crew assigned \xB7 work is being scheduled",
        href: `#/customer-progress/${w.id}`,
        icon: "hammer",
        tone: "ok"
      })),
      done: mine.filter((w) => w.contractorPaidAt).slice(0, 3).map((w) => ({
        title: `${w.id} complete`,
        sub: `${w.address}, ${w.city}`,
        meta: "Finished and settled",
        href: `#/customer-progress/${w.id}`,
        icon: "check",
        tone: "ok"
      }))
    };
  }
  var invoicePaid = (i) => i.status === "paid" ? invoiceValue(i) : Math.min(invoiceValue(i), Number(i.amountPaid) || 0);
  var invoiceBalanceOf = (i) => round2(Math.max(0, invoiceValue(i) - invoicePaid(i)));
  var depositDueOn = (i) => Number(i.depositPct) > 0 && !i.depositPaidAt && i.status !== "paid" && invoicePaid(i) === 0;
  var invoiceStatusText = (i) => i.status === "paid" ? "paid" : i.status === "escrow" ? "in escrow" : i.status === "void" ? "void" : depositDueOn(i) ? "payment on signing due" : invoicePaid(i) > 0 ? "part paid \xB7 balance due" : "balance due";
  function moneySummary(s2) {
    const invoices = s2.invoices || [];
    const paid = invoices.filter((i) => i.status === "paid");
    const unpaid = invoices.filter((i) => i.status !== "paid" && i.status !== "escrow");
    /* The office adds up the money itself, over every invoice it holds, so these
       figures are exact on a device that has read only a page. The rows on this
       device still fill the lists; the counts come from the office. */
    const office = typeof officeInvoiceSums === "function" ? officeInvoiceSums() : null;
    const estimates = typeof officeEstimateSums === "function" ? officeEstimateSums() : null;
    const received = office ? office.received : invoices.reduce((n4, i) => n4 + invoicePaid(i), 0);
    const outstanding = office ? office.outstanding : unpaid.reduce((n4, i) => n4 + invoiceBalanceOf(i), 0);
    const deposit = office ? office.deposit : unpaid.filter(depositDueOn).reduce((n4, i) => n4 + Math.min(invoiceBalanceOf(i), typeof depositFigures === "function" ? depositFigures(i).total : invoiceBalanceOf(i)), 0);
    const day = todayISO();
    const overdueRows = unpaid.filter((i) => i.due && i.due < day);
    const overdueAmount = office ? office.overdue : overdueRows.reduce((n4, i) => n4 + invoiceBalanceOf(i), 0);
    const overdueCount = office ? office.overdueCount : overdueRows.length;
    const pipeline = estimates ? estimates.pipeline : (s2.roofing?.estimates || []).filter((e) => e.quoteId && !estimateAccepted(e)).reduce((n4, e) => n4 + Number(e.estimate || 0), 0);
    return {
      paid,
      unpaid,
      received,
      outstanding,
      deposit,
      overdueAmount,
      overdueCount,
      pipeline,
      invoices,
      paidCount: office ? office.paidCount : paid.length,
      unpaidCount: office ? office.unpaidCount : unpaid.length,
    };
  }
  /* The floor pulse, on Today for the office: the same calls, leads and
     appointments the sales den counts, without opening the den. An
     administrator sees the room; a sales associate sees their own line. */
  var salesPulseCard = () => {
    const s2 = get();
    const isAdmin = s2.role === "admin";
    const rows = typeof salesStaffBooks === "function" ? salesStaffBooks() : [];
    const mine = typeof mySalesAssociate === "function" ? mySalesAssociate() : null;
    const shown = isAdmin ? rows.slice().sort((a, b) => b.callsToday - a.callsToday || b.winsToday - a.winsToday || a.name.localeCompare(b.name)) : rows.filter((r) => mine && r.id === mine.id);
    const today2 = todayISO();
    const calls = shown.reduce((n4, r) => n4 + r.callsToday, 0);
    const leads = shown.reduce((n4, r) => n4 + (r.leadsToday || []).length, 0);
    const won = shown.reduce((n4, r) => n4 + (r.winsValue || 0), 0);
    const wins = shown.reduce((n4, r) => n4 + (r.winsToday || 0), 0);
    const losses = shown.reduce((n4, r) => n4 + (r.lossesToday || 0), 0);
    const winRate = wins + losses ? Math.round(wins / (wins + losses) * 100) : 0;
    const appointments = shown.reduce((n4, r) => n4 + (r.appointments || []).filter((x) => String(x.createdAt || "").slice(0, 10) === today2).length, 0);
    const recent = shown.reduce((n4, r) => n4 + (r.calls || []).filter((x) => x.at && Date.now() - new Date(x.at).getTime() < 30 * 60 * 1e3).length, 0);
    /* Seven days of leads for the same floor: what was won, and how often a
       lead that was logged that day ended in a yes. */
    const scope = new Set(shown.map((r) => r.id));
    const allLeads = typeof ensureDesk === "function" ? ensureDesk().leads.filter((x) => scope.has(x.salesId)) : [];
    const days = [...Array(7)].map((_, i) => addDays(today2, i - 6));
    const byDay = days.map((day) => allLeads.filter((x) => String(x.date || "").slice(0, 10) === day));
    const revByDay = byDay.map((set) => round2(set.filter((x) => x.result === "Won").reduce((n4, x) => n4 + (Number(x.value) || 0), 0)));
    const winsByDay = byDay.map((set) => set.filter((x) => x.result === "Won").length);
    const lossesByDay = byDay.map((set) => set.filter((x) => x.result === "Lost").length);
    const rates = winsByDay.map((w, i) => w + lossesByDay[i] ? Math.round(w / (w + lossesByDay[i]) * 100) : null);
    const revTotal = round2(revByDay.reduce((n4, v) => n4 + v, 0));
    const weekWins = winsByDay.reduce((n4, v) => n4 + v, 0);
    const weekLosses = lossesByDay.reduce((n4, v) => n4 + v, 0);
    const weekRate = weekWins + weekLosses ? Math.round(weekWins / (weekWins + weekLosses) * 100) : 0;
    const maxRev = Math.max(1, ...revByDay);
    const revBars = days.map((day, i) => {
      const tip = `${fmtDate(day)} \xB7 ${money(revByDay[i])}`;
      return `<i tabindex="0" role="img" aria-label="Revenue ${esc(tip)}" data-tip="${esc(tip)}" style="height:${Math.max(4, Math.round(revByDay[i] / maxRev * 100))}%"></i>`;
    }).join("");
    const rateBars = days.map((day, i) => {
      const tip = `${fmtDate(day)} \xB7 ${rates[i] == null ? "no leads logged" : `${rates[i]}%`}`;
      return `<i tabindex="0" role="img" aria-label="Win rate ${esc(tip)}" data-tip="${esc(tip)}" style="height:${rates[i] == null ? 4 : Math.max(4, rates[i])}%"></i>`;
    }).join("");
    const stamp = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });
    const lastAt = (r) => {
      const times = [...(r.calls || []), ...(r.leadsToday || []), ...(r.notes || [])].map((x) => Date.parse(x.at || "")).filter((n4) => Number.isFinite(n4));
      return times.length ? new Date(Math.max(...times)).toISOString() : "";
    };
    return `<div class="card today-sales mb18">
      <div class="card-head"><h3><span class="sales-live-dot" aria-hidden="true"></span>Sales floor right now</h3>
        <div class="right">${badge(`${shown.length} ${isAdmin ? "associate" : "book"}${shown.length === 1 ? "" : "s"}`, "muted")}<a class="btn xs ghost" href="#/sales-den">${icon("chart")}Open the sales den</a></div>
      </div>
      <div class="small muted">Calls, leads and appointments logged today, counted the same way as the den \xB7 updated ${esc(stamp)}</div>
      <div class="sales-pulse-split">
        <div class="sales-live-grid">
          <div><b>${calls}</b><span>calls today</span></div>
          <div><b>${leads}</b><span>leads today</span></div>
          <div><b>${money(won)}</b><span>won today</span></div>
          <div><b>${appointments}</b><span>appointments set</span></div>
          <div><b>${winRate}%</b><span>win rate today</span></div>
          <div><b>${recent}</b><span>calls last 30 min</span></div>
        </div>
        <div class="sales-trends">
          <div class="sales-trend">
            <div class="sales-trend-head"><b>Revenue \xB7 7 days</b><span>${money(revTotal)}</span></div>
            <div class="sales-trend-bars" role="group" aria-label="Revenue won by day for the last seven days">${revBars}</div>
            <div class="sales-trend-foot"><span>${esc(fmtDate(days[0]))}</span><span>${esc(fmtDate(days[6]))}</span></div>
          </div>
          <div class="sales-trend">
            <div class="sales-trend-head"><b>Win rate \xB7 7 days</b><span>${weekRate}%</span></div>
            <div class="sales-trend-bars rate" role="group" aria-label="Win rate by day for the last seven days">${rateBars}</div>
            <div class="sales-trend-foot"><span>${weekWins} won</span><span>${weekLosses} lost</span></div>
          </div>
        </div>
      </div>
      ${shown.length ? `<div class="tbl-wrap mt14"><table class="tbl compact">
        <thead><tr><th>Associate</th><th>Day</th><th class="r">Calls</th><th class="r">Leads</th><th class="r">Won</th><th class="r">Won today</th><th>Last activity</th></tr></thead>
        <tbody>${shown.slice(0, 12).map((r) => `<tr>
          <td data-label="Associate"><b>${isAdmin ? `<a href="#/sales-den/${esc(r.id)}">${esc(r.name)}</a>` : esc(r.name)}</b><div class="tiny dim">${esc(r.region || "Alberta")} \xB7 rank #${esc(r.rank || "\xB7")} of ${esc(r.rankOf || "\xB7")}</div></td>
          <td data-label="Day">${badge(r.open ? "Open" : "Closed", r.open ? "warn" : "ok")}</td>
          <td class="r num" data-label="Calls">${r.callsToday}</td>
          <td class="r num" data-label="Leads">${(r.leadsToday || []).length}</td>
          <td class="r num" data-label="Won">${r.winsToday || 0}${r.lossesToday ? `<div class="tiny dim">${r.lossesToday} lost</div>` : ""}</td>
          <td class="r num" data-label="Won today">${money(r.winsValue || 0)}</td>
          <td data-label="Last activity"><span class="tiny dim">${lastAt(r) ? timeAgo(lastAt(r)) : "Nothing yet today"}</span></td>
        </tr>`).join("")}</tbody>
      </table></div>` : emptyState("The floor is quiet", "Calls, leads and appointments show up here the moment they are logged in the sales den.", { icon: "users", href: "#/sales-den", label: "Open the sales den" })}
      <div class="tiny dim mt10">Calls and leads are counted for ${esc(fmtDate(today2))}. A day that is not closed stays open until the associate closes it in the den.</div>
    </div>`;
  };
  function today(param, query) {
    const s2 = get();
    const role = s2.role;
    const isCustomer = role === "customer";
    const office = ["sales", "admin"].includes(role);
    const myId = s2.staffContractorId || currentPersona()?.contractorId || "C-04";
    const params = new URLSearchParams(String(query || ""));
    const tradeAsked = params.get("trade") || "";
    const todayAsked = String(params.get("today") || "").toLowerCase();
    const crewTodayOnly = role === "worker" && ["1", "true", "today"].includes(todayAsked);
    const crewTradeIds = role === "worker" ? TRADE_IDS.filter((t) => (s2.roofing?.workOrders || []).some((w) => w && String(w.auction?.winnerId || "") === String(myId) && w.status !== "draft" && String(w.trade || "roofing") === t)) : [];
    const crewTradeSelected = role === "worker" && crewTradeIds.includes(tradeAsked) ? tradeAsked : "";
    const q = isCustomer ? customerQueues(s2) : role === "contractor" ? contractorQueues(s2) : role === "worker" ? crewQueues(s2, crewTradeSelected, crewTodayOnly) : staffQueues(s2);
    const crewHref = (tradeId, onlyToday) => {
      const parts = [];
      if (tradeId) parts.push(`trade=${tradeId}`);
      if (onlyToday) parts.push("today=1");
      return `#/today${parts.length ? `?${parts.join("&")}` : ""}`;
    };
    const crewTradeTabs = role === "worker" && crewTradeIds.length ? `<div class="tabs mb10" id="crew-today-trades" data-trade="${esc(crewTradeSelected)}" data-today="${crewTodayOnly ? "1" : ""}" role="tablist" aria-label="Trade">
      <a href="${crewHref("", crewTodayOnly)}" class="${crewTradeSelected ? "" : "active"}" data-trade="">All trades</a>
      ${crewTradeIds.map((t) => `<a href="${crewHref(t, crewTodayOnly)}" class="${crewTradeSelected === t ? "active" : ""}" data-trade="${esc(t)}">${esc(tradeName2(t))}</a>`).join("")}
    </div>
    <div class="tabs mb18" id="crew-today-day" data-today="${crewTodayOnly ? "1" : ""}" role="tablist" aria-label="Day">
      <a href="${crewHref(crewTradeSelected, false)}" class="${crewTodayOnly ? "" : "active"}" data-today="">All days</a>
      <a href="${crewHref(crewTradeSelected, true)}" class="${crewTodayOnly ? "active" : ""}" data-today="1">Today only</a>
    </div>
    ${crewTodayOnly ? `<div class="tiny dim mb18" id="crew-today-note">${icon("clock")} Today only. Showing jobs with units, a safety sign-off or a finish dated today. Pick All days to see every job.</div>` : ""}` : "";
    const m = moneySummary(s2);
    const first3 = String(currentPersona()?.name || s2.remote?.name || "there").split(/\s+/)[0];
    const hour = mountainHour();
    const greeting2 = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
    const needs = q.needs || [];
    const waiting = q.waiting || [];
    const done = q.done || [];
    const unread = alertsFor(s2).filter((a) => !a.read).length;
    const openAuctions = (s2.roofing?.workOrders || []).filter(liveAuction).length;
    const myWonJobs = (s2.roofing?.workOrders || []).filter((w) => w.auction?.winnerId === myId).length;
    /* A contractor partner sees their own contractor partner XP and their rank
       among contractor partners at the top of Today. Crew logins and office
       roles do not get this card; rank and XP come from the live XP board. */
    const partnerXpCard = role === "contractor" ? (() => {
      const board = xpLeaderboardData();
      const row = board.partners.find((r) => String(r.id) === String(myId)) || null;
      const xp = row || { ...contractorXp(myId), rank: null };
      const partnerName = row ? row.company || row.name || myId : contractorById(myId)?.company || contractorById(myId)?.name || "";
      const rankText = row ? `#${row.rank} of ${board.partners.length} contractor partner${board.partners.length === 1 ? "" : "s"}` : "Not ranked yet";
      const tradeRanks = partnerTradeRanks(myId);
      return `<div class="card mb18 xp-card" id="today-partner-xp" data-xp="${xp.totalXp}" data-rank="${row ? row.rank : ""}" data-partners="${board.partners.length}">
        <div class="card-head"><h3>${icon("star")}Your contractor partner XP</h3><div class="right">${badge(row ? `Rank ${rankText}` : rankText, "tiger")}</div></div>
        <div class="xp-grid">
          <div class="xp-main">
            <div class="tiny dim">Total partner XP${partnerName ? ` \xB7 ${esc(partnerName)}` : ""}</div>
            <div class="xp-number" id="today-partner-xp-total">${numFmt(xp.totalXp)} XP</div>
            <div class="tiny dim" id="today-partner-xp-rank">${esc(rankText)} on the XP leaderboard</div>
          </div>
          <div class="xp-part">
            <div class="tiny dim">Installed XP</div>
            <div class="xp-part-num">${numFmt(xp.installXp)} XP</div>
            <div class="tiny dim">${numFmt(xp.installedBundles)} bundles installed \xB7 1 XP per whole 10</div>
          </div>
          <div class="xp-part">
            <div class="tiny dim">Job-done XP</div>
            <div class="xp-part-num">${numFmt(xp.doneXp)} XP</div>
            <div class="tiny dim">${numFmt(xp.doneJobs)} job${xp.doneJobs === 1 ? "" : "s"} done</div>
          </div>
        </div>
        <div class="flex wrap gap8 mt10" id="today-partner-trade-ranks" data-ranks="${esc(tradeRanks.map((r) => `${r.trade}:${r.rank}/${r.of}`).join(","))}">
          <span class="tiny dim">Rank by trade:</span>
          ${tradeRanks.length ? tradeRanks.map((r) => `<span class="tiny" data-trade="${esc(r.trade)}" data-rank="${r.rank}" data-of="${r.of}">${esc(r.label)} <b>#${r.rank} of ${r.of}</b></span>`).join("") : `<span class="tiny dim">No trade rank yet</span>`}
        </div>
        <div class="btn-row mt12"><a class="btn sm ghost" href="#/xp-leaderboard">${icon("star")}XP leaderboard</a><a class="btn sm ghost" href="#/contractor/${esc(myId)}">${icon("chart")}My partner card</a></div>
      </div>`;
    })() : "";
    return {
      title: "Today",
      eyebrow: "Tiger Striped \xB7 Your day",
      html: `
      <div class="today-hero">
        <div>
          <div class="flex wrap gap8 mb6">${badge(`${greeting2}, ${first3}`, "tiger")}${unread ? badge(`${unread} new notice${unread === 1 ? "" : "s"}`, "warn") : badge("No new notices", "ok")}</div>
          <h1>${needs.length ? `${needs.length} thing${needs.length === 1 ? " needs" : "s need"} you` : "You are clear for now"}</h1>
          <div class="lede">${needs.length ? "Start at the top. Everything else can wait until these are moving." : "Nothing is waiting on you. Pick up a job, a quote or the auction feed when you are ready."}</div>
        </div>
        <div class="actions">
          <button class="btn primary" data-action="search-open">${icon("search")}Search everything</button>
          ${role === "worker" || isCustomer ? "" : tdRequestButton("today")}
          ${isCustomer ? `<a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>` : role === "contractor" ? `<a class="btn ghost" href="#/auctions">${icon("gavel")}Auction feed</a>` : role === "worker" ? `<a class="btn ghost" href="#/crew">${icon("users")}Worker portal</a>` : `<a class="btn ghost" href="#/work-orders">${icon("plus")}New work order</a>`}
        </div>
      </div>

      ${partnerXpCard}
      ${crewTradeTabs}

      <div class="grid g4 mb18">
        ${stat({ k: "Needs you", v: String(needs.length), s: needs.length ? "Do these first" : "All clear", tone: needs.length ? "accent" : "" })}
        ${stat({ k: "Waiting on someone else", v: String(waiting.length), s: "No action from you yet" })}
        ${isCustomer ? stat({ k: "Your quotes", v: String((q.needs || []).length + (q.waiting || []).length), s: "Sent and in progress" }) : office ? stat({ k: "Outstanding", v: money(m.outstanding), s: `${m.unpaidCount} unpaid invoice${m.unpaidCount === 1 ? "" : "s"}` }) : role === "worker" ? stat({ k: "Jobs on the go", v: String((q.waiting || []).length), s: "Your partner's work" }) : stat({ k: "Open auctions", v: String(openAuctions), s: "Work you can bid on" })}
        ${isCustomer ? stat({ k: "Finished jobs", v: String(done.length), s: "Complete and settled" }) : office ? stat({ k: "Money received", v: money(m.received), s: `${m.paidCount} paid invoice${m.paidCount === 1 ? "" : "s"}` }) : role === "worker" ? stat({ k: "Finished jobs", v: String(done.length), s: "Signed off" }) : stat({ k: "Your won jobs", v: String(myWonJobs), s: "Awarded to you" })}
      </div>

      ${office ? salesPulseCard() : ""}

      <div class="grid g-2-1">
        <div class="col gap16">
          <div class="card today-card">
            <div class="card-head"><h3>${icon("target")}Needs you now</h3><div class="right">${badge(`${needs.length} open`, needs.length ? "tiger" : "ok")}</div></div>
            ${needs.length ? needs.map(row).join("") : empty("Nothing needs you", "New quotes, bids and payment items will appear here the moment they need a decision.")}
          </div>

          <div class="card today-card">
            <div class="card-head"><h3>${icon("clock")}Waiting on someone else</h3><div class="right">${badge(`${waiting.length} in motion`, "muted")}</div></div>
            ${waiting.length ? waiting.map(row).join("") : empty("Nothing in the waiting pile", "Jobs in auction, quotes with customers and crew work will show here.")}
          </div>

          <div class="card today-card">
            <div class="card-head"><h3>${icon("check")}Recently finished</h3><div class="right">${badge("Last few", "ok")}</div></div>
            ${done.length ? done.map(row).join("") : empty("Nothing finished yet", "Paid invoices, accepted quotes and closed jobs land here.")}
          </div>
        </div>

        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>${icon("search")}Find anything</h3></div>
            <button class="today-search" data-action="search-open">${icon("search")}<span>${isCustomer ? "Your job, quote, invoice or document" : role === "worker" ? "Your assigned job" : role === "contractor" ? "Your won jobs and partner papers" : "Customer, job, quote, invoice or document"}</span><kbd>\u2318K</kbd></button>
            <div class="tiny dim mt8">${office ? "Search the whole company without knowing which portal it lives in." : isCustomer ? "Search your own jobs, quotes, invoices and documents." : role === "contractor" ? "Search your won jobs and partner papers." : "Search your assigned jobs."}</div>
          </div>

          ${office ? remindersCard(s2) : ""}

          ${office ? `<div class="card">
            <div class="card-head"><h3>${icon("wallet")}Money at a glance</h3><div class="right"><a class="btn xs ghost" href="#/money">Open money</a></div></div>
            <div class="col gap6">
              <div class="between small"><span class="muted">Outstanding</span><b class="num">${money(m.outstanding)}</b></div>
              <div class="between small"><span class="muted">Received</span><b class="num">${money(m.received)}</b></div>
              <div class="between small"><span class="muted">Quotes with customers</span><b class="num">${money(m.pipeline)}</b></div>
            </div>
            <div class="btn-row mt12"><a class="btn sm ghost" href="#/roofing-documents">${icon("file")}Documents &amp; invoices</a></div>
          </div>` : ""}

          ${s2.role === "admin" ? cashGlanceCard() : ""}

          <div class="card">
            <div class="card-head"><h3>${icon("bell")}Your notifications</h3><div class="right">${unread ? badge(`${unread} new`, "warn") : badge("Read", "ok")}</div></div>
            <div class="small muted">${unread ? "The newest items are already at the top of this page. Open the inbox for the full list." : "You are caught up. New quote, job and payment updates will appear here."}</div>
            <div class="btn-row mt12"><a class="btn ghost sm" href="#/inbox">${icon("inbox")}Open inbox</a>${office ? `<a class="btn ghost sm" href="#/setup">${icon("settings")}Setup</a>` : ""}</div>
          </div>
          ${office && !setupProgress().complete ? `<div class="card">
            <div class="card-head"><h3>${icon("check")}Finish company setup</h3><div class="right">${badge(`${setupProgress().done}/${setupProgress().total}`, "warn")}</div></div>
            <div class="progress"><span style="width:${Math.round(setupProgress().done / setupProgress().total * 100)}%"></span></div>
            <div class="small muted mt10">A few settings and one real job in the system before you invite customers.</div>
            <a class="btn primary sm block mt12" href="#/setup">${icon("settings")}Open setup</a>
          </div>` : ""}
        </div>
      </div>`
    };
  }
  var walletReconcileHtml = (s2) => {
    const rows = (s2.roofing?.contractors || []).map((c) => {
      const txns = Array.isArray(c.walletTxns) ? c.walletTxns : [];
      const credits = txns.filter((t) => t.type === "credit").reduce((n4, t) => n4 + Math.abs(Number(t.amount || 0)), 0);
      const debits = txns.filter((t) => t.type === "debit").reduce((n4, t) => n4 + Math.abs(Number(t.amount || 0)), 0);
      const ledger = round2(credits - debits);
      const balance = round2(Number(c.walletBalance) || 0);
      return { c, credits, debits, ledger, balance, delta: round2(balance - ledger) };
    });
    const bad = rows.filter((r) => Math.abs(r.delta) > 5e-3);
    return `<div class="card mt18">
    <div class="card-head"><h3>${icon("check")}Partner wallet reconciliation</h3><div class="right">${bad.length ? badge(`${bad.length} out of step`, "bad") : badge("Wallet = ledger", "ok")}</div></div>
    <div class="small muted">Every wallet movement is a ledger line: opening balance + credits \u2212 debits should equal the wallet. A difference is shown in red instead of being hidden.</div>
    <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Partner</th><th class="r">Credits</th><th class="r">Debits</th><th class="r">Ledger</th><th class="r">Wallet</th><th class="r">Difference</th></tr></thead><tbody>
      ${rows.length ? rows.map((r) => `<tr>
        <td><b>${esc(r.c.company || r.c.name || r.c.id)}</b><div class="tiny dim">${esc(r.c.id)}</div></td>
        <td class="r num">${money(r.credits)}</td>
        <td class="r num">${money(r.debits)}</td>
        <td class="r num">${money(r.ledger)}</td>
        <td class="r num">${money(r.balance)}</td>
        <td class="r num" style="color:${Math.abs(r.delta) > 5e-3 ? "var(--bad)" : "var(--ok)"}">${money(r.delta)}</td>
      </tr>`).join("") : `<tr><td colspan="6" class="tiny dim">No partner wallets yet.</td></tr>`}
    </tbody></table></div>
    ${bad.length ? `<div class="note bad mt12">${icon("alert")} ${bad.length} wallet${bad.length === 1 ? "" : "s"} do not match the ledger. Do not add or spend funds until the difference is explained.</div>` : `<div class="tiny dim mt10">${icon("check")} Every partner wallet matches its transaction history.</div>`}
  </div>`;
  };
  /* Tiger Striped's Super XP profit, in the same place as the rest of the
     company's money. XP buys keep 150 XP per token; funds buys bring in the
     base price before GST. Every figure comes from the partner Super XP rows. */
  const superXpProfitCard = (s2) => {
    const owners = [
      ...(s2.roofing?.contractors || []).filter(Boolean).map((c) => ({ rec: c, id: c.id, name: String(c.company || c.name || c.id) })),
      ...(s2.roofing?.salesStaff || []).filter(Boolean).map((a) => ({ rec: a, id: a.id, name: `${String(a.name || a.id)} · Sales associate` })),
      ...(s2.roofing?.superWallets || []).filter(Boolean).map((w) => ({ rec: w, id: w.id, name: `${String(w.name || w.email || w.id)} · ${String(w.roleLabel || superWalletRoleLabel(w.kind))}` }))
    ];
    const rows = owners.map((o) => {
      const c = o.rec;
      const hist = typeof superXpHistoryOf === "function" ? superXpHistoryOf(c) : [];
      const buys = hist.filter((r) => r && r.type === "buy");
      const xpBuys = buys.filter((r) => String(r.paidWith || "") === "xp");
      const fundBuys = buys.filter((r) => String(r.paidWith || "") !== "xp");
      const xpTokens = xpBuys.reduce((n4, r) => n4 + Math.abs(Number(r.tokens) || 0), 0);
      const fundTokens = fundBuys.reduce((n4, r) => n4 + Math.abs(Number(r.tokens) || 0), 0);
      const xpProfit = xpBuys.reduce((n4, r) => n4 + (Number(r.marginXp) || Math.abs(Number(r.tokens) || 0) * SUPER_TOKEN_XP_MARGIN), 0);
      const fundBase = round2(fundBuys.reduce((n4, r) => n4 + (Number(r.base) > 0 ? Number(r.base) : round2(Math.abs(Number(r.amount) || 0) / 1.05)), 0));
      const fundGst = round2(fundBuys.reduce((n4, r) => n4 + (Number(r.gst) || 0), 0));
      return { id: o.id, name: o.name, xpProfit, xpTokens, fundTokens, fundBase, fundGst };
    }).filter((r) => r.xpProfit > 0 || r.xpTokens > 0 || r.fundTokens > 0).sort((a, b) => b.xpProfit - a.xpProfit || b.fundBase - a.fundBase || a.name.localeCompare(b.name));
    const totals = rows.reduce((t, r) => ({
      xpProfit: t.xpProfit + r.xpProfit,
      xpTokens: t.xpTokens + r.xpTokens,
      fundTokens: t.fundTokens + r.fundTokens,
      fundBase: round2(t.fundBase + r.fundBase),
      fundGst: round2(t.fundGst + r.fundGst)
    }), { xpProfit: 0, xpTokens: 0, fundTokens: 0, fundBase: 0, fundGst: 0 });
    const word = (n4) => `token${n4 === 1 ? "" : "s"}`;
    return `<div class="card mb18" id="money-super-xp" data-xp-profit="${totals.xpProfit}" data-xp-tokens="${totals.xpTokens}" data-fund-tokens="${totals.fundTokens}" data-fund-base="${totals.fundBase}">
    <div class="card-head"><h3>${icon("star")}Super XP profit</h3><div class="right flex gap8 wrap">${badge(`${numFmt(totals.xpProfit)} XP profit`, totals.xpProfit ? "tiger" : "muted")}${badge(`${money(totals.fundBase)} from funds or card`, totals.fundBase ? "ok" : "muted")}</div></div>
    <div class="small muted">What Tiger Striped keeps on Super XP. Buying with XP moves no money: Tiger Striped keeps ${numFmt(SUPER_TOKEN_XP_MARGIN)} XP from each ${numFmt(SUPER_TOKEN_XP_PRICE)} XP super token as profit. Buying with partner funds, card or Interac e-Transfer brings in $8.50 + GST for 2 super tokens.</div>
    <div class="grid g4 mt12">
      ${stat({ k: "Profit kept in XP", v: `${numFmt(totals.xpProfit)} XP`, s: `${totals.xpTokens} ${word(totals.xpTokens)} bought with XP`, tone: totals.xpProfit ? "accent" : void 0 })}
      ${stat({ k: "Cash from funds or card", v: money(totals.fundBase), s: `${totals.fundTokens} ${word(totals.fundTokens)} bought with funds, card or e-Transfer \xB7 before GST` })}
      ${stat({ k: "GST collected", v: money(totals.fundGst), s: "5% on Super XP bought with funds" })}
      ${stat({ k: "Super tokens sold", v: String(totals.xpTokens + totals.fundTokens), s: `${totals.xpTokens} with XP \xB7 ${totals.fundTokens} with funds` })}
    </div>
    ${rows.length ? `<div class="tbl-wrap mt12"><table class="tbl compact stack sxp-tbl"><thead><tr><th>Partner, associate or account</th><th class="r">Tokens bought with XP</th><th class="r">Profit kept (XP)</th><th class="r">Tokens bought with funds</th><th class="r">Cash before GST</th><th class="r">GST collected</th></tr></thead><tbody>
      ${rows.map((r) => `<tr data-partner-id="${esc(r.id)}" data-xp-profit="${r.xpProfit}" data-xp-tokens="${r.xpTokens}" data-fund-tokens="${r.fundTokens}" data-fund-base="${r.fundBase}"><td class="sxp-partner" data-label="Partner, associate or account"><b>${esc(r.name)}</b><div class="tiny dim">${esc(r.id)}</div></td><td class="r num" data-label="Tokens bought with XP">${r.xpTokens}</td><td class="r num" data-label="Profit kept (XP)"><b>${numFmt(r.xpProfit)}</b></td><td class="r num" data-label="Tokens bought with funds">${r.fundTokens}</td><td class="r num" data-label="Cash before GST">${money(r.fundBase)}</td><td class="r num" data-label="GST collected">${money(r.fundGst)}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="small muted mt12">No Super XP has been bought yet. A partner, sales associate, crew member, customer or owner buys 2 super tokens for $8.50 + GST, or pays 1,000 XP per token. Profit shows here as soon as either happens.</div>`}
    <div class="tiny dim mt10">XP buys: ${numFmt(SUPER_TOKEN_XP_PRICE)} XP per token, worth ${numFmt(SUPER_TOKEN_XP)} Super XP, so ${numFmt(SUPER_TOKEN_XP_MARGIN)} XP per token stays with Tiger Striped. Funds buys: $8.50 + GST for 2 super tokens (1,700 Super XP); cash is the base price before GST.</div>
  </div>`;
  };
  function moneyPage() {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) {
      return { title: "Money", eyebrow: "Office", html: `<div class="card"><div class="empty"><b>Office only</b>Money is open to sales and administrators.</div></div>` };
    }
    const m = moneySummary(s2);
    const recent = m.invoices.slice().sort((a, b) => new Date(b.at || b.issuedAt || 0) - new Date(a.at || a.issuedAt || 0)).slice(0, 8);
    const today2 = todayISO();
    const open = m.unpaid.slice().sort((a, b) => new Date(a.due || 0) - new Date(b.due || 0));
    const overdue = open.filter((i) => i.due && i.due < today2);
    const deposits = open.filter((i) => depositDueOn(i) && !overdue.includes(i));
    const soon = open.filter((i) => !depositDueOn(i) && !overdue.includes(i));
    const jobs = s2.roofing?.workOrders || [];
    const readyToBill = jobs.filter((w) => String(w.status) === "completed" && !(s2.invoices || []).some((i) => i.woId === w.id));
    const invoices = s2.invoices || [];
    const crewToPay = jobs.filter((w) => !w.contractorPaidAt && jobPaidInFull(s2, w)).map((w) => ({ inv: invoices.find((i) => i.woId === w.id), w }));
    const billRow = (i, note) => `<div class="between wrap" style="gap:8px;padding:9px 0;border-bottom:1px solid var(--line)">
    <span><b>${esc(i.id)}</b> \xB7 ${esc(i.customer || "Customer")}<div class="tiny dim">${esc(note)}${i.address ? ` \xB7 ${esc(i.address)}` : ""}</div></span>
    <span class="flex gap6 wrap" style="align-items:center">
      <span class="num">${money(invoiceBalanceOf(i))}</span>
      <button class="btn xs subtle" data-action="invoice-remind" data-id="${esc(i.id)}">${icon("bell")}Remind</button>
      ${i.woId && workOrderById(i.woId) ? `<a class="btn xs ghost" href="#/job/${esc(i.woId)}">Open</a>` : ""}
    </span>
  </div>`;
    return {
      title: "Money",
      eyebrow: "Tiger Striped \xB7 Office",
      html: `
      <div class="page-head">
        <div><div class="flex gap8 mb6">${badge("Money in one place", "tiger")}</div><h1>Money</h1><div class="lede">What is owed, what has landed and what is still sitting in a quote. Start with the unpaid invoices; everything else is already filed.</div></div>
        <div class="actions">${rowsMoreButton("invoices")}<button class="btn ghost" data-action="money-digest" title="Email yourself this week's unpaid bills and payments on signing">${icon("mail")}Email the summary</button>${get().role === "admin" ? `<a class="btn ghost" href="#/accounting">${icon("chart")}Accounting &amp; books</a>` : ""}<a class="btn ghost" href="#/roofing-documents/invoice">${icon("file")}Invoices</a></div>
      </div>
      <div class="grid g4 mb18">
        ${stat({ k: "Outstanding", v: money(m.outstanding), s: `${m.unpaidCount} bill${m.unpaidCount === 1 ? "" : "s"} to settle`, tone: "accent" })}
        ${stat({ k: "Payments on signing due", v: money(m.deposit), s: "Signed contracts waiting on the first payment", tone: m.deposit > 0 ? "warn" : void 0 })}
        ${stat({ k: "Overdue", v: String(m.overdueCount), s: `${money(m.overdueAmount)} past its due date`, tone: m.overdueCount ? "bad" : void 0 })}
        ${stat({ k: "Received", v: money(m.received), s: `${m.paidCount} bill${m.paidCount === 1 ? "" : "s"} paid in full` })}
      </div>
      ${superXpProfitCard(s2)}
      <div class="grid g-2-1">
        <div class="card">
          <div class="card-head"><h3>${icon("wallet")}What needs collecting</h3><div class="right">${badge(`${m.unpaidCount} open`, m.unpaidCount ? "warn" : "ok")}</div></div>
          ${!m.unpaid.length ? empty("Nothing owed", "Every issued bill is settled. A new bill appears here once it is issued on a finished job.") : `
            ${deposits.length ? `<div class="eyebrow mt6">Payments on signing due on signed contracts</div>${deposits.map((i) => billRow(i, `Signed \xB7 ${i.depositPct}% payment on signing due`)).join("")}` : ""}
            ${overdue.length ? `<div class="eyebrow mt14" style="color:var(--bad)">Overdue</div>${overdue.map((i) => billRow(i, `Was due ${fmtDate(i.due)}`)).join("")}` : ""}
            ${soon.length ? `<div class="eyebrow mt14">Balance due</div>${soon.map((i) => billRow(i, i.due ? `Due ${fmtDate(i.due)}` : "Issued and waiting")).join("")}` : ""}`}
          <div class="tiny dim mt10">${icon("bell")} A reminder is emailed a week before the due date and again once a bill is overdue. Remind sends one now.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("clock")}Finish the paperwork</h3></div>
          ${readyToBill.length ? `<div class="eyebrow">Finished, not billed</div>${readyToBill.slice(0, 6).map((w) => `<div class="between small" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${esc(w.id)}</b><div class="tiny dim">${esc(w.address || "")} \xB7 job complete</div></span><a class="btn xs subtle" href="#/job/${esc(w.id)}">Invoice</a></div>`).join("")}` : ""}
          ${crewToPay.length ? `<div class="eyebrow ${readyToBill.length ? "mt14" : ""}">Crew payments to release</div>${crewToPay.slice(0, 6).map(({ inv, w }) => `<div class="between small" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${esc(w.id)}</b><div class="tiny dim">${esc(inv.customer || "")} \xB7 customer paid</div></span><a class="btn xs subtle" href="#/job/${esc(w.id)}">Release</a></div>`).join("")}` : ""}
          ${!readyToBill.length && !crewToPay.length ? `<div class="tiny dim">Nothing waiting. Every finished job has its bill, and every paid job has its crew payment released.</div>` : ""}
          <div class="eyebrow mt14">Recent bills</div>
          ${recent.length ? recent.map((i) => `<div class="between small" style="padding:8px 0;border-bottom:1px solid var(--line)"><span><b>${esc(i.id)}</b><div class="tiny dim">${esc(i.customer || "Customer")} \xB7 ${esc(invoiceStatusText(i))}</div></span><span class="num">${money(i.status === "paid" ? invoiceValue(i) : invoiceBalanceOf(i))}</span></div>`).join("") : '<div class="tiny dim">No invoices yet.</div>'}
        </div>
      </div>
      ${callListCard(s2)}
      ${mailCard()}
      ${walletReconcileHtml(s2)}`
    };
  }
  function searchIndex() {
    const s2 = get();
    const role = s2.role === "admin" && s2.adminView && s2.adminView.role ? s2.adminView.role : s2.role;
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    const add = (group, title, sub, href, ic) => {
      const key = `${group}|${title}|${href}`;
      if (!href || seen.has(key)) return;
      seen.add(key);
      out.push({ group, title, sub, href, icon: ic });
    };
    const trim = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    /* A crew login searches its own partner's jobs, never the customer book,
       quotes, invoices, documents or the partner roster. */
    if (role === "worker") {
      const myId = s2.staffContractorId || currentPersona()?.contractorId || "";
      (s2.roofing?.workOrders || []).filter((w) => w && w.auction?.winnerId === myId).forEach((w) => add("Your jobs", `${w.id} \xB7 ${w.address || "Job"}`, [w.city, w.status].filter(Boolean).join(" \xB7 "), `#/job/${w.id}`, "hammer"));
      return out;
    }
    /* A partner searches only their own won jobs and partner papers. Customer
       names, other jobs, quotes and invoices stay with the office. */
    if (role === "contractor") {
      const myId = s2.staffContractorId || currentPersona()?.contractorId || "";
      const partnerPaper = (d) => /^(SUB-|PAYRCPT-|AWARD-)/.test(String(d && d.id || ""));
      (s2.roofing?.workOrders || []).filter((w) => w && (w.auction?.winnerId === myId || w.contractorId === myId)).forEach((w) => add("Your jobs", `${w.id} \xB7 ${w.address || "Job"}`, [w.city, tradeLabel(w), w.status].filter(Boolean).join(" \xB7 "), `#/job/${w.id}`, "hammer"));
      (s2.roofing?.documents || []).filter(partnerPaper).forEach((d) => add("Your papers", d.name || d.fileName || d.id, [d.woId, d.typeLabel].filter(Boolean).join(" \xB7 "), d.woId ? `#/job/${d.woId}` : "#/partner-money", "file"));
      return out;
    }
    /* A homeowner searches only their own jobs, quotes, invoices and papers. */
    if (role === "customer") {
      const email = String(s2.customerSession || s2.auth?.email || "").toLowerCase();
      const cust = (s2.customers || []).find((c) => c && String(c.email || "").toLowerCase() === email);
      if (!cust) return out;
      const name = String(cust.name || "").toLowerCase();
      const address = trim(cust.address);
      const ownJob = (w) => {
        if (!w) return false;
        if (w.customerEmail) return String(w.customerEmail).toLowerCase() === email;
        if (w.customerId) return w.customerId === cust.id;
        return Boolean(name && String(w.customer || "").toLowerCase() === name || address && trim(w.address) === address);
      };
      const ownEstimate = (e) => {
        if (!e) return false;
        if (String(e.customerEmail || "").trim()) return String(e.customerEmail).toLowerCase() === email;
        return Boolean(address && trim(e.address) === address || name && String(e.customer || "").toLowerCase() === name);
      };
      const jobs = (s2.roofing?.workOrders || []).filter(ownJob);
      const jobIds = new Set(jobs.map((w) => w.id));
      jobs.forEach((w) => add("Your jobs", `${w.id} \xB7 ${w.address || "Job"}`, [w.city, w.status].filter(Boolean).join(" \xB7 "), `#/customer-progress/${w.id}`, "hammer"));
      (s2.roofing?.estimates || []).filter(ownEstimate).forEach((e) => add("Your quotes", `${e.quoteId || e.id} \xB7 ${e.customer || cust.name || "Quote"}`, [e.address, e.city].filter(Boolean).join(" \xB7 "), "#/customer-estimates", "file"));
      (s2.invoices || []).filter((i) => i && (i.customerId === cust.id || jobIds.has(i.woId) || String(i.customerEmail || "").toLowerCase() === email)).forEach((i) => add("Your documents", `${i.id} \xB7 ${i.status || "invoice"}`, [money(invoiceValue(i)), i.woId].filter(Boolean).join(" \xB7 "), `#/customer-documents${i.woId ? `/${i.woId}` : ""}`, "bill"));
      (s2.roofing?.documents || []).filter((d) => d && d.kind !== "payout" && (String(d.customerEmail || "").toLowerCase() === email || (name && String(d.customer || "").toLowerCase() === name) || jobIds.has(d.woId))).forEach((d) => add("Your documents", d.name || d.fileName || d.id, [d.woId, d.typeLabel].filter(Boolean).join(" \xB7 "), `#/customer-documents${d.woId ? `/${d.woId}` : ""}`, "file"));
      return out;
    }
    if (role !== "admin" && role !== "sales") return out;
    (s2.customers || []).forEach((c) => add("Customers", c.name || c.email, [c.email, c.address, c.city].filter(Boolean).join(" \xB7 "), `#/customer-timeline/${encodeURIComponent(c.email || c.id || c.name)}`, "user"));
    (s2.roofing?.workOrders || []).forEach((w) => add("Work orders", `${w.id} \xB7 ${w.address || "Work order"}`, [w.customer, w.city, tradeLabel(w), w.status].filter(Boolean).join(" \xB7 "), `#/job/${w.id}`, "hammer"));
    (s2.roofing?.estimates || []).forEach((e) => add("Quotes & estimates", `${e.quoteId || e.id} \xB7 ${e.customer || "Customer"}`, [e.address, e.city, tradeLabel(e), money(e.estimate || 0)].filter(Boolean).join(" \xB7 "), "#/quote-portal", "file"));
    (s2.invoices || []).forEach((i) => add("Invoices", `${i.id} \xB7 ${i.customer || "Customer"}`, [money(invoiceValue(i)), i.status, i.woId].filter(Boolean).join(" \xB7 "), "#/roofing-documents/invoice", "bill"));
    (s2.roofing?.documents || []).filter((d) => !(role === "sales" && d.kind === "payout")).forEach((d) => add("Documents", d.name || d.fileName || d.id, [d.customer, d.woId, d.typeLabel].filter(Boolean).join(" \xB7 "), "#/roofing-documents", "file"));
    (s2.roofing?.contractors || []).forEach((c) => add("Partners", c.company || c.name, [c.city, c.trade, c.email].filter(Boolean).join(" \xB7 "), c.id ? `#/contractor/${c.id}` : "#/contractors", "users"));
    return out;
  }
  function searchResultsHtml(query = "") {
    const terms = String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
    const state = get();
    const role = state.role === "admin" && state.adminView && state.adminView.role ? state.adminView.role : state.role;
    const all = searchIndex();
    const hits = (terms.length ? all.filter((x) => terms.every((t) => `${x.group} ${x.title} ${x.sub}`.toLowerCase().includes(t))) : all).slice(0, 30);
    const hint = role === "customer" ? "Try your job number, address, quote or document name." : role === "worker" ? "Try your job number or address." : role === "contractor" ? "Try your won job or partner paper." : "Try a customer name, address, job number, quote number or document name.";
    /* Marked, so the office's own answers can replace it: a phone with nothing of
       its own is not the same as an office with nothing to find. */
    if (!hits.length) return `<div data-search-empty>${emptyState("No match", hint, { icon: "search", action: "search-clear", label: "Clear search" })}</div>`;
    const groups = [...new Set(hits.map((h) => h.group))];
    return groups.map((group) => `<div class="search-group"><div class="search-group-label">${esc(group)}</div>${hits.filter((h) => h.group === group).map((h) => `<a class="search-hit" href="#" data-action="search-go" data-id="${esc(h.href)}"><span class="search-hit-ico">${icon(h.icon)}</span><span><b>${esc(h.title)}</b><em>${esc(h.sub || "")}</em></span><span class="today-go">\u203A</span></a>`).join("")}</div>`).join("");
  }

