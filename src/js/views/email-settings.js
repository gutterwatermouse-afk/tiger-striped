  // files/js/views/email-settings.js
  /* Email settings is the office's control room for mail: how messages leave
     the site today, a test to the owner only, the feature update notes and the
     server's recent mail log. Secrets stay on the server and are never shown
     here. */
  var EMAIL_SETTINGS_STATE = { status: null, outbox: null, logError: "", loadedAt: 0, loading: false };
  var EMAIL_SETTINGS_MODE_LABEL = {
    smtp: "Office mailbox over SMTP",
    resend: "Resend API key",
    postbox: "Site postbox (filed only, not delivered)"
  };

  function emailSettingsOwner() {
    return typeof OWNER_EMAIL === "string" && OWNER_EMAIL ? OWNER_EMAIL : "gutterwatermouse@gmail.com";
  }

  function emailSettingsPrefs(s2) {
    if (!s2 || typeof s2 !== "object") return {};
    s2.emailSettings = s2.emailSettings && typeof s2.emailSettings === "object" ? s2.emailSettings : {};
    return s2.emailSettings;
  }

  function emailSettingsFeatureOn(s2) {
    return emailSettingsPrefs(s2).featureUpdates !== false;
  }

  function emailSettingsLive(st) {
    return typeof mailIsLive === "function"
      ? mailIsLive(st)
      : Boolean(st && st.configured && st.mode !== "postbox" && (st.provider === "smtp" || st.domainVerified || st.testSender));
  }

  function emailSettingsWhen(value) {
    if (!value) return "Not yet";
    try {
      if (typeof fmtDateTime === "function") return fmtDateTime(value);
    } catch (err) {
      /* fall through to the raw date */
    }
    return String(value);
  }

  async function emailSettingsLoad() {
    if (EMAIL_SETTINGS_STATE.loading) return;
    EMAIL_SETTINGS_STATE.loading = true;
    try {
      const st = await mailStatus();
      EMAIL_SETTINGS_STATE.status = st || cachedMailStatus();
      try {
        const res = await fetch("/api/email/outbox", { credentials: "same-origin", cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          EMAIL_SETTINGS_STATE.outbox = null;
          EMAIL_SETTINGS_STATE.logError = res.status === 401
            ? "Sign in to the office server to read the mail log."
            : (data.error || `The mail log answered ${res.status}.`);
        } else {
          EMAIL_SETTINGS_STATE.outbox = data;
          EMAIL_SETTINGS_STATE.logError = "";
        }
      } catch (err) {
        EMAIL_SETTINGS_STATE.outbox = null;
        EMAIL_SETTINGS_STATE.logError = "The app could not reach the server mail log.";
      }
      EMAIL_SETTINGS_STATE.loadedAt = Date.now();
    } finally {
      EMAIL_SETTINGS_STATE.loading = false;
    }
    if (typeof parseHash === "function" && parseHash().route === "email-settings" && typeof render === "function") render();
  }

  function emailSettingsStatusCard(st) {
    const mode = String((st && st.mode) || "");
    const live2 = emailSettingsLive(st);
    const postbox = mode === "postbox";
    const label = !st ? "Not checked" : live2 ? "Connected" : postbox ? "Not delivering" : st.configured ? "Finish the setup" : "Not connected";
    const tone = !st ? "muted" : live2 ? "ok" : "warn";
    let detail2 = "";
    if (!st) detail2 = "Check the connection to see how customer email leaves the site.";
    else if (live2) detail2 = `Sending as ${st.address || "the office address"}${st.testSender ? " - Resend's test sender only reaches the account owner" : ""}. Quotes, invoices, receipts and reminders leave this way.`;
    else if (postbox) detail2 = "No mailbox is connected. Messages are filed in the app postbox only, so nothing reaches a customer or the owner. Add the office mailbox or a Resend key on the server to deliver mail.";
    else if (st.configured) detail2 = `The key works, but ${st.domain || "the sending domain"} is not verified yet. Verify it at resend.com/domains, then check again.`;
    else detail2 = "Email is not connected. Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server, then check again.";
    const domainRow = st && mode === "relay"
      ? ""
      : st && mode === "smtp"
        ? `<div class="edge-kv"><span>Mailbox server</span><b>${esc(st.host || "Set on the server")}${st.port ? `:${esc(String(st.port))}` : ""}</b>${st.secure === false ? `<div class="tiny dim">STARTTLS</div>` : st.secure ? `<div class="tiny dim">TLS</div>` : ""}</div>`
        : st && mode === "resend"
          ? `<div class="edge-kv"><span>Sending domain</span><b>${esc(st.domain || "Not reported")}</b>${st.domainVerified ? badge("Verified", "ok") : badge("Not verified", "warn")}</div>`
          : "";
    return `<div class="card" id="email-settings-status">
      <div class="card-head"><h3>${icon("send")}Customer email connection</h3><div class="right">${badge(label, tone)}</div></div>
      <div class="small muted">${esc(detail2)}</div>
      ${st && st.error ? `<div class="note bad mt10">${icon("alert")} ${esc(st.error)}</div>` : ""}
      <div class="mt12">
        <div class="edge-kv"><span>Mode</span><b>${esc(EMAIL_SETTINGS_MODE_LABEL[mode] || "Not checked")}</b></div>
        <div class="edge-kv"><span>Sending address</span><b>${esc((st && st.address) || "Not reported")}</b></div>
        ${domainRow}
        <div class="edge-kv"><span>Last checked</span><b>${EMAIL_SETTINGS_STATE.loadedAt ? esc(emailSettingsWhen(new Date(EMAIL_SETTINGS_STATE.loadedAt).toISOString())) : "Checking now"}</b></div>
      </div>
      ${st && st.note ? `<div class="tiny dim mt8">${esc(st.note)}</div>` : ""}
      <div class="flex gap8 wrap mt12" style="align-items:center">
        <button class="btn xs ghost" type="button" data-action="email-settings-check">${icon("check")}Check connection</button>
      </div>
      <div class="mt14" style="border-top:1px solid var(--line);padding-top:12px">
        <div class="small"><b>${icon("send")}Send a test email</b></div>
        <div class="tiny dim mt4">The test goes to the owner only: ${esc(emailSettingsOwner())}. A test in postbox mode is filed and does not leave the server.</div>
        <div class="flex gap8 wrap mt8" style="align-items:center">
          <input class="input" id="email-settings-test-to" type="email" value="${esc(emailSettingsOwner())}" readonly aria-label="Test email recipient (owner only)" style="max-width:290px">
          <button class="btn xs subtle" type="button" data-action="email-settings-test">${icon("send")}Send test email</button>
        </div>
      </div>
    </div>`;
  }

  function emailSettingsFeatureCard(s2) {
    const latest = typeof WHATS_NEW_BUILDS !== "undefined" && Array.isArray(WHATS_NEW_BUILDS) && WHATS_NEW_BUILDS[0] ? WHATS_NEW_BUILDS[0] : {};
    const log = Array.isArray(s2.featureEmailLog) ? s2.featureEmailLog : [];
    const on = emailSettingsFeatureOn(s2);
    const sentLatest = log.find((row) => row && row.id === latest.id);
    const owner = emailSettingsOwner();
    const rows = log.slice(0, 6).map((row) => `<div class="between wrap" style="gap:8px;padding:9px 0;border-bottom:1px solid var(--line)">
        <span style="min-width:0">
          <b>${esc(row.id || "Build update")}</b> ${badge(row.mode === "postbox" ? "Postbox" : row.mode ? String(row.mode).toUpperCase() : "Logged", row.mode === "postbox" ? "warn" : "muted")}${row.resent ? ` ${badge("Resent", "muted")}` : ""}
          <div class="tiny dim">${esc(row.subject || "Feature update")}</div>
          <div class="tiny dim">To ${esc(row.to || owner)}${row.at ? ` - ${esc(emailSettingsWhen(row.at))}` : ""}${row.emailId ? ` - ${esc(row.emailId)}` : ""}</div>
        </span>
      </div>`).join("");
    return `<div class="card" id="email-settings-feature">
      <div class="card-head"><h3>${icon("spark")}Feature update emails</h3><div class="right">${badge(on ? "On" : "Paused", on ? "ok" : "warn")}</div></div>
      <div class="small muted">Each new build note sends one email to ${esc(owner)} the first time an administrator opens the app. The log below keeps the builds already emailed on this office record.</div>
      <div class="mt12">
        <div class="edge-kv"><span>Newest build note</span><b>${esc(latest.id || "None yet")}${latest.title ? ` - ${esc(latest.title)}` : ""}</b></div>
        <div class="edge-kv"><span>Sent for this build</span><b>${sentLatest ? "Logged" : "Not logged yet"}</b></div>
        <div class="edge-kv"><span>Recipient</span><b>${esc(owner)}</b></div>
      </div>
      <div class="flex gap8 wrap mt12" style="align-items:center">
        <button class="btn xs ghost" type="button" data-action="email-settings-feature-toggle">${icon(on ? "x" : "check")}${on ? "Pause automatic notes" : "Turn automatic notes on"}</button>
        <button class="btn xs subtle" type="button" data-action="email-settings-send-feature">${icon("send")}Send newest feature note</button>
      </div>
      <div class="tiny dim mt8">Pausing stops the automatic note on the next admin open. The button sends the newest note now, even when paused, and always to the owner address above.</div>
      <div class="eyebrow mt14">Feature email log</div>
      ${rows || `<div class="tiny dim mt6">No feature email is logged on this office record yet.</div>`}
    </div>`;
  }

  function emailSettingsActivityCard() {
    const outbox = EMAIL_SETTINGS_STATE.outbox;
    if (EMAIL_SETTINGS_STATE.logError) {
      return `<div class="card" id="email-settings-activity">
        <div class="card-head"><h3>${icon("archive")}Recent mail activity</h3><div class="right">${badge("Not read", "muted")}</div></div>
        <div class="note warn">${icon("alert")} ${esc(EMAIL_SETTINGS_STATE.logError)}</div>
        <div class="tiny dim mt8">The mail log comes from the office server. On a signed-in office connection it lists the newest messages and delivery reports.</div>
        <div class="btn-row mt10"><button class="btn xs ghost" type="button" data-action="email-settings-refresh">${icon("check")}Try again</button></div>
      </div>`;
    }
    if (!outbox) {
      return `<div class="card" id="email-settings-activity">
        <div class="card-head"><h3>${icon("archive")}Recent mail activity</h3><div class="right">${badge("Reading", "muted")}</div></div>
        <div class="small muted">Reading the server mail log...</div>
      </div>`;
    }
    const messages = Array.isArray(outbox.messages) ? outbox.messages : [];
    const events = Array.isArray(outbox.events) ? outbox.events : [];
    const msgRows = messages.slice(0, 8).map((m) => {
      const statusName = String(m.status || "unknown");
      const tone = statusName === "sent" ? "ok" : statusName === "failed" ? "bad" : statusName === "captured" ? "warn" : "muted";
      return `<div class="between wrap" style="gap:8px;padding:9px 0;border-bottom:1px solid var(--line)">
        <span style="min-width:0">
          <b>${esc(m.subject || "(no subject)")}</b> ${badge(statusName === "captured" ? "Postbox only" : statusName, tone)}
          <div class="tiny dim">To ${esc(m.to || "unknown")}${m.createdAt ? ` - ${esc(emailSettingsWhen(m.createdAt))}` : ""}</div>
          ${m.error ? `<div class="tiny dim">Reason: ${esc(m.error)}</div>` : ""}
        </span>
      </div>`;
    }).join("");
    const eventRows = events.slice(0, 6).map((e) => {
      const kind = String(e.type || "event").replace(/^email\./, "");
      return `<div class="tiny dim" style="padding:5px 0;border-bottom:1px solid var(--line)">${esc(kind)}${e.messageId ? ` - ${esc(e.messageId)}` : ""}${e.at ? ` - ${esc(emailSettingsWhen(e.at))}` : ""}${e.reason ? ` - ${esc(e.reason)}` : ""}${e.simulated ? " - simulated" : ""}</div>`;
    }).join("");
    return `<div class="card" id="email-settings-activity">
      <div class="card-head"><h3>${icon("archive")}Recent mail activity</h3><div class="right">${badge(`${messages.length} message${messages.length === 1 ? "" : "s"}`, "muted")}<button class="btn xs ghost" type="button" data-action="email-settings-refresh">${icon("check")}Refresh</button></div></div>
      <div class="small muted">The newest messages the server tried to send, with their delivery state. Captured means the site postbox kept it and no email left the server.</div>
      ${msgRows || `<div class="tiny dim mt10">No mail has been sent through the server yet.</div>`}
      ${events.length ? `<div class="eyebrow mt14">Delivery events</div>${eventRows}` : ""}
    </div>`;
  }

  function emailSettingsServerCard() {
    return `<div class="card" id="email-settings-server">
      <div class="card-head"><h3>${icon("settings")}Server settings</h3><div class="right">${badge("Set on the server", "muted")}</div></div>
      <div class="small muted">The mail connection is set on the server, not in this browser. The page never shows a password or key.</div>
      <div class="grid g2 mt12">
        <div>
          <div class="eyebrow">Office mailbox over SMTP</div>
          <div class="tiny dim mt4">Gmail: <code>GMAIL_USER</code>, <code>GMAIL_APP_PASSWORD</code>. Any mailbox: <code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_SECURE</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code>, <code>SMTP_FROM</code></div>
          <div class="tiny dim mt6">A Gmail App Password sends through smtp.gmail.com on port 465 with TLS. Port 587 uses STARTTLS.</div>
        </div>
        <div>
          <div class="eyebrow">Resend API key</div>
          <div class="tiny dim mt4"><code>RESEND_API_KEY</code>, <code>EMAIL_FROM</code></div>
          <div class="tiny dim mt6">The sending domain must be verified at resend.com/domains. Resend's shared test sender only reaches the account owner.</div>
        </div>
      </div>
      <div class="note mt12">${icon("shield")} With neither set, the app runs the site postbox: every message is logged in the app and nothing is delivered. Change these values in the server environment, then return here and press Check connection.</div>
    </div>`;
  }

  function emailSettingsPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return {
        title: "Email settings",
        eyebrow: "Tiger Striped - Office",
        html: `<div class="page-head"><div><h1>Email settings</h1><div class="lede">Mail connection settings belong to the administrator.</div></div></div><div class="card">${emptyState("Office only", "Sign in as an administrator to see email settings and the mail log.")}</div>`
      };
    }
    if (!EMAIL_SETTINGS_STATE.loading && (!EMAIL_SETTINGS_STATE.loadedAt || Date.now() - EMAIL_SETTINGS_STATE.loadedAt > 30000)) {
      setTimeout(emailSettingsLoad, 0);
    }
    const st = EMAIL_SETTINGS_STATE.status || cachedMailStatus();
    return {
      title: "Email settings",
      eyebrow: "Tiger Striped - Office",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Office mail", "tiger")}${badge("Administrator only", "muted")}</div>
          <h1>${icon("mail")}Email settings</h1>
          <div class="lede">How customer email leaves the site, a test to the owner, the feature update emails, and the newest server mail activity - all in one place.</div>
        </div>
        <div class="actions">
          <button class="btn ghost" type="button" data-action="email-settings-refresh">${icon("check")}Refresh</button>
          <a class="btn ghost" href="#/today">${icon("home")}Back to Today</a>
        </div>
      </div>
      <div class="grid g2 mb18">
        ${emailSettingsStatusCard(st)}
        ${emailSettingsFeatureCard(s2)}
      </div>
      <div class="grid g-2-1">
        ${emailSettingsActivityCard()}
        ${emailSettingsServerCard()}
      </div>`
    };
  }

  var handlersEmail = {
    "email-settings-refresh": async () => {
      EMAIL_SETTINGS_STATE.loadedAt = 0;
      await emailSettingsLoad();
      const problem = EMAIL_SETTINGS_STATE.logError || (EMAIL_SETTINGS_STATE.status && EMAIL_SETTINGS_STATE.status.ok === false ? (EMAIL_SETTINGS_STATE.status.error || "The server did not answer the mail check.") : "");
      if (problem) return toast("Mail check needs attention", problem, "warn");
      toast("Email settings refreshed", "Connection status and the mail log are up to date.", "ok");
    },
    "email-settings-check": async () => {
      const st = await mailStatus();
      EMAIL_SETTINGS_STATE.status = st || cachedMailStatus();
      EMAIL_SETTINGS_STATE.loadedAt = Date.now();
      if (emailSettingsLive(st)) return toast("Email is connected", `Sending as ${st.address || "the office address"}.`, "ok");
      if (st && st.mode === "postbox") return toast("Email is not delivering yet", "Messages are filed in the site postbox only. Add the office mailbox or a Resend key on the server.", "warn");
      if (st && !st.configured) return toast("Email is not connected yet", "Add the office mailbox (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) or RESEND_API_KEY on the server, then check again.", "warn");
      toast("The key works - finish the domain", (st && st.error) || `Verify ${st && st.domain || "the sending domain"} at resend.com/domains.`, "warn");
    },
    "email-settings-test": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can send a test email.", "warn");
      const to = emailSettingsOwner();
      const out = await sendTestEmail(to);
      if (!out || !out.ok) {
        const known = {
          "not-configured": "Add the office mailbox or RESEND_API_KEY on the server first.",
          "no-address": "The owner address is not valid.",
          network: "The app could not reach the server. Try again."
        };
        return toast("Test email not sent", known[out && out.reason] || (out && out.reason) || "The mail service refused the message.", "warn");
      }
      if (out.mode === "postbox") {
        addAudit({ action: "Test email filed in postbox", subject: to, outcome: "Nothing left the server - no mailbox is connected" });
        if (typeof save === "function") save();
        EMAIL_SETTINGS_STATE.loadedAt = 0;
        return toast("Test filed in the postbox", "No email left the server. Connect the office mailbox or a Resend key to deliver it.", "warn");
      }
      addAudit({ action: "Test email sent", subject: to, outcome: `Sent through ${out.mode === "smtp" ? "the office mailbox" : "Resend"}` });
      if (typeof save === "function") save();
      EMAIL_SETTINGS_STATE.loadedAt = 0;
      toast("Test email sent", `Sent to ${to}. Check that inbox.`, "ok");
    },
    "email-settings-feature-toggle": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can change this setting.", "warn");
      const prefs = emailSettingsPrefs(s2);
      const had = Object.prototype.hasOwnProperty.call(prefs, "featureUpdates");
      const before = prefs.featureUpdates;
      const next = prefs.featureUpdates === false;
      prefs.featureUpdates = next;
      if (typeof save === "function" && save() === false) {
        if (had) prefs.featureUpdates = before;
        else delete prefs.featureUpdates;
        return toast("Could not save the setting", "Free a little space on this device and try again.", "warn");
      }
      toast(next ? "Feature update notes are on" : "Feature update notes paused", next ? "The next new build will email the owner once when an administrator opens the app." : "Automatic feature notes stop. You can still send the newest note by hand from this page.", next ? "ok" : "info");
    },
    "email-settings-send-feature": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can send the feature note.", "warn");
      const out = await emailFeatureUpdate(true);
      if (!out || !out.ok) return toast("Feature email not sent", "The app could not send the newest note. Check the mail connection and try again.", "warn");
      EMAIL_SETTINGS_STATE.loadedAt = 0;
      if (out.mode === "postbox") return toast("Feature note filed in the postbox", `${out.id} was filed for ${out.to}. Nothing left the server until a mailbox or Resend key is connected.`, "warn");
      toast("Feature email sent", `${out.id} went to ${out.to}.`, "ok");
    }
  };
