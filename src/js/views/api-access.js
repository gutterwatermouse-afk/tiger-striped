  // files/js/views/api-access.js
  /* API keys and webhooks, for the owner only. A key reads customers, jobs and
     invoices; a webhook tells another system when a job is created, a job
     changes, or an invoice becomes paid. The office holds only a hash of each
     key, and the key itself is shown once when it is made. */
  var apiAccessState = null;
  var apiAccessToken = "";
  var apiAccessAskedAt = 0;
  function openApiAccess(force) {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/api-access")) return;
    if (!force && Date.now() - apiAccessAskedAt < 5e3) return;
    apiAccessAskedAt = Date.now();
    if (typeof apiKeysGet !== "function" || typeof webhooksGet !== "function") return;
    Promise.all([apiKeysGet(), webhooksGet()]).then(([keysRes, hooksRes]) => {
      const events = hooksRes.ok && Array.isArray(hooksRes.events)
        ? hooksRes.events
        : [{ key: "job.created", label: "Job created" }, { key: "job.updated", label: "Job updated" }, { key: "invoice.paid", label: "Invoice paid" }];
      const hooks = hooksRes.ok && Array.isArray(hooksRes.webhooks) ? hooksRes.webhooks : [];
      apiAccessState = {
        keys: keysRes.ok ? keysRes.keys || [] : [],
        events,
        webhooks: hooks.length ? hooks : events.map((one) => ({ event: one.key, label: one.label, url: "", secret: "", at: "", by: "" })),
        deliveries: hooksRes.ok && Array.isArray(hooksRes.deliveries) ? hooksRes.deliveries : [],
        pending: hooksRes.ok && Array.isArray(hooksRes.pending) ? hooksRes.pending : [],
        error: keysRes.ok ? (hooksRes.ok ? "" : hooksRes.error || "") : keysRes.error || "",
      };
      render();
    }).catch(() => null);
  }
  var apiAccessDeliveryTone = (one) => {
    if (one && one.ok) return "ok";
    return one && one.willRetry ? "warn" : "bad";
  };
  var apiAccessDeliveryWord = (one) => {
    if (one && one.ok) return "Sent";
    return one && one.willRetry ? "Will retry" : "Failed";
  };
  function apiAccessPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return { title: "API & webhooks", eyebrow: "Controls", html: `<div class="page-head"><div><h1>${icon("send")}API &amp; webhooks</h1><p class="muted">This screen is for the owner.</p></div></div>
      <div class="card mt18"><div class="note warn">${icon("lock")}Only the owner can manage API keys and webhooks.</div></div>` };
    }
    const st = apiAccessState;
    const keys = st ? st.keys : [];
    const webhooks = st ? st.webhooks : [];
    const deliveries = st ? st.deliveries : [];
    const pending = st ? st.pending : [];
    const active = keys.filter((k) => k && !k.revokedAt);
    const liveHooks = webhooks.filter((h) => h && h.url);
    const created = (value) => value ? esc(fmtDateTime(value)) : '<span class="dim">Never</span>';
    const keysCard = `<div class="card mt18" id="api-access-keys">
      <div class="card-head"><h3>${icon("lock")}API keys</h3>${badge(`${active.length} active`, active.length ? "ok" : "muted")}</div>
      <p class="small muted">A key lets another system read customers, jobs and invoices from this office. Each key is read-only. The full key is shown once when it is made; the office keeps only a fingerprint of it, so store the key somewhere safe. Revoking a key stops it at once.</p>
      <div class="grid g2 mt10" style="align-items:end">
        <label class="field" style="margin-bottom:0"><span>Key name</span>
          <input id="api-key-name" class="input" maxlength="60" autocomplete="off" placeholder="Accounting sync" />
        </label>
        <div class="btn-row" style="margin:0"><button class="btn primary" type="button" data-action="api-access-key-create">${icon("plus")}Create API key</button></div>
      </div>
      ${apiAccessToken ? `<div class="note mt12" id="api-access-new-token"><div><b>${icon("check")}Copy this key now. It is shown only once.</b><div class="mt6"><code id="api-access-token-value" style="word-break:break-all">${esc(apiAccessToken)}</code></div><div class="btn-row mt8"><button class="btn ghost sm" type="button" data-action="api-access-copy" data-copy-target="api-access-token-value">${icon("file")}Copy key</button><button class="btn ghost sm" type="button" data-action="api-access-token-dismiss">${icon("x")}I have copied it</button></div></div></div>` : ""}
      ${keys.length ? `<div class="tbl-wrap mt12"><table class="tbl compact" id="api-access-key-list"><thead><tr><th>Name</th><th>Key start</th><th>Access</th><th>Created</th><th>Last used</th><th>Status</th><th></th></tr></thead><tbody>
        ${keys.map((k) => `<tr>
          <td data-label="Name"><b>${esc(k.name || "Key")}</b><div class="tiny dim">${esc(k.id || "")}</div></td>
          <td data-label="Key start"><code>${esc(k.prefix || "")}</code></td>
          <td data-label="Access">${badge("Read only", "muted")}</td>
          <td data-label="Created" class="small">${created(k.createdAt)}</td>
          <td data-label="Last used" class="small">${created(k.lastUsedAt)}</td>
          <td data-label="Status">${k.revokedAt ? badge("Revoked", "muted") : badge("Active", "ok")}</td>
          <td data-label="" class="right">${k.revokedAt ? "" : `<button class="btn xs ghost" type="button" data-action="api-access-key-revoke" data-id="${esc(k.id)}">${icon("x")}Revoke</button>`}</td>
        </tr>`).join("")}
      </tbody></table></div>` : `<div class="note mt12">${icon("lock")}No API keys yet. Create one above when another system needs to read the office.</div>`}
    </div>`;

    const readCard = `<div class="card mt18" id="api-access-read">
      <div class="card-head"><h3>${icon("file")}How another system reads the office</h3>${badge("Read only", "muted")}</div>
      <p class="small muted">Send the key in an <b>Authorization</b> header as a Bearer token. Each call returns one page of records as JSON. Use <b>limit</b> (1 to 500, default 100) and the <b>nextCursor</b> value from the answer as <b>cursor</b> to read the next page.</p>
      <div class="setup-list mt10">
        <div class="setup-row"><div><b>Customers</b><div class="tiny dim"><code>GET /api/v1/customers</code></div></div></div>
        <div class="setup-row"><div><b>Jobs</b><div class="tiny dim"><code>GET /api/v1/jobs</code></div></div></div>
        <div class="setup-row"><div><b>Invoices</b><div class="tiny dim"><code>GET /api/v1/invoices</code></div></div></div>
        <div class="setup-row"><div><b>Check the key</b><div class="tiny dim"><code>GET /api/v1/me</code></div></div></div>
      </div>
      <div class="tiny dim mt10">Example: <code>curl -H "Authorization: Bearer YOUR_KEY" ${esc(String(location.origin || ""))}/api/v1/jobs?limit=100</code></div>
      <div class="tiny dim mt6">The API is read-only: it cannot add, change or delete records. Requests without a valid key get 401. Each key has its own budget of 300 requests a minute and 6,000 an hour.</div>
    </div>`;

    const hooksCard = `<div class="card mt18" id="api-access-webhooks">
      <div class="card-head"><h3>${icon("send")}Webhooks</h3>${badge(`${liveHooks.length} of ${webhooks.length} set`, liveHooks.length ? "ok" : "muted")}</div>
      <p class="small muted">Set an https address and this office sends a signed POST to it when the event happens. Each address has its own signing secret, shown below for the owner to copy. A failed delivery is tried 3 times (after 30 seconds, then 2 minutes); every try is listed at the bottom of this card.</p>
      <div class="setup-list mt12">
        ${webhooks.map((h) => `<div class="setup-row" id="webhook-row-${esc(h.event)}">
          <div style="width:100%">
            <b>${esc(h.label || h.event)}</b> ${h.url ? badge("On", "ok") : badge("Off", "muted")}
            <div class="tiny dim">${esc(h.event)}${h.at ? ` · set ${esc(fmtDateTime(h.at))} by ${esc(h.by || "")}` : ""}</div>
            <div class="grid g2 mt8" style="align-items:end">
              <label class="field" style="margin-bottom:0"><span>Address for ${esc(h.label || h.event)}</span>
                <input id="webhook-url-${esc(h.event)}" class="input" maxlength="500" autocomplete="off" placeholder="https://example.ca/hooks/tiger" value="${esc(h.url || "")}" />
              </label>
              <div class="btn-row" style="margin:0">
                <button class="btn primary sm" type="button" data-action="api-access-webhook-save" data-event="${esc(h.event)}">${icon("check")}Save address</button>
                ${h.url ? `<button class="btn ghost sm" type="button" data-action="api-access-webhook-remove" data-event="${esc(h.event)}">${icon("x")}Remove</button><button class="btn ghost sm" type="button" data-action="api-access-webhook-rotate" data-event="${esc(h.event)}">${icon("lock")}New secret</button>` : ""}
              </div>
            </div>
            ${h.secret ? `<div class="note mt8"><div class="tiny"><b>Signing secret</b> · check the <code>X-Tiger-Signature</code> header as <code>sha256=HMAC-SHA256(secret, timestamp + "." + body)</code> using <code>X-Tiger-Timestamp</code>.</div><div class="mt6"><code id="webhook-secret-${esc(h.event)}" style="word-break:break-all">${esc(h.secret)}</code></div><div class="btn-row mt8"><button class="btn ghost xs" type="button" data-action="api-access-copy" data-copy-target="webhook-secret-${esc(h.event)}">${icon("file")}Copy secret</button></div></div>` : ""}
          </div>
        </div>`).join("")}
      </div>
      ${pending.length ? `<div class="note warn mt12">${icon("clock")}${pending.length} deliver${pending.length === 1 ? "y is" : "ies are"} waiting or waiting for a retry.</div>` : ""}
      ${deliveries.length ? `<div class="tbl-wrap mt12"><table class="tbl compact" id="api-access-deliveries"><thead><tr><th>Time</th><th>Event</th><th>Address</th><th>Result</th><th>Try</th></tr></thead><tbody>
        ${deliveries.slice(0, 15).map((d) => `<tr>
          <td data-label="Time" class="small">${esc(d.doneAt ? fmtDateTime(d.doneAt) : "")}</td>
          <td data-label="Event" class="small"><b>${esc(d.event || "")}</b><div class="tiny dim">${esc(d.id || "")}</div></td>
          <td data-label="Address" class="small" style="word-break:break-all">${esc(d.url || "")}</td>
          <td data-label="Result">${badge(apiAccessDeliveryWord(d), apiAccessDeliveryTone(d))}<div class="tiny dim">${d.ok ? `HTTP ${Number(d.status) || 200}` : esc(d.error || `HTTP ${Number(d.status) || 0}`)}</div></td>
          <td data-label="Try" class="small">${Number(d.attempt) || 1} of ${Number(d.maxAttempts) || 3}</td>
        </tr>`).join("")}
      </tbody></table></div>` : `<div class="note mt12">${icon("send")}No webhook has been sent yet.</div>`}
    </div>`;

    return {
      title: "API & webhooks",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>${icon("send")}API &amp; webhooks</h1>
        <div class="lede">Let another system read customers, jobs and invoices, and hear when a job is created, a job changes, or an invoice becomes paid. Only the owner manages keys and addresses.</div></div>
        <div class="actions"><button class="btn subtle" type="button" data-action="api-access-refresh">${icon("activity")}Refresh</button><a class="btn subtle" href="#/audit">${icon("file")}Audit trail</a></div>
      </div>
      ${st && st.error ? `<div class="card mt18"><div class="note warn">${icon("alert")}${esc(st.error)}</div></div>` : ""}
      ${!st ? `<div class="card mt18"><div class="note">The office is reading the API keys and webhooks. This takes a second.</div></div>` : `${keysCard}${readCard}${hooksCard}`}
      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}What this does and does not do</h3></div>
        <div class="setup-list">
          <div class="setup-row"><div><b>Read-only, by key</b><div class="small muted">The API cannot write. A key reads only customers, jobs and invoices. A missing, unknown or revoked key is refused, and the key is kept only as a SHA-256 hash.</div></div></div>
          <div class="setup-row"><div><b>Webhooks come from ordinary saves</b><div class="small muted">Job created, job updated and invoice paid fire when a person saves that change in the office. A bulk import does not send one webhook per row; read the API after an import instead.</div></div></div>
          <div class="setup-row"><div><b>Signing secrets stay with the office</b><div class="small muted">A webhook address must be https (localhost is allowed for tests). A failed address is retried 3 times; after that the delivery is listed as failed and not sent again automatically.</div></div></div>
        </div>
      </div>`
    };
  }
  var handlersApiAccess = {
    "api-access-refresh": () => {
      apiAccessAskedAt = 0;
      openApiAccess(true);
    },
    "api-access-token-dismiss": () => {
      apiAccessToken = "";
      render();
    },
    "api-access-copy": async (id, el) => {
      const target = String(el && el.getAttribute("data-copy-target") || "");
      const node = target ? document.getElementById(target) : null;
      const text = node ? String(node.textContent || "") : "";
      if (!text) return toast("Nothing to copy", "The value is not on the screen.", "warn");
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
        else {
          const area = document.createElement("textarea");
          area.value = text;
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.appendChild(area);
          area.select();
          document.execCommand("copy");
          area.remove();
        }
        toast("Copied", "It is on the clipboard now.", "ok");
      } catch (err) {
        toast("Could not copy", "Select the text and copy it by hand.", "warn");
      }
    },
    "api-access-key-create": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only the owner can manage API keys.", "warn");
      const input = document.getElementById("api-key-name");
      const name = String(input && input.value || "").trim();
      if (name.length < 2) return toast("Name the key", "Give the key a name, like \"Accounting sync\".", "warn");
      const res = await apiKeyCreate(name);
      if (!res.ok) return toast("Key not created", res.error, "warn");
      apiAccessToken = res.token || "";
      if (input) input.value = "";
      await openApiAccess(true);
      toast("API key created", "Copy the key now. It is shown only once.", "ok");
    },
    "api-access-key-revoke": async (id) => {
      if (!id) return;
      const res = await apiKeyRevoke(id);
      if (!res.ok) return toast("Key not revoked", res.error, "warn");
      await openApiAccess(true);
      toast("API key revoked", "That key stops working at once.", "ok");
    },
    "api-access-webhook-save": async (id, el) => {
      const event = String(el && el.getAttribute("data-event") || "");
      if (!event) return;
      const input = document.getElementById(`webhook-url-${event}`);
      const url = String(input && input.value || "").trim();
      const res = await webhookSave(event, url, false);
      if (!res.ok) return toast("Address not saved", res.error, "warn");
      await openApiAccess(true);
      toast("Webhook saved", url ? "The office will sign and send this event to that address." : "That webhook is off now.", "ok");
    },
    "api-access-webhook-rotate": async (id, el) => {
      const event = String(el && el.getAttribute("data-event") || "");
      if (!event) return;
      const input = document.getElementById(`webhook-url-${event}`);
      const url = String(input && input.value || "").trim();
      if (!url) return toast("No address", "Save an address before making a new secret.", "warn");
      const res = await webhookSave(event, url, true);
      if (!res.ok) return toast("Secret not changed", res.error, "warn");
      await openApiAccess(true);
      toast("New signing secret", "Update the receiver with the new secret.", "ok");
    },
    "api-access-webhook-remove": async (id, el) => {
      const event = String(el && el.getAttribute("data-event") || "");
      if (!event) return;
      const res = await webhookSave(event, "", false);
      if (!res.ok) return toast("Not removed", res.error, "warn");
      await openApiAccess(true);
      toast("Webhook removed", "The office will not send that event.", "ok");
    }
  };
