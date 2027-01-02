  // files/js/views/gdpr.js
  /* GDPR and PIPEDA pack (E12): one public page with the privacy notice, the
     breach plan, the records of processing, data rights, the honest gaps and
     the owner's yearly review sign-off, plus a plain-text download. It is
     read-only except for an administrator signing the year. It reads no
     customer record. */
  var gdprData = null;
  var gdprRequested = false;
  var gdprFailed = false;
  var gdprSignDraft = { year: "", signedBy: "", lawyerNote: "", confirmed: false };
  var rememberGdprSignField = (el) => {
    if (!el || !el.id) return;
    if (el.id === "gdpr-sign-year") gdprSignDraft.year = String(el.value || "");
    else if (el.id === "gdpr-sign-name") gdprSignDraft.signedBy = String(el.value || "");
    else if (el.id === "gdpr-sign-note") gdprSignDraft.lawyerNote = String(el.value || "");
    else if (el.id === "gdpr-sign-confirm") gdprSignDraft.confirmed = Boolean(el.checked);
  };
  if (typeof document !== "undefined") {
    document.addEventListener("input", (ev) => rememberGdprSignField(ev.target));
    document.addEventListener("change", (ev) => rememberGdprSignField(ev.target));
  }
  function loadGdpr(force) {
    if (force) {
      gdprRequested = false;
      gdprFailed = false;
    }
    if (gdprData || gdprRequested) return;
    if (typeof fetch !== "function") return;
    gdprRequested = true;
    fetch("/api/gdpr", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          gdprData = data;
          gdprFailed = false;
        } else gdprFailed = true;
      })
      .catch(() => { gdprFailed = true; })
      .finally(() => { render(); });
  }
  function askGdpr() {
    if (!String(location.hash || "").startsWith("#/gdpr")) return;
    loadGdpr(false);
  }
  function gdprPage() {
    if (!gdprData && !gdprRequested) loadGdpr(false);
    const d = gdprData;
    if (!d) {
      return {
        title: "GDPR and PIPEDA pack",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("file")}GDPR and PIPEDA pack</h1><div class="lede">The privacy notice, breach plan and records of processing, written once from the facts this build holds.</div></div></div>
        <div class="card mt18" id="gdpr-page">${gdprFailed ? `<div class="note warn">${icon("alert")}The pack could not be read from the office. <button class="btn ghost sm ml10" data-action="gdpr-retry">Try again</button></div>` : `<div class="small muted">Reading the GDPR and PIPEDA pack from the office…</div>`}</div>`,
      };
    }
    const notice = Array.isArray(d.notice) ? d.notice : [];
    const rights = Array.isArray(d.rights) ? d.rights : [];
    const breach = Array.isArray(d.breach) ? d.breach : [];
    const records = Array.isArray(d.records) ? d.records : [];
    const gaps = Array.isArray(d.gaps) ? d.gaps : [];
    const evidence = Array.isArray(d.evidence) ? d.evidence : [];
    const faq = Array.isArray(d.faq) ? d.faq : [];
    const attestations = Array.isArray(d.attestations) ? d.attestations : [];
    const current = d.current && typeof d.current === "object" ? d.current : null;
    const status = d.status && typeof d.status === "object" ? d.status : { label: "Not signed yet", tone: "warn" };
    const currentYear = Number(d.currentYear) || new Date().getFullYear();
    const isAdmin = get().role === "admin";
    const noticeRow = (one) => `<div class="setup-row" data-notice="${esc(one.id || "")}">
      <div>
        <div class="small"><b>${esc(one.title || "")}</b></div>
        <div class="small muted mt6">${esc(one.body || "")}</div>
      </div>
    </div>`;
    const breachRow = (one) => `<div class="setup-row" data-breach-step="${esc(one.id || "")}">
      <div>
        <div class="flex gap8 wrap" style="align-items:center"><b>${esc(one.step || "")}</b>${badge(one.when || "", "muted")}</div>
        <div class="tiny dim mt4">${esc(one.who || "")}</div>
        <div class="small muted mt6">${esc(one.what || "")}</div>
      </div>
    </div>`;
    const recordRow = (one) => `<div class="setup-row" data-processing="${esc(one.id || "")}">
      <div>
        <div class="small"><b>${esc(one.activity || "")}</b></div>
        <div class="small muted mt6">${esc(one.data || "")}</div>
        <div class="tiny dim mt4">Why: ${esc(one.purpose || "")} &middot; Basis: ${esc(one.basis || "")} &middot; Kept: ${esc(one.kept || "")} &middot; Who: ${esc(one.who || "")}</div>
      </div>
    </div>`;
    const rightRow = (one) => `<div class="setup-row" data-right="${esc(one.id || "")}">
      <div>
        <div class="small"><b>${esc(one.right || "")}</b></div>
        <div class="small muted mt6">${esc(one.how || "")}</div>
      </div>
    </div>`;
    const signedLine = (one) => `<div class="small" data-gdpr-signed="${Number(one.year) || 0}">
      <b>${Number(one.year) || 0}:</b> signed by <b>${esc(one.signedBy || "")}</b> on ${esc(fmtDate(one.at) || one.at || "")}${one.byEmail ? ` &middot; ${esc(one.byEmail)}` : ""}.
      <div class="tiny dim mt4">Lawyer note: ${one.lawyerNote ? esc(one.lawyerNote) : "none recorded"}.</div>
    </div>`;
    const oldSigned = attestations.filter((one) => Number(one.year) !== currentYear);
    const signCard = isAdmin ? `<div class="card mt18" id="gdpr-sign-card">
      <div class="card-head"><h3>${icon("lock")}Sign the yearly review of this pack</h3>${badge(current ? "Reviewed for " + currentYear : "Not signed for " + currentYear, current ? "ok" : "warn")}</div>
      <p class="small muted">Signing says you have read this pack and it is true today. Your typed name, the signed-in account, your role and the office time are kept on the public page and written into the audit trail. One sign-off is kept for each year; signing the same year again replaces it. Record the lawyer's name or the date of their note when one applies; leave it blank and the page says none is recorded.</p>
      <div class="grid g3 mt10">
        <label class="field" for="gdpr-sign-year"><span>Year</span><input id="gdpr-sign-year" class="input" type="number" min="2024" max="2100" step="1" value="${esc(gdprSignDraft.year || String(currentYear))}" /></label>
        <label class="field" for="gdpr-sign-name"><span>Type your name to sign</span><input id="gdpr-sign-name" class="input" type="text" maxlength="120" placeholder="Your full name" value="${esc(gdprSignDraft.signedBy || "")}" /></label>
        <label class="field" for="gdpr-sign-note"><span>Lawyer or review note (optional)</span><input id="gdpr-sign-note" class="input" type="text" maxlength="200" placeholder="For example: reviewed by J. Smith Law, 2027-01-10" value="${esc(gdprSignDraft.lawyerNote || "")}" /></label>
      </div>
      <label class="checkline mt10"><input type="checkbox" id="gdpr-sign-confirm"${gdprSignDraft.confirmed ? " checked" : ""}> I have read this GDPR and PIPEDA pack and it is true today.</label>
      <div class="btn-row mt12"><button class="btn primary" type="button" data-action="gdpr-sign-save">${icon("check")}Sign the review</button></div>
      <div class="tiny dim mt8">Only a signed-in administrator can sign. The signature is a typed name kept with your account, not a legal certificate or a lawyer's opinion.</div>
    </div>` : "";
    const attestationBody = current
      ? signedLine(current) + (oldSigned.length ? `<div class="tiny dim mt10">Earlier years:</div><div class="mt6" style="display:grid;gap:8px">${oldSigned.map(signedLine).join("")}</div>` : "")
      : `<div class="small muted">No sign-off is recorded for ${currentYear} yet.${oldSigned.length ? " Earlier years are listed below." : ""}</div>${oldSigned.length ? `<div class="mt10" style="display:grid;gap:8px">${oldSigned.map(signedLine).join("")}</div>` : ""}`;
    return {
      title: "GDPR and PIPEDA pack",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="gdpr-page">
        <div><h1>${icon("file")}GDPR and PIPEDA pack</h1><div class="lede">The privacy notice, the breach plan and the records of processing, written once from the facts this build holds, with the gaps named.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/gdpr.txt" download id="gdpr-download">${icon("download")}Download the pack</a>
          <button class="btn ghost" type="button" data-action="gdpr-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/privacy">${icon("shield")}Privacy &amp; account</a>
        </div>
      </div>

      <div class="note mt18" id="gdpr-note">${icon("file")} <b>${esc(d.statusLabel || "Draft for a lawyer's read")}.</b> ${esc(d.shortAnswer || "")} Version ${esc(d.version || "1")}, last updated ${esc(d.updated || "")}.</div>

      <div class="grid g4 mt18" id="gdpr-summary">
        ${stat({ k: "Status", v: "Draft", s: "For a lawyer's read; not legal advice" })}
        ${stat({ k: "Privacy notice", v: String(notice.length), s: "Sections in plain words" })}
        ${stat({ k: "Records of processing", v: String(records.length), s: "What is kept, why and for how long" })}
        ${stat({ k: "Yearly review", v: String(status.label || "Not signed yet"), s: "Owner signs the pack once a year", tone: current ? "accent" : "warn" })}
      </div>

      <div class="card mt18" id="gdpr-attestations">
        <div class="card-head"><h3>${icon("check")}Yearly owner review</h3>${badge(String(status.label || "Not signed yet"), status.tone || "muted")}</div>
        ${attestationBody}
        <div class="tiny dim mt8">${Number(d.summary?.years) || attestations.length} signed year${(Number(d.summary?.years) || attestations.length) === 1 ? "" : "s"} on file. A new signature is written to the audit trail as <b>GDPR and PIPEDA pack signed</b>.</div>
      </div>

      ${signCard}

      <div class="card mt18" id="gdpr-notice">
        <div class="card-head"><h3>${icon("shield")}Privacy notice</h3>${badge(notice.length + " sections", "muted")}</div>
        <div class="setup-list">${notice.map(noticeRow).join("")}</div>
      </div>

      <div class="card mt18" id="gdpr-breach">
        <div class="card-head"><h3>${icon("alert")}Breach plan</h3>${badge(breach.length + " steps", "muted")}</div>
        <p class="small muted">What the office does when personal data may have leaked: contain it, write it down, assess the risk, then tell the people and the regulator where the law requires it.</p>
        <div class="setup-list">${breach.map(breachRow).join("")}</div>
      </div>

      <div class="card mt18" id="gdpr-records">
        <div class="card-head"><h3>${icon("file")}Records of processing</h3>${badge(records.length + " records", "muted")}</div>
        <p class="small muted">Each kind of record the app keeps, what it holds, why, the lawful basis, how long it is kept and who can see it.</p>
        <div class="setup-list">${records.map(recordRow).join("")}</div>
      </div>

      <div class="card mt18" id="gdpr-rights">
        <div class="card-head"><h3>${icon("user")}Data rights and how to use them</h3>${badge(rights.length + " rights", "muted")}</div>
        <div class="setup-list">${rights.map(rightRow).join("")}</div>
      </div>

      <div class="card mt18" id="gdpr-gaps">
        <div class="card-head"><h3>${icon("alert")}What this office does not have yet</h3>${badge("Read this part", "warn")}</div>
        <ul class="small muted" style="padding-left:18px;display:grid;gap:6px;line-height:1.5">${gaps.map((gap) => `<li>${esc(gap)}</li>`).join("")}</ul>
      </div>

      <div class="card mt18" id="gdpr-evidence">
        <div class="card-head"><h3>${icon("file")}Evidence to attach</h3></div>
        <div class="btn-row">${evidence.map((one) => `<a class="btn ghost sm" href="${esc(one.href || "#")}"${String(one.href || "").startsWith("/") ? " download" : ""}>${icon("file")}${esc(one.label || "")}</a>`).join("")}</div>
      </div>

      <div class="card mt18" id="gdpr-faq">
        <div class="card-head"><h3>${icon("file")}Questions a buyer will ask</h3></div>
        <div class="setup-list">${faq.map((one) => `<div class="setup-row"><div><div class="small"><b>${esc(one.question || "")}</b></div><div class="small muted mt6">${esc(one.answer || "")}</div></div></div>`).join("")}</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Where this page points</h3></div>
        <div class="small muted">The Data agreement is a plain-English draft for a customer's lawyer. The Vendor list names every outside service that can touch company data. The Data location note says where the data sits and what is still to decide.${isAdmin ? "" : " Only an administrator can sign the yearly review."}</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/dpa">${icon("file")}Data agreement</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/location">${icon("cloud")}Data location note</a><a class="btn ghost" href="#/privacy">${icon("shield")}Privacy &amp; account</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/change-log">${icon("file")}Change log</a><a class="btn ghost" href="/api/gdpr.txt" download>${icon("download")}Download the pack (text)</a></div>
      </div>`,
    };
  }
  var handlersGdpr = {
    "gdpr-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "gdpr-retry": () => {
      gdprData = null;
      gdprRequested = false;
      gdprFailed = false;
      loadGdpr(true);
      render();
    },
    "gdpr-sign-save": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can sign the GDPR and PIPEDA pack.", "warn");
      const pick = (id, key) => {
        const el = document.getElementById(id);
        const live = el && "value" in el ? String(el.value || "").trim() : "";
        return live || String(gdprSignDraft[key] || "").trim();
      };
      const year = Number(pick("gdpr-sign-year", "year") || (gdprData && gdprData.currentYear) || new Date().getFullYear());
      const signedBy = pick("gdpr-sign-name", "signedBy").slice(0, 120);
      const lawyerNote = pick("gdpr-sign-note", "lawyerNote").slice(0, 200);
      const confirmEl = document.getElementById("gdpr-sign-confirm");
      const confirmed = Boolean(gdprSignDraft.confirmed || (confirmEl && confirmEl.checked));
      if (!Number.isInteger(year) || year < 2024 || year > 2100) return toast("Review not saved", "Enter the year as a whole number from 2024 to 2100.", "warn");
      if (signedBy.length < 2) return toast("Review not saved", "Type your name to sign the GDPR and PIPEDA pack.", "warn");
      if (!confirmed) return toast("Review not saved", "Tick the box to confirm you have read the pack and it is true today.", "warn");
      if (typeof gdprSignSave !== "function") return toast("Offline", "The office could not be reached to save the review.", "warn");
      const res = await gdprSignSave(year, signedBy, lawyerNote, confirmed);
      if (!res || !res.ok) return toast("Review not saved", (res && res.error) || "The office did not accept the review.", "warn");
      gdprSignDraft = { year: "", signedBy: "", lawyerNote: "", confirmed: false };
      if (gdprData) {
        gdprData = {
          ...gdprData,
          ...res,
          ok: true,
        };
      }
      render();
      toast("GDPR and PIPEDA pack signed", `Year ${year} is signed by ${signedBy} and written into the audit trail.`, "ok");
    },
  };
