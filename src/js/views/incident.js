  // files/js/views/incident.js
  /* The incident plan: who checks, who writes to the customer, when the status page
     is set to "A fault is being fixed", and the one promise the office makes. It is
     a page rather than a document in a drawer, because a plan nobody can find at
     2 a.m. is not a plan. The promise is shown on the public Status page too. */
  var incidentPlan = null;
  var incidentAskedAt = 0;
  var INCIDENT_PROMISE = "We answer within one hour on a working day.";
  function openIncidentPlan() {
    if (get().role !== "admin") return;
    if (Date.now() - incidentAskedAt < 3e4) return;
    incidentAskedAt = Date.now();
    if (typeof incidentRead !== "function") return;
    incidentRead().then((plan) => {
      if (!plan) return;
      incidentPlan = plan;
      render();
    }).catch(() => null);
  }
  function incidentPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "Incident plan", eyebrow: "Controls", html: `<div class="page-head"><div><h1>${icon("alert")}Incident plan</h1><p class="muted">This page is for administrators.</p></div></div>` };
    }
    const plan = incidentPlan || {};
    const onCall = plan.onCall || s2.remote?.email || s2.profile?.email || "";
    const writer = plan.writer || onCall;
    const promise = plan.promise || INCIDENT_PROMISE;
    return {
      title: "Incident plan",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>${icon("alert")}Incident plan</h1><div class="lede">What the office does when something breaks, and the one promise we make.</div></div>
        <div class="actions"><a class="btn subtle" href="#/status">${icon("activity")}Public status</a><a class="btn subtle" href="#/monitor">${icon("activity")}Monitor</a></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("clock")}The promise</h3>${badge(plan.promise ? "Set" : "Default", plan.promise ? "ok" : "muted")}</div>
        <p class="lede">${esc(promise)}</p>
        <div class="tiny dim mt6">This line is shown on the public Status page, so a customer knows what to expect before they call. It is a promise about a reply, not about a fix: a fault can take longer than an hour to repair.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("users")}Who does what</h3></div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Job</th><th>Who</th></tr></thead><tbody>
          <tr><td>Checks the office</td><td>${esc(onCall)} — and the outside watch, which checks every five minutes and emails when two checks in a row fail.</td></tr>
          <tr><td>Sets the public line</td><td>${esc(onCall)}. Nobody else can set it.</td></tr>
          <tr><td>Writes to the customer</td><td>${esc(writer)}. One message when the fault is known, one when it is fixed. No customer is left to find out by trying again.</td></tr>
          <tr><td>Fixes it</td><td>${esc(onCall)}, with the person who owns the part that broke.</td></tr>
          <tr><td>Writes what happened</td><td>${esc(writer)}, within two working days, into the audit trail.</td></tr>
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}When the status page says “A fault is being fixed”</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>Two checks fail in a row</b><div class="small muted">The outside watch checks every five minutes. Two failures in a row is a fault, not a blip. The line goes up within fifteen minutes of the second failure.</div></div></div>
          <div class="setup-row"><div><b>Or a person cannot get in, and the office confirms it</b><div class="small muted">A customer calls, the office tries the same thing and it fails: the line goes up at once, before the cause is known.</div></div></div>
          <div class="setup-row"><div><b>The line says what is being fixed, in one sentence</b><div class="small muted">“Sign-in is slow. Records are safe. We are on it.” No fault message, no name, no amount, no address.</div></div></div>
          <div class="setup-row"><div><b>It comes down when the checks are fine again</b><div class="small muted">Not when the fix is written, but when the four checks on the Status page read fine. The audit trail keeps the time it went up and the time it came down.</div></div></div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}The six steps, in order</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>1. Notice</b><div class="small muted">The watch emails, or a person calls. Write down the time.</div></div></div>
          <div class="setup-row"><div><b>2. Say it in public</b><div class="small muted">Set the line on <a href="#/monitor">Monitor</a>. It shows on <a href="#/status">Status</a> at once, with the time it was set.</div></div></div>
          <div class="setup-row"><div><b>3. Write to the people affected</b><div class="small muted">One message: what is wrong, what still works, and that records are safe. Only the people affected.</div></div></div>
          <div class="setup-row"><div><b>4. Fix it</b><div class="small muted">One person owns the fix and says what they are doing, so two people do not change the same thing.</div></div></div>
          <div class="setup-row"><div><b>5. Say it is fixed</b><div class="small muted">Clear the line when the checks read fine. Write to the same people once more.</div></div></div>
          <div class="setup-row"><div><b>6. Write what happened</b><div class="small muted">Within two working days: what broke, how long it lasted, who was affected, and what changed so it cannot happen the same way.</div></div></div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("settings")}Set the names and the promise</h3></div>
        <div class="grid g2 mt12">
          <label class="field"><span>Who checks and sets the line</span><input id="inc-oncall" class="input" type="email" autocomplete="off" value="${esc(onCall)}" /></label>
          <label class="field"><span>Who writes to the customer</span><input id="inc-writer" class="input" type="email" autocomplete="off" value="${esc(writer)}" /></label>
        </div>
        <label class="field mt12"><span>The promise, in one line</span><input id="inc-promise" class="input" type="text" maxlength="120" value="${esc(promise)}" /></label>
        <div class="btn-row mt12"><button class="btn primary" data-action="incident-save">${icon("check")}Save the plan</button></div>
        <div class="tiny dim mt10">${plan.at ? `Last set ${esc(new Date(plan.at).toLocaleString())}${plan.by ? ` by ${esc(plan.by)}` : ""}.` : "Not set yet. The default promise is shown until it is saved."}</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("alert")}What this plan does not do</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>It is not a 24-hour promise</b><div class="small muted">The promise is one hour on a working day. A fault at night is seen when the watch emails, and answered in the morning.</div></div></div>
          <div class="setup-row"><div><b>It does not call anyone</b><div class="small muted">The watch sends an email. A phone call needs a person to make it, and that is written here as a step, not built as a feature.</div></div></div>
          <div class="setup-row"><div><b>It cannot promise a fix time</b><div class="small muted">The Status page says what is true now. It never says when a fault will be fixed, because that would be a guess.</div></div></div>
        </div>
      </div>`
    };
  }
  var handlers33 = {
    "incident-save": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can set the incident plan.", "warn");
      const onCall = String(document.getElementById("inc-oncall")?.value || "").trim().slice(0, 120);
      const writer = String(document.getElementById("inc-writer")?.value || "").trim().slice(0, 120);
      const promise = String(document.getElementById("inc-promise")?.value || "").trim().slice(0, 120);
      if (!onCall || !writer) return toast("Two names are needed", "Say who checks the office and who writes to the customer.", "warn");
      if (!promise) return toast("Write the promise", "One line, for example: We answer within one hour on a working day.", "warn");
      if (typeof incidentSave !== "function") return;
      const out = await incidentSave({ onCall, writer, promise });
      if (!out || !out.ok) return toast("The plan was not saved", (out && out.error) || "The office did not answer.", "warn");
      incidentPlan = { onCall, writer, promise, at: new Date().toISOString(), by: s2.remote?.email || "" };
      incidentAskedAt = 0;
      render();
      toast("The plan is saved", "The promise now shows on the public Status page.", "ok");
    }
  };
