  // files/js/views/schedule.js
  /* Schedule & Gantt, lookaheads and schedule import/export. No outside service:
     every file is read and written on this device. */
  var SCH_STATUS = {
    planned: { label: "Planned", tone: "muted", color: "#8b979f" },
    in_progress: { label: "In progress", tone: "viking", color: "#e2953f" },
    blocked: { label: "Blocked", tone: "bad", color: "#fb7185" },
    done: { label: "Done", tone: "ok", color: "#4ade80" }
  };
  var SCH_DEP_TYPES = [
    { value: "FS", label: "Finish \u2192 Start (FS)" },
    { value: "SS", label: "Start \u2192 Start (SS)" },
    { value: "FF", label: "Finish \u2192 Finish (FF)" },
    { value: "SF", label: "Start \u2192 Finish (SF)" }
  ];
  var SCH_ISO = /^\d{4}-\d{2}-\d{2}$/;
  var schStore = () => {
    const s2 = get();
    if (!s2.roofing) s2.roofing = {};
    if (!s2.roofing.schedule || typeof s2.roofing.schedule !== "object") s2.roofing.schedule = { tasks: [], imports: [], settings: {} };
    const sch = s2.roofing.schedule;
    if (!Array.isArray(sch.tasks)) sch.tasks = [];
    if (!Array.isArray(sch.imports)) sch.imports = [];
    if (!sch.settings || typeof sch.settings !== "object") sch.settings = {};
    return sch;
  };
  var schCanEdit = () => {
    const s2 = get();
    return ["admin", "sales", "contractor"].includes(s2.role);
  };
  var schDay = (iso) => {
    const t = /^\d{4}-\d{2}-\d{2}$/.test(String(iso || "")) ? Date.parse(`${iso}T12:00:00Z`) : NaN;
    return Number.isFinite(t) ? t : NaN;
  };
  var schIso = (ms) => new Date(ms).toISOString().slice(0, 10);
  var schAdd = (iso, n4) => {
    const t = schDay(iso);
    return Number.isFinite(t) ? schIso(t + Math.round(Number(n4) || 0) * 864e5) : iso;
  };
  var schDiff = (a, b) => {
    const x = schDay(a);
    const y = schDay(b);
    return Number.isFinite(x) && Number.isFinite(y) ? Math.round((y - x) / 864e5) : 0;
  };
  var schDur = (start, end) => {
    if (!SCH_ISO.test(String(start || ""))) return 1;
    const e = SCH_ISO.test(String(end || "")) ? end : start;
    return Math.max(1, schDiff(start, e) + 1);
  };
  var schMonthStart = (iso) => `${String(iso).slice(0, 8)}01`;
  var schMonthEnd = (iso) => {
    const y = Number(String(iso).slice(0, 4));
    const m = Number(String(iso).slice(5, 7));
    return schIso(Date.UTC(y, m, 0, 12));
  };
  var schWeekStart = (iso) => {
    const t = schDay(iso);
    if (!Number.isFinite(t)) return iso;
    const dow = new Date(t).getUTCDay();
    return schIso(t - ((dow + 6) % 7) * 864e5);
  };
  var schDateLabel = (iso, long = false) => {
    if (!SCH_ISO.test(String(iso || ""))) return "\u2014";
    const d = new Date(`${iso}T12:00:00Z`);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return long ? `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()]}, ${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` : `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
  };
  var schInputDate = (v) => {
    if (v instanceof Date && !Number.isNaN(v.getTime())) return schIso(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), 12));
    let raw = String(v ?? "").trim();
    if (!raw) return "";
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    if (/^\d{4}\/\d{1,2}\/\d{1,2}/.test(raw)) {
      const [y, m, d] = raw.split(/[\/\s]/).map(Number);
      return schIso(Date.UTC(y, m - 1, d, 12));
    }
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}/.test(raw)) {
      const [m, d, y0] = raw.split(/[\/\s]/).map(Number);
      const y = y0 < 100 ? (y0 > 70 ? 1900 + y0 : 2000 + y0) : y0;
      return schIso(Date.UTC(y, m - 1, d, 12));
    }
    const dm = raw.match(/^(\d{1,2})[-\s]([A-Za-z]{3,})[-\s](\d{2,4})/);
    if (dm) {
      const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
      const mi = months.indexOf(dm[2].slice(0, 3).toLowerCase());
      const y0 = Number(dm[3]);
      const y = y0 < 100 ? (y0 > 70 ? 1900 + y0 : 2000 + y0) : y0;
      if (mi >= 0) return schIso(Date.UTC(y, mi, Number(dm[1]), 12));
    }
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) {
      const d = new Date(parsed);
      return schIso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12));
    }
    if (/^\d{5}(\.\d+)?$/.test(raw)) {
      const serial = Number(raw);
      if (serial > 20000 && serial < 90000) return schIso(Date.UTC(1899, 11, 30, 12) + Math.floor(serial) * 864e5);
    }
    return "";
  };
  var schParseDur = (v) => {
    if (typeof v === "number" && Number.isFinite(v)) return Math.max(1, Math.abs(v));
    const raw = String(v ?? "").trim().toLowerCase();
    if (!raw) return 0;
    const m = raw.match(/^(\d+(?:\.\d+)?)\s*(d|day|days|w|wk|week|weeks|h|hr|hrs|hour|hours)?$/);
    if (!m) return 0;
    const n4 = Number(m[1]);
    const unit = m[2] || "d";
    if (/^w/.test(unit)) return Math.max(1, Math.round(n4 * 5));
    if (/^h/.test(unit)) return Math.max(1, Math.round(n4 / 8));
    return Math.max(1, Math.round(n4));
  };
  var schNormDep = (d) => {
    if (!d) return null;
    if (typeof d === "string") {
      const m = d.trim().match(/^([^:\-]+)(?::|-)?(FS|SS|FF|SF)?([+-]\d+)?$/i);
      if (!m) return null;
      return { id: m[1].trim(), type: (m[2] || "FS").toUpperCase(), lag: Number(m[3]) || 0 };
    }
    const id = String(d.id || d.taskId || d.predecessor || "").trim();
    if (!id) return null;
    const type = String(d.type || d.relation || "FS").toUpperCase().slice(0, 2);
    return { id, type: ["FS", "SS", "FF", "SF"].includes(type) ? type : "FS", lag: Math.round(Number(d.lag) || 0) };
  };
  var schTaskStatus = (t) => {
    if (!t) return "planned";
    const p = Number(t.progress) || 0;
    if (t.status === "blocked" && p < 100) return "blocked";
    if (t.status === "done" || p >= 100) return "done";
    if (t.status === "in_progress" || p > 0) return "in_progress";
    return "planned";
  };
  var schIsOverdue = (t, today = todayISO()) => {
    const st = schTaskStatus(t);
    return st !== "done" && Boolean(t.end) && t.end < today;
  };
  var schNormTask = (raw, index = 0, existing = null) => {
    const r = raw && typeof raw === "object" ? raw : {};
    const now = new Date().toISOString();
    const base = existing || {};
    const start0 = schInputDate(r.start ?? r.startDate ?? r.begin ?? base.start) || base.start || todayISO();
    const endRaw = schInputDate(r.end ?? r.endDate ?? r.finish ?? base.end);
    const duration = schParseDur(r.duration ?? r.days);
    let end = endRaw || base.end || (duration ? schAdd(start0, duration - 1) : start0);
    if (SCH_ISO.test(start0) && SCH_ISO.test(end) && end < start0) end = start0;
    const predsRaw = r.predecessors ?? r.preds ?? r.dependencies ?? base.predecessors;
    const predecessors = Array.isArray(predsRaw) ? predsRaw.map(schNormDep).filter(Boolean) : [];
    const progressRaw = r.progress ?? r.percentComplete ?? r.percent ?? base.progress;
    const progress = clamp(Math.round(Number(String(progressRaw ?? 0).replace("%", "")) || 0), 0, 100);
    const milestone = Boolean(r.milestone ?? base.milestone ?? false);
    const out = {
      id: String(r.id || base.id || "").trim() || `T-${schStore().tasks.length + index + 1}`,
      name: String(r.name ?? r.title ?? r.task ?? base.name ?? "Untitled task").trim().slice(0, 160) || "Untitled task",
      start: start0,
      end: milestone ? start0 : end,
      progress,
      milestone,
      status: ["planned", "in_progress", "blocked", "done", ""].includes(String(r.status ?? base.status ?? "")) ? String(r.status ?? base.status ?? "") : "",
      phase: String(r.phase ?? r.group ?? base.phase ?? "").trim().slice(0, 60),
      trade: String(r.trade ?? r.discipline ?? base.trade ?? "").trim().slice(0, 40),
      woId: String(r.woId ?? r.jobId ?? r.job ?? base.woId ?? "").trim().slice(0, 40),
      assignee: String(r.assignee ?? r.owner ?? r.resource ?? base.assignee ?? "").trim().slice(0, 80),
      predecessors,
      constraint: ["", "SNET", "MSO", "FNLT"].includes(String(r.constraint ?? base.constraint ?? "")) ? String(r.constraint ?? base.constraint ?? "") : "",
      constraintDate: schInputDate(r.constraintDate ?? base.constraintDate) || "",
      notes: String(r.notes ?? r.note ?? r.description ?? base.notes ?? "").trim().slice(0, 2000),
      source: String(r.source ?? base.source ?? "manual"),
      sourceId: String(r.sourceId ?? base.sourceId ?? "").trim().slice(0, 80),
      externalId: String(r.externalId ?? r.external ?? r.uid ?? base.externalId ?? "").trim().slice(0, 80),
      importKey: String(r.importKey ?? base.importKey ?? "").trim().slice(0, 160),
      createdAt: base.createdAt || now,
      updatedAt: now
    };
    if (existing) out.id = base.id;
    return out;
  };
  var schById = (tasks, id) => (tasks || []).find((t) => t.id === id) || null;
  var schNextTaskId = (tasks) => {
    let n4 = 1;
    for (const t of tasks || []) {
      const m = String(t.id || "").match(/^T-(\d+)$/);
      if (m) n4 = Math.max(n4, Number(m[1]) + 1);
    }
    while ((tasks || []).some((t) => t.id === `T-${n4}`)) n4 += 1;
    return `T-${n4}`;
  };
  var schTopoOrder = (tasks) => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const deg = new Map(tasks.map((t) => [t.id, 0]));
    const next = new Map(tasks.map((t) => [t.id, []]));
    for (const t of tasks) {
      for (const d of t.predecessors || []) {
        if (!byId.has(d.id) || d.id === t.id) continue;
        next.get(d.id).push(t.id);
        deg.set(t.id, deg.get(t.id) + 1);
      }
    }
    const queue = tasks.filter((t) => deg.get(t.id) === 0).map((t) => t.id);
    const order = [];
    while (queue.length) {
      const id = queue.shift();
      order.push(byId.get(id));
      for (const s2 of next.get(id) || []) {
        deg.set(s2, deg.get(s2) - 1);
        if (deg.get(s2) === 0) queue.push(s2);
      }
    }
    for (const t of tasks) if (!order.includes(t)) order.push(t);
    return order;
  };
  var schCycleIds = (tasks) => {
    const order = schTopoOrder(tasks);
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const seen = new Set();
    let changed = true;
    while (changed) {
      changed = false;
      for (const t of tasks) {
        if (seen.has(t.id)) continue;
        const ok = order.indexOf(t) < order.length && (t.predecessors || []).every((d) => !byId.has(d.id) || seen.has(d.id) || d.id === t.id);
        if (ok) {
          seen.add(t.id);
          changed = true;
        }
      }
    }
    return tasks.filter((t) => !seen.has(t.id)).map((t) => t.id);
  };
  var schDepConstraint = (pred, succ, d) => {
    const lag = Number(d.lag) || 0;
    const pStart = schDay(pred.start);
    const pEnd = schDay(pred.end);
    const sStart = schDay(succ.start);
    const sDur = schDur(succ.start, succ.end);
    const sEnd = sStart + (sDur - 1) * 864e5;
    if (![pStart, pEnd, sStart, sEnd].every(Number.isFinite)) return { start: sStart, early: false, late: false, msg: "" };
    const type = String(d.type || "FS").toUpperCase();
    let wantStart = sStart;
    let wantEnd = sEnd;
    if (type === "FS") wantStart = pEnd + (1 + lag) * 864e5;
    else if (type === "SS") wantStart = pStart + lag * 864e5;
    else if (type === "FF") wantEnd = pEnd + lag * 864e5;
    else if (type === "SF") wantEnd = pStart + lag * 864e5;
    const startMs = type === "FF" || type === "SF" ? wantEnd - (sDur - 1) * 864e5 : wantStart;
    const early = startMs > sStart + 6e4;
    return {
      start: startMs,
      early,
      late: startMs < sStart - 6e4,
      /* A dependency sets the earliest allowed start. Starting later is slack,
         not a clash, so only an early start is a warning. */
      msg: early ? `starts before ${pred.name} allows (${type}${lag ? ` ${lag > 0 ? "+" : ""}${lag}d` : ""})` : ""
    };
  };
  var schAutoSchedule = (tasks, today = todayISO()) => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const order = schTopoOrder(tasks);
    const cycles = new Set(schCycleIds(tasks));
    let moved = 0;
    for (const t of order) {
      if (cycles.has(t.id)) continue;
      const dur = schDur(t.start, t.end);
      let earliest = schDay(t.start);
      if (!Number.isFinite(earliest)) earliest = schDay(today);
      if (t.constraint === "SNET" && t.constraintDate) earliest = Math.max(earliest, schDay(t.constraintDate) || earliest);
      if (t.constraint === "MSO" && t.constraintDate) earliest = schDay(t.constraintDate) || earliest;
      for (const d of t.predecessors || []) {
        const p = byId.get(d.id);
        if (!p || p.id === t.id) continue;
        const c = schDepConstraint(p, { ...t, start: schIso(earliest), end: schIso(earliest + (dur - 1) * 864e5) }, d);
        if (Number.isFinite(c.start)) earliest = Math.max(earliest, c.start);
      }
      if (!Number.isFinite(earliest)) continue;
      const nextStart = schIso(earliest);
      let nextEnd = t.milestone ? nextStart : schIso(earliest + (dur - 1) * 864e5);
      if (t.constraint === "FNLT" && t.constraintDate && schDay(nextEnd) > schDay(t.constraintDate)) {
        nextEnd = t.constraintDate;
        if (!t.milestone && schDay(nextEnd) < earliest) nextEnd = nextStart;
      }
      if (nextStart !== t.start || nextEnd !== t.end) {
        t.start = nextStart;
        t.end = nextEnd;
        t.updatedAt = new Date().toISOString();
        moved += 1;
      }
    }
    return { moved, cycles: [...cycles] };
  };
  var schCriticalSet = (tasks) => {
    const list = tasks.filter((t) => SCH_ISO.test(t.start) && SCH_ISO.test(t.end));
    if (!list.length) return new Set();
    const byId = new Map(list.map((t) => [t.id, t]));
    const order = schTopoOrder(list);
    const cycles = new Set(schCycleIds(list));
    const es = new Map();
    const ef = new Map();
    const durOf = (t) => t.milestone ? 1 : schDur(t.start, t.end);
    for (const t of order) {
      if (cycles.has(t.id)) continue;
      const dur = durOf(t);
      let start = 0;
      let finishAt = -Infinity;
      for (const d of t.predecessors || []) {
        const p = byId.get(d.id);
        if (!p || p.id === t.id || !es.has(p.id) || cycles.has(p.id)) continue;
        const lag = Number(d.lag) || 0;
        const type = String(d.type || "FS").toUpperCase();
        if (type === "FS") start = Math.max(start, ef.get(p.id) + 1 + lag);
        else if (type === "SS") start = Math.max(start, es.get(p.id) + lag);
        else if (type === "FF") finishAt = Math.max(finishAt, ef.get(p.id) + lag);
        else if (type === "SF") finishAt = Math.max(finishAt, es.get(p.id) + lag);
      }
      if (Number.isFinite(finishAt)) {
        start = Math.max(start, finishAt - dur + 1);
        start = Math.max(0, Math.round(start));
        var finish2 = Math.max(start + dur - 1, Math.round(finishAt));
      } else {
        start = Math.max(0, Math.round(start));
        var finish2 = start + dur - 1;
      }
      const finish = finish2;
      es.set(t.id, start);
      ef.set(t.id, finish);
    }
    const projectEnd = Math.max(0, ...ef.values());
    const succ = new Map(list.map((t) => [t.id, []]));
    for (const t of list) for (const d of t.predecessors || []) if (byId.has(d.id)) succ.get(d.id).push({ succ: t, dep: d });
    const ls = new Map();
    const lf = new Map();
    for (const t of [...order].reverse()) {
      if (cycles.has(t.id)) continue;
      const dur = durOf(t);
      let lateFinish = projectEnd;
      for (const row of succ.get(t.id) || []) {
        const s2 = row.succ;
        if (!ls.has(s2.id)) continue;
        const d = row.dep;
        const lag = Number(d.lag) || 0;
        const type = String(d.type || "FS").toUpperCase();
        if (type === "FS") lateFinish = Math.min(lateFinish, ls.get(s2.id) - 1 - lag);
        else if (type === "SS") lateFinish = Math.min(lateFinish, ls.get(s2.id) + dur - 1 - lag);
        else if (type === "FF") lateFinish = Math.min(lateFinish, lf.get(s2.id) - lag);
        else if (type === "SF") lateFinish = Math.min(lateFinish, lf.get(s2.id) + dur - 1 - lag);
      }
      lf.set(t.id, lateFinish);
      ls.set(t.id, lateFinish - dur + 1);
    }
    const out = new Set();
    for (const t of list) {
      if (!es.has(t.id) || !ls.has(t.id)) continue;
      const slack = ls.get(t.id) - es.get(t.id);
      if (slack <= 0) out.add(t.id);
    }
    return out;
  };
  var schJobFlags = (wo) => {
    if (!wo) return [];
    const s2 = get();
    const flags = [];
    const winner = wo.auction?.winnerId || wo.contractorId || wo.partnerId || wo.winnerId;
    if (!winner && !wo.crewName) flags.push("No partner assigned");
    if (!wo.contract?.signedAt && !wo.contractSignedAt) flags.push("Contract not signed");
    const safety = s2.roofing?.safetySignoffs || [];
    const done = Boolean(wo.completedAt || String(wo.status || "").toLowerCase() === "completed");
    const anySafety = safety.some((x) => x && (x.woId === wo.id || x.jobId === wo.id));
    const safetyToday = safety.some((x) => x && (x.woId === wo.id || x.jobId === wo.id) && x.date === todayISO());
    if (winner && !done && !safetyToday) flags.push("No safety sign-off today");
    if (winner && done && !anySafety) flags.push("No safety sign-off");
    if (done && !wo.completionAcceptedAt && !wo.acceptedAt) flags.push("Completed, not yet accepted");
    return flags;
  };
  var schRisksFor = (task, allTasks, today = todayISO()) => {
    const out = [];
    const s2 = get();
    if (!schTaskStatus(task) || schTaskStatus(task) === "done") return out;
    if (!task.assignee && !task.milestone) out.push({ kind: "unassigned", label: "No crew or person assigned", tone: "warn" });
    if (!task.milestone && task.trade && !task.assignee) out.push({ kind: "no_trade_owner", label: `Trade ${task.trade} has no owner`, tone: "warn" });
    if (schTaskStatus(task) === "blocked") out.push({ kind: "blocked", label: "Marked blocked", tone: "bad" });
    if (schIsOverdue(task, today)) out.push({ kind: "overdue", label: `Overdue by ${Math.abs(schDiff(task.end, today))} day${Math.abs(schDiff(task.end, today)) === 1 ? "" : "s"}`, tone: "bad" });
    if (task.constraint === "FNLT" && task.constraintDate && task.end > task.constraintDate) out.push({ kind: "constraint", label: `Finishes after its must-finish date (${schDateLabel(task.constraintDate)})`, tone: "bad" });
    if (task.assignee) {
      for (const other of allTasks) {
        if (other.id === task.id || schTaskStatus(other) === "done") continue;
        if (String(other.assignee || "").trim().toLowerCase() !== String(task.assignee).trim().toLowerCase()) continue;
        if (task.start <= other.end && other.start <= task.end) {
          out.push({ kind: "double_booked", label: `${task.assignee} is also on ${other.name} (${schDateLabel(other.start)}\u2013${schDateLabel(other.end)})`, tone: "bad" });
        }
      }
    }
    const byId = new Map(allTasks.map((t) => [t.id, t]));
    for (const d of task.predecessors || []) {
      const p = byId.get(d.id);
      if (!p) {
        out.push({ kind: "missing_dep", label: `Predecessor ${d.id} is not on the schedule`, tone: "warn" });
        continue;
      }
      const c = schDepConstraint(p, task, d);
      if (c.msg) out.push({ kind: "logic", label: `${c.msg} (${p.id})`, tone: "bad" });
      if (schTaskStatus(p) !== "done" && p.end >= task.start && (d.type || "FS") === "FS") {
        out.push({ kind: "logic", label: `Needs ${p.name} finished first`, tone: "warn" });
      }
    }
    if (task.woId) {
      const wo = (s2.roofing?.workOrders || []).find((w) => w && String(w.id) === String(task.woId));
      if (!wo) out.push({ kind: "job", label: `Linked job ${task.woId} was not found`, tone: "warn" });
      else {
        for (const f of schJobFlags(wo)) out.push({ kind: "job", label: `Job ${wo.id}: ${f}`, tone: f.startsWith("No partner") || f.startsWith("Completed") ? "warn" : "warn" });
        const done = Boolean(wo.completedAt || String(wo.status || "").toLowerCase() === "completed");
        if (done && schTaskStatus(task) !== "done") out.push({ kind: "job", label: `Job ${wo.id} is complete but this task is open`, tone: "bad" });
        if (!done && schTaskStatus(task) === "done") out.push({ kind: "job", label: `Task is done but job ${wo.id} is still open`, tone: "warn" });
      }
    }
    return out;
  };
  var schAllRisks = (tasks, today = todayISO()) => {
    const rows = [];
    for (const t of tasks) {
      for (const r of schRisksFor(t, tasks, today)) rows.push({ taskId: t.id, task: t, ...r });
    }
    return rows;
  };
  var schGenerateFromJobs = () => {
    const s2 = get();
    const sch = schStore();
    const jobs = (s2.roofing?.workOrders || []).filter((w) => w && !w.completedAt && !w.archivedAt && String(w.status || "").toLowerCase() !== "completed");
    const contractors = s2.roofing?.contractors || [];
    let added = 0;
    let jobsTouched = 0;
    for (const w of jobs) {
      const start0 = schInputDate(w.schedule?.startDate || w.startDate) || todayISO();
      const trade = String(w.trade || "roofing");
      const tradeName = typeof tradeLabel === "function" ? tradeLabel(trade) : trade;
      const winner = contractors.find((c) => c && c.id === (w.auction?.winnerId || w.contractorId || w.partnerId));
      let assignee = String(w.crewName || w.auction?.crewName || winner?.crewName || winner?.company || winner?.name || "").trim();
      const hasWinner = Boolean(winner || w.auction?.winnerId || w.crewName);
      if (!hasWinner) assignee = "";
      const name = `${w.address || w.id} \u00B7 ${tradeName}`;
      if (sch.tasks.some((t) => t.woId === w.id && t.importKey.startsWith("jobgen:"))) continue;
      const installDays = Math.max(2, Math.min(14, Math.round(Number(w.crewSize) > 0 ? Number(w.crewSize) : 4)));
      const plan = [
        { key: "prep", name: `${w.id} \u00B7 ${tradeName} \u2014 site prep & materials`, start: start0, end: schAdd(start0, 1), progress: 0, phase: "Pre-construction", trade, assignee: assignee ? `${assignee} (yard)` : "", notes: `Deliver materials and stage the site for ${w.address || w.id}.` },
        { key: "install", name: `${w.id} \u00B7 ${tradeName} \u2014 install`, start: schAdd(start0, 2), end: schAdd(start0, 1 + installDays), progress: 0, phase: "Construction", trade, assignee, notes: `${installDays} working day${installDays === 1 ? "" : "s"} allowed for the main install.` },
        { key: "handover", name: `${w.id} \u00B7 ${tradeName} \u2014 cleanup, inspection & handover`, start: schAdd(start0, 2 + installDays), end: schAdd(start0, 3 + installDays), progress: 0, phase: "Closeout", trade, assignee, notes: `Final walk-through, photos and customer sign-off for ${w.customer || "the customer"}.` }
      ];
      const created = [];
      plan.forEach((p, i) => {
        const id = schNextTaskId(sch.tasks);
        const task = schNormTask({
          id,
          ...p,
          woId: w.id,
          source: "jobgen",
          importKey: `jobgen:${w.id}:${p.key}`,
          predecessors: i === 0 ? [] : [{ id: created[i - 1], type: "FS", lag: 0 }]
        });
        created.push(id);
        sch.tasks.push(task);
        added += 1;
      });
      const msId = schNextTaskId(sch.tasks);
      sch.tasks.push(schNormTask({
        id: msId,
        name: `${w.id} \u00B7 job completion sign-off`,
        start: schAdd(start0, 3 + installDays),
        end: schAdd(start0, 3 + installDays),
        milestone: true,
        progress: 0,
        phase: "Closeout",
        trade,
        woId: w.id,
        assignee,
        source: "jobgen",
        importKey: `jobgen:${w.id}:milestone`,
        predecessors: [{ id: created[2], type: "FS", lag: 0 }]
      }));
      added += 1;
      jobsTouched += 1;
    }
    if (added) {
      save();
      if (typeof addAudit === "function") addAudit({ action: "Schedule built from jobs", subject: `${jobsTouched} job${jobsTouched === 1 ? "" : "s"}`, outcome: `${added} task${added === 1 ? "" : "s"} added` });
    }
    return { added, jobs: jobsTouched };
  };
  /* ---------- parsed schedule helpers ---------- */
  var schUniq = (rows, wanted, used) => {
    let base = String(wanted ?? "").trim();
    base = base.replace(/[^A-Za-z0-9_.\- ]/g, "").trim();
    if (!base || /^\d+$/.test(base)) {
      let n4 = used.size + 1;
      while (used.has(`T-${n4}`)) n4 += 1;
      base = `T-${n4}`;
    }
    let id = base.slice(0, 40);
    let k = 2;
    while (used.has(id)) {
      id = `${base}-${k}`;
      k += 1;
    }
    used.add(id);
    return id;
  };
  var schPredList = (raw) => {
    let arr = [];
    if (Array.isArray(raw)) arr = raw;
    else {
      const text = String(raw ?? "").trim();
      if (!text) return [];
      try {
        const p = JSON.parse(text);
        if (Array.isArray(p)) arr = p;
      } catch (err) {
      }
      if (!arr.length) arr = text.split(/[;,|]+|\s+(?=\d+[A-Za-z]*)/).map((x) => x.trim()).filter(Boolean);
    }
    return arr.map((d) => {
      if (d && typeof d === "object") return d;
      const s2 = String(d).trim();
      const m = s2.match(/^([^:]+?)(?::|\s+)?(FS|SS|FF|SF)?\s*([+-]\s*\d+)?$/i);
      if (!m) return null;
      return { id: m[1].trim(), type: (m[2] || "FS").toUpperCase(), lag: m[3] ? Number(m[3].replace(/\s+/g, "")) || 0 : 0 };
    }).filter(Boolean);
  };
  var schFinalizeParsed = (format, formatLabel, rows, warnings, meta = {}) => {
    const used = new Set();
    const built = [];
    const refMap = new Map();
    let skipped = 0;
    rows.forEach((r, i) => {
      const name = String(r.name ?? r.title ?? r.task ?? "").trim();
      if (!name || /^(total|project summary|summary)$/i.test(name)) {
        skipped += 1;
        return;
      }
      let start = schInputDate(r.start ?? r.startDate ?? r.begin);
      let end = schInputDate(r.end ?? r.endDate ?? r.finish);
      const dur = schParseDur(r.duration ?? r.days);
      if (!start && end && dur) start = schAdd(end, -(dur - 1));
      if (!start && !end) {
        warnings.push(`Row ${i + 1} (${name}) has no readable start or end date and was skipped.`);
        skipped += 1;
        return;
      }
      if (!start) start = end;
      if (!end) end = schAdd(start, Math.max(0, dur ? dur - 1 : 0));
      if (end < start) end = start;
      const origId = String(r.id ?? r.externalId ?? r.code ?? "").trim();
      const extId = String(r.externalId ?? r.uid ?? r.id ?? "").trim();
      const id = schUniq(rows, origId, used);
      const sourceIdRaw = String(r.id ?? r.code ?? "").trim();
      const extIdRaw = String(r.externalId ?? r.uid ?? r.id ?? "").trim();
      const sourceId = sourceIdRaw || extIdRaw;
      const progress = clamp(Math.round(Number(String(r.progress ?? r.percentComplete ?? r.percent ?? 0).replace("%", "")) || 0), 0, 100);
      const milestone = /^(1|true|yes|y|x|milestone)$/i.test(String(r.milestone ?? "").trim()) || r.milestone === true || String(r.type || "").toLowerCase().includes("mile");
      const statusRaw = String(r.status ?? "").trim().toLowerCase();
      let status = "";
      if (/block|cancel|hold/.test(statusRaw)) status = "blocked";
      else if (/done|complete|finish/.test(statusRaw) || progress >= 100) status = "done";
      else if (/progress|active|start|ongoing|in pro/.test(statusRaw) || progress > 0) status = "in_progress";
      else if (statusRaw) status = "planned";
      const constraintRaw = String(r.constraint ?? "").trim().toUpperCase();
      const task = {
        id,
        name: name.slice(0, 160),
        start,
        end: milestone ? start : end,
        progress,
        milestone,
        status,
        phase: String(r.phase ?? r.group ?? r.category ?? r.summary ?? "").trim().slice(0, 60),
        trade: String(r.trade ?? r.discipline ?? r.department ?? "").trim().slice(0, 40),
        woId: String(r.woId ?? r.jobId ?? r.job ?? r.wo ?? "").trim().slice(0, 40),
        assignee: String(r.assignee ?? r.owner ?? r.resource ?? r.resources ?? r.crew ?? "").trim().slice(0, 80),
        predecessors: [],
        constraint: ["SNET", "MSO", "FNLT"].includes(constraintRaw) ? constraintRaw : "",
        constraintDate: schInputDate(r.constraintDate) || "",
        notes: String(r.notes ?? r.note ?? r.comments ?? r.description ?? "").trim().slice(0, 2000),
        source: format,
        sourceId: sourceId.slice(0, 80),
        externalId: extId.slice(0, 80),
        importKey: `${format}:${(extId || origId || name).toLowerCase().slice(0, 120)}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      built.push({ task, raw: r, rowNo: i + 1, origId, extId, name });
      for (const k of [origId, extId, name, String(i + 1)]) if (k) refMap.set(k.trim().toLowerCase(), task.id);
      if (id) refMap.set(id.toLowerCase(), task.id);
    });
    let deps = 0;
    let unresolved = 0;
    for (const item of built) {
      const preds = schPredList(item.raw.predecessors ?? item.raw.predecessor ?? item.raw.preds ?? item.raw.dependencies);
      for (const d of preds) {
        const key = String(d.id || "").trim().toLowerCase();
        if (!key) continue;
        let target = refMap.get(key);
        if (!target && /^\d+$/.test(key)) target = refMap.get(String(Number(key)));
        if (!target) {
          unresolved += 1;
          warnings.push(`Task ${item.task.name}: predecessor "${d.id}" could not be matched to an imported task.`);
          continue;
        }
        if (target === item.task.id) continue;
        if (item.task.predecessors.some((x) => x.id === target && x.type === d.type && x.lag === d.lag)) continue;
        item.task.predecessors.push({ id: target, type: d.type || "FS", lag: Number(d.lag) || 0 });
        deps += 1;
      }
    }
    return {
      ok: built.length > 0,
      format,
      formatLabel,
      tasks: built.map((x) => x.task),
      count: built.length,
      dependencies: deps,
      skipped,
      warnings: warnings.slice(0, 40),
      warningCount: warnings.length,
      meta
    };
  };
  var schDelimiter = (text) => {
    const first = String(text || "").split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith("#")) || "";
    const tabs = (first.match(/\t/g) || []).length;
    const commas = (first.match(/,/g) || []).length;
    const semis = (first.match(/;/g) || []).length;
    if (tabs >= commas && tabs >= semis && tabs > 0) return "\t";
    if (semis > commas) return ";";
    return ",";
  };
  var schCsvRows = (text, delim) => {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    const src = String(text || "").replace(/^\uFEFF/, "");
    for (let i = 0; i < src.length; i += 1) {
      const c = src[i];
      if (quoted) {
        if (c === '"') {
          if (src[i + 1] === '"') {
            cell += '"';
            i += 1;
          } else quoted = false;
        } else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === delim) {
        row.push(cell);
        cell = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && src[i + 1] === "\n") i += 1;
        row.push(cell);
        if (row.some((x) => String(x).trim() !== "")) rows.push(row);
        row = [];
        cell = "";
      } else cell += c;
    }
    row.push(cell);
    if (row.some((x) => String(x).trim() !== "")) rows.push(row);
    return rows;
  };
  var SCH_FIELD_ALIASES = {
    id: ["id", "task id", "taskid", "task_id", "row id", "code", "wbs", "wbs code", "activity id", "activityid", "activity_id", "task code", "uid", "ref"],
    name: ["name", "task name", "taskname", "task_name", "task", "title", "activity", "activity name", "activityname", "activity_name", "subject", "summary", "item", "description"],
    start: ["start", "start date", "startdate", "start_date", "begin", "begins", "begin date", "early start", "early_start", "early_start_date", "planned start", "planned_start", "planned start date", "plannedstartdate", "target start", "target_start_date", "from", "date", "dtstart", "start time"],
    end: ["end", "end date", "enddate", "end_date", "finish", "finish date", "finishdate", "finish_date", "early finish", "early_finish", "early_finish_date", "early_end_date", "planned finish", "planned_finish", "planned finish date", "plannedfinishdate", "target finish", "target_end_date", "due", "due date", "to", "dtend", "end time"],
    duration: ["duration", "days", "dur", "duration days", "working days", "duration_days", "length"],
    progress: ["progress", "progress %", "progress pct", "progress percent", "% progress", "percent complete", "% complete", "percent_complete", "percentcomplete", "physical percent complete", "phys_complete_pct", "complete", "completion", "completion %", "% done", "pct", "done %", "percent done"],
    milestone: ["milestone", "is milestone", "is_milestone", "milestone flag"],
    status: ["status", "state", "status_code", "status code"],
    phase: ["phase", "group", "category", "stage", "section", "summary level", "work package", "portfolio"],
    trade: ["trade", "discipline", "department", "trade type", "sector"],
    woId: ["wo", "wo id", "wo_id", "job", "job id", "job_id", "work order", "work order id", "workorder", "work order no", "job number", "job no"],
    assignee: ["assignee", "assigned to", "assigned_to", "owner", "resource", "resource names", "resources", "resource_names", "crew", "crew name", "crew_name", "contractor", "responsible", "who"],
    predecessors: ["predecessors", "predecessor", "pred", "preds", "predecessor ids", "predecessors (fs)", "depends on", "dependencies", "deps", "pre", "pred_task", "predecessor list"],
    constraint: ["constraint", "constraint type", "constraint_type", "cstr_type"],
    constraintDate: ["constraint date", "constraint_date", "cstr_date", "must start", "must finish"],
    notes: ["notes", "note", "comments", "comment", "remarks", "memo", "detail", "details"],
    externalId: ["external id", "external_id", "externalid", "uid", "source id", "source_id", "import id", "task_code", "task code"]
  };
  var schAliasLookup = (() => {
    const m = new Map();
    for (const [field, list] of Object.entries(SCH_FIELD_ALIASES)) for (const a of list) if (!m.has(a)) m.set(a, field);
    return m;
  })();
  var schHeaderField = (h) => {
    const key = String(h || "").trim().toLowerCase().replace(/[\s_\-]+/g, " ").replace(/[^a-z0-9 %/()]/g, "").trim();
    return schAliasLookup.get(key) || schAliasLookup.get(key.replace(/\s+/g, "_")) || "";
  };
  var SCH_CONSTRAINT_MAP = { "0": "", "1": "", "2": "MSO", "3": "MSO", "4": "SNET", "7": "FNLT", "asap": "", "alap": "", "must start on": "MSO", "start no earlier than": "SNET", "finish no later than": "FNLT", "mso": "MSO", "snet": "SNET", "fnlt": "FNLT" };
  var schParseCsv = (text) => {
    const warnings = [];
    const delim = schDelimiter(text);
    const grid = schCsvRows(text, delim);
    if (grid.length < 2) return schFinalizeParsed("csv", "CSV / delimited text", [], ["The text has no data rows. Add a header row and at least one task row."], { delimiter: delim === "\t" ? "Tab" : delim });
    let headerIdx = 0;
    for (let i = 0; i < Math.min(5, grid.length); i += 1) {
      const mapped = grid[i].map(schHeaderField).filter(Boolean).length;
      if (mapped >= 2) {
        headerIdx = i;
        break;
      }
    }
    const headers = grid[headerIdx].map((h) => String(h || "").trim());
    const fields = headers.map(schHeaderField);
    if (!fields.some((f) => f === "name")) {
      warnings.push("No name column was found. The first text column is used as the task name.");
      const guess = headers.findIndex((h) => h && !/date|start|end|finish|progress|%|duration|days/i.test(h));
      if (guess >= 0) fields[guess] = "name";
      else fields[0] = "name";
    }
    const unknown = headers.filter((h, i) => h && !fields[i]);
    if (unknown.length) warnings.push(`Columns not used: ${unknown.slice(0, 12).join(", ")}${unknown.length > 12 ? " and more" : ""}.`);
    const rows = [];
    for (let r = headerIdx + 1; r < grid.length; r += 1) {
      const line = grid[r];
      if (!line.some((c) => String(c || "").trim())) continue;
      if (/^\s*#/.test(String(line[0] || ""))) continue;
      const obj = {};
      fields.forEach((f, i) => {
        if (!f) return;
        const value = String(line[i] ?? "").trim();
        if (!value) return;
        if (f === "duration" && obj[f] !== undefined) return;
        obj[f] = value;
      });
      if (obj.constraint) obj.constraint = SCH_CONSTRAINT_MAP[String(obj.constraint).trim().toLowerCase()] || "";
      rows.push(obj);
    }
    return schFinalizeParsed("csv", "CSV / delimited text", rows, warnings, { delimiter: delim === "\t" ? "Tab" : delim, columns: headers.length });
  };
  var schParseJson = (text) => {
    const warnings = [];
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      return { ok: false, format: "json", formatLabel: "JSON", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: [`That is not valid JSON: ${err.message}`], warningCount: 1, meta: {} };
    }
    let list = null;
    let meta = {};
    let fmt = "json";
    if (Array.isArray(data)) list = data;
    else if (data && typeof data === "object") {
      if (Array.isArray(data.tasks)) list = data.tasks;
      else if (Array.isArray(data.activities)) list = data.activities;
      else if (Array.isArray(data.items)) list = data.items;
      else if (Array.isArray(data.rows)) list = data.rows;
      else if (data.data && Array.isArray(data.data.tasks)) list = data.data.tasks;
      if (data.format) meta.format = String(data.format);
      if (data.name || data.project) meta.project = String(data.name || data.project);
      if (String(data.format || "").toLowerCase().includes("tiger")) fmt = "tiger-json";
    }
    if (!list) return { ok: false, format: "json", formatLabel: "JSON", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: ["No task list was found. Use an array of tasks or an object with a tasks property."], warningCount: 1, meta };
    const rows = list.map((x) => {
      if (!x || typeof x !== "object") return {};
      const row = {};
      for (const [k, v] of Object.entries(x)) {
        const f = schHeaderField(k) || k;
        if (v === null || v === undefined) continue;
        row[f] = v;
      }
      return row;
    });
    return schFinalizeParsed(fmt, fmt === "tiger-json" ? "Tiger Striped schedule JSON" : "JSON schedule", rows, warnings, meta);
  };
  var schIcsUnfold = (text) => String(text || "").replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
  var schIcsUnescape = (v) => String(v || "").replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
  var schParseIcs = (text) => {
    const warnings = [];
    const lines = schIcsUnfold(text).split("\n");
    const events = [];
    let cur = null;
    for (const line of lines) {
      const t = line.trim();
      if (t === "BEGIN:VEVENT") {
        cur = {};
        continue;
      }
      if (t === "END:VEVENT") {
        if (cur) events.push(cur);
        cur = null;
        continue;
      }
      if (!cur) continue;
      const idx = t.indexOf(":");
      if (idx < 0) continue;
      const left = t.slice(0, idx);
      const value = t.slice(idx + 1);
      const name = left.split(";")[0].toUpperCase();
      const params = left.toUpperCase();
      const prev = cur[name];
      cur[name] = prev !== undefined && ["DESCRIPTION", "CATEGORIES"].includes(name) ? `${prev}\n${value}` : value;
      if (name === "DTSTART" || name === "DTEND") cur[`${name}_PARAM`] = params;
    }
    const rows = [];
    for (const ev of events) {
      const allDay = String(ev.DTSTART_PARAM || ev.DTEND_PARAM || "").includes("VALUE=DATE") && !String(ev.DTSTART_PARAM || "").includes("DATE-TIME");
      const parseIcsDate = (v, param) => {
        const raw = String(v || "").trim();
        if (!raw) return "";
        const dOnly = /^(\d{4})(\d{2})(\d{2})$/.exec(raw);
        if (dOnly) return `${dOnly[1]}-${dOnly[2]}-${dOnly[3]}`;
        const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(raw);
        if (m) {
          if (m[7] === "Z") return typeof isoDate === "function" ? isoDate(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || "00"}Z`) : `${m[1]}-${m[2]}-${m[3]}`;
          return `${m[1]}-${m[2]}-${m[3]}`;
        }
        return schInputDate(raw);
      };
      let start = parseIcsDate(ev.DTSTART, ev.DTSTART_PARAM);
      let end = parseIcsDate(ev.DTEND, ev.DTEND_PARAM);
      if (allDay && end && end > start) end = schAdd(end, -1);
      const x = (k) => ev[`X-TIGER-${k}`] ?? ev[`X-${k}`] ?? "";
      const milestone = /^(1|true|yes)$/i.test(String(x("MILESTONE") || "").trim()) || (allDay && ev.DTSTART === ev.DTEND);
      const statusRaw = String(ev.STATUS || "").toUpperCase();
      const progress = x("PROGRESS") || (/COMPLETED/.test(statusRaw) ? "100" : "0");
      const desc = schIcsUnescape(ev.DESCRIPTION || "");
      rows.push({
        id: x("ID") || ev.UID || "",
        externalId: ev.UID || "",
        name: schIcsUnescape(ev.SUMMARY || ""),
        start,
        end: milestone ? start : end || start,
        milestone: milestone ? "1" : "",
        status: x("STATUS") || (/CANCELLED/.test(statusRaw) ? "blocked" : /COMPLETED/.test(statusRaw) ? "done" : /TENTATIVE/.test(statusRaw) ? "planned" : ""),
        progress,
        phase: x("PHASE") || schIcsUnescape(String(ev.CATEGORIES || "").split(",")[0] || "").replace(/\\,/g, ","),
        trade: x("TRADE"),
        woId: x("JOB") || x("WO"),
        assignee: x("ASSIGNEE") || schIcsUnescape(ev.ORGANIZER || "").replace(/^MAILTO:/i, ""),
        predecessors: x("PREDECESSORS") || x("PREDS") || "",
        notes: desc,
        constraint: x("CONSTRAINT"),
        constraintDate: x("CONSTRAINTDATE")
      });
    }
    return schFinalizeParsed("ics", "iCalendar (.ics)", rows, warnings, { events: events.length });
  };
  var schParseXer = (text) => {
    const warnings = [];
    const tables = {};
    let cur = null;
    let fields = [];
    for (const rawLine of String(text || "").replace(/\r\n/g, "\n").split("\n")) {
      if (!rawLine.startsWith("%")) continue;
      const kind = rawLine[1];
      const rest = rawLine.slice(3);
      if (kind === "T") {
        cur = rest.trim();
        if (!tables[cur]) tables[cur] = [];
        fields = [];
      } else if (kind === "F" && cur === "TASK" || kind === "F" && cur === "TASKPRED") {
        fields = rest.split("\t").map((x) => x.trim());
        tables[`${cur}#fields`] = fields;
      } else if (kind === "R" && (cur === "TASK" || cur === "TASKPRED")) {
        const vals = rest.split("\t");
        const f = tables[`${cur}#fields`] || fields;
        const obj = {};
        f.forEach((name, i) => {
          obj[name] = vals[i] !== undefined ? vals[i] : "";
        });
        tables[cur].push(obj);
      }
    }
    const tasks = tables.TASK || [];
    const preds = tables.TASKPRED || [];
    if (!tasks.length) return { ok: false, format: "xer", formatLabel: "Primavera P6 XER", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: ["No TASK table was found in that XER file."], warningCount: 1, meta: {} };
    const codeMap = new Map();
    for (const t of tasks) codeMap.set(String(t.task_id || "").trim(), String(t.task_code || t.task_id || "").trim());
    const predsBy = new Map();
    const lagType = (v) => {
      const s2 = String(v || "PR_FS").toUpperCase();
      if (s2.includes("SS")) return "SS";
      if (s2.includes("FF")) return "FF";
      if (s2.includes("SF")) return "SF";
      return "FS";
    };
    let depCount = 0;
    for (const p of preds) {
      const succ = codeMap.get(String(p.task_id || "").trim());
      const pre = codeMap.get(String(p.pred_task_id || "").trim());
      if (!succ || !pre) continue;
      if (!predsBy.has(succ)) predsBy.set(succ, []);
      const hrs = Number(p.lag_hr_cnt) || 0;
      const lag = Math.round(hrs / 8 * 10) / 10;
      predsBy.get(succ).push({ id: pre, type: lagType(p.pred_type), lag: Number.isInteger(lag) ? lag : lag });
      depCount += 1;
    }
    const rows = tasks.map((t) => {
      const code = String(t.task_code || t.task_id || "").trim();
      const start = schInputDate(t.early_start_date || t.target_start_date || t.start_date || t.act_start_date || t.plan_start_date || "");
      const end = schInputDate(t.early_end_date || t.target_end_date || t.end_date || t.act_end_date || t.plan_end_date || "");
      const pctRaw = Number(String(t.phys_complete_pct ?? t.drvtmpl_pct_complete ?? "0").replace("%", ""));
      const statusRaw = String(t.status_code || "").toUpperCase();
      const isMilestone = /mile/i.test(String(t.task_type || "")) || /TT_Mile/i.test(String(t.task_type || ""));
      return {
        id: code,
        externalId: code,
        name: t.task_name || code,
        start,
        end,
        milestone: isMilestone ? "1" : "",
        progress: Number.isFinite(pctRaw) ? (pctRaw <= 1 && pctRaw > 0 && !String(t.phys_complete_pct || "").includes("%") && pctRaw === 1 ? 1 : pctRaw) : 0,
        status: /TK_COMPLETE/i.test(statusRaw) ? "done" : /TK_ACTIVE/i.test(statusRaw) ? "in_progress" : /TK_NOTSTART/i.test(statusRaw) ? "planned" : "",
        assignee: "",
        predecessors: predsBy.get(code) || [],
        notes: t.task_name || "",
        constraint: String(t.cstr_type || "").toUpperCase().includes("FNLT") ? "FNLT" : String(t.cstr_type || "").toUpperCase().includes("MSO") ? "MSO" : String(t.cstr_type || "").toUpperCase().includes("SNET") ? "SNET" : "",
        constraintDate: schInputDate(t.cstr_date || "")
      };
    });
    const meta = { tasks: tasks.length, dependencies: depCount, table: "TASK / TASKPRED" };
    return schFinalizeParsed("xer", "Primavera P6 XER", rows, warnings, meta);
  };
  var schXmlChild = (el, names) => {
    const kids = el && el.children ? Array.from(el.children) : [];
    for (const k of kids) {
      const ln = String(k.localName || k.nodeName || "").replace(/^.*:/, "");
      if (names.includes(ln)) return k.textContent.trim();
    }
    return "";
  };
  var schXmlAll = (root, name) => Array.from(root.getElementsByTagName("*")).filter((el) => String(el.localName || el.nodeName || "").replace(/^.*:/, "") === name);
  var schIsoDurToDays = (v) => {
    const m = String(v || "").match(/P(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?(?:([\d.]+)S)?)?/i);
    if (!m) return 0;
    const days = Number(m[1]) || 0;
    const hours = Number(m[2]) || 0;
    const mins = Number(m[3]) || 0;
    const total = days + hours / 8 + mins / 480;
    return total > 0 ? Math.max(1, Math.round(total)) : 0;
  };
  var schParseP6Xml = (doc, text) => {
    const warnings = [];
    const activities = schXmlAll(doc, "Activity");
    if (!activities.length) return { ok: false, format: "p6xml", formatLabel: "Primavera P6 XML", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: ["No Activity elements were found in that P6 XML file."], warningCount: 1, meta: {} };
    const objToCode = new Map();
    const rawById = new Map();
    for (const a of activities) {
      const aid = schXmlChild(a, ["ActivityId", "Id"]) || schXmlChild(a, ["ObjectId", "ActivityObjectId"]) || "";
      const oid = schXmlChild(a, ["ObjectId", "ActivityObjectId"]) || aid;
      rawById.set(aid, a);
      if (oid) objToCode.set(oid, aid);
    }
    const rels = schXmlAll(doc, "Relationship").concat(schXmlAll(doc, "PredecessorLink"));
    const predsBy = new Map();
    let depCount = 0;
    for (const r of rels) {
      const preObj = schXmlChild(r, ["PredecessorActivityObjectId", "PredecessorObjectId", "PredecessorActivityId", "PredecessorUID", "PredecessorUID"]) || "";
      const succObj = schXmlChild(r, ["SuccessorActivityObjectId", "SuccessorObjectId", "SuccessorActivityId", "SuccessorUID"]) || "";
      const pre = objToCode.get(preObj) || (rawById.has(preObj) ? preObj : "") || preObj;
      const succ = objToCode.get(succObj) || (rawById.has(succObj) ? succObj : "") || succObj;
      if (!pre || !succ) continue;
      const typeRaw = String(schXmlChild(r, ["Type", "RelationshipType"]) || "FS").trim().toLowerCase();
      let type = "FS";
      if (/finish.*finish|^ff$|^pr_ff$/.test(typeRaw)) type = "FF";
      else if (/start.*start|^ss$|^pr_ss$/.test(typeRaw)) type = "SS";
      else if (/start.*finish|^sf$|^pr_sf$/.test(typeRaw)) type = "SF";
      else if (/^1$/.test(typeRaw)) type = "FS";
      else if (/^0$/.test(typeRaw)) type = "FF";
      else if (/^2$/.test(typeRaw)) type = "SF";
      else if (/^3$/.test(typeRaw)) type = "SS";
      const lagRaw = schXmlChild(r, ["Lag", "LinkLag"]) || "";
      let lag = 0;
      if (/^P/i.test(lagRaw)) lag = Math.round(schIsoDurToDays(lagRaw));
      else if (lagRaw !== "") {
        const n4 = Number(lagRaw) || 0;
        lag = rels[0] && rels[0].localName === "PredecessorLink" ? Math.round(n4 / 4800) : Math.round(n4 / 8 * 10) / 10;
      }
      if (!predsBy.has(succ)) predsBy.set(succ, []);
      predsBy.get(succ).push({ id: pre, type, lag });
      depCount += 1;
    }
    const rows = [];
    for (const a of activities) {
      const aid = schXmlChild(a, ["ActivityId", "Id"]) || "";
      const name = schXmlChild(a, ["ActivityName", "Name", "ActivityName"]);
      const start = schInputDate(schXmlChild(a, ["PlannedStartDate", "StartDate", "EarlyStartDate", "ActualStartDate", "AnticipatedStartDate", "ScheduledStartDate"]));
      const end = schInputDate(schXmlChild(a, ["PlannedFinishDate", "FinishDate", "EarlyFinishDate", "ActualFinishDate", "AnticipatedFinishDate", "ScheduledFinishDate"]));
      const pctRaw = schXmlChild(a, ["PhysicalPercentComplete", "PercentComplete", "CompletePercent"]);
      let pct = Number(String(pctRaw || "0").replace("%", "")) || 0;
      if (!pctRaw && /complete/i.test(schXmlChild(a, ["Status", "StatusCode"]))) pct = 100;
      const statusRaw = schXmlChild(a, ["Status", "StatusCode", "StatusName"]);
      const isMilestone = /mile/i.test(String(schXmlChild(a, ["Type", "ActivityType"]) || "")) || (start && end && start === end);
      rows.push({
        id: aid,
        externalId: aid,
        name,
        start,
        end,
        milestone: isMilestone ? "1" : "",
        progress: pct,
        status: /complete/i.test(statusRaw) ? "done" : /active|in progress/i.test(statusRaw) ? "in_progress" : /not start|planned/i.test(statusRaw) ? "planned" : "",
        assignee: "",
        predecessors: predsBy.get(aid) || [],
        constraint: "",
        notes: ""
      });
      if (!start && !end) warnings.push(`Activity ${aid || "(no id)"} — ${name || "(no name)"} has no planned dates and was skipped.`);
    }
    return schFinalizeParsed("p6xml", "Primavera P6 XML", rows, warnings, { activities: activities.length, relationships: depCount });
  };
  var schParseMspXml = (doc) => {
    const warnings = [];
    const taskEls = schXmlAll(doc, "Task").filter((el) => !el.closest || true);
    if (!taskEls.length) return { ok: false, format: "mspxml", formatLabel: "Microsoft Project XML", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: ["No Task elements were found in that Microsoft Project XML file."], warningCount: 1, meta: {} };
    const uidToCode = new Map();
    const all = taskEls.map((el) => {
      const uid = schXmlChild(el, ["UID", "ID"]) || "";
      const name = schXmlChild(el, ["Name"]) || "";
      const idNum = schXmlChild(el, ["ID"]) || uid;
      const summary = /^1$/.test(schXmlChild(el, ["Summary"])) || /^1$/.test(schXmlChild(el, ["Summary"]).trim());
      const level = Number(schXmlChild(el, ["OutlineLevel"])) || 1;
      uidToCode.set(uid, `#${uid}`);
      return { el, uid, name, idNum, summary, level };
    });
    const real = all.filter((x) => !x.summary || /^0$/.test(schXmlChild(x.el, ["Summary"])) || !x.summary && x.name);
    const leaf = all.filter((x) => !/^1$/.test(schXmlChild(x.el, ["Summary"])));
    const use = leaf.length ? leaf : all;
    const phases = all.filter((x) => /^1$/.test(schXmlChild(x.el, ["Summary"])) && x.name && !/^0$/.test(x.uid));
    const codeOf = new Map();
    const used = new Set();
    use.forEach((x, idx) => {
      let code = `T-${idx + 1}`;
      while (used.has(code)) code += "b";
      used.add(code);
      codeOf.set(x.uid, code);
    });
    const rows = [];
    for (let i = 0; i < use.length; i += 1) {
      const x = use[i];
      const el = x.el;
      const startRaw = schXmlChild(el, ["Start", "ActualStart"]) || "";
      const finishRaw = schXmlChild(el, ["Finish", "ActualFinish"]) || "";
      const start = schXmlChild(el, ["ActualStart"]) ? schInputDate(schXmlChild(el, ["ActualStart"])) || schInputDate(startRaw) : schInputDate(startRaw);
      const end = schXmlChild(el, ["ActualFinish"]) ? schInputDate(schXmlChild(el, ["ActualFinish"])) || schInputDate(finishRaw) : schInputDate(finishRaw);
      const dur = schIsoDurToDays(schXmlChild(el, ["Duration"]));
      const pct = Number(schXmlChild(el, ["PercentComplete"]) || 0) || 0;
      const ms = /^1$/.test(schXmlChild(el, ["Milestone"])) || schXmlChild(el, ["Milestone"]).toLowerCase() === "true";
      const cTypeRaw = schXmlChild(el, ["ConstraintType"]);
      const cType = SCH_CONSTRAINT_MAP[String(cTypeRaw || "").trim().toLowerCase()] || "";
      const cDate = schInputDate(schXmlChild(el, ["ConstraintDate"]));
      const links = Array.from(el.children || []).filter((k) => /PredecessorLink$/i.test(String(k.localName || k.nodeName || "")));
      const preds = links.map((lk) => {
        const preUid = schXmlChild(lk, ["PredecessorUID"]) || "";
        const typeRaw = String(schXmlChild(lk, ["Type"]) || "1").trim();
        const type = typeRaw === "0" ? "FF" : typeRaw === "2" ? "SF" : typeRaw === "3" ? "SS" : "FS";
        const lagRaw = Number(schXmlChild(lk, ["LinkLag"]) || 0) || 0;
        const lag = Math.round(lagRaw / 4800);
        return { id: codeOf.get(preUid) || `#${preUid}`, type, lag };
      }).filter((p) => p.id);
      let phase = "";
      for (let j = i - 1; j >= 0; j -= 1) {
        const y = use[j];
        if (y.level < x.level) {
          const anc = phases.filter((p) => p.level === y.level && p.uid !== y.uid && all.indexOf(p) <= all.indexOf(x)).pop();
          phase = (anc || y).name || phase;
          if (anc && anc.name) {
            phase = anc.name;
            break;
          }
        }
      }
      if (!phase) {
        const before = all.filter((p) => all.indexOf(p) < all.indexOf(x) && /^1$/.test(schXmlChild(p.el, ["Summary"])) && p.level < x.level);
        if (before.length) phase = before[before.length - 1].name;
      }
      const row = {
        id: codeOf.get(x.uid) || x.idNum,
        externalId: x.uid,
        name: x.name,
        start,
        end,
        milestone: ms ? "1" : "",
        progress: pct,
        status: pct >= 100 ? "done" : pct > 0 ? "in_progress" : "planned",
        phase: phase.slice(0, 60),
        assignee: schXmlChild(el, ["Resource", "Assignee", "Owner", "Contact"]) || "",
        predecessors: preds,
        constraint: cType,
        constraintDate: cDate,
        notes: schXmlChild(el, ["Notes"]) || "",
        duration: dur || undefined
      };
      rows.push(row);
    }
    if (phases.length && leaf.length) warnings.push(`${phases.length} summary row${phases.length === 1 ? "" : "s"} were used as phases, not imported as bars.`);
    return schFinalizeParsed("mspxml", "Microsoft Project XML", rows, warnings, { tasks: taskEls.length, imported: rows.length });
  };
  var schParseText = (text, filename = "") => {
    const raw = String(text ?? "").replace(/^\uFEFF/, "").trim();
    if (!raw) return { ok: false, format: "", formatLabel: "Unknown", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: ["The file or text is empty."], warningCount: 1, meta: {} };
    const lower = raw.slice(0, 4000).toLowerCase();
    if (/^begin:vcalendar/.test(lower) || /begin:vevent/.test(lower)) return schParseIcs(raw);
    if (/^%t\b/i.test(raw) || /^ermhdr\t/i.test(raw) || /^%t\s+task\b/im.test(raw)) return schParseXer(raw);
    if (raw.startsWith("{") || raw.startsWith("[")) return schParseJson(raw);
    if (raw.startsWith("<")) {
      let doc;
      try {
        doc = new DOMParser().parseFromString(raw, "application/xml");
      } catch (err) {
        return { ok: false, format: "xml", formatLabel: "XML", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: [`The XML could not be read: ${err.message}`], warningCount: 1, meta: {} };
      }
      if (doc.getElementsByTagName("parsererror").length) return { ok: false, format: "xml", formatLabel: "XML", tasks: [], count: 0, dependencies: 0, skipped: 0, warnings: ["That XML file is damaged or incomplete."], warningCount: 1, meta: {} };
      const hasRel = /<(?:\.*:)?Relationship\b/i.test(raw);
      const hasActivity = /<(?:\.*:)?Activity\b/i.test(raw);
      const isMsp = /schemas\.microsoft\.com\/project/i.test(lower) || /<(?:\.*:)?Tasks\b/i.test(raw) && !hasRel;
      if (isMsp || !hasActivity && !/APIBusinessObjects/i.test(raw)) return schParseMspXml(doc);
      return schParseP6Xml(doc, raw);
    }
    const csv = schParseCsv(raw);
    if (filename) csv.meta.filename = filename;
    return csv;
  };
  /* ---------- exports ---------- */
  var schCsvCell = (v) => {
    const t = String(v ?? "");
    return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  var schCsvLine = (cells) => cells.map(schCsvCell).join(",");
  var schDepText = (t) => (t.predecessors || []).map((d) => `${d.id}:${d.type || "FS"}${Number(d.lag) ? `${Number(d.lag) > 0 ? "+" : ""}${d.lag}` : ""}`).join("; ");
  var schTaskToRow = (t) => [
    t.id,
    t.name,
    t.start,
    t.end,
    t.milestone ? 0 : schDur(t.start, t.end),
    Number(t.progress) || 0,
    t.milestone ? "Yes" : "No",
    t.status || "",
    t.phase || "",
    t.trade || "",
    t.woId || "",
    t.assignee || "",
    schDepText(t),
    t.constraint || "",
    t.constraintDate || "",
    t.notes || "",
    t.externalId || ""
  ];
  var SCH_CSV_HEADERS = ["ID", "Name", "Start", "End", "Duration", "Progress %", "Milestone", "Status", "Phase", "Trade", "Job", "Assignee", "Predecessors", "Constraint", "Constraint Date", "Notes", "External ID"];
  var schExportCsv = (tasks) => `\uFEFF${[schCsvLine(SCH_CSV_HEADERS), ...tasks.map((t) => schCsvLine(schTaskToRow(t)))].join("\r\n")}\r\n`;
  var schExportTemplate = () => `\uFEFF${[
    schCsvLine(SCH_CSV_HEADERS),
    schCsvLine(["T-1", "Site prep & materials", todayISO(), schAdd(todayISO(), 1), 2, 50, "No", "in_progress", "Pre-construction", "roofing", "WO-2501", "Alpine Roofing", "", "", "", "Dumpster and material drop", ""]),
    schCsvLine(["T-2", "Tear off & install shingles", schAdd(todayISO(), 2), schAdd(todayISO(), 5), 4, 0, "No", "planned", "Construction", "roofing", "WO-2501", "Alpine Roofing", "T-1:FS", "SNET", schAdd(todayISO(), 2), "", ""]),
    schCsvLine(["T-3", "Inspection sign-off", schAdd(todayISO(), 6), schAdd(todayISO(), 6), 0, 0, "Yes", "planned", "Closeout", "roofing", "WO-2501", "Alpine Roofing", "T-2:FS", "", "", "City or customer walk-through", ""])
  ].join("\r\n")}\r\n`;
  var schXmlEsc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
  var schExportMspXml = (tasks, name = "Tiger Striped Schedule") => {
    const ordered = schTopoOrder(tasks);
    const uidOf = new Map(ordered.map((t, i) => [t.id, i + 1]));
    const startAll = ordered.reduce((m, t) => !m || t.start < m ? t.start : m, "");
    const endAll = ordered.reduce((m, t) => !m || t.end > m ? t.end : m, "");
    const nowIso = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    const typeMap = { FS: 1, SS: 3, FF: 0, SF: 2 };
    const cMap = { "": 0, SNET: 4, MSO: 2, FNLT: 7 };
    const taskXml = ordered.map((t, i) => {
      const days = t.milestone ? 0 : schDur(t.start, t.end);
      const links = (t.predecessors || []).filter((d) => uidOf.has(d.id)).map((d) => `<PredecessorLink><PredecessorUID>${uidOf.get(d.id)}</PredecessorUID><Type>${typeMap[d.type || "FS"] ?? 1}</Type><CrossProject>0</CrossProject><LinkType>0</LinkType><LagFormat>7</LagFormat><LinkLag>${Math.round((Number(d.lag) || 0) * 4800)}</LinkLag></PredecessorLink>`).join("");
      return `<Task><UID>${i + 1}</UID><ID>${i + 1}</ID><Name>${schXmlEsc(t.name)}</Name><Type>1</Type><IsNull>0</IsNull><CreateDate>${nowIso}</CreateDate><WBS>${i + 1}</WBS><OutlineNumber>${i + 1}</OutlineNumber><OutlineLevel>1</OutlineLevel><Start>${t.start}T08:00:00</Start><Finish>${t.end}T17:00:00</Finish><Duration>PT${days * 8}H0M0S</Duration><DurationFormat>7</DurationFormat><Work>PT0H0M0S</Work><ResumeValid>0</ResumeValid><EffortDriven>0</EffortDriven><Recurring>0</Recurring><OverAllocated>0</OverAllocated><Estimated>0</Estimated><Milestone>${t.milestone ? 1 : 0}</Milestone><Summary>0</Summary><PercentComplete>${Number(t.progress) || 0}</PercentComplete><PercentWorkComplete>${Number(t.progress) || 0}</PercentWorkComplete><ConstraintType>${cMap[t.constraint || ""] ?? 0}</ConstraintType>${t.constraintDate ? `<ConstraintDate>${t.constraintDate}T08:00:00</ConstraintDate>` : ""}<CalendarUID>-1</CalendarUID><Notes>${schXmlEsc(t.notes || "")}</Notes><Critical>${schCriticalSet(tasks).has(t.id) ? 1 : 0}</Critical>${links}</Task>`;
    }).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Project xmlns="http://schemas.microsoft.com/project"><SaveVersion>14</SaveVersion><Name>${schXmlEsc(name)}</Name><Title>${schXmlEsc(name)}</Title><ScheduleFromStart>1</ScheduleFromStart><StartDate>${startAll || todayISO()}T08:00:00</StartDate><FinishDate>${endAll || todayISO()}T17:00:00</FinishDate><CalendarUID>1</CalendarUID><DefaultStartTime>08:00:00</DefaultStartTime><DefaultFinishTime>17:00:00</DefaultFinishTime><MinutesPerDay>480</MinutesPerDay><MinutesPerWeek>2400</MinutesPerWeek><DaysPerMonth>20</DaysPerMonth><Tasks>${taskXml}</Tasks></Project>\n`;
  };
  var schExportP6Xml = (tasks, name = "Tiger Striped Schedule") => {
    const ordered = schTopoOrder(tasks);
    const objOf = new Map(ordered.map((t, i) => [t.id, i + 1]));
    const acts = ordered.map((t, i) => `<Activity><ObjectId>${i + 1}</ObjectId><ActivityId>${schXmlEsc(t.id)}</ActivityId><Name>${schXmlEsc(t.name)}</Name><ActivityName>${schXmlEsc(t.name)}</ActivityName><PlannedStartDate>${t.start}T08:00:00</PlannedStartDate><PlannedFinishDate>${t.end}T17:00:00</PlannedFinishDate><PhysicalPercentComplete>${Number(t.progress) || 0}</PhysicalPercentComplete><Status>${schTaskStatus(t) === "done" ? "Completed" : schTaskStatus(t) === "in_progress" ? "In Progress" : "Not Started"}</Status><Type>${t.milestone ? "Start Milestone" : "Task Dependent"}</Type></Activity>`).join("");
    const rels = [];
    for (const t of ordered) {
      for (const d of t.predecessors || []) {
        if (!objOf.has(d.id)) continue;
        const type = { FS: "Finish to Start", SS: "Start to Start", FF: "Finish to Finish", SF: "Start to Finish" }[d.type || "FS"] || "Finish to Start";
        const lag = Number(d.lag) || 0;
        rels.push(`<Relationship><ObjectId>${rels.length + 1}</ObjectId><PredecessorActivityObjectId>${objOf.get(d.id)}</PredecessorActivityObjectId><SuccessorActivityObjectId>${objOf.get(t.id)}</SuccessorActivityObjectId><Type>${type}</Type><Lag>${lag >= 0 ? "PT" : "-PT"}${Math.abs(lag) * 8}H0M0S</Lag></Relationship>`);
      }
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<APIBusinessObjects xmlns="http://xmlns.oracle.com/Primavera/P6/V19.12/API" ObjectId="1"><Project><ObjectId>1</ObjectId><Id>TS-SCHEDULE</Id><Name>${schXmlEsc(name)}</Name></Project>${acts}${rels.join("")}</APIBusinessObjects>\n`;
  };
  var schExportJson = (tasks, name = "Tiger Striped Schedule") => JSON.stringify({ format: "tiger-schedule", version: 1, name, exportedAt: new Date().toISOString(), tasks }, null, 2);
  var schIcsEsc = (v) => String(v ?? "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;").slice(0, 700);
  var schExportIcs = (tasks, name = "Tiger Striped Schedule") => {
    const stamp2 = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const comp = (iso) => String(iso).replace(/-/g, "");
    const events = tasks.map((t) => {
      const st = schTaskStatus(t);
      const desc = [
        t.phase ? `Phase: ${t.phase}` : "",
        t.trade ? `Trade: ${t.trade}` : "",
        t.woId ? `Job: ${t.woId}` : "",
        t.assignee ? `Assigned to: ${t.assignee}` : "",
        `Progress: ${Number(t.progress) || 0}%`,
        t.notes || ""
      ].filter(Boolean).join("\n");
      const endExclusive = t.milestone ? t.start : schAdd(t.end, 1);
      return [
        "BEGIN:VEVENT",
        `UID:${schIcsEsc(t.importKey || t.id)}@tigerstriped.ca`,
        `DTSTAMP:${stamp2}`,
        `DTSTART;VALUE=DATE:${comp(t.start)}`,
        `DTEND;VALUE=DATE:${comp(endExclusive)}`,
        `SUMMARY:${schIcsEsc(t.name)}`,
        `DESCRIPTION:${schIcsEsc(desc)}`,
        t.phase ? `CATEGORIES:${schIcsEsc(t.phase)}` : "",
        `STATUS:${st === "done" ? "COMPLETED" : st === "blocked" ? "CANCELLED" : "CONFIRMED"}`,
        `X-TIGER-ID:${schIcsEsc(t.id)}`,
        `X-TIGER-STATUS:${schIcsEsc(st)}`,
        `X-TIGER-PROGRESS:${Number(t.progress) || 0}`,
        `X-TIGER-MILESTONE:${t.milestone ? "1" : "0"}`,
        t.phase ? `X-TIGER-PHASE:${schIcsEsc(t.phase)}` : "",
        t.trade ? `X-TIGER-TRADE:${schIcsEsc(t.trade)}` : "",
        t.woId ? `X-TIGER-JOB:${schIcsEsc(t.woId)}` : "",
        t.assignee ? `X-TIGER-ASSIGNEE:${schIcsEsc(t.assignee)}` : "",
        t.predecessors.length ? `X-TIGER-PREDECESSORS:${schIcsEsc(schDepText(t))}` : "",
        t.constraint ? `X-TIGER-CONSTRAINT:${schIcsEsc(t.constraint)}` : "",
        t.constraintDate ? `X-TIGER-CONSTRAINTDATE:${schIcsEsc(t.constraintDate)}` : "",
        "END:VEVENT"
      ].filter(Boolean).join("\r\n");
    }).join("\r\n");
    return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Tiger Striped//Schedule//EN\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:${schIcsEsc(name)}\r\n${events}\r\nEND:VCALENDAR\r\n`;
  };
  /* ---------- screen state ---------- */
  var schUI = {
    zoom: "week",
    job: "",
    trade: "",
    assignee: "",
    status: "",
    from: "",
    to: "",
    q: "",
    critical: false,
    laStart: "",
    laWeeks: 2,
    laJob: "",
    laTrade: "",
    laRiskOnly: false,
    pendingImport: null,
    importText: "",
    importFileName: ""
  };
  var schGanttMeta = { start: todayISO(), days: 14, px: 18, left: 160, rowH: 44, rows: [] };
  var schRerender = () => {
    const active = document.activeElement;
    const keepId = active && active.id ? active.id : "";
    const selStart = active && active.selectionStart != null ? active.selectionStart : null;
    if (typeof render === "function") render();
    if (keepId) {
      const next = document.getElementById(keepId);
      if (next) {
        try {
          next.focus({ preventScroll: true });
          if (selStart != null && next.setSelectionRange) next.setSelectionRange(selStart, selStart);
        } catch (err) {
        }
      }
    }
  };
  var schTabs = (active) => `<div class="tabs sch-tabs" role="tablist" aria-label="Schedule tools">
    <a href="#/schedule" class="${active === "gantt" ? "active" : ""}" ${active === "gantt" ? 'aria-current="page"' : ""}>${icon("chart")}Gantt chart</a>
    <a href="#/schedule/lookahead" class="${active === "lookahead" ? "active" : ""}" ${active === "lookahead" ? 'aria-current="page"' : ""}>${icon("calendar")}Lookahead</a>
    <a href="#/schedule/import" class="${active === "import" ? "active" : ""}" ${active === "import" ? 'aria-current="page"' : ""}>${icon("download")}Import &amp; export</a>
  </div>`;
  var schMetric = (label, value, sub, tone = "") => `<div class="card sch-metric">
    <div class="tiny dim sch-metric-k">${esc(label)}</div>
    <div class="sch-metric-v num">${value}</div>
    <div class="small muted mt4">${sub}</div>
    ${tone ? `<div class="mt8">${badge(tone.text, tone.kind || "muted")}</div>` : ""}
  </div>`;
  var schSelectOpts = (list, current, blank) => ["", ...list].map((v) => `<option value="${esc(v)}" ${String(v) === String(current || "") ? "selected" : ""}>${esc(v === "" ? blank : v)}</option>`).join("");
  var schFiltered = (tasks) => {
    const q = String(schUI.q || "").trim().toLowerCase();
    return (tasks || []).filter((t) => {
      const st = schTaskStatus(t);
      if (schUI.job && String(t.woId || "") !== schUI.job) return false;
      if (schUI.trade && String(t.trade || "") !== schUI.trade) return false;
      if (schUI.assignee && String(t.assignee || "") !== schUI.assignee) return false;
      if (schUI.status) {
        if (schUI.status === "overdue") {
          if (!schIsOverdue(t)) return false;
        } else if (st !== schUI.status) return false;
      }
      if (schUI.from && t.end < schUI.from) return false;
      if (schUI.to && t.start > schUI.to) return false;
      if (q) {
        const hay = [t.name, t.id, t.phase, t.trade, t.assignee, t.woId, t.notes, t.externalId].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => String(a.start).localeCompare(String(b.start)) || String(a.end).localeCompare(String(b.end)) || String(a.name).localeCompare(String(b.name)));
  };
  var schTradeName = (id) => {
    if (!id) return "";
    try {
      return typeof tradeLabel === "function" ? tradeLabel(id) : id;
    } catch (err) {
      return id;
    }
  };
  var schGanttRange = (tasks) => {
    const today = todayISO();
    const starts = tasks.map((t) => t.start).filter((d) => SCH_ISO.test(d || ""));
    const ends = tasks.map((t) => t.end).filter((d) => SCH_ISO.test(d || ""));
    const zoom = schUI.zoom;
    if (!starts.length) {
      if (zoom === "day") return { start: schAdd(today, -2), end: schAdd(today, 11), px: 38 };
      if (zoom === "month") return { start: schMonthStart(schAdd(schMonthStart(today), -31)), end: schMonthEnd(schAdd(schMonthEnd(today), 32)), px: 8 };
      return { start: schAdd(schWeekStart(today), -7), end: schAdd(schWeekStart(today), 27), px: 20 };
    }
    let min = starts.reduce((a, b) => (a < b ? a : b), starts[0]);
    let max = ends.reduce((a, b) => (a > b ? a : b), ends[0]);
    if (min > today) min = today;
    if (max < today) max = today;
    if (zoom === "day") return { start: schAdd(min, -2), end: schAdd(max, 4), px: 38 };
    if (zoom === "month") {
      const start = schMonthStart(schAdd(schMonthStart(min), -1));
      const end = schMonthEnd(schAdd(schMonthEnd(max), 32));
      return { start, end, px: 8 };
    }
    return { start: schAdd(schWeekStart(min), -7), end: schAdd(schWeekStart(max), 20), px: 20 };
  };
  var schGanttHtml = (tasks, critical) => {
    const risksBy = new Map();
    for (const r of schAllRisks(tasks)) {
      if (!risksBy.has(r.taskId)) risksBy.set(r.taskId, []);
      risksBy.get(r.taskId).push(r);
    }
    const visible = schFiltered(tasks);
    const range = schGanttRange(visible);
    let days = Math.max(1, schDiff(range.start, range.end) + 1);
    if (days > 730) {
      days = 730;
      range.end = schAdd(range.start, days - 1);
    }
    const px = range.px;
    const timelineW = days * px;
    const leftW = typeof window !== "undefined" && window.innerWidth <= 640 ? 160 : 290;
    const rowH = 44;
    const today = todayISO();
    schGanttMeta = { start: range.start, days, px, left: leftW, rowH, rows: visible.map((t) => t.id) };
    const months = [];
    for (let i = 0; i < days; i += 1) {
      const d = schAdd(range.start, i);
      const ym = d.slice(0, 7);
      const last = months[months.length - 1];
      if (last && last.ym === ym) last.span += 1;
      else months.push({ ym, span: 1, label: `${["January","February","March","April","May","June","July","August","September","October","November","December"][Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}` });
    }
    const monthRow = `<div class="sch-head-row sch-head-months"><div class="sch-head-left" style="width:${leftW}px;min-width:${leftW}px">Task</div><div class="sch-head-tl" style="width:${timelineW}px">${months.map((m) => `<div class="sch-month" style="width:${m.span * px}px">${m.span * px > 46 ? esc(m.label) : ""}</div>`).join("")}</div></div>`;
    let ticks = "";
    if (schUI.zoom === "day") {
      ticks = Array.from({ length: days }, (_, i) => {
        const d = schAdd(range.start, i);
        const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
        const weekend = wd === 0 || wd === 6;
        return `<div class="sch-tick${weekend ? " weekend" : ""}${d === today ? " today" : ""}" style="width:${px}px"><span>${["S", "M", "T", "W", "T", "F", "S"][wd]}</span><b>${Number(d.slice(8, 10))}</b></div>`;
      }).join("");
    } else {
      const step = 7;
      for (let i = 0; i < days; i += step) {
        const d = schAdd(range.start, i);
        const w = Math.min(step, days - i) * px;
        ticks += `<div class="sch-tick week${d <= today && today < schAdd(d, step) ? " today" : ""}" style="width:${w}px"><span>Week</span><b>${schDateLabel(d)}</b></div>`;
      }
    }
    const rows = [];
    let arrows = "";
    const indexOf = new Map(visible.map((t, i) => [t.id, i]));
    const crit = schUI.critical ? critical : new Set();
    visible.forEach((t, i) => {
      const st = schTaskStatus(t);
      const overdue = schIsOverdue(t, today);
      const risks = risksBy.get(t.id) || [];
      const startDiff = schDiff(range.start, t.start);
      const endDiff = schDiff(range.start, t.end);
      const inRange = endDiff >= 0 && startDiff < days;
      const x = Math.max(0, startDiff) * px;
      const rawW = t.milestone ? 0 : (Math.min(endDiff, days - 1) - Math.max(startDiff, 0) + 1) * px;
      const barW = t.milestone ? 0 : Math.max(px * 0.6, rawW - 2);
      const color = SCH_STATUS[st].color;
      const criticalCls = crit.has(t.id) ? " critical" : "";
      const metaBits = [t.phase, t.trade ? schTradeName(t.trade) : "", t.woId, t.assignee].filter(Boolean);
      const rowLeft = `<div class="sch-row-left${overdue ? " overdue" : ""}" style="width:${leftW}px;min-width:${leftW}px">
        <span class="sch-dot" style="background:${color}"></span>
        <div class="sch-row-text">
          <button type="button" class="sch-row-name" data-action="schedule-task-edit" data-id="${esc(t.id)}" title="Edit ${esc(t.name)}">${esc(t.name)}</button>
          <div class="sch-row-meta">${esc(t.id)}${metaBits.length ? ` \xB7 ${esc(metaBits.join(" \xB7 "))}` : ""}${t.milestone ? " \xB7 Milestone" : ` \xB7 ${schDur(t.start, t.end)}d`}</div>
        </div>
        ${risks.length ? `<span class="sch-risk-n" title="${esc(risks.map((r) => r.label).join(" | "))}">${risks.length}</span>` : ""}
      </div>`;
      let bar = "";
      if (inRange) {
        if (t.milestone) {
          bar = `<div class="sch-ms ${st}${criticalCls}${overdue ? " overdue" : ""}" data-sch-bar="${esc(t.id)}" style="left:${x + px / 2 - 9}px" title="${esc(`${t.name} \xB7 ${schDateLabel(t.start, true)} \xB7 milestone`)}" role="button" tabindex="0">\u25C6</div>`;
        } else {
          bar = `<div class="sch-bar ${st}${criticalCls}${overdue ? " overdue" : ""}" data-sch-bar="${esc(t.id)}" style="left:${x + 1}px;width:${barW}px;--sch-bar-color:${color}" title="${esc(`${t.name} \xB7 ${schDateLabel(t.start)} \u2013 ${schDateLabel(t.end)} \xB7 ${Number(t.progress) || 0}%`)}" role="button" tabindex="0">
            <span class="sch-bar-prog" style="width:${clamp(Number(t.progress) || 0, 0, 100)}%"></span>
            <span class="sch-bar-label">${barW > 54 ? esc(t.name) : ""}</span>
            <span class="sch-resize" data-sch-resize="${esc(t.id)}" title="Drag edge to change the end date"></span>
          </div>`;
        }
      }
      const track = `<div class="sch-track" style="width:${timelineW}px;height:${rowH}px;background-size:${px}px 100%">${bar}</div>`;
      rows.push(`<div class="sch-gantt-row" data-sch-row="${esc(t.id)}" style="height:${rowH}px">${rowLeft}${track}</div>`);
      for (const d of t.predecessors || []) {
        const pi = indexOf.get(d.id);
        if (pi == null) continue;
        const p = visible[pi];
        const type = d.type || "FS";
        const x1 = type === "SS" || type === "SF" ? schDiff(range.start, p.start) * px + px / 2 : (schDiff(range.start, p.end) + 1) * px;
        const x2 = type === "FF" || type === "SF" ? (schDiff(range.start, t.end) + 1) * px : schDiff(range.start, t.start) * px;
        const y1 = pi * rowH + rowH / 2;
        const y2 = i * rowH + rowH / 2;
        if (![x1, x2, y1, y2].every(Number.isFinite)) continue;
        const dx = Math.max(24, Math.min(70, Math.abs(x2 - x1) * 0.5 + 16));
        const cls = crit.has(t.id) && crit.has(p.id) ? " critical" : "";
        arrows += `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}" class="sch-arrow${cls}" marker-end="url(#${cls ? "sch-arrowhead-crit" : "sch-arrowhead"})"${String(d.type || "") === "FS" ? "" : " data-dep=\"" + esc(d.type) + "\""}/>`;
      }
    });
    const todayX = schDiff(range.start, today) * px + px / 2;
    const todayLine = todayX >= 0 && todayX <= timelineW ? `<div class="sch-today-line" style="left:${todayX}px;height:${visible.length * rowH}px"><span>Today</span></div>` : "";
    const weekendShade = days <= 190 ? Array.from({ length: days }, (_, i) => {
      const d = schAdd(range.start, i);
      const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
      return wd === 0 || wd === 6 ? `<div class="sch-shade" style="left:${i * px}px;width:${px}px"></div>` : "";
    }).join("") : "";
    const body = visible.length ? `<div class="sch-gantt-body" style="position:relative;width:${leftW + timelineW}px">
      <div class="sch-gantt-rows">${rows.join("")}</div>
      <div class="sch-gantt-tl" style="position:absolute;left:${leftW}px;top:0;width:${timelineW}px;height:${visible.length * rowH}px;pointer-events:none;overflow:hidden">${weekendShade}${todayLine}</div>
      <svg class="sch-arrows" width="${timelineW}" height="${visible.length * rowH}" viewBox="0 0 ${timelineW} ${visible.length * rowH}" style="position:absolute;left:${leftW}px;top:0;pointer-events:none;overflow:visible" aria-hidden="true">
        <defs>
          <marker id="sch-arrowhead" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#b9c4cc"/></marker>
          <marker id="sch-arrowhead-crit" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#fb7185"/></marker>
        </defs>
        ${arrows}
      </svg>
    </div>` : `<div class="sch-empty-gantt">${emptyState(tasks.length ? "No tasks match these filters" : "No schedule tasks yet", tasks.length ? "Clear a filter or widen the date range to see the bars." : "Add a task, build a plan from your open jobs, or import a schedule file.")}</div>`;
    return `<div class="sch-gantt-scroll" id="sch-gantt-scroll">
      <div class="sch-gantt-inner" style="width:${leftW + timelineW}px">
        <div class="sch-gantt-head" style="width:${leftW + timelineW}px">
          ${monthRow}
          <div class="sch-head-row sch-head-ticks"><div class="sch-head-left" style="width:${leftW}px;min-width:${leftW}px"><span class="tiny dim">${visible.length} of ${tasks.length} task${tasks.length === 1 ? "" : "s"}</span></div><div class="sch-head-tl" style="width:${timelineW}px">${ticks}</div></div>
        </div>
        ${body}
      </div>
    </div>`;
  };
  function scheduleGanttPage() {
    const sch = schStore();
    const tasks = sch.tasks;
    const today = todayISO();
    const risks = schAllRisks(tasks, today);
    const critical = schCriticalSet(tasks);
    const visible = schFiltered(tasks);
    const jobs = [...new Set(tasks.map((t) => t.woId).filter(Boolean))].sort();
    const trades = [...new Set(tasks.map((t) => t.trade).filter(Boolean))].sort();
    const assignees = [...new Set(tasks.map((t) => t.assignee).filter(Boolean))].sort();
    const done = tasks.filter((t) => schTaskStatus(t) === "done").length;
    const active = tasks.filter((t) => schTaskStatus(t) === "in_progress").length;
    const blocked = tasks.filter((t) => schTaskStatus(t) === "blocked").length;
    const overdue = tasks.filter((t) => schIsOverdue(t, today)).length;
    const atRisk = new Set(risks.map((r) => r.taskId)).size;
    const dates = tasks.flatMap((t) => [t.start, t.end]).filter((d) => SCH_ISO.test(d || ""));
    const minD = dates.length ? dates.reduce((a, b) => (a < b ? a : b)) : "";
    const maxD = dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : "";
    const activeFilters = [schUI.job, schUI.trade, schUI.assignee, schUI.status, schUI.from, schUI.to, schUI.q].filter(Boolean).length;
    return `<div class="page-head">
      <div><h1>${icon("calendar")}Schedule &amp; Gantt</h1><p class="muted">Plan every job and trade on one timeline. Drag bars to move dates, drag the right edge to change duration, and let the built-in checks catch clashes before the crew is on site. The schedule lives in your Tiger Striped workspace \u2014 no outside schedule service.</p></div>
      <div class="actions">${schCanEdit() ? `<a class="btn ghost sm" href="#/dispatch">${icon("pin")}Dispatch board</a>` : ""}${schCanEdit() ? `<button class="btn primary sm" type="button" data-action="schedule-task-new">${icon("plus")}Add task</button><button class="btn ghost sm" type="button" data-action="schedule-generate-jobs">${icon("hammer")}Build from jobs</button><button class="btn ghost sm" type="button" data-action="schedule-auto">${icon("spark")}Auto-schedule</button>` : badge("View only", "muted")}</div>
    </div>
    ${schTabs("gantt")}
    <div class="grid g4 mt18">
      ${schMetric("Tasks on the schedule", numFmt(tasks.length), tasks.length ? `${done} done \xB7 ${active} in progress \xB7 ${blocked} blocked` : "Nothing planned yet", tasks.length ? { text: `${done} of ${tasks.length} complete`, kind: blocked ? "bad" : "ok" } : null)}
      ${schMetric("At risk", numFmt(atRisk), risks.length ? `${risks.length} check${risks.length === 1 ? "" : "s"} raised` : "No clashes or missing owners", atRisk ? { text: "Review before dispatching", kind: "warn" } : { text: "Looks clear", kind: "ok" })}
      ${schMetric("Overdue", numFmt(overdue), overdue ? "Open tasks past their end date" : "Nothing past its end date", overdue ? { text: "Catch up or reschedule", kind: "bad" } : { text: "On time", kind: "ok" })}
      ${schMetric("Critical path", numFmt(critical.size), critical.size ? "Tasks with zero slack" : "Add linked tasks to see the path", critical.size ? { text: "Watch these first", kind: "warn" } : null)}
    </div>
    <div class="card mt18 sch-toolbar-card">
      <div class="between wrap gap10">
        <div class="flex gap6 wrap">
          <span class="tiny dim sch-tool-label">Zoom</span>
          <div class="pill-row">
            ${["day", "week", "month"].map((z) => `<button type="button" class="sch-chip${schUI.zoom === z ? " active" : ""}" data-action="schedule-zoom" data-id="${z}" aria-pressed="${schUI.zoom === z}">${z === "day" ? "Day" : z === "week" ? "Week" : "Month"}</button>`).join("")}
          </div>
          <span class="sch-sep"></span>
          <button type="button" class="sch-chip${schUI.critical ? " active" : ""}" data-action="schedule-toggle-critical" aria-pressed="${schUI.critical}">${icon("activity")}Critical path</button>
        </div>
        <div class="flex gap6 wrap">
          <button type="button" class="btn ghost xs" data-action="schedule-export" data-id="csv">${icon("download")}CSV</button>
          <button type="button" class="btn ghost xs" data-action="schedule-export" data-id="msp">${icon("download")}MS Project XML</button>
          <a class="btn ghost xs" href="#/schedule/import">${icon("file")}Import &amp; export</a>
        </div>
      </div>
      <div class="sch-filters mt14">
        <label class="field"><span>Job / work order</span><select id="sch-filter-job">${schSelectOpts(jobs, schUI.job, "All jobs")}</select></label>
        <label class="field"><span>Trade</span><select id="sch-filter-trade">${schSelectOpts(trades, schUI.trade, "All trades")}</select></label>
        <label class="field"><span>Assignee</span><select id="sch-filter-assignee">${schSelectOpts(assignees, schUI.assignee, "Everyone")}</select></label>
        <label class="field"><span>Status</span><select id="sch-filter-status">
          <option value="" ${schUI.status === "" ? "selected" : ""}>All statuses</option>
          <option value="planned" ${schUI.status === "planned" ? "selected" : ""}>Planned</option>
          <option value="in_progress" ${schUI.status === "in_progress" ? "selected" : ""}>In progress</option>
          <option value="blocked" ${schUI.status === "blocked" ? "selected" : ""}>Blocked</option>
          <option value="done" ${schUI.status === "done" ? "selected" : ""}>Done</option>
          <option value="overdue" ${schUI.status === "overdue" ? "selected" : ""}>Overdue only</option>
        </select></label>
        <label class="field"><span>From</span><input id="sch-filter-from" type="date" value="${esc(schUI.from)}"></label>
        <label class="field"><span>To</span><input id="sch-filter-to" type="date" value="${esc(schUI.to)}"></label>
        <label class="field sch-filter-q"><span>Search</span><input id="sch-filter-q" type="search" value="${esc(schUI.q)}" placeholder="Task, crew, job, note\u2026"></label>
        ${activeFilters ? `<button type="button" class="btn ghost sm" data-action="schedule-clear-filters">${icon("x")}Clear filters</button>` : ""}
      </div>
    </div>
    <div class="card mt14 sch-gantt-card">
      <div class="between wrap gap10 mb10">
        <div class="flex gap10 wrap sch-legend">
          ${Object.entries(SCH_STATUS).map(([k, v]) => `<span class="sch-legend-item"><i style="background:${v.color}"></i>${v.label}</span>`).join("")}
          <span class="sch-legend-item"><i class="ms"></i>Milestone</span>
          <span class="sch-legend-item"><i class="crit"></i>Critical</span>
        </div>
        <div class="tiny dim">${tasks.length ? `Visible window ${esc(schDateLabel(minD))} \u2013 ${esc(schDateLabel(maxD))}${minD ? `, ${minD.slice(0, 4)}` : ""} \xB7 drag a bar to move \xB7 drag its right edge to resize` : ""}</div>
      </div>
      ${schGanttHtml(tasks, critical)}
    </div>`;
  }
  var schLookaheadCtx = () => {
    const sch = schStore();
    const tasks = sch.tasks;
    const weeks = [1, 2, 3, 6].includes(Number(schUI.laWeeks)) ? Number(schUI.laWeeks) : 2;
    const start = SCH_ISO.test(schUI.laStart || "") ? schUI.laStart : schWeekStart(todayISO());
    const end = schAdd(start, weeks * 7 - 1);
    const risksAll = schAllRisks(tasks, todayISO());
    const riskBy = new Map();
    for (const r of risksAll) {
      if (!riskBy.has(r.taskId)) riskBy.set(r.taskId, []);
      riskBy.get(r.taskId).push(r);
    }
    const matches = (t) => {
      if (schUI.laJob && String(t.woId || "") !== schUI.laJob) return false;
      if (schUI.laTrade && String(t.trade || "") !== schUI.laTrade) return false;
      if (schUI.laRiskOnly && !(riskBy.get(t.id) || []).length) return false;
      return true;
    };
    const overdue = tasks.filter((t) => schIsOverdue(t) && matches(t)).sort((a, b) => String(a.end).localeCompare(String(b.end)));
    const horizon = tasks.filter((t) => matches(t) && t.end >= start && t.start <= end).sort((a, b) => String(a.start).localeCompare(String(b.start)) || String(a.end).localeCompare(String(b.end)));
    const weekRows = Array.from({ length: weeks }, (_, i) => {
      const wStart = schAdd(start, i * 7);
      const wEnd = schAdd(wStart, 6);
      const rows = horizon.filter((t) => t.start <= wEnd && t.end >= wStart);
      return { index: i + 1, start: wStart, end: wEnd, rows };
    });
    return { tasks, weeks, start, end, risksAll, riskBy, overdue, horizon, weekRows };
  };
  var schRiskChips = (list, max = 3) => (list || []).slice(0, max).map((r) => `<span class="sch-risk-chip ${r.tone || "warn"}" title="${esc(r.label)}">${esc(r.label)}</span>`).join("") + ((list || []).length > max ? `<span class="sch-risk-chip muted">+${list.length - max} more</span>` : "");
  var schLookaheadCard = (t, wStart, wEnd, riskBy) => {
    const st = schTaskStatus(t);
    const risks = riskBy.get(t.id) || [];
    const starts = t.start >= wStart && t.start <= wEnd;
    const ends = t.end >= wStart && t.end <= wEnd;
    const span = starts && ends ? "This week" : starts ? "Starts this week" : ends ? "Ends this week" : "Continues";
    const p = clamp(Number(t.progress) || 0, 0, 100);
    return `<div class="sch-la-card ${st}${risks.length ? " has-risk" : ""}">
      <div class="sch-la-top">
        <button type="button" class="sch-la-name" data-action="schedule-task-edit" data-id="${esc(t.id)}">${t.milestone ? "\u25C6 " : ""}${esc(t.name)}</button>
        <span class="badge ${SCH_STATUS[st].tone}">${SCH_STATUS[st].label}</span>
      </div>
      <div class="sch-la-meta">
        <span>${icon("calendar")}${esc(schDateLabel(t.start))} \u2013 ${esc(schDateLabel(t.end))}</span>
        ${t.assignee ? `<span>${icon("users")}${esc(t.assignee)}</span>` : `<span class="sch-none">${icon("users")}Unassigned</span>`}
        ${t.woId ? `<span>${icon("hammer")}${esc(t.woId)}</span>` : ""}
        ${t.trade ? `<span>${esc(schTradeName(t.trade))}</span>` : ""}
        <span class="sch-la-span">${esc(span)}</span>
      </div>
      <div class="sch-la-progress"><div class="bar"><span style="width:${p}%"></span></div><span class="tiny dim num">${p}%</span></div>
      ${risks.length ? `<div class="sch-risk-chips">${schRiskChips(risks)}</div>` : ""}
    </div>`;
  };
  var schLookaheadCsv = (ctx) => {
    const headers = ["Bucket", "Task ID", "Task", "Start", "End", "Duration (days)", "Progress %", "Status", "Phase", "Trade", "Job", "Assignee", "Predecessors", "Risks", "Notes"];
    const rows = [];
    const line = (bucket, t) => rows.push(schCsvLine([
      bucket, t.id, t.name, t.start, t.end, t.milestone ? 0 : schDur(t.start, t.end), Number(t.progress) || 0,
      SCH_STATUS[schTaskStatus(t)].label, t.phase || "", t.trade ? schTradeName(t.trade) : "", t.woId || "", t.assignee || "",
      schDepText(t), (ctx.riskBy.get(t.id) || []).map((r) => r.label).join(" | "), t.notes || ""
    ]));
    for (const t of ctx.overdue) line("Overdue carry-over", t);
    for (const w of ctx.weekRows) for (const t of w.rows) line(`Week ${w.index}: ${w.start} to ${w.end}`, t);
    return `\uFEFF${[schCsvLine(headers), ...rows].join("\r\n")}\r\n`;
  };
  function scheduleLookaheadPage() {
    const sch = schStore();
    const ctx = schLookaheadCtx();
    const jobs = [...new Set(ctx.tasks.map((t) => t.woId).filter(Boolean))].sort();
    const trades = [...new Set(ctx.tasks.map((t) => t.trade).filter(Boolean))].sort();
    const horizonRiskIds = new Set(ctx.horizon.filter((t) => (ctx.riskBy.get(t.id) || []).length).map((t) => t.id));
    const unassigned = ctx.horizon.filter((t) => !t.milestone && !t.assignee).length;
    const topRisks = ctx.risksAll.filter((r) => ctx.horizon.some((t) => t.id === r.taskId) || ctx.overdue.some((t) => t.id === r.taskId));
    const riskByKind = {};
    for (const r of topRisks) riskByKind[r.kind] = (riskByKind[r.kind] || 0) + 1;
    return `<div class="page-head">
      <div><h1>${icon("calendar")}Lookahead planning</h1><p class="muted">Roll the next one, two, three or six weeks forward from any date. Every task that touches a week is shown with its crew, job and the checks that need a phone call now. Overdue work carries over at the top so nothing slips through.</p></div>
      <div class="actions"><button class="btn primary sm" type="button" data-action="schedule-la-export">${icon("download")}Export lookahead CSV</button><button class="btn ghost sm" type="button" data-action="schedule-la-print">${icon("file")}Print</button><a class="btn ghost sm" href="#/schedule">${icon("chart")}Back to Gantt</a></div>
    </div>
    ${schTabs("lookahead")}
    <div class="card mt18">
      <div class="sch-la-controls">
        <label class="field"><span>Start date</span><input id="sch-la-start" type="date" value="${esc(ctx.start)}"></label>
        <label class="field"><span>Horizon</span><select id="sch-la-weeks">${[1, 2, 3, 6].map((n4) => `<option value="${n4}" ${ctx.weeks === n4 ? "selected" : ""}>${n4} week${n4 === 1 ? "" : "s"}</option>`).join("")}</select></label>
        <label class="field"><span>Job / work order</span><select id="sch-la-job">${schSelectOpts(jobs, schUI.laJob, "All jobs")}</select></label>
        <label class="field"><span>Trade</span><select id="sch-la-trade">${schSelectOpts(trades, schUI.laTrade, "All trades")}</select></label>
        <div class="sch-la-toggles">
          <button type="button" class="sch-chip${schUI.laRiskOnly ? " active" : ""}" data-action="schedule-la-risk-toggle" aria-pressed="${schUI.laRiskOnly}">${icon("alert")}At-risk only</button>
          <button type="button" class="btn ghost xs" data-action="schedule-la-today">${icon("sun")}Start from today</button>
          <button type="button" class="btn ghost xs" data-action="schedule-la-nextweek">Next week \u203A</button>
        </div>
      </div>
    </div>
    <div class="grid g4 mt14">
      ${schMetric("In this lookahead", numFmt(ctx.horizon.length), `${esc(schDateLabel(ctx.start, true))} \u2013 ${esc(schDateLabel(ctx.end, true))}`, { text: `${ctx.weeks} week${ctx.weeks === 1 ? "" : "s"}`, kind: "viking" })}
      ${schMetric("At risk", numFmt(horizonRiskIds.size), horizonRiskIds.size ? `${topRisks.length} check${topRisks.length === 1 ? "" : "s"} in this window` : "No checks raised in this window", horizonRiskIds.size ? { text: "Call before the week starts", kind: "warn" } : { text: "Clear", kind: "ok" })}
      ${schMetric("Overdue carry-over", numFmt(ctx.overdue.length), ctx.overdue.length ? "Open work past its end date" : "Nothing carried over", ctx.overdue.length ? { text: "Oldest first below", kind: "bad" } : { text: "Caught up", kind: "ok" })}
      ${schMetric("Unassigned", numFmt(unassigned), unassigned ? "Tasks with no crew or person" : "Every task has an owner", unassigned ? { text: "Assign a crew", kind: "warn" } : { text: "All owned", kind: "ok" })}
    </div>
    ${ctx.overdue.length ? `<div class="card mt18 sch-overdue-card">
      <div class="card-head"><h3>${icon("alert")}Overdue carry-over</h3><div class="right">${badge(`${ctx.overdue.length} open`, "bad")}</div></div>
      <div class="sch-la-grid">${ctx.overdue.map((t) => schLookaheadCard(t, ctx.start, ctx.start, ctx.riskBy)).join("")}</div>
      <div class="tiny dim mt10">These tasks were due before ${esc(schDateLabel(ctx.start, true))} and are not marked done. Move them into the current week on the Gantt, or mark them done once the work is finished.</div>
    </div>` : ""}
    <div class="sch-weeks mt14">
      ${ctx.weekRows.map((w) => `<div class="card sch-week-col">
        <div class="sch-week-head">
          <div><div class="tiny dim sch-week-eyebrow">Week ${w.index}</div><h3>${esc(schDateLabel(w.start, true))}</h3><div class="small muted">to ${esc(schDateLabel(w.end, true))}</div></div>
          <div class="right">${w.rows.length ? badge(`${w.rows.length} task${w.rows.length === 1 ? "" : "s"}`, "viking") : badge("Clear", "ok")}</div>
        </div>
        <div class="sch-week-body">
          ${w.rows.length ? w.rows.map((t) => schLookaheadCard(t, w.start, w.end, ctx.riskBy)).join("") : `<div class="sch-week-empty">${icon("check")}<span>No scheduled work touches this week${schUI.laRiskOnly ? " with a risk flag" : ""}.</span></div>`}
        </div>
      </div>`).join("")}
    </div>
    ${topRisks.length ? `<div class="card mt18">
      <div class="card-head"><h3>${icon("alert")}Watch list for this lookahead</h3><div class="right">${badge(`${topRisks.length} check${topRisks.length === 1 ? "" : "s"}`, "warn")}</div></div>
      <div class="sch-watch-list">${topRisks.slice(0, 14).map((r) => `<button type="button" class="sch-watch-row" data-action="schedule-task-edit" data-id="${esc(r.taskId)}">
        <span class="sch-watch-task"><b>${esc(r.task.name)}</b><em>${esc(r.task.start)} \u2192 ${esc(r.task.end)}</em></span>
        <span class="sch-watch-label ${r.tone || "warn"}">${esc(r.label)}</span>
      </button>`).join("")}</div>
      ${topRisks.length > 14 ? `<div class="tiny dim mt8">${topRisks.length - 14} more checks are shown on the task cards above.</div>` : ""}
    </div>` : ""}
    <div class="note mt18">${icon("shield")}The lookahead reads the same tasks as the Gantt chart. It checks unassigned work, double-booked people, predecessor logic, blocked tasks, dates that break a must-finish constraint and linked jobs missing a partner, contract or safety sign-off. The tasks save in your Tiger Striped workspace; no outside schedule service receives them.</div>`;
  }
  var schImportPreviewHtml = (pending) => {
    if (!pending) return "";
    const rows = (pending.tasks || []).slice(0, 8);
    return `<div class="card mt18 sch-preview-card ${pending.ok ? "" : "bad"}" id="sch-import-preview">
      <div class="card-head"><h3>${icon(pending.ok ? "check" : "alert")}Import preview ${pending.ok ? "ready" : "failed"}</h3><div class="right">${badge(pending.formatLabel || pending.format || "Unknown", pending.ok ? "viking" : "bad")}${pending.meta && pending.meta.filename ? `<span class="tiny dim">${esc(pending.meta.filename)}</span>` : ""}</div></div>
      ${pending.ok ? `<div class="grid g4">
        ${schMetric("Tasks read", numFmt(pending.count), pending.meta && pending.meta.project ? `Project: ${esc(String(pending.meta.project))}` : "Ready to add to the schedule")}
        ${schMetric("Dependencies", numFmt(pending.dependencies), "Predecessor links matched")}
        ${schMetric("Rows skipped", numFmt(pending.skipped || 0), pending.skipped ? "Blank, summary or undated rows" : "Nothing skipped")}
        ${schMetric("Warnings", numFmt(pending.warningCount || 0), pending.warningCount ? "Read these before applying" : "Clean read", pending.warningCount ? { text: "Check below", kind: "warn" } : { text: "No problems", kind: "ok" })}
      </div>` : `<div class="note bad">${icon("alert")}<b>That schedule could not be read.</b> ${esc((pending.warnings || []).join(" ") || "Check the file and try again.")}</div>`}
      ${pending.warnings && pending.warnings.length ? `<div class="note ${pending.ok ? "warn" : "bad"} mt12"><b>${pending.warnings.length >= 40 ? "First 40 warnings" : `${pending.warnings.length} warning${pending.warnings.length === 1 ? "" : "s"}`}</b><ul class="sch-warning-list">${pending.warnings.slice(0, 12).map((w) => `<li>${esc(w)}</li>`).join("")}</ul>${pending.warnings.length > 12 ? `<div class="tiny dim">${pending.warnings.length - 12} more warning${pending.warnings.length - 12 === 1 ? "" : "s"} \u2014 they are saved with the import history.</div>` : ""}</div>` : ""}
      ${rows.length ? `<div class="tbl-wrap mt12"><table class="tbl compact sch-preview-tbl"><thead><tr><th>ID</th><th>Task</th><th>Start</th><th>End</th><th class="r">Progress</th><th>Status</th><th>Phase / trade</th><th>Assignee</th><th>Predecessors</th></tr></thead><tbody>
        ${rows.map((t) => `<tr><td><b>${esc(t.id)}</b></td><td>${t.milestone ? "\u25C6 " : ""}${esc(t.name)}${t.woId ? `<div class="tiny dim">Job ${esc(t.woId)}</div>` : ""}</td><td>${esc(t.start)}</td><td>${esc(t.end)}</td><td class="r num">${Number(t.progress) || 0}%</td><td><span class="badge ${SCH_STATUS[schTaskStatus(t)].tone}">${SCH_STATUS[schTaskStatus(t)].label}</span></td><td>${esc([t.phase, t.trade ? schTradeName(t.trade) : ""].filter(Boolean).join(" \xB7 ") || "\u2014")}</td><td>${esc(t.assignee || "\u2014")}</td><td class="tiny">${esc(schDepText(t) || "\u2014")}</td></tr>`).join("")}
      </tbody></table></div>${pending.count > rows.length ? `<div class="tiny dim mt8">Showing the first ${rows.length} of ${pending.count} tasks. All ${pending.count} will be imported when you apply.</div>` : ""}` : ""}
      ${pending.ok ? `<div class="sch-preview-foot">
        <div class="tiny dim">${esc(pending.formatLabel)} \xB7 ${pending.count} task${pending.count === 1 ? "" : "s"} \xB7 ${pending.dependencies} link${pending.dependencies === 1 ? "" : "s"} \xB7 read in your browser; no outside service receives the file</div>
        <div class="flex gap8 wrap">
          <button type="button" class="btn ghost sm" data-action="schedule-import-clear">Cancel</button>
          ${schCanEdit() ? `<button type="button" class="btn primary sm" data-action="schedule-import-apply">${icon("download")}Apply ${pending.count} task${pending.count === 1 ? "" : "s"} to the schedule</button>` : `<span class="badge muted">View only \u2014 a partner or the office applies imports</span>`}
        </div>
      </div>` : `<div class="btn-row mt12"><button type="button" class="btn ghost sm" data-action="schedule-import-clear">Clear</button></div>`}
    </div>`;
  };
  function scheduleImportPage() {
    const sch = schStore();
    const pending = schUI.pendingImport;
    const history = sch.imports || [];
    const formats = [
      { name: "CSV & Excel text (TSV)", tone: "viking", body: "Comma, tab or semicolon separated. Reads common headings: Task, Start, End, Finish, Duration, % Complete, Predecessors, Assignee, Crew, Job, Trade, Phase, Notes and more. Dates can be 2026-01-15, 01/15/2026, 15-Jan-2026 or Excel serial numbers." },
      { name: "Microsoft Project XML", tone: "viking", body: "MSPDI .xml exports: task names, start and finish, duration, % complete, milestones, notes, constraints and PredecessorLink types with lag. Summary rows become phases instead of duplicate bars." },
      { name: "Primavera P6 XML", tone: "viking", body: "P6 .xml exports with ActivityId, PlannedStartDate, PlannedFinishDate, PhysicalPercentComplete, Status and Relationship links (FS, SS, FF, SF) with lag." },
      { name: "Primavera P6 XER", tone: "viking", body: "P6 .xer table exports. Reads the TASK and TASKPRED tables, task codes, early or target dates, status, physical % complete and lag in hours converted to days." },
      { name: "iCalendar (.ics)", tone: "viking", body: "Calendar exports and files sent from Tiger Striped. All-day events, multi-day events, completed status, categories and the Tiger custom fields for crew, job, progress and predecessors come back in." },
      { name: "Tiger Striped JSON", tone: "viking", body: "An exact round trip of the schedule: every field, predecessor, constraint, note, job link and progress value. Also accepts a plain array of task objects." }
    ];
    return `<div class="page-head">
      <div><h1>${icon("download")}Schedule import &amp; export</h1><p class="muted">Bring in a schedule from Microsoft Project, Primavera P6, a calendar file, a spreadsheet CSV or Tiger Striped JSON. The file is read and checked in your browser. There is no outside schedule API and no account to connect; tasks you apply save in your Tiger Striped workspace.</p></div>
      <div class="actions"><button class="btn ghost sm" type="button" data-action="schedule-export" data-id="template">${icon("file")}Download CSV template</button><button class="btn ghost sm" type="button" data-action="schedule-export" data-id="csv">${icon("download")}Export current schedule</button></div>
    </div>
    ${schTabs("import")}
    ${!schCanEdit() ? `<div class="note mt14">${icon("lock")}You can read, preview and export the schedule. Adding tasks, importing and undoing imports are open to the office and partners.</div>` : ""}
    <div class="sch-import-grid mt18">
      <div class="card sch-import-card">
        <div class="card-head"><h3>${icon("plus")}Import a schedule</h3><div class="right">${badge("Read in browser", "ok")}</div></div>
        <label class="sch-drop" for="sch-import-file" id="sch-drop-zone">
          <span class="sch-drop-ico">${icon("file")}</span>
          <span><b>${schUI.importFileName ? `Loaded: ${esc(schUI.importFileName)}` : "Choose a schedule file or drop it here"}</b><em>CSV, TSV, TXT, MS Project XML, P6 XML, P6 XER, iCal ICS or JSON \xB7 up to 8 MB</em></span>
          <input class="sch-file" id="sch-import-file" type="file" accept=".csv,.tsv,.txt,.xml,.xer,.ics,.json,text/csv,text/tab-separated-values,text/plain,application/xml,text/xml,text/calendar,application/json" ${schCanEdit() ? "" : "disabled"}>
        </label>
        <div class="sch-or"><span>or paste schedule text</span></div>
        <label class="field"><span>Paste CSV, XML, XER, ICS or JSON</span><textarea id="sch-import-text" rows="8" placeholder="Task,Start,End,Duration,Progress %,Predecessors,Assignee,Job&#10;Site prep,2026-12-21,2026-12-22,2,50,,Alpine Roofing,WO-2501&#10;Install,2026-12-23,2026-12-27,5,0,T-1:FS+0,Alpine Roofing,WO-2501" ${schCanEdit() ? "" : "disabled"}>${esc(schUI.importText || "")}</textarea><em>The format is detected automatically from the content. The file is read in your browser.</em></label>
        <div class="sch-import-opts mt12">
          <label class="checkline"><input id="sch-import-update" type="checkbox" checked ${schCanEdit() ? "" : "disabled"}> Update tasks that came from the same file or task ID (keeps their Gantt links)</label>
          <label class="checkline"><input id="sch-import-link" type="checkbox" checked ${schCanEdit() ? "" : "disabled"}> Link tasks to matching jobs and fill blank trade or crew from the job</label>
          <label class="checkline"><input id="sch-import-autoschedule" type="checkbox" ${schCanEdit() ? "" : "disabled"}> Run auto-schedule after importing, to respect predecessor links</label>
        </div>
        <div class="btn-row mt12">
          <button type="button" class="btn primary sm" data-action="schedule-import-preview" ${schCanEdit() ? "" : "disabled"}>${icon("activity")}Preview import</button>
          ${schUI.importText || pending ? `<button type="button" class="btn ghost sm" data-action="schedule-import-clear">${icon("x")}Clear</button>` : ""}
        </div>
      </div>
      <div class="card sch-formats-card">
        <div class="card-head"><h3>${icon("shield")}What the reader understands</h3><div class="right">${badge("No API needed", "viking")}</div></div>
        <div class="sch-formats">
          ${formats.map((f) => `<div class="sch-format"><div class="flex gap8" style="align-items:center"><span class="sch-format-dot"></span><b>${esc(f.name)}</b></div><div class="small muted mt4">${esc(f.body)}</div></div>`).join("")}
        </div>
        <div class="note mt12">${icon("lock")}Files are read in the browser with the FileReader API and parsed locally. The file is not sent to any third-party service; tasks you apply save in your Tiger Striped workspace.</div>
      </div>
    </div>
    ${schImportPreviewHtml(pending)}
    <div class="card mt18">
      <div class="card-head"><h3>${icon("download")}Export the schedule</h3><div class="right">${badge(`${sch.tasks.length} task${sch.tasks.length === 1 ? "" : "s"} ready`, sch.tasks.length ? "viking" : "muted")}</div></div>
      <div class="sch-export-grid">
        <button type="button" class="btn subtle sm" data-action="schedule-export" data-id="csv" ${sch.tasks.length ? "" : "disabled"}>${icon("file")}CSV spreadsheet</button>
        <button type="button" class="btn subtle sm" data-action="schedule-export" data-id="msp" ${sch.tasks.length ? "" : "disabled"}>${icon("download")}MS Project XML</button>
        <button type="button" class="btn subtle sm" data-action="schedule-export" data-id="p6" ${sch.tasks.length ? "" : "disabled"}>${icon("download")}P6 XML</button>
        <button type="button" class="btn subtle sm" data-action="schedule-export" data-id="json" ${sch.tasks.length ? "" : "disabled"}>${icon("file")}Tiger JSON backup</button>
        <button type="button" class="btn subtle sm" data-action="schedule-export" data-id="ics" ${sch.tasks.length ? "" : "disabled"}>${icon("calendar")}iCalendar (.ics)</button>
        <button type="button" class="btn subtle sm" data-action="schedule-export" data-id="lookahead" ${sch.tasks.length ? "" : "disabled"}>${icon("calendar")}Lookahead CSV</button>
        <button type="button" class="btn ghost sm" data-action="schedule-export" data-id="template">${icon("file")}Blank CSV template</button>
      </div>
      <div class="tiny dim mt10">CSV includes every column the importer reads, so a Tiger CSV can be edited in Excel or Google Sheets and imported straight back. MS Project XML, P6 XML and iCalendar keep predecessor links, progress, milestones, crew, job links and notes.</div>
    </div>
    <div class="card mt18">
      <div class="card-head"><h3>${icon("clock")}Import history &amp; undo</h3><div class="right">${badge(`${history.filter((h) => !h.undoneAt).length} active import${history.filter((h) => !h.undoneAt).length === 1 ? "" : "s"}`, history.length ? "viking" : "muted")}</div></div>
      ${history.length ? `<div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>When</th><th>File / format</th><th class="r">Read</th><th class="r">Added</th><th class="r">Updated</th><th class="r">Warnings</th><th>Status</th><th></th></tr></thead><tbody>
        ${history.map((h, i) => `<tr${h.undoneAt ? ' class="muted"' : ""}>
          <td class="tiny">${esc(typeof fmtDateTime === "function" ? fmtDateTime(h.at) : String(h.at || "").slice(0, 10))}</td>
          <td><b>${esc(h.formatLabel || h.format || "Import")}</b><div class="tiny dim">${esc(h.fileName || "Pasted text")}${h.backup ? ` \xB7 backup of ${h.backup.length} task${h.backup.length === 1 ? "" : "s"}` : ""}</div></td>
          <td class="r num">${h.count || 0}</td><td class="r num">${h.added || 0}</td><td class="r num">${h.updated || 0}</td><td class="r num">${h.warningCount || 0}</td>
          <td>${h.undoneAt ? badge("Undone", "muted") : badge(i === 0 ? "Latest \xB7 can undo" : "Applied", "ok")}</td>
          <td class="r">${i === 0 && !h.undoneAt && schCanEdit() ? `<button type="button" class="btn ghost xs" data-action="schedule-import-undo">Undo import</button>` : ""}</td>
        </tr>`).join("")}
      </tbody></table></div>
      <div class="tiny dim mt10">Each import keeps a full backup of the task list from just before it was applied. Only the latest import can be undone, so later edits are never silently removed. The last 12 imports are kept with the schedule.</div>` : emptyState("No schedule imports yet", "Choose a file or paste schedule text above, then preview it before anything is added.")}
    </div>`;
  }
  function schedulePage(param) {
    const sub = String(param || "").toLowerCase();
    if (sub === "lookahead") return { title: "Lookahead planning", eyebrow: "Schedule", html: scheduleLookaheadPage() };
    if (sub === "import" || sub === "imports") return { title: "Schedule import & export", eyebrow: "Schedule", html: scheduleImportPage() };
    return { title: "Schedule & Gantt", eyebrow: "Schedule", html: scheduleGanttPage() };
  }
  /* ---------- task editor ---------- */
  var schOpenTaskModal = (id) => {
    if (!schCanEdit()) {
      toast("View only", "The schedule opens for reading on this login. A partner or the office can make changes.", "warn");
      return;
    }
    const sch = schStore();
    const task = id ? schById(sch.tasks, id) : null;
    if (id && !task) {
      toast("Task not found", "That task is no longer on the schedule.", "warn");
      return;
    }
    const s2 = get();
    const jobs = s2.roofing?.workOrders || [];
    const tradeIds = typeof TRADE_IDS !== "undefined" && Array.isArray(TRADE_IDS) ? TRADE_IDS : [];
    const trades = [...new Set([task?.trade, ...tradeIds, ...sch.tasks.map((t) => t.trade)].filter(Boolean))];
    const crews = (s2.roofing?.contractors || []).flatMap((c) => [c.crewName, c.company, c.name]).filter(Boolean);
    const people = [...new Set([task?.assignee, ...crews, ...(s2.roofing?.salesStaff || []).map((x) => x.name), ...(s2.staffAccounts || []).map((x) => x.name), ...sch.tasks.map((t) => t.assignee)].filter(Boolean))].sort();
    const start = task?.start || todayISO();
    const end = task?.end || schAdd(start, 2);
    const curStatus = task ? schTaskStatus(task) : "planned";
    const woOpts = [{ value: "", label: "Not linked to a job" }, ...jobs.map((w) => ({ value: w.id, label: `${w.id} \xB7 ${w.address || w.customer || w.trade || "Job"}${w.trade ? ` \xB7 ${schTradeName(w.trade)}` : ""}` }))];
    if (task?.woId && !jobs.some((w) => w.id === task.woId)) woOpts.push({ value: task.woId, label: `${task.woId} (job not on file)` });
    const others = sch.tasks.filter((t) => t.id !== task?.id);
    const predRows = others.length ? others.map((t) => {
      const dep = (task?.predecessors || []).find((d) => d.id === t.id);
      return `<div class="sch-pred-row" data-sch-pred="${esc(t.id)}">
        <label class="checkline sch-pred-check"><input type="checkbox" class="sch-pred-cb" ${dep ? "checked" : ""}><span><b>${esc(t.name)}</b><em>${esc(t.id)} \xB7 ${esc(schDateLabel(t.start))} \u2013 ${esc(schDateLabel(t.end))}${t.milestone ? " \xB7 milestone" : ""}</em></span></label>
        <select class="sch-pred-type" aria-label="Link type to ${esc(t.id)}">${SCH_DEP_TYPES.map((x) => `<option value="${x.value}" ${String(dep?.type || "FS") === x.value ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select>
        <label class="sch-pred-lag-wrap"><span class="tiny dim">Lag</span><input class="sch-pred-lag" type="number" step="1" value="${Number(dep?.lag) || 0}" aria-label="Lag in days after ${esc(t.id)}"><span class="tiny dim">d</span></label>
      </div>`;
    }).join("") : `<div class="tiny dim">Add another task first to link predecessors.</div>`;
    const body = `
      <input type="hidden" id="sch-task-id" value="${esc(task?.id || "")}">
      ${field({ label: "Task name", id: "sch-task-name", value: task?.name || "", placeholder: "e.g. Tear off and install shingles", required: true })}
      <div class="sch-form-grid mt12">
        ${field({ label: "Start date", id: "sch-task-start", type: "date", value: start, required: true })}
        ${field({ label: "End date", id: "sch-task-end", type: "date", value: end, required: false, hint: "Leave blank for a one-day task." })}
        ${field({ label: "Status", id: "sch-task-status", type: "select", value: curStatus, options: Object.entries(SCH_STATUS).map(([k, v]) => ({ value: k, label: v.label })), required: false })}
        ${field({ label: "Progress %", id: "sch-task-progress", type: "number", value: Number(task?.progress) || 0, min: 0, max: 100, step: 5, required: false })}
        ${field({ label: "Phase", id: "sch-task-phase", value: task?.phase || "", placeholder: "Pre-construction, Construction, Closeout\u2026", required: false, attrs: 'list="sch-phase-list"' })}
        ${field({ label: "Trade", id: "sch-task-trade", value: task?.trade || "", placeholder: "roofing, hvac, electrical\u2026", required: false, attrs: 'list="sch-trade-list"' })}
        ${field({ label: "Assignee / crew", id: "sch-task-assignee", value: task?.assignee || "", placeholder: "Crew name or person", required: false, attrs: 'list="sch-people-list"' })}
        ${field({ label: "Linked job / work order", id: "sch-task-wo", type: "select", value: task?.woId || "", options: woOpts, required: false })}
        ${field({ label: "Constraint", id: "sch-task-constraint", type: "select", value: task?.constraint || "", options: [{ value: "", label: "None" }, { value: "SNET", label: "Start no earlier than" }, { value: "MSO", label: "Must start on" }, { value: "FNLT", label: "Finish no later than" }], required: false })}
        ${field({ label: "Constraint date", id: "sch-task-constraint-date", type: "date", value: task?.constraintDate || "", required: false })}
      </div>
      <label class="checkline mt10"><input id="sch-task-milestone" type="checkbox" ${task?.milestone ? "checked" : ""}> Milestone (shown as a diamond on its start date, no duration)</label>
      <div class="sch-pred-box mt12">
        <div class="between wrap gap8"><b class="small">Predecessors</b><span class="tiny dim">Finish \u2192 Start means this task starts the day after the predecessor ends. Lag is in days and can be negative.</span></div>
        <div class="sch-pred-list">${predRows}</div>
      </div>
      <div class="mt12">${field({ label: "Notes", id: "sch-task-notes", type: "textarea", value: task?.notes || "", rows: 3, required: false, placeholder: "Access, materials, inspection or safety notes\u2026" })}</div>
      <datalist id="sch-phase-list">${["Pre-construction", "Construction", "Closeout", "Permits & inspections", "Procurement", "Design", "Service"].map((x) => `<option value="${x}"></option>`).join("")}</datalist>
      <datalist id="sch-trade-list">${trades.map((x) => `<option value="${esc(x)}">${esc(schTradeName(x))}</option>`).join("")}</datalist>
      <datalist id="sch-people-list">${people.map((x) => `<option value="${esc(x)}"></option>`).join("")}</datalist>
      ${task ? `<div class="sch-modal-danger mt14"><div><b class="small">Remove this task</b><div class="tiny dim">Its predecessor links on other tasks are removed too. This cannot be undone after saving.</div></div><button type="button" class="btn danger sm" data-action="schedule-task-delete" data-id="${esc(task.id)}">${icon("trash")}Delete</button></div>` : ""}
    `;
    openModal({ title: task ? `Edit ${task.id}` : "Add schedule task", subtitle: task ? task.name : "A task, phase or milestone on the schedule", wide: true, body, action: "schedule-task-save", submitLabel: task ? "Save task" : "Add task" });
  };
  var schSaveTaskFromModal = () => {
    if (!schCanEdit()) {
      toast("View only", "A partner or the office can edit the schedule.", "warn");
      return;
    }
    const sch = schStore();
    const id = val("sch-task-id");
    const existing = id ? schById(sch.tasks, id) : null;
    const name = val("sch-task-name");
    if (!name) {
      toast("Task name needed", "Give the task a short name before saving.", "warn");
      return;
    }
    const start = schInputDate(val("sch-task-start"));
    if (!start) {
      toast("Start date needed", "Pick a valid start date for the task.", "warn");
      return;
    }
    let end = schInputDate(val("sch-task-end")) || start;
    if (end < start) end = start;
    const milestone = checked("sch-task-milestone");
    if (milestone) end = start;
    const progress = clamp(Math.round(numVal("sch-task-progress")), 0, 100);
    const predecessors = [];
    document.querySelectorAll("#modal-root [data-sch-pred]").forEach((row) => {
      const cb = row.querySelector(".sch-pred-cb");
      if (!cb || !cb.checked) return;
      const depId = row.getAttribute("data-sch-pred");
      if (!depId || depId === id) return;
      const type = row.querySelector(".sch-pred-type")?.value || "FS";
      const lag = Math.round(Number(row.querySelector(".sch-pred-lag")?.value) || 0);
      predecessors.push({ id: depId, type, lag });
    });
    const patch = {
      name,
      start,
      end,
      milestone,
      progress,
      status: val("sch-task-status") || "planned",
      phase: val("sch-task-phase"),
      trade: val("sch-task-trade"),
      assignee: val("sch-task-assignee"),
      woId: val("sch-task-wo"),
      constraint: val("sch-task-constraint"),
      constraintDate: schInputDate(val("sch-task-constraint-date")),
      notes: val("sch-task-notes"),
      predecessors
    };
    const now = new Date().toISOString();
    if (existing) {
      Object.assign(existing, patch, { updatedAt: now });
      if (existing.progress > 0 && existing.progress < 100 && existing.status === "planned") existing.status = "in_progress";
      if (existing.progress >= 100) existing.status = "done";
      save();
      addAudit({ action: "Schedule task updated", subject: `${existing.id} \xB7 ${existing.name}`, outcome: `${schDateLabel(existing.start)} \u2013 ${schDateLabel(existing.end)}` });
      closeModal();
      toast("Task saved", `${existing.name} \xB7 ${schDateLabel(existing.start)} \u2013 ${schDateLabel(existing.end)}`, "ok");
    } else {
      const task = schNormTask({ ...patch, id: schNextTaskId(sch.tasks), source: "manual", importKey: "" }, 0, null);
      if (task.progress > 0 && task.progress < 100 && task.status === "planned") task.status = "in_progress";
      if (task.progress >= 100) task.status = "done";
      task.createdAt = now;
      task.updatedAt = now;
      sch.tasks.push(task);
      save();
      addAudit({ action: "Schedule task added", subject: `${task.id} \xB7 ${task.name}`, outcome: `${schDateLabel(task.start)} \u2013 ${schDateLabel(task.end)}` });
      closeModal();
      toast("Task added", `${task.name} \xB7 ${schDateLabel(task.start)} \u2013 ${schDateLabel(task.end)}`, "ok");
    }
  };
  /* ---------- import apply, undo, linking ---------- */
  var schWinnerName = (w) => {
    if (!w) return "";
    const s2 = get();
    const c = (s2.roofing?.contractors || []).find((x) => x && x.id === (w.auction?.winnerId || w.contractorId || w.partnerId));
    return String(w.crewName || w.auction?.crewName || c?.crewName || c?.company || c?.name || "").trim();
  };
  var schLinkTaskToJob = (t, jobs, fill) => {
    if (!t.woId) {
      const hay = `${t.name} ${t.notes || ""}`.toLowerCase();
      const hit = jobs.find((w) => w && ((w.id && hay.includes(String(w.id).toLowerCase())) || (w.address && hay.includes(String(w.address).toLowerCase()))));
      if (hit) t.woId = hit.id;
    }
    if (!t.woId) return null;
    const job = jobs.find((w) => w && String(w.id) === String(t.woId)) || null;
    if (job && fill) {
      if (!t.trade && job.trade) t.trade = job.trade;
      if (!t.assignee) t.assignee = schWinnerName(job);
    }
    return job;
  };
  var schApplyImport = (pending, opts, fileName) => {
    const sch = schStore();
    const s2 = get();
    const backup = JSON.parse(JSON.stringify(sch.tasks));
    const jobs = s2.roofing?.workOrders || [];
    const existingByKey = new Map();
    const existingByRef = new Map();
    for (const t of sch.tasks) {
      if (t.importKey) existingByKey.set(t.importKey, t);
      if (t.id) existingByRef.set(String(t.id), t);
      if (t.sourceId) existingByRef.set(String(t.sourceId), t);
      if (t.externalId) existingByRef.set(String(t.externalId), t);
    }
    const used = new Set(sch.tasks.map((t) => t.id));
    const nextId = () => {
      let n4 = 1;
      while (used.has(`T-${n4}`)) n4 += 1;
      const id = `T-${n4}`;
      used.add(id);
      return id;
    };
    const finalOf = new Map();
    const rows = pending.tasks.map((imp) => {
      const ex = opts.updateExisting ? existingByKey.get(imp.importKey) || (imp.sourceId ? existingByRef.get(String(imp.sourceId)) || null : null) || (imp.externalId ? existingByRef.get(String(imp.externalId)) || null : null) : null;
      const finalId = ex ? ex.id : nextId();
      finalOf.set(imp.id, finalId);
      return { imp, ex, finalId };
    });
    let added = 0;
    let updated = 0;
    for (const row of rows) {
      const { imp, ex, finalId } = row;
      const preds = (imp.predecessors || []).map((d) => ({ id: finalOf.get(d.id) || d.id, type: d.type || "FS", lag: Math.round(Number(d.lag) || 0) })).filter((d) => d.id !== finalId);
      const now = new Date().toISOString();
      const data = {
        ...imp,
        id: finalId,
        predecessors: preds,
        source: imp.source || pending.format,
        updatedAt: now
      };
      if (ex) {
        Object.assign(ex, data, { createdAt: ex.createdAt || now });
        if (ex.progress > 0 && ex.progress < 100 && ex.status === "planned") ex.status = "in_progress";
        if (ex.progress >= 100) ex.status = "done";
        if (opts.linkJobs) schLinkTaskToJob(ex, jobs, true);
        updated += 1;
      } else {
        const t = schNormTask(data, 0, null);
        t.id = finalId;
        t.createdAt = now;
        t.updatedAt = now;
        t.importKey = imp.importKey;
        if (t.progress > 0 && t.progress < 100 && t.status === "planned") t.status = "in_progress";
        if (t.progress >= 100) t.status = "done";
        if (opts.linkJobs) schLinkTaskToJob(t, jobs, true);
        sch.tasks.push(t);
        added += 1;
      }
    }
    let autoMoved = 0;
    const cycles = [];
    if (opts.autoSchedule) {
      const res = schAutoSchedule(sch.tasks);
      autoMoved = res.moved;
      cycles.push(...res.cycles);
    }
    const rec = {
      id: uid("IMP"),
      at: new Date().toISOString(),
      fileName: fileName || pending.meta?.filename || "",
      format: pending.format,
      formatLabel: pending.formatLabel,
      count: pending.count,
      added,
      updated,
      skipped: pending.skipped || 0,
      warningCount: pending.warningCount || 0,
      warnings: pending.warnings || [],
      dependencies: pending.dependencies || 0,
      autoMoved,
      undoneAt: null,
      backup
    };
    sch.imports.unshift(rec);
    if (sch.imports.length > 12) sch.imports = sch.imports.slice(0, 12);
    save();
    addAudit({ action: "Schedule imported", subject: `${pending.formatLabel} \xB7 ${rec.fileName || "pasted text"}`, outcome: `${added} added, ${updated} updated${autoMoved ? `, ${autoMoved} auto-scheduled` : ""}` });
    return { added, updated, autoMoved, cycles, rec };
  };
  var schUndoImport = () => {
    const sch = schStore();
    const rec = sch.imports.find((h) => !h.undoneAt);
    if (!rec) {
      toast("Nothing to undo", "There is no active import to undo.", "warn");
      return null;
    }
    if (!Array.isArray(rec.backup)) {
      toast("Backup missing", "That import has no saved backup.", "bad");
      return null;
    }
    sch.tasks = JSON.parse(JSON.stringify(rec.backup));
    rec.undoneAt = new Date().toISOString();
    save();
    addAudit({ action: "Schedule import undone", subject: `${rec.formatLabel} \xB7 ${rec.fileName || "pasted text"}`, outcome: `Restored ${sch.tasks.length} task${sch.tasks.length === 1 ? "" : "s"} from the backup` });
    return rec;
  };
  /* ---------- handlers ---------- */
  var schEditGuard = () => {
    if (schCanEdit()) return true;
    toast("View only", "The schedule opens for reading on this login. A partner or the office can make changes.", "warn");
    return false;
  };
  var handlersSchedule = {
    "schedule-task-new": () => { schOpenTaskModal(); },
    "schedule-task-edit": (id) => { schOpenTaskModal(id); },
    "schedule-task-save": () => { schSaveTaskFromModal(); },
    "schedule-task-delete": (id) => {
      if (!schEditGuard()) return;
      const sch = schStore();
      const task = schById(sch.tasks, id);
      if (!task) return;
      const dependents = sch.tasks.filter((t) => (t.predecessors || []).some((d) => d.id === task.id));
      openModal({
        title: "Delete this task?",
        subtitle: task.name,
        submitLabel: "Delete task",
        action: "schedule-task-delete-yes",
        danger: true,
        body: `<input type="hidden" id="sch-delete-task-id" value="${esc(task.id)}"><div class="note bad">${icon("alert")}<b>${esc(task.id)} \xB7 ${esc(task.name)}</b> will be removed from the schedule.${dependents.length ? ` Its predecessor link is also removed from ${dependents.length} other task${dependents.length === 1 ? "" : "s"}: ${esc(dependents.slice(0, 4).map((t) => t.name).join(", "))}${dependents.length > 4 ? " and more" : ""}.` : ""}</div>`
      });
    },
    "schedule-task-delete-yes": () => {
      if (!schEditGuard()) return;
      const sch = schStore();
      const id = val("sch-delete-task-id");
      const task = schById(sch.tasks, id);
      if (!task) {
        closeModal();
        return;
      }
      sch.tasks = sch.tasks.filter((t) => t.id !== id);
      for (const t of sch.tasks) t.predecessors = (t.predecessors || []).filter((d) => d.id !== id);
      save();
      addAudit({ action: "Schedule task deleted", subject: `${task.id} \xB7 ${task.name}`, outcome: "Removed from the schedule" });
      closeModal();
      toast("Task deleted", task.name, "ok");
    },
    "schedule-zoom": (id) => {
      if (!["day", "week", "month"].includes(id)) return;
      schUI.zoom = id;
      const sch = schStore();
      sch.settings.zoom = id;
      save();
    },
    "schedule-toggle-critical": () => {
      schUI.critical = !schUI.critical;
      const sch = schStore();
      sch.settings.critical = schUI.critical;
      save();
    },
    "schedule-clear-filters": () => {
      Object.assign(schUI, { job: "", trade: "", assignee: "", status: "", from: "", to: "", q: "" });
    },
    "schedule-auto": () => {
      if (!schEditGuard()) return;
      const sch = schStore();
      if (!sch.tasks.length) {
        toast("No tasks yet", "Add or import tasks before running auto-schedule.", "warn");
        return;
      }
      const res = schAutoSchedule(sch.tasks);
      save();
      if (res.cycles.length) toast("Predecessor loop found", `These tasks point at each other: ${res.cycles.join(", ")}. Break the loop, then run auto-schedule again.`, "bad");
      else if (res.moved) {
        addAudit({ action: "Schedule auto-scheduled", subject: `${res.moved} task${res.moved === 1 ? "" : "s"} moved`, outcome: "Predecessors, lags and constraints applied" });
        toast("Schedule updated", `${res.moved} task${res.moved === 1 ? "" : "s"} moved to respect predecessors, lags and constraints.`, "ok");
      } else toast("Already in order", "Every predecessor link, lag and constraint is already satisfied.", "ok");
    },
    "schedule-generate-jobs": () => {
      if (!schEditGuard()) return;
      const res = schGenerateFromJobs();
      if (!res.added) toast("Nothing new to build", "Every open job already has its schedule tasks, or there are no open jobs.", "warn");
      else toast("Schedule built from jobs", `${res.added} task${res.added === 1 ? "" : "s"} added for ${res.jobs} job${res.jobs === 1 ? "" : "s"}: prep, install, handover and a completion milestone.`, "ok");
    },
    "schedule-export": (id) => {
      const sch = schStore();
      const tasks = schTopoOrder(sch.tasks);
      const stamp2 = todayISO();
      if (id === "template") {
        download("tiger-schedule-template.csv", schExportTemplate(), "text/csv");
        toast("Template downloaded", "Fill in the rows and import the file back.", "ok");
        return;
      }
      if (!tasks.length) {
        toast("No tasks to export", "Add or import tasks first.", "warn");
        return;
      }
      if (id === "csv") download(`tiger-schedule-${stamp2}.csv`, schExportCsv(tasks), "text/csv");
      else if (id === "msp") download(`tiger-schedule-${stamp2}-msproject.xml`, schExportMspXml(tasks), "application/xml");
      else if (id === "p6") download(`tiger-schedule-${stamp2}-p6.xml`, schExportP6Xml(tasks), "application/xml");
      else if (id === "json") download(`tiger-schedule-${stamp2}.json`, schExportJson(tasks), "application/json");
      else if (id === "ics") download(`tiger-schedule-${stamp2}.ics`, schExportIcs(tasks), "text/calendar");
      else if (id === "lookahead") download(`tiger-schedule-${stamp2}-lookahead.csv`, schLookaheadCsv(schLookaheadCtx()), "text/csv");
      else return;
      toast("Schedule exported", `${tasks.length} task${tasks.length === 1 ? "" : "s"} saved as a download.`, "ok");
    },
    "schedule-la-export": () => {
      const ctx = schLookaheadCtx();
      download(`tiger-lookahead-${todayISO()}.csv`, schLookaheadCsv(ctx), "text/csv");
      toast("Lookahead exported", `${ctx.horizon.length} task${ctx.horizon.length === 1 ? "" : "s"} in the ${ctx.weeks}-week lookahead plus ${ctx.overdue.length} overdue carry-over.`, "ok");
    },
    "schedule-la-print": () => {
      try { window.print(); } catch (err) {}
    },
    "schedule-la-risk-toggle": () => { schUI.laRiskOnly = !schUI.laRiskOnly; },
    "schedule-la-today": () => { schUI.laStart = todayISO(); },
    "schedule-la-nextweek": () => {
      const ctx = schLookaheadCtx();
      schUI.laStart = schAdd(ctx.start, 7);
    },
    "schedule-import-preview": () => {
      if (!schEditGuard()) return;
      const raw = val("sch-import-text") || String(schUI.importText || "").trim();
      if (!raw) {
        toast("Add a file or paste text", "Choose a schedule file or paste CSV, XML, XER, ICS or JSON first.", "warn");
        return;
      }
      const parsed = schParseText(raw, schUI.importFileName || "");
      if (schUI.importFileName) parsed.meta = { ...(parsed.meta || {}), filename: schUI.importFileName };
      schUI.pendingImport = parsed;
      if (parsed.ok) toast("Schedule read", `${parsed.count} task${parsed.count === 1 ? "" : "s"} and ${parsed.dependencies} link${parsed.dependencies === 1 ? "" : "s"} found in ${parsed.formatLabel}. Review the preview before applying.`, parsed.warningCount ? "warn" : "ok");
      else toast("Could not read that schedule", (parsed.warnings && parsed.warnings[0]) || "Check the format and try again.", "bad");
    },
    "schedule-import-clear": () => {
      schUI.pendingImport = null;
      schUI.importText = "";
      schUI.importFileName = "";
    },
    "schedule-import-apply": () => {
      if (!schEditGuard()) return;
      const pending = schUI.pendingImport;
      if (!pending || !pending.ok) {
        toast("Nothing to apply", "Preview a readable schedule first.", "warn");
        return;
      }
      const opts = { updateExisting: checked("sch-import-update"), linkJobs: checked("sch-import-link"), autoSchedule: checked("sch-import-autoschedule") };
      const res = schApplyImport(pending, opts, schUI.importFileName);
      schUI.pendingImport = null;
      schUI.importText = "";
      schUI.importFileName = "";
      const bits = [`${res.added} added`, `${res.updated} updated`];
      if (res.autoMoved) bits.push(`${res.autoMoved} auto-scheduled`);
      if (res.cycles.length) bits.push(`${res.cycles.length} in a loop`);
      toast("Schedule imported", `${pending.formatLabel}: ${bits.join(", ")}. Use Undo import in the history if anything looks wrong.`, res.cycles.length ? "bad" : "ok");
    },
    "schedule-import-undo": () => {
      if (!schEditGuard()) return;
      const rec = schUndoImport();
      if (rec) toast("Import undone", `${rec.formatLabel} import removed and the previous task list restored.`, "ok");
    }
  };
  /* ---------- file picker, drag & drop and filters ---------- */
  var schReadFile = (file) => {
    if (!file) return;
    if (!schCanEdit()) {
      toast("View only", "A partner or the office imports schedules.", "warn");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast("File too large", "Schedule files up to 8 MB can be imported on this device.", "bad");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      schUI.importText = text;
      schUI.importFileName = file.name;
      const parsed = schParseText(text, file.name);
      parsed.meta = { ...(parsed.meta || {}), filename: file.name };
      schUI.pendingImport = parsed;
      if (parsed.ok) toast("Schedule read", `${parsed.count} task${parsed.count === 1 ? "" : "s"} found in ${parsed.formatLabel}. Review the preview before applying.`, parsed.warningCount ? "warn" : "ok");
      else toast("Could not read that schedule", (parsed.warnings && parsed.warnings[0]) || "Check the file and try another format.", "bad");
      if (typeof render === "function" && parseHash().route === "schedule") render();
    };
    reader.onerror = () => toast("File could not be opened", "Try choosing the file again.", "bad");
    reader.readAsText(file);
  };
  document.addEventListener("change", (e) => {
    const id = e.target && e.target.id || "";
    if (id.startsWith("sch-filter-")) {
      const key = id.slice("sch-filter-".length);
      if (["job", "trade", "assignee", "status", "from", "to"].includes(key)) {
        schUI[key] = e.target.value || "";
        if (typeof render === "function" && parseHash().route === "schedule") render();
      }
      return;
    }
    if (id === "sch-la-start") { schUI.laStart = e.target.value || ""; if (typeof render === "function") render(); return; }
    if (id === "sch-la-weeks") { schUI.laWeeks = Number(e.target.value) || 2; if (typeof render === "function") render(); return; }
    if (id === "sch-la-job") { schUI.laJob = e.target.value || ""; if (typeof render === "function") render(); return; }
    if (id === "sch-la-trade") { schUI.laTrade = e.target.value || ""; if (typeof render === "function") render(); return; }
    if (id === "sch-import-file") {
      const file = e.target.files && e.target.files[0];
      schReadFile(file);
    }
  });
  var schFilterTimer = null;
  document.addEventListener("input", (e) => {
    if (e.target && e.target.id === "sch-filter-q") {
      const value = e.target.value || "";
      clearTimeout(schFilterTimer);
      schFilterTimer = setTimeout(() => {
        schUI.q = value;
        if (typeof render === "function" && parseHash().route === "schedule") schRerender();
      }, 260);
    }
  });
  document.addEventListener("dragover", (e) => {
    const zone = e.target && e.target.closest ? e.target.closest("#sch-drop-zone") : null;
    if (zone) {
      e.preventDefault();
      zone.classList.add("over");
    }
  });
  document.addEventListener("dragleave", (e) => {
    const zone = e.target && e.target.closest ? e.target.closest("#sch-drop-zone") : null;
    if (zone) zone.classList.remove("over");
  });
  document.addEventListener("drop", (e) => {
    const zone = e.target && e.target.closest ? e.target.closest("#sch-drop-zone") : null;
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove("over");
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) schReadFile(file);
  });
  /* ---------- Gantt drag to move and resize ---------- */
  var schDrag = null;
  var schDragTip = null;
  var schSuppressClickUntil = 0;
  var schDragShowTip = (e, text) => {
    if (!schDragTip) {
      schDragTip = document.createElement("div");
      schDragTip.className = "sch-drag-tip";
      document.body.appendChild(schDragTip);
    }
    schDragTip.textContent = text;
    schDragTip.style.left = `${Math.min(window.innerWidth - 190, e.clientX + 14)}px`;
    schDragTip.style.top = `${Math.max(8, e.clientY - 34)}px`;
  };
  var schDragHideTip = () => {
    if (schDragTip) {
      schDragTip.remove();
      schDragTip = null;
    }
  };
  function schDragMove(e) {
    if (!schDrag) return;
    const d = schDrag;
    const delta = Math.round((e.clientX - d.x) / Math.max(1, d.meta.px));
    if (!d.moved && !delta) return;
    d.moved = true;
    d.delta = delta;
    let ns = d.start;
    let ne = d.end;
    if (d.mode === "move") {
      ns = schAdd(d.start, delta);
      ne = schAdd(d.end, delta);
      d.bar.style.transform = `translateX(${delta * d.meta.px}px)`;
    } else {
      ne = schAdd(d.end, delta);
      if (ne < d.start) ne = d.start;
      const w = Math.max(d.meta.px * 0.6, (schDiff(d.start, ne) + 1) * d.meta.px - 2);
      d.bar.style.width = `${w}px`;
    }
    if (d.milestone) {
      ns = schAdd(d.start, delta);
      ne = ns;
    }
    d.newStart = ns;
    d.newEnd = d.milestone ? ns : ne;
    schDragShowTip(e, d.milestone ? schDateLabel(ns, true) : `${schDateLabel(ns)} \u2013 ${schDateLabel(ne)} \xB7 ${schDur(ns, ne)}d`);
    try { e.preventDefault(); } catch (err) {}
  }
  function schDragEnd(e) {
    window.removeEventListener("pointermove", schDragMove);
    window.removeEventListener("pointerup", schDragEnd);
    window.removeEventListener("pointercancel", schDragEnd);
    const d = schDrag;
    schDrag = null;
    schDragHideTip();
    if (!d) return;
    d.bar.classList.remove("dragging");
    if (!d.moved || !d.delta) return;
    schSuppressClickUntil = Date.now() + 450;
    const sch = schStore();
    const task = schById(sch.tasks, d.id);
    if (!task) return;
    task.start = d.newStart;
    task.end = d.milestone ? d.newStart : d.newEnd;
    task.updatedAt = new Date().toISOString();
    save();
    addAudit({ action: d.mode === "resize" ? "Schedule task resized" : "Schedule task moved", subject: `${task.id} \xB7 ${task.name}`, outcome: `${schDateLabel(task.start)} \u2013 ${schDateLabel(task.end)}` });
    const succ = sch.tasks.filter((x) => (x.predecessors || []).some((p) => p.id === task.id)).length;
    toast(d.mode === "resize" ? "Task resized" : "Task moved", `${task.name} \xB7 ${schDateLabel(task.start)} \u2013 ${schDateLabel(task.end)}${succ ? " \xB7 run Auto-schedule to cascade to successors" : ""}`, "ok");
    if (typeof render === "function" && parseHash().route === "schedule") render();
  }
  document.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest && e.target.closest("#modal-root")) return;
    const bar = e.target.closest && e.target.closest("#sch-gantt-scroll [data-sch-bar]");
    if (!bar || !schCanEdit()) return;
    const id = bar.getAttribute("data-sch-bar");
    const task = schById(schStore().tasks, id);
    if (!task) return;
    const isResize = Boolean(e.target.closest("[data-sch-resize]"));
    schDrag = {
      id,
      mode: isResize && !task.milestone ? "resize" : "move",
      x: e.clientX,
      start: task.start,
      end: task.end,
      milestone: Boolean(task.milestone),
      bar,
      moved: false,
      delta: 0,
      meta: { px: schGanttMeta.px, days: schGanttMeta.days, start: schGanttMeta.start }
    };
    bar.classList.add("dragging");
    if (bar.setPointerCapture) {
      try { bar.setPointerCapture(e.pointerId); } catch (err) {}
    }
    window.addEventListener("pointermove", schDragMove);
    window.addEventListener("pointerup", schDragEnd);
    window.addEventListener("pointercancel", schDragEnd);
    e.preventDefault();
  });
  document.addEventListener("click", (e) => {
    if (Date.now() < schSuppressClickUntil) {
      const b = e.target.closest && e.target.closest("[data-sch-bar]");
      if (b) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }
    const bar = e.target.closest && e.target.closest("#sch-gantt-scroll [data-sch-bar]");
    if (!bar) return;
    const id = bar.getAttribute("data-sch-bar");
    if (id) {
      e.preventDefault();
      schOpenTaskModal(id);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const bar = e.target.closest && e.target.closest("#sch-gantt-scroll [data-sch-bar]");
    if (!bar) return;
    e.preventDefault();
    schOpenTaskModal(bar.getAttribute("data-sch-bar"));
  });
  var schInit = () => {
    try {
      const sch = schStore();
      if (["day", "week", "month"].includes(sch.settings.zoom)) schUI.zoom = sch.settings.zoom;
      if (typeof sch.settings.critical === "boolean") schUI.critical = true && sch.settings.critical;
    } catch (err) {
    }
  };
  schInit();
