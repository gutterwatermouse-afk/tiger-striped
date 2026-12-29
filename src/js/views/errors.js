  // files/js/views/errors.js
  /* Error tracking: a screen that breaks on a device writes one short line to
     the office, and the owner reads the list here. The point is to fix a fault
     from evidence, not from a story told over the phone. The list is short on
     purpose: fifty lines, the same message counted, never copied. */
  var errorRows = null;
  var errorSummary = null;
  var errorRowsAt = 0;
  var errorRowsAskedAt = 0;
  /* The desk asks the office when it opens: the list belongs to the office, not
     to one device, and a browser that is broken still has to be read from here. */
  function openErrorDesk() {
    if (get().role !== "admin") return;
    if (Date.now() - errorRowsAskedAt < 5e3) return;
    errorRowsAskedAt = Date.now();
    if (typeof errorList !== "function") return;
    errorList().then((list) => {
      if (!list) return;
      errorRows = Array.isArray(list.errors) ? list.errors : [];
      errorSummary = list.summary && typeof list.summary === "object" ? list.summary : null;
      errorRowsAt = Date.now();
      render();
    }).catch(() => null);
  }
  function errorsPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "Errors", eyebrow: "Controls", html: `<div class="page-head"><div><h1>${icon("alert")}Errors</h1><p class="muted">This desk is for administrators.</p></div></div>
      <div class="card mt18"><div class="note warn">${icon("lock")}Only an administrator can read the error list.</div></div>` };
    }
    const rows = Array.isArray(errorRows) ? errorRows : null;
    const total = rows ? rows.reduce((sum, row) => sum + Number(row.hits || 1), 0) : 0;
    const worst = rows && rows.length ? rows.reduce((a, b) => (Number(b.hits || 1) > Number(a.hits || 1) ? b : a)) : null;
    /* The weekly summary: the last seven days beside the seven before, from the
       lines the office holds. It waits for the answer, like the list itself. */
    const sum = errorSummary && typeof errorSummary === "object" ? errorSummary : null;
    const weekDays = sum && Array.isArray(sum.days) ? sum.days : [];
    const weekScreens = sum && Array.isArray(sum.screens) ? sum.screens : [];
    const dayName = (day) => {
      const d = new Date(`${day}T00:00:00Z`);
      return isNaN(d.getTime()) ? "" : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
    };
    let weekCard = "";
    if (rows !== null && sum) {
      const wk = Number(sum.week) || 0;
      const priorN = Number(sum.prior) || 0;
      const delta = wk - priorN;
      const trend = priorN === 0
        ? (wk === 0 ? "No faults in either week." : "No faults the week before.")
        : delta === 0 ? "The same as the week before."
        : `${Math.abs(delta)} ${delta > 0 ? "more" : "fewer"} than the week before.`;
      const lineCount = Number(sum.lines) || 0;
      const newCount = Number(sum.newLines) || 0;
      const screenCount = weekScreens.length;
      weekCard = `<div class="card mt18" id="errors-week">
        <div class="card-head"><h3>${icon("activity")}This week</h3>${badge(`${wk} fault${wk === 1 ? "" : "s"} in 7 days`, wk === 0 ? "ok" : wk <= 5 ? "warn" : "bad")}</div>
        <p class="small muted">The last 7 days, counted from the lines the office holds, beside the 7 days before. A fault is one message on one screen, counted each time a device sends it.</p>
        <div class="setup-list mt12">
          <div class="setup-row"><div><b>Last 7 days</b> ${badge(`${wk}`, wk === 0 ? "ok" : wk <= 5 ? "warn" : "bad")}<div class="small muted">${wk === 0 ? "No device reported a fault." : `${wk} fault${wk === 1 ? "" : "s"} from ${lineCount} line${lineCount === 1 ? "" : "s"} on ${screenCount} screen${screenCount === 1 ? "" : "s"}${newCount ? ` · ${newCount} seen for the first time` : ""}.`}</div></div></div>
          <div class="setup-row"><div><b>Week before</b> ${badge(`${priorN}`, "muted")}<div class="small muted">${priorN === 0 ? "No fault was reported in the 7 days before." : `${priorN} fault${priorN === 1 ? "" : "s"} in the 7 days before.`} ${trend}</div></div></div>
        </div>
        ${weekScreens.length ? `<div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Screen this week</th><th>Faults</th></tr></thead><tbody>${weekScreens.map((one) => `<tr><td class="mono small">${esc(one.where || "somewhere")}</td><td>${Number(one.hits) || 0}</td></tr>`).join("")}</tbody></table></div>` : ""}
        ${weekDays.length ? `<div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Day</th>${weekDays.map((d) => `<th>${esc(dayName(d.day))}<div class="tiny dim">${esc(String(d.day || "").slice(5))}</div></th>`).join("")}</tr></thead><tbody><tr><td class="small">Faults</td>${weekDays.map((d) => `<td>${Number(d.hits) || 0}</td>`).join("")}</tr></tbody></table></div>` : ""}
        <div class="tiny dim mt10">Only the last 50 lines are held, so the totals cover those lines. A fault counts when a device reports it: a page that never loads, or a person who gives up without an error, cannot be counted.</div>
      </div>`;
    }
    const body = rows === null
      ? `<div class="card mt18"><div class="note">The list comes from the office. It is being read now.</div></div>`
      : rows.length === 0
        ? `<div class="card mt18"><div class="card-head"><h3>${icon("check")}Nothing has broken</h3>${badge("Clear", "ok")}</div><p class="small muted">No device has sent a fault to the office. That is good news, and it is also the whole of the news: only a fault that the browser reports is on this list. A person who gives up without an error is not here.</p></div>`
        : `<div class="card mt18"><div class="card-head"><h3>${icon("alert")}What broke</h3>${badge(`${rows.length} line${rows.length === 1 ? "" : "s"} · ${total} time${total === 1 ? "" : "s"}`, worst && Number(worst.hits || 1) > 1 ? "warn" : "muted")}</div>
          <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Screen</th><th>What happened</th><th>Times</th><th>Last</th><th>Who</th></tr></thead><tbody>
          ${rows.map((row) => `<tr><td class="mono small">${esc(row.where || "somewhere")}</td><td><b>${esc(row.message || "")}</b><div class="tiny dim">${esc(row.kind || "script")}${row.agent ? ` · ${esc(String(row.agent).slice(0, 48))}` : ""}</div></td><td>${Number(row.hits || 1)}</td><td class="small">${esc(row.at ? new Date(row.at).toLocaleString() : "")}</td><td class="small">${esc(row.who || "signed out")}<div class="tiny dim">${esc(row.role || "")}</div></td></tr>`).join("")}
          </tbody></table></div>
          <div class="btn-row mt12"><button class="btn subtle" data-action="errors-refresh">${icon("activity")}Read the list again</button><a class="btn ghost" href="#/audit">${icon("file")}Audit trail</a></div>
          <div class="tiny dim mt10">The oldest line leaves when the fifty-first arrives. Each line holds a message, a screen, a count, the person and the browser, and nothing else: no customer name, no address, no amount.</div></div>`;
    return {
      title: "Errors",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>${icon("alert")}Errors</h1><div class="lede">When a screen breaks on someone's phone, the app writes one short line to the office. This is that list, so a fault is fixed from evidence instead of from a story.</div></div>
        <div class="actions"><a class="btn subtle" href="#/audit">${icon("file")}Audit trail</a><a class="btn subtle" href="#/access-review">${icon("shield")}Access review</a></div>
      </div>
      ${body}
      ${weekCard}
      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}What this list is not</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>It is not a monitor</b><div class="small muted">Nobody is woken at night by a line arriving. A person has to open this screen, or the fault waits.</div></div></div>
          <div class="setup-row"><div><b>It does not catch everything</b><div class="small muted">A browser that never loads the app cannot report. A request the office refuses in a polite way is not a fault and does not land here.</div></div></div>
          <div class="setup-row"><div><b>It counts the last 50 lines only</b><div class="small muted">The same message on the same screen is one line with a number of times. Older lines leave when newer ones arrive, and the weekly summary covers only the lines still held.</div></div></div>
          <div class="setup-row"><div><b>It holds no customer detail</b><div class="small muted">Only the message, the screen, the count, the person signed in and the browser. Nothing from a record.</div></div></div>
        </div>
      </div>`
    };
  }
  var handlers30 = {
    "errors-refresh": () => {
      errorRowsAskedAt = 0;
      errorRows = null;
      errorSummary = null;
      render();
      openErrorDesk();
    }
  };
