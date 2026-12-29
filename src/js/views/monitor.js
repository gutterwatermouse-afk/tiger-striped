  // files/js/views/monitor.js
  /* The monitor: the office looks at itself and says what it sees. Seven checks,
     each one either fine, worth a look, or wrong. The screen also says what it is
     not, because the name "monitor" promises more than this can do: nobody
     outside is watching, and the office cannot tell you it is down. */
  var monitorReport = null;
  var monitorAskedAt = 0;
  function openMonitor() {
    if (get().role !== "admin") return;
    if (Date.now() - monitorAskedAt < 5e3) return;
    monitorAskedAt = Date.now();
    if (typeof monitorRead !== "function") return;
    monitorRead().then((report) => {
      if (!report) return;
      monitorReport = report;
      render();
    }).catch(() => null);
  }
  var monitorTone = (state) => (state === "ok" ? "ok" : state === "fail" ? "bad" : "warn");
  var monitorWord = (state) => (state === "ok" ? "Fine" : state === "fail" ? "Wrong" : "Look");
  function monitorPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "Monitor", eyebrow: "Controls", html: `<div class="page-head"><div><h1>${icon("activity")}Monitor</h1><p class="muted">This screen is for administrators.</p></div></div>
      <div class="card mt18"><div class="note warn">${icon("lock")}Only an administrator can read the monitor.</div></div>` };
    }
    const report = monitorReport;
    const checks = report && Array.isArray(report.checks) ? report.checks : null;
    const summary = (report && report.summary) || null;
    const head = checks === null
      ? `<div class="card mt18"><div class="note">The office is being checked. This takes a second.</div></div>`
      : summary.fail
        ? `<div class="card mt18"><div class="note warn">${icon("alert")}${summary.fail} check${summary.fail === 1 ? "" : "s"} came back wrong. Read the line below.</div></div>`
        : summary.warn
          ? `<div class="card mt18"><div class="note">${icon("alert")}${summary.pass} fine, ${summary.warn} worth a look. Nothing is broken.</div></div>`
          : `<div class="card mt18"><div class="note ok">${icon("check")}All ${summary.pass} checks came back fine.</div></div>`;
    const watch = report && report.watch ? report.watch : null;
    const lastWatch = watch && watch.last ? watch.last : null;
    const recentWatch = watch && Array.isArray(watch.recent) ? watch.recent : [];
    const watchWord = (row) => (row && row.state === "ok" ? "Fine" : row && row.state === "fail" ? "Failed" : "Skipped");
    const watchTone = (row) => (row && row.state === "ok" ? "ok" : row && row.state === "fail" ? "bad" : "muted");
    const watchCard = `<div class="card mt18" id="monitor-watch">
        <div class="card-head"><h3>${icon("cloud")}The outside watch</h3>${badge(lastWatch ? (lastWatch.ok ? (lastWatch.blip ? "Last run a blip" : "Last run fine") : "Last run failed") : "No report yet", lastWatch ? (lastWatch.ok ? (lastWatch.blip ? "warn" : "ok") : "bad") : "muted")}</div>
        <p class="small muted">A check from somewhere else is the only thing that can tell you the office is down. The watch runs <b>scripts/watch.mjs</b> from <b>.github/workflows/outside-watch.yml</b> on GitHub's machines, every five minutes. It asks the home page, the office health address and the public status answer. One failed pass is a blip; two in a row makes the run go red and GitHub emails the owner. It holds no password and reads only public pages.</p>
        ${lastWatch ? `<div class="setup-list mt12">${(Array.isArray(lastWatch.checks) ? lastWatch.checks : []).map((c) => `<div class="setup-row"><div><b>${esc(c.label || c.key || "Check")}</b> ${badge(watchWord(c), watchTone(c))}<div class="small muted">${esc(c.detail || "")}</div></div></div>`).join("")}</div>
        <div class="tiny dim mt10">Last report: ${esc(new Date(lastWatch.at).toLocaleString())} — ${esc(lastWatch.summary || "")}.${recentWatch.length > 1 ? ` The last ${Math.min(recentWatch.length, 12)} runs are listed below.` : ""}</div>
        ${recentWatch.length > 1 ? `<div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Run</th><th>Result</th><th>What it said</th></tr></thead><tbody>${recentWatch.slice(0, 12).map((w) => `<tr><td class="small">${esc(new Date(w.at).toLocaleString())}</td><td class="small"><span class="badge ${w.ok ? (w.blip ? "warn" : "ok") : "bad"}">${w.ok ? (w.blip ? "Blip" : "Fine") : "Fault"}</span></td><td class="small">${esc(w.summary || "")}</td></tr>`).join("")}</tbody></table></div>` : ""}`
          : `<div class="note mt12">${icon("alert")}No report from the outside watch yet. The job runs once this project is in a GitHub repository with Actions turned on. Until then these checks still work, but nobody outside is watching yet.</div>`}
        <div class="btn-row mt12"><a class="btn subtle" href="#/status">${icon("activity")}Public status</a><a class="btn subtle" href="#/incident">${icon("alert")}Incident plan</a></div>
        <div class="tiny dim mt10">What it is not: it sends email only, not a text; it runs on GitHub's machines, not in this app; and its report only shows here when the office answers again. The alarm itself is the email a failed run sends.</div>
      </div>`;
    const rows = checks === null ? "" : `<div class="card mt18">
        <div class="card-head"><h3>${icon("activity")}What the office sees</h3>${badge(`Checked ${esc(new Date(report.at).toLocaleTimeString())}`, "muted")}</div>
        <div class="setup-list">
          ${checks.map((check) => `<div class="setup-row"><div><b>${esc(check.label)}</b> ${badge(monitorWord(check.state), monitorTone(check.state))}<div class="small muted">${esc(check.detail)}</div>${check.hint ? `<div class="tiny dim mt6">${esc(check.hint)}</div>` : ""}</div></div>`).join("")}
        </div>
        <div class="btn-row mt12"><button class="btn primary" data-action="monitor-again">${icon("activity")}Check again</button><a class="btn subtle" href="#/errors">${icon("alert")}Errors</a><a class="btn subtle" href="#/audit">${icon("file")}Audit trail</a></div>
      </div>`;
    return {
      title: "Monitor",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>${icon("activity")}Monitor</h1>        <div class="lede">The office checks itself: whether the office answers, the last save, the last backup, the audit trail, faults from a phone, the sign-ins on file and the space used. One screen, seven answers.</div></div>
        <div class="actions"><a class="btn subtle" href="#/errors">${icon("alert")}Errors</a><a class="btn subtle" href="#/access-review">${icon("shield")}Access review</a></div>
      </div>
      ${head}
      ${rows}
      <div class="card mt18">
        <div class="card-head"><h3>${icon("activity")}The public status page</h3>${badge("Public", "muted")}</div>
        <p class="small muted">A customer who cannot get in can read <a href="#/status">Status</a>. It shows four checks and one line from you. Set the line when something is being fixed, and clear it when it is done.</p>
        <label class="field mt12"><span>What is being fixed</span>
          <input id="status-note" class="input" maxlength="200" autocomplete="off" placeholder="Work orders are slow. We are on it." />
        </label>
        <div class="btn-row mt12"><button class="btn primary" data-action="status-note-save">${icon("check")}Set the line</button><button class="btn subtle" data-action="status-note-clear">${icon("x")}Clear the line</button><a class="btn ghost" href="#/status">${icon("eye")}Open Status</a></div>
      </div>

      ${watchCard}

      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}What this screen is not</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>It is not an outside watch</b><div class="small muted">These seven checks run inside the office. If the office is down, they cannot answer. The outside watch is the separate check above: it runs on GitHub's machines and emails the owner when two passes fail.</div></div></div>
          <div class="setup-row"><div><b>This screen does not wake anyone</b><div class="small muted">Nothing is sent when a check here turns red. The outside watch sends the email on its own failed run; a red line on this screen still waits for a person to open it.</div></div></div>
          <div class="setup-row"><div><b>It keeps no history</b><div class="small muted">Each answer is about now. The audit trail and the backups are the record of what happened.</div></div></div>
        </div>
      </div>`
    };
  }
  var handlers31 = {
    "monitor-again": () => {
      monitorAskedAt = 0;
      monitorReport = null;
      render();
      openMonitor();
    }
  };
