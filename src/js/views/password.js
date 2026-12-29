  // files/js/views/password.js
  /* Two-factor for the owner and the administrators. Off until the office turns
     it on, then every sign-in needs a six-digit code as well as the password. */
  function twoFactorCard(s2) {
    const on = Boolean(s2.profile && s2.profile.twoFactor);
    const pending = s2.pendingTotp || null;
    const codes = Array.isArray(s2.twoFactorCodes) ? s2.twoFactorCodes : [];
    if (codes.length) {
      return `<div class="card mt18" id="two-factor-card">
        <div class="card-head"><h3>${icon("shield")}Two-factor is on</h3>${badge("Save these codes", "warn")}</div>
        <p class="small muted">Keep these one-time codes somewhere safe. Each one signs you in once if the phone with your app is lost. They are shown only now.</p>
        <div class="note mt10" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:1px">${codes.map((c) => esc(c)).join(" \xB7 ")}</div>
        <div class="btn-row mt10"><button type="button" class="btn primary sm" data-action="2fa-done">${icon("check")}I saved them</button></div>
      </div>`;
    }
    if (pending) {
      return `<div class="card mt18" id="two-factor-card">
        <div class="card-head"><h3>${icon("shield")}Finish two-factor</h3>${badge("One step left", "warn")}</div>
        <p class="small muted">Add this key to your authenticator app, or open the link on this device. Then type the six-digit number the app shows.</p>
        <div class="note mt10" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:2px">${esc(pending.secret)}</div>
        <div class="btn-row mt10"><a class="btn sm ghost" href="${esc(pending.url)}">${icon("lock")}Open in the app</a></div>
        <label class="field mt12"><span>Six-digit code</span><input id="2fa-code" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" /></label>
        <div class="btn-row mt10"><button type="button" class="btn primary sm" data-action="2fa-confirm">${icon("check")}Turn on two-factor</button></div>
      </div>`;
    }
    if (on) {
      return `<div class="card mt18" id="two-factor-card">
        <div class="card-head"><h3>${icon("shield")}Two-factor is on</h3>${badge("On", "ok")}</div>
        <p class="small muted">Every sign-in to this account needs the password and a six-digit code from your authenticator app.</p>
        <label class="field mt12"><span>Password, to turn it off</span><input id="2fa-password" type="password" autocomplete="current-password" /></label>
        <div class="btn-row mt10"><button type="button" class="btn ghost sm" data-action="2fa-off">Turn off two-factor</button></div>
      </div>`;
    }
    return `<div class="card mt18" id="two-factor-card">
      <div class="card-head"><h3>${icon("shield")}Two-factor</h3>${badge("Off", "warn")}</div>
      <p class="small muted">Turn on a six-digit code from an authenticator app. A stolen password alone then cannot open this account. The owner and every administrator should turn it on.</p>
      <div class="btn-row mt10"><button type="button" class="btn primary sm" data-action="2fa-start">${icon("lock")}Turn on two-factor</button></div>
    </div>`;
  }
  /* The wall an office that requires two-factor puts up: the office itself
     refuses to answer until the code is on, so this is the only screen that can
     work. It holds the setup card, and a way out. */
  function twoFactorGatePage(s2) {
    return {
      title: "Two-factor is required",
      bare: true,
      html: `
    <div class="auth-shell">
      <div class="auth-card" style="grid-template-columns:minmax(0,1fr);max-width:560px;margin:28px auto">
        <main class="auth-main">
          <div class="mb18 flex gap10" style="align-items:center;gap:12px">
            ${tsMonogram("lg")}
            <div class="brand-sub">Office security</div>
          </div>
          <h2>Your office requires two-factor</h2>
          <p class="sub">Everyone in this office signs in with a password and a six-digit code. Set up the code now: the office stays closed to you until it is on.</p>
          ${twoFactorCard(s2)}
          <p class="tiny dim mt14">Signed in as <b>${esc(s2.auth.email || "")}</b>. <button class="btn xs ghost" type="button" data-action="signout">Sign out</button></p>
        </main>
      </div>
    </div>`
    };
  }
  function changePassword2() {
    const s2 = get();
    return {
      title: "Choose a new password",
      bare: true,
      html: `
    <div class="auth-shell">
      <div class="auth-card" style="grid-template-columns:minmax(0,1fr);max-width:560px;margin:28px auto">
        <main class="auth-main">
          <div class="mb18 flex gap10" style="align-items:center;gap:12px">
            ${tsMonogram("lg")}
            <div class="brand-sub">${s2.role === "admin" ? "Owner account" : "Your account"}</div>
          </div>
          <h2>Set your own password</h2>
          <p class="sub">Signed in as <b>${esc(s2.auth.email || OWNER_EMAIL)}</b>. We send a six-digit code to the email on the account, then you choose the password you want. Nothing changes without that code.</p>
          <form data-action="password-change" class="mt14">
            ${field({ label: "Current password", id: "pw-current", type: "password", value: "", placeholder: "The password you signed in with", attrs: 'autocomplete="current-password"' })}
            <div class="btn-row mt8"><button class="btn sm ghost" type="button" data-action="pw-code-send">${icon("send")}Send my code by email</button></div>
            ${field({ label: "Code from the message", id: "pw-code", value: "", placeholder: "Six digits", attrs: 'autocomplete="one-time-code" inputmode="numeric"' })}
            <div class="form-grid">
              ${field({ label: "New password", id: "pw-new", type: "password", value: "", placeholder: "At least 12 characters", hint: "At least 12 characters, with a letter and a number.", attrs: 'autocomplete="new-password"' })}
              ${field({ label: "Confirm new password", id: "pw-confirm", type: "password", value: "", placeholder: "Repeat the new password", attrs: 'autocomplete="new-password"' })}
            </div>
            <button class="btn primary block mt12" type="submit">${icon("lock")}Save password and open the portal</button>
          </form>
          ${s2.role === "admin" ? twoFactorCard(s2) : ""}
          ${s2.role === "admin" ? `<div class="note mt14">${icon("shield")} Appoint or remove other administrators from <b>People &amp; access</b>. The owner account always keeps administrator access.</div>` : ""}
          <div class="auth-foot mt12"><button class="btn ghost sm" type="button" data-action="signout">${icon("logout")}Sign out</button></div>
        </main>
      </div>
    </div>`
    };
  }
  var handlers9 = {
    "2fa-start": async () => {
      const s2 = get();
      const res = await startTwoFactor();
      if (!res.ok) return toast("Two-factor did not start", res.error || "Try again in a moment.", "warn");
      s2.pendingTotp = { secret: res.secret, url: res.url };
      delete s2.twoFactorCodes;
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      toast("Key ready", "Add the key to your authenticator app, then type the number it shows.", "info");
    },
    "2fa-confirm": async () => {
      const s2 = get();
      const code = String(val("2fa-code") || "").replace(/\s/g, "");
      if (!code) return toast("Code needed", "Type the six-digit number your app shows.", "warn");
      const res = await confirmTwoFactor(code);
      if (!res.ok) return toast("Code not accepted", res.error || "Check the number and try again.", "warn");
      delete s2.pendingTotp;
      s2.profile = { ...s2.profile || {}, twoFactor: true };
      /* The office is open again: the wall comes down as soon as the code is on. */
      s2.twoFactorRequired = false;
      s2.twoFactorCodes = res.codes;
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      toast("Two-factor is on", "Save the one-time codes shown on this page. They are your way back in if the phone is lost.", "ok");
    },
    "2fa-done": () => {
      const s2 = get();
      delete s2.twoFactorCodes;
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      toast("Saved", "Keep the codes away from this screen and out of this chat.", "ok");
    },
    "2fa-off": async () => {
      const s2 = get();
      const password = String(val("2fa-password") || "");
      if (!password) return toast("Password needed", "Type your password to turn two-factor off.", "warn");
      const res = await offTwoFactor(password);
      if (!res.ok) return toast("Two-factor stays on", res.error || "That password did not match.", "warn");
      s2.profile = { ...s2.profile || {}, twoFactor: false };
      delete s2.pendingTotp;
      delete s2.twoFactorCodes;
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      toast("Two-factor is off", "This account signs in with the password alone again.", "warn");
    },
    "pw-code-send": async () => {
      const s2 = get();
      const email = String(s2.auth?.email || "").trim();
      if (!email) return toast("Signed-in email missing", "Sign in again, then ask for a code.", "warn");
      await probe();
      if (remote.available === false) return toast("Server needed", "Codes are sent by the Tiger Striped server. Try again when you are online.", "warn");
      const res = await sendCode(email, "email");
      if (!res.ok) return toast("Code not sent", res.error || "Try again in a moment.", "warn");
      const delivery = res.delivery || {};
      if (delivery.mode === "postbox") toast("Code filed, not sent", "Email sending is not switched on for this site, so the code was kept in the site's email log instead of being delivered. Connect a mailbox in Sites \u2192 Secrets so it can reach you.", "warn");
      else toast("Email on its way", `The six-digit code is going to ${delivery.sentTo || email}. It lasts ten minutes.`, "ok");
    },
    "password-change": async () => {
      const s2 = get();
      const current = String(val("pw-current") || "");
      const next = String(val("pw-new") || "");
      const confirm2 = String(val("pw-confirm") || "");
      const code = String(val("pw-code") || "").trim();
      if (!current) return toast("Current password needed", "Enter the password you signed in with.", "warn");
      if (!code) return toast("Code needed", "Ask for a code by email and enter it here.", "warn");
      if (next !== confirm2) return toast("Passwords do not match", "Re-enter the new password.", "warn");
      const problem = passwordProblem(next, { email: s2.auth.email, name: s2.profile.name });
      if (problem) return toast("Password needs work", problem, "warn");
      await probe();
      if (remote.available === false) return toast("Server needed", "The code and the password are checked on the Tiger Striped server. Try again when you are online.", "warn");
      const res = await changePassword(current, next, code);
      if (!res.ok) return toast("Password not changed", res.error || "Check the current password and the code, then try again.", "warn");
      /* The device keeps its own copy of the password so it can still be used
         offline; without this the old password would keep working here. */
      await rememberPassword(String(s2.auth.email || "").trim(), next);
      s2.auth.mustChange = false;
      s2.auth.passwordChangedAt = (/* @__PURE__ */ new Date()).toISOString();
      s2.auth.lastLogin = (/* @__PURE__ */ new Date()).toISOString();
      s2.ownerEmail = s2.ownerEmail || OWNER_EMAIL;
      save();
      toast("Password changed", "Your account now uses the new password. That code cannot be used again.", "ok");
      location.hash = "#/welcome";
      window.dispatchEvent(new Event("tsf:workspace-sync"));
    }
  };

