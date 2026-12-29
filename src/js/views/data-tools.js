  // files/js/views/data-tools.js
  var csvCell2 = (value) => {
    const text = String(value == null ? "" : value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  var parseCsv = (text) => {
    const rows = [];
    let row2 = [];
    let cell = "";
    let quoted = false;
    const src = String(text || "").replace(/^\uFEFF/, "");
    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];
      if (quoted) {
        if (ch === '"' && src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") {
        row2.push(cell);
        cell = "";
      } else if (ch === "\n") {
        row2.push(cell);
        rows.push(row2);
        row2 = [];
        cell = "";
      } else if (ch !== "\r") cell += ch;
    }
    if (cell || row2.length) {
      row2.push(cell);
      rows.push(row2);
    }
    return rows.filter((r) => r.some((x) => String(x).trim() !== ""));
  };
  var headerKey = (h) => String(h || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  var customersCsv = (rows) => [
    "name,email,phone,address,city,company",
    ...rows.map((c) => [c.name, c.email, c.phone, c.address, c.city, c.company].map(csvCell2).join(","))
  ].join("\n");
  var download2 = (name, text) => {
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
  };
  var dataToolsRetention = null;
  var dataToolsRetentionAskedAt = 0;
  var dataToolsDrill = null;
  var dataToolsDrillAskedAt = 0;
  var dataToolsOffsite = null;
  var dataToolsOffsiteAskedAt = 0;
  var dataToolsUndo = null;
  var dataToolsUndoAskedAt = 0;
  function askUndoLog(force) {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/data-tools")) return;
    if (!force && Date.now() - dataToolsUndoAskedAt < 3e4) return;
    if (typeof undoRecent !== "function") return;
    dataToolsUndoAskedAt = Date.now();
    undoRecent().then((res) => {
      if (res && res.ok) {
        dataToolsUndo = res;
        render();
      }
    }).catch(() => null);
  }
  function askBackupDrill() {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/data-tools")) return;
    if (Date.now() - dataToolsDrillAskedAt < 6e4) return;
    if (typeof backupDrillGet !== "function") return;
    dataToolsDrillAskedAt = Date.now();
    backupDrillGet().then((res) => {
      if (res && res.ok) {
        dataToolsDrill = res.drill || null;
        render();
      }
    }).catch(() => null);
  }
  function askBackupOffsite() {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/data-tools")) return;
    if (Date.now() - dataToolsOffsiteAskedAt < 6e4) return;
    if (typeof backupOffsiteGet !== "function") return;
    dataToolsOffsiteAskedAt = Date.now();
    backupOffsiteGet().then((res) => {
      if (res && res.ok) {
        dataToolsOffsite = res.offsite || null;
        render();
      }
    }).catch(() => null);
  }
  function askRetention() {
    if (get().role !== "admin") return;
    if (!String(location.hash || "").startsWith("#/data-tools")) return;
    if (dataToolsRetention && Date.now() - dataToolsRetentionAskedAt < 6e4) return;
    if (!dataToolsRetention && dataToolsRetentionAskedAt && Date.now() - dataToolsRetentionAskedAt < 6e4) return;
    dataToolsRetentionAskedAt = Date.now();
    retentionGet().then((rule) => {
      if (rule && rule.ok) {
        dataToolsRetention = rule;
        render();
      }
    }).catch(() => null);
  }
  function dataTools() {
    const s2 = get();
    const customers = Array.isArray(s2.customers) ? s2.customers : [];
    const undoEntries = dataToolsUndo && Array.isArray(dataToolsUndo.entries) ? dataToolsUndo.entries : null;
    const off = dataToolsOffsite;
    const offLast = off && off.last ? off.last : null;
    const allowed = can("imports");
    if (!allowed) {
      return { title: "Import & bulk edit", eyebrow: "Data tools", html: `<div class="page-head"><div><h1>${icon("plus")}Import &amp; bulk edit</h1><p class="muted">This desk is for sales staff and administrators.</p></div></div>
      <div class="card mt18"><div class="note warn">${icon("lock")}Your role can view customers but not import or bulk-edit them. Ask an administrator for access.</div></div>` };
    }
    return { title: "Import & bulk edit", eyebrow: "Data tools", html: `<div class="page-head">
    <div><h1>${icon("plus")}Import &amp; bulk edit</h1><p class="muted">Bring a customer list in from any spreadsheet, then correct a group at once. Existing customers are matched by email and updated rather than duplicated.</p></div>
    <div class="right">${can("exports") ? `<button class="btn ghost sm" data-action="customers-export">${icon("download")}Download customers</button>` : `<span class="tiny dim">${icon("lock")}Export needs an administrator</span>`}</div>
  </div>

  ${can("exports") ? `<div class="card mt18" id="office-export-card">
    <div class="card-head"><h3>${icon("archive")}A copy of everything</h3>${badge("One zip", "ok")}</div>
    <p class="small muted">One button gives you everything the office keeps in one zip file: customers, jobs, invoices, staff, partners, documents, the audit trail, the settings and every photo file. Inside the zip, office.json holds the complete records, the CSV files hold the main lists for a spreadsheet, and the photos folder holds the original pictures. It is the answer to "can we take our data with us", and it is what you hand a customer who asks what is held about them.</p>
    <div class="btn-row mt12"><button class="btn primary" data-action="office-export">${icon("download")}Export everything (ZIP)</button><button class="btn ghost" data-action="office-export-json">${icon("download")}Records only (JSON)</button></div>
    <div class="tiny dim mt10">A zip can hold up to about 3.5 GB of photos and records. Every export is written into the audit trail.</div>
  </div>` : ""}

  ${s2.role === "admin" ? (() => {
    const r = dataToolsRetention;
    if (!r) return `<div class="card mt18" id="retention-card"><div class="card-head"><h3>${icon("clock")}How long records are kept</h3>${badge("Reading", "muted")}</div><p class="small muted">Reading the retention rules from the office\u2026</p></div>`;
    const days = r.days || {};
    const types = r.types || [];
    const anyOn = types.some((t) => Number(days[t.key]) > 0);
    const lastBits = types.filter((t) => Number(r.lastRun && r.lastRun[t.key]) > 0).map((t) => `${r.lastRun[t.key]} ${String(t.label || t.key).toLowerCase()}`);
    const last = r.lastRunAt ? `Last check: ${new Date(r.lastRunAt).toLocaleString("en-CA", { timeZone: "America/Edmonton" })}.${r.lastRun ? ` Last removed: ${lastBits.join(", ") || "nothing"}.` : ""}` : "No check has run yet.";
    return `<div class="card mt18" id="retention-card">
      <div class="card-head"><h3>${icon("clock")}How long records are kept</h3>${badge(anyOn ? "On" : "Off", anyOn ? "ok" : "muted")}</div>
      <p class="small muted">Set how many days the office keeps each kind of record. Enter 0 to keep that kind forever. While any rule is on, the office checks every day and removes records past the rule, and each run that removes something is written into the audit trail. Audit lines keep their own two-year rule and are archived before removal.</p>
      <div class="grid g2 mt12">
        ${types.map((t) => `<div class="field"><label for="ret-${esc(t.key)}">${esc(t.label)} (days)</label><input id="ret-${esc(t.key)}" class="input" type="number" min="0" step="1" inputmode="numeric" value="${Number(days[t.key]) || 0}"><div class="tiny dim mt4">${esc(t.what || "")}${t.minimum ? ` Lowest setting ${t.minimum} days.` : ""}${t.note ? ` ${esc(t.note)}` : ""}${Number(r.expired && r.expired[t.key]) > 0 ? ` <b>${r.expired[t.key]} now past the rule.</b>` : ""}</div></div>`).join("")}
      </div>
      <div class="btn-row mt12"><button class="btn primary" data-action="retention-save">${icon("check")}Save retention rules</button><button class="btn ghost" data-action="retention-run">${icon("clock")}Run the check now</button></div>
      <div class="tiny dim mt10" id="retention-last">${esc(last)}</div>
      <div class="tiny dim mt6">Now on file: ${Number(r.counts && r.counts.customers) || 0} customers, ${Number(r.counts && r.counts.jobs) || 0} jobs, ${Number(r.counts && r.counts.invoices) || 0} invoices, ${Number(r.counts && r.counts.documents) || 0} documents, ${Number(r.counts && r.counts.photos) || 0} photos.</div>
    </div>`;
  })() : ""}

  <div class="grid g2 mt18">
    <div class="card">
      <div class="card-head"><h3>${icon("plus")}Import from CSV</h3><div class="right">${badge(`${customers.length} on file`, "viking")}</div></div>
      <div class="small muted">Paste rows from Excel, Numbers or Google Sheets. The first row must be a header. Needed columns: <b>name</b> and <b>email</b>. Optional: phone, address, city, company.</div>
      <textarea id="import-csv" class="input mt12" rows="9" placeholder="name,email,phone,address,city&#10;Dana Whitfield,dana@example.com,780-555-0142,12 Pine St,Edmonton"></textarea>
      <div class="btn-row mt12"><button class="btn primary" data-action="customers-import">${icon("plus")}Import rows</button></div>
      <div class="tiny dim mt10">Rows with a missing name or email are skipped and reported. Nothing is deleted by an import.</div>
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon("settings")}Bulk edit</h3><div class="right">${badge("City / town", "muted")}</div></div>
      <div class="small muted">Tick the customers you want to move, choose their city, then apply. This is the fast fix for a list that came in with the wrong service area.</div>
      <div class="field mt12"><label for="bulk-city">New city or town</label><select id="bulk-city" class="input">${ALBERTA_PLACES.map((p) => `<option value="${esc(p.name)}">${esc(p.name)}</option>`).join("")}</select></div>
      <div class="btn-row mt10"><button class="btn primary" data-action="customers-bulk-city">${icon("check")}Apply to selected</button><button class="btn ghost" data-action="customers-select-all">Select all</button><button class="btn ghost" data-action="customers-select-none">Clear</button></div>
    </div>
  </div>

  <div class="card mt18">
    <div class="card-head"><h3>${icon("users")}Customer list</h3><div class="right">${badge(`${customers.length} records`, "muted")}</div></div>
    <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th style="width:34px"><input type="checkbox" id="cust-all" aria-label="Select all customers"></th><th>Customer</th><th>Contact</th><th>City</th><th>Address</th></tr></thead><tbody>
      ${customers.length ? customers.map((c, i) => `<tr>
        <td><input type="checkbox" class="cust-pick" value="${esc(c.email || c.id || i)}" aria-label="Select ${esc(c.name || "customer")}"></td>
        <td><b>${esc(c.name || "\u2014")}</b><div class="tiny dim">${esc(c.company || c.id || "")}</div></td>
        <td class="small">${esc(c.email || "\u2014")}<div class="tiny dim">${esc(c.phone || "")}</div></td>
        <td class="small">${esc(c.city || "\u2014")}</td>
        <td class="small">${esc(c.address || "\u2014")}</td>
      </tr>`).join("") : `<tr><td colspan="5" class="tiny dim">No customers yet. Import a list or send a quote to create one.</td></tr>`}
    </tbody></table></div>
  </div>

  <div class="note mt18">${icon("shield")}Bulk changes are written once and recorded in the audit trail with your name and the number of records touched.</div>

  ${s2.role === "admin" ? `<div class="card mt18">
    <div class="card-head"><h3>${icon("archive")}Backups</h3><div class="right"><button class="btn sm ghost" data-action="backup-now">${icon("check")}Back up now</button></div></div>
    <div class="small muted">A copy of the office record is kept every hour and once a day \u2014 the last 24 hourly copies and the last 15 daily copies. Restoring a copy brings the customers, jobs, invoices and books back to that moment and leaves every sign-in alone.</div>
    <div class="btn-row mt12"><button class="btn ghost sm" data-action="backup-list">${icon("eye")}See the backups</button><button class="btn ghost sm" data-action="backup-drill">${icon("shield")}Run a restore drill</button></div>
    <div class="small muted mt10" id="backup-drill-last">${dataToolsDrill ? `Last restore drill: ${dataToolsDrill.passed ? "Passed" : "Failed"} · ${Number(dataToolsDrill.ms) || 0} ms · copy ${esc(dataToolsDrill.key || "")} · ${esc(fmtDateTime(dataToolsDrill.at))}. Live data was not changed.` : "No restore drill has been run yet. A drill takes a fresh backup, rebuilds it in a test copy and checks the counts, without changing live data."}</div>
  </div>
  <div class="card mt18" id="offsite-backup-card">
    <div class="card-head"><h3>${icon("cloud")}Off-site copies</h3>${!off ? badge("Reading", "muted") : !off.configured ? badge("Not connected", "muted") : offLast && !offLast.ok ? badge("Needs a look", "warn") : badge(offLast && offLast.ok ? "On" : "Connected", "ok")}</div>
    <p class="small muted">When a second storage place is connected, the office sends one encrypted copy of its record there each day and keeps the last 30 days. The copy is locked before it leaves this host, so a bad day for this host is not a bad day for the only copy. It holds the same office record as Backups above; photo files stay in the host's file store and go out in the full export zip.</p>
    <div class="small muted mt10" id="offsite-backup-last">${!off ? "Reading the off-site status from the office…" : !off.configured ? `Not connected. To turn this on, add a second S3-compatible store's address, bucket, key and passphrase as server settings on the host (see OFFSITE-BACKUP.md). No copy leaves this host for a second place yet.` : offLast ? (offLast.ok ? `Last off-site copy: ${esc(fmtDateTime(offLast.lastAt))} · ${Math.max(1, Math.round((Number(offLast.bytes) || 0) / 1024))} KB · read back and unlocked · ${Number(offLast.kept) || 1} of 30 kept.` : `Last try failed: ${esc(fmtDateTime(offLast.tryAt))} · ${esc(offLast.error || "Try again.")}${offLast.lastAt ? ` Last good copy: ${esc(fmtDateTime(offLast.lastAt))}.` : ""}`) : `Connected to ${esc(off.store || "the second store")} (${esc(off.bucket || "bucket")}). No copy has been sent yet; press Copy off-site now.`}</div>
    ${off && off.configured ? `<div class="btn-row mt12"><button class="btn ghost sm" data-action="backup-offsite">${icon("cloud")}Copy off-site now</button>${offLast && offLast.ok ? `<button class="btn ghost sm" data-action="backup-offsite-restore-open" data-id="${esc(offLast.lastKey)}">${icon("arrow-left")}Restore latest off-site copy</button>` : ""}</div>` : ""}
    <div class="tiny dim mt10">Rule: one encrypted copy each day, last 30 daily copies kept. The keys and passphrase stay on the server, never on this screen.</div>
  </div>
  <div class="card mt18" id="undo-card">
    <div class="card-head"><h3>${icon("arrow-left")}Undo one change</h3>${undoEntries ? badge(`${undoEntries.length} recent`, "muted") : badge("Reading", "muted")}</div>
    <p class="small muted">A wrong edit to one record can go back to how it was before that save. Other records and the rest of the office stay as they are. The last 40 changed records are kept.</p>
    ${undoEntries ? (undoEntries.length ? `<div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>What</th><th>Record</th><th>Changed</th><th>By</th><th></th></tr></thead><tbody>${undoEntries.slice(0, 12).map((e) => `<tr><td><b>${e.kind === "created" ? "Added" : e.kind === "deleted" ? "Deleted" : "Changed"}</b><div class="tiny dim">${esc(e.title || e.collection)}</div></td><td class="small"><b>${esc(e.label || e.id)}</b><div class="tiny dim">${esc(e.fields && e.fields.length ? e.fields.join(", ") : e.kind === "created" ? "New record" : e.kind === "deleted" ? "Record removed" : "")}</div></td><td class="small">${esc(fmtDateTime(e.at))}<div class="tiny dim">save ${esc(String(e.rev || ""))}</div></td><td class="small">${esc(e.by || "")}</td><td class="right"><button class="btn ghost xs" data-action="undo-record" data-id="${esc(e.key)}">Undo</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="note mt10">${icon("check")}No recent changes to undo yet.</div>`) : `<div class="small muted mt10">Reading recent changes from the office…</div>`}
    <div class="tiny dim mt10">Audit lines, payroll runs and payroll people are not in this list. Each undo writes an audit line named Record change undone. A whole-office restore clears this list.</div>
  </div>` : ""}` };
  }
  var handlers22 = {
    "customers-import": () => {
      const s2 = get();
      if (!can("imports")) return toast("Not allowed", "Your role cannot import customers.", "warn");
      const rows = parseCsv(val("import-csv"));
      if (rows.length < 2) return toast("Nothing to import", "Paste a header row and at least one customer row.", "warn");
      const headers = rows[0].map(headerKey);
      if (!headers.includes("name") || !headers.includes("email")) return toast("Headers missing", "The first row needs name and email columns.", "warn");
      let added = 0;
      let updated = 0;
      let skipped = 0;
      rows.slice(1).forEach((r, n4) => {
        const row2 = {};
        headers.forEach((h, i) => {
          row2[h] = String(r[i] == null ? "" : r[i]).trim();
        });
        const name = row2.name || row2.customername || row2.customer || "";
        const email = String(row2.email || row2.emailaddress || "").trim().toLowerCase();
        if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          skipped += 1;
          return;
        }
        let c = (s2.customers || []).find((x) => String(x.email || "").trim().toLowerCase() === email);
        if (!c) {
          c = { id: `CUS-${Date.now().toString(36).toUpperCase()}-${n4 + 1}`, name, email, createdAt: (/* @__PURE__ */ new Date()).toISOString() };
          s2.customers.push(c);
          added += 1;
        } else updated += 1;
        c.name = name;
        if (row2.phone || row2.phonenumber || row2.mobile) c.phone = row2.phone || row2.phonenumber || row2.mobile;
        if (row2.address || row2.streetaddress || row2.street) c.address = row2.address || row2.streetaddress || row2.street;
        if (row2.city || row2.town) c.city = row2.city || row2.town;
        if (row2.company || row2.companyname || row2.business) c.company = row2.company || row2.companyname || row2.business;
        c.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      });
      if (!added && !updated) return toast("No usable rows", `${skipped} row${skipped === 1 ? "" : "s"} skipped \u2014 check the name and email columns.`, "warn");
      addAudit({ action: "Customers imported", subject: `${added + updated} records`, outcome: `${added} new \xB7 ${updated} updated \xB7 ${skipped} skipped` });
      addAlert({ tone: "ok", title: "Customer import finished", body: `${added} new and ${updated} updated from CSV.`, icon: "upload", link: "#/data-tools", roles: ["admin", "sales"] });
      if (save() === false) return toast("Could not save the import", "Remove a saved file and try again.", "warn");
      toast("Import complete", `${added} new \xB7 ${updated} updated${skipped ? ` \xB7 ${skipped} skipped` : ""}.`, "ok");
      document.getElementById("import-csv").value = "";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "customers-bulk-city": () => {
      const s2 = get();
      if (!can("imports")) return toast("Not allowed", "Your role cannot bulk-edit customers.", "warn");
      const city = val("bulk-city");
      const picks = [...document.querySelectorAll(".cust-pick:checked")].map((el) => el.value);
      if (!picks.length) return toast("Nothing selected", "Tick at least one customer in the list below.", "warn");
      let changed = 0;
      (s2.customers || []).forEach((c, i) => {
        const key = String(c.email || c.id || i);
        if (!picks.includes(key)) return;
        if (c.city !== city) {
          c.city = city;
          c.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          changed += 1;
        }
      });
      if (!changed) return toast("Already there", `The selected customers are already in ${city}.`, "info");
      addAudit({ action: "Customers bulk-edited", subject: `${changed} records`, outcome: `City set to ${city}` });
      if (save() === false) return toast("Could not save the change", "Remove a saved file and try again.", "warn");
      toast("Bulk edit applied", `${changed} customer${changed === 1 ? "" : "s"} moved to ${city}.`, "ok");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    },
    "customers-select-all": () => {
      document.querySelectorAll(".cust-pick").forEach((el) => {
        el.checked = true;
      });
      const all = document.getElementById("cust-all");
      if (all) all.checked = true;
    },
    "customers-select-none": () => {
      document.querySelectorAll(".cust-pick").forEach((el) => {
        el.checked = false;
      });
      const all = document.getElementById("cust-all");
      if (all) all.checked = false;
    },
    "retention-save": async () => {
      if (get().role !== "admin") return toast("Administrators only", "Only an administrator can set retention rules.", "warn");
      const rules = {};
      for (const t of (dataToolsRetention && dataToolsRetention.types) || []) rules[t.key] = Number(val(`ret-${t.key}`) || 0);
      const res = await retentionSet(rules);
      if (!res.ok) return toast("Retention rules did not save", res.error || "Try again in a moment.", "warn");
      dataToolsRetention = null;
      dataToolsRetentionAskedAt = 0;
      askRetention();
      toast("Retention rules saved", "The office checks them every day.", "ok");
    },
    "retention-run": async () => {
      if (get().role !== "admin") return toast("Administrators only", "Only an administrator can run the retention check.", "warn");
      const res = await retentionRun();
      if (!res.ok) return toast("The retention check did not finish", res.error || "Try again in a moment.", "warn");
      /* The office has removed records, so this device reads the office again
         before it draws or saves anything: a stale copy must not put them back. */
      if (typeof syncWorkspace === "function") await syncWorkspace();
      dataToolsRetention = null;
      dataToolsRetentionAskedAt = 0;
      askRetention();
      const removed = Number(res.total) || 0;
      toast("Retention check finished", removed ? `${removed} old record${removed === 1 ? "" : "s"} removed.` : "Nothing was past a retention rule.", "ok");
    },
    "backup-now": async () => {
      const res = await fetch("/api/backups/now", { method: "POST", credentials: "same-origin" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) return toast("Could not back up", data.error || "Try again in a moment.", "warn");
      toast("Copy kept", `The office record is saved as ${data.key}.`, "ok");
    },
    "undo-record": async (key) => {
      if (get().role !== "admin") return toast("Administrators only", "Only an administrator can undo a record change.", "warn");
      const pick = String(key || "");
      const entry = (dataToolsUndo && Array.isArray(dataToolsUndo.entries) ? dataToolsUndo.entries : []).find((e) => e.key === pick);
      const what = entry ? `${entry.title || "record"} ${entry.label || entry.id}` : "this record";
      if (typeof confirm === "function" && !confirm(`Undo this change to ${what}? Only this record goes back; other records stay as they are.`)) return;
      const res = typeof undoRun === "function" ? await undoRun(pick) : { ok: false, error: "The office did not answer." };
      if (!res.ok) {
        dataToolsUndoAskedAt = 0;
        askUndoLog(true);
        return toast("The change was not undone", res.error || "Try again in a moment.", "warn");
      }
      /* The office has put one row back, so this device reads the office again
         before it draws or saves anything: a stale copy must not write over it. */
      if (typeof syncWorkspace === "function") await syncWorkspace();
      dataToolsUndoAskedAt = 0;
      askUndoLog(true);
      toast("Change undone", `${what} is back to how it was before. Other records were not changed; one audit line was added.`, "ok");
    },
    "backup-offsite": async () => {
      if (get().role !== "admin") return toast("Administrators only", "Only an administrator can send the off-site copy.", "warn");
      const res = typeof backupOffsiteRun === "function" ? await backupOffsiteRun() : { ok: false, error: "The office did not answer." };
      if (res.offsite) dataToolsOffsite = res.offsite;
      if (!res.ok) {
        dataToolsOffsiteAskedAt = 0;
        render();
        return toast(res.status === 503 ? "Off-site backup is not connected" : "The off-site copy failed", res.error || "Try again in a moment.", "warn");
      }
      dataToolsOffsiteAskedAt = Date.now();
      render();
      const last = dataToolsOffsite && dataToolsOffsite.last;
      toast("Off-site copy kept", `${last && last.lastKey ? last.lastKey : "The copy"} was sent and read back to check it.`, "ok");
    },
    "backup-offsite-restore-open": (key) => {
      if (get().role !== "admin") return toast("Administrators only", "Only an administrator can restore the off-site copy.", "warn");
      openModal({
        title: "Restore the latest off-site copy?",
        subtitle: String(key || "newest off-site copy"),
        wide: true,
        submitLabel: "Restore this copy",
        action: "backup-offsite-restore-submit",
        body: `<div class="note warn">${icon("shield")}The customers, jobs, invoices and books go back to the newest off-site copy. Everything saved since is replaced, and sign-ins are left alone.</div>`,
      });
    },
    "backup-offsite-restore-submit": async () => {
      const res = typeof backupOffsiteRestore === "function" ? await backupOffsiteRestore() : { ok: false, error: "The office did not answer." };
      if (!res.ok) return toast("Could not restore from off-site", res.error || "Try again in a moment.", "warn");
      closeModal();
      toast("Off-site copy restored", "The office is back to the newest off-site copy. Reloading the page…", "ok");
      setTimeout(() => window.location.reload(), 1200);
    },
    "backup-drill": async () => {
      if (get().role !== "admin") return toast("Administrators only", "Only an administrator can run a restore drill.", "warn");
      const res = typeof backupDrillRun === "function" ? await backupDrillRun() : { ok: false, error: "The office did not answer." };
      if (!res.ok) {
        if (res.drill) {
          dataToolsDrill = res.drill;
          render();
        }
        return toast("The restore drill failed", res.error || "Try again in a moment.", "warn");
      }
      const d = res.drill || {};
      const c = d.counts || {};
      dataToolsDrill = d;
      dataToolsDrillAskedAt = Date.now();
      render();
      openModal({
        title: d.passed ? "Restore drill passed" : "Restore drill failed",
        subtitle: "Live data was not changed",
        wide: true,
        action: "backup-close",
        submitLabel: "Close",
        hideCancel: true,
        body: `<div class="note ${d.passed ? "" : "bad"}">${icon("shield")}The office took a fresh backup (${esc(d.key || "")}) and rebuilt it into a test copy in memory. The live office record was not changed.</div>
          <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Check</th><th>Result</th></tr></thead><tbody>
            <tr><td>Time taken</td><td><b>${Number(d.ms) || 0} ms</b></td></tr>
            <tr><td>Backup tested</td><td class="mono small">${esc(d.key || "")}</td></tr>
            <tr><td>Copy holds the live record</td><td>${d.sourceMatches ? "Yes" : "No"}</td></tr>
            <tr><td>Rebuilt counts match</td><td>${d.countsMatch ? "Yes" : "No"}</td></tr>
            <tr><td>Customers</td><td>${Number(c.customers) || 0}</td></tr>
            <tr><td>Jobs</td><td>${Number(c.jobs) || 0}</td></tr>
            <tr><td>Invoices</td><td>${Number(c.invoices) || 0}</td></tr>
            <tr><td>Documents</td><td>${Number(c.documents) || 0}</td></tr>
            <tr><td>Staff</td><td>${Number(c.staff) || 0}</td></tr>
          </tbody></table></div>
          <div class="tiny dim mt10">The result is stored on the office record and written into the audit trail as ${d.passed ? "Restore drill passed" : "Restore drill failed"}.</div>`,
      });
      toast(d.passed ? "Restore drill passed" : "Restore drill failed", `Copy ${d.key || ""} came back in ${Number(d.ms) || 0} ms. Live data was not changed.`, d.passed ? "ok" : "warn");
    },
    "backup-list": async () => {
      const res = await fetch("/api/backups", { credentials: "same-origin" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) return toast("Could not open the backups", data.error || "Try again in a moment.", "warn");
      const rows = data.backups || [];
      const body = rows.length
        ? `<div class="small muted">Newest first. A copy is taken every hour and once a day.</div><div class="tbl-wrap mt10"><table class="tbl compact"><thead><tr><th>Copy</th><th>Size</th><th></th></tr></thead><tbody>${rows.map((row) => `<tr><td class="mono small">${esc(row.key)}</td><td class="small">${Math.max(1, Math.round((Number(row.size) || 0) / 1024))} KB</td><td class="right"><button class="btn ghost sm" data-action="backup-restore-open" data-id="${esc(row.key)}">Restore</button></td></tr>`).join("")}</tbody></table></div>`
        : `<div class="note">${icon("clock")}No copies yet. One is taken on the next save, or press Back up now.</div>`;
      openModal({ title: "Backups", subtitle: "Newest first", wide: true, body, action: "backup-close", submitLabel: "Close", hideCancel: true });
    },
    "backup-close": () => closeModal(),
    "backup-restore-open": (key) => {
      openModal({
        title: "Restore this copy?",
        subtitle: String(key || ""),
        wide: true,
        submitLabel: "Restore this copy",
        action: "backup-restore-submit",
        body: `<div class="note warn">${icon("shield")}The customers, jobs, invoices and books go back to the moment this copy was taken. Everything saved since is replaced, and sign-ins are left alone.</div><input type="hidden" id="backup-key" value="${esc(key)}">`,
      });
    },
    "backup-restore-submit": async () => {
      const key = val("backup-key");
      const res = await fetch("/api/backups/restore", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) return toast("Could not restore", data.error || "Try again in a moment.", "warn");
      closeModal();
      toast("Copy restored", "The office is back to that moment. Reloading the page\u2026", "ok");
      setTimeout(() => window.location.reload(), 1200);
    },
    "office-export": async () => {
      const s2 = get();
      if (!can("exports")) return toast("Export needs an administrator", "Ask an administrator to take the copy.", "warn");
      let named = `tiger-striped-office-${todayISO()}.zip`;
      let bytes = 0;
      try {
        const res = await fetch("/api/export/office.zip", { credentials: "same-origin", cache: "no-store" });
        if (res.status !== 200) {
          const why = await res.json().catch(() => ({}));
          return toast("The copy did not come down", why.error || `The office answered ${res.status}.`, "warn");
        }
        const drop = res.headers.get("content-disposition") || "";
        named = (drop.match(/filename="([^"]+)"/) || [])[1] || named;
        const blob = await res.blob();
        bytes = blob.size;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = named;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } catch (err) {
        return toast("The copy did not come down", "The office could not be reached. Try again when you are online.", "warn");
      }
      addAudit({ action: "Office exported", subject: "Whole office", outcome: `Everything in one zip (${named}, ${Math.max(1, Math.round(bytes / 1024))} KB)` });
      toast("The whole office is in one zip", "Customers, jobs, invoices, photos and the audit trail are inside.", "ok");
    },
    "office-export-json": async () => {
      const s2 = get();
      if (!can("exports")) return toast("Export needs an administrator", "Ask an administrator to take the copy.", "warn");
      let took = 0;
      try {
        const res = await fetch("/api/export/office", { credentials: "same-origin", cache: "no-store" });
        if (res.status !== 200) {
          const why = await res.json().catch(() => ({}));
          return toast("The copy did not come down", why.error || `The office answered ${res.status}.`, "warn");
        }
        const text = await res.text();
        const parsed = JSON.parse(text);
        took = Number(parsed?.counts?.customers || 0) + Number(parsed?.counts?.workOrders || 0) + Number(parsed?.counts?.invoices || 0);
        download(`tiger-striped-office-${todayISO()}.json`, text);
      } catch (err) {
        return toast("The copy did not come down", "The office could not be reached. Try again when you are online.", "warn");
      }
      addAudit({ action: "Office exported", subject: "Whole office", outcome: `${took} customer, job and invoice records in one file` });
      toast("A copy of the office is saved", `${took} customer, job and invoice records in one file`, "ok");
    },
    "customers-export": () => {
      const s2 = get();
      if (!can("exports")) return toast("Administrators only", "Customer exports can only be downloaded by an administrator.", "warn");
      const rows = s2.customers || [];
      if (!rows.length) return toast("Nothing to export", "There are no customers on file yet.", "info");
      download2(`tiger-striped-customers-${todayISO()}.csv`, customersCsv(rows));
      addAudit({ action: "Customer list exported", subject: `${rows.length} records`, outcome: "CSV download" });
      save();
      toast("Customers downloaded", `${rows.length} records as a CSV.`, "ok");
    }
  };

