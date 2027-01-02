  // files/js/views/privacy.js
  /* Privacy is a page, not a promise buried in a footer: what the office keeps,
     what this device keeps, what is never collected, and the controls to take a
     copy, sign out, clear the offline copy, or ask for deletion. Nothing on this
     page deletes an account by itself. */
  function privacyPage() {
    const s2 = get();
    const signedIn = Boolean(s2.auth?.onboarded && !s2.auth?.signedOut);
    const email = String(s2.auth?.email || s2.profile?.email || "").trim();
    if (!signedIn) {
      return {
        title: "Privacy & account",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>Privacy &amp; account</h1><div class="lede">A copy, a sign-out and a deletion request live here.</div></div></div>
        <div class="card">${emptyState("Sign in to control your account", "Your data controls are tied to your account, so they only open after you sign in.", { icon: "lock", href: "#/signin", label: "Sign in" })}</div>`
      };
    }
    const feedbackCount = Array.isArray(s2.feedback) ? s2.feedback.length : 0;
    const accountEmail = String(s2.auth?.email || s2.profile?.email || "").toLowerCase();
    const mySession = s2.auth?.sessionId || "";
    const sessionRows = (Array.isArray(s2.sessions) ? s2.sessions.filter((x) => x && x.id) : [])
      .filter((x) => !accountEmail || String(x.email || "").toLowerCase() === accountEmail)
      .sort((a, b) => new Date(b.seen || b.at || 0) - new Date(a.seen || a.at || 0));
    const myDeletion = (Array.isArray(s2.cases) ? s2.cases : [])
      .filter((c) => c && c.deletion && String(c.deletion.email || "").toLowerCase() === accountEmail)
      .sort((a, b) => new Date(b.deletion.at || b.openedAt || 0) - new Date(a.deletion.at || a.openedAt || 0))[0];
    const deletionStatus = myDeletion ? myDeletion.deletion.status : "";
    const deletionNote = myDeletion ? myDeletion.deletion.status === "declined" ? myDeletion.deletion.reason || "" : (myDeletion.messages || []).filter((m) => m.from === "agent").slice(-1)[0]?.body || "" : "";
    const deletionState = !myDeletion ? "" : `<div class="note ${deletionStatus === "approved" ? "bad" : ""} mt12">${icon("shield")} <b>${deletionStatus === "requested" ? "With the office" : deletionStatus === "approved" ? "Account closed" : "Account kept"}</b> \xB7 case ${esc(myDeletion.id)}${myDeletion.deletion.at || myDeletion.openedAt ? ` \xB7 opened ${esc(fmtDate(String(myDeletion.deletion.at || myDeletion.openedAt).slice(0, 10)))}` : ""}. ${esc(deletionStatus === "requested" ? "Nothing is deleted until the office decides. Anything you add to the case is read with the request." : deletionNote)}</div>`;
    const deviceCard = `<div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Signed-in devices</h3><div class="right flex gap8 wrap">${badge(`${sessionRows.length} device${sessionRows.length === 1 ? "" : "s"}`, "muted")}<a class="btn xs ghost" href="#/devices" id="privacy-open-devices">${icon("phone")}Open devices screen</a><button class="btn xs ghost" type="button" data-action="privacy-devices-print" id="privacy-devices-print">${icon("bill")}Print</button></div></div>
        <div class="small muted">Sign-ins recorded on this device are listed here, most recently used first. Signing one out removes it from this device's list the next time the app opens here. An administrator can close a sign-in on every device from Access review. Nothing on the account is deleted.</div>
        ${sessionRows.length ? `<div class="setup-list mt12">${sessionRows.map((x) => `<div class="setup-row">
          <div>
            <div class="flex gap8" style="align-items:center;flex-wrap:wrap"><b>${esc(x.device || "Unknown device")}</b>${x.id === mySession ? badge("This device", "ok") : ""}</div>
            <div class="tiny dim">${esc(x.email || "Signed in")}${x.role ? ` \xB7 ${esc(adminRoleLabel(x.role))}` : ""}</div>
            <div class="tiny dim">${x.at ? `Signed in ${esc(fmtDate(String(x.at).slice(0, 10)))}` : "Signed in"}${x.seen ? ` \xB7 last seen ${esc(timeAgo(x.seen))}` : ""}</div>
          </div>
          <div class="setup-actions">${x.id === mySession ? "" : `<button class="btn xs ghost" type="button" data-action="session-signout" data-id="${esc(x.id)}">${icon("logout")}Sign out</button>`}</div>
        </div>`).join("")}</div>` : emptyState("No devices on record", "The next device that signs in to this account appears here.", { icon: "shield" })}
        <div class="tiny dim mt10">A device you do not recognise? Ask an administrator to remove the sign-in from Access review, then change your password.</div>
      </div>`;
    return {
      title: "Privacy & account",
      eyebrow: "Tiger Striped",
      html: `<div class="page-head"><div><h1>Privacy &amp; account</h1><div class="lede">See what is kept, take a copy, and choose how this account is used.</div></div><div class="right">${badge("You are in control", "tiger")}</div></div>

      <div class="grid g2">
        <div class="card">
          <div class="card-head"><h3>${icon("cloud")}What the office keeps</h3></div>
          <div class="small muted">Your name and sign-in email, your company, and the jobs, quotes, invoices, messages and papers your account can see. Staff with the right access can open those records; changing an important record is written to the audit trail.</div>
          <div class="tiny dim mt10">The office copy is the shared book of record. It is not sold or used for advertising.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("phone")}What this device keeps</h3></div>
          <div class="small muted">A working copy of the app is kept in this browser so a dropped signal does not lose a job note, a quote or a photo. It is protected by the browser's own storage for this site.</div>
          <div class="tiny dim mt10">Clearing the offline copy removes this device's copy; it never deletes the company records on the server. Signing out closes the session but keeps the working copy on this device until you clear it.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("shield")}What is never collected</h3></div>
          <div class="small muted">No contact list, no continuous location, and no microphone or camera until you deliberately open the scanner or a photo tool. Card payments are handled by Stripe or PayPal on their own secure payment pages; this app does not keep a card number.</div>
          <div class="tiny dim mt10">Feedback attaches the page you were on, your role and any picture you choose to add. It never attaches a password or a card number.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon("user")}This account</h3></div>
          <div class="setup-list">
            <div class="setup-row"><div><b>${esc(s2.profile?.name || s2.ownerName || "Your account")}</b><div class="tiny dim">${esc(email || "Signed in")}</div></div><div class="right">${badge(adminRoleLabel(s2.role), "muted")}</div></div>
            <div class="setup-row"><div><b>Signed in on this device</b><div class="tiny dim">${esc(location.host || "This browser")}</div></div></div>
            <div class="setup-row"><div><b>Feedback notes</b><div class="tiny dim">${feedbackCount ? `${feedbackCount} sent from this account` : "None sent yet"}</div></div></div>
            ${s2.role === "admin" ? `<div class="setup-row" id="privacy-super-xp"><div><b>Super XP</b><div class="tiny dim">Separate from career XP and kept on this account</div></div><div class="right flex gap8 wrap">${superTokenChipHtml("admin", "", "privacy-super-tokens")}<button class="btn xs primary" type="button" data-action="super-xp-open" data-id="account" id="privacy-super-xp-open">${icon("star")}Buy Super XP</button></div></div>` : ""}
          </div>
          <div class="btn-row mt14">
            <button class="btn primary" type="button" data-action="privacy-export">${icon("download")}Download my copy</button>
            <button class="btn ghost" type="button" data-action="signout">${icon("logout")}Sign out this device</button>
          </div>
          <div class="tiny dim mt8">The copy covers the records this app holds for the company, with passwords, tokens and payment numbers removed. Keep the file private.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("spark")}AI helpers can send data outside Tiger Striped</h3></div>
        <div class="small muted">Ask Reno, Atlas, AI insights, satellite AI, roof photos and receipt reading can use AI. With no company AI key, free public third-party providers answer by default. Your question, screen text, photos and the company or customer records needed for the answer can leave Tiger Striped and go to that provider. With a company AI key, Ask Reno, Atlas and AI insights use only your provider and no free public AI provider is used. Roof photos and receipt reading also stop using free public vision when a company AI key is set. Satellite picture checks still use the free public vision lane. Do not type passwords, payment card numbers or private IDs.</div>
        <div class="tiny dim mt10">Set a company AI key on the server to use your company AI account. Built-in rules and on-device reading still work when no AI provider answers.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}Data agreement and outside services</h3></div>
        <div class="small muted">The data processing agreement draft and the subprocessor list name every outside service that can touch company data in this build, and when each is used. The draft is marked for the customer's lawyer to review. The draft data location note says where the data sits on the hosting platform and marks the storage country and the governing law to decide.</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/dpa">${icon("file")}Open the data agreement</a><a class="btn ghost" href="#/location">${icon("cloud")}Data location note</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/gdpr">${icon("file")}GDPR and PIPEDA pack</a><a class="btn ghost" href="#/policies">${icon("file")}Written policies and HIPAA decision</a><a class="btn ghost" href="/api/gdpr.txt" download>${icon("download")}Privacy notice and breach plan (text)</a></div>
      </div>

      ${deviceCard}

      <div class="card mt18">
        <div class="card-head"><h3>${icon("lock")}Account deletion</h3><div class="right">${badge("By request", "warn")}</div></div>
        <div class="small muted">Ask the office to delete or close this account. Nothing is deleted when you send the request: the office verifies who is asking and talks to you first, because a company record can belong to more than one person.</div>
        ${deletionState}
        ${deletionStatus === "requested" ? (get().role === "worker" ? "" : `<div class="btn-row mt14"><a class="btn ghost" href="#/support">${icon("chat")}Open the case</a></div>`) : `<div class="btn-row mt14">
          <button class="btn danger" type="button" data-action="privacy-delete">Request account deletion</button>
          ${get().role === "worker" ? "" : `<a class="btn ghost" href="#/support">${icon("chat")}Ask a privacy question</a>`}
        </div>`}
        <div class="tiny dim mt10">A request is written to the audit trail. You can keep using the account while it is reviewed.</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("settings")}This device only</h3></div>
        <div class="small muted">Clear the offline copy from this browser without touching the company records. The app downloads a fresh copy from the server the next time it opens with your server sign-in active. The seven-day sign-in pass on this device is cleared too, so signing in again offline needs a signal.</div>
        <div class="btn-row mt14">
          <button class="btn subtle" type="button" data-action="reset-demo">${icon("archive")}Clear this device's copy</button>
        </div>
      </div>`
    };
  }
