  // files/js/views/errors.js
  /* Error tracking: a screen that breaks on a device writes one short line to
     the office, and the owner reads the list here. The point is to fix a fault
     from evidence, not from a story told over the phone. The list is short on
     purpose: fifty lines, the same message counted, never copied. */
  var errorRows = null;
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
      errorRows = list;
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
      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}What this list is not</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>It is not a monitor</b><div class="small muted">Nobody is woken at night by a line arriving. A person has to open this screen, or the fault waits.</div></div></div>
          <div class="setup-row"><div><b>It does not catch everything</b><div class="small muted">A browser that never loads the app cannot report. A request the office refuses in a polite way is not a fault and does not land here.</div></div></div>
          <div class="setup-row"><div><b>It holds no customer detail</b><div class="small muted">Only the message, the screen, the count, the person signed in and the browser. Nothing from a record.</div></div></div>
        </div>
      </div>`
    };
  }
  var handlers30 = {
    "errors-refresh": () => {
      errorRowsAskedAt = 0;
      errorRows = null;
      render();
      openErrorDesk();
    }
  };
