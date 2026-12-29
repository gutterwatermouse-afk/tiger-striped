  // files/js/views/dispatch.js
  /* Dispatch board: one day at a time, grouped by crew. Each job keeps its
     dispatch choices on the work order and mirrors the date and start time to
     crewStartDate and crewStart, so check-in and the crew portal read the same
     plan. The auction winner and payout are not changed here. */
  var DSP_UI = { date: "", crew: "all", city: "all", trade: "all" };
  var DSP_WINDOWS = ["Full day", "Morning (AM)", "Afternoon (PM)", "Custom"];
  var DSP_ISO = /^\d{4}-\d{2}-\d{2}$/;
  var DSP_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  var DSP_STATUS_TONE = { draft: "muted", open: "warn", awarded: "viking", "in progress": "tiger", in_progress: "tiger", completed: "ok", closed: "muted", on_hold: "warn" };

  function dspDate() {
    if (!DSP_ISO.test(String(DSP_UI.date || ""))) DSP_UI.date = todayISO();
    return DSP_UI.date;
  }
  function dspDay(iso) {
    const t = DSP_ISO.test(String(iso || "")) ? Date.parse(`${iso}T12:00:00Z`) : NaN;
    return Number.isFinite(t) ? t : NaN;
  }
  function dspAdd(iso, days) {
    const t = dspDay(iso);
    return Number.isFinite(t) ? new Date(t + Math.round(Number(days) || 0) * 864e5).toISOString().slice(0, 10) : iso;
  }
  function dspWeekStart(iso) {
    const t = dspDay(iso);
    if (!Number.isFinite(t)) return iso;
    const dow = new Date(t).getUTCDay();
    return dspAdd(iso, -((dow + 6) % 7));
  }
  function dspDateLabel(iso, long = false) {
    if (!DSP_ISO.test(String(iso || ""))) return "No date";
    const d = new Date(`${iso}T12:00:00Z`);
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return long ? `${days[d.getUTCDay()]}, ${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` : `${days[d.getUTCDay()]}, ${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
  }
  function dspCanEdit(s2) {
    return ["admin", "sales", "contractor"].includes(s2.role);
  }
  function dspJobs(s2) {
    return (s2.roofing && Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : []).filter((w) => w && typeof w === "object");
  }
  function dspText(value, max = 160) {
    return String(value == null ? "" : value).trim().slice(0, max);
  }
  function dspStatus(w) {
    return String(w.status || (w.auction && w.auction.status === "closed" ? "awarded" : "draft")).toLowerCase();
  }
  function dspStatusLabel(w) {
    const status = dspStatus(w);
    if (status === "in_progress" || status === "in progress") return "In progress";
    return status ? status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, " ") : "Draft";
  }
  function dspStatusTone(w) {
    return DSP_STATUS_TONE[dspStatus(w)] || "muted";
  }
  function dspActive(w) {
    if (!w || w.archivedAt || w.completedAt) return false;
    const status = dspStatus(w);
    return !["completed", "archived", "cancelled", "canceled", "closed"].includes(status);
  }
  function dspTrade(w) {
    if (!w.trade) return "";
    return typeof schTradeName === "function" ? schTradeName(w.trade) : String(w.trade);
  }
  function dspEstimate(w) {
    return Number(w.estimate ?? w.value ?? w.contractAmount ?? w.soldValue ?? 0) || 0;
  }
  function dspJobDate(w) {
    if (w && w.dispatch && typeof w.dispatch === "object" && Object.prototype.hasOwnProperty.call(w.dispatch, "date")) {
      const chosen = String(w.dispatch.date || "").slice(0, 10);
      return DSP_ISO.test(chosen) ? chosen : "";
    }
    const direct = String(w && w.crewStartDate || "").slice(0, 10);
    if (DSP_ISO.test(direct)) return direct;
    const planned = String(w && (w.schedule && w.schedule.startDate || w.startDate) || "").slice(0, 10);
    return DSP_ISO.test(planned) ? planned : "";
  }
  function dspJobTime(w) {
    const direct = String(w && w.dispatch && w.dispatch.time || "").slice(0, 5);
    if (DSP_TIME.test(direct)) return direct;
    const crew = String(w && w.crewStart || "").slice(0, 5);
    return DSP_TIME.test(crew) ? crew : "07:00";
  }
  function dspJobWindow(w) {
    const chosen = String(w && w.dispatch && w.dispatch.window || "");
    return DSP_WINDOWS.includes(chosen) ? chosen : "Full day";
  }
  function dspDefaultCrewId(w) {
    return String(w && (w.auction && w.auction.winnerId || w.contractorId || w.partnerId) || "");
  }
  function dspJobCrewId(w) {
    if (w && w.dispatch && typeof w.dispatch === "object" && Object.prototype.hasOwnProperty.call(w.dispatch, "crewId")) {
      return String(w.dispatch.crewId || "");
    }
    return dspDefaultCrewId(w);
  }
  function dspFallbackCrewName(w, crews) {
    const id = dspJobCrewId(w);
    if (!id) return "";
    const found = (crews || []).find((c) => c.id === id);
    if (found) return found.name;
    return dspText(w && (w.crewName || w.dispatch && w.dispatch.crewName) || id, 80);
  }
  function dspCrews(s2, jobs) {
    const out = [];
    const seen = new Set();
    ((s2.roofing && Array.isArray(s2.roofing.contractors)) ? s2.roofing.contractors : []).forEach((c) => {
      if (!c || !c.id) return;
      const id = String(c.id);
      if (seen.has(id)) return;
      seen.add(id);
      out.push({
        id,
        name: dspText(c.crewName || c.company || c.name || id, 80),
        company: dspText(c.company || "", 80),
        trade: dspText(c.trade || "", 40)
      });
    });
    jobs.forEach((w) => {
      const id = dspDefaultCrewId(w);
      if (!id || seen.has(id)) return;
      seen.add(id);
      out.push({ id, name: dspText(w.crewName || id, 80), company: "", trade: dspText(w.trade || "", 40) });
    });
    return out;
  }
  function dspSlots(w) {
    const time = dspJobTime(w);
    const parts = time.split(":").map(Number);
    const startMin = (Number(parts[0]) || 7) * 60 + (Number(parts[1]) || 0);
    const window = dspJobWindow(w);
    if (window === "Morning (AM)") return { start: 7 * 60, end: 12 * 60, text: "7:00 a.m. to noon" };
    if (window === "Afternoon (PM)") return { start: 12 * 60, end: 17 * 60, text: "noon to 5:00 p.m." };
    if (window === "Full day") return { start: 7 * 60, end: 17 * 60, text: "full day" };
    return { start: startMin, end: startMin + 240, text: `starts ${dspTimeLabel(time)}` };
  }
  function dspTimeLabel(time) {
    const parts = String(time || "07:00").split(":").map(Number);
    const h = Number(parts[0]) || 0;
    const m = Number(parts[1]) || 0;
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "p.m." : "a.m."}`;
  }
  function dspConflicts(dayJobs, crews) {
    const byJob = {};
    const add = (w, reason) => {
      if (!byJob[w.id]) byJob[w.id] = [];
      if (!byJob[w.id].includes(reason)) byJob[w.id].push(reason);
    };
    const groups = new Map();
    dayJobs.forEach((w) => {
      const crewId = dspJobCrewId(w);
      if (!crewId) return;
      if (!groups.has(crewId)) groups.set(crewId, []);
      groups.get(crewId).push({ w, slot: dspSlots(w) });
    });
    groups.forEach((list, crewId) => {
      const crew = crews.find((c) => c.id === crewId);
      const crewName = crew ? crew.name : crewId;
      for (let i = 0; i < list.length; i += 1) {
        for (let j = i + 1; j < list.length; j += 1) {
          const a = list[i];
          const b = list[j];
          if (a.slot.start < b.slot.end && b.slot.start < a.slot.end) {
            add(a.w, `${crewName} is already booked by ${b.w.id} (${b.slot.text}).`);
            add(b.w, `${crewName} is already booked by ${a.w.id} (${a.slot.text}).`);
          }
        }
      }
    });
    const today = todayISO();
    dayJobs.forEach((w) => {
      const date = dspJobDate(w);
      if (date && date < today && dspStatus(w) !== "completed") add(w, `The date ${dspDateLabel(date)} is in the past.`);
    });
    return byJob;
  }
  function dspCrewOptions(crews, includeAll = false) {
    return [
      ...(includeAll ? [{ value: "all", label: "All crews" }] : []),
      { value: "", label: "Unassigned" },
      ...crews.map((c) => ({ value: c.id, label: c.name }))
    ];
  }
  function dspWeekStrip(selected, jobs) {
    const start = dspWeekStart(selected);
    const today = todayISO();
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const iso = dspAdd(start, i);
      const dayJobs = jobs.filter((w) => dspActive(w) && dspJobDate(w) === iso);
      const d = new Date(`${iso}T12:00:00Z`);
      const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
      days.push(`<button type="button" class="dsp-week-day${iso === selected ? " active" : ""}${iso === today ? " today" : ""}" data-action="dispatch-day" data-id="${iso}" aria-pressed="${iso === selected}">
        <span class="tiny dim">${dow}${iso === today ? " · Today" : ""}</span>
        <b class="num">${d.getUTCDate()}</b>
        <em>${dayJobs.length ? `${dayJobs.length} job${dayJobs.length === 1 ? "" : "s"}` : "Open"}</em>
      </button>`);
    }
    return days.join("");
  }
  function dspCard(w, crews, conflicts, editable, context = {}) {
    const crewId = dspJobCrewId(w);
    const date = dspJobDate(w);
    const time = dspJobTime(w);
    const window = dspJobWindow(w);
    const reasons = conflicts[w.id] || [];
    const estimate = dspEstimate(w);
    const trade = dspTrade(w);
    const city = dspText(w.city, 60);
    const customer = dspText(w.customer || w.customerName || "", 80);
    const customerEmail = dspText(w.customerEmail || "", 100);
    const statusTone = dspStatusTone(w);
    const moveSelect = editable && !context.unscheduled
      ? `<label class="dsp-move-wrap"><span class="tiny dim">Crew</span><select class="dsp-move" data-dispatch-move="${esc(w.id)}" aria-label="Move job ${esc(w.id)} to crew">${dspCrewOptions(crews, false).map((o) => `<option value="${esc(o.value)}" ${o.value === crewId ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>`
      : "";
    return `<article class="card dsp-card${reasons.length ? " dsp-card-risk" : ""}${context.unscheduled ? " dsp-card-pool" : ""}" ${editable ? `draggable="true"` : ""} data-dispatch-job="${esc(w.id)}" data-dispatch-status="${esc(dspStatus(w))}">
      <div class="dsp-card-top">
        <span class="badge ${statusTone}">${esc(dspStatusLabel(w))}</span>
        <span class="dsp-card-time num">${esc(dspTimeLabel(time))}</span>
      </div>
      <div class="dsp-card-title">${esc(dspText(w.address || w.title || w.customer || "Job " + w.id, 120))}</div>
      <div class="dsp-card-sub tiny dim">${esc(w.id)}${customer ? ` · ${esc(customer)}` : ""}${city ? ` · ${esc(city)}` : ""}${trade ? ` · ${esc(trade)}` : ""}</div>
      <div class="dsp-card-tags">
        <span class="dsp-window-tag">${esc(window)}</span>
        ${estimate ? `<span class="dsp-value num">${money(estimate)}</span>` : ""}
      </div>
      ${reasons.length ? `<div class="dsp-risk">${reasons.map((r) => `<div>${icon("alert")}<span>${esc(r)}</span></div>`).join("")}</div>` : ""}
      ${context.unscheduled ? `<div class="tiny dim">No date set yet. Drop this card on a crew column, or press Schedule.</div>` : moveSelect}
      <div class="dsp-card-actions">
        ${editable ? `<button type="button" class="btn xs ghost" data-action="dispatch-edit" data-id="${esc(w.id)}">${icon("settings")}${context.unscheduled ? "Schedule" : "Edit"}</button>` : ""}
        <a class="btn xs ghost" href="#/job/${esc(w.id)}">${icon("hammer")}Open job</a>
      </div>
    </article>`;
  }
  function dspColumn(crew, cards, editable, conflicts, jobs) {
    const count = cards.length;
    const total = cards.reduce((sum, w) => sum + dspEstimate(w), 0);
    const risk = cards.filter((w) => conflicts[w.id] && conflicts[w.id].length).length;
    return `<section class="dsp-col${crew.id === "" ? " dsp-col-unassigned" : ""}" data-dispatch-crew="${esc(crew.id)}" aria-label="${esc(crew.name)} column">
      <header class="dsp-col-head">
        <div>
          <div class="dsp-col-name">${esc(crew.name)}</div>
          <div class="tiny dim">${crew.id ? esc(crew.company || "Partner crew") : "Needs a crew"}${count ? ` · ${count} job${count === 1 ? "" : "s"}` : ""}${total ? ` · ${money(total)}` : ""}</div>
        </div>
        <div class="flex gap6 align-center">
          ${risk ? badge(`${risk} at risk`, "warn") : ""}
          ${count ? badge(String(count), crew.id ? "muted" : "warn") : ""}
        </div>
      </header>
      <div class="dsp-col-body">
        ${cards.length ? cards.join("") : `<div class="dsp-drop-hint">${editable ? "Drop a job card here." : "No jobs on this day."}</div>`}
      </div>
      ${editable && crew.id === "" && count === 0 ? `<div class="tiny dim mt8">Unassigned jobs show here until a crew is picked.</div>` : ""}
    </section>`;
  }
  function dspFilteredJobs(list, crews) {
    const city = String(DSP_UI.city || "all");
    const trade = String(DSP_UI.trade || "all");
    const crew = String(DSP_UI.crew || "all");
    return list.filter((w) => {
      if (city !== "all" && dspText(w.city) !== city) return false;
      if (trade !== "all" && dspText(w.trade) !== trade) return false;
      if (crew !== "all" && dspJobCrewId(w) !== crew) return false;
      return true;
    });
  }
  function dispatchPage() {
    const s2 = get();
    const editable = dspCanEdit(s2);
    const date = dspDate();
    const allJobs = dspJobs(s2);
    const activeJobs = allJobs.filter(dspActive);
    const crews = dspCrews(s2, activeJobs);
    const allDayJobs = activeJobs.filter((w) => dspJobDate(w) === date);
    const conflicts = dspConflicts(allDayJobs, crews);
    const dayJobs = dspFilteredJobs(allDayJobs, crews);
    const unscheduledAll = activeJobs.filter((w) => !dspJobDate(w));
    const unscheduled = unscheduledAll.filter((w) => (DSP_UI.city === "all" || dspText(w.city) === DSP_UI.city) && (DSP_UI.trade === "all" || dspText(w.trade) === DSP_UI.trade));
    const conflictCount = allDayJobs.filter((w) => conflicts[w.id] && conflicts[w.id].length).length;
    const unassignedCount = allDayJobs.filter((w) => !dspJobCrewId(w)).length;
    const assignedCount = allDayJobs.length - unassignedCount;
    const dayValue = allDayJobs.reduce((sum, w) => sum + dspEstimate(w), 0);
    const cities = [...new Set(activeJobs.map((w) => dspText(w.city)).filter(Boolean))].sort();
    const trades = [...new Set(activeJobs.map((w) => dspText(w.trade)).filter(Boolean))].sort((a, b) => (typeof schTradeName === "function" ? schTradeName(a) : a).localeCompare(typeof schTradeName === "function" ? schTradeName(b) : b));
    const visibleCrews = DSP_UI.crew === "all" ? crews : crews.filter((c) => c.id === DSP_UI.crew);
    const columns = [{ id: "", name: "Unassigned", company: "", trade: "" }, ...visibleCrews];
    const boardCols = columns.map((crew) => {
      const cards = dayJobs.filter((w) => dspJobCrewId(w) === crew.id).sort((a, b) => {
        const at = dspJobTime(a);
        const bt = dspJobTime(b);
        return at === bt ? String(a.id).localeCompare(String(b.id)) : at.localeCompare(bt);
      }).map((w) => dspCard(w, crews, conflicts, editable));
      return dspColumn(crew, cards, editable, conflicts, dayJobs);
    });
    const poolCards = unscheduled.map((w) => dspCard(w, crews, {}, editable, { unscheduled: true }));
    const filterCrewOpts = dspCrewOptions(crews, true);
    const filterCityOpts = [{ value: "all", label: "All cities" }, ...cities.map((c) => ({ value: c, label: c }))];
    const filterTradeOpts = [{ value: "all", label: "All trades" }, ...trades.map((t) => ({ value: t, label: typeof schTradeName === "function" ? schTradeName(t) : t }))];
    const tradeLabel = DSP_UI.trade === "all" ? "All trades" : (typeof schTradeName === "function" ? schTradeName(DSP_UI.trade) : DSP_UI.trade);
    return {
      title: "Dispatch board",
      eyebrow: "Tiger Striped · Roofing",
      html: `
      <div class="page-head">
        <div><h1>${icon("calendar")}Dispatch board</h1><div class="lede">One day at a time, grouped by crew. Assign a crew, start time and time window, and move cards between crews by drag or with the crew list. Dispatch sets the crew start date and time used by check-in and the rest of the app; the auction award and payout stay as awarded.</div></div>
        <div class="actions">
          ${editable ? `<button class="btn primary sm" type="button" data-action="dispatch-add-open">${icon("plus")}Add job</button>` : badge("View only", "muted")}
          <a class="btn ghost sm" href="#/schedule">${icon("chart")}Schedule &amp; Gantt</a>
          <button class="btn ghost sm" type="button" data-action="dispatch-print">${icon("file")}Print</button>
        </div>
      </div>
      <div class="grid g4 mt14">
        ${stat({ k: "Jobs on this day", v: numFmt(allDayJobs.length), s: allDayJobs.length ? `${dspDateLabel(date)} · ${money(dayValue)} estimated` : `${dspDateLabel(date)} · no jobs yet` })}
        ${stat({ k: "Assigned to a crew", v: numFmt(assignedCount), s: allDayJobs.length ? `${Math.round(assignedCount / allDayJobs.length * 100)}% of the day` : "Nothing to assign" })}
        ${stat({ k: "Unassigned", v: numFmt(unassignedCount), s: unassignedCount ? "Needs a crew before work starts" : "Every job has a crew" })}
        ${stat({ k: "Conflicts", v: numFmt(conflictCount), s: conflictCount ? "Overlapping time or past date" : "No overlaps found" })}
      </div>
      <div class="card dsp-toolbar mt14">
        <div class="between wrap gap10">
          <div class="dsp-day-nav">
            <button class="btn ghost sm" type="button" data-action="dispatch-prev" aria-label="Previous day">${icon("chart")}Prev</button>
            <input class="input dsp-date-input" type="date" value="${esc(date)}" data-dispatch-date aria-label="Dispatch day">
            <button class="btn ghost sm" type="button" data-action="dispatch-next" aria-label="Next day">Next${icon("chart")}</button>
            <button class="btn subtle sm" type="button" data-action="dispatch-today">Today</button>
          </div>
          <div class="dsp-filters">
            <label class="field"><span>Crew</span><select data-dispatch-filter="crew">${filterCrewOpts.map((o) => `<option value="${esc(o.value)}" ${o.value === DSP_UI.crew ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>
            <label class="field"><span>City</span><select data-dispatch-filter="city">${filterCityOpts.map((o) => `<option value="${esc(o.value)}" ${o.value === DSP_UI.city ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>
            <label class="field"><span>Trade</span><select data-dispatch-filter="trade">${filterTradeOpts.map((o) => `<option value="${esc(o.value)}" ${o.value === DSP_UI.trade ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>
          </div>
        </div>
        <div class="dsp-week" aria-label="Days this week">${dspWeekStrip(date, activeJobs)}</div>
        <div class="tiny dim mt8">Showing ${dayJobs.length} of ${allDayJobs.length} job${allDayJobs.length === 1 ? "" : "s"} on ${esc(dspDateLabel(date, true))}${DSP_UI.city !== "all" || DSP_UI.trade !== "all" || DSP_UI.crew !== "all" ? ` · filter: ${esc(tradeLabel)}` : ""}.</div>
      </div>

      ${!crews.length ? `<div class="note mt14">${icon("alert")} No partner crews are on file yet. Add partner crews in Contractors, then come back here to assign jobs. Jobs still show in the Unassigned column.</div>` : ""}

      <div class="dsp-board mt14">
        ${boardCols.join("")}
      </div>
      ${allDayJobs.length === 0 ? `<div class="card mt14">${emptyState("No jobs on this day", "Move to another day, add a job, or drag an unscheduled job into a crew column below.", { icon: "calendar", href: "#/work-orders", label: "Open work orders" })}</div>` : ""}

      <div class="card mt18 dsp-pool" id="dispatch-unscheduled">
        <div class="card-head"><h3>${icon("archive")}Unscheduled active jobs</h3><div class="right">${badge(`${unscheduledAll.length} waiting`, unscheduledAll.length ? "warn" : "muted")}<button class="btn xs ghost" type="button" data-action="dispatch-add-open">${icon("plus")}Add job</button></div></div>
        <div class="small muted">Active jobs with no date yet. Drag a card onto a crew column to schedule it for ${esc(dspDateLabel(date, true))} at 7:00 a.m., or press Schedule to set the date, time and crew.</div>
        <div class="dsp-pool-grid mt12">
          ${poolCards.length ? poolCards.join("") : `<div class="note">${icon("check")} No unscheduled active jobs. Every active job has a date.</div>`}
        </div>
      </div>
      <div class="note mt18">${icon("shield")} Dispatch changes are saved on each work order. A crew reassigned here does not change the auction winner, bid, contract or payout. Resolve a conflict before you send the crew to site.</div>`
    };
  }
  function dspCrewById(crews, id) {
    return crews.find((c) => c.id === String(id || "")) || null;
  }
  function dspApplyCrew(w, crewId, crews, date) {
    const existing = w.dispatch && typeof w.dispatch === "object" ? w.dispatch : {};
    const time = dspJobTime(w);
    const window = dspJobWindow(w);
    const chosenDate = date || dspJobDate(w) || dspDate();
    w.dispatch = { ...existing, date: chosenDate, time, window, crewId: String(crewId || "") };
    const crew = dspCrewById(crews, crewId);
    if (crew) w.crewName = crew.name;
    w.crewStartDate = chosenDate;
    w.crewStart = time;
  }
  function dspDropJob(jobId, crewId) {
    const s2 = get();
    if (!dspCanEdit(s2)) return;
    const w = dspJobs(s2).find((x) => String(x.id) === String(jobId));
    if (!w) return;
    const crews = dspCrews(s2, dspJobs(s2));
    dspApplyCrew(w, crewId, crews, dspDate());
    save();
    if (typeof addAudit === "function") addAudit({ action: "Dispatch board updated", subject: `${w.id} · ${dspDateLabel(dspDate(), true)}`, outcome: `Crew: ${dspFallbackCrewName(w, crews) || "Unassigned"} · ${dspTimeLabel(dspJobTime(w))} · ${dspJobWindow(w)}` });
    toast("Job moved", `${w.id} · ${dspFallbackCrewName(w, crews) || "Unassigned"} on ${dspDateLabel(dspDate())}.`, "ok");
    render();
  }
  function dspAssignFromSelect(jobId, crewId) {
    const s2 = get();
    if (!dspCanEdit(s2)) return;
    const w = dspJobs(s2).find((x) => String(x.id) === String(jobId));
    if (!w) return;
    const crews = dspCrews(s2, dspJobs(s2));
    dspApplyCrew(w, crewId, crews, dspJobDate(w) || dspDate());
    save();
    if (typeof addAudit === "function") addAudit({ action: "Dispatch board updated", subject: `${w.id} · ${dspDateLabel(dspJobDate(w), true)}`, outcome: `Crew: ${dspFallbackCrewName(w, crews) || "Unassigned"}` });
    toast("Crew updated", `${w.id} · ${dspFallbackCrewName(w, crews) || "Unassigned"}.`, "ok");
    render();
  }
  function openDispatchEdit(jobId, isNew = false) {
    const s2 = get();
    if (!dspCanEdit(s2)) {
      toast("View only", "The dispatch board opens for reading on this login.", "warn");
      return;
    }
    const allJobs = dspJobs(s2);
    const active = allJobs.filter(dspActive);
    const crews = dspCrews(s2, active);
    const job = isNew ? null : active.find((w) => String(w.id) === String(jobId)) || allJobs.find((w) => String(w.id) === String(jobId));
    if (!isNew && !job) {
      toast("Job not found", "That job is no longer on file.", "warn");
      return;
    }
    const crewOpts = [{ value: "", label: "Unassigned" }, ...crews.map((c) => ({ value: c.id, label: c.name }))];
    const windowOpts = DSP_WINDOWS.map((x) => ({ value: x, label: x }));
    const addJobOpts = [{ value: "", label: "Pick an active job" }, ...active.slice().sort((a, b) => String(a.id).localeCompare(String(b.id))).map((w) => ({ value: w.id, label: `${w.id} · ${w.address || w.customer || "Job"}${dspJobDate(w) ? ` · ${dspJobDate(w)}` : ""}` }))];
    const date = job ? dspJobDate(job) || dspDate() : dspDate();
    const time = job ? dspJobTime(job) : "07:00";
    const window = job ? dspJobWindow(job) : "Full day";
    const crewId = job ? dspJobCrewId(job) : "";
    const notes = job && job.dispatch && job.dispatch.notes ? job.dispatch.notes : "";
    const body = isNew
      ? `<input type="hidden" id="dsp-edit-mode" value="add">
        ${field({ label: "Job", id: "dsp-edit-job", type: "select", value: "", options: addJobOpts, required: true, hint: "Active jobs only. A job already on another day moves to the date below." })}
        <div class="grid g2 mt10">
          ${field({ label: "Dispatch date", id: "dsp-edit-date", type: "date", value: date, required: true })}
          ${field({ label: "Crew start time", id: "dsp-edit-time", type: "time", value: time, required: true })}
        </div>
        <div class="grid g2 mt10">
          ${field({ label: "Time window", id: "dsp-edit-window", type: "select", value: window, options: windowOpts, required: false })}
          ${field({ label: "Crew", id: "dsp-edit-crew", type: "select", value: crewId, options: crewOpts, required: false })}
        </div>
        ${field({ label: "Dispatch notes", id: "dsp-edit-notes", type: "textarea", value: "", required: false, rows: 3, placeholder: "Gate code, parking, materials drop or access notes for the crew…" })}`
      : `<input type="hidden" id="dsp-edit-mode" value="edit">
        <input type="hidden" id="dsp-edit-job" value="${esc(job.id)}">
        <div class="note">${icon("calendar")} <b>${esc(job.id)}</b> · ${esc(job.address || job.customer || "Job")}${job.city ? `, ${esc(job.city)}` : ""}<div class="tiny dim">${esc(job.customer || "")}</div></div>
        <div class="grid g2 mt10">
          ${field({ label: "Dispatch date", id: "dsp-edit-date", type: "date", value: date, required: false, hint: "Leave blank to take the job off the board." })}
          ${field({ label: "Crew start time", id: "dsp-edit-time", type: "time", value: time, required: false })}
        </div>
        <div class="grid g2 mt10">
          ${field({ label: "Time window", id: "dsp-edit-window", type: "select", value: window, options: windowOpts, required: false })}
          ${field({ label: "Crew", id: "dsp-edit-crew", type: "select", value: crewId, options: crewOpts, required: false })}
        </div>
        ${field({ label: "Dispatch notes", id: "dsp-edit-notes", type: "textarea", value: notes, required: false, rows: 3, placeholder: "Gate code, parking, materials drop or access notes for the crew…" })}
        <div class="btn-row mt12"><button type="button" class="btn ghost sm" data-action="dispatch-clear" data-id="${esc(job.id)}">${icon("x")}Take off the board</button></div>`;
    openModal({
      title: isNew ? "Add a job to the dispatch board" : `Dispatch ${job.id}`,
      subtitle: isNew ? `Schedule for ${dspDateLabel(dspDate(), true)}` : `${job.address || job.customer || "Job"} · ${dspDateLabel(date, true)}`,
      action: "dispatch-save",
      submitLabel: "Save dispatch",
      wide: true,
      body
    });
  }
  function dspSaveModal() {
    const s2 = get();
    if (!dspCanEdit(s2)) {
      toast("View only", "The dispatch board opens for reading on this login.", "warn");
      return;
    }
    const read = (id) => String((document.getElementById(id) || {}).value || "").trim();
    const id = read("dsp-edit-job");
    const w = dspJobs(s2).find((x) => String(x.id) === String(id));
    if (!w) {
      toast("Pick a job", "Choose an active job to put on the dispatch board.", "warn");
      return;
    }
    const dateRaw = read("dsp-edit-date");
    const date = DSP_ISO.test(dateRaw) ? dateRaw : "";
    const timeRaw = read("dsp-edit-time");
    const time = DSP_TIME.test(timeRaw) ? timeRaw : "07:00";
    const windowRaw = read("dsp-edit-window");
    const window = DSP_WINDOWS.includes(windowRaw) ? windowRaw : "Full day";
    const crewId = read("dsp-edit-crew");
    const notes = read("dsp-edit-notes").slice(0, 500);
    const existing = w.dispatch && typeof w.dispatch === "object" ? w.dispatch : {};
    w.dispatch = { ...existing, date, time, window, crewId, notes };
    const crews = dspCrews(s2, dspJobs(s2));
    const crew = dspCrewById(crews, crewId);
    if (crew) w.crewName = crew.name;
    if (date) {
      w.crewStartDate = date;
      w.crewStart = time;
    } else {
      delete w.crewStartDate;
      delete w.crewStart;
    }
    save();
    if (typeof addAudit === "function") addAudit({ action: date ? "Dispatch board updated" : "Job taken off the dispatch board", subject: `${w.id}${date ? ` · ${dspDateLabel(date, true)}` : ""}`, outcome: date ? `Crew: ${crew ? crew.name : "Unassigned"} · ${dspTimeLabel(time)} · ${window}` : "No dispatch date" });
    try { closeModal(); } catch (err) {}
    toast(date ? "Dispatch saved" : "Job taken off the board", date ? `${w.id} · ${crew ? crew.name : "Unassigned"} · ${dspDateLabel(date)} · ${dspTimeLabel(time)}` : `${w.id} is back in the unscheduled list.`, "ok");
    render();
  }
  function dspClearJob(jobId) {
    const s2 = get();
    if (!dspCanEdit(s2)) return;
    const w = dspJobs(s2).find((x) => String(x.id) === String(jobId));
    if (!w) return;
    const existing = w.dispatch && typeof w.dispatch === "object" ? w.dispatch : {};
    w.dispatch = { ...existing, date: "", notes: "" };
    delete w.crewStartDate;
    delete w.crewStart;
    save();
    if (typeof addAudit === "function") addAudit({ action: "Job taken off the dispatch board", subject: w.id, outcome: "No dispatch date" });
    try { closeModal(); } catch (err) {}
    toast("Job taken off the board", `${w.id} is back in the unscheduled list.`, "ok");
    render();
  }
  var handlersDispatch = {
    "dispatch-prev": () => { DSP_UI.date = dspAdd(dspDate(), -1); render(); },
    "dispatch-next": () => { DSP_UI.date = dspAdd(dspDate(), 1); render(); },
    "dispatch-today": () => { DSP_UI.date = todayISO(); render(); },
    "dispatch-day": (id) => { if (DSP_ISO.test(String(id || ""))) { DSP_UI.date = String(id); render(); } },
    "dispatch-add-open": () => openDispatchEdit("", true),
    "dispatch-edit": (id) => openDispatchEdit(id, false),
    "dispatch-save": () => dspSaveModal(),
    "dispatch-clear": (id) => dspClearJob(id),
    "dispatch-print": () => { try { window.print(); } catch (err) {} }
  };
  document.addEventListener("change", (e) => {
    const target = e.target && e.target.closest ? e.target : null;
    if (!target) return;
    const dateEl = target.closest("[data-dispatch-date]");
    if (dateEl) {
      if (DSP_ISO.test(dateEl.value || "")) {
        DSP_UI.date = dateEl.value;
        render();
      }
      return;
    }
    const filterEl = target.closest("[data-dispatch-filter]");
    if (filterEl) {
      const key = filterEl.dataset.dispatchFilter;
      if (["crew", "city", "trade"].includes(key)) {
        DSP_UI[key] = filterEl.value || "all";
        render();
      }
      return;
    }
    const moveEl = target.closest("[data-dispatch-move]");
    if (moveEl) {
      dspAssignFromSelect(moveEl.dataset.dispatchMove, moveEl.value);
    }
  });
  document.addEventListener("dragstart", (e) => {
    const card = e.target && e.target.closest ? e.target.closest("[data-dispatch-job]") : null;
    if (!card || !dspCanEdit(get())) return;
    try { e.dataTransfer.setData("text/plain", card.dataset.dispatchJob || ""); e.dataTransfer.effectAllowed = "move"; } catch (err) {}
    card.classList.add("dragging");
  });
  document.addEventListener("dragend", (e) => {
    const card = e.target && e.target.closest ? e.target.closest("[data-dispatch-job]") : null;
    if (card) card.classList.remove("dragging");
    document.querySelectorAll(".dsp-col.drag-over").forEach((col) => col.classList.remove("drag-over"));
  });
  document.addEventListener("dragover", (e) => {
    const col = e.target && e.target.closest ? e.target.closest("[data-dispatch-crew]") : null;
    if (!col || !dspCanEdit(get())) return;
    e.preventDefault();
    try { e.dataTransfer.dropEffect = "move"; } catch (err) {}
    col.classList.add("drag-over");
  });
  document.addEventListener("dragleave", (e) => {
    const col = e.target && e.target.closest ? e.target.closest("[data-dispatch-crew]") : null;
    if (col && !col.contains(e.relatedTarget)) col.classList.remove("drag-over");
  });
  document.addEventListener("drop", (e) => {
    const col = e.target && e.target.closest ? e.target.closest("[data-dispatch-crew]") : null;
    if (!col) return;
    e.preventDefault();
    col.classList.remove("drag-over");
    let jobId = "";
    try { jobId = e.dataTransfer.getData("text/plain"); } catch (err) {}
    if (jobId) dspDropJob(jobId, col.dataset.dispatchCrew || "");
  });
