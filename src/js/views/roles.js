  // files/js/views/roles.js
  /* Roles & screens: the permission table. A role is a name, a base role and a
     list of screens. The base role decides what the person can do (the same four
     powers as always); the list decides which screens they may open. One person
     at a time is given a role from this page, and the change is saved on their
     sign-in so it follows them to any phone. */
  var rolesBaseLabel = { admin: "Administrator", sales: "Sales associate", contractor: "Contractor", worker: "Crew member", customer: "Customer" };
  /* Starter lists for the jobs buyers ask about most. A starter list only fills
     the form; the owner ticks or unticks any screen before saving. */
  var rolesPresets = [
    { id: "office-manager", label: "Office manager", base: "admin", screens: ["today", "morning", "inbox", "codes", "on-site", "money", "escrow", "insights", "data-tools", "setup", "email-settings", "market-ledger", "advertising", "insurance-portal", "map", "schedule", "dispatch", "work-orders", "supplier-prices", "quote-portal", "customer-tickets", "receipts", "roofing-documents", "make-the-sale", "disputes", "purchase-orders", "messenger", "sales-den", "sales-customers", "accounting-portal", "accounting", "payroll", "jobs-in-progress", "partners", "contractors", "reviews", "saved-work-orders", "whats-new", "audit", "roles", "team", "admin-edit", "welcome", "pricing", "calculator"] },
    { id: "estimator", label: "Estimator", base: "sales", screens: ["today", "inbox", "roofing", "work-orders", "map", "schedule", "roof3d", "quote-portal", "saved-work-orders", "sales-customers", "supplier-prices", "calculator", "pricing"] },
    { id: "foreman", label: "Foreman", base: "worker", screens: ["today", "crew", "inbox", "on-site", "scan", "map", "schedule", "roof3d", "roofing", "auctions", "tradesbook", "xp-leaderboard", "calculator"] },
  ];
  var rolesPreset = (id) => rolesPresets.find((one) => one.id === id) || null;
  var rolesScreens = () => {
    const out = [];
    (typeof NAV === "undefined" ? [] : NAV).forEach((group) => {
      const items = (group.items || []).filter((item) => item.href && !item.ownerOnly && !["privacy", "support"].includes(item.key));
      if (!items.length) return;
      out.push({
        label: group.label,
        items: items.map((item) => ({ route: String(item.href).replace(/^#\//, ""), label: item.label })),
      });
    });
    return out;
  };
  var rolesCatalog = () => rolesScreens().reduce((all, group) => all.concat(group.items), []);
  var rolesNamed = () => Object.entries(screenRoles())
    .map(([name, role]) => ({ name, label: role && role.label ? String(role.label) : name, base: role && role.base ? String(role.base) : "sales", screens: Array.isArray(role && role.screens) ? role.screens : [] }))
    .sort((a, b) => a.label.localeCompare(b.label));
  var rolesPeople = (s2) => {
    const held = s2 && s2.permissions && s2.permissions.people && typeof s2.permissions.people === "object" ? s2.permissions.people : {};
    return held;
  };
  var rolesStaff = (s2) => (Array.isArray(s2.staffAccounts) ? s2.staffAccounts : [])
    .filter((a) => a && a.email)
    .map((a) => ({ name: a.name || a.email, email: String(a.email).toLowerCase(), role: a.role || "sales" }))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  function rolesPage() {
    const s2 = get();
    if (s2.role !== "admin") {
      return {
        title: "Roles & screens",
        eyebrow: "Restricted",
        html: `<div class="card"><div class="card-head"><h3>Only an administrator can set the screen table</h3>${badge("Restricted", "warn")}</div>
        <p class="small muted mt6">The table decides which screens each person may open. Ask an administrator for a change.</p>
        <div class="btn-row mt14"><a class="btn subtle" href="#/today">Today</a><a class="btn ghost" href="#/support">Contact support</a></div></div>`,
      };
    }
    const named = rolesNamed();
    const people = rolesPeople(s2);
    const staff = rolesStaff(s2);
    const draft = s2.roleDraft || null;
    const catalog = rolesCatalog();
    const total = catalog.length;
    const editing = Boolean(draft);

    return {
      title: "Roles & screens",
      eyebrow: "Owner controls",
      html: `
      <div class="page-head">
        <div><h1>Roles &amp; screens</h1><div class="lede">Give a person one named role, and the role opens only the screens it lists. The base role still decides what they can do; the screen list decides what they see.</div></div>
        <div class="actions"><a class="btn ghost" href="#/team">${icon("users")}People &amp; access</a></div>
      </div>

      <div class="note mb18">${icon("shield")} A person with a screen role opens only the screens that role lists, plus Welcome, Privacy and Support so they can always find their way out. The office enforces the list when it answers, too: payroll, money lists and the audit trail are left out when the role does not list those screens, and rows for those screens are refused. The base role still decides what the person can do, so a custom role never adds powers. Every change is written to the sealed audit trail.</div>

      <div class="grid g-2-1 mb18">
        <div class="card">
          <div class="card-head"><h3>${icon("lock")}${editing ? (draft.original ? "Edit a role" : "A new role") : "Make a role"}</h3><div class="right">${badge(`${named.length} on file`, "muted")}</div></div>
          <div class="mb12">
            <div class="tiny dim mb6">Start from a job the office knows, then change any screen</div>
            <div class="btn-row" id="role-presets">
              ${rolesPresets.map((preset) => `<button class="btn xs subtle" data-action="role-preset" data-id="${esc(preset.id)}">${esc(preset.label)}</button>`).join("")}
            </div>
          </div>
          ${editing ? `
          <div class="grid g2 mt12" style="gap:12px">
            ${field({ label: "Role name", id: "role-name", value: draft.label || "", placeholder: "Estimator", hint: "What the office calls this job." })}
            <label class="field"><span>Base role</span><select id="role-base">${Object.keys(rolesBaseLabel).map((key) => `<option value="${key}" ${draft.base === key ? "selected" : ""}>${esc(rolesBaseLabel[key])}</option>`).join("")}</select><div class="tiny dim mt4">What the person can do. Choose the smallest that does the work.</div></label>
          </div>
          <div class="mt14">
            <div class="tiny dim mb6">Screens this role opens (${(draft.screens || []).length} of ${total})</div>
            ${rolesScreens().map((group) => `<div class="card pad-sm mb10" style="background:rgba(255,255,255,.025)">
              <div class="tiny dim mb6">${esc(group.label)}</div>
              <div class="grid g3" style="gap:6px 12px">
                ${group.items.map((item) => `<label class="flex gap8" style="align-items:center;font-size:13px"><input type="checkbox" data-role-screen value="${esc(item.route)}" ${(draft.screens || []).includes(item.route) ? "checked" : ""}> <span>${esc(item.label)}</span></label>`).join("")}
              </div>
            </div>`).join("")}
          </div>
          <div class="btn-row mt12">
            <button class="btn primary" data-action="role-save">${icon("check")}Save this role</button>
            <button class="btn subtle" data-action="role-cancel">Cancel</button>
            <button class="btn ghost" data-action="role-tick">${icon("check")}Tick every screen</button>
          </div>` : `
          <p class="small muted">A role is a name, a base role and the screens that name opens. Make one, then give it to a person underneath.</p>
          <div class="btn-row mt12"><button class="btn primary" data-action="role-new">${icon("plus")}Make a role</button></div>`}
        </div>

        <div class="card">
          <div class="card-head"><h3>${icon("users")}Who has a role</h3></div>
          ${staff.length ? `<div class="col gap10 mt10">
            ${staff.map((person) => `<div class="flex between gap10" style="align-items:center;border-top:1px solid rgba(255,255,255,.07);padding-top:8px;flex-wrap:wrap">
              <div style="min-width:0;flex:1 1 140px"><div class="small" style="font-weight:620">${esc(person.name)}</div><div class="tiny dim">${esc(person.email)}</div></div>
              <div class="flex gap6" style="align-items:center;flex-wrap:wrap">
                <select data-role-person="${esc(person.email)}" style="max-width:150px">
                  <option value="">Whole ${esc((rolesBaseLabel[person.role] || person.role || "role").toLowerCase())} view</option>
                  ${named.map((role) => `<option value="${esc(role.name)}" ${people[person.email] === role.name ? "selected" : ""}>${esc(role.label)}</option>`).join("")}
                </select>
                <button class="btn xs subtle" data-action="role-assign" data-id="${esc(person.email)}">Save</button>
              </div>
            </div>`).join("")}
          </div>
          <div class="tiny dim mt10">A person with no screen role keeps their whole base view, exactly as before.</div>` : `<div class="empty mt10"><b>No staff accounts yet</b>Make a staff sign-in on People &amp; access first, then come back to give it a role.</div>`}
        </div>
      </div>

      <div class="card flush">
        <div class="card-head" style="padding:16px 18px 0"><h3>Roles on file</h3><div class="right">${badge(`${named.length} role${named.length === 1 ? "" : "s"}`, "tiger")}</div></div>
        ${named.length ? `<div class="scroll-x mt12"><table class="table" style="border-spacing:14px 6px">
          <thead><tr><th>Role</th><th>Base role</th><th class="num">Screens</th><th>People</th><th></th></tr></thead>
          <tbody>${named.map((role) => {
            const holders = Object.entries(people).filter(([, name]) => name === role.name).map(([email]) => email);
            return `<tr>
              <td><b>${esc(role.label)}</b><div class="tiny dim">${esc(role.name)}</div></td>
              <td>${badge(rolesBaseLabel[role.base] || role.base, "muted")}</td>
              <td class="num">${role.screens.length} of ${total}</td>
              <td class="small">${holders.length ? esc(holders.join(", ")) : '<span class="tiny dim">Nobody yet</span>'}</td>
              <td class="right"><div class="btn-row" style="justify-content:flex-end;gap:5px"><button class="btn xs ghost" data-action="role-edit" data-id="${esc(role.name)}">${icon("settings")}Edit</button><button class="btn xs ghost" data-action="role-delete" data-id="${esc(role.name)}">${icon("minus")}Delete</button></div></td>
            </tr>`;
          }).join("")}</tbody>
        </table></div>` : `<div class="empty" style="margin:12px 18px 18px"><b>No roles yet</b>Make one above. Until then every person keeps their whole base view.</div>`}
        <div class="tiny dim" style="padding:0 18px 16px">What a person can read from the office is set by their base role and narrowed by the screen role. The office enforces both: a screen role leaves out lists its screens do not open, and it never adds powers.</div>
      </div>
    `,
    };
  }

  /* This module keeps its handlers under their own name: another view also
     used handlers21, and the later one won, so the role buttons answered
     "Not available here". */
  var handlersRoles = {
    "role-new": () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can make a role.", "warn");
      s2.roleDraft = { label: "", base: "worker", screens: [], original: "" };
      save();
      render();
    },
    "role-preset": (raw) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can make a role.", "warn");
      const preset = rolesPreset(String(raw || ""));
      if (!preset) return toast("Starter list not found", "That starter list is not on file.", "warn");
      const known = new Set(rolesCatalog().map((item) => item.route));
      s2.roleDraft = { label: preset.label, base: preset.base, screens: preset.screens.filter((route) => known.has(route)), original: "" };
      save();
      render();
    },
    "role-cancel": () => {
      get().roleDraft = null;
      save();
      render();
    },
    "role-edit": (raw) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can edit a role.", "warn");
      const name = String(raw || "");
      const role = screenRoles()[name];
      if (!role) return toast("Role not found", "That role is no longer on file.", "warn");
      s2.roleDraft = { label: role.label || name, base: role.base || "worker", screens: Array.isArray(role.screens) ? role.screens.slice() : [], original: name };
      save();
      render();
    },
    "role-tick": () => {
      document.querySelectorAll("[data-role-screen]").forEach((box) => {
        box.checked = true;
      });
    },
    "role-save": async () => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can save a role.", "warn");
      const label = String(val("role-name") || "").trim();
      const base = String(val("role-base") || "worker");
      const boxes = [...document.querySelectorAll("[data-role-screen]")].filter((box) => box.checked).map((box) => box.value);
      if (label.length < 2) return toast("Name the role", "Give the role a name the office will recognise, like Estimator.", "warn");
      if (!rolesBaseLabel[base]) return toast("Choose a base role", "Pick the powers this role stands on.", "warn");
      if (!boxes.length) return toast("No screens ticked", "A role with no screens would open nothing but Welcome, Privacy and Support.", "warn");
      const draft = s2.roleDraft || {};
      const name = label;
      if (!s2.permissions || typeof s2.permissions !== "object") s2.permissions = { roles: {}, people: {} };
      s2.permissions.roles = s2.permissions.roles && typeof s2.permissions.roles === "object" ? s2.permissions.roles : {};
      s2.permissions.people = s2.permissions.people && typeof s2.permissions.people === "object" ? s2.permissions.people : {};
      if (s2.permissions.roles[name] && name !== draft.original) return toast("That name is taken", "A role with that name is already on file. Open it and edit it instead.", "warn");
      /* The office keeps the role table. It validates the role and writes the
         change into the audit trail; the screen only shows what the office kept. */
      let answer = null;
      try {
        const res = await fetch("/api/roles", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ label: name, base, screens: boxes, original: draft.original || "" }),
        });
        answer = await res.json().catch(() => null);
        if (!res.ok || !answer || !answer.ok) {
          return toast("Not saved", (answer && answer.error) || "The office did not answer. Try again in a moment.", "warn");
        }
      } catch (err) {
        return toast("Not saved", "The office could not be reached, so the role was not saved.", "warn");
      }
      if (draft.original && draft.original !== name) {
        Object.keys(s2.permissions.people).forEach((email) => {
          if (s2.permissions.people[email] === draft.original) s2.permissions.people[email] = name;
        });
      }
      if (answer.roles && typeof answer.roles === "object") s2.permissions.roles = answer.roles;
      s2.roleDraft = null;
      addAudit({ action: draft.original ? "Screen role changed" : "Screen role made", subject: name, outcome: `${boxes.length} screens \u00B7 base ${base}` });
      save();
      toast("Role saved", `${label} opens ${boxes.length} screen${boxes.length === 1 ? "" : "s"}. Give it to a person on the right.`, "ok");
      render();
    },
    "role-delete": async (raw) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can delete a role.", "warn");
      const name = String(raw || "");
      const people = s2.permissions && s2.permissions.people ? s2.permissions.people : {};
      const holders = Object.keys(people).filter((email) => people[email] === name);
      if (holders.length) return toast("Somebody has this role", `Take the role away from ${holders.join(", ")} first, then delete it.`, "warn");
      if (!s2.permissions || !s2.permissions.roles || !s2.permissions.roles[name]) return toast("Role not found", "That role is no longer on file.", "warn");
      let answer = null;
      try {
        const res = await fetch("/api/roles/delete", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name }),
        });
        answer = await res.json().catch(() => null);
        if (!res.ok || !answer || !answer.ok) {
          return toast("Not deleted", (answer && answer.error) || "The office did not answer. Try again in a moment.", "warn");
        }
      } catch (err) {
        return toast("Not deleted", "The office could not be reached, so the role was not deleted.", "warn");
      }
      if (answer.roles && typeof answer.roles === "object") s2.permissions.roles = answer.roles;
      else delete s2.permissions.roles[name];
      addAudit({ action: "Screen role deleted", subject: name, outcome: "no screens" });
      save();
      toast("Role deleted", `${name} is off the table.`, "ok");
      render();
    },
    "role-assign": async (raw) => {
      const s2 = get();
      if (s2.role !== "admin") return toast("Admins only", "Only an administrator can give out a role.", "warn");
      const email = String(raw || "").toLowerCase();
      const pick = document.querySelector(`[data-role-person="${email}"]`);
      const roleName = pick ? String(pick.value || "") : "";
      if (!s2.permissions || typeof s2.permissions !== "object") s2.permissions = { roles: {}, people: {} };
      s2.permissions.people = s2.permissions.people && typeof s2.permissions.people === "object" ? s2.permissions.people : {};
      const before = s2.permissions.people[email] || "";
      if (before === roleName) return toast("No change", "That person already has this role.", "info");
      s2.permissions.people[email] = roleName;
      save();
      let answer = null;
      try {
        const res = await fetch("/api/team/role", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, roleName }),
        });
        answer = await res.json().catch(() => null);
        if (!res.ok || !answer || !answer.ok) {
          s2.permissions.people[email] = before;
          save();
          return toast("Not saved", (answer && answer.error) || "The office did not answer. Try again in a moment.", "warn");
        }
      } catch (err) {
        s2.permissions.people[email] = before;
        save();
        return toast("Not saved", "The office could not be reached, so the role was not given.", "warn");
      }
      addAudit({ action: roleName ? "Screen role given" : "Screen role removed", subject: email, outcome: roleName || "whole base view" });
      save();
      toast("Role given", `${email} ${roleName ? `opens only the screens of ${roleName}` : "is back to the whole base view"}.`, "ok");
      render();
    },
  };
