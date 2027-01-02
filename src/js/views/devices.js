  // files/js/views/devices.js
  /* Devices: every phone, tablet and computer signed in to this account, the
     one in your hand marked, and a sign-out button on the rest. It reads only
     the sign-ins kept on this device and the account it belongs to. */
  function devicesPage() {
    const s2 = get();
    const signedIn = Boolean(s2.auth?.onboarded && !s2.auth?.signedOut);
    if (!signedIn) {
      return {
        title: "Devices",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head" id="devices-page"><div><h1>Devices</h1><div class="lede">Phones, tablets and computers signed in to this account.</div></div></div>
        <div class="card">${emptyState("Sign in to see your devices", "Your devices are tied to your account, so the list opens after you sign in.", { icon: "phone", href: "#/signin", label: "Sign in" })}</div>`
      };
    }
    const accountEmail = String(s2.auth?.email || s2.profile?.email || "").toLowerCase();
    const mySession = s2.auth?.sessionId || "";
    const sessionRows = (Array.isArray(s2.sessions) ? s2.sessions.filter((x) => x && x.id) : [])
      .filter((x) => !accountEmail || String(x.email || "").toLowerCase() === accountEmail)
      .sort((a, b) => new Date(b.seen || b.at || 0) - new Date(a.seen || a.at || 0));
    const current = sessionRows.find((x) => x.id === mySession);
    const latest = sessionRows[0];
    const isAdmin = s2.role === "admin";
    const row = (x) => `<div class="setup-row" data-device-id="${esc(x.id)}" data-device-current="${x.id === mySession ? "yes" : "no"}">
      <div>
        <div class="flex gap8" style="align-items:center;flex-wrap:wrap"><b>${esc(x.device || "Unknown device")}</b>${x.id === mySession ? badge("This device", "ok") : ""}</div>
        <div class="tiny dim">${esc(x.email || "Signed in")}${x.role ? ` \xB7 ${esc(adminRoleLabel(x.role))}` : ""}</div>
        <div class="tiny dim">${x.at ? `Signed in ${esc(fmtDate(String(x.at).slice(0, 10)))}` : "Signed in"}${x.seen ? ` \xB7 last seen ${esc(timeAgo(x.seen))}` : ""}</div>
      </div>
      <div class="setup-actions">${x.id === mySession ? "" : `<button class="btn xs ghost" type="button" data-action="session-signout" data-id="${esc(x.id)}" id="device-signout-${esc(x.id)}">${icon("logout")}Sign out</button>`}</div>
    </div>`;
    return {
      title: "Devices",
      eyebrow: "Tiger Striped",
      html: `<div class="page-head" id="devices-page">
        <div><h1>${icon("phone")}Devices</h1><div class="lede">Phones, tablets and computers signed in to this account. Sign out any device you do not recognise.</div></div>
        <div class="actions">
          <button class="btn primary" type="button" data-action="devices-print" id="devices-print">${icon("bill")}Print</button>
          <a class="btn ghost" href="#/privacy">${icon("lock")}Privacy &amp; account</a>
          <a class="btn subtle" href="#/security">${icon("shield")}Security page</a>
        </div>
      </div>

      <div class="grid g3 mt18" id="devices-summary">
        ${stat({ k: "Signed in", v: String(sessionRows.length), s: `device${sessionRows.length === 1 ? "" : "s"} on this account`, tone: sessionRows.length ? "accent" : "warn" })}
        ${stat({ k: "This device", v: current ? (current.device || "This browser") : "This browser", s: current?.seen ? `Last seen ${timeAgo(current.seen)}` : "Signed in on this device" })}
        ${stat({ k: "Last activity", v: latest?.seen ? timeAgo(latest.seen) : "No sign-in yet", s: latest?.device || "No devices on record" })}
      </div>

      <div class="card mt18" id="devices-card">
        <div class="card-head"><h3>${icon("shield")}Signed-in devices</h3><div class="right flex gap8 wrap">${badge(`${sessionRows.length} device${sessionRows.length === 1 ? "" : "s"}`, "muted")}<button class="btn xs ghost" type="button" data-action="devices-print" id="devices-print-again">${icon("bill")}Print</button></div></div>
        <div class="small muted">Sign-ins recorded on this device are listed here, most recently used first. Signing one out removes it from this device's list and marks it closed, so that device signs itself out the next time it opens here. An administrator can close a sign-in on every device from Access review. Nothing on the account is deleted.</div>
        ${sessionRows.length ? `<div class="setup-list mt12" id="devices-list">${sessionRows.map(row).join("")}</div>` : emptyState("No devices on record", "The next device that signs in to this account appears here.", { icon: "shield" })}
        <div class="tiny dim mt10">A device you do not recognise? Sign it out, change your password, then ask an administrator to remove the sign-in from Access review.</div>
      </div>

      <div class="grid g2 mt18">
        <div class="card" id="devices-how-card">
          <div class="card-head"><h3>${icon("clock")}How signing out works</h3></div>
          <div class="small muted">A sign-in lasts 12 hours by default and the owner can set 1 to 24 hours and 1 to 10 devices per person from Access review. Using the app renews the session for the same length. Signing out another device here marks its sign-in closed; the office keeps the session count and can close every device from Access review.</div>
          <div class="tiny dim mt10">Signing out does not clear the working copy of the app left on that device. Clear the offline copy in Privacy &amp; account on that device, or ask the office to reset it.</div>
          <div class="btn-row mt12">
            <a class="btn ghost" href="#/privacy">${icon("lock")}Privacy &amp; account</a>
            ${isAdmin ? `<a class="btn ghost" href="#/access-review" id="devices-access-review">${icon("shield")}Access review</a>` : ""}
          </div>
        </div>
        <div class="card" id="devices-protect-card">
          <div class="card-head"><h3>${icon("shield")}Protect this account</h3></div>
          <div class="small muted">Use a password nobody else knows, and turn on two-factor with a code from an authenticator app. The owner can require two-factor for every staff account. The office record shows which key mode is in force, and the Encryption statement names what is encrypted and what is not.</div>
          <div class="btn-row mt12">
            <a class="btn ghost" href="#/encryption">${icon("lock")}Encryption statement</a>
            <a class="btn ghost" href="#/security">${icon("shield")}Security page</a>
            <a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a>
          </div>
        </div>
      </div>`,
    };
  }
