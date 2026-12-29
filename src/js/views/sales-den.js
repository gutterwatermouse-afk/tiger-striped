  // files/js/views/sales-den.js
  var reminderKey = "";
  var reminderTimer = 0;
  var fmtTime2 = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone: "America/Edmonton" });
  };
  var dayLabel3 = (iso) => {
    if (!iso) return "";
    const d = /* @__PURE__ */ new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
  };
  var pct2 = (n4) => `${Math.max(3, Math.round(Number(n4) || 0))}%`;
  var first2 = (name) => String(name || "").split(" ")[0] || "Associate";
  var targetFromForm = (form) => {
    const s2 = get();
    if (s2.role !== "admin") return salesAssociateFor().id;
    const asked = form?.querySelector('[name="salesId"]')?.value;
    return salesAssociateFor(asked).id;
  };
  var reminderBody = (appointments) => `
  <div class="sales-reminder">
    <div class="small muted mb12">These are in your book for tomorrow. Read the note before you walk in \u2014 the last conversation is the best opening.</div>
    ${appointments.map((a) => `<div class="sales-reminder-row">
      <div class="sales-reminder-time"><b>${esc(a.time || "Time TBC")}</b><span>${esc(a.type || "Meeting")}</span></div>
      <div class="sales-reminder-main">
        <div class="t">${esc(a.contact || "Customer")}</div>
        <div class="s">${esc(a.location || "Location to confirm")}${a.phone ? ` \xB7 ${esc(a.phone)}` : ""}</div>
        ${a.notes ? `<div class="s mt4">${esc(a.notes)}</div>` : ""}
      </div>
    </div>`).join("")}
    <div class="note mt14"><b>Before you go:</b> confirm the time, bring the one-page scope and the sample board, and know the two start dates you can offer. Ask for the next step before you leave.</div>
  </div>`;
  var statsBar = (r) => `
  <div class="sales-stats-bar" id="sales-stats">
    <div class="sales-stats-who">
      <div class="tiny dim">${get().role === "admin" ? "Member selected" : "Your private book"}</div>
      <div class="sales-stats-name">${esc(r.name)}</div>
      <div class="flex wrap gap6 mt6">${r.rank ? badge(`Rank #${r.rank} of ${r.rankOf}`, "tiger") : badge("Outside top 50", "muted")}${badge(r.region || "Alberta", "muted")}${r.closeout ? badge("Day closed", "ok") : badge("Day open", "warn")}${badge(`${r.closeStreak} day streak`, r.closeStreak ? "viking" : "muted")}<a class="btn xs ghost" href="#/sales-customers">${icon("users")}Customer book</a><a class="btn xs ghost" href="${get().role === "admin" ? `#/messenger/new-sales-${esc(r.id)}` : "#/messenger"}">${icon("chat")}${get().role === "admin" ? "Message" : "Message office"}</a></div>
    </div>
    <div class="sales-stat"><div class="k">Revenue sold</div><div class="v num">${money(r.soldRevenue)}</div><div class="s">${r.soldJobs} sold \xB7 ${r.myJobs.length} billed</div></div>
    <div class="sales-stat"><div class="k">Gross commission</div><div class="v num">${money(r.grossCommission)}</div><div class="s">earned on collected jobs \xB7 ${money(r.postedCommission)} posted to books</div></div>
    <div class="sales-stat"><div class="k">Expenses logged</div><div class="v num">${money(r.expenses)}</div><div class="s">${money(r.personalExpenses)} paid personally</div></div>
    <div class="sales-stat"><div class="k">Net commission</div><div class="v num">${money(r.netCommission)}</div><div class="s">after your own expenses, before tax</div></div>
    <div class="sales-stat"><div class="k">CRA set-aside</div><div class="v num">${money(r.cra)}</div><div class="s">estimate, not withheld</div></div>
    <div class="sales-stat"><div class="k">Commission due</div><div class="v num">${money(r.due)}</div><div class="s">${money(r.paid)} paid \xB7 ${money(r.postedCommission)} posted</div></div>
  </div>`;
  /* The live board is the room's pulse: computed from the same calls, leads and
     appointments the forms below save, scoped to one associate or the floor. */
  var liveSalesBlock = (r, isAdmin) => {
    const desk = ensureDesk();
    const scope = isAdmin ? "" : r.id;
    const mine = (x) => !scope || x.salesId === scope;
    const today2 = todayISO();
    const calls = desk.calls.filter((x) => mine(x) && x.date === today2);
    const leads = desk.leads.filter((x) => mine(x) && x.date === today2);
    const wins = leads.filter((x) => x.result === "Won");
    const losses = leads.filter((x) => x.result === "Lost");
    const wonValue = round2(wins.reduce((n4, x) => n4 + (Number(x.value) || 0), 0));
    const appointments = desk.appointments.filter((x) => mine(x) && String(x.createdAt || "").slice(0, 10) === today2);
    const recentCalls = calls.filter((x) => x.at && Date.now() - new Date(x.at).getTime() < 30 * 60 * 1e3).length;
    const winRate = wins.length + losses.length ? Math.round(wins.length / (wins.length + losses.length) * 100) : 0;
    const days = [...Array(7)].map((_, i) => addDays(today2, i - 6));
    const counts = days.map((day) => desk.calls.filter((x) => mine(x) && x.date === day).length);
    const max = Math.max(1, ...counts);
    const stamp = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", second: "2-digit" });
    return `<div class="sales-live" id="sales-live" aria-live="polite">
      <div class="sales-live-head">
        <div class="sales-live-title"><span class="sales-live-dot"></span><b>Live</b><span>${isAdmin ? "The whole sales floor" : "Your private book"}</span></div>
        <div class="sales-live-stamp">Updated ${esc(stamp)} \xB7 reflects every call, lead and appointment as it is logged</div>
      </div>
      <div class="sales-live-grid">
        <div><b>${calls.length}</b><span>calls today</span></div>
        <div><b>${leads.length}</b><span>leads today</span></div>
        <div><b>${money(wonValue)}</b><span>won today</span></div>
        <div><b>${appointments.length}</b><span>appointments set</span></div>
        <div><b>${winRate}%</b><span>win rate today</span></div>
        <div><b>${recentCalls}</b><span>calls last 30 min</span></div>
      </div>
      <div class="sales-live-foot">
        <span><b>${r.name}</b> ${isAdmin ? "is the selected book" : "is your book"} \xB7 ${r.closeout ? "day closed" : "day open"}</span>
        <span class="sales-live-series" aria-label="Calls over the last seven days">${counts.map((count, i) => `<i style="height:${Math.max(4, Math.round(count / max * 100))}%" title="${esc(days[i])} \xB7 ${count} call${count === 1 ? "" : "s"}"></i>`).join("")}</span>
        <span class="tiny dim">calls \xB7 last 7 days</span>
      </div>
    </div>`;
  };
  var memberChart = (rows, selectedId) => {
    const top = rows.slice().sort((a, b) => b.soldRevenue - a.soldRevenue).slice(0, 12);
    const max = Math.max(1, ...top.map((r) => r.soldRevenue));
    return `
    <div class="card sales-chart-card">
      <div class="card-head"><h3>Revenue by associate</h3><div class="right">${badge("Click a bar", "muted")}</div></div>
      <div class="sales-chart">
        ${top.map((r) => `<a class="sales-chart-bar ${r.id === selectedId ? "active" : ""}" href="#/sales-den/${esc(r.id)}" title="${esc(r.name)} \xB7 ${money(r.soldRevenue)} sold \xB7 Rank #${r.rank || "\u2014"} of ${r.rankOf}">
          <span class="sales-chart-fill" style="height:${pct2(r.soldRevenue / max * 100)}"></span>
          <span class="sales-chart-label">${esc(first2(r.name))}</span>
        </a>`).join("")}
      </div>
      <div class="sales-chart-axis"><span>Top ${top.length} by revenue sold</span><span>Every member is in the book below</span></div>
      <details class="fold mt12">
        <summary>All ${rows.length} associates <span class="tiny dim">\u2014 click a name to open their stats</span></summary>
        <div class="tbl-wrap mt10"><table class="tbl compact sales-member-table">
          <thead><tr><th>Associate</th><th class="r">Rank</th><th>Region</th><th class="r">Revenue sold</th><th class="r">Commission</th><th>Today</th></tr></thead>
          <tbody>${rows.slice().sort((a, b) => (a.rank || 999) - (b.rank || 999) || a.name.localeCompare(b.name)).map((r) => `<tr class="${r.id === selectedId ? "selected" : ""}">
            <td><a href="#/sales-den/${esc(r.id)}"><b>${esc(r.name)}</b></a><div class="tiny dim">${esc(r.id)}</div></td>
            <td class="r num"><b>#${r.rank || "\u2014"}</b></td>
            <td class="small muted">${esc(r.region || "")}</td>
            <td class="r num">${money(r.soldRevenue)}</td>
            <td class="r num">${money(r.grossCommission)}</td>
            <td>${r.closeout ? badge("Closed", "ok") : badge(`${r.callsToday} calls`, "warn")}</td>
          </tr>`).join("")}</tbody>
        </table></div>
      </details>
    </div>`;
  };
  var purchasingCard = (salesId) => {
    const pos = purchaseOrdersForSales(salesId);
    const pending = pos.filter((p) => !["sent", "received"].includes(p.status));
    const value = round2(pending.reduce((n4, p) => n4 + (Number(p.total) || 0), 0));
    const jobs = [...new Set(pending.map((p) => p.woId))];
    return `<div class="card sales-glance">
    <div class="card-head"><h3>${icon("file")}Your purchase orders</h3><div class="right">${badge(pending.length ? `${pending.length} to send` : "Clear", pending.length ? "warn" : "ok")}</div></div>
    <div class="small muted">The supplier orders for your jobs are raised from the takeoff. Checking and sending them to the yard is your job.</div>
    <div class="sales-glance-grid mt12">
      <div><b class="num">${pending.length}</b><span>to send</span></div>
      <div><b class="num">${jobs.length}</b><span>jobs</span></div>
      <div><b class="num">${money(value)}</b><span>committed</span></div>
      <div><b class="num">${pos.filter((p) => p.status === "received").length}</b><span>received</span></div>
    </div>
    ${pending.length ? `<div class="col gap6 mt12">${pending.slice(0, 4).map((p) => `<a href="#/purchase-orders" class="between" style="text-decoration:none;color:inherit;padding:7px 9px;border:1px solid var(--line);border-radius:9px">
      <span><b class="small">${esc(p.woId)}</b> <span class="tiny dim">\xB7 ${esc(p.supplier)}</span></span>
      <span class="tiny num">${money(p.total)}</span>
    </a>`).join("")}</div>` : '<div class="note ok mt12">Nothing waiting. Every supplier order on your jobs has left the office.</div>'}
    <div class="btn-row mt12"><a class="btn ${pending.length ? "primary" : "subtle"} sm" href="#/purchase-orders">${icon("send")}Open my purchase orders</a></div>
  </div>`;
  };
  var ownChart = (rows) => {
    if (!rows.length) return `<div class="card">${emptyState("No sales chart yet", "Your revenue chart fills in when your first work order is sold.")}</div>`;
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return `
    <div class="card sales-chart-card">
      <div class="card-head"><h3>Your revenue by trade</h3><div class="right">${badge("Private to you", "viking")}</div></div>
      <div class="sales-chart own">
        ${rows.map(([trade, value]) => `<div class="sales-chart-bar">
          <span class="sales-chart-fill" style="height:${pct2(value / max * 100)}"></span>
          <span class="sales-chart-label">${esc(trade)}</span>
        </div>`).join("")}
      </div>
      <div class="sales-chart-axis"><span>Sold work by trade</span><span>${money(rows.reduce((n4, r) => n4 + r[1], 0))} total</span></div>
    </div>`;
  };
  var callForm = (r) => `
  <form class="card sales-form" data-action="sales-call">
    <input type="hidden" name="salesId" value="${esc(r.id)}">
    <div class="card-head"><h3>${icon("chat")}Log a phone call</h3><div class="right">${badge("Today", "muted")}</div></div>
    <div class="grid g2 gap12">
      ${field({ label: "Who did you talk to?", id: "call-contact", placeholder: "Name of the person" })}
      ${field({ label: "Phone", id: "call-phone", type: "tel", placeholder: "(403) 555-0123", required: false })}
      ${field({ label: "Direction", id: "call-direction", type: "select", options: ["Outbound", "Inbound"], required: false })}
      ${field({ label: "What was it about?", id: "call-topic", placeholder: "Hail claim, leaking chimney, quote follow-up" })}
    </div>
    ${field({ label: "What was said \u2014 their words, not yours", id: "call-notes", type: "textarea", placeholder: "The leak is over the back bedroom. The insurer approved the tear-off. They want it done before the first snow.", required: false })}
    <div class="grid g2 gap12">
      ${field({ label: "Outcome", id: "call-outcome", type: "select", options: ["Follow-up", "Appointment set", "Quote requested", "Won", "Lost", "Not interested"], required: false })}
      ${field({ label: "Follow up on", id: "call-followup", type: "date", required: false })}
    </div>
    <button class="btn primary mt12" type="submit">${icon("check")}Save call</button>
  </form>`;
  var noteForm = (r) => `
  <form class="card sales-form" data-action="sales-note">
    <input type="hidden" name="salesId" value="${esc(r.id)}">
    <div class="card-head"><h3>${icon("file")}File a work note</h3><div class="right">${badge("Today", "muted")}</div></div>
    ${field({ label: "Note", id: "note-text", type: "textarea", rows: 4, placeholder: "Roof measured at 28 squares. Back valley needs ice and water. Customer wants the gutters included." })}
    ${field({ label: "Tag", id: "note-tag", type: "select", options: ["General", "Site visit", "Phone", "Office", "Follow-up", "Win", "Loss"], required: false })}
    <button class="btn primary mt12" type="submit">${icon("check")}Save note</button>
  </form>`;
  var appointmentForm = (r) => `
  <form class="card sales-form" data-action="sales-appointment">
    <input type="hidden" name="salesId" value="${esc(r.id)}">
    <div class="card-head"><h3>${icon("calendar")}Book an appointment</h3><div class="right">${badge("Reminder tomorrow", "tiger")}</div></div>
    <div class="grid g2 gap12">
      ${field({ label: "Date", id: "appt-date", type: "date", value: addDays(todayISO(), 1) })}
      ${field({ label: "Time", id: "appt-time", type: "time", value: "12:00" })}
      ${field({ label: "Type", id: "appt-type", type: "select", options: ["Meeting", "Lunch", "Site visit", "Phone call", "Insurance meeting"], required: false })}
      ${field({ label: "With", id: "appt-contact", placeholder: "Customer name" })}
      ${field({ label: "Phone", id: "appt-phone", type: "tel", placeholder: "(403) 555-0123", required: false })}
      ${field({ label: "Where", id: "appt-location", placeholder: "Customer home, caf\xE9, site", required: false })}
    </div>
    ${field({ label: "What do you need to do?", id: "appt-notes", type: "textarea", placeholder: "Bring the sample board and two start-date options. Walk the back slope first.", required: false })}
    <button class="btn primary mt12" type="submit">${icon("calendar")}Book it</button>
  </form>`;
  var leadForm = (r) => `
  <form class="card sales-form" data-action="sales-lead">
    <input type="hidden" name="salesId" value="${esc(r.id)}">
    <div class="card-head"><h3>${icon("star")}Log a lead win or loss</h3><div class="right">${badge("Lease = lead", "muted")}</div></div>
    <div class="grid g2 gap12">
      ${field({ label: "Lead / customer", id: "lead-name", placeholder: "Name" })}
      ${field({ label: "Value", id: "lead-value", type: "number", min: 0, step: 0.01, placeholder: "18400" })}
      ${field({ label: "Result", id: "lead-result", type: "select", options: ["Won", "Lost"] })}
      ${field({ label: "Source", id: "lead-source", type: "select", options: ["Phone call", "Referral", "Website", "Repeat customer", "Insurance", "Walk-up"], required: false })}
    </div>
    ${field({ label: "Why did it win or lose?", id: "lead-reason", type: "textarea", rows: 2, placeholder: "Won on scope and start date. Lost to a cheaper quote that excluded the valleys.", required: false })}
    <button class="btn primary mt12" type="submit">${icon("check")}Save lead</button>
  </form>`;
  var expenseForm = (r) => `
  <form class="card sales-form" data-action="sales-expense">
    <input type="hidden" name="salesId" value="${esc(r.id)}">
    <div class="card-head"><h3>${icon("card")}Log an expense</h3><div class="right">${badge("Posts to books", "tiger")}</div></div>
    <div class="grid g2 gap12">
      ${field({ label: "Date", id: "exp-date", type: "date", value: todayISO() })}
      ${field({ label: "Amount (incl. GST)", id: "exp-amount", type: "number", min: 0, step: 0.01, placeholder: "38.50" })}
      ${field({ label: "Category", id: "exp-category", type: "select", options: EXPENSE_CATEGORIES })}
      ${field({ label: "Vendor", id: "exp-vendor", placeholder: "Gas station, caf\xE9, parking" })}
      ${field({ label: "Paid by", id: "exp-paidby", type: "select", options: ["Tiger", "Me"] })}
      ${field({ label: "Receipt / reference", id: "exp-receipt", placeholder: "Receipt number", required: false })}
    </div>
    ${field({ label: "What was it for?", id: "exp-notes", type: "textarea", rows: 2, placeholder: "Fuel for three site visits in Airdrie.", required: false })}
    <div class="tiny dim mt6">Tiger-paid expenses post to the books immediately. Expenses you paid personally stay in your tax file and reduce your net commission.</div>
    <button class="btn primary mt12" type="submit">${icon("check")}Save expense</button>
  </form>`;
  var closeDayCard = (r, isAdmin) => {
    if (r.closeout) {
      const c = r.closeout;
      return `<div class="card sales-close-card closed">
      <div class="card-head"><h3>${icon("check")}Day closed</h3><div class="right">${badge(fmtTime2(c.at), "ok")}</div></div>
      <div class="sales-close-stats">
        <div><b>${c.calls}</b><span>${c.calls === 1 ? "call" : "calls"}</span></div>
        <div><b>${c.appointmentsSet || 0}</b><span>${(c.appointmentsSet || 0) === 1 ? "appointment" : "appointments"}</span></div>
        <div><b>${c.wins}</b><span>${c.wins === 1 ? "win" : "wins"}</span></div>
        <div><b>${c.losses}</b><span>${c.losses === 1 ? "loss" : "losses"}</span></div>
      </div>
      <div class="small mt10"><b>What happened:</b> ${esc(c.notes)}</div>
      ${c.tomorrow ? `<div class="small muted mt6"><b>Tomorrow:</b> ${esc(c.tomorrow)}</div>` : ""}
      ${c.blocker ? `<div class="small muted mt6"><b>Blocked by:</b> ${esc(c.blocker)}</div>` : ""}
      <div class="tiny dim mt10">This closeout is a permanent record. It cannot be deleted or overwritten.</div>
    </div>`;
    }
    if (isAdmin) {
      return `<div class="card sales-close-card open">
      <div class="card-head"><h3>${icon("alert")}Day still open</h3><div class="right">${badge("Required daily", "warn")}</div></div>
      <div class="small muted">The associate has not filed the end-of-day closeout yet. It locks in the call count, appointments set, wins and losses for today.</div>
    </div>`;
    }
    return `<form class="card sales-close-card open" data-action="sales-close">
    <input type="hidden" name="salesId" value="${esc(r.id)}">
    <div class="card-head"><h3>${icon("alert")}Close your day</h3><div class="right">${badge("Required every day", "warn")}</div></div>
    <div class="sales-close-stats">
      <div><b>${r.callsToday}</b><span>calls logged</span></div>
      <div><b>${r.winsToday}</b><span>wins</span></div>
      <div><b>${r.lossesToday}</b><span>losses</span></div>
      <div><b>${money(r.winsValue)}</b><span>won today</span></div>
    </div>
    ${field({ label: "What happened today?", id: "close-notes", type: "textarea", rows: 3, placeholder: "Two solid conversations, one site visit. Lost the Okoye job on price \u2014 their quote left out the valleys." })}
    <div class="grid g2 gap12">
      ${field({ label: "First move tomorrow", id: "close-tomorrow", placeholder: "Call the two insurance customers before 10am.", required: false })}
      ${field({ label: "What is blocking you?", id: "close-blocker", placeholder: "Waiting on the adjuster report.", required: false })}
    </div>
    <button class="btn primary mt12" type="submit">${icon("lock")}Close my day</button>
    <div class="tiny dim mt6">Closing the day is required. It writes the counts from your calls and leads into a dated record that cannot be deleted.</div>
  </form>`;
  };
  var tomorrowCard = (r) => {
    const list2 = r.tomorrow || [];
    return `<div class="card sales-tomorrow">
    <div class="card-head"><h3>${icon("sun")}Tomorrow\u2019s appointments</h3><div class="right">${badge(dayLabel3(addDays(todayISO(), 1)), "tiger")}</div></div>
    ${list2.length ? list2.map((a) => `<div class="sales-appt">
      <div class="sales-appt-time"><b>${esc(a.time || "TBC")}</b><span>${esc(a.type || "Meeting")}</span></div>
      <div class="sales-appt-main"><div class="t">${esc(a.contact)}</div><div class="s">${esc(a.location || "Location to confirm")}</div>${a.notes ? `<div class="s mt4">${esc(a.notes)}</div>` : ""}</div>
    </div>`).join("") : `<div class="small muted">No appointments booked for tomorrow yet. If you set one today, it will pop up here and remind you when you open the den.</div>`}
    <div class="btn-row mt12"><a class="btn subtle sm" href="#/sales-den${get().role === "admin" ? `/${esc(r.id)}` : ""}">${icon("calendar")}Open the appointment book</a></div>
  </div>`;
  };
  var todayLists = (r) => {
    const calls = r.calls || [];
    const leads = r.leadsToday || [];
    const notes = r.notes || [];
    return `<div class="grid g2 mt14">
    <div class="card">
      <div class="card-head"><h3>Today\u2019s calls</h3><div class="right">${badge(`${calls.length}`, "muted")}</div></div>
      ${calls.length ? `<div class="sales-list">${calls.slice(0, 8).map((c) => `<div class="sales-list-row">
        <div class="sales-list-time">${esc(fmtTime2(c.at))}</div>
        <div class="sales-list-main"><div class="t">${esc(c.contact)} <span class="tiny dim">${esc(c.direction)}</span></div><div class="s">${esc(c.topic)}</div>${c.notes ? `<div class="s mt2">${esc(c.notes)}</div>` : ""}</div>
        <div class="sales-list-end">${badge(c.outcome || "Logged", c.outcome === "Won" ? "ok" : "muted")}</div>
      </div>`).join("")}</div>` : emptyState("No calls logged today", "Every call gets a name, a topic and the customer\u2019s own words.", { icon: "chat" })}
    </div>
    <div class="card">
      <div class="card-head"><h3>Leads won &amp; lost</h3><div class="right">${badge(`${r.winRate}% win rate`, r.winRate >= 50 ? "ok" : "muted")}</div></div>
      ${leads.length ? `<div class="sales-list">${leads.map((l) => `<div class="sales-list-row">
        <div class="sales-list-time">${esc(fmtTime2(l.at))}</div>
        <div class="sales-list-main"><div class="t">${esc(l.name)}</div><div class="s">${esc(l.source || "")}${l.reason ? ` \xB7 ${esc(l.reason)}` : ""}</div></div>
        <div class="sales-list-end"><b class="num">${money(l.value)}</b><div>${badge(l.result, l.result === "Won" ? "ok" : "bad")}</div></div>
      </div>`).join("")}</div>` : emptyState("No lead outcomes today", "Log the wins and the losses. The losses teach the next call.", { icon: "users" })}
    </div>
    <div class="card">
      <div class="card-head"><h3>Appointment book</h3><div class="right">${badge("Next 8 days", "muted")}</div></div>
      ${upcomingAppointments(r.id).length ? `<div class="sales-list">${upcomingAppointments(r.id).map((a) => `<div class="sales-list-row">
        <div class="sales-list-time">${esc(dayLabel3(a.date))}<div class="tiny dim">${esc(a.time)}</div></div>
        <div class="sales-list-main"><div class="t">${esc(a.contact)} <span class="tiny dim">${esc(a.type)}</span></div><div class="s">${esc(a.location || "")}</div></div>
        <div class="sales-list-end">${badge(a.date === addDays(todayISO(), 1) ? "Tomorrow" : "Booked", a.date === addDays(todayISO(), 1) ? "tiger" : "muted")}</div>
      </div>`).join("")}</div>` : emptyState("No appointments yet", "Book the meeting, lunch or site visit here so it reminds you tomorrow.", { icon: "calendar" })}
    </div>
    <div class="card">
      <div class="card-head"><h3>Filed notes</h3><div class="right">${badge(`${notes.length} today`, "muted")}</div></div>
      ${notes.length ? `<div class="sales-list">${notes.slice(0, 8).map((n4) => `<div class="sales-list-row">
        <div class="sales-list-time">${esc(fmtTime2(n4.at))}</div>
        <div class="sales-list-main"><div class="t">${esc(n4.tag || "Note")}</div><div class="s">${esc(n4.text)}</div></div>
      </div>`).join("")}</div>` : emptyState("No notes filed today", "A note can be a site measurement, a customer\u2019s words, or what to fix on the next call.", { icon: "file" })}
    </div>
  </div>`;
  };
  var moneyCard = (r, isAdmin) => {
    const history2 = moneyHistory(r.id).slice(0, 18);
    return `<div class="card sales-money" id="sales-books">
    <div class="card-head"><h3>${icon("bill")}Sales staff books</h3><div class="right">${badge("Posted to accounting", "viking")}</div></div>
    <div class="grid g4 gap12">
      <div class="sales-money-stat"><span>Gross commission</span><b class="num">${money(r.grossCommission)}</b><em>8% of collected jobs \xB7 ${money(r.postedCommission)} posted</em></div>
      <div class="sales-money-stat"><span>Your expenses</span><b class="num">${money(r.personalExpenses)}</b><em>paid personally, for your tax file</em></div>
      <div class="sales-money-stat"><span>Net commission</span><b class="num">${money(r.netCommission)}</b><em>before income tax and CPP</em></div>
      <div class="sales-money-stat"><span>Commission due</span><b class="num">${money(r.due)}</b><em>${money(r.paid)} paid \xB7 ${money(r.postedCommission)} posted</em></div>
    </div>
    <div class="sales-money-actions">
      <div class="small muted">Commission is posted to <b>6000 Sales commission</b> and <b>2300 Commission payable</b>. A payout is a subcontractor payment: <b>Dr 2300 / Cr 1000</b>. Nothing is deleted; every row keeps its date and journal number.</div>
      <div class="flex wrap gap8">
        ${isAdmin && r.due > 0 ? `<button class="btn primary sm" data-action="sales-pay" data-id="${esc(r.id)}">${icon("card")}Record subcontractor payment</button>` : ""}
        ${isAdmin ? `<a class="btn subtle sm" href="#/accounting-portal">${icon("chart")}Open accounting portal</a>` : ""}
      </div>
      ${!isAdmin ? `<div class="tiny dim">The office records your payout. You will see it here with its date and journal number.</div>` : ""}
    </div>
    <div class="tbl-wrap mt14"><table class="tbl compact">
      <thead><tr><th>Date</th><th>Record</th><th>Detail</th><th class="r">Amount</th></tr></thead>
      <tbody>${history2.length ? history2.map((x) => `<tr>
        <td class="small nowrap">${esc(x.date || "\u2014")}</td>
        <td><b>${esc(x.kind)}</b><div class="tiny dim">${esc(x.label)}</div></td>
        <td class="small muted">${esc(x.detail)}</td>
        <td class="r num" style="color:${x.amount >= 0 ? "#8ef0b3" : "inherit"}">${x.amount >= 0 ? "+" : ""}${money(x.amount)}</td>
      </tr>`).join("") : `<tr><td colspan="4">${emptyState("No money history yet", "Commission, expenses and payouts appear here as they are posted.")}</td></tr>`}</tbody>
    </table></div>
  </div>`;
  };
  var craCard = (r) => `
  <div class="card sales-cra">
    <div class="card-head"><h3>${icon("shield")}CRA set-aside</h3><div class="right">${badge("Estimate", "warn")}</div></div>
    <div class="sales-cra-total">${money(r.cra)}</div>
    <div class="tiny dim">on ${money(r.grossCommission)} of commission and ${money(Math.max(0, r.netCommission))} of taxable commission</div>
    <table class="tbl compact fit mt12">
      <tbody>
        <tr><td><b>Income tax</b><div class="tiny dim">federal + Alberta on your profit</div></td><td class="r num">${money(r.incomeTax)}</td></tr>
        <tr><td><b>CPP</b><div class="tiny dim">self-employed: both halves, 11.9%</div></td><td class="r num">${money(r.cpp)}</td></tr>
        <tr><td><b>GST</b><div class="tiny dim">${r.gstRegistered ? "5% on commission · GST-registered" : "Not included · not marked GST-registered"}</div></td><td class="r num">${money(r.gst)}</td></tr>
        <tr><td><b>Total to set aside</b></td><td class="r num"><b>${money(r.cra)}</b></td></tr>
      </tbody>
    </table>
    <div class="btn-row mt10"><button class="btn xs ${r.gstRegistered ? "primary" : "ghost"}" type="button" data-action="sales-gst-toggle" data-id="${esc(r.id)}">${icon("check")}${r.gstRegistered ? "GST-registered · included" : "Mark as GST-registered"}</button></div>
    <div class="small muted mt10"><b>Why:</b> as a self-employed sales contractor you pay income tax on profit and both the employee and employer halves of CPP. If you are GST-registered, GST is not your money \u2014 you collect it on the commission and remit it. Tiger pays your commission gross; this is your set-aside, not a payroll deduction. If you are incorporated, your accountant will adjust the tax line.</div>
    <div class="tiny dim mt8">Estimate uses 25% combined Alberta income tax and 11.9% CPP. Your actual tax depends on your full-year income and deductions.</div>
  </div>`;
  var careCard = () => `
  <div class="card sales-care">
    <div class="card-head"><h3>${icon("user")}This company looks after its members</h3><div class="right">${badge("People before the number", "tiger")}</div></div>
    <div class="grid g3 gap14">
      <div><div class="sales-care-title">Your book is private</div><div class="small muted">A sales associate sees only their own calls, notes, leads, commission and CRA estimate. Nobody else\u2019s numbers are on your screen.</div></div>
      <div><div class="sales-care-title">Money never disappears</div><div class="small muted">Every commission, expense and subcontractor payment keeps its date and journal number. There is no delete button on money history.</div></div>
      <div><div class="sales-care-title">No public loser board</div><div class="small muted">The company chart is for the office. Your peers do not see your losses, your expenses or your CRA set-aside.</div></div>
      <div><div class="sales-care-title">A bad week is a conversation</div><div class="small muted">A slow week is something to work through with the office \u2014 not a reason to hide the phone. Ask for help early.</div></div>
      <div><div class="sales-care-title">Training is part of the job</div><div class="small muted">The playbook below is here on the clock. Read one play before your next call; practice it on the call after that.</div></div>
      <div><div class="sales-care-title">Safety outranks the sale</div><div class="small muted">Never promise a start date the crew cannot do safely. Weather, permits and a proper tear-off come before a signature.</div></div>
    </div>
  </div>`;
  var playCard = (p) => `<div class="sales-play">
  <div class="sales-play-name">${esc(p.name)}</div>
  <div class="sales-play-when"><b>Use it when:</b> ${esc(p.when)}</div>
  <div class="sales-play-say">${esc(p.say)}</div>
  <div class="sales-play-why"><b>Why it works:</b> ${esc(p.why)}</div>
