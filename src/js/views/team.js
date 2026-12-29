  // files/js/views/team.js
  var roleLabel = { admin: "Administrator", sales: "Sales associate", contractor: "Contractor", worker: "Crew member", customer: "Customer" };
  var clean7 = (value) => String(value == null ? "" : value).trim();
  var emailOf = (value) => clean7(value).toLowerCase();
  var validEmail2 = (value) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(value);
  var currentEmail = (s2) => emailOf(s2.auth?.email || s2.profile?.email);
  var ownerEmail = (s2) => emailOf(s2.ownerEmail || currentEmail(s2));
  var accounts = (s2) => Array.isArray(s2.staffAccounts) ? s2.staffAccounts : s2.staffAccounts = [];
  var byEmail = (s2, email) => accounts(s2).find((a) => emailOf(a.email) === emailOf(email));
  function team() {
    const s2 = get();
    const owner = currentPersona();
    if (!s2.ownerEmail && !s2.staffSession) {
      s2.ownerEmail = currentEmail(s2);
      s2.ownerName = owner.name || "Company owner";
      save();
    }
    const ownerName = s2.ownerName || "Company owner";
    const admins = accounts(s2).filter((a) => a.role === "admin");
    const adminCount = new Set([ownerEmail(s2), ...admins.map((a) => emailOf(a.email))].filter(Boolean)).size;
    const staff = accounts(s2).filter((a) => a.role !== "admin");
    /* A phone draws one page of the staff list at a time, so the page opens
       quickly with hundreds of people on file instead of laying out every row. */
    const TEAM_STEP = 25;
    const teamPage = Math.max(1, Number(s2.teamPage) || 1);
    const shown = Math.min(staff.length, TEAM_STEP * teamPage);
    const staffPage = staff.slice(0, shown);
    if (s2.role !== "admin") {
      return {
        title: "People & access",
        eyebrow: "Restricted",
        html: `<div class="card"><div class="card-head"><h3>Only an administrator can appoint administrators</h3>${badge("Restricted", "warn")}</div>
        <p class="small muted mt6">This page controls who can see the books, subscription revenue and every company record. Ask an existing administrator to make the change.</p>
        <div class="btn-row mt14"><a class="btn subtle" href="#/roofing">Back to the portal</a><a class="btn ghost" href="#/support">Contact support</a></div></div>`
      };
    }
    return {
      title: "People & access",
      eyebrow: "Owner controls",
      html: `
      <div class="page-head">
        <div><h1>People &amp; access</h1><div class="lede">Open any customer, contractor, sales associate, crew member or administrator portal from one place. Every change they make is saved to the company record, and every admin visit is written to the audit trail.</div></div>
        <div class="actions"><a class="btn ghost" href="#/access-review">${icon("shield")}Access review</a></div>
      </div>

      <div class="grid team-stats mt18">
        ${statCard("Administrators", String(adminCount), "unique admin logins")}
        ${statCard("Portal accounts", String(accounts(s2).length), "staff logins on file")}
        ${statCard("Audit trail", "On", "every access change is recorded")}
      </div>

      ${savedRecordPanel(s2)}

      ${accountDirectory(s2)}

      ${permissionsPanel()}

      <div class="grid g-2-1 mt18">
        <div class="card">
          <div class="card-head"><h3>${icon("shield")}Current administrators</h3>${badge("Owner controls", "tiger")}</div>
          <div class="tbl-wrap mt12"><table class="tbl compact stack"><thead><tr><th>Person</th><th>Role</th><th>Email</th><th>Appointed</th><th></th></tr></thead><tbody>
            <tr>
              <td data-label="Person"><b>${esc(ownerName)}</b><div class="tiny dim">The owner account</div></td>
              <td data-label="Role">${badge("Owner", "tiger")}</td>
              <td class="small" data-label="Email">${esc(ownerEmail(s2) || "Owner account")}</td>
              <td class="tiny dim" data-label="Appointed">Always</td>
              <td class="right" data-label=""><span class="tiny dim">Cannot be removed</span></td>
            </tr>
            ${admins.map((a) => `<tr>
              <td data-label="Person"><b>${esc(a.name || "Administrator")}</b><div class="tiny dim">${esc(a.company || "Tiger Striped")}</div></td>
              <td data-label="Role">${badge("Administrator", "viking")}</td>
              <td class="small" data-label="Email">${esc(a.email)}</td>
              <td class="tiny dim" data-label="Appointed">${a.appointedAt ? esc(fmtDate(a.appointedAt)) : "\u2014"}</td>
              <td class="right" data-label="">${currentEmail(s2) === emailOf(a.email) ? '<span class="tiny dim">That is you</span>' : `<button class="btn xs ghost" data-action="admin-remove-open" data-id="${esc(a.email)}">${icon("minus")}Remove admin</button>`}</td>
            </tr>`).join("")}
          </tbody></table></div>
          <div class="note mt14">${icon("lock")} Administrators can appoint or remove other administrators. The owner account always keeps access, so the company can never lock itself out.</div>
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("plus")}Appoint an administrator</h3></div>
          <p class="small muted">Use the email the person will sign in with. If they already have a portal account, their current password stays the same.</p>
          <form data-action="admin-appoint" class="mt12">
            ${field({ label: "Full name", id: "adm-name", placeholder: "First and last name" })}
            ${field({ label: "Work email", id: "adm-email", type: "email", placeholder: "name@tigerstriped.ca" })}
            ${field({ label: "Temporary password", id: "adm-password", type: "password", value: "", placeholder: "At least 12 characters", hint: "Only used for a new account. At least 12 characters, with a letter and a number.", required: false, attrs: 'autocomplete="new-password"' })}
            <button class="btn primary block mt10" type="submit">${icon("shield")}Appoint administrator</button>
          </form>
          <div class="note mt14">They sign in at the office sign-in with this email and the temporary password. Ask them to change the temporary password after their first sign-in.</div>
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("user")}Staff accounts</h3><div class="right">${badge(`${staff.length} without admin access`, "muted")}</div></div>
        ${staff.length ? `<div class="tbl-wrap mt12"><table class="tbl compact stack"><thead><tr><th>Person</th><th>Current access</th><th>Email</th><th>Created</th><th></th></tr></thead><tbody>
          ${staffPage.map((a) => `<tr>
            <td data-label="Person"><b>${esc(a.name || "Staff member")}</b><div class="tiny dim">${esc(a.company || "Tiger Striped")}</div></td>
            <td data-label="Current access">${badge(roleLabel[a.role] || a.role || "Staff", "muted")}</td>
            <td class="small" data-label="Email">${esc(a.email)}</td>
            <td class="tiny dim" data-label="Created">${a.created ? esc(fmtDate(a.created)) : "\u2014"}</td>
            <td class="right" data-label=""><div class="btn-row" style="justify-content:flex-end;gap:5px"><button class="btn xs ghost" data-action="admin-promote" data-id="${esc(a.email)}">${icon("shield")}Make admin</button><button class="btn xs ghost" data-action="staff-remove-open" data-id="${esc(a.email)}">${icon("minus")}Remove sign-in</button></div></td>
          </tr>`).join("")}
        </tbody></table>${staff.length > shown ? `<div class="btn-row mt12"><button class="btn ghost sm" data-action="team-more">${icon("plus")}Show the next ${Math.min(TEAM_STEP, staff.length - shown)} of ${staff.length - shown} left</button></div>` : ""}<div class="tiny dim mt8">Showing ${shown} of ${staff.length} staff accounts.</div></div>` : '<div class="empty mt12"><b>No other portal accounts yet</b>When someone is hired, their staff account appears here. You can also appoint a new administrator with the form above.</div>'}
      </div>

      <div class="note mt18">${icon("shield")} Access changes are recorded in the audit trail with the administrator who made them, the person affected and the time. A removed administrator keeps their ordinary sales or contractor access unless their only role was administrator. <b>Remove sign-in</b> deletes a staff login on every device \u2014 their partner or sales card, jobs, bids and saved work stay on file. The owner account and your own login can never be removed here.</div>
    `
    };
  }
  function directory(s2) {
    const rows = [];
    const seen = /* @__PURE__ */ new Set();
    const add = (person) => {
      const email = emailOf(person.email);
      if (!email || seen.has(email)) return;
      seen.add(email);
      rows.push({ ...person, email });
    };
    add({
      role: "admin",
      name: s2.ownerName || currentPersona().name || "Company owner",
      email: ownerEmail(s2),
      company: "Tiger Striped",
      owner: true,
      source: "owner"
    });
    accounts(s2).forEach((a) => add({
      role: ["admin", "sales", "contractor", "worker"].includes(a.role) ? a.role : "contractor",
      name: a.name,
      email: a.email,
      company: a.company,
      refId: a.refId,
      lastActiveAt: a.lastActiveAt,
      lastAction: a.lastAction,
      source: "staff"
    }));
    (s2.customers || []).forEach((c) => add({
      role: "customer",
      name: c.name,
      email: c.email,
      company: c.company || "Homeowner",
      city: c.city,
      lastActiveAt: c.lastActiveAt,
      lastAction: c.lastAction,
      source: "customer"
    }));
    (s2.roofing?.contractors || []).forEach((c) => add({
      role: "contractor",
      name: c.name,
      email: c.email,
      company: c.company,
      refId: c.id,
      lastActiveAt: c.lastActiveAt,
      lastAction: c.lastAction,
      source: "roster"
    }));
    (s2.roofing?.salesStaff || []).forEach((c) => add({
      role: "sales",
      name: c.name,
      email: c.email,
      company: c.company || "Tiger Striped",
      refId: c.id,
      lastActiveAt: c.lastActiveAt,
      lastAction: c.lastAction,
      source: "roster"
    }));
    return rows;
  }
  function lastActivity(s2, person) {
    if (person.lastActiveAt) return { at: person.lastActiveAt, action: person.lastAction || "" };
    const hit = (s2.audit || []).find((a) => emailOf(a.actorEmail) === emailOf(person.email) || clean7(a.actor) === clean7(person.name));
    return hit ? { at: hit.at, action: hit.action } : null;
  }
  function savedFor(s2, person) {
    const wos = s2.roofing?.workOrders || [];
    if (person.role === "customer") {
      const jobs = wos.filter((w) => emailOf(w.customerEmail) === emailOf(person.email) || clean7(w.customer) === clean7(person.name)).length;
      return `${numFmt(jobs)} job${jobs === 1 ? "" : "s"} saved`;
    }
    if (person.role === "contractor") {
      let bids = 0;
      let won = 0;
      wos.forEach((w) => {
        (w.auction?.bids || []).forEach((b) => {
          const key = clean7(b.contractorId || b.contractor || b.name).toLowerCase();
          if (key && (key === clean7(person.refId).toLowerCase() || key === clean7(person.name).toLowerCase())) bids += 1;
        });
        const winner = clean7(w.auction?.winnerId || w.winnerId).toLowerCase();
        if (winner && (winner === clean7(person.refId).toLowerCase() || winner === clean7(person.name).toLowerCase())) won += 1;
      });
      return `${numFmt(bids)} bid${bids === 1 ? "" : "s"} \xB7 ${numFmt(won)} won`;
    }
    if (person.role === "sales") {
      const sold = wos.filter((w) => clean7(w.soldBy) === clean7(person.name)).length;
      return `${numFmt(sold)} job${sold === 1 ? "" : "s"} sold`;
    }
    const actions = (s2.audit || []).filter((a) => emailOf(a.actorEmail) === emailOf(person.email)).length;
    return `${numFmt(actions)} admin action${actions === 1 ? "" : "s"}`;
  }
  function savedRecordPanel(s2) {
    const adminCount = new Set([ownerEmail(s2), ...accounts(s2).filter((a) => a.role === "admin").map((a) => emailOf(a.email))].filter(Boolean)).size;
    const items = [
      ["Customer logins", (s2.customers || []).length, "saved customer accounts"],
      ["Contractor logins", directory(s2).filter((p) => p.role === "contractor").length, "contractor portals"],
      ["Sales logins", directory(s2).filter((p) => p.role === "sales").length, "sales portals"],
      ["Admin logins", adminCount, "office owners"],
      ["Work orders", (s2.roofing?.workOrders || []).length, "jobs, bids and invoices"],
      ["Audit records", (s2.audit || []).length, "every recorded action"]
    ];
    return `<div class="card mt18" id="saved-company-record">
    <div class="card-head"><h3>${icon("archive")}Saved company record</h3><div class="right">${badge("Autosaved", "ok")}</div></div>
    <p class="small muted">Every customer, contractor, sales associate and administrator works on the same saved record. Jobs, bids, estimates, quotes, invoices, documents, messages and access changes are written as they happen.</p>
    <div class="grid admin-record-grid mt14">
      ${items.map(([label, value, hint]) => `<div class="card pad-sm" style="background:rgba(255,255,255,.025)"><div class="tiny dim">${esc(label)}</div><div style="font-size:24.8px;font-weight:720;margin-top:3px">${esc(numFmt(value))}</div><div class="tiny dim mt4">${esc(hint)}</div></div>`).join("")}
    </div>
    <div class="note mt14">${icon("check")} A server sign-in syncs the same record to the company workspace. This browser also keeps an offline copy, so a dropped connection does not lose the last change.</div>
  </div>`;
  }
  function accountDirectory(s2) {
    const people = directory(s2);
    const owner = emailOf(ownerEmail(s2));
    return `<div class="card mt18" id="people-directory">
    <div class="card-head"><h3>${icon("user")}Everyone's login</h3><div class="right">${badge(`${people.length} account${people.length === 1 ? "" : "s"}`, "tiger")}</div></div>
    <p class="small muted">Open a customer, contractor, sales associate, crew member or administrator portal without their password. The real admin session stays saved underneath, so <b>Return to admin</b> brings you straight back.</p>
    <div class="note mt12">${icon("lock")} Opening a portal never shows or changes a password. The person, the administrator and the time are written to the audit trail.</div>
    ${phoneDeck(people.map((p) => {
      const self = p.owner || p.role === "admin" && emailOf(p.email) === owner;
      return {
        tags: badge(roleLabel[p.role] || p.role, p.role === "admin" ? "viking" : "muted"),
        title: esc(p.name || p.email),
        sub: [esc(p.company || roleLabel[p.role] || p.role), esc(p.city || "")].filter(Boolean).join(" \xB7 "),
        lines: [["Login", esc(p.email)], ["Saved work", esc(savedFor(s2, p))]],
        ...self ? { href: "#/team" } : { action: "admin-view-as", id: `${p.role}|${encodeURIComponent(p.email)}|${encodeURIComponent(p.refId || "")}`, cta: `${icon("eye")}Open portal` }
      };
    }), "Swipe for the next person")}
    ${people.length ? `<div class="tbl-wrap mt14"><table class="tbl compact stack"><thead><tr><th>Person</th><th>Portal</th><th>Login</th><th>Saved work</th><th>Last activity</th><th></th></tr></thead><tbody>
      ${people.map((p) => {
      const last = lastActivity(s2, p);
      const self = p.owner || p.role === "admin" && emailOf(p.email) === owner;
      return `<tr>
          <td data-label="Person"><b>${esc(p.name || p.email)}</b><div class="tiny dim">${esc(p.company || roleLabel[p.role] || p.role)}${p.city ? ` \xB7 ${esc(p.city)}` : ""}</div></td>
          <td data-label="Portal">${badge(roleLabel[p.role] || p.role, p.role === "admin" ? "viking" : "muted")}</td>
          <td class="small" data-label="Login">${esc(p.email)}</td>
          <td class="small" data-label="Saved work">${esc(savedFor(s2, p))}</td>
          <td class="small" data-label="Last activity">${last ? `${esc(fmtDateTime(last.at))}<div class="tiny dim">${esc(last.action)}</div>` : '<span class="tiny dim">No activity saved yet</span>'}</td>
          <td class="right" data-label="">${self ? '<span class="tiny dim">Your account</span>' : `<button class="btn xs" data-action="admin-view-as" data-id="${p.role}|${encodeURIComponent(p.email)}|${encodeURIComponent(p.refId || "")}">${icon("eye")}Open portal</button>`}</td>
        </tr>`;
    }).join("")}
    </tbody></table></div>` : '<div class="empty mt12"><b>No portals yet</b>When a customer signs up or someone is hired, their login appears here.</div>'}
  </div>`;
  }
  function statCard(k, v, s2) {
    return `<div class="card pad-sm"><div class="tiny dim">${esc(k)}</div><div style="font-size:28.1px;font-weight:720;margin-top:4px">${esc(v)}</div><div class="tiny dim mt4">${esc(s2)}</div></div>`;
  }
  function permissionItem(ok, title, detail2) {
    return `<div class="flex gap10" style="align-items:flex-start">
    <span style="color:${ok ? "#7ee0a8" : "#ffb0bd"};flex:none">${icon(ok ? "check" : "lock")}</span>
    <div><div class="small" style="font-weight:640">${esc(title)}</div><div class="tiny dim" style="line-height:1.55;margin-top:2px">${esc(detail2)}</div></div>
  </div>`;
  }
  function permissionsPanel() {
    const allowed = [
      ["Run the books", "Accounting, GST, payroll, bank balances and profit reports."],
      ["See every job", "All work orders, sold prices, contractor bids, costs and profit."],
      ["Hire the team", "Applications, sales associates and partner contractor hires."],
      ["Manage access", "Appoint or remove administrators and open every staff account."],
      ["Control subscriptions", "Contractor seats, bid fees, monthly billing and Stripe settings."],
      ["Open every record", "Documents, invoices, contracts, disputes and the full audit trail."]
    ];
    const guarded = [
      ["Owner account is permanent", "No administrator can remove or demote the company owner."],
      ["Audit trail is sealed", "Access changes can never be edited or deleted."],
      ["Passwords stay private", "Administrators can open a portal but cannot view, recover or change another person's password."],
      ["Admin visits are recorded", "Every portal an administrator opens, and every return, is written to the sealed audit trail."]
    ];
    return `<div class="card mt18" id="admin-permissions">
    <div class="card-head"><h3>${icon("shield")}Administrator permissions</h3><div class="right">${badge("Owner-level office access", "tiger")}</div></div>
    <p class="small muted" style="margin-top:6px">Administrators run Tiger Striped alongside the owner. Their access covers the money, the jobs, the team and the records.</p>
    <div class="grid g2 mt14" style="gap:14px;align-items:start">
      <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
        <div class="card-head" style="margin-bottom:10px"><h3 style="font-size:16.9px">${icon("check")}Can do</h3>${badge("Allowed", "ok")}</div>
        <div class="col gap10">${allowed.map(([title, detail2]) => permissionItem(true, title, detail2)).join("")}</div>
      </div>
      <div class="card pad-sm" style="background:rgba(255,255,255,.025)">
        <div class="card-head" style="margin-bottom:10px"><h3 style="font-size:16.9px">${icon("lock")}Still protected</h3>${badge("Not allowed", "warn")}</div>
        <div class="col gap10">${guarded.map(([title, detail2]) => permissionItem(false, title, detail2)).join("")}</div>
      </div>
    </div>
    ${capabilityMatrix()}
  </div>`;
  }
  function capabilityMatrix() {
    const labels = [
      ["money", "Open money and books"],
      ["payouts", "Release partner payouts"],
      ["refunds", "Approve credits and refunds"],
      ["imports", "Import and bulk-edit customers"],
      ["exports", "Export CSV and registers"],
      ["deletes", "Delete or archive records"],
      ["pricing", "Change pricing and guardrails"],
      ["team", "Manage people and access"]
    ];
    const roleName = { admin: "Admin", sales: "Sales", contractor: "Partner", worker: "Crew", customer: "Customer" };
    return `<div class="card pad-sm mt14" style="background:rgba(255,255,255,.025)">
    <div class="card-head" style="margin-bottom:10px"><h3 style="font-size:16.9px">${icon("users")}Capabilities by role</h3>${badge("Enforced in the app", "tiger")}</div>
    <div class="tbl-wrap"><table class="tbl compact stack"><thead><tr><th>Capability</th>${Object.keys(CAPABILITIES).map((r) => `<th class="r">${roleName[r] || esc(r)}</th>`).join("")}</tr></thead><tbody>
      ${labels.map(([key, label]) => `<tr><td class="small" data-label="Capability">${esc(label)}</td>${Object.keys(CAPABILITIES).map((r) => `<td class="r" data-label="${esc(roleName[r] || r)}">${CAPABILITIES[r][key] ? icon("check") : '<span class="tiny dim">\u2014</span>'}</td>`).join("")}</tr>`).join("")}
    </tbody></table></div>
    <div class="tiny dim mt8">A sales associate can work the pipeline and see the money, but cannot release a payout, approve a refund or export customer data. Those actions stay with an administrator and are written to the audit trail.</div>
  </div>`;
  }
  var handlers20 = {
    "admin-view-as": (raw2) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can open another portal.", "warn");
      const [role, encodedEmail, encodedRef] = String(raw2 || "").split("|");
      let email = "";
      let refId = "";
      try {
        email = decodeURIComponent(encodedEmail || "");
        refId = decodeURIComponent(encodedRef || "");
      } catch {
        return toast("Account not found", "That login is no longer on file.", "warn");
      }
      const person = directory(s2).find((p) => p.role === role && emailOf(p.email) === emailOf(email));
      if (!person) return toast("Account not found", "That login is no longer on file. Refresh the page and try again.", "warn");
      const result = startAdminView({
        role: person.role,
        email: person.email,
        name: person.name,
        company: person.company,
        refId: person.refId || refId || null,
        customerId: person.id || null
      });
      if (!result.ok) {
        return toast(
          result.reason === "already-viewing" ? "Already in a portal" : "Could not open that portal",
          result.reason === "already-viewing" ? "Use Return to admin before opening another account." : "That account is missing a login. Check the people list and try again.",
          "warn"
        );
      }
      location.hash = "#/welcome";
      toast("Admin view open", `You are in ${person.name || person.email}'s ${roleLabel[person.role].toLowerCase()} portal. Return to admin at the top of the page.`, "info");
    },
    "admin-return": () => {
      const result = stopAdminView();
      if (!result.ok) return toast("Not in a portal", "You are already in your own admin account.", "info");
      location.hash = "#/team";
      toast("Back in admin", "The other portal is closed and the return is saved in the audit trail.", "ok");
    },
    "admin-appoint": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can appoint another administrator.", "warn");
      const name = clean7(val("adm-name"));
      const email = emailOf(val("adm-email"));
      const password = String(val("adm-password") || "");
      if (name.length < 2) return toast("Name required", "Enter the name of the person you are appointing.", "warn");
      if (!validEmail2(email)) return toast("Check the email", "Enter the work email they will sign in with.", "warn");
      if (email === ownerEmail(s2)) return toast("That is the owner account", "The owner already has administrator access.", "info");
      if (!s2.ownerEmail) {
        s2.ownerEmail = currentEmail(s2);
        s2.ownerName = currentPersona().name || "Company owner";
      }
      const existing = byEmail(s2, email);
      if (existing?.role === "admin") return toast("Already an administrator", `${existing.name || email} already has administrator access.`, "info");
      if (!existing) {
        const pwProblem = passwordProblem(password, { email, name });
        if (pwProblem) return toast("Temporary password needs work", pwProblem, "warn");
      }
      const appointedAt = (/* @__PURE__ */ new Date()).toISOString();
      if (existing) {
        if (typeof setStaffAdmin === "function" && typeof remote !== "undefined" && remote.available === true) {
          const server = await setStaffAdmin(existing.email, "admin");
          if (!server.ok) return toast("Could not appoint administrator", server.error || "The server could not change administrator access. Try again.", "warn");
        }
        existing.priorRole = existing.role || "sales";
        existing.role = "admin";
        existing.name = existing.name || name;
        existing.appointedAt = appointedAt;
        existing.appointedBy = currentPersona().name || "Owner";
        existing.appointed = true;
        addAudit({ action: "Administrator appointed", subject: email, outcome: `${existing.name} \xB7 existing staff account promoted \xB7 ${appointedAt}` });
        addAlert({ tone: "ok", title: "Administrator appointed", body: `${existing.name || email} now has administrator access.`, icon: "shield", link: "#/team", roles: ["admin"] });
        save();
        toast("Administrator appointed", `${existing.name || email} can now sign in with their existing password.`, "ok");
        return;
      }
      const account = {
        id: uid("ADM"),
        name,
        email,
        role: "admin",
        company: "Tiger Striped",
        created: appointedAt,
        appointedAt,
        appointedBy: currentPersona().name || "Owner",
        appointed: true,
        source: "admin-appointment"
      };
      accounts(s2).unshift(account);
      addAudit({ action: "Administrator appointed", subject: email, outcome: `${name} \xB7 new administrator account \xB7 ${appointedAt}` });
      addAlert({ tone: "ok", title: "Administrator appointed", body: `${name} now has administrator access.`, icon: "shield", link: "#/team", roles: ["admin"] });
      save();
      /* The password goes to the office after the person is on the staff list, so
         the office knows who it belongs to. Nothing is kept on this device. */
      if (typeof setStaffPassword === "function" && typeof remote !== "undefined" && remote.available === true) {
        const server = await setStaffPassword(email, password, { name, role: "admin" });
        if (!server.ok) return toast("Could not set administrator password", server.error || "The server did not take the new administrator sign-in. Try again when you are online.", "warn");
      }
      await rememberPassword(email, password, { keep: false, name, role: "admin" });
      toast("Administrator appointed", `${name} can sign in at the office sign-in with the temporary password you set.`, "ok");
    },
    "team-more": () => {
      const s2 = get();
      s2.teamPage = (Number(s2.teamPage) || 1) + 1;
      save();
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "admin-promote": async (email) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can grant administrator access.", "warn");
      const account = byEmail(s2, email);
      if (!account) return toast("Account not found", "That staff account is no longer on file.", "warn");
      if (account.role === "admin") return toast("Already an administrator", `${account.name || email} already has access.`, "info");
      if (typeof setStaffAdmin === "function" && typeof remote !== "undefined" && remote.available === true) {
        const server = await setStaffAdmin(account.email, "admin");
        if (!server.ok) return toast("Could not appoint administrator", server.error || "The server could not change administrator access. Try again.", "warn");
      }
      account.priorRole = account.role || "sales";
      account.role = "admin";
      account.appointedAt = (/* @__PURE__ */ new Date()).toISOString();
      account.appointedBy = currentPersona().name || "Owner";
      account.appointed = true;
      addAudit({ action: "Administrator appointed", subject: account.email, outcome: `${account.name || account.email} \xB7 staff account promoted` });
      addAlert({ tone: "ok", title: "Administrator appointed", body: `${account.name || account.email} now has administrator access.`, icon: "shield", link: "#/team", roles: ["admin"] });
      save();
      toast("Administrator appointed", `${account.name || account.email} can now open the owner controls.`, "ok");
    },
    "admin-remove-open": (email) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can remove administrator access.", "warn");
      const account = byEmail(s2, email);
      if (!account) return;
      openModal({
        title: "Remove administrator access?",
        subtitle: `${account.name || account.email} \xB7 ${account.email}`,
        body: `<div class="note bad">They will lose the books, subscription revenue, hiring desk and every owner-only control. ${account.priorRole ? `Their ${roleLabel[account.priorRole] || account.priorRole} access will be restored.` : "Their administrator-only account will be removed."}</div>
        <input type="hidden" id="adm-remove-email" value="${esc(account.email)}">`,
        action: "admin-remove",
        submitLabel: "Remove admin access",
        danger: true
      });
    },
    "staff-remove-open": (email) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can remove a staff sign-in.", "warn");
      const remotePerson = (typeof accessReviewCache !== "undefined" && Array.isArray(accessReviewCache) ? accessReviewCache : []).find((p) => p && emailOf(p.email) === emailOf(email));
      const account = byEmail(s2, email) || (remotePerson ? { email: remotePerson.email, name: remotePerson.name || remotePerson.email, role: remotePerson.role || "", remoteOnly: true } : null);
      if (!account) return toast("Sign-in not found", "That login is no longer on file. Refresh the page and try again.", "warn");
      if (emailOf(account.email) === ownerEmail(s2)) return toast("That is the owner account", "The owner account cannot be removed.", "warn");
      if (emailOf(account.email) === currentEmail(s2)) return toast("That is your account", "Ask another administrator to remove your own sign-in.", "warn");
      openModal({
        title: "Remove this sign-in?",
        subtitle: `${account.name || account.email} \xB7 ${account.email}`,
        body: `<input type="hidden" id="staff-remove-email" value="${esc(account.email)}">
        <div class="note bad">${icon("alert")} They will not be able to sign in on any phone or computer, and any browser they are already signed in on stops working. Their ${roleLabel[account.role] || account.role || "staff"} card, jobs, bids, documents and the audit trail stay on file.</div>
        <div class="note mt10">${icon("shield")} The removal is written to the audit trail with your name and the time.</div>`,
        action: "staff-remove",
        submitLabel: "Remove sign-in",
        danger: true
      });
    },
    "staff-remove": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can remove a staff sign-in.", "warn");
      const email = emailOf(val("staff-remove-email"));
      const remotePerson = (typeof accessReviewCache !== "undefined" && Array.isArray(accessReviewCache) ? accessReviewCache : []).find((p) => p && emailOf(p.email) === email);
      const account = byEmail(s2, email) || (remotePerson ? { email: remotePerson.email, name: remotePerson.name || remotePerson.email, role: remotePerson.role || "", remoteOnly: true } : null);
      if (!account) {
        const server0 = await removeStaffSignIn(email);
        if (!server0.ok) return toast("Sign-in not found", server0.error || "That login is no longer on file.", "warn");
        closeModal();
        return toast("Sign-in removed", `${email} cannot sign in any more.`, "ok");
      }
      if (email === ownerEmail(s2)) return toast("That is the owner account", "The owner account cannot be removed.", "warn");
      if (email === currentEmail(s2)) return toast("That is your account", "Ask another administrator to remove your own sign-in.", "warn");
      const server = await removeStaffSignIn(email);
      if (account.remoteOnly && !server.ok) return toast("Could not remove sign-in", server.error || "The server could not remove this sign-in. Try again when you are online.", "warn");
      s2.staffAccounts = accounts(s2).filter((a) => emailOf(a.email) !== email);
      /* A sign-in that is gone holds no screen role. */
      if (s2.permissions && s2.permissions.people && typeof s2.permissions.people === "object") delete s2.permissions.people[email];
      addAudit({
        action: "Staff sign-in removed",
        subject: email,
        outcome: `${account.name || email} \xB7 ${roleLabel[account.role] || account.role || "staff"} \xB7 ${server.ok ? "removed on the server and here" : "removed on this device only \u2014 the server was not reached"}`
      });
      addAlert({ tone: "warn", title: "Sign-in removed", body: `${account.name || email} can no longer sign in. Their card, jobs, bids and saved work are still on file.`, icon: "shield", link: "#/team", roles: ["admin"] });
      save();
      closeModal();
      toast(
        server.ok ? "Sign-in removed" : "Removed on this device",
        server.ok ? `${account.email} cannot sign in any more. The roster, jobs and audit trail are untouched.` : `${account.email} is gone from this device, but the server could not be reached \u2014 try again when you are online.`,
        server.ok ? "ok" : "warn"
      );
    },
    "admin-remove": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can remove administrator access.", "warn");
      const email = emailOf(val("adm-remove-email"));
      const account = byEmail(s2, email);
      if (!account || account.role !== "admin") return toast("Not an administrator", "That account does not have administrator access.", "warn");
      if (email === ownerEmail(s2)) return toast("That is the owner account", "The owner account cannot be removed from administrator access.", "warn");
      if (email === currentEmail(s2)) return toast("That is your account", "Ask another administrator to remove your own access.", "warn");
      const fallback = account.priorRole || (String(account.refId || "").startsWith("S") ? "sales" : String(account.refId || "").startsWith("C") ? "contractor" : "");
      if (typeof remote !== "undefined" && remote.available === true) {
        const server = fallback && typeof setStaffAdmin === "function"
          ? await setStaffAdmin(account.email, fallback)
          : typeof removeStaffSignIn === "function" ? await removeStaffSignIn(account.email) : { ok: true };
        if (!server.ok) return toast("Could not remove admin access", server.error || "The server could not change administrator access. Try again.", "warn");
      }
      if (fallback) {
        account.role = fallback;
        account.priorRole = null;
        account.appointed = false;
        account.appointedAt = null;
      } else {
        s2.staffAccounts = accounts(s2).filter((a) => emailOf(a.email) !== email);
      }
      addAudit({ action: "Administrator removed", subject: email, outcome: `${account.name || email} \xB7 ${fallback ? `${roleLabel[fallback]} access restored` : "administrator account removed"}` });
      addAlert({ tone: "warn", title: "Administrator removed", body: `${account.name || email} no longer has administrator access.`, icon: "shield", link: "#/team", roles: ["admin"] });
      save();
      closeModal();
      toast("Administrator removed", fallback ? `${account.name || email} is back to ${roleLabel[fallback].toLowerCase()} access.` : `${account.name || email} no longer has a portal account.`, "info");
    }
  };

