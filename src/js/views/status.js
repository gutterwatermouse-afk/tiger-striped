  // files/js/views/status.js
  /* The public status page. A customer who cannot get in has to be able to read
     this, so it answers without a sign-in and holds four checks and one note.
     It says one thing the rest of the app does not have to: this page comes from
     the office, so if the office is down, this page is down too. The outside watch
     is the one that tells you. */
  var statusReport = null;
  var statusAskedAt = 0;
  function openStatusPage() {
    if (Date.now() - statusAskedAt < 3e3) return;
    statusAskedAt = Date.now();
    if (typeof statusRead !== "function") return;
    statusRead().then((report) => {
      if (!report) return;
      statusReport = report;
      render();
    }).catch(() => null);
  }
  var statusKick = false;
  function statusPage() {
    /* A visitor who lands on this page directly, with no sign-in and no route
       change, still has to get the answer: the page asks once, after the draw. */
    if (!statusReport && !statusKick) {
      statusKick = true;
      setTimeout(() => {
        statusKick = false;
        openStatusPage();
      }, 0);
    }
    const report = statusReport;
    const checks = report && Array.isArray(report.checks) ? report.checks : null;
    const state = report ? report.state : "";
    const tone = state === "good" ? "ok" : state === "fault" ? "warn" : "muted";
    const headline = !report ? "Reading the office" : state === "good" ? "All good" : state === "fault" ? "A fault is being fixed" : "Worth a look";
    const line = !report
      ? "The office is being asked. This takes a second."
      : state === "good"
        ? "The office answered its own checks a moment ago. Records are being saved and a copy is kept."
        : state === "fault"
          ? report.note
          : "The office answers, but one of its own checks is not fine. The owner has been told.";
    return {
      title: "Status",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head">
        <div><h1>${icon("activity")}Status</h1><div class="lede">Whether the office is open. Four checks, in plain words, for anyone who needs to know before they call.</div></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon(state === "good" ? "check" : "alert")}${esc(headline)}</h3>${badge(report ? `Checked ${esc(new Date(report.at).toLocaleTimeString())}` : "Reading", tone)}</div>
        <p class="lede">${esc(line)}</p>
        ${report && report.noteAt ? `<div class="tiny dim mt6">Set ${esc(new Date(report.noteAt).toLocaleString())}${report.noteBy ? ` by ${esc(report.noteBy)}` : ""}.</div>` : ""}
        ${report && report.promise ? `<div class="tiny dim mt6">Our promise: ${esc(report.promise)}</div>` : ""}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("activity")}The four checks</h3></div>
        ${checks === null ? `<div class="note">The office is being asked. This takes a second.</div>` : `<div class="setup-list">
          ${checks.map((check) => `<div class="setup-row"><div><b>${esc(check.label)}</b> ${badge(check.state === "ok" ? "Fine" : check.state === "fail" ? "Wrong" : "Look", check.state === "ok" ? "ok" : check.state === "fail" ? "bad" : "warn")}<div class="small muted">${esc(check.detail)}</div></div></div>`).join("")}
        </div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}What this page cannot tell you</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>It comes from the office</b><div class="small muted">If the office is down, this page is down too, and you will see an error instead of these words. That is the honest limit of a page served by the thing it describes.</div></div></div>
          <div class="setup-row"><div><b>It is not a promise</b><div class="small muted">It says what is true now. It does not promise a time to fix, and it keeps no history of past faults.</div></div></div>
          <div class="setup-row"><div><b>It holds no customer detail</b><div class="small muted">No name, no address, no amount and no fault message is on this page. Four checks and one line from the owner.</div></div></div>
        </div>
      </div>

      <div class="btn-row mt18"><a class="btn subtle" href="#/welcome">${icon("home")}Back to the site</a><a class="btn ghost" href="#/security">${icon("shield")}Security</a></div>`
    };
  }
  var handlers32 = {
    "status-note-save": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can set the status page.", "warn");
      const note = String(document.getElementById("status-note")?.value || "").trim().slice(0, 200);
      if (!note) return toast("Write one line", "Say what is being fixed, in one line. To clear the note, press Clear.", "warn");
      if (typeof statusSet !== "function") return;
      const out = await statusSet(note);
      if (!out || !out.ok) return toast("The note was not set", (out && out.error) || "The office did not answer.", "warn");
      statusReport = null;
      statusAskedAt = 0;
      render();
      toast("The status page says so", "Anyone who opens Status now reads your line, with the time it was set.", "ok");
    },
    "status-note-clear": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can set the status page.", "warn");
      if (typeof statusSet !== "function") return;
      const out = await statusSet("");
      if (!out || !out.ok) return toast("The note was not cleared", (out && out.error) || "The office did not answer.", "warn");
      statusReport = null;
      statusAskedAt = 0;
      render();
      toast("The status page is clear", "Status reads All good again, if the four checks are fine.", "ok");
    }
  };
