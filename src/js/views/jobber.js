  // files/js/views/jobber.js
  /* Jobber sync: the office connects its Jobber account once, then customers
     and service addresses move both ways. New Tiger work orders go out as
     Jobber jobs, and Jobber jobs, quotes and invoices appear in a linked read
     view. Tokens and the Jobber client secret stay on the server. Conflicts
     are never guessed: each one waits here until a person picks the Tiger
     Striped value or the Jobber value. Signed webhooks wake this screen. */
  var JOBBER_UI = {
    status: null,
    error: "",
    loadedAt: 0,
    loading: false,
    running: false,
    flash: null,
    pushErrors: [],
    pullWarnings: [],
    autoKey: ""
  };
  var JOBBER_FIELD_LABELS = {
    name: "Name",
    email: "Email",
    phone: "Phone",
    address: "Service address",
    city: "City",
    postal: "Postal code"
  };
  function jobberWhen(value) {
    if (!value) return "Never";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleString();
  }
  function jobberSnap(value) {
    const v = String(value == null ? "" : value).trim();
    return v;
  }
  function jobberSame(a, b) {
    return jobberSnap(a).replace(/\s+/g, " ").toLowerCase() === jobberSnap(b).replace(/\s+/g, " ").toLowerCase();
  }
  function jobberBook(s2) {
    s2.roofing = s2.roofing && typeof s2.roofing === "object" ? s2.roofing : {};
    const jb = s2.roofing.jobber && typeof s2.roofing.jobber === "object" ? s2.roofing.jobber : {};
    jb.links = jb.links && typeof jb.links === "object" && !Array.isArray(jb.links) ? jb.links : {};
    jb.conflicts = Array.isArray(jb.conflicts) ? jb.conflicts : [];
    jb.jobs = Array.isArray(jb.jobs) ? jb.jobs : [];
    jb.quotes = Array.isArray(jb.quotes) ? jb.quotes : [];
    jb.invoices = Array.isArray(jb.invoices) ? jb.invoices : [];
    s2.roofing.jobber = jb;
    return jb;
  }
  function jobberSnapFromLocal(c) {
    return {
      name: jobberSnap(c.name),
      email: jobberSnap(c.email),
      phone: jobberSnap(c.phone),
      address: jobberSnap(c.address),
      city: jobberSnap(c.city),
      postalCode: jobberSnap(c.postal || c.postalCode)
    };
  }
  function jobberSnapFromRemote(r) {
    return {
      name: jobberSnap(r.name),
      email: jobberSnap(r.email),
      phone: jobberSnap(r.phone),
      address: jobberSnap(r.address),
      city: jobberSnap(r.city),
      postalCode: jobberSnap(r.postalCode)
    };
  }
  function jobberConflictId(localId, field) {
    return `${localId}|${field}`;
  }
  function jobberPutConflict(jb, customer, field, localValue, remoteValue) {
    const id = jobberConflictId(customer.id, field);
    const found = jb.conflicts.find((x) => x && x.id === id);
    const row = {
      id,
      localId: String(customer.id),
      field,
      name: jobberSnap(customer.name) || "Customer",
      local: jobberSnap(localValue),
      remote: jobberSnap(remoteValue),
      at: new Date().toISOString()
    };
    if (found) Object.assign(found, row);
    else jb.conflicts.unshift(row);
  }
  function jobberHasConflict(jb, localId) {
    return jb.conflicts.some((x) => x && String(x.localId) === String(localId));
  }
  function jobberPushPayload(customer, link) {
    return {
      localId: String(customer.id || ""),
      remoteId: link && link.remoteId ? String(link.remoteId) : String(customer.jobberId || ""),
      name: jobberSnap(customer.name),
      company: jobberSnap(customer.company),
      email: jobberSnap(customer.email),
      phone: jobberSnap(customer.phone),
      address: jobberSnap(customer.address),
      city: jobberSnap(customer.city),
      province: jobberSnap(customer.province),
      postalCode: jobberSnap(customer.postal || customer.postalCode),
      propertyId: link && link.propertyId ? String(link.propertyId) : "",
      remoteEmail: link && link.snapshot ? jobberSnap(link.snapshot.email) : "",
      remotePhone: link && link.snapshot ? jobberSnap(link.snapshot.phone) : ""
    };
  }
  function jobberMoney(value) {
    const n = Number(value) || 0;
    return typeof money === "function" ? money(n) : `$${n.toFixed(2)}`;
  }
  function jobberStatusTone(status) {
    const text = String(status || "").toLowerCase();
    if (/paid|complete|closed|archived/.test(text)) return "ok";
    if (/past due|overdue|late|awaiting|pending|draft/.test(text)) return "warn";
    return "muted";
  }
  function jobberMirrorCard(s2, jb) {
    const jobs = Array.isArray(jb.jobs) ? jb.jobs : [];
    const quotes = Array.isArray(jb.quotes) ? jb.quotes : [];
    const invoices = Array.isArray(jb.invoices) ? jb.invoices : [];
    const workOrders = s2.roofing && Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : [];
    const jobsHtml = jobs.length
      ? jobs.slice(0, 12).map((job2) => {
          const linked = job2.id ? workOrders.find((w) => w && String(w.jobberJobId || "") === String(job2.id)) : null;
          return `<div class="setup-row"><div><div><b>${esc(job2.number ? `Job ${job2.number}` : "Job")}</b> ${esc(job2.title || "")} ${linked ? badge(`Linked to ${esc(linked.id)}`, "tiger") : ""}</div><div class="small muted">${esc(job2.clientName || "Jobber client")}${job2.address ? ` \xB7 ${esc(job2.address)}${job2.city ? `, ${esc(job2.city)}` : ""}` : ""}${job2.updatedAt ? ` \xB7 ${esc(jobberWhen(job2.updatedAt))}` : ""}</div></div><div class="right">${badge(job2.status || "job", jobberStatusTone(job2.status))}<div class="small">${esc(jobberMoney(job2.total))}</div></div></div>`;
        }).join("") + (jobs.length > 12 ? `<div class="tiny dim mt6">${jobs.length - 12} more job${jobs.length - 12 === 1 ? "" : "s"} are kept from the last sync.</div>` : "")
      : `<div class="note mt8">No Jobber jobs in the last sync.</div>`;
    const quotesHtml = quotes.length
      ? quotes.slice(0, 12).map((quote) => `<div class="setup-row"><div><div><b>${esc(quote.number ? `Quote ${quote.number}` : "Quote")}</b> ${esc(quote.title || "")}</div><div class="small muted">${esc(quote.clientName || "Jobber client")}${quote.address ? ` \xB7 ${esc(quote.address)}` : ""}${quote.sentAt ? ` \xB7 Sent ${esc(jobberWhen(quote.sentAt))}` : quote.updatedAt ? ` \xB7 ${esc(jobberWhen(quote.updatedAt))}` : ""}</div></div><div class="right">${badge(quote.status || "quote", jobberStatusTone(quote.status))}<div class="small">${esc(jobberMoney(quote.total))}</div></div></div>`).join("")
      : `<div class="note mt8">No Jobber quotes in the last sync.</div>`;
    const invoicesHtml = invoices.length
      ? invoices.slice(0, 12).map((inv) => `<div class="setup-row"><div><div><b>${esc(inv.number ? `Invoice ${inv.number}` : "Invoice")}</b> ${esc(inv.subject || "")}</div><div class="small muted">${esc(inv.clientName || "Jobber client")}${inv.dueDate ? ` \xB7 Due ${esc(jobberWhen(inv.dueDate))}` : inv.issuedDate ? ` \xB7 Issued ${esc(jobberWhen(inv.issuedDate))}` : ""}</div></div><div class="right">${badge(inv.status || "invoice", jobberStatusTone(inv.status))}<div class="small">${esc(jobberMoney(inv.total))}${Number(inv.balance) > 0 && Number(inv.balance) !== Number(inv.total) ? `<span class="tiny dim"> \xB7 ${esc(jobberMoney(inv.balance))} open</span>` : ""}</div></div></div>`).join("")
      : `<div class="note mt8">No Jobber invoices in the last sync.</div>`;
    return `<div class="card mt18">
      <div class="card-head"><h3>${icon("file")}Jobs, quotes and invoices from Jobber</h3>${badge(`${jobs.length} job${jobs.length === 1 ? "" : "s"} \xB7 ${quotes.length} quote${quotes.length === 1 ? "" : "s"} \xB7 ${invoices.length} invoice${invoices.length === 1 ? "" : "s"}`, "muted")}</div>
      <p class="small muted">This is a read view from Jobber, refreshed by Sync now. Each job, quote and invoice is matched to the Tiger Striped customer file when one exists. Tiger Striped does not change Jobber jobs, quotes or invoices from this list.</p>
      <div class="tiny dim mt14"><b>Jobs</b></div>
      <div class="setup-list jb-mirror mt6">${jobsHtml}</div>
      <div class="tiny dim mt14"><b>Quotes</b></div>
      <div class="setup-list jb-mirror mt6">${quotesHtml}</div>
      <div class="tiny dim mt14"><b>Invoices</b></div>
      <div class="setup-list jb-mirror mt6">${invoicesHtml}</div>
    </div>`;
  }
  async function jobberStatusLoad(force = false) {
    if (JOBBER_UI.loading) return;
    if (!force && JOBBER_UI.loadedAt && Date.now() - JOBBER_UI.loadedAt < 5000) return;
    JOBBER_UI.loading = true;
    try {
      const res = await request("/jobber/status");
      if (res.status === 200 && res.data && res.data.ok) {
        JOBBER_UI.status = res.data;
        JOBBER_UI.error = "";
      } else {
        JOBBER_UI.error = res.data && res.data.error
          ? res.data.error
          : res.status === 0
            ? "This device cannot reach the office server right now, so Jobber status cannot be read."
            : `The Jobber status check answered ${res.status}.`;
      }
    } catch (err) {
      JOBBER_UI.error = "The app could not read the Jobber status.";
    } finally {
      JOBBER_UI.loading = false;
      JOBBER_UI.loadedAt = Date.now();
    }
    if (typeof parseHash === "function" && parseHash().route === "jobber" && typeof render === "function") render();
  }
  function jobberPage(param, query) {
    const s2 = get();
    if (s2.role !== "admin") {
      return {
        title: "Jobber sync",
        eyebrow: "Integrations",
        html: `<div class="page-head"><div><h1>${icon("send")}Jobber sync</h1><p class="muted">This screen is for administrators.</p></div></div>
        <div class="card mt18"><div class="note warn">${icon("lock")}Only an administrator can connect or sync Jobber.</div></div>`
      };
    }
    const params = new URLSearchParams(String(query || ""));
    if (params.get("jobber")) {
      if (params.get("jobber") === "connected") {
        JOBBER_UI.flash = { tone: "ok", text: "Jobber is connected. Press Sync now to move customers and work orders, and read jobs, quotes and invoices." };
      } else {
        JOBBER_UI.flash = { tone: "bad", text: `Jobber did not connect: ${params.get("message") || "the sign-in did not finish."}` };
      }
      try { history.replaceState(null, "", "#/jobber"); } catch (err) {}
    }
    if (!JOBBER_UI.status && !JOBBER_UI.loading && !JOBBER_UI.loadedAt) {
      setTimeout(() => { void jobberStatusLoad(false); }, 0);
    }
    const st = JOBBER_UI.status;
    const connected = Boolean(st && st.connected);
    const configured = Boolean(st && st.configured);
    const jb = jobberBook(s2);
    const conflicts = jb.conflicts || [];
    const linked = Object.keys(jb.links || {}).length;
    const flash = JOBBER_UI.flash;
    JOBBER_UI.flash = null;
    const last = st && st.lastResult ? st.lastResult : null;
    const log = st && Array.isArray(st.log) ? st.log : [];
    if (connected && Number(st.pendingEvents) > 0 && !JOBBER_UI.running) {
      const autoKey = `${st.lastWebhookAt || ""}|${st.pendingEvents}`;
      if (JOBBER_UI.autoKey !== autoKey) {
        JOBBER_UI.autoKey = autoKey;
        setTimeout(() => {
          if (JOBBER_UI.running || get().role !== "admin") return;
          if (typeof parseHash === "function" && parseHash().route !== "jobber") return;
          void jobberRunSync();
        }, 300);
      }
    }
    const statusBadge = !st
      ? badge(JOBBER_UI.error ? "Not read" : "Reading", JOBBER_UI.error ? "warn" : "muted")
      : !configured
        ? badge("Setup needed", "warn")
        : connected
          ? badge("Connected", "ok")
          : badge("Not connected", "muted");
    const flashHtml = flash ? `<div class="note ${flash.tone === "ok" ? "ok" : "bad"} mt14">${icon(flash.tone === "ok" ? "check" : "alert")} ${esc(flash.text)}</div>` : "";
    const errorHtml = JOBBER_UI.error ? `<div class="note warn mt14">${icon("alert")} ${esc(JOBBER_UI.error)} <button class="btn xs ghost" type="button" data-action="jobber-refresh">${icon("check")}Try again</button></div>` : "";
    const lastHtml = last
      ? `<div class="jb-stats mt14">
          ${stat({ k: "Read from Jobber", v: String(last.pulled || 0), s: "Clients in the batch" })}
          ${stat({ k: "Added here", v: String(last.created || 0), s: "New local customer files" })}
          ${stat({ k: "Updated here", v: String(last.updated || 0), s: "Jobber changes applied" })}
          ${stat({ k: "Sent to Jobber", v: String(last.pushed || 0), s: "New or changed clients" })}
          ${stat({ k: "Jobs sent", v: String(last.jobsSent || 0), s: "New work orders in Jobber" })}
          ${stat({ k: "Conflicts", v: String(conflicts.length || last.conflicts || 0), s: "Waiting for a person" })}
        </div>
        <div class="tiny dim mt8">Last sync read ${Number(last.jobsRead) || 0} job${Number(last.jobsRead) === 1 ? "" : "s"}, ${Number(last.quotesRead) || 0} quote${Number(last.quotesRead) === 1 ? "" : "s"} and ${Number(last.invoicesRead) || 0} invoice${Number(last.invoicesRead) === 1 ? "" : "s"} from Jobber.</div>`
      : "";
    const setupDetails = st
      ? `<div class="card mt14">
          <div class="card-head"><h3>${icon("settings")}Jobber app settings</h3>${badge(`API ${esc(st.apiVersion || "2026-09-25")}`, "muted")}</div>
          <p class="small muted">Jobber sync uses a Jobber Developer Center app. The server needs these values. After a change, restart the server or deploy the app again. The client secret never reaches this screen.</p>
          <div class="setup-list mt10">
            <div class="setup-row"><div><b>Server values</b><div class="small muted"><code class="mono">JOBBER_CLIENT_ID</code> and <code class="mono">JOBBER_CLIENT_SECRET</code> are required. <code class="mono">TSF_SECRET_KEY</code> encrypts the stored sign-in keys on the server. <code class="mono">JOBBER_API_VERSION</code> is optional and defaults to 2026-09-25.</div></div></div>
            <div class="setup-row"><div><b>Redirect address</b><div class="small muted">Add this exact address in the Jobber app. Select <b>read and write</b> for Clients, Properties and Jobs, and <b>read</b> for Quotes and Invoices. If scopes are added later, connect the account again.</div><div class="jb-copy mt6"><code class="mono">${esc(st.redirectUri || "")}</code><button class="btn xs subtle" type="button" data-action="jobber-copy-redirect">${icon("file")}Copy</button></div></div></div>
            <div class="setup-row"><div><b>Webhook address</b><div class="small muted">Optional. Add this address in the Jobber app for client, job, quote and invoice events. Jobber signs each notice with the client secret. A valid notice makes this page sync when an administrator opens it.</div><div class="jb-copy mt6"><code class="mono">${esc(st.webhookUrl || "")}</code><button class="btn xs subtle" type="button" data-action="jobber-copy-webhook">${icon("file")}Copy</button></div></div></div>
          </div>
        </div>`
      : "";
    const connectionCard = !st && !JOBBER_UI.error
      ? `<div class="card mt18"><div class="note">Reading the Jobber connection. This takes a second.</div></div>`
      : !configured
        ? `<div class="card mt18">
            <div class="card-head"><h3>${icon("lock")}Connect Jobber on the server first</h3>${statusBadge}</div>
            <div class="note warn">${icon("alert")} Jobber sync is built, but this server does not have a Jobber app key yet. Add the two server values below, then come back here and press Connect Jobber.</div>
            <div class="btn-row mt14"><button class="btn ghost" type="button" data-action="jobber-refresh">${icon("check")}Check again</button></div>
          </div>${setupDetails}`
        : !connected
          ? `<div class="card mt18">
              <div class="card-head"><h3>${icon("send")}Connect your Jobber account</h3>${statusBadge}</div>
              <p class="small muted">You will sign in at Jobber and approve access. Tiger Striped stores the sign-in keys on the server and never shows them in the browser. This connection is for the office only.</p>
              <div class="btn-row mt14">
                <a class="btn primary" href="/api/jobber/connect">${icon("send")}Connect Jobber</a>
                <button class="btn ghost" type="button" data-action="jobber-refresh">${icon("check")}Refresh status</button>
              </div>
              <div class="tiny dim mt10">After you connect: customers and service addresses move both ways, new work orders go to Jobber as jobs, and Jobber jobs, quotes and invoices appear in a linked read view.</div>
            </div>${setupDetails}`
          : `<div class="card mt18">
              <div class="card-head"><h3>${icon("check")}Connected to ${esc(st.accountName || "Jobber")}</h3>${statusBadge}</div>
              <div class="setup-list mt10">
                <div class="setup-row"><div><b>Account</b><div class="small muted">${esc(st.accountName || "Jobber account")}${st.accountId ? ` · ${esc(st.accountId)}` : ""}</div></div></div>
                <div class="setup-row"><div><b>Connected</b><div class="small muted">${esc(jobberWhen(st.connectedAt))}</div></div></div>
                <div class="setup-row"><div><b>Last sync</b><div class="small muted">${esc(jobberWhen(st.lastSyncAt))}</div></div></div>
                <div class="setup-row"><div><b>Webhooks</b><div class="small muted">${Number(st.pendingEvents) > 0 ? `${st.pendingEvents} change notice${st.pendingEvents === 1 ? "" : "s"} queued. This page starts a sync now.` : st.lastWebhookAt ? `Last signed notice ${jobberWhen(st.lastWebhookAt)}.` : "No notices yet. Add the webhook address below in Jobber Developer Center."}</div></div></div>
                <div class="setup-row"><div><b>Sign-in storage</b><div class="small muted">${st.encrypted ? "The Jobber sign-in keys are encrypted on the server and never sent to this screen." : "The sign-in keys stay on the server, but TSF_SECRET_KEY is not set, so they are not encrypted. Add TSF_SECRET_KEY on the server."}</div></div></div>
              </div>
              ${lastHtml}
              ${Number(st.pendingEvents) > 0 ? `<div class="note mt14">${icon("send")} Jobber sent ${st.pendingEvents} change notice${st.pendingEvents === 1 ? "" : "s"}. Sync starts when this page opens.</div>` : ""}
              ${JOBBER_UI.pushErrors.length ? `<div class="note bad mt14">${icon("alert")} Some items did not reach Jobber:<ul class="jb-error-list">${JOBBER_UI.pushErrors.slice(0, 6).map((line) => `<li>${esc(line)}</li>`).join("")}</ul></div>` : ""}
              ${JOBBER_UI.pullWarnings.length ? `<div class="note warn mt14">${icon("alert")} <b>Some Jobber lists were not read.</b> Check that the Jobber app has Clients, Properties and Jobs (read and write) and Quotes and Invoices (read) selected, then connect the account again. The other lists still sync.<ul class="jb-error-list">${JOBBER_UI.pullWarnings.slice(0, 6).map((line) => `<li>${esc(line)}</li>`).join("")}</ul></div>` : ""}
              <div class="btn-row mt14">
                <button class="btn primary" type="button" data-action="jobber-sync-open" ${JOBBER_UI.running ? "disabled" : ""}>${icon("send")}${JOBBER_UI.running ? "Syncing..." : "Sync now"}</button>
                <button class="btn ghost" type="button" data-action="jobber-refresh">${icon("check")}Refresh status</button>
                <button class="btn ghost" type="button" data-action="jobber-disconnect">${icon("logout")}Disconnect</button>
              </div>
              <div class="tiny dim mt10">Sync now reads Jobber clients, jobs, quotes and invoices first, then sends new or changed Tiger Striped customers and new work orders to Jobber. A valid webhook starts the next sync when this page opens.</div>
            </div>
            <div class="card mt18">
              <div class="card-head"><h3>${icon("file")}What syncs</h3>${badge("Customers, jobs, quotes and invoices", "tiger")}</div>
              <div class="pricing-includes-grid">
                <div>${icon("check")}<span><b>Customers both ways.</b> Name, email, phone and service address move both ways, up to 1,000 clients per sync. Archived Jobber clients are skipped.</span></div>
                <div>${icon("check")}<span><b>New Jobber clients come in.</b> A client that is not here yet becomes a customer file with source Jobber.</span></div>
                <div>${icon("check")}<span><b>New Tiger customers go out.</b> Customers without a Jobber link are created in Jobber.</span></div>
                <div>${icon("check")}<span><b>Work orders go out as jobs.</b> A work order with a linked customer and a price is created in Jobber once. Later edits do not overwrite Jobber.</span></div>
                <div>${icon("check")}<span><b>Jobs, quotes and invoices come in.</b> Each sync reads up to 1,000 of each and matches them to the customer file. The list below shows 12 of each. This view is read-only.</span></div>
                <div>${icon("check")}<span><b>Signed webhooks.</b> Jobber signs each change notice with the app secret. The server checks the signature and queues a sync.</span></div>
                <div>${icon("check")}<span><b>Conflicts wait for you.</b> If both sides changed the same customer field, nothing is overwritten until a person picks a value.</span></div>
              </div>
              <div class="note mt14">${icon("alert")} <b>Limits to know:</b> Jobber jobs, quotes and invoices are read into this screen only; Tiger Striped does not edit them in Jobber. Only new Tiger work orders are sent. If Jobber does not allow one list, the other lists still sync and a warning names the list. The copy-and-paste handoff still works on every estimate and work order.</div>
            </div>${setupDetails}`;
    const mirrorHtml = jobberMirrorCard(s2, jb);
    const conflictsHtml = `
      <div class="card mt18" id="jobber-conflicts">
        <div class="card-head"><h3>${icon("alert")}Conflicts</h3>${badge(`${conflicts.length} waiting`, conflicts.length ? "warn" : "muted")}</div>
        <p class="small muted">A conflict means Tiger Striped and Jobber both have different values for the same customer field. Pick the value to keep. Use Tiger sends that value to Jobber; Use Jobber changes the value here.</p>
        ${conflicts.length
          ? `<div class="jb-conflict-list mt10">${conflicts.map((c) => `<div class="jb-conflict">
              <div class="jb-conflict-head"><b>${esc(c.name || "Customer")}</b> ${badge(JOBBER_FIELD_LABELS[c.field] || c.field, "muted")}<span class="tiny dim">${esc(jobberWhen(c.at))}</span></div>
              <div class="jb-conflict-values">
                <div><div class="tiny dim">Tiger Striped</div><div class="small">${esc(c.local || "(empty)")}</div><button class="btn xs subtle mt6" type="button" data-action="jobber-use-tiger" data-id="${esc(c.id)}">${icon("check")}Use Tiger</button></div>
                <div><div class="tiny dim">Jobber</div><div class="small">${esc(c.remote || "(empty)")}</div><button class="btn xs subtle mt6" type="button" data-action="jobber-use-jobber" data-id="${esc(c.id)}">${icon("check")}Use Jobber</button></div>
              </div>
            </div>`).join("")}</div>`
          : `<div class="note ok mt10">${icon("check")} No conflicts. When both sides change the same field, it will wait here instead of overwriting a value.</div>`}
      </div>`;
    const logHtml = `
      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}Sync log</h3><div class="right">${badge(`${linked} linked customer${linked === 1 ? "" : "s"}`, "muted")}<button class="btn xs ghost" type="button" data-action="jobber-refresh">${icon("check")}Refresh</button></div></div>
        ${log.length
          ? `<div class="setup-list mt8">${log.slice(0, 15).map((line) => `<div class="setup-row"><div><div><b>${esc(line.event || "sync")}</b> ${badge(line.level === "error" ? "Error" : line.level === "ok" ? "Done" : "Log", line.level === "error" ? "bad" : line.level === "ok" ? "ok" : "muted")}</div><div class="small muted">${esc(line.message || "")}</div><div class="tiny dim">${esc(jobberWhen(line.at))}</div></div></div>`).join("")}</div>`
          : `<div class="note mt10">No sync yet. The log keeps the last 25 events, newest first.</div>`}
      </div>`;
    return {
      title: "Jobber sync",
      eyebrow: "Tiger Striped · Integrations",
      html: `
      <div class="page-head">
        <div><h1>${icon("send")}Jobber sync</h1><div class="lede">Connect Jobber once. Customers and service addresses move both ways, new work orders become Jobber jobs, and Jobber jobs, quotes and invoices appear in a linked view. A conflict list waits for a person and the log keeps every run.</div></div>
        <div class="actions"><button class="btn ghost" type="button" data-action="jobber-refresh">${icon("check")}Refresh</button><a class="btn ghost" href="#/today">${icon("home")}Back to Today</a></div>
      </div>
      ${flashHtml}
      ${errorHtml}
      ${connectionCard}
      ${mirrorHtml}
      ${conflictsHtml}
      ${logHtml}
      <div class="note mt18">${icon("shield")} The Jobber client secret and sign-in keys stay on the server. The browser only sees connection status, counts, records and the conflict values shown here. Nothing is sent to Jobber unless an administrator connects the account and presses Sync now, or a signed webhook queues a sync and an administrator opens this page.</div>`
    };
  }
  async function jobberRunSync() {
    const s2 = get();
    if (s2.role !== "admin") {
      toast("Admins only", "Only an administrator can sync Jobber.", "warn");
      return;
    }
    if (JOBBER_UI.running) return;
    JOBBER_UI.running = true;
    JOBBER_UI.pushErrors = [];
    JOBBER_UI.pullWarnings = [];
    render();
    try {
      const pull = await request("/jobber/pull", { method: "POST" });
      if (pull.status !== 200 || !pull.data || !pull.data.ok) {
        throw new Error(pull.data && pull.data.error ? pull.data.error : pull.status === 0 ? "The office server could not be reached." : `Jobber pull answered ${pull.status}.`);
      }
      const remoteClients = Array.isArray(pull.data.clients) ? pull.data.clients : [];
      const remoteJobs = Array.isArray(pull.data.jobs) ? pull.data.jobs : [];
      const remoteQuotes = Array.isArray(pull.data.quotes) ? pull.data.quotes : [];
      const remoteInvoices = Array.isArray(pull.data.invoices) ? pull.data.invoices : [];
      JOBBER_UI.pullWarnings = (Array.isArray(pull.data.warnings) ? pull.data.warnings : []).map((w) => `${String(w && w.kind || "Jobber")}: ${String(w && w.error || "could not be read")}`);
      const s3 = get();
      const jb = jobberBook(s3);
      s3.customers = Array.isArray(s3.customers) ? s3.customers : [];
      const customers = s3.customers;
      const links = jb.links;
      const now = new Date().toISOString();
      let created = 0;
      let updated = 0;
      const pushIds = new Set();
      const linkByRemote = {};
      Object.keys(links).forEach((lid) => {
        const link = links[lid];
        if (link && link.remoteId) linkByRemote[String(link.remoteId)] = lid;
      });
      for (const r of remoteClients) {
        if (!r || !r.remoteId) continue;
        let local = null;
        const linkedId = linkByRemote[String(r.remoteId)];
        if (linkedId) local = customers.find((c) => c && String(c.id) === String(linkedId)) || null;
        if (!local && r.email) local = customers.find((c) => c && jobberSnap(c.email) && jobberSame(c.email, r.email)) || null;
        if (!local && r.name && r.address) local = customers.find((c) => c && jobberSame(c.name, r.name) && jobberSnap(c.address) && jobberSame(c.address, r.address)) || null;
        if (!local) local = customers.find((c) => c && c.jobberId && String(c.jobberId) === String(r.remoteId)) || null;
        if (!local) {
          const id = typeof nextCustomerId === "function" ? nextCustomerId() : `CUST-${Date.now()}`;
          local = {
            id,
            name: jobberSnap(r.name) || "Jobber client",
            email: jobberSnap(r.email),
            phone: jobberSnap(r.phone),
            address: jobberSnap(r.address),
            city: jobberSnap(r.city) || "Calgary",
            postal: jobberSnap(r.postalCode),
            since: String(new Date().getFullYear()),
            source: "Jobber",
            jobberId: r.remoteId,
            jobberSyncedAt: now
          };
          if (jobberSnap(r.province)) local.province = jobberSnap(r.province);
          customers.push(local);
          links[String(local.id)] = { remoteId: r.remoteId, propertyId: r.propertyId || "", snapshot: jobberSnapFromRemote(r), syncedAt: now };
          created += 1;
          continue;
        }
        local.jobberId = r.remoteId;
        let link = links[String(local.id)] && String(links[String(local.id)].remoteId) === String(r.remoteId) ? links[String(local.id)] : null;
        if (!link) {
          let differs = false;
          for (const [localKey, remoteKey] of [["name", "name"], ["email", "email"], ["phone", "phone"], ["address", "address"], ["city", "city"], ["postal", "postalCode"]]) {
            const lv = jobberSnap(local[localKey]);
            const rv = jobberSnap(r[remoteKey]);
            if (!jobberSame(lv, rv)) {
              jobberPutConflict(jb, local, localKey, lv, rv);
              differs = true;
            }
          }
          links[String(local.id)] = { remoteId: r.remoteId, propertyId: r.propertyId || "", snapshot: jobberSnapFromRemote(r), syncedAt: differs ? "" : now };
          local.jobberSyncedAt = differs ? "" : now;
          continue;
        }
        link.propertyId = r.propertyId || link.propertyId || "";
        let localChanged = false;
        for (const [localKey, remoteKey] of [["name", "name"], ["email", "email"], ["phone", "phone"], ["address", "address"], ["city", "city"], ["postal", "postalCode"]]) {
          const base = jobberSnap(link.snapshot ? link.snapshot[remoteKey] : "");
          const lv = jobberSnap(local[localKey]);
          const rv = jobberSnap(r[remoteKey]);
          const lDiff = !jobberSame(lv, base);
          const rDiff = !jobberSame(rv, base);
          if (!lDiff && !rDiff) continue;
          if (lDiff && rDiff) {
            if (jobberSame(lv, rv)) {
              link.snapshot[remoteKey] = lv;
            } else {
              jobberPutConflict(jb, local, localKey, lv, rv);
            }
          } else if (rDiff) {
            if (localKey === "postal") local.postal = rv;
            else local[localKey] = rv;
            link.snapshot[remoteKey] = rv;
            updated += 1;
          } else if (lDiff) {
            localChanged = true;
          }
        }
        if (localChanged) pushIds.add(String(local.id));
      }
      /* Any conflict left for a customer blocks a push, so a waiting choice is
         not quietly overwritten by the Tiger Striped side. */
      const ready = customers.filter((c) => c && c.id && !jobberHasConflict(jb, c.id));
      for (const c of ready) {
        if (!links[String(c.id)]) pushIds.add(String(c.id));
      }
      for (const c of customers) {
        if (c && c.id && jobberHasConflict(jb, c.id)) pushIds.delete(String(c.id));
      }
      const batch = customers.filter((c) => c && c.id && pushIds.has(String(c.id))).slice(0, 100);
      let pushed = 0;
      if (batch.length) {
        const payload = {
          clients: batch.map((c) => jobberPushPayload(c, links[String(c.id)] || null))
        };
        const res = await request("/jobber/push", { method: "POST", body: payload });
        if (res.status !== 200 || !res.data || !res.data.ok) {
          throw new Error(res.data && res.data.error ? res.data.error : `Jobber push answered ${res.status}.`);
        }
        const rows = Array.isArray(res.data.clients) ? res.data.clients : [];
        for (const row of rows) {
          const c = customers.find((x) => x && String(x.id) === String(row.localId));
          if (!c) continue;
          if (!row.ok) {
            JOBBER_UI.pushErrors.push(`${c.name || c.id}: ${row.error || "Jobber refused this client."}`);
            continue;
          }
          pushed += 1;
          c.jobberId = row.remoteId;
          c.jobberSyncedAt = row.pushedAt || now;
          const oldLink = links[String(c.id)] || {};
          links[String(c.id)] = {
            remoteId: String(row.remoteId),
            propertyId: row.remote && row.remote.propertyId ? String(row.remote.propertyId) : oldLink.propertyId || "",
            snapshot: jobberSnapFromLocal(c),
            syncedAt: now
          };
        }
      }
      /* Build the read view from this pull. Quote and invoice rows are never
         changed here; they stay linked to the matching local customer id. */
      const customerIdByRemote = {};
      Object.keys(links).forEach((lid) => {
        const link = links[lid];
        if (link && link.remoteId) customerIdByRemote[String(link.remoteId)] = String(lid);
      });
      customers.forEach((c) => {
        if (c && c.id && c.jobberId && !customerIdByRemote[String(c.jobberId)]) customerIdByRemote[String(c.jobberId)] = String(c.id);
      });
      const withCustomer = (row) => ({ ...row, localCustomerId: customerIdByRemote[String(row.clientRemoteId || "")] || "" });
      const jobsPulled = remoteJobs.length;
      const quotesPulled = remoteQuotes.length;
      const invoicesPulled = remoteInvoices.length;
      jb.jobs = remoteJobs.map(withCustomer);
      jb.quotes = remoteQuotes.map(withCustomer);
      jb.invoices = remoteInvoices.map((inv) => ({
        ...inv,
        localCustomerId: customerIdByRemote[String(inv.clientRemoteId || "")] || "",
        localWorkOrderId: (() => {
          const w = (Array.isArray(s3.roofing.workOrders) ? s3.roofing.workOrders : []).find((x) => x && x.jobberJobId && Array.isArray(inv.jobIds) && inv.jobIds.includes(String(x.jobberJobId)));
          return w ? String(w.id) : "";
        })()
      }));
      jb.mirrorAt = pull.data.readAt || now;

      /* New Tiger work orders become Jobber jobs once. A work order needs a
         linked Jobber customer and a price. Later edits do not overwrite the
         Jobber job, so a person can finish scheduling and invoicing there. */
      let jobsSent = 0;
      const workOrders = Array.isArray(s3.roofing.workOrders) ? s3.roofing.workOrders : [];
      const jobBatch = [];
      for (const w of workOrders) {
        if (!w || !w.id || w.jobberJobId) continue;
        const stateWord = String(w.status || "").toLowerCase();
        if (stateWord === "draft" || stateWord === "archived" || stateWord === "cancelled") continue;
        const amount = Number(w.estimate || w.quotePrice || 0);
        if (!(amount > 0)) continue;
        const customer = customers.find((c) => {
          if (!c || !c.id) return false;
          const link = links[String(c.id)];
          if (!link || !link.remoteId) return false;
          if (w.customerEmail && c.email && jobberSame(c.email, w.customerEmail)) return true;
          return Boolean(w.customer && c.name && jobberSame(c.name, w.customer));
        });
        if (!customer) continue;
        jobBatch.push({ w, customer, link: links[String(customer.id)] });
        if (jobBatch.length >= 50) break;
      }
      if (jobBatch.length) {
        const jobPayload = {
          jobs: jobBatch.map(({ w, customer, link }) => ({
            localId: String(w.id),
            clientRemoteId: String(link.remoteId),
            clientLocalId: String(customer.id || ""),
            propertyId: link.propertyId ? String(link.propertyId) : "",
            title: String(w.title || w.address || `Work order ${w.id}`),
            instructions: [w.scope, w.notes, w.address ? `${w.address}${w.city ? `, ${w.city}` : ""}` : ""].filter(Boolean).join(" · "),
            estimate: Number(w.estimate || w.quotePrice || 0),
            clientName: String(customer.name || w.customer || ""),
            address: String(w.address || ""),
            city: String(w.city || "")
          }))
        };
        try {
          const jobRes = await request("/jobber/push-jobs", { method: "POST", body: jobPayload });
          if (jobRes.status !== 200 || !jobRes.data || !jobRes.data.ok) {
            JOBBER_UI.pushErrors.push(`Work orders: ${jobRes.data && jobRes.data.error ? jobRes.data.error : `Jobber job push answered ${jobRes.status}.`}`);
          } else {
            const rows = Array.isArray(jobRes.data.jobs) ? jobRes.data.jobs : [];
            for (const row of rows) {
              const entry = jobBatch.find((x) => String(x.w.id) === String(row.localId));
              if (!entry) continue;
              if (!row.ok) {
                JOBBER_UI.pushErrors.push(`${entry.w.id}: ${row.error || "Jobber refused this work order."}`);
                continue;
              }
              jobsSent += 1;
              entry.w.jobberJobId = String(row.remoteId);
              entry.w.jobberJobNumber = String(row.number || "");
              entry.w.jobberJobStatus = String(row.status || "");
              entry.w.jobberSyncedAt = jobRes.data.pushedAt || now;
              jb.jobs.unshift({
                id: String(row.remoteId),
                number: String(row.number || ""),
                title: String(row.title || entry.w.title || ""),
                status: String(row.status || ""),
                total: Number(row.total) || Number(entry.w.estimate) || 0,
                invoicedTotal: 0,
                startAt: "",
                endAt: "",
                completedAt: "",
                createdAt: jobRes.data.pushedAt || now,
                updatedAt: jobRes.data.pushedAt || now,
                clientRemoteId: String(entry.link.remoteId || ""),
                clientName: String(entry.customer.name || entry.w.customer || ""),
                propertyId: String(entry.link.propertyId || ""),
                address: String(entry.w.address || ""),
                city: String(entry.w.city || ""),
                province: "",
                postalCode: "",
                localCustomerId: String(entry.customer.id || "")
              });
            }
          }
        } catch (err) {
          JOBBER_UI.pushErrors.push(`Work orders: ${String(err && err.message ? err.message : err)}`);
        }
      }
      save();
      const result = {
        pulled: remoteClients.length,
        created,
        updated,
        pushed,
        conflicts: jb.conflicts.length,
        errors: JOBBER_UI.pushErrors.length + JOBBER_UI.pullWarnings.length,
        jobsRead: jobsPulled,
        quotesRead: quotesPulled,
        invoicesRead: invoicesPulled,
        jobsSent
      };
      const logRes = await request("/jobber/log", {
        method: "POST",
        body: {
          level: result.errors ? "warn" : "ok",
          event: "sync",
          message: `Read ${result.pulled} clients, added ${result.created}, updated ${result.updated}, sent ${result.pushed}, ${result.conflicts} conflict${result.conflicts === 1 ? "" : "s"} open · jobs read ${result.jobsRead}, quotes read ${result.quotesRead}, invoices read ${result.invoicesRead} · jobs sent ${result.jobsSent}.`,
          result
        }
      });
      if (logRes.status === 200 && logRes.data && logRes.data.ok) {
        JOBBER_UI.loadedAt = 0;
        await jobberStatusLoad(true);
      }
      toast(
        result.errors ? "Sync finished with some errors" : "Jobber sync finished",
        `Read ${result.pulled} clients · added ${result.created} · updated ${result.updated} · sent ${result.pushed} · jobs sent ${result.jobsSent} · ${result.conflicts} conflict${result.conflicts === 1 ? "" : "s"}`,
        result.errors ? "warn" : "ok"
      );
    } catch (err) {
      JOBBER_UI.pushErrors = [];
      JOBBER_UI.pullWarnings = [];
      JOBBER_UI.error = String(err && err.message ? err.message : err);
      toast("Jobber sync stopped", JOBBER_UI.error, "bad");
    } finally {
      JOBBER_UI.running = false;
      render();
    }
  }
  function openJobberSyncConfirm() {
    const s2 = get();
    if (s2.role !== "admin") return;
    if (JOBBER_UI.running) return;
    const count = (Array.isArray(s2.customers) ? s2.customers : []).length;
    const workOrders = s2.roofing && Array.isArray(s2.roofing.workOrders) ? s2.roofing.workOrders : [];
    openModal({
      title: "Sync customers and jobs with Jobber?",
      subtitle: "Customers both ways, work orders to Jobber, jobs quotes and invoices in",
      action: "jobber-sync-run",
      submitLabel: "Run sync",
      hideCancel: false,
      body: `
      <div class="note">${icon("send")} Sync reads Jobber clients, jobs, quotes and invoices first, then sends new or changed Tiger Striped customers and new work orders to Jobber. Your office has ${count} customer file${count === 1 ? "" : "s"} and ${workOrders.length} work order${workOrders.length === 1 ? "" : "s"}. New work orders need a linked Jobber customer and a price. Both-side customer changes become conflicts instead of overwriting.</div>
      <div class="small muted mt14">This sync covers customers and service addresses both ways, new work orders as Jobber jobs, and a read view of Jobber jobs, quotes and invoices. Signed webhooks queue the next sync. Nothing is deleted in either system.</div>`
    });
  }
  function openJobberDisconnectConfirm() {
    if (get().role !== "admin") return;
    openModal({
      title: "Disconnect Jobber?",
      subtitle: "Stored sign-in keys are removed from the server",
      action: "jobber-disconnect-confirm",
      submitLabel: "Disconnect",
      hideCancel: false,
      body: `<div class="note warn">${icon("alert")} Sync stops and the stored sign-in keys are deleted from the server. Customer files, links and conflicts already in Tiger Striped stay where they are. You can connect the account again later.</div>`
    });
  }
  async function jobberResolveConflict(id, side) {
    const s2 = get();
    if (s2.role !== "admin") {
      toast("Admins only", "Only an administrator can resolve Jobber conflicts.", "warn");
      return;
    }
    const jb = jobberBook(s2);
    const index = jb.conflicts.findIndex((x) => x && String(x.id) === String(id));
    if (index < 0) return;
    const conflict = jb.conflicts[index];
    const customer = (s2.customers || []).find((c) => c && String(c.id) === String(conflict.localId));
    if (!customer) {
      jb.conflicts.splice(index, 1);
      save();
      render();
      return;
    }
    const remoteKey = conflict.field === "postal" ? "postalCode" : conflict.field;
    const link = jb.links[String(customer.id)] || null;
    if (side === "jobber") {
      if (conflict.field === "postal") customer.postal = conflict.remote;
      else customer[conflict.field] = conflict.remote;
      if (link && link.snapshot) link.snapshot[remoteKey] = conflict.remote;
      customer.jobberSyncedAt = new Date().toISOString();
      jb.conflicts.splice(index, 1);
      save();
      toast("Jobber value kept", `${customer.name || "Customer"} · ${JOBBER_FIELD_LABELS[conflict.field] || conflict.field} now matches Jobber.`, "ok");
      render();
      return;
    }
    if (!link || !link.remoteId) {
      if (conflict.field === "postal") customer.postal = conflict.local;
      else customer[conflict.field] = conflict.local;
      if (link && link.snapshot) link.snapshot[remoteKey] = conflict.local;
      jb.conflicts.splice(index, 1);
      save();
      render();
      return;
    }
    JOBBER_UI.running = true;
    render();
    try {
      const res = await request("/jobber/push", { method: "POST", body: { clients: [jobberPushPayload(customer, link)] } });
      const row = res.status === 200 && res.data && Array.isArray(res.data.clients) ? res.data.clients[0] : null;
      if (!row || !row.ok) {
        const why = row && row.error ? row.error : res.data && res.data.error ? res.data.error : "Jobber refused the change.";
        toast("Tiger value not sent yet", why, "bad");
        return;
      }
      link.snapshot[remoteKey] = jobberSnap(customer[conflict.field === "postal" ? "postal" : conflict.field]);
      link.remoteId = row.remoteId || link.remoteId;
      customer.jobberId = link.remoteId;
      customer.jobberSyncedAt = new Date().toISOString();
      jb.conflicts.splice(index, 1);
      save();
      toast("Tiger Striped value kept", `${customer.name || "Customer"} · ${JOBBER_FIELD_LABELS[conflict.field] || conflict.field} was sent to Jobber.`, "ok");
    } catch (err) {
      toast("Tiger value not sent yet", String(err && err.message ? err.message : err), "bad");
    } finally {
      JOBBER_UI.running = false;
      render();
    }
  }
  var handlersJobber = {
    "jobber-refresh": async () => {
      JOBBER_UI.loadedAt = 0;
      JOBBER_UI.error = "";
      await jobberStatusLoad(true);
    },
    "jobber-sync-open": () => openJobberSyncConfirm(),
    "jobber-sync-run": async () => {
      try { closeModal(); } catch (err) {}
      await jobberRunSync();
    },
    "jobber-disconnect": () => openJobberDisconnectConfirm(),
    "jobber-disconnect-confirm": async () => {
      try { closeModal(); } catch (err) {}
      const res = await request("/jobber/disconnect", { method: "POST" });
      if (res.status !== 200 || !res.data || !res.data.ok) {
        toast("Jobber was not disconnected", res.data && res.data.error ? res.data.error : "The office server did not answer.", "bad");
        return;
      }
      JOBBER_UI.loadedAt = 0;
      await jobberStatusLoad(true);
      toast("Jobber disconnected", "Stored sign-in keys were removed from the server.", "ok");
    },
    "jobber-use-tiger": (id) => jobberResolveConflict(id, "tiger"),
    "jobber-use-jobber": (id) => jobberResolveConflict(id, "jobber"),
    "jobber-copy-redirect": async () => {
      const uri = JOBBER_UI.status && JOBBER_UI.status.redirectUri ? JOBBER_UI.status.redirectUri : "";
      if (!uri) return;
      try {
        await navigator.clipboard.writeText(uri);
        toast("Redirect address copied", "Paste it into the Jobber Developer Center app settings.", "ok");
      } catch (err) {
        toast("Could not copy", "Select the address and copy it by hand.", "warn");
      }
    },
    "jobber-copy-webhook": async () => {
      const uri = JOBBER_UI.status && JOBBER_UI.status.webhookUrl ? JOBBER_UI.status.webhookUrl : "";
      if (!uri) return;
      try {
        await navigator.clipboard.writeText(uri);
        toast("Webhook address copied", "Paste it into the Jobber Developer Center app settings.", "ok");
      } catch (err) {
        toast("Could not copy", "Select the address and copy it by hand.", "warn");
      }
    }
  };