</div>`;
  var playbook = () => `
  <div class="sales-playbook">
    <div class="between wrap mb10">
      <div><h2>The construction sales playbook</h2><div class="small muted mt4">A working study guide for phone calls and in-person sales \u2014 read a play, then use it on the next call.</div></div>
      ${badge("Deep study", "viking")}
    </div>
    <details class="fold" open>
      <summary>${icon("chat")}Phone sales \u2014 the first call, the follow-up and the close</summary>
      <div class="sales-plays">${PHONE_PLAYS.map(playCard).join("")}</div>
    </details>
    <details class="fold">
      <summary>${icon("home")}In-person sales \u2014 the driveway, the roof walk and the kitchen table</summary>
      <div class="sales-plays">${IN_PERSON_PLAYS.map(playCard).join("")}</div>
    </details>
    <details class="fold">
      <summary>${icon("hammer")}Construction-specific conversations \u2014 insurance, competing bids and change orders</summary>
      <div class="sales-plays">${CONSTRUCTION_PLAYS.map(playCard).join("")}</div>
    </details>
    <details class="fold">
      <summary>${icon("shield")}The five rules that keep the sale clean</summary>
      <div class="sales-plays">${SALES_ETHICS.map(([name, body]) => `<div class="sales-play"><div class="sales-play-name">${esc(name)}</div><div class="sales-play-when">${esc(body)}</div></div>`).join("")}</div>
    </details>
  </div>`;
  var restricted2 = () => ({
    title: "Sales associates den",
    eyebrow: "Sales",
    html: `<div class="page-head"><div><h1>Sales associates den</h1><div class="lede">A private daily book for the sales team.</div></div></div>
    <div class="card"><div class="card-head"><h3>Sales and office only</h3><div class="right">${badge("Restricted", "muted")}</div></div>
    <div class="small muted">This room is for sales associates and the administrator. Sign in with one of those accounts to open a book.</div></div>`
  });
  function salesDen(param) {
    const s2 = get();
    if (!["sales", "admin"].includes(s2.role)) return restricted2();
    const isAdmin = s2.role === "admin";
    const associate = salesAssociateFor(param);
    const r = salesStats(associate.id);
    if (!r) return restricted2();
    const rows = isAdmin ? salesStaffBooks() : [];
    const summary2 = isAdmin ? salesDeskSummary() : null;
    ensurePurchaseOrders();
    if (!isAdmin && r.tomorrow.length) {
      const key = `${r.id}:${todayISO()}`;
      if (reminderKey !== key) {
        reminderKey = key;
        clearTimeout(reminderTimer);
        reminderTimer = setTimeout(() => {
          if (!location.hash.startsWith("#/sales-den")) return;
          openModal({
            title: "Tomorrow\u2019s appointments",
            subtitle: `${r.tomorrow.length} thing${r.tomorrow.length === 1 ? "" : "s"} in your book for ${dayLabel3(addDays(todayISO(), 1))}`,
            body: reminderBody(r.tomorrow),
            action: "sales-reminder-ack",
            submitLabel: "Got it",
            hideCancel: true
          });
        }, 160);
      }
    }
    if (isAdmin && param) {
      setTimeout(() => {
        const el = document.getElementById("sales-stats");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
    return {
      title: "Sales associates den",
      eyebrow: "Sales",
      html: `
      <div class="sales-den">
        <div class="page-head">
          <div>
            <div class="flex wrap gap8 mb8">${badge("Sales associates den", "tiger")}${badge(isAdmin ? "Office view" : "Private to you", isAdmin ? "viking" : "ok")}${badge("Daily log required", "warn")}</div>
            <h1>${isAdmin ? "Every associate. One clean book." : "Your book. Your calls. Your money."}</h1>
            <div class="lede">${isAdmin ? "Open any member from the chart to see their activity, commission and CRA set-aside. The office sees the whole room; each associate sees only their own page." : "Log the calls, the names and what was said. Book tomorrow\u2019s meetings and lunches. Close the day before you leave. Your commission and expenses land in the sales staff books."}</div>
          </div>
          <div class="actions">${photoPickerHtml(associate.name, "sales")}${badge(r.closeout ? "Day closed" : "Day open", r.closeout ? "ok" : "warn")}</div>
        </div>

        ${liveSalesBlock(r, isAdmin)}

        ${statsBar(r)}

        ${receiptCreditCard()}

        <div class="grid g-2-1 mt18">
          <div class="col gap16">
            ${tomorrowCard(r)}
            ${closeDayCard(r, isAdmin)}
            ${isAdmin ? memberChart(rows, r.id) : ownChart(revenueByTrade(r.id))}
          </div>
          <div class="col gap16">
            <div class="card sales-glance">
              <div class="card-head"><h3>Today at a glance</h3><div class="right">${badge(r.closeout ? "Closed" : "Open", r.closeout ? "ok" : "warn")}</div></div>
              <div class="sales-glance-grid">
                <div><b class="num">${r.callsToday}</b><span>calls</span></div>
                <div><b class="num">${r.tomorrow.length}</b><span>tomorrow</span></div>
                <div><b class="num">${r.winsToday}</b><span>wins</span></div>
                <div><b class="num">${r.lossesToday}</b><span>losses</span></div>
              </div>
              <div class="small muted mt10">Won today: <b>${money(r.winsValue)}</b> \xB7 Lost: <b>${money(r.lossesValue)}</b> \xB7 Win rate <b>${r.winRate}%</b></div>
              <div class="tiny dim mt8">A lead is the \u201Clease\u201D in the sales book: a real customer with a real value and a reason it was won or lost.</div>
            </div>
            ${purchasingCard(r.id)}
            ${craCard(r)}
            <div class="card sales-privacy">
              <div class="card-head"><h3>${icon("lock")}Private by design</h3><div class="right">${badge(isAdmin ? "Office" : "Only you", isAdmin ? "viking" : "ok")}</div></div>
              <div class="small muted">${isAdmin ? "You can inspect any member because you run the office. Every sales login is scoped to its own associate id on the server and in the address bar." : "Your calls, notes, leads, expenses, commission and CRA estimate are visible only to you and the administrator. A member id typed into the address bar still resolves to your own book."}</div>
            </div>
          </div>
        </div>

        <div class="between wrap mt26 mb10">
          <div><h2>Log the day</h2><div class="small muted mt4">Every call gets a name. Every meeting gets a note. Every expense gets a receipt.</div></div>
          ${badge("Append-only history", "muted")}
        </div>
        <div class="grid g2 gap16">
          ${callForm(r)}
          ${noteForm(r)}
          ${appointmentForm(r)}
          ${leadForm(r)}
          ${expenseForm(r)}
          <div class="card sales-rules">
            <div class="card-head"><h3>${icon("check")}What a good log looks like</h3><div class="right">${badge("Standard", "viking")}</div></div>
            <ul class="sales-rules-list">
              <li><b>Name the person.</b> Not \u201Ccustomer called.\u201D Marla Fenwick called about the hail claim.</li>
              <li><b>Write their words.</b> \u201CThe leak is over the back bedroom\u201D is worth more than \u201Cwants a quote.\u201D</li>
              <li><b>Book the next step before you hang up.</b> A day, a time and what you will bring.</li>
              <li><b>Log the loss.</b> The reason is the lesson. No loss is \u201Cthey went silent.\u201D</li>
              <li><b>Close the day.</b> Calls, appointments, wins, losses and the first move tomorrow.</li>
            </ul>
          </div>
        </div>

        ${todayLists(r)}

        <div class="mt26 mb10"><h2>Sales staff books</h2><div class="small muted mt4">The same commission, expense and subcontractor payment records the accounting portal reads.</div></div>
        ${moneyCard(r, isAdmin)}

        ${playbook()}
        ${careCard()}

        <div class="tiny dim mt18">${isAdmin ? `Sales staff books \xB7 ${summary2.staff} associates \xB7 ${money(summary2.commission)} gross commission \xB7 ${money(summary2.expenses)} expenses \xB7 ${money(summary2.due)} due \xB7 ${money(summary2.cra)} CRA set-aside. No money history is deleted.` : `Your book \xB7 ${money(r.grossCommission)} gross commission \xB7 ${money(r.expenses)} expenses \xB7 ${money(r.due)} due \xB7 ${money(r.cra)} CRA set-aside. No money history is deleted.`}</div>
      </div>`
    };
  }
  var handlers17 = {
    "sales-reminder-ack": () => closeModal(),
    "sales-call": (_, el) => {
      const res = logCall(targetFromForm(el), {
        contact: val("call-contact"),
        phone: val("call-phone"),
        direction: val("call-direction"),
        topic: val("call-topic"),
        notes: val("call-notes"),
        outcome: val("call-outcome"),
        followUp: val("call-followup")
      });
      if (!res.ok) return toast("Call not saved", res.error, "warn");
      toast("Call logged", `${res.row.contact} \xB7 ${res.row.topic}`, "ok");
    },
    "sales-note": (_, el) => {
      const res = logNote(targetFromForm(el), { text: val("note-text"), tag: val("note-tag") });
      if (!res.ok) return toast("Note not saved", res.error, "warn");
      toast("Note filed", "It stays in your private book.", "ok");
    },
    "sales-appointment": (_, el) => {
      const res = logAppointment(targetFromForm(el), {
        date: val("appt-date"),
        time: val("appt-time"),
        type: val("appt-type"),
        contact: val("appt-contact"),
        phone: val("appt-phone"),
        location: val("appt-location"),
        notes: val("appt-notes")
      });
      if (!res.ok) return toast("Appointment not booked", res.error, "warn");
      toast("Appointment booked", `${res.row.contact} \xB7 ${dayLabel3(res.row.date)} at ${res.row.time}`, "ok");
    },
    "sales-lead": (_, el) => {
      const res = logLead(targetFromForm(el), {
        name: val("lead-name"),
        value: val("lead-value"),
        result: val("lead-result"),
        source: val("lead-source"),
        reason: val("lead-reason")
      });
      if (!res.ok) return toast("Lead not saved", res.error, "warn");
      toast(res.row.result === "Won" ? "Lead won" : "Lead lost", `${res.row.name} \xB7 ${money(res.row.value)}`, res.row.result === "Won" ? "ok" : "warn");
    },
    "sales-expense": (_, el) => {
      const res = logExpense(targetFromForm(el), {
        date: val("exp-date"),
        amount: val("exp-amount"),
        category: val("exp-category"),
        vendor: val("exp-vendor"),
        paidBy: val("exp-paidby"),
        receipt: val("exp-receipt"),
        notes: val("exp-notes")
      });
      if (!res.ok) return toast("Expense not saved", res.error, "warn");
      toast("Expense logged", res.row.posted ? "Posted to the books." : res.row.paidBy === "Me" ? "Kept in your tax file." : "Saved; the books need a look.", "ok");
    },
    "sales-gst-toggle": (id) => {
      const a = salesAssociateFor(id);
      if (!a || a.id === "local-sales") return toast("Not on the roster", "This profile is not on the sales roster yet, so the GST setting cannot be saved.", "warn");
      a.gstRegistered = !a.gstRegistered;
      save();
      toast(a.gstRegistered ? "GST-registered \u00b7 set" : "GST removed from set-aside", a.gstRegistered ? "The CRA set-aside now includes 5% GST on commission." : "The CRA set-aside no longer includes GST. Mark this only if you are registered for GST.", "ok");
    },
    "sales-close": (_, el) => {
      const res = closeDay(targetFromForm(el), {
        notes: val("close-notes"),
        tomorrow: val("close-tomorrow"),
        blocker: val("close-blocker")
      });
      if (!res.ok) return toast("Day not closed", res.error, "warn");
      toast("Day closed", `${res.row.calls} calls \xB7 ${res.row.wins} wins \xB7 ${res.row.losses} losses`, "ok");
    },
    "sales-pay": (id) => {
      if (!salesRoster().some((a) => a.id === id)) return toast("Member not found", "That sales associate is not on the roster, so no payout can be recorded.", "warn");
      const r = salesStats(salesAssociateFor(id).id);
      if (!r || r.due <= 0) return toast("Nothing to pay", "There is no commission due on this book.", "warn");
      openModal({
        title: "Record a subcontractor payment",
        subtitle: `${r.name} \xB7 commission due ${money(r.due)}`,
        action: "sales-pay-confirm",
        submitLabel: `Pay ${money(r.due)}`,
        body: `<div class="note"><b>This posts to the books:</b> debit 2300 Commission payable, credit 1000 Cash. The payout is dated and permanent. It does not touch the associate\u2019s CRA set-aside \u2014 that is their own remittance.</div>
        <input type="hidden" name="salesId" value="${esc(r.id)}">
        <div class="mt12 small muted">${money(r.grossCommission)} gross commission \xB7 ${money(r.paid)} already paid \xB7 ${money(r.due)} due.</div>`
      });
    },
    "sales-pay-confirm": (_, el) => {
      if (get().role !== "admin") return toast("Office only", "Only the administrator can record a payout.", "warn");
      const asked = el?.querySelector('[name="salesId"]')?.value;
      const res = payCommission(salesAssociateFor(asked).id);
      if (!res.ok) return toast("Payment not recorded", res.error, "bad");
      closeModal();
      toast("Subcontractor payment posted", `${money(res.payout.amount)} to ${res.payout.name} \xB7 ${res.payout.journalId}`, "ok");
      if (typeof renoPayDance === "function") renoPayDance(`${money(res.payout.amount)} out the door`);
    }
  };

