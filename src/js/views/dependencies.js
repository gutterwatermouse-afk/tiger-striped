  // files/js/views/dependencies.js
  /* Software and patch watch: the direct libraries this build uses, how known
     holes are watched for, the written patch plan and the checks the owner
     recorded. It is a public page; an administrator records a check on the
     same screen. The same page downloads as plain text from
     /api/dependencies.txt. It reads no customer record. */
  var dependencyData = null;
  var dependencyRequested = false;
  var dependencyFailed = false;
  function loadDependencies(force) {
    if (force) {
      dependencyRequested = false;
      dependencyFailed = false;
    }
    if (dependencyData || dependencyRequested) return;
    if (typeof fetch !== "function") return;
    dependencyRequested = true;
    fetch("/api/dependencies", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          dependencyData = data;
          dependencyFailed = false;
        } else dependencyFailed = true;
      })
      .catch(() => { dependencyFailed = true; })
      .finally(() => { render(); });
  }
  function askDependencies() {
    if (!String(location.hash || "").startsWith("#/dependencies")) return;
    loadDependencies(false);
  }
  function dependencyCountsLine(check) {
    const c = check || {};
    return `Critical ${Number(c.critical) || 0} &middot; High ${Number(c.high) || 0} &middot; Moderate ${Number(c.moderate) || 0} &middot; Low ${Number(c.low) || 0}`;
  }
  function dependencyPage() {
    if (!dependencyData && !dependencyRequested) loadDependencies(false);
    const d = dependencyData;
    if (!d) {
      return {
        title: "Software and patch watch",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("file")}Software and patch watch</h1><div class="lede">The libraries this build uses, how known holes are watched for, the patch plan and the checks on record.</div></div></div>
        <div class="card mt18" id="dependencies-page">${dependencyFailed ? `<div class="note warn">${icon("alert")}The software and patch watch could not be read from the office. <button class="btn ghost sm ml10" data-action="dependencies-retry">Try again</button></div>` : `<div class="small muted">Reading the software and patch watch from the office…</div>`}</div>`,
      };
    }
    const libs = Array.isArray(d.libraries) ? d.libraries : [];
    const plan = Array.isArray(d.plan) ? d.plan : [];
    const methods = Array.isArray(d.methods) ? d.methods : [];
    const totals = d.totals && typeof d.totals === "object" ? d.totals : { total: 0, runtime: 0, tooling: 0 };
    const latest = d.latest && typeof d.latest === "object" ? d.latest : null;
    const status = d.latestStatus && typeof d.latestStatus === "object" ? d.latestStatus : { id: "due", label: "Not checked yet", tone: "muted" };
    const audit = d.lastAudit && typeof d.lastAudit === "object" ? d.lastAudit : null;
    const toneOf = { due: "muted", ok: "ok", watch: "warn", action: "bad" };
    const isAdmin = get().role === "admin";
    const row = (lib) => `<div class="setup-row" data-library="${esc(lib.id)}">
      <div>
        <div class="flex gap8 wrap" style="align-items:center"><b>${esc(lib.name)} ${esc(lib.version)}</b>${badge(lib.scope === "runtime" ? "Runtime package" : "Build and test tool", lib.scope === "runtime" ? "tiger" : "muted")}<span class="tiny dim">${esc(lib.license)}</span></div>
        <div class="small muted mt6">${esc(lib.purpose)}</div>
        <div class="tiny dim mt6"><b>Where it runs:</b> ${esc(lib.shipped)}</div>
      </div>
    </div>`;
    const planRow = (p) => `<div class="setup-row" data-plan="${esc(p.severity)}">
      <div>
        <div class="flex gap8 wrap" style="align-items:center"><b>${esc(p.label)}</b></div>
        <div class="tiny dim mt6"><b>Runtime package:</b> ${esc(p.runtime)}</div>
        <div class="tiny dim mt6"><b>Build and test tool:</b> ${esc(p.tooling)}</div>
      </div>
    </div>`;
    const auditCard = audit ? `<div class="card mt18" id="dependency-build-audit">
      <div class="card-head"><h3>${icon("shield")}Audit at build ${esc(d.build || "")}</h3>${badge("npm audit", "muted")}</div>
      <p class="small muted">${esc(audit.scope || "Audit run while this build was made")} on ${esc(audit.at || "")}.</p>
      <div class="grid g2 mt10">
        <div><b class="small">Runtime packages</b><div class="small muted mt6">${Number(audit.runtime?.total) || 0} findings &middot; Critical ${Number(audit.runtime?.critical) || 0} &middot; High ${Number(audit.runtime?.high) || 0} &middot; Moderate ${Number(audit.runtime?.moderate) || 0} &middot; Low ${Number(audit.runtime?.low) || 0}</div></div>
        <div><b class="small">Build and test tools</b><div class="small muted mt6">${Number(audit.tooling?.total) || 0} findings &middot; Critical ${Number(audit.tooling?.critical) || 0} &middot; High ${Number(audit.tooling?.high) || 0} &middot; Moderate ${Number(audit.tooling?.moderate) || 0} &middot; Low ${Number(audit.tooling?.low) || 0}</div></div>
      </div>
      ${audit.note ? `<div class="note mt12">${icon("alert")} ${esc(audit.note)}</div>` : ""}
    </div>` : "";
    const latestCard = `<div class="card mt18" id="dependency-latest">
      <div class="card-head"><h3>${icon("check")}Latest recorded check</h3>${badge(status.label || "Not checked yet", toneOf[status.id] || "muted")}</div>
      ${latest ? `<div class="small muted">${esc(latest.at ? fmtDate(latest.at) : "")} by ${esc(latest.by || "Office")} &middot; ${dependencyCountsLine(latest)}</div>${latest.note ? `<div class="small muted mt6">${esc(latest.note)}</div>` : ""}<div class="tiny dim mt8">${Number(d.summary?.checks) || 0} recorded check${Number(d.summary?.checks) === 1 ? "" : "s"} on file.</div>` : `<div class="small muted">Not recorded yet. An administrator runs <b>node scripts/dependency-watch.mjs</b> (or lets the weekly GitHub workflow run it), then records the open counts here.</div>`}
    </div>`;
    const checkCard = isAdmin ? `<div class="card mb18" id="dependency-check-card">
      <div class="card-head"><h3>${icon("shield")}Record a check</h3>${badge("Administrator", "muted")}</div>
      <p class="small muted">Run the dependency watch, then record the open finding counts from that run. Each record writes an audit line and shows on the public page.</p>
      <div class="grid g4 mt12" style="align-items:end">
        <label class="field" for="dep-critical"><span>Open critical</span><input id="dep-critical" class="input" type="number" min="0" max="999" step="1" value="${latest ? Number(latest.critical) || 0 : 0}" /></label>
        <label class="field" for="dep-high"><span>Open high</span><input id="dep-high" class="input" type="number" min="0" max="999" step="1" value="${latest ? Number(latest.high) || 0 : 0}" /></label>
        <label class="field" for="dep-moderate"><span>Open moderate</span><input id="dep-moderate" class="input" type="number" min="0" max="999" step="1" value="${latest ? Number(latest.moderate) || 0 : 0}" /></label>
        <label class="field" for="dep-low"><span>Open low</span><input id="dep-low" class="input" type="number" min="0" max="999" step="1" value="${latest ? Number(latest.low) || 0 : 0}" /></label>
      </div>
      <label class="field mt10" for="dep-note"><span>Short note (optional, 240 characters)</span>
        <input id="dep-note" class="input" type="text" maxlength="240" placeholder="For example: 0 runtime findings; 5 high are in build tools only" />
      </label>
      <div class="btn-row mt12"><button class="btn primary" type="button" data-action="dependency-check-save">${icon("check")}Save check</button></div>
      <div class="tiny dim mt8">Any open critical or high finding marks the page Action needed; moderate or low on its own marks it Watch. No known holes marks it No known holes.</div>
    </div>` : "";
    return {
      title: "Software and patch watch",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="dependencies-page">
        <div><h1>${icon("file")}Software and patch watch</h1><div class="lede">The libraries this build uses, how known holes are watched for, the patch plan and the checks on record.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/dependencies.txt" download id="dependencies-download">${icon("download")}Download the watch page</a>
          <button class="btn ghost" type="button" data-action="dependencies-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/trust">${icon("shield")}Trust page</a>
        </div>
      </div>

      <div class="note mt18" id="dependencies-note">${icon("shield")} <b>The libraries in this build, and how holes are watched for.</b> Every direct library and version is listed, with a written patch plan and a weekly automated check. Not checked yet means no owner check is on file. Version ${esc(d.version || "1")}, last updated ${esc(d.updated || "")}.</div>

      <div class="grid g4 mt18" id="dependencies-summary">
        ${stat({ k: "Direct libraries", v: String(libs.length), s: "Named in package.json" })}
        ${stat({ k: "Packages on file", v: String(Number(totals.total) || 0), s: `${Number(totals.runtime) || 0} runtime, ${Number(totals.tooling) || 0} tooling` })}
        ${stat({ k: "Runtime findings", v: String(Number(audit?.runtime?.total) || 0), s: `At build ${d.build || ""}` })}
        ${stat({ k: "Latest check", v: String(status.label || "Not checked yet"), s: latest ? String(latest.at || "").slice(0, 10) : "No owner check on file" })}
      </div>

      ${checkCard}
      ${latestCard}

      <div class="card mt18" id="dependencies-list">
        <div class="card-head"><h3>${icon("file")}Direct libraries</h3>${badge(`${libs.length} libraries`, "muted")}</div>
        <div class="setup-list">
          ${libs.map(row).join("")}
        </div>
      </div>

      <div class="card mt18" id="dependencies-plan">
        <div class="card-head"><h3>${icon("shield")}Patch plan</h3>${badge("Written rule", "muted")}</div>
        <div class="setup-list">
          ${plan.map(planRow).join("")}
        </div>
      </div>

      ${auditCard}

      <div class="card mt18" id="dependencies-methods">
        <div class="card-head"><h3>${icon("cloud")}How holes are watched for</h3></div>
        <ul class="small muted" style="padding-left:18px;display:grid;gap:6px;line-height:1.5">${methods.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Where this page points</h3></div>
        <div class="small muted">The Security page lists the safeguards in this build and names the gaps. The Trust page answers the six buyer questions. The Vendor list names every outside service that touches company data.${isAdmin ? "" : " Only an administrator can record a dependency check."}</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Security questionnaire</a><a class="btn ghost" href="#/change-log">${icon("file")}Change log</a><a class="btn ghost" href="/api/dependencies.txt" download>${icon("download")}Download the page (text)</a></div>
      </div>`,
    };
  }
  var handlersDependencies = {
    "dependencies-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "dependencies-retry": () => {
      dependencyData = null;
      dependencyRequested = false;
      dependencyFailed = false;
      loadDependencies(true);
      render();
    },
    "dependency-check-save": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can record a dependency check.", "warn");
      const pick = (id) => {
        const el = document.getElementById(id);
        return el && "value" in el ? String(el.value || "").trim() : "";
      };
      const counts = { critical: pick("dep-critical"), high: pick("dep-high"), moderate: pick("dep-moderate"), low: pick("dep-low") };
      const note = pick("dep-note").slice(0, 240);
      if (typeof dependencyCheckSave !== "function") return toast("Offline", "The office could not be reached to save the check.", "warn");
      const res = await dependencyCheckSave(counts, note);
      if (!res || !res.ok) return toast("Check not saved", (res && res.error) || "The office did not accept the check.", "warn");
      if (dependencyData && res.latestStatus) {
        dependencyData = {
          ...dependencyData,
          latest: res.latest || dependencyData.latest,
          latestStatus: res.latestStatus,
          summary: res.summary || dependencyData.summary,
          checks: Array.isArray(res.checks) ? res.checks : dependencyData.checks,
        };
      }
      render();
      toast("Dependency check saved", `The watch page is now marked ${res.latestStatus?.label || "checked"}.`, "ok");
    },
  };
