  // files/js/views/vendors.js
  /* The vendor list: every outside service that can touch company data in this
     build, what it holds, when it is used and the last review the owner
     recorded. It is a public page; an administrator records a review on the
     same screen. The same list downloads as plain text from /api/vendors.txt. */
  var vendorData = null;
  var vendorRequested = false;
  var vendorFailed = false;
  var vendorSavedId = "";
  function loadVendors(force) {
    if (force) {
      vendorRequested = false;
      vendorFailed = false;
    }
    if (vendorData || vendorRequested) return;
    if (typeof fetch !== "function") return;
    vendorRequested = true;
    fetch("/api/vendors", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          vendorData = data;
          vendorFailed = false;
        } else vendorFailed = true;
      })
      .catch(() => { vendorFailed = true; })
      .finally(() => { render(); });
  }
  function askVendors() {
    if (!String(location.hash || "").startsWith("#/vendors")) return;
    loadVendors(false);
  }
  function vendorPage() {
    if (!vendorData && !vendorRequested) loadVendors(false);
    const d = vendorData;
    if (!d) {
      return {
        title: "Vendor list",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("file")}Vendor list</h1><div class="lede">Every outside service that can touch company data, what it holds and when it was last checked.</div></div></div>
        <div class="card mt18" id="vendors-page">${vendorFailed ? `<div class="note warn">${icon("alert")}The vendor list could not be read from the office. <button class="btn ghost sm ml10" data-action="vendors-retry">Try again</button></div>` : `<div class="small muted">Reading the vendor list from the office…</div>`}</div>`,
      };
    }
    const vendors = Array.isArray(d.vendors) ? d.vendors : [];
    const summary = d.summary && typeof d.summary === "object" ? d.summary : { total: vendors.length, checked: 0, due: vendors.length, action: 0, watch: 0, ok: 0 };
    const statuses = Array.isArray(d.statuses) ? d.statuses : [];
    const isAdmin = get().role === "admin";
    const toneOf = { due: "muted", ok: "ok", watch: "warn", action: "bad" };
    const dueTone = toneOf.due;
    const row = (v) => `<div class="setup-row" data-vendor="${esc(v.id)}">
      <div>
        <div class="flex gap8 wrap" style="align-items:center"><b>${esc(v.name)}</b>${badge(v.statusLabel || "Not checked yet", toneOf[v.status] || dueTone)}</div>
        <div class="small muted mt6">${esc(v.purpose)}</div>
        <div class="tiny dim mt6"><b>Data it touches:</b> ${esc(v.data)}</div>
        <div class="tiny dim"><b>When used:</b> ${esc(v.when)}</div>
        <div class="tiny dim mt6" data-vendor-checked>${v.reviewedAt ? `<b>Last checked:</b> ${esc(fmtDate(v.reviewedAt))}${v.reviewedBy ? ` by ${esc(v.reviewedBy)}` : ""}` : `<b>Last checked:</b> Not checked yet`}${v.note ? ` · ${esc(v.note)}` : ""}</div>
      </div>
    </div>`;
    const reviewCard = isAdmin ? `<div class="card mb18" id="vendor-review-card">
      <div class="card-head"><h3>${icon("shield")}Record a review</h3>${badge("Administrator", "muted")}</div>
      <p class="small muted">Check the service, then record what you found. The date, your name and the status show on the public list. Each review writes an audit line.</p>
      <div class="grid g3 mt12" style="align-items:end">
        <label class="field" for="vendor-review-id"><span>Service</span>
          <select id="vendor-review-id" class="input">${vendors.map((v) => `<option value="${esc(v.id)}" ${vendorSavedId === v.id ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select>
        </label>
        <label class="field" for="vendor-review-status"><span>What the check found</span>
          <select id="vendor-review-status" class="input">${statuses.map((s) => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join("")}</select>
        </label>
        <div class="btn-row" style="margin:0"><button class="btn primary" type="button" data-action="vendor-review-save">${icon("check")}Save review</button></div>
      </div>
      <label class="field mt10" for="vendor-review-note"><span>Short note (optional, 240 characters)</span>
        <input id="vendor-review-note" class="input" type="text" maxlength="240" placeholder="For example: pricing and data list unchanged" />
      </label>
      <div class="tiny dim mt8">Choose No change, Watch or Action needed. Not checked yet is shown until the first review is on file.</div>
    </div>` : "";
    return {
      title: "Vendor list",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="vendors-page">
        <div><h1>${icon("file")}Vendor list</h1><div class="lede">Every outside service that can touch company data, what it holds and when it was last checked.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/vendors.txt" download id="vendors-download">${icon("download")}Download the list</a>
          <button class="btn ghost" type="button" data-action="vendors-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/dpa">${icon("file")}Data agreement</a>
        </div>
      </div>

      <div class="note mt18" id="vendors-note">${icon("shield")} <b>Every outside service in this build.</b> This list matches the subprocessor list in the draft data agreement. A review says who checked the service, when, and what it found. "Not checked yet" means no review is on file. Version ${esc(d.version || "1")}, last updated ${esc(d.updated || "")}.</div>

      <div class="grid g4 mt18" id="vendors-summary">
        ${stat({ k: "Services listed", v: String(summary.total || 0), s: "In this build" })}
        ${stat({ k: "Checked", v: String(summary.checked || 0), s: "Review on file" })}
        ${stat({ k: "Not checked yet", v: String(summary.due || 0), s: "Waiting for a review" })}
        ${stat({ k: "Action needed", v: String(summary.action || 0), s: `${summary.watch || 0} on watch` })}
      </div>

      ${reviewCard}

      <div class="card mt18" id="vendors-list">
        <div class="card-head"><h3>${icon("file")}Outside services</h3>${badge(`${vendors.length} services`, "muted")}</div>
        <div class="setup-list">
          ${vendors.map(row).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}What this list points to</h3></div>
        <div class="small muted">The Data agreement page holds the full draft and subprocessor list. The Security page lists the safeguards in this build and states plainly what is not held yet.${isAdmin ? "" : " Only an administrator can record a review."}</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Security questionnaire</a><a class="btn ghost" href="#/dpa">${icon("file")}Data agreement</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/change-log">${icon("file")}Change log</a><a class="btn ghost" href="/api/vendors.txt" download>${icon("download")}Download the list (text)</a></div>
      </div>`,
    };
  }
  var handlersVendors = {
    "vendors-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "vendors-retry": () => {
      vendorData = null;
      vendorRequested = false;
      vendorFailed = false;
      loadVendors(true);
      render();
    },
    "vendor-review-save": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can record a vendor review.", "warn");
      const pick = (id) => {
        const el = document.getElementById(id);
        return el && "value" in el ? String(el.value || "") : "";
      };
      const id = pick("vendor-review-id");
      const status = pick("vendor-review-status");
      const note = pick("vendor-review-note").slice(0, 240);
      if (typeof vendorReviewSave !== "function") return toast("Offline", "The office could not be reached to save the review.", "warn");
      const res = await vendorReviewSave(id, status, note);
      if (!res || !res.ok) return toast("Review not saved", (res && res.error) || "The office did not accept the review.", "warn");
      vendorSavedId = id;
      if (vendorData && Array.isArray(res.vendors)) {
        vendorData = {
          ...vendorData,
          vendors: res.vendors,
          summary: res.summary || vendorData.summary,
          statuses: res.statuses || vendorData.statuses,
          allStatuses: res.allStatuses || vendorData.allStatuses,
        };
      }
      const savedVendor = (res.vendors || []).find((one) => one.id === id);
      render();
      toast("Vendor review saved", `${savedVendor ? savedVendor.name : "The service"} is now marked ${savedVendor ? savedVendor.statusLabel : "reviewed"}.`, "ok");
    },
  };
