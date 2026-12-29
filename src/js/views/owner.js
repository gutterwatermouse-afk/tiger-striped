  // files/js/views/owner.js
  var ownerFirst = () => {
    const name = ownerDisplayName();
    return name ? name.split(" ")[0] : "";
  };
  var RANK = { bad: 0, warn: 1, info: 2, ok: 3 };
  var STATUS = (w) => String(w.status || "").toLowerCase();
  var isLiveAuction = (w) => {
    if (w.auction?.status !== "open") return false;
    const end = w.auction.endsAt ? new Date(w.auction.endsAt).getTime() : null;
    return !end || end > Date.now();
  };
  var list = (arr, n4 = 3) => arr.slice(0, n4).join(", ");
  var plural = (n4, one, many) => `${n4} ${n4 === 1 ? one : many}`;
  var greeting = () => {
    const h = mountainHour();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  };
  var dayLabel2 = () => (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric", timeZone: "America/Edmonton" });
  var priority = (tone, title, body, href, action) => ({ tone, title, body, href, action, weight: RANK[tone] ?? 9 });
  var ownerMini = ({ iconName, title, value, note, href, action, tone = "muted" }) => `<a class="card owner-mini" href="${href}">
  <div class="between"><span class="owner-mini-icon">${icon(iconName)}</span>${badge(value, tone)}</div>
  <div class="owner-mini-title">${esc(title)}</div>
  <div class="small muted mt6">${esc(note)}</div>
  <div class="owner-mini-link">${esc(action)} \u2192</div>
</a>`;
  function ownerMorning() {
    const s2 = get();
    if (s2.role !== "admin") {
      return {
        title: "Owner's morning",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>The owner's morning</h1><div class="lede">The daily operating picture is open to the owner and administrator only.</div></div></div>
        <div class="card"><div class="card-head"><h3>Administrator only</h3><div class="right">${badge("Restricted", "muted")}</div></div>
        <p class="small muted mt6">Sign in with an administrator account to open the morning dashboard.</p>
        <div class="btn-row mt14"><a class="btn subtle" href="#/roofing">Back to the portal</a></div></div>`
      };
    }
    const roof = s2.roofing || {};
    const wos = roof.workOrders || [];
    const disputes2 = roof.disputes || [];
    const quotes2 = roof.quoteRequests || [];
    const apps = s2.contractorApplications || [];
    const signoffs = roof.safetySignoffs || [];
    const today2 = todayISO();
    const now = Date.now();
    const m = ownerMonthSummary();
    const costsMissing = m.revenue > 0 && m.cogs === 0;
    const ar = receivables();
    const gst = gstSummary();
    const bs = balanceSheet();
    const jobs = jobCosting();
    const cash = (bs.assets.find((a) => a.code === "1000") || {}).amount || 0;
    const cashAfterGst = round2(cash - Math.max(0, gst.net));
    const wx = weatherFor(roof);
    const activeJobs = wos.filter((w) => ["awarded", "in progress"].includes(STATUS(w)));
    const inProgress = wos.filter((w) => STATUS(w) === "in progress");
    const liveAuctions = wos.filter(isLiveAuction);
    const noBidAuctions = liveAuctions.filter((w) => !(w.auction?.bids || []).length);
    const closingSoon = liveAuctions.filter((w) => w.auction?.endsAt && new Date(w.auction.endsAt).getTime() - now < 6 * 36e5);
    const todaySigns = signoffs.filter((x) => x.date === today2);
    const covered = new Set(todaySigns.map((x) => x.woId).filter(Boolean));
    const missingSafety = activeJobs.filter((w) => !covered.has(w.id));
    const coveredActive = activeJobs.length - missingSafety.length;
    const safetyPct = activeJobs.length ? Math.round(coveredActive / activeJobs.length * 100) : 100;
    const newQuotes = quotes2.filter((q) => String(q.status || "New").toLowerCase() === "new");
    const oldestQuote = newQuotes.slice().sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")))[0];
    const reviewApps = apps.filter((a) => /review|new|pending|interview/i.test(String(a.status || "")));
    const openDisputes = disputes2.filter((d) => String(d.status || "").toLowerCase() !== "resolved");
    const escalated = disputes2.filter((d) => String(d.status || "").toLowerCase() === "escalated");
    const avgMorale = openDisputes.length ? Math.round(openDisputes.reduce((n4, d) => n4 + (Number(d.morale) || 0), 0) / openDisputes.length) : 100;
    const thinJobs = jobs.filter((j) => j.margin < 8);
    const over30 = ar.rows.filter((r) => r.days > 30);
    const over30Total = round2(over30.reduce((n4, r) => n4 + r.total, 0));
    /* The office adds up the owed money by age, so the three buckets cover every
       invoice and not the page this device holds. The money is net of what has
       been paid, so the buckets add up to the owed figure in the strip above. */
    const officeAging = typeof officeAgingSums === "function" ? officeAgingSums() : null;
    const aged = officeAging ? {
      fresh: officeAging.current,
      mid: officeAging.days31,
      old: round2(officeAging.days61 + officeAging.days90)
    } : {
      fresh: round2(ar.rows.filter((r) => r.days <= 30).reduce((n4, r) => n4 + r.total, 0)),
      mid: round2(ar.rows.filter((r) => r.days > 30 && r.days <= 60).reduce((n4, r) => n4 + r.total, 0)),
      old: round2(ar.rows.filter((r) => r.days > 60).reduce((n4, r) => n4 + r.total, 0))
    };
    const oldCount = officeAging ? officeAging.days31Count + officeAging.days61Count + officeAging.days90Count : over30.length;
    const oldTotal = officeAging ? round2(aged.mid + aged.old) : over30Total;
    const sales = salesLeaderboard();
    /* Yesterday on Tiger Market: what sold, what the 5% came to, and how much of it
       is still sitting uncollected. */
    const market = typeof marketStore === "function" ? marketStore(s2) : { listings: [] };
    const yKey = typeof addDays === "function" ? addDays(todayISO(), -1) : "";
    const ySales = (market.listings || [])
      .filter((l) => l && l.status === "sold" && isoDate(l.soldAt) === yKey)
      .sort((a, b) => String(b.soldAt || "").localeCompare(String(a.soldAt || "")));
    const yGross = round2(ySales.reduce((n4, l) => n4 + marketSalePrice(l), 0));
    const yFees = round2(ySales.reduce((n4, l) => n4 + marketSaleFee(l), 0));
    const yOutstanding = round2(ySales.filter((l) => !marketFeePaid(l)).reduce((n4, l) => n4 + marketSaleFee(l), 0));
    const topSeller = sales.bySold[0];
    const priorities = [];
    if (escalated.length) priorities.push(priority("bad", `${escalated.length} customer${escalated.length === 1 ? "" : "s"} waiting for you`, `Escalated dispute${escalated.length === 1 ? "" : "s"} · ${list(escalated.map((d) => d.customer || d.woId), 2)}. A personal call is the next move.`, "#/disputes", "Open the room"));
    if (oldCount) priorities.push(priority("warn", `${money(oldTotal)} older than 30 days`, `${oldCount} invoice${oldCount === 1 ? "" : "s"} need a call today${aged.old ? ` · ${money(aged.old)} is past 60 days` : ""}.`, "#/roofing-documents", "Work the list"));
    if (missingSafety.length) priorities.push(priority("bad", `${missingSafety.length} live job${missingSafety.length === 1 ? "" : "s"} without today's sign-off`, `Safety coverage is ${safetyPct}% across ${activeJobs.length} active job${activeJobs.length === 1 ? "" : "s"}. Nobody works at height until it is signed.`, "#/health-safety", "Check sign-offs"));
    if (newQuotes.length) priorities.push(priority("warn", `${newQuotes.length} new quote request${newQuotes.length === 1 ? "" : "s"}`, oldestQuote ? `Oldest is ${timeAgo(oldestQuote.at)} old · ${list(newQuotes.map((q) => q.name), 2)}. Every hour of silence is a lost room.` : "The inbox is waiting for a first response.", "#/quotes", "Open the inbox"));
    if (noBidAuctions.length) priorities.push(priority("warn", `${noBidAuctions.length} live auction${noBidAuctions.length === 1 ? "" : "s"} with no bids`, closingSoon.length ? `${closingSoon.length} close${closingSoon.length === 1 ? "" : "s"} in under six hours.` : "The board is open but the crews have not moved.", "#/auctions", "See the board"));
    if (reviewApps.length) priorities.push(priority("info", `${reviewApps.length} application${reviewApps.length === 1 ? "" : "s"} to review`, "Work photos, reviews and ten years of experience are already on the file.", "#/contractor-applications", "Review the files"));
    if (costsMissing) priorities.push(priority("warn", "No job costs posted this month", `${m.label} has ${money(m.revenue)} of revenue but no materials or crew labour yet. The net is before those bills.`, "#/accounting", "Post job costs"));
    if (thinJobs.length) priorities.push(priority("warn", `${thinJobs.length} job${thinJobs.length === 1 ? "" : "s"} under an 8% margin`, `Thinnest is ${thinJobs[0].w.id} at ${thinJobs[0].margin.toFixed(1)}%. Look before the next payout, not after.`, "#/accounting", "Open the margin"));
    if (m.net < 0) priorities.push(priority("bad", "The month is behind", `${m.label} is ${money(m.net)} after the owner salary. Costs are ahead of revenue.`, "#/accounting", "Open the books"));
    const topPriorities = priorities.sort((a, b) => a.weight - b.weight).slice(0, 5);
    const reno2 = headline();
    /* The office adds up every invoice it holds, so the owed money, its count
       and the old money are exact on a device that has read only a page. */
    const office = typeof officeInvoiceSums === "function" ? officeInvoiceSums() : null;
    const owedTotal = office ? office.outstanding : ar.total;
    const owedCount = office ? office.unpaidCount : ar.rows.length;
    const owedOver30 = oldTotal;
    const kpis = [
      { k: "Operating cash", v: money(cash), s: `${money(cashAfterGst)} after the GST owing`, tone: cashAfterGst >= 0 ? "ok" : "bad" },
      { k: "Owed to you", v: money(owedTotal), s: `${owedCount} open invoice${owedCount === 1 ? "" : "s"} · ${money(owedOver30)} over 30 days`, tone: owedTotal ? "warn" : "ok" },
      { k: "Revenue this month", v: money(m.revenue), s: `${m.label} · before costs and owner salary`, tone: "viking" },
      { k: costsMissing ? "Net before job costs" : "Net this month", v: money(m.net), s: costsMissing ? "materials and crew labour are not posted yet" : `after ${money(m.salary)} owner salary`, tone: costsMissing ? "warn" : m.net >= 0 ? "ok" : "bad" }
    ];
    return {
      title: "Owner's morning",
      eyebrow: "Tiger Striped · owner",
      html: `
      <a class="owner-reno" href="#/reno" data-status="${esc(reno2.tone)}" title="Open Reno · site maintenance">
        ${renoTigerFace("sm")}
        <span class="reno-dot ${esc(reno2.tone)}" aria-hidden="true"></span>
        <span class="owner-reno-text"><b>Reno</b> <span class="owner-reno-sep">·</span> ${esc(reno2.text)}</span>
        <span class="owner-reno-go">Site health <span aria-hidden="true">\u2192</span></span>
      </a>

      <div class="owner-hero">
        <div class="owner-hero-main">
          <div class="owner-kicker">${icon("sun")} Owner's morning · ${esc(dayLabel2())}</div>
          <h1>${greeting()}${ownerFirst() ? `, ${esc(ownerFirst())}` : ""}.</h1>
          <p class="owner-lede">The business in one screen, before the phone starts. The numbers are live from the same books and jobs the rest of the portal uses.</p>
          <div class="owner-hero-actions">
            <a class="btn primary" href="#/accounting">${icon("chart")}Open the books</a>
            <a class="btn ghost" href="#/disputes">${icon("chat")}Customer room</a>
            <a class="btn ghost" href="#/work-orders">${icon("hammer")}Work orders</a>
          </div>
        </div>
        <div class="owner-wx">
          <div class="owner-wx-live"><span class="owner-wx-icon">${esc(wx.icon || "\u{1F324}")}</span><div><div class="owner-wx-temp num">${Number(wx.temp) || 0}\xB0C</div><div class="small">${esc(wx.condition || "Seasonal")} · ${esc(wx.city || "Calgary")}</div></div></div>
          <div class="owner-wx-meta">${icon("activity")} Wind ${Number(wx.wind) || 0} km/h${wx.gust ? ` · gusts ${wx.gust} km/h` : ""}${wx.live ? " · live forecast" : " · seasonal"}</div>
          <div class="owner-wx-days">${(wx.forecast || []).slice(0, 4).map((d) => `<div><div class="tiny dim">${esc(d.day)}</div><div class="num" style="font-weight:650">${d.hi}\xB0 / ${d.lo}\xB0</div><div class="tiny dim">${d.rain}% rain</div></div>`).join("")}</div>
        </div>
      </div>

      <div class="owner-kpis mt18">
        ${kpis.map((x) => `<div class="owner-kpi ${x.tone}"><div class="k">${esc(x.k)}</div><div class="v num">${esc(x.v)}</div><div class="s">${esc(x.s)}</div></div>`).join("")}
      </div>

      <div class="card owner-priorities mt18">
        <div class="between wrap">
          <div><div class="eyebrow">The first hour</div><h2 style="margin-top:3px">What needs you today</h2></div>
          ${badge(topPriorities.length ? `${topPriorities.length} decision${topPriorities.length === 1 ? "" : "s"}` : "Clear morning", topPriorities.length ? "warn" : "ok")}
        </div>
        ${topPriorities.length ? `<div class="owner-priority-list mt14">
          ${topPriorities.map((p, i) => `<a class="owner-priority ${p.tone}" href="${p.href}">
            <span class="owner-priority-rank num">0${i + 1}</span>
            <span class="owner-priority-body"><b>${esc(p.title)}</b><small>${esc(p.body)}</small></span>
            <span class="owner-priority-go">${esc(p.action)} <span aria-hidden="true">\u2192</span></span>
          </a>`).join("")}
        </div>` : `<div class="note ok mt14">${icon("check")} Nothing is on fire. Sign-offs are current, no invoice is over 30 days, and no customer is waiting on you. Use the morning for the work that never gets a phone call.</div>`}
      </div>

      <div class="owner-split mt18">
        <div class="card">
          <div class="card-head"><h3>The money this month</h3><div class="right">${badge(m.label, "viking")}</div></div>
          <div class="owner-lines">
            <div><span>Revenue</span><b class="num">${money(m.revenue)}</b></div>
            <div><span>Materials and crew labour</span><b class="num">${money(m.cogs)}</b></div>
            <div><span>Overhead</span><b class="num">${money(m.expenses)}</b></div>
            <div><span>Owner salary (2.5% of net)</span><b class="num">${money(m.salary)}</b></div>
            <div class="total"><span>${costsMissing ? "Left before job costs" : "Left in the business"}</span><b class="num" style="color:${costsMissing ? "var(--warn)" : m.net >= 0 ? "var(--ok)" : "var(--bad)"}">${money(m.net)}</b></div>
          </div>
          ${costsMissing ? `<div class="note warn mt10 small">No materials or crew labour has been posted this month yet. The net shown is before those job costs.</div>` : ""}
          <div class="owner-gst">
            <div><div class="tiny dim">GST position</div><div class="num" style="font-weight:700;font-size:21.4px">${money(gst.net)}</div><div class="tiny muted">collected less input tax credits</div></div>
            <a class="btn ghost sm" href="#/accounting">${icon("bill")}GST &amp; books</a>
          </div>
          <div class="owner-aging">
            <div><div class="tiny dim">0\u201330 days</div><div class="num" style="font-weight:650">${money(aged.fresh)}</div></div>
            <div><div class="tiny dim">31\u201360 days</div><div class="num" style="font-weight:650;color:${aged.mid ? "var(--warn)" : "inherit"}">${money(aged.mid)}</div></div>
            <div><div class="tiny dim">61+ days</div><div class="num" style="font-weight:650;color:${aged.old ? "var(--bad)" : "inherit"}">${money(aged.old)}</div></div>
          </div>
          <div class="tiny dim mt10">Receivables age from the invoice date. The 61+ column is the one that needs a call, not another email.</div>
        </div>

        <div class="card">
          <div class="card-head"><h3>The field today</h3><div class="right">${activeJobs.length ? badge(`${safetyPct}% signed`, safetyPct === 100 ? "ok" : "warn") : badge("No active jobs", "muted")}</div></div>
          <div class="owner-field-grid">
            <div><div class="tiny dim">Jobs on the go</div><div class="num owner-field-num">${activeJobs.length}</div><div class="tiny muted">${inProgress.length} in progress</div></div>
            <div><div class="tiny dim">Live auctions</div><div class="num owner-field-num">${liveAuctions.length}</div><div class="tiny muted">${noBidAuctions.length} with no bids</div></div>
            <div><div class="tiny dim">Signed today</div><div class="num owner-field-num">${coveredActive}/${activeJobs.length}</div><div class="tiny muted">daily safety sign-offs</div></div>
            <div><div class="tiny dim">New quotes</div><div class="num owner-field-num">${newQuotes.length}</div><div class="tiny muted">${oldestQuote ? `oldest ${timeAgo(oldestQuote.at)}` : "inbox clear"}</div></div>
          </div>
          <div class="owner-safety-bar"><span style="width:${Math.max(0, Math.min(100, safetyPct))}%"></span></div>
          <div class="tiny dim mt8">${missingSafety.length ? `${missingSafety.length} active job${missingSafety.length === 1 ? "" : "s"} ${missingSafety.length === 1 ? "still needs" : "still need"} a signature before a crew goes up.` : activeJobs.length ? "Every active job has a signature for today." : "No active jobs, so there is no sign-off to chase."}</div>
          <div class="btn-row mt14"><a class="btn subtle sm" href="#/health-safety">${icon("shield")}Safety board</a><a class="btn ghost sm" href="#/auctions">${icon("gavel")}Auction feed</a></div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("money")}Tiger Market · yesterday</h3><div class="right">${badge(ySales.length ? `${ySales.length} sold` : "Quiet day", ySales.length ? "tiger" : "muted")}</div></div>
        ${ySales.length ? `<div class="owner-lines">
          <div><span>Items sold</span><b class="num">${ySales.length}</b></div>
          <div><span>Sold for</span><b class="num">${money(yGross)}</b></div>
          <div><span>Tiger Striped's 5%</span><b class="num">${money(yFees)}</b></div>
          <div class="total"><span>Still to collect</span><b class="num" style="color:${yOutstanding > 0 ? "var(--warn)" : "var(--ok)"}">${money(yOutstanding)}</b></div>
        </div>
        <div class="receipt mt10">${ySales.slice(0, 4).map((l) => kv(`<b>${esc(l.title || "Item")}</b><div class="tiny dim">${esc(l.sellerName || "Crew")} · ${esc(fmtTime(l.soldAt))}</div>`, `<b>${money(marketSalePrice(l))}</b>`)).join("")}</div>
        <div class="btn-row mt12"><a class="btn subtle sm" href="#/market-ledger">${icon("chart")}Open the ledger</a><a class="btn ghost sm" href="#/market">${icon("money")}Tiger Market</a></div>`
        : `<p class="small muted">Nothing sold on the board yesterday. The 5% only lands when an item goes.</p><div class="btn-row mt10"><a class="btn ghost sm" href="#/market-ledger">${icon("chart")}Open the ledger</a></div>`}
      </div>

      <div class="grid g4 mt18">
        ${ownerMini({ iconName: "inbox", title: "Quote desk", value: `${newQuotes.length} new`, note: oldestQuote ? `Oldest request is ${timeAgo(oldestQuote.at)} old.` : "No request is waiting for a first call.", href: "#/quotes", action: "Open requests", tone: newQuotes.length ? "warn" : "ok" })}
        ${ownerMini({ iconName: "user", title: "Hiring desk", value: `${reviewApps.length} to review`, note: "Applications with photos, reviews and experience on file.", href: "#/contractor-applications", action: "Review applications", tone: reviewApps.length ? "tiger" : "ok" })}
        ${ownerMini({ iconName: "chat", title: "Customer room", value: `${openDisputes.length} open`, note: escalated.length ? `${escalated.length} escalated to you · morale ${avgMorale}/100.` : `No escalation · morale ${avgMorale}/100 across open files.`, href: "#/disputes", action: "Open the room", tone: escalated.length ? "bad" : openDisputes.length ? "warn" : "ok" })}
        ${ownerMini({ iconName: "star", title: "Sales floor", value: topSeller && topSeller.sold ? `${topSeller.sold} sold` : "No sales yet", note: topSeller && topSeller.sold ? `${topSeller.name} leads the board at ${money(topSeller.value)}.` : "The leaderboard is waiting for the first closed sale.", href: "#/sales-leaderboard", action: "See the board", tone: "viking" })}
      </div>

      <div class="owner-footer mt18">
        <div class="small muted">${icon("clock")} Built from the live workspace: ${plural(activeJobs.length, "active job", "active jobs")}, ${plural(owedCount, "open invoice", "open invoices")}, ${plural(disputes2.length, "dispute", "disputes")} on file and ${plural(signoffs.length, "safety signature", "safety signatures")}.</div>
        <div class="btn-row"><a class="btn ghost sm" href="#/roofing">${icon("roof")}Roofing portal</a><a class="btn ghost sm" href="#/accounting-portal">${icon("file")}Accounting portal</a></div>
      </div>
    `
    };
  }

