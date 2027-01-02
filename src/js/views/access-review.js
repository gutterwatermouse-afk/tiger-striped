  // files/js/views/access-review.js
  /* The access review: everyone who can sign in, what they may do, whether they
     use two-factor, and when they were last seen. An auditor asks for this once a
     quarter, so it prints and it saves as one file. The list of people comes from
     the office, because only the office knows who holds a password and who turned
     two-factor on. */
  var accessReviewCache = null;
  var accessReviewAt = 0;
  var accessReviewSet = (list, at) => {
    accessReviewCache = Array.isArray(list) ? list : null;
    accessReviewAt = Number(at) || Date.now();
  };
  var accessReviewFresh = () => accessReviewCache !== null && Date.now() - accessReviewAt < 6e4;
  /* The office rule beside the list: everyone must use two-factor. */
  var accessReviewSecurity = null;
  var accessReviewSecuritySet = (value) => {
    accessReviewSecurity = value && typeof value === "object" ? value : null;
  };
  /* The company sign-in provider (OpenID Connect). The secret is never sent
     back to a screen; a blank secret box leaves the saved one in place. */
  var accessReviewSso = null;
  var accessReviewSsoSet = (value) => {
    accessReviewSso = value && typeof value === "object" ? value : null;
  };
  /* Automatic user setup (SCIM 2.0). The bearer token is shown once, when it
     is generated, and only its tail is kept for the screen. */
  var accessReviewScim = null;
  var accessReviewScimToken = "";
  var accessReviewScimSet = (value) => {
    accessReviewScim = value && typeof value === "object" ? value : null;
  };
  var accessReviewRole = { admin: "Administrator", sales: "Sales associate", contractor: "Contractor", worker: "Crew member", customer: "Customer" };
  function accessReview() {
    const s2 = get();
    const people = (accessReviewCache || []).slice();
    const totals = remote && remote.accessReviewTotals && typeof remote.accessReviewTotals === "object" ? remote.accessReviewTotals : null;
    const sessions = Array.isArray(s2.sessions) ? s2.sessions : [];
    const trail = Array.isArray(s2.audit) ? s2.audit : [];
    const emailOf2 = (value) => String(value || "").toLowerCase();
    const lastActionOf = (email) => {
      const line = trail.find((a) => emailOf2(a.actorEmail) === email);
      return line ? line.at : "";
    };
    const devicesOf = (p) => {
      if (p && Object.prototype.hasOwnProperty.call(p, "devices")) return Number(p.devices) || 0;
      return sessions.filter((d) => emailOf2(d.email) === emailOf2(p && p.email)).length;
    };
    const canSignIn = people.filter((p) => p.canSignIn);
    const admins = canSignIn.filter((p) => p.role === "admin");
    const noTwoFactor = canSignIn.filter((p) => !p.twoFactor);
    const stale = canSignIn.filter((p) => {
      const at = Date.parse(lastActionOf(p.email) || p.created || "");
      return !Number.isFinite(at) || Date.now() - at > 90 * 24 * 60 * 60 * 1e3;
    });
    const row = (p) => {
      const last = lastActionOf(p.email);
      const devices = devicesOf(p);
      return `<tr>
        <td data-label="Person"><b>${esc(p.name || p.email)}</b><div class="tiny dim">${esc(p.email)}</div></td>
        <td data-label="Role">${esc(accessReviewRole[p.role] || p.role || "\u2014")}${p.roleName ? `<div class="tiny dim">${esc(p.roleName)}</div>` : ""}</td>
        <td data-label="Can sign in">${p.canSignIn ? badge("Yes", "ok") : badge("No", "muted")}${p.mustChange ? `<div class="tiny dim">Must change password</div>` : ""}</td>
        <td data-label="Two-factor">${p.twoFactor ? badge("On", "ok") : badge("Off", "warn")}</td>
        <td data-label="Last seen">${last ? `${fmtDateTime(last)}<div class="tiny dim">${timeAgo(last)}</div>` : '<span class="dim">Never</span>'}</td>
        <td data-label="Devices">${devices || '<span class="dim">0</span>'}</td>
        <td data-label="" class="right">${p.canSignIn && emailOf2(p.email) !== emailOf2(s2.auth?.email || s2.profile?.email) ? `<button class="btn xs ghost" data-action="staff-remove-open" data-id="${esc(p.email)}">${icon("minus")}Remove sign-in</button>` : '<span class="tiny dim">Your account</span>'}</td>
      </tr>`;
    };
    return {
      title: "Access review",
      eyebrow: "Controls",
      html: `
      <div class="page-head">
        <div><h1>Access review</h1><div class="lede">Every account on file, whether or not sign-in is open, what they may do, whether they use two-factor, and when they were last seen. Print it or save it once a quarter for your auditor.</div></div>
        <div class="actions"><button class="btn ghost" data-action="access-review-save">${icon("file")}Save the review</button><button class="btn subtle" data-action="access-review-print">${icon("check")}Print</button><a class="btn subtle" href="#/team">${icon("users")}People &amp; access</a></div>
      </div>

      <div class="grid g4 mb18">
        ${stat({ k: "Can sign in", v: String(canSignIn.length), s: `${people.length} account${people.length === 1 ? "" : "s"} on file`, tone: "accent" })}
        ${stat({ k: "Administrators", v: String(admins.length), s: "Full access to every record" })}
        ${stat({ k: "No two-factor", v: String(noTwoFactor.length), s: noTwoFactor.length ? "Ask them to turn it on" : "Everyone uses it", tone: noTwoFactor.length ? "warn" : "ok" })}
        ${stat({ k: "Quiet 90 days", v: String(stale.length), s: "No action in three months" })}
      </div>

      <div class="card mt18" id="owner-account-counter">
        <div class="card-head"><h3>${icon("users")}Owner counter</h3>${badge("Read only", "muted")}</div>
        <div class="grid g2 mt10">
          <div><div class="tiny dim">Accounts on file</div><div id="owner-account-count" style="font-size:1.5em;font-weight:700">${totals ? Number(totals.accounts) || 0 : people.length}</div><div class="tiny dim">${totals ? `${Number(totals.canSignIn) || 0} can sign in` : "Counted from the office list"}</div></div>
          <div><div class="tiny dim">Devices signed in right now</div><div id="owner-device-count" style="font-size:1.5em;font-weight:700">${totals && Number.isFinite(Number(totals.devicesSignedIn)) ? Number(totals.devicesSignedIn) : "\u2014"}</div><div class="tiny dim">${totals ? `On ${Number(totals.accountsSignedIn) || 0} account${Number(totals.accountsSignedIn) === 1 ? "" : "s"}` : "Read when the office answers"}</div></div>
        </div>
        <div class="tiny dim mt8">This counter is read only. Opening this screen does not add, remove or change a sign-in.</div>
      </div>

      ${(() => {
        const hours = Number(accessReviewSecurity && accessReviewSecurity.sessionHours) || 12;
        const devices = Number(accessReviewSecurity && accessReviewSecurity.maxDevices) || 5;
        const hourList = [1, 2, 4, 8, 12, 24];
        const deviceList = [1, 2, 3, 5, 10];
        if (!hourList.includes(hours)) hourList.push(hours);
        if (!deviceList.includes(devices)) deviceList.push(devices);
        hourList.sort((a, b) => a - b);
        deviceList.sort((a, b) => a - b);
        return `<div class="card mt18" id="session-policy">
          <div class="card-head"><h3>${icon("clock")}Session policy</h3>${badge(`${hours} hour${hours === 1 ? "" : "s"} · ${devices} device${devices === 1 ? "" : "s"}`, "muted")}</div>
          <p class="small muted">Set how long one sign-in lasts and how many devices one person may keep signed in. A new sign-in past the device limit closes that person's oldest sign-in. A session left alone ends at the time set here; using the app renews it for the same length.</p>
          <div class="grid g2 mt10">
            <label class="field" style="margin-bottom:0"><span>Session length</span><select id="session-policy-hours">${hourList.map((n) => `<option value="${n}"${n === hours ? " selected" : ""}>${n} hour${n === 1 ? "" : "s"}</option>`).join("")}</select></label>
            <label class="field" style="margin-bottom:0"><span>Devices per person</span><select id="session-policy-devices">${deviceList.map((n) => `<option value="${n}"${n === devices ? " selected" : ""}>${n} device${n === 1 ? "" : "s"}</option>`).join("")}</select></label>
          </div>
          <div class="btn-row mt10"><button class="btn primary sm" data-action="security-policy-save">${icon("check")}Save session policy</button></div>
        </div>`;
      })()}

      ${(() => {
        const sec = accessReviewSecurity || {};
        const list = Array.isArray(sec.adminAllowlist) ? sec.adminAllowlist : [];
        const yourIp = sec.yourIp || "";
        const on = list.length > 0;
        return `<div class="card mt18" id="admin-ip-allowlist">
          <div class="card-head"><h3>${icon("shield")}Administrator networks</h3>${on ? badge(`${list.length} allowed`, "ok") : badge("Off", "muted")}</div>
          <p class="small muted">When the list below has entries, an administrator can sign in and keep administrator access only from those networks. Sales, partner, crew and customer sign-ins are not affected. Leave the box empty to switch the rule off.</p>
          <label class="field" style="margin-bottom:0"><span>Allowed addresses and ranges (one per line)</span><textarea id="admin-ip-list" rows="3" placeholder="203.0.113.10&#10;198.51.100.0/24">${esc(list.join("\n"))}</textarea></label>
          <div class="tiny dim mt6">This device's address as the office sees it: <b id="admin-ip-your-ip">${esc(yourIp || "unknown")}</b></div>
          <label class="checkline mt10"><input type="checkbox" id="admin-ip-confirm"> Save even though my current address is not on the list</label>
          <div class="btn-row mt10"><button class="btn primary sm" data-action="admin-ip-save">${icon("check")}Save administrator networks</button></div>
          <div class="tiny dim mt10">${icon("alert")}A wrong list can lock every administrator out of the office. Add your current address before you turn the rule on. The rule is checked at sign-in, on every administrator request and on quiet session renewal.</div>
        </div>`;
      })()}

      ${(() => {
        const sso = accessReviewSso || {};
        const domains = Array.isArray(sso.domains) ? sso.domains.join(", ") : "";
        return `<div class="card mt18" id="sso-config">
          <div class="card-head"><h3>${icon("shield")}Single sign-on (OpenID Connect)</h3>${sso.enabled ? badge("On", "ok") : badge("Off", "muted")}</div>
          <p class="small muted">People sign in with the company account (Microsoft, Google or Okta). The office checks the provider's signed token on the server before it opens a session. The person must already have an account on this office. SAML is not built.</p>
          <div class="grid g2 mt10">
            <label class="field" style="margin-bottom:0"><span>Provider name</span><input id="sso-label" value="${esc(sso.label || "Company account")}" placeholder="Microsoft"></label>
            <label class="field" style="margin-bottom:0"><span>Issuer address</span><input id="sso-issuer" value="${esc(sso.issuer || "")}" placeholder="https://login.microsoftonline.com/&lt;tenant&gt;/v2.0"></label>
          </div>
          <div class="grid g2 mt10">
            <label class="field" style="margin-bottom:0"><span>Client ID</span><input id="sso-client-id" value="${esc(sso.clientId || "")}" placeholder="From the provider's app page"></label>
            <label class="field" style="margin-bottom:0"><span>Client secret</span><input id="sso-client-secret" type="password" value="" placeholder="${sso.hasSecret ? "Saved. Leave blank to keep it." : "From the provider's app page"}" autocomplete="off"></label>
          </div>
          <div class="grid g2 mt10">
            <label class="field" style="margin-bottom:0"><span>Allowed email domains</span><input id="sso-domains" value="${esc(domains)}" placeholder="company.ca, company.com"></label>
            <label class="field" style="margin-bottom:0"><span>Callback address (give this to the provider)</span><input id="sso-redirect-uri" value="${esc(sso.redirectUri || `${location.origin}/api/sso/callback`)}" readonly></label>
          </div>
          <label class="checkline mt10"><input type="checkbox" id="sso-enabled"${sso.enabled ? " checked" : ""}> Turn on single sign-on</label>
          <div class="btn-row mt10"><button class="btn primary sm" data-action="sso-config-save">${icon("check")}Save single sign-on</button></div>
          <div class="tiny dim mt10">${sso.hasSecret ? `${icon("shield")}A client secret is saved on the office server and never sent to this page. ${sso.sealed ? "It is sealed with AES-GCM under the office key." : "No office key is set, so it is stored in the office record."}` : `${icon("alert")}No client secret is saved yet.`} People who sign in this way must already have an office account; an unknown address is refused.</div>
        </div>`;
      })()}

      ${(() => {
        const scim = accessReviewScim || {};
        const role = scim.defaultRole === "sales" ? "sales" : "worker";
        const base = scim.baseUrl || `${location.origin}/api/scim/v2`;
        return `<div class="card mt18" id="scim-config">
          <div class="card-head"><h3>${icon("users")}Automatic user setup (SCIM 2.0)</h3>${scim.enabled ? badge("On", "ok") : badge("Off", "muted")}</div>
          <p class="small muted">A company directory (Okta, Microsoft Entra ID, Google Workspace and others) adds a person here, updates their name, and closes the account when they leave. A closed account loses every open session and cannot sign in until it is reopened. New accounts get the starting role chosen below and no password; they sign in with single sign-on once it is on.</p>
          <label class="field" style="margin-bottom:0"><span>SCIM base URL (give this to the directory)</span><input id="scim-base-url" value="${esc(base)}" readonly></label>
          ${accessReviewScimToken ? `<div class="note mt10" style="border-left:3px solid var(--tiger)">${icon("alert")} <b>Copy this token now.</b> It is shown only once and cannot be read again. <div class="mt6" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;word-break:break-all" id="scim-new-token">${esc(accessReviewScimToken)}</div></div>` : `<div class="tiny dim mt8">${scim.hasToken ? `${icon("shield")}A bearer token is saved, ending in <b>${esc(scim.tokenTail || "")}</b>. It is stored as a hash, not as text.` : `${icon("alert")}No bearer token is saved yet. Generate one and copy it into the directory.`}${scim.lastSeenAt ? ` Last directory call ${esc(fmtDateTime(scim.lastSeenAt))}${scim.lastAction ? ` · ${esc(scim.lastAction)}` : ""}.` : ""}</div>`}
          <div class="grid g2 mt10">
            <label class="field" style="margin-bottom:0"><span>Starting role for new accounts</span><select id="scim-default-role"><option value="worker"${role === "worker" ? " selected" : ""}>Crew member</option><option value="sales"${role === "sales" ? " selected" : ""}>Sales associate</option></select></label>
            <label class="checkline" style="align-self:end;margin-bottom:8px"><input type="checkbox" id="scim-enabled"${scim.enabled ? " checked" : ""}> Turn on automatic user setup</label>
          </div>
          <div class="btn-row mt10"><button class="btn primary sm" data-action="scim-config-save">${icon("check")}Save SCIM settings</button><button class="btn ghost sm" data-action="scim-token-rotate">${icon("lock")}${scim.hasToken ? "Generate a new token" : "Generate a token"}</button></div>
          <div class="tiny dim mt10">${icon("shield")}The directory uses the base URL and the bearer token. Only one starting role can be chosen; directory groups do not change roles yet.</div>
        </div>`;
      })()}

      <div class="card mt18" id="two-factor-rule">
        <div class="card-head"><h3>${icon("shield")}Two-factor for everyone</h3>${accessReviewSecurity && accessReviewSecurity.requireTwoFactor ? badge("Required", "ok") : badge("Optional", "warn")}</div>
        <p class="small muted">When this is required, every person in the office must set up a six-digit code before the office opens to them. The office itself refuses to answer until the code is on, so a stolen password alone cannot reach a single record. A person who is already inside keeps working; the rule meets them at their next sign-in.</p>
        <div class="btn-row mt10"><button class="btn ${accessReviewSecurity && accessReviewSecurity.requireTwoFactor ? "ghost" : "primary"} sm" data-action="security-two-factor-toggle">${icon("lock")}${accessReviewSecurity && accessReviewSecurity.requireTwoFactor ? "Make two-factor optional" : "Require two-factor from everyone"}</button></div>
        <div class="tiny dim mt10">${remote.accessReviewSealed ? `${icon("shield")}The two-factor keys on this office are sealed with AES-GCM, under a key kept outside the office record.` : `${icon("alert")}The two-factor keys on this office are not sealed: no key is set in the office settings. A copy of the office record could be used to make a code.`}</div>
      </div>

      ${accessReviewCache === null ? `<div class="card"><div class="note">The list comes from the office. It is being read now.</div></div>` : `
      <div class="card flush">
        <div class="card-head" style="padding:16px 18px 0;margin-bottom:8px"><h3>Accounts on file</h3><div class="right">${badge(`Read ${fmtDateTime(new Date(accessReviewAt).toISOString())}`, "muted")}</div></div>
        <table class="table">
          <thead><tr><th>Person</th><th>Role</th><th>Can sign in</th><th>Two-factor</th><th>Last seen</th><th>Devices here</th><th></th></tr></thead>
          <tbody>${people.length ? people.map(row).join("") : '<tr><td colspan="7"><div class="empty"><b>No accounts yet</b>Nobody can sign in to this office.</div></td></tr>'}</tbody>
        </table>
      </div>
      <div class="tiny dim mt10">The office answers this list, so it shows who holds a password and who turned two-factor on. "Last seen" is the newest line that person wrote in the audit trail. "Devices here" counts sign-ins recorded on this copy of the app. A person who left the company should be removed here, and the removal is written into the trail.</div>`}
      `
    };
  }
  var handlers28 = {
    "security-two-factor-toggle": async () => {
      const now = Boolean(accessReviewSecurity && accessReviewSecurity.requireTwoFactor);
      const res = await securitySet(!now);
      if (!res.ok) return toast("The office rule did not change", res.error || "Try again in a moment.", "warn");
      accessReviewSecurity = { ...(accessReviewSecurity || {}), requireTwoFactor: res.requireTwoFactor, sessionHours: res.sessionHours, maxDevices: res.maxDevices, at: new Date().toISOString(), by: "" };
      addAudit({
        action: res.requireTwoFactor ? "Two-factor required for everyone" : "Two-factor no longer required",
        subject: "Office security",
        outcome: res.requireTwoFactor ? "Every person must set up a code before the office opens to them" : "Each person chooses for their own account"
      });
      render();
      toast(
        res.requireTwoFactor ? "Two-factor is required" : "Two-factor is optional",
        res.requireTwoFactor ? "Everyone must set up a code before the office opens to them." : "Each person chooses for their own account.",
        "ok"
      );
    },
    "security-policy-save": async () => {
      const hours = Number((document.getElementById("session-policy-hours") || {}).value);
      const devices = Number((document.getElementById("session-policy-devices") || {}).value);
      if (!Number.isInteger(hours) || hours < 1 || hours > 24) return toast("Session length not saved", "Choose a length from 1 to 24 whole hours.", "warn");
      if (!Number.isInteger(devices) || devices < 1 || devices > 10) return toast("Device limit not saved", "Choose a limit from 1 to 10 devices.", "warn");
      const res = await securitySet({ sessionHours: hours, maxDevices: devices });
      if (!res.ok) return toast("Session policy did not change", res.error || "Try again in a moment.", "warn");
      accessReviewSecurity = { ...(accessReviewSecurity || {}), requireTwoFactor: res.requireTwoFactor, sessionHours: res.sessionHours, maxDevices: res.maxDevices, at: new Date().toISOString(), by: "" };
      addAudit({
        action: "Session policy changed",
        subject: "Office security",
        outcome: `Each session lasts ${res.sessionHours} hour${res.sessionHours === 1 ? "" : "s"}; each person may hold ${res.maxDevices} device${res.maxDevices === 1 ? "" : "s"}`
      });
      render();
      toast("Session policy saved", `Sessions last ${res.sessionHours} hour${res.sessionHours === 1 ? "" : "s"} and each person may hold ${res.maxDevices} device${res.maxDevices === 1 ? "" : "s"}.`, "ok");
    },
    "admin-ip-save": async () => {
      const raw = String((document.getElementById("admin-ip-list") || {}).value || "");
      const confirmLockout = Boolean((document.getElementById("admin-ip-confirm") || {}).checked);
      const res = await securitySet({ adminAllowlist: raw, confirmLockout });
      if (!res.ok) return toast("Administrator networks did not save", res.error || "Try again in a moment.", "warn");
      const list = Array.isArray(res.adminAllowlist) ? res.adminAllowlist : [];
      accessReviewSecurity = { ...(accessReviewSecurity || {}), requireTwoFactor: res.requireTwoFactor, sessionHours: res.sessionHours, maxDevices: res.maxDevices, adminAllowlist: list, yourIp: res.yourIp || (accessReviewSecurity && accessReviewSecurity.yourIp) || "", at: new Date().toISOString(), by: "" };
      addAudit({
        action: "Administrator network list changed",
        subject: "Office security",
        outcome: list.length ? `Administrator access allowed from ${list.join(", ")}` : "Off: administrators may sign in from any network"
      });
      render();
      toast("Administrator networks saved", list.length ? `Administrators may sign in only from ${list.length} address${list.length === 1 ? "" : "es"} or range${list.length === 1 ? "" : "s"}.` : "Off. Administrators may sign in from any network.", "ok");
    },
    "sso-config-save": async () => {
      const rule = {
        label: String((document.getElementById("sso-label") || {}).value || "").trim(),
        issuer: String((document.getElementById("sso-issuer") || {}).value || "").trim(),
        clientId: String((document.getElementById("sso-client-id") || {}).value || "").trim(),
        clientSecret: String((document.getElementById("sso-client-secret") || {}).value || ""),
        domains: String((document.getElementById("sso-domains") || {}).value || "").trim(),
        enabled: Boolean((document.getElementById("sso-enabled") || {}).checked),
      };
      const res = await ssoConfigSet(rule);
      if (!res.ok) return toast("Single sign-on did not save", res.error || "Try again in a moment.", "warn");
      accessReviewSso = res;
      if (typeof remote !== "undefined" && remote) remote.sso = { enabled: res.enabled, label: res.label };
      addAudit({
        action: res.enabled ? "Single sign-on turned on" : "Single sign-on settings saved",
        subject: "Office security",
        outcome: `${res.label} · ${res.issuer}${res.domains.length ? ` · domains ${res.domains.join(", ")}` : ""}${res.enabled ? " · on" : " · off"}`
      });
      render();
      toast("Single sign-on saved", res.enabled ? `People can now sign in with ${res.label}.` : "Single sign-on is off. Password sign-in still works.", "ok");
    },
    "scim-config-save": async () => {
      const rule = {
        enabled: Boolean((document.getElementById("scim-enabled") || {}).checked),
        defaultRole: String((document.getElementById("scim-default-role") || {}).value || "worker"),
      };
      const res = await scimConfigSet(rule);
      if (!res.ok) return toast("SCIM settings did not save", res.error || "Try again in a moment.", "warn");
      accessReviewScim = res;
      accessReviewScimToken = "";
      addAudit({
        action: res.enabled ? "Automatic user setup turned on" : "Automatic user setup settings saved",
        subject: "Office security",
        outcome: `SCIM ${res.enabled ? "on" : "off"} · new accounts start as ${res.defaultRole === "sales" ? "sales associate" : "crew member"}`
      });
      render();
      toast("SCIM settings saved", res.enabled ? "The directory can now add and close accounts." : "Automatic user setup is off.", "ok");
    },
    "scim-token-rotate": async () => {
      const rule = {
        rotateToken: true,
        enabled: Boolean((document.getElementById("scim-enabled") || {}).checked),
        defaultRole: String((document.getElementById("scim-default-role") || {}).value || "worker"),
      };
      const res = await scimConfigSet(rule);
      if (!res.ok) return toast("SCIM token did not change", res.error || "Try again in a moment.", "warn");
      accessReviewScim = res;
      accessReviewScimToken = res.token || "";
      addAudit({
        action: "SCIM token generated",
        subject: "Office security",
        outcome: "A new bearer token was made; the old token no longer works"
      });
      render();
      toast("SCIM token made", "Copy it now. It is shown only once.", "ok");
    },
    "access-review-print": () => {
      window.print();
    },
    "access-review-save": async () => {
      const s2 = get();
      const people = (accessReviewCache || []).slice();
      if (!people.length) {
        toast("Nothing to save yet", "The list from the office has not arrived.", "warn");
        return;
      }
      const emailOf2 = (value) => String(value || "").toLowerCase();
      const trail = Array.isArray(s2.audit) ? s2.audit : [];
      const lastActionOf = (email) => {
        const line = trail.find((a) => emailOf2(a.actorEmail) === email);
        return line ? line.at : "";
      };
      const cell = (value) => {
        const text = value === undefined || value === null ? "" : String(value);
        return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
      };
      const lines = [
        "name,email,role,role_name,can_sign_in,two_factor,must_change_password,last_seen,account_created",
        ...people.map((p) => [p.name, p.email, p.role, p.roleName, p.canSignIn ? "yes" : "no", p.twoFactor ? "on" : "off", p.mustChange ? "yes" : "no", lastActionOf(emailOf2(p.email)), p.created].map(cell).join(","))
      ];
      download(`tiger-striped-access-review-${todayISO()}.csv`, lines.join("\n"));
      const admins = people.filter((p) => p.canSignIn && p.role === "admin").length;
      const noTwoFactor = people.filter((p) => p.canSignIn && !p.twoFactor).length;
      addAudit({
        action: "Access review taken",
        subject: "Access review",
        outcome: `${people.length} accounts, ${admins} administrator${admins === 1 ? "" : "s"}, ${noTwoFactor} without two-factor`
      });
      toast("Access review saved", `${people.length} accounts in one file`, "ok");
    }
  };
