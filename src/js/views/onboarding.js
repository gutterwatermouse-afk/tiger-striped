  // files/js/views/onboarding.js
  var step = 1;
  var showReset = false;
  var TOTAL = 3;
  var ROLE_CARDS = [
    { id: "admin", icon: "shield", label: "Owner setup", desc: "Create or replace the owner account with the private setup code from Sites \u2192 Secrets." },
    { id: "sales", icon: "user", label: "Sales associate", desc: "Apply to join the sales team. Sign-in opens after the interview and office approval." },
    { id: "contractor", icon: "hammer", label: "Partner", desc: "Apply as a partner contractor. Sign-in and bidding open after the interview and office approval." },
    { id: "customer", icon: "home", label: "Customer", desc: "Create or sign in to your customer account and follow your job from quote to crew." }
  ];
  var brand = () => `<div class="flex gap10" style="align-items:center;gap:12px">
  ${tsMonogram("lg")}
  <div class="brand-sub">Alberta</div>
</div>`;
  function onboarding() {
    const s2 = get();
    return {
      title: "Welcome",
      bare: true,
      html: `
    <div class="auth-shell">
      ${installAppRow()}
      ${trialBanner()}
      <div class="auth-card">
        <aside class="auth-aside">
          ${brand()}
          <div>
            <h1>Projects, bids and crews in one place.</h1>
            <p class="lede mt10">Tiger Striped sells renovation work through a sealed-bid auction, per unit for each trade. Carefully selected partners bid, their crews install, the office invoices \u2014 everything is tracked.</p>
          </div>
          <div class="auth-points">
            <div class="auth-point"><span class="tick">${icon("gavel")}</span><div><b>One rate per unit.</b> Partners bid under the posted price for the trade, and the lowest bid at or above the office floor wins the job.</div></div>
            <div class="auth-point"><span class="tick">${icon("shield")}</span><div><b>Safety before work starts.</b> No work starts without a daily safety sign-off and the required safety plan for the job.</div></div>
            <div class="auth-point"><span class="tick">${icon("pin")}</span><div><b>Every job on the map.</b> Real satellite imagery, live progress and installed units by address.</div></div>
          </div>
          <div class="sim-note" style="margin-top:auto"><b>Your company, online.</b> Every job, bid, invoice and payment is saved to your Tiger Striped account and opens on any device.</div>
        </aside>
        <main class="auth-main">
          <div class="steps">${Array.from({ length: TOTAL }, (_, i) => `<i class="${i + 1 === step ? "on" : i + 1 < step ? "done" : ""}"></i>`).join("")}</div>
          ${step === 1 ? stepRole(s2) : ""}
          ${step === 2 ? stepProfile(s2) : ""}
          ${step === 3 ? stepReady(s2) : ""}
          <div class="auth-foot">Step ${step} of ${TOTAL} \xB7 Tiger Striped is an Alberta general contractor and this is its operations app.</div>
        </main>
      </div>
    </div>`
    };
  }
  function stepRole(s2) {
    return `
    <h2>How would you like to get started?</h2>
    <p class="sub">Choose the path that fits. Customer accounts are created here; sales and partner sign-in opens after the application, interview and office approval; the owner account is set up with the private setup code.</p>
    <div class="col gap10 mt14">
      ${ROLE_CARDS.map((r) => `<button class="card pad-sm" data-action="auth-role" data-id="${r.id}" style="text-align:left;cursor:pointer;border:1px solid ${s2.role === r.id ? "var(--tiger)" : "var(--line)"};background:${s2.role === r.id ? "rgba(255,138,31,.1)" : "rgba(255,255,255,.02)"}">
        <div class="flex gap10" style="align-items:center">
          <span class="avatar ${r.id === "contractor" ? "viking" : "tiger"}">${icon(r.icon)}</span>
          <div style="flex:1"><div style="font-weight:640;font-size:16.3px">${esc(r.label)}</div><div class="tiny muted">${esc(r.desc)}</div></div>
          ${s2.role === r.id ? badge("Selected", "tiger") : ""}
        </div>
      </button>`).join("")}
    </div>
    <button class="btn primary block mt16" data-action="auth-role" data-id="${s2.role}">${icon("send")}Continue</button>
    <button class="btn ghost block mt10" data-action="guest-mode">${icon("eye")}Just looking? Continue as a guest</button>
    <p class="tiny dim mt6" style="margin-bottom:0">A guest can browse the trades, request a quote and use the ballpark. Nothing is saved to an account until you create one.</p>
    <div class="auth-foot mt12">Already have a Tiger Striped account? <a href="#" data-action="auth-signin">Sign in on this device</a></div>`;
  }
  function stepProfile(s2) {
    return `
    <h2>Your details</h2>
    <p class="sub">This is the name and email attached to the jobs, bids and invoices you work with.</p>
    <form data-action="auth-creds">
      ${field({ label: "Full name", id: "cr-name", value: s2.profile.name, placeholder: "First and last name" })}
      ${field({ label: "Email", id: "cr-email", type: "email", value: s2.auth.email, placeholder: "you@company.ca" })}
      <div class="form-grid">
        ${field({ label: "Password", id: "cr-password", type: "password", value: "", placeholder: "At least 12 characters", hint: "At least 12 characters, with a letter and a number", attrs: 'autocomplete="new-password"' })}
        ${field({ label: "Confirm password", id: "cr-confirm", type: "password", value: "", attrs: 'autocomplete="new-password"' })}
      </div>
      ${field({ label: "Owner setup code", id: "cr-setup-code", type: "password", value: "", placeholder: "From Sites \u2192 Secrets", hint: "The private setup code for the owner account. It is never stored in this browser.", attrs: 'autocomplete="off"' })}
      <p class="tiny dim mt8">Two-factor can be turned on after sign-in under Privacy &amp; account \u2192 Security. It is not switched on by this form.</p>
      <div class="btn-row mt14">
        <button class="btn ghost" type="button" data-action="auth-back">Back</button>
        <button class="btn primary" type="submit">${icon("check")}Create the owner account</button>
      </div>
    </form>
    <p class="auth-foot">The owner account is created on the Tiger Striped server with the private setup code. The server hashes the password; this browser never stores the setup code.</p>`;
  }
  function stepReady(s2) {
    const role = PERSONAS[s2.role] || PERSONAS.sales;
    return `
    <h2>You're set up</h2>
    <p class="sub">Signed in as ${esc(role.label)}. The portal opens on the operations board. An administrator can switch views from the top bar; this account opens its own portal.</p>
    <div class="card pad-sm" style="background:rgba(255,255,255,.03)">
      <div class="kv"><span class="k">Name</span><span class="v">${esc(s2.profile.name)}</span></div>
      <div class="kv"><span class="k">Email</span><span class="v">${esc(s2.auth.email)}</span></div>
      <div class="kv"><span class="k">View</span><span class="v">${esc(role.label)}</span></div>
      <div class="kv"><span class="k">Two-factor</span><span class="v">${s2.profile?.twoFactor ? "On" : "Off"}</span></div>
    </div>
    <div class="note mt14" style="border-left:3px solid var(--tiger)">
      ${icon("chat")} <b>First time here? Reno can walk you through it.</b> He points at the menu, the board, the money and the paperwork — one stop at a time, and you can skip any stop. It takes about two minutes.
    </div>
    <label class="checkline mt10"><input type="checkbox" id="tour-after" checked> Walk me through the portal when I enter</label>
    <div class="btn-row mt16">
      <button class="btn ghost" data-action="auth-back">Back</button>
      <button class="btn primary" data-action="auth-finish">${icon("roof")}Enter the portal</button>
    </div>`;
  }
  function testLoginsCard() {
    const contractors = TRIAL_ACCOUNTS.filter((p) => p.role === "contractor");
    const sales = TRIAL_ACCOUNTS.filter((p) => p.role === "sales");
    const row = (p) => `<div class="between" style="gap:10px;padding:5px 0;border-top:1px solid rgba(255,255,255,.06)"><span class="small">${esc(p.name)}</span><code class="tiny">${esc(p.email)}</code></div>`;
    return `<details class="card mt12">
      <summary style="cursor:pointer;font-weight:650">Test team \u00B7 5 contractors + 5 sales associates</summary>
      <div class="tiny muted mt8">Sign in with any email below. The password for all ten is <b>${esc(TRIAL_PASSWORD)}</b>. They are demonstration accounts, so bid and log freely \u2014 no real money moves.</div>
      <div class="grid g2 mt10">
        <div><div class="tiny dim mb4">Contractors</div>${contractors.map(row).join("")}</div>
        <div><div class="tiny dim mb4">Sales associates</div>${sales.map(row).join("")}</div>
      </div>
    </details>`;
  }
  /* Five doors, one account. The door only helps a person find the right form;
     the account behind the email decides where they land, so no tab can hand
     out a role. A worker account is created by the partner boss who hired the
     worker. The owner account is only created with the site's private owner
     setup token. */
  var signinDoor = "";
  var SIGNIN_DOORS = [
    { id: "customer", icon: "home", label: "Customer", desc: "Watch your job, the auction and your quotes." },
    { id: "sales", icon: "user", label: "Sales associate", desc: "Price jobs, quote customers and follow work orders." },
    { id: "contractor", icon: "hammer", label: "Partner", desc: "Bid, run your crew accounts and file progress." },
    { id: "worker", icon: "users", label: "Worker", desc: "Your boss's jobs, your work orders and site check-in." },
    { id: "admin", icon: "shield", label: "Administrator", desc: "The owner's office: people, money and settings." },
  ];
  var signinDoorList = (door) => {
    const current = SIGNIN_DOORS.find((d) => d.id === door) || SIGNIN_DOORS[1];
    return `<div class="signin-doors" role="tablist" aria-label="Who is signing in">${SIGNIN_DOORS.map((d) => `<button type="button" role="tab" aria-selected="${door === d.id ? "true" : "false"}" class="signin-door${door === d.id ? " on" : ""}" data-action="signin-role" data-id="${d.id}">
      <span class="signin-door-ico">${icon(d.icon)}</span><span class="signin-door-label">${esc(d.label)}</span>
    </button>`).join("")}</div>
    <p class="tiny muted mt8">${esc(current.desc)}</p>`;
  };
  var ownerSetupCard = () => `<details class="card mt14">
    <summary style="cursor:pointer;font-weight:650">Set up or replace the owner account</summary>
    <p class="small muted mt6" style="margin-bottom:0">The owner address is this site's own owner address. The private setup code lives in Sites \u2192 Secrets, not on any page; a wrong code changes nothing, and a new password ends every older owner session.</p>
    <form data-action="owner-setup" class="mt10">
      ${field({ label: "Owner name", id: "os-name", placeholder: "First and last name" })}
      ${field({ label: "Owner email", id: "os-email", type: "email", placeholder: "The company's owner address", attrs: 'autocomplete="username"' })}
      <div class="form-grid">
        ${field({ label: "New owner password", id: "os-password", type: "password", placeholder: "At least 12 characters", hint: "At least 12 characters, with a letter and a number", attrs: 'autocomplete="new-password"' })}
        ${field({ label: "Owner setup code", id: "os-code", type: "password", placeholder: "From Sites \u2192 Secrets", attrs: 'autocomplete="off"' })}
      </div>
      <button class="btn primary block mt10" type="submit">${icon("shield")}Create the owner account</button>
    </form>
  </details>`;
  function login2() {
    const s2 = get();
    const doors = ["customer", "sales", "contractor", "worker", "admin"];
    /* A crew card opens this page with the email already in it, so the code never
       carries a password and nobody types their address on a dusty screen. */
    const invited = (() => {
      try {
        return String(new URLSearchParams(String(location.hash || "").split("?")[1] || "").get("email") || "").trim();
      } catch (err) {
        return "";
      }
    })();
    const invitedWorker = Boolean(invited) && (s2.staffAccounts || []).some((a) => a && a.role === "worker" && String(a.email || "").toLowerCase() === invited.toLowerCase());
    const hashParams = (() => {
      try {
        return new URLSearchParams(String(location.hash || "").split("?")[1] || "");
      } catch (err) {
        return new URLSearchParams();
      }
    })();
    const ssoError = hashParams.get("sso") === "error" ? String(hashParams.get("sso_msg") || "Single sign-on did not finish.") : "";
    const door = doors.includes(signinDoor) ? signinDoor : (invitedWorker ? "worker" : ["sales", "contractor", "worker", "admin"].includes(s2.role) ? s2.role : "sales");
    return {
      title: "Sign in",
      bare: true,
      html: `
    <div class="auth-shell">
      ${signinHero()}
      ${installAppRow()}
      <div class="auth-card">
        <aside class="auth-aside">
          <div><h1>Welcome back.</h1><p class="lede mt10">One sign-in, five doors. Your email and password open your own account, and the account decides where you land.</p></div>
          <div class="auth-points">
            <div class="auth-point"><span class="tick">${icon("lock")}</span><div><b>Codes where they matter.</b> A forgotten password always needs the six-digit code sent to your email. An account with two-factor on asks for the code from its authenticator app.</div></div>
          </div>
          <div class="sim-note" style="margin-top:auto"><b>Owner sign-in.</b> Type the full owner email, then the owner password set with the private setup code. Appointed staff sign in with their own email and password; the old shared office code is no longer used.</div>
        </aside>
        <main class="auth-main">
          <h2>Sign in</h2>
          ${signedOutNotice()}
          ${ssoError ? `<div class="note mb12" style="border-left:3px solid var(--danger, #e25f6d)">${icon("alert")} <b>Single sign-on did not finish.</b> ${esc(ssoError)}</div>` : ""}
          <p class="sub">Choose the door that fits, then use the email and password on your Tiger Striped account.</p>
          ${signinDoorList(door)}
          ${remote.sso && remote.sso.enabled && !s2.pending2fa ? `<a class="btn ghost block mt10" href="/api/sso/start">${icon("shield")}Sign in with ${esc(remote.sso.label || "company account")}</a>` : ""}
          ${door === "admin" && !s2.pending2fa ? `<div class="note mb10" style="border-left:3px solid var(--tiger)">${icon("shield")} <b>Administrator sign-in.</b> Type the full owner email, then the owner password. The email box starts empty on purpose.</div>` : ""}
          <form data-action="signin-submit" class="mt10">
            ${invited ? `          <div class="note mb12" style="border-left:3px solid var(--tiger)">${icon("user")} Your worker card filled in <b>${esc(invited)}</b>. Type the password your boss gave you and sign in.</div>` : ""}
            ${s2.pending2fa ? `<div class="note mb12" style="border-left:3px solid var(--tiger)">${icon("shield")} <b>Password accepted.</b> Enter the six-digit code from your authenticator app, or one of your saved one-time codes.</div>` : ""}
            ${field({ label: "Email", id: "si-email", type: "email", value: invited || "", required: !s2.pending2fa, attrs: 'autocomplete="username" placeholder="you@company.ca"' })}
            ${s2.pending2fa ? "" : field({ label: "Password", id: "si-password", type: "password", value: "", attrs: 'autocomplete="current-password"' })}
            ${s2.pending2fa ? field({ label: "Six-digit code", id: "si-totp", value: "", hint: "From your authenticator app, or one of your one-time codes.", attrs: 'autocomplete="one-time-code" inputmode="numeric" placeholder="123 456"' }) : ""}
            <label class="checkline"><input type="checkbox" id="si-trust" checked> Remember this device</label>
            <button class="btn primary block mt10" type="submit">${icon("lock")}${s2.pending2fa ? "Verify and sign in" : "Sign in"}</button>
          </form>
          <div class="auth-links mt12">
            <a href="#" data-action="reset-open">Forgot your password?</a>
            <a href="#" data-action="guest-mode">Browse the site first</a>
            <a href="#/customer">Customer sign in</a>
            <a href="#/contractor-apply">Apply as a partner</a>
            <a href="#/trust">Trust page</a>
            <a href="#/questionnaire">Security questionnaire</a>
            <a href="#/change-log">Change log</a>
            <a href="#/security">Security</a>
            <a href="#/dpa">Data agreement</a>
            <a href="#/location">Data location</a>
          </div>
          ${showReset ? resetPanel(s2) : ""}
          ${door === "admin" ? ownerSetupCard() : ""}
          <div class="mt16">${testLoginsCard()}</div>
        </main>
      </div>
    </div>`
    };
  }
  /* One reset form for every portal. The same email-and-code reset works for the
     owner, a sales associate, a partner and a customer, so a forgotten password
     on any of the four is replaced the same way. */
  var passwordResetPanel = (s2, { prefix = "sr", action = "reset-submit", cancelAction = "reset-cancel", title = "Forgot your password?" } = {}) => `<div class="card mt12" style="border-left:3px solid var(--tiger)">
      <div class="between" style="gap:12px;flex-wrap:wrap"><b>${esc(title)}</b>${badge("Code by email", "tiger")}</div>
      <p class="small muted mt6" style="margin-bottom:0">Enter the email on the account and we send a six-digit code to that inbox. The code lasts ten minutes, works once, and the password is not changed without it. It works for the administrator, a sales associate, a partner, a crew member and a customer.</p>
      <form data-action="${esc(action)}" class="mt10">
        ${field({ label: "Email on the account", id: `${prefix}-email`, type: "email", value: s2.auth?.email || "", attrs: 'autocomplete="username"' })}
        <div class="btn-row mt8">
          <button class="btn sm ghost" type="button" data-action="${esc(prefix)}-code-send">${icon("send")}Send my code by email</button>
        </div>
        ${field({ label: "Code from the email", id: `${prefix}-code`, value: "", placeholder: "Six digits", attrs: 'autocomplete="one-time-code" inputmode="numeric"' })}
        <div class="form-grid">
          ${field({ label: "New password", id: `${prefix}-password`, type: "password", value: "", placeholder: "At least 12 characters", hint: "At least 12 characters, with a letter and a number", attrs: 'autocomplete="new-password"' })}
          ${field({ label: "Confirm new password", id: `${prefix}-confirm`, type: "password", value: "", attrs: 'autocomplete="new-password"' })}
        </div>
        <div class="btn-row mt12">
          <button class="btn ghost" type="button" data-action="${esc(cancelAction)}">Cancel</button>
          <button class="btn primary" type="submit">${icon("lock")}Reset and sign in</button>
        </div>
      </form>
      <div class="tiny dim mt8">The code goes only to the email on the account, never to a phone or another address. A reset signs you in with the role the server reports, never the role the page was showing.</div>
    </div>`;
  function resetPanel(s2) {
    return passwordResetPanel(s2);
  }
  /* The reset checks the code on the server, replaces the password on the account
     that already exists, and signs in with the role the server reports, never the
     role the browser asked for. */
  var submitPasswordReset = async (prefix = "sr") => {
    const s2 = get();
    const email = String(val(`${prefix}-email`) || "").trim();
    const code = String(val(`${prefix}-code`) || "").trim();
    const next = String(val(`${prefix}-password`) || "");
    const confirm2 = String(val(`${prefix}-confirm`) || "");
    if (!email) return toast("Email needed", "Enter the email address on the account.", "warn");
    if (!code) return toast("Code needed", "Send a code to the email on the account and enter it here.", "warn");
    if (next !== confirm2) return toast("Passwords do not match", "Re-enter the new password.", "warn");
    const problem = passwordProblem(next, { email, name: s2.profile?.name });
    if (problem) return toast("Password needs work", problem, "warn");
    await probe();
    if (remote.available === false) return toast("Server needed", "The reset is checked on the Tiger Striped server. Try again when you are online.", "warn");
    const res = await resetPassword(email, next, code);
    if (!res.ok) return toast("Reset failed", res.error || "Check the code and try again.", "warn");
    await rememberPassword(email, next);
    const person = res.person || {};
    const who = String(person.email || email).toLowerCase();
    const role = ["admin", "sales", "contractor", "worker", "customer"].includes(person.role) ? person.role : "customer";
    s2.staffSession = null;
    s2.staffContractorId = null;
    s2.customerSession = null;
    s2.role = role;
    if (role === "admin") {
      s2.staffSession = who;
      s2.ownerEmail = OWNER_EMAIL;
      s2.ownerName = person.name || "Owner";
    } else if (role === "customer") {
      s2.customers = s2.customers || [];
      let c2 = s2.customers.find((x) => String(x.email || "").toLowerCase() === who);
      if (!c2) {
        c2 = { id: nextCustomerId(), name: person.name || who, email: person.email || who, phone: person.phone || "", address: person.address || "", city: person.city || "Calgary", since: String((/* @__PURE__ */ new Date()).getFullYear()), remote: true };
        s2.customers.unshift(c2);
      }
      s2.customerSession = c2.email;
    } else {
      s2.staffSession = who;
      s2.staffContractorId = person.refId || null;
    }
    s2.auth = { ...s2.auth || {}, email: person.email || email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: false };
    s2.profile = { ...s2.profile || {}, name: person.name || s2.profile?.name || "", email: person.email || email, twoFactor: Boolean(person.twoFactor) };
    s2.remote = { email: person.email || email, name: person.name || "", company: person.company || (role === "admin" ? "Tiger Striped" : ""), role, status: person.status || "hired", application: null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
    showReset = false;
    step = 1;
    save();
    const label = role === "worker" ? "Crew member" : (PERSONAS[role] && PERSONAS[role].label) || "account";
    toast("Password replaced", `${label} password set. You are signed in with it now.`, "ok");
    if (role === "customer") {
      signIn({ email: s2.customerSession });
    } else {
      location.hash = role === "worker" ? "#/crew" : "#/welcome";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
    window.dispatchEvent(new Event("tsf:workspace-sync"));
    return true;
  };
  /* A person picks text or email, and the server sends six digits to that
     destination. Nothing is changed until those digits come back. */
  /* A person asks for six digits, and the server sends them to the email on the
     account. Nothing is changed until those digits come back. */
  var sendLoginCode = async (prefix) => {
    const email = String(val(`${prefix}-email`) || "").trim();
    if (!email) return toast("Email needed", "Enter the email address on the account first.", "warn");
    await probe();
    if (remote.available === false) return toast("Server needed", "Codes are sent by the Tiger Striped server. Try again when you are online.", "warn");
    const res = await sendCode(email, "email");
    if (!res.ok) return toast("Code not sent", res.error || "Try again in a moment.", "warn");
    const delivery = res.delivery || {};
    if (delivery.mode === "postbox") {
      toast("Code filed, not sent", "Email sending is not switched on for this site, so the code was kept in the site's email log instead of being delivered. Connect a mailbox in Sites \u2192 Secrets so it can reach you.", "warn");
    } else {
      toast("Email on its way", `The six-digit code is going to ${delivery.sentTo || email}. It lasts ten minutes.`, "ok");
    }
  };
  var handlers8 = {
    "reset-open": () => {
      showReset = true;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      setTimeout(() => document.getElementById("sr-email")?.scrollIntoView({ block: "center", behavior: "smooth" }), 80);
    },
    "reset-cancel": () => {
      showReset = false;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "reset-submit": async () => submitPasswordReset("sr"),
    /* The owner account is created or replaced with the private setup token,
       checked on the server. This page never decides an owner by itself. */
    "owner-setup": async () => {
      const name = String(val("os-name") || "").trim();
      const email = String(val("os-email") || "").trim();
      const pw = String(val("os-password") || "");
      const code = String(val("os-code") || "").trim();
      if (name.length < 2) return toast("Name needed", "Enter the owner's name.", "warn");
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return toast("Check the email", "Enter the owner's email address.", "warn");
      const problem = passwordProblem(pw, { email, name });
      if (problem) return toast("Password needs work", problem, "warn");
      if (!code) return toast("Setup code needed", "Enter the private owner setup code from Sites \u2192 Secrets.", "warn");
      await probe();
      if (remote.available === false) return toast("Server needed", "The owner account is set up on the Tiger Striped server. Try again when you are online.", "warn");
      const res = await setupOwner({ name, email, password: pw, code });
      if (!res.ok) return toast("Owner account not set up", res.error || "Check the owner address and the setup code.", "warn");
      const s2 = get();
      const person = res.person || {};
      const who = String(person.email || email).toLowerCase();
      s2.role = "admin";
      s2.staffSession = who;
      s2.staffContractorId = null;
      s2.ownerEmail = who;
      s2.ownerName = person.name || name;
      s2.customerSession = null;
      s2.auth = { ...s2.auth || {}, email: who, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: false };
      s2.profile = { ...s2.profile || {}, name: person.name || name, email: who };
      s2.remote = { email: who, name: person.name || name, company: "Tiger Striped", role: "admin", status: "hired", application: null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
      save();
      await rememberPassword(who, pw);
      toast("Owner account ready", `Signed in as ${person.name || name}. The office is open.`, "ok");
      location.hash = "#/welcome";
      window.dispatchEvent(new CustomEvent("tsf:workspace-sync"));
    },
    "sr-code-send": async () => sendLoginCode("sr"),
    "fr-code-send": async () => sendLoginCode("fr"),
    /* An account created on another device is opened here, not re-created. */
    "auth-signin": () => {
      const s2 = get();
      s2.auth.signedOut = true;
      s2.auth.onboarded = true;
      save();
      location.hash = "#/signin";
    },
    "guest-mode": () => {
      const s2 = get();
      s2.adminView = null;
      s2.adminReturn = null;
      s2.remote = null;
      s2.staffSession = null;
      s2.staffContractorId = null;
      s2.role = "customer";
      s2.customerSession = null;
      s2.auth = { ...s2.auth || {}, signedOut: true, onboarded: true, mustChange: false, loginDue: false };
      s2.profile = { ...s2.profile || {}, name: "Guest", email: "", company: "" };
      save();
      location.hash = "#/welcome";
      toast("Guest mode", "Browse the public pages and request a quote. Nothing is saved to an account until you create one.", "info");
    },
    "auth-role": (role) => {
      const s2 = get();
      if (!["sales", "contractor", "admin", "customer"].includes(role)) return;
      s2.role = role;
      if (role === "sales" || role === "contractor") {
        save();
        toast(
          role === "sales" ? "Apply to join the sales team" : "Apply to become a partner",
          role === "sales" ? "Sales sign-in opens after the application, interview and office approval." : "Partner sign-in opens after the application, interview and office approval.",
          "tiger"
        );
        location.hash = "#/contractor-apply";
        return;
      }
      if (role === "customer") {
        s2.customerSession = null;
        s2.auth.signedOut = true;
        s2.auth.onboarded = true;
        save();
        step = 1;
        location.hash = "#/customer";
        return;
      }
      {
        const persona = PERSONAS[role];
        if (persona) {
          s2.profile.name = persona.name;
          s2.auth.email = persona.email;
        }
      }
      save();
      step = 2;
    },
    "auth-back": () => {
      step = Math.max(1, step - 1);
    },
    "auth-creds": async () => {
      const name = val("cr-name").trim();
      const email = val("cr-email").trim();
      const pw = val("cr-password");
      const confirm2 = val("cr-confirm");
      const setupCode = val("cr-setup-code");
      if (name.length < 2) return toast("Name required", "Enter the name we should use on the account.", "warn");
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return toast("Check the email", "Enter a valid email address.", "warn");
      const pwProblem = passwordProblem(pw, { email, name });
      if (pwProblem) return toast("Password needs work", pwProblem, "warn");
      if (pw !== confirm2) return toast("Passwords do not match", "Re-enter the confirmation.", "warn");
      if (!setupCode) return toast("Setup code needed", "Enter the private owner setup code from Sites \u2192 Secrets.", "warn");
      await probe();
      if (remote.available === false) return toast("Server needed", "The owner account is created on the Tiger Striped server. Try again when you are online.", "warn");
      const res = await setupOwner({ name, email, password: pw, code: setupCode });
      if (!res.ok) return toast("Owner account not set up", res.error || "Check the owner address and the setup code, then try again.", "warn");
      const s2 = get();
      const who = String(res.person?.email || email).toLowerCase();
      s2.role = "admin";
      s2.staffSession = who;
      s2.staffContractorId = null;
      s2.customerSession = null;
      s2.ownerEmail = who;
      s2.ownerName = res.person?.name || name;
      s2.auth = { ...s2.auth || {}, email: who, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: false, credentials: true, credentialsCreatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      s2.profile = { ...s2.profile || {}, name: res.person?.name || name, email: who, twoFactor: Boolean(res.person?.twoFactor) };
      s2.remote = { email: who, name: res.person?.name || name, company: res.person?.company || "Tiger Striped", role: "admin", status: "hired", application: null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
      signedOutNoteForget();
      addAudit({ action: "Owner account created", subject: who, outcome: `Administrator \xB7 owner setup code accepted` });
      save();
      await rememberPassword(who, pw);
      step = 3;
      toast("Owner account ready", "The office is open. Choose your settings on the next step.", "ok");
    },
    "auth-finish": () => finish(),
    "signin-role": (role) => {
      if (!["sales", "contractor", "worker", "admin", "customer"].includes(role)) return;
      const s2 = get();
      /* The door only picks the form; the account behind the email still
         decides what opens after the password is checked. */
      signinDoor = role;
      s2.role = role;
      save();
      if (role === "customer" && !location.hash.startsWith("#/customer")) {
        location.hash = "#/customer";
        return;
      }
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "signin-submit": async () => {
      const s2 = get();
      const workEmail = String(val("si-email") || "").trim();
      const workPw = String(val("si-password") || "");
      if (!s2.pending2fa && !workEmail) return toast("Email needed", "Type your full email address, then your password.", "warn");
      if (!s2.pending2fa && !workPw) return toast("Password needed", "Type your password, then press Sign in.", "warn");
      /* The email decides the account, not the last tab the person tapped. A
         returning owner or an appointed admin signs in here even when the page
         is showing another account type. */
      const typed = workEmail.toLowerCase();
      const ownerAddress = String(s2.ownerEmail || OWNER_EMAIL).toLowerCase();
      const staffOnFile = [
        ...(s2.staffAccounts || []),
        ...(s2.roofing && s2.roofing.salesStaff) || [],
        ...(s2.roofing && s2.roofing.contractors) || []
      ].find((a) => a && String(a.email || "").toLowerCase() === typed);
      if (typed && (typed === ownerAddress || typed === String(OWNER_EMAIL).toLowerCase())) s2.role = "admin";
      else if (staffOnFile && ["admin", "sales", "contractor", "worker"].includes(staffOnFile.role)) s2.role = staffOnFile.role;
      /* A staff sign-in is checked by the office, not by the copy on this device.
         The office knows the password, counts wrong tries, applies the two-factor
         rule and writes the sign-in down. The device copy is the fallback for a
         phone with no signal. */
      /* Everyone asks the office first, including an administrator: the office is
         the only place that knows the password, counts the wrong tries and knows
         whether a code is needed. The branches below run only when the office
         cannot be reached. */
      let stalePass = false;
      const staffDoor = Boolean(workEmail && workPw);
      const pendingCode = String(val("si-totp") || "").replace(/\s/g, "");
      if (s2.pending2fa && !pendingCode) return toast("Code needed", "Type the six-digit code from your authenticator app, or one of your one-time codes.", "warn");
      /* A pass on this device lasts seven days, and only a sign-in with the office
         renews it. A pass that has run out is thrown away here, before anything
         else looks at it, so a stolen phone is not attacked through an old copy. */
      if (workEmail && typeof hasLocalPassword === "function" && typeof offlinePassLeft === "function" && hasLocalPassword(workEmail) && offlinePassLeft(workEmail) <= 0) {
        if (typeof forgetPassword === "function") forgetPassword(workEmail);
        stalePass = true;
      }
      if ((staffDoor || s2.pending2fa) && remote.available !== false) {
        const usingPending = Boolean(s2.pending2fa);
        const res = usingPending ? await twoFactorLogin(s2.pending2fa, pendingCode) : await login(workEmail, workPw);
        if (res.ok && res.twoFactor) {
          s2.pending2fa = res.pending || s2.pending2fa;
          save();
          toast("One more step", "Type the six-digit code from your authenticator app.", "info");
          window.dispatchEvent(new HashChangeEvent("hashchange"));
          return;
        }
        if (usingPending && !res.ok) {
          if (res.twoFactor === false) {
            delete s2.pending2fa;
            save();
          }
          return toast(res.status === 429 ? "Too many wrong codes" : "Sign-in failed", res.error || "Check the six-digit code and try again.", "warn");
        }
        if (res.ok && res.person && !["admin", "sales", "contractor", "worker"].includes(res.person.role)) {
          return toast("That is a customer account", "Use the customer sign-in for a customer account.", "warn");
        }
        if (res.ok && res.person) {
          const person = res.person;
          const role = person.role;
          s2.role = role;
          s2.roleName = person.roleName || "";
          s2.staffSession = person.email;
          s2.staffContractorId = person.refId || null;
          s2.auth = { ...s2.auth || {}, email: person.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: Boolean(person.mustChange) };
          s2.profile = { ...s2.profile || {}, name: person.name || person.email, email: person.email, twoFactor: Boolean(person.twoFactor) };
          s2.remote = { email: person.email, name: person.name || "", company: person.company || "", role, status: person.status || "active", application: null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
          s2.twoFactorRequired = Boolean(res.twoFactorRequired);
          delete s2.pending2fa;
          /* The office checked the password, so this device may keep a seven-day
             pass for a phone with no signal. It is renewed only by a sign-in with
             the office. */
          if (workPw) rememberPassword(workEmail, workPw).catch(() => null);
          save();
          document.querySelectorAll("#toasts .toast").forEach((el) => el.remove());
          toast("Signed in", `Welcome, ${person.name || person.email}.`, "ok");
          location.hash = role === "worker" ? "#/crew" : "#/welcome";
          window.dispatchEvent(new CustomEvent("tsf:workspace-sync"));
          return;
        }
        if (res.status === 429) {
          /* The office is resting the door after too many wrong tries. */
          return toast("Too many wrong passwords", res.error || "Wait a quarter of an hour, then try again.", "warn");
        }
      }
      if (stalePass && remote.available === false) {
        return toast("The pass on this device has run out", "A pass lasts seven days and only a sign-in with the office renews it. Connect once, then sign in again.", "warn");
      }
      /* A crew login works from either sign-in tab: the account decides what
         opens, so a crew member never has to know which door is theirs. */
      const crewAcct = (s2.staffAccounts || []).find((a) => a.role === "worker" && String(a.email || "").toLowerCase() === workEmail.toLowerCase());
      if (crewAcct && workEmail && workPw && await verifyPassword(crewAcct.email, workPw)) {
        s2.role = "worker";
        s2.staffSession = crewAcct.email;
        s2.staffContractorId = crewAcct.refId || null;
        s2.auth = { ...s2.auth || {}, email: crewAcct.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: false };
        s2.profile = { ...s2.profile || {}, name: crewAcct.name, email: crewAcct.email };
        signedOutNoteForget();
        save();
        toast("Signed in", `Welcome, ${crewAcct.name}.${crewAcct.crew ? ` ${crewAcct.crew} \xB7` : ""} worker portal.`, "ok");
        location.hash = "#/crew";
        window.dispatchEvent(new HashChangeEvent("hashchange"));
        return;
      }
      if (s2.role === "admin") {
        const localAdmin = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === workEmail.toLowerCase() && a.role === "admin" && a.appointed);
        if (localAdmin && await verifyPassword(localAdmin.email, workPw)) {
          s2.role = "admin";
          s2.staffSession = localAdmin.email;
          s2.staffContractorId = localAdmin.refId || null;
          s2.auth = { ...s2.auth || {}, email: localAdmin.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: false };
          s2.profile = { ...s2.profile || {}, name: localAdmin.name, email: localAdmin.email };
          save();
          toast("Signed in", `Welcome, ${localAdmin.name}. Administrator access is active.`, "ok");
          location.hash = "#/welcome";
          return;
        }
        if (!workPw) return toast("Enter your password", "Enter your administrator password.", "warn");
        await probe();
        if (remote.available === false) return toast("Server needed", "Administrator sign-in is checked on the Tiger Striped server. Try again when you are online.", "warn");
        /* The password is checked first. An account with two-factor on then asks
           for the six-digit code before any session is opened. */
        const res = s2.pending2fa
          ? await twoFactorLogin(s2.pending2fa, String(val("si-totp") || "").replace(/\s/g, ""))
          : await login(workEmail, workPw);
        if (res.ok && res.twoFactor) {
          s2.pending2fa = res.pending;
          save();
          toast("One more step", "Type the six-digit code from your authenticator app.", "info");
          window.dispatchEvent(new HashChangeEvent("hashchange"));
          return;
        }
        if (!res.ok) {
          if (res.twoFactor === false) {
            delete s2.pending2fa;
            save();
          }
          return toast("Sign-in failed", res.error || "Check the administrator email, password and one-time code.", "warn");
        }
        delete s2.pending2fa;
        const person = res.person;
        if (person.role !== "admin") {
          return toast("Not an administrator", "This account does not have administrator access.", "warn");
        }
        const isOwner = Boolean(person.isOwner) || String(person.email || "").toLowerCase() === OWNER_EMAIL;
        s2.role = "admin";
        s2.staffSession = person.email;
        s2.staffContractorId = null;
        if (isOwner) {
          s2.ownerEmail = OWNER_EMAIL;
          s2.ownerName = person.name || "Owner";
        } else if (!s2.ownerEmail) {
          s2.ownerEmail = OWNER_EMAIL;
        }
        s2.auth = { ...s2.auth || {}, email: person.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: Boolean(person.mustChange) };
        s2.profile = { ...s2.profile || {}, name: person.name || "Owner", email: person.email, twoFactor: Boolean(person.twoFactor) };
        s2.remote = { email: person.email, name: person.name || "Owner", company: person.company || "Tiger Striped", role: "admin", status: person.status || "hired", application: res.application || null, signedInAt: (/* @__PURE__ */ new Date()).toISOString() };
        /* The office may require two-factor: the wall goes up before the first
           screen, and comes down when the code is on. */
        s2.twoFactorRequired = Boolean(res.twoFactorRequired);
        save();
        if (person.mustChange) {
          toast("One-time code accepted", "Choose your own password to open the administrator portal.", "ok");
          location.hash = "#/change-password";
          return;
        }
        toast("Signed in", `Welcome, ${person.name || "Owner"}. Administrator access is active.`, "ok");
        location.hash = "#/welcome";
        window.dispatchEvent(new CustomEvent("tsf:workspace-sync"));
        return;
      }
      const local = (s2.staffAccounts || []).find((a) => String(a.email).toLowerCase() === workEmail.toLowerCase());
      const trialLogin = Boolean(local && local.trial && TRIAL_ACCOUNTS.some((t) => t.email === String(local.email).toLowerCase() && t.password === workPw));
      if (local && (await verifyPassword(local.email, workPw) || trialLogin)) {
        if (local.role === "admin" && String(local.email).toLowerCase() !== String(s2.ownerEmail || OWNER_EMAIL).toLowerCase() && !local.appointed) {
          return toast("Administrator access removed", "Only the owner account can sign in as administrator. Ask the owner to appoint you again.", "warn");
        }
        s2.role = local.role;
        s2.roleName = "";
        s2.staffSession = local.email;
        s2.staffContractorId = local.refId || null;
        s2.auth = { ...s2.auth || {}, email: local.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false, mustChange: false };
        s2.profile = { ...s2.profile || {}, name: local.name, email: local.email };
        save();
        toast("Signed in", `Welcome, ${local.name}.${local.role === "admin" ? " Administrator access is active." : ""}`, "ok");
        location.hash = local.role === "worker" ? "#/crew" : "#/welcome";
        return;
      }
      const personaEmails = Object.values(PERSONAS || {}).map((p) => String(p.email || "").toLowerCase());
      const demoLogin = personaEmails.filter(Boolean).includes(workEmail.toLowerCase());
      if (!demoLogin && workEmail && workPw && remote.available !== false) {
        await probe();
        if (remote.available) {
          const res = await login(workEmail, workPw);
          if (res.ok) {
            const person = res.person;
            s2.role = ["admin", "sales", "contractor", "worker", "customer"].includes(person.role) ? person.role : "contractor";
            /* The named screen role decides which screens open; no name means
               the whole of the fixed role, as before. */
            s2.roleName = String(person.roleName || "");
            if (person.role === "customer") {
              s2.customerSession = person.email;
              s2.staffSession = null;
              s2.staffContractorId = null;
              s2.customers = s2.customers || [];
              if (!s2.customers.some((c) => String(c.email).toLowerCase() === person.email.toLowerCase())) {
                s2.customers.unshift({ id: nextCustomerId(), name: person.name, email: person.email, phone: person.phone || "", address: person.address || "", city: person.city || "Calgary", since: String((/* @__PURE__ */ new Date()).getFullYear()), remote: true });
              }
            } else {
              s2.staffSession = person.email;
              s2.staffContractorId = person.refId || null;
            }
            if (["sales", "contractor"].includes(person.role) && person.status !== "hired") {
              return toast("Application in review", `${person.name || "Your application"} is with the hiring desk. Sign-in opens after you are hired.`, "warn");
            }
            s2.auth = { ...s2.auth || {}, email: person.email, signedOut: false, onboarded: true, lastLogin: (/* @__PURE__ */ new Date()).toISOString(), loginDue: false };
            s2.profile = { ...s2.profile || {}, name: person.name, email: person.email };
            s2.remote = {
              email: person.email,
              name: person.name,
              company: person.company || "",
              role: s2.role,
              status: person.status || "in_review",
              application: res.application || null,
              signedInAt: (/* @__PURE__ */ new Date()).toISOString()
            };
            save();
            const waiting = ["sales", "contractor"].includes(person.role) && person.status !== "hired";
            toast(
              waiting ? "Signed in \xB7 application in review" : "Signed in \xB7 account active",
              waiting ? `${person.name} \xB7 saved on the server, so this account opens on any device.` : `${person.name} \xB7 ${person.company || "Tiger Striped account"}.`,
              "ok"
            );
            location.hash = person.role === "worker" ? "#/crew" : "#/welcome";
            window.dispatchEvent(new HashChangeEvent("hashchange"));
            window.dispatchEvent(new CustomEvent("tsf:workspace-sync"));
            return;
          }
          if (res.status === 401 && s2.role === "customer") return toast("Email or password not recognised", res.error || "Check the details and try again.", "warn");
        }
      }
      if (local) return toast("Wrong password", "Check the password for this portal account.", "warn");
      if (s2.role === "sales" || s2.role === "contractor") {
        const app = (s2.contractorApplications || []).find((a) => String(a.email || "").toLowerCase() === workEmail.toLowerCase());
        if (!app) return toast("Apply first", "Use Become a partner to apply. Sales and partner sign-in opens after the approval process.", "warn");
        if (app.decision !== "hired") return toast("Application in review", "The office has your application. Sign-in opens after you are hired.", "warn");
        return toast("Portal account not ready", "The office is finishing your portal login. Try again shortly.", "warn");
      }
      if (!workPw) return toast("Enter your password", "Enter your password.", "warn");
      /* Only a staff address opens a staff seat, and only with its own password.
         Anything else is turned away here rather than handed a session. */
      const staffRoster = [
        ...(s2.roofing && s2.roofing.salesStaff) || [],
        ...(s2.roofing && s2.roofing.contractors) || [],
        ...(s2.staffAccounts || [])
      ];
      const staffKnown = staffRoster.some((a) => a && String(a.email || "").toLowerCase() === workEmail.toLowerCase())
        || String(s2.ownerEmail || "").toLowerCase() === workEmail.toLowerCase();
      if (!staffKnown) return toast("Staff address only", `${workEmail || "That address"} is not a Tiger Striped staff address. Sign in from the customer page, or apply to become a partner.`, "warn");
      if (!await verifyPassword(workEmail, workPw)) return toast("Wrong password", "Check the password for this portal account.", "warn");
      if (s2.role === "customer") {
        const email = workEmail.toLowerCase();
        const pw = workPw;
        const c = (s2.customers || []).find((x) => String(x.email).toLowerCase() === email);
        if (!c || !await verifyPassword(c.email, pw)) return toast("No customer account", "Check the email and password, or create an account on the customer screen.", "warn");
        s2.customerSession = c.email;
      }
      const typedEmail = workEmail;
      if (typedEmail) {
        s2.auth.email = typedEmail;
        s2.profile.email = typedEmail;
      }
      s2.staffSession = null;
      s2.staffContractorId = null;
      if (s2.role === "admin" && s2.ownerName) s2.profile.name = s2.ownerName;
      s2.auth.signedOut = false;
      s2.auth.onboarded = true;
      s2.auth.lastLogin = (/* @__PURE__ */ new Date()).toISOString();
      s2.auth.loginDue = false;
      s2.auth.mustChange = false;
      signedOutNoteForget();
      if (s2.role === "admin" && !s2.staffSession && !s2.ownerEmail) {
        s2.ownerEmail = String(s2.auth.email || "").toLowerCase();
        s2.ownerName = s2.profile.name || "Company owner";
      }
      save();
      document.querySelectorAll("#toasts .toast").forEach((el) => el.remove());
      toast("Signed in", `${s2.role === "worker" ? "Worker" : PERSONAS[s2.role]?.label || s2.role} portal open.`, "ok");
      location.hash = s2.role === "worker" ? "#/crew" : "#/welcome";
    },
    "reset-demo-link": () => {
      if (confirm("Reset this device's copy? It will download your account's records again on the next sign-in.")) {
        localStorage.removeItem("tsf-viking-demo-v1");
        location.hash = "#/roofing";
        location.reload();
      }
    }
  };
  function finish(takeTour = checked("tour-after")) {
    const s2 = get();
    s2.auth.onboarded = true;
    s2.auth.signedOut = false;
    s2.auth.lastLogin = (/* @__PURE__ */ new Date()).toISOString();
    s2.auth.loginDue = false;
    s2.auth.mustChange = false;
    signedOutNoteForget();
    if (s2.role === "admin" && !s2.staffSession && !s2.ownerEmail) {
      s2.ownerEmail = String(s2.auth.email || "").toLowerCase();
      s2.ownerName = s2.profile.name || "Company owner";
    }
    save();
    /* The install prompt and the tour would fight for the same screen. If the
       person asked for the tour, give them that first; the install prompt is
       optional and can wait for another visit. */
    if (!takeTour) markPostSignupInstall();
    const ref = addAudit({ action: "Onboarding completed", subject: s2.auth.email, outcome: `Portal unlocked as ${PERSONAS[s2.role]?.label || s2.role}${takeTour ? " \xB7 Reno tour" : ""}` });
    step = 1;
    toast("You are all set", `Portal ready \xB7 audit ${ref}`, "ok");
    location.hash = "#/welcome";
    if (takeTour && typeof tourStart === "function") {
      setTimeout(() => {
        if (typeof tourStart !== "function") return;
        tourStart(s2.role);
      }, 850);
    }
  }

