  // files/js/views/pci.js
  /* PCI answer (SAQ A): one public page with the short answer, scope, the
     twelve requirements answered one by one, the honest gaps, the owner's
     yearly sign-off and a plain-text download. It is read-only except for an
     administrator signing the year. It reads no customer record. */
  var pciData = null;
  var pciRequested = false;
  var pciFailed = false;
  var pciSignDraft = { year: "", signedBy: "", letterRef: "", confirmed: false };
  var rememberPciSignField = (el) => {
    if (!el || !el.id) return;
    if (el.id === "pci-sign-year") pciSignDraft.year = String(el.value || "");
    else if (el.id === "pci-sign-name") pciSignDraft.signedBy = String(el.value || "");
    else if (el.id === "pci-sign-letter") pciSignDraft.letterRef = String(el.value || "");
    else if (el.id === "pci-sign-confirm") pciSignDraft.confirmed = Boolean(el.checked);
  };
  if (typeof document !== "undefined") {
    document.addEventListener("input", (ev) => rememberPciSignField(ev.target));
    document.addEventListener("change", (ev) => rememberPciSignField(ev.target));
  }
  function loadPci(force) {
    if (force) {
      pciRequested = false;
      pciFailed = false;
    }
    if (pciData || pciRequested) return;
    if (typeof fetch !== "function") return;
    pciRequested = true;
    fetch("/api/pci", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          pciData = data;
          pciFailed = false;
        } else pciFailed = true;
      })
      .catch(() => { pciFailed = true; })
      .finally(() => { render(); });
  }
  function askPci() {
    if (!String(location.hash || "").startsWith("#/pci")) return;
    loadPci(false);
  }
  function pciPage() {
    if (!pciData && !pciRequested) loadPci(false);
    const d = pciData;
    if (!d) {
      return {
        title: "PCI answer (SAQ A)",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("card")}PCI answer (SAQ A)</h1><div class="lede">The card-payment questions a buyer asks, answered once from the facts this build holds.</div></div></div>
        <div class="card mt18" id="pci-page">${pciFailed ? `<div class="note warn">${icon("alert")}The PCI answer could not be read from the office. <button class="btn ghost sm ml10" data-action="pci-retry">Try again</button></div>` : `<div class="small muted">Reading the PCI answer from the office…</div>`}</div>`,
      };
    }
    const reqs = Array.isArray(d.requirements) ? d.requirements : [];
    const scope = Array.isArray(d.scope) ? d.scope : [];
    const gaps = Array.isArray(d.gaps) ? d.gaps : [];
    const evidence = Array.isArray(d.evidence) ? d.evidence : [];
    const faq = Array.isArray(d.faq) ? d.faq : [];
    const attestations = Array.isArray(d.attestations) ? d.attestations : [];
    const current = d.current && typeof d.current === "object" ? d.current : null;
    const status = d.status && typeof d.status === "object" ? d.status : { label: "Not signed yet", tone: "warn" };
    const currentYear = Number(d.currentYear) || new Date().getFullYear();
    const isAdmin = get().role === "admin";
    const scopeRow = (row) => `<div class="setup-row" data-scope="${esc(row.id || "")}">
      <div>
        <div class="small"><b>${esc(row.question || "")}</b></div>
        <div class="small muted mt6">${esc(row.answer || "")}</div>
      </div>
    </div>`;
    const reqRow = (req) => `<div class="setup-row" data-requirement="${Number(req.num) || 0}">
      <div>
        <div class="flex gap8 wrap" style="align-items:center"><b>${Number(req.num) || 0}. ${esc(req.title || "")}</b>${badge(req.status || "", req.tone || "muted")}</div>
        <div class="small muted mt6">${esc(req.answer || "")}</div>
      </div>
    </div>`;
    const signedLine = (one) => `<div class="small" data-pci-signed="${Number(one.year) || 0}">
      <b>${Number(one.year) || 0}:</b> signed by <b>${esc(one.signedBy || "")}</b> on ${esc(fmtDate(one.at) || one.at || "")}${one.byEmail ? ` &middot; ${esc(one.byEmail)}` : ""}.
      <div class="tiny dim mt4">Stripe letter or note: ${one.letterRef ? esc(one.letterRef) : "none recorded"}.</div>
    </div>`;
    const oldSigned = attestations.filter((one) => Number(one.year) !== currentYear);
    const signCard = isAdmin ? `<div class="card mt18" id="pci-sign-card">
      <div class="card-head"><h3>${icon("lock")}Sign the yearly PCI answer</h3>${badge(current ? "Signed for " + currentYear : "Not signed for " + currentYear, current ? "ok" : "warn")}</div>
      <p class="small muted">Signing says you have read this answer and it is true today. Your typed name, the signed-in account, your role and the office time are kept on the public page and written into the audit trail. One sign-off is kept for each year; signing the same year again replaces it. The Stripe letter or its date can be recorded in the note when one applies; leave it blank and the page says none is recorded.</p>
      <div class="grid g3 mt10">
        <label class="field" for="pci-sign-year"><span>Year</span><input id="pci-sign-year" class="input" type="number" min="2024" max="2100" step="1" value="${esc(pciSignDraft.year || String(currentYear))}" /></label>
        <label class="field" for="pci-sign-name"><span>Type your name to sign</span><input id="pci-sign-name" class="input" type="text" maxlength="120" placeholder="Your full name" value="${esc(pciSignDraft.signedBy || "")}" /></label>
        <label class="field" for="pci-sign-letter"><span>Stripe letter date or reference (optional)</span><input id="pci-sign-letter" class="input" type="text" maxlength="200" placeholder="For example: Stripe AOC dated 2026-12-15" value="${esc(pciSignDraft.letterRef || "")}" /></label>
      </div>
      <label class="checkline mt10"><input type="checkbox" id="pci-sign-confirm"${pciSignDraft.confirmed ? " checked" : ""}> I have read this PCI answer and it is true today.</label>
      <div class="btn-row mt12"><button class="btn primary" type="button" data-action="pci-sign-save">${icon("check")}Sign the answer</button></div>
      <div class="tiny dim mt8">Only a signed-in administrator can sign. The signature is a typed name kept with your account, not a cryptographic certificate.</div>
    </div>` : "";
    const attestationBody = current
      ? signedLine(current) + (oldSigned.length ? `<div class="tiny dim mt10">Earlier years:</div><div class="mt6" style="display:grid;gap:8px">${oldSigned.map(signedLine).join("")}</div>` : "")
      : `<div class="small muted">No sign-off is recorded for ${currentYear} yet.${oldSigned.length ? " Earlier years are listed below." : ""}</div>${oldSigned.length ? `<div class="mt10" style="display:grid;gap:8px">${oldSigned.map(signedLine).join("")}</div>` : ""}`;
    return {
      title: "PCI answer (SAQ A)",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="pci-page">
        <div><h1>${icon("card")}PCI answer (SAQ A)</h1><div class="lede">The card-payment questions a buyer's compliance team asks, answered once from the facts this build holds, with the gaps named.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/pci.txt" download id="pci-download">${icon("download")}Download the PCI answer</a>
          <button class="btn ghost" type="button" data-action="pci-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/security">${icon("shield")}Security page</a>
        </div>
      </div>

      <div class="note mt18" id="pci-note">${icon("card")} <b>${esc(d.shortAnswer || "")}</b> This is a factual answer about this app, not a PCI DSS certificate and not legal advice. Version ${esc(d.version || "1")}, last updated ${esc(d.updated || "")}.</div>

      <div class="grid g4 mt18" id="pci-summary">
        ${stat({ k: "Card data stored", v: "None", s: "No card number, CVC or expiry" })}
        ${stat({ k: "PCI DSS scope", v: "Out of scope", s: "Card data never reaches the app" })}
        ${stat({ k: "Merchant SAQ", v: "SAQ A", s: "If cards use hosted pages or a terminal" })}
        ${stat({ k: "Yearly sign-off", v: String(status.label || "Not signed yet"), s: "Owner signs the answer once a year", tone: current ? "accent" : "warn" })}
      </div>

      <div class="card mt18" id="pci-attestations">
        <div class="card-head"><h3>${icon("check")}Yearly owner sign-off</h3>${badge(String(status.label || "Not signed yet"), status.tone || "muted")}</div>
        ${attestationBody}
        <div class="tiny dim mt8">${Number(d.summary?.years) || attestations.length} signed year${(Number(d.summary?.years) || attestations.length) === 1 ? "" : "s"} on file. A new signature is written to the audit trail as <b>PCI answer signed</b>.</div>
      </div>

      ${signCard}

      <div class="card mt18" id="pci-short-answer">
        <div class="card-head"><h3>${icon("card")}The short answer</h3>${badge("No card number", "ok")}</div>
        <p class="small muted">This office does not take, see, hold or store a card number.</p>
        <ul class="small muted" style="padding-left:18px;display:grid;gap:6px;line-height:1.5">
          <li>No card number, security code (CVC), expiry date or card token is typed into this app, sent to it or kept by it.</li>
          <li>The only card detail the app can hold is the <b>last four digits</b>, typed by a person as a note on a payment record. Four digits cannot be used to take a payment.</li>
          <li>When a customer pays by card, the card is taken outside this app: on Stripe's or PayPal's hosted page, on a partner's terminal, or by bank transfer. The office records that the money arrived.</li>
          <li>There is no card form and no card number field in this app. There is nothing in it for an attacker to skim.</li>
        </ul>
      </div>

      <div class="card mt18" id="pci-scope">
        <div class="card-head"><h3>${icon("file")}Scope, in the words an assessor uses</h3>${badge(scope.length + " answers", "muted")}</div>
        <div class="setup-list">${scope.map(scopeRow).join("")}</div>
      </div>

      <div class="card mt18" id="pci-requirements">
        <div class="card-head"><h3>${icon("shield")}The twelve PCI DSS requirements, one by one</h3>${badge(reqs.length + " requirements", "muted")}</div>
        <div class="setup-list">${reqs.map(reqRow).join("")}</div>
      </div>

      <div class="card mt18" id="pci-gaps">
        <div class="card-head"><h3>${icon("alert")}What this office does not have yet</h3>${badge("Read this part", "warn")}</div>
        <p class="small muted">Say this before the buyer finds it. A page that only lists strengths is not believed.</p>
        <ul class="small muted" style="padding-left:18px;display:grid;gap:6px;line-height:1.5">${gaps.map((gap) => `<li>${esc(gap)}</li>`).join("")}</ul>
      </div>

      <div class="card mt18" id="pci-evidence">
        <div class="card-head"><h3>${icon("file")}Evidence to attach</h3></div>
        <div class="btn-row">${evidence.map((one) => `<a class="btn ghost sm" href="${esc(one.href || "#")}"${String(one.href || "").startsWith("/") ? " download" : ""}>${icon("file")}${esc(one.label || "")}</a>`).join("")}</div>
      </div>

      <div class="card mt18" id="pci-faq">
        <div class="card-head"><h3>${icon("file")}Questions a buyer will ask</h3></div>
        <div class="setup-list">${faq.map((one) => `<div class="setup-row"><div><div class="small"><b>${esc(one.question || "")}</b></div><div class="small muted mt6">${esc(one.answer || "")}</div></div></div>`).join("")}</div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Where this page points</h3></div>
        <div class="small muted">The Security page lists the safeguards in this build and names the gaps. The Trust page answers the six buyer questions. The Vendor list names every outside service that touches company data.${isAdmin ? "" : " Only an administrator can sign the yearly answer."}</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Security questionnaire</a><a class="btn ghost" href="#/change-log">${icon("file")}Change log</a><a class="btn ghost" href="/api/pci.txt" download>${icon("download")}Download the answer (text)</a></div>
      </div>`,
    };
  }
  var handlersPci = {
    "pci-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "pci-retry": () => {
      pciData = null;
      pciRequested = false;
      pciFailed = false;
      loadPci(true);
      render();
    },
    "pci-sign-save": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can sign the PCI answer.", "warn");
      const pick = (id, key) => {
        const el = document.getElementById(id);
        const live = el && "value" in el ? String(el.value || "").trim() : "";
        return live || String(pciSignDraft[key] || "").trim();
      };
      const year = Number(pick("pci-sign-year", "year") || (pciData && pciData.currentYear) || new Date().getFullYear());
      const signedBy = pick("pci-sign-name", "signedBy").slice(0, 120);
      const letterRef = pick("pci-sign-letter", "letterRef").slice(0, 200);
      const confirmEl = document.getElementById("pci-sign-confirm");
      const confirmed = Boolean(pciSignDraft.confirmed || (confirmEl && confirmEl.checked));
      if (!Number.isInteger(year) || year < 2024 || year > 2100) return toast("Sign-off not saved", "Enter the year as a whole number from 2024 to 2100.", "warn");
      if (signedBy.length < 2) return toast("Sign-off not saved", "Type your name to sign the PCI answer.", "warn");
      if (!confirmed) return toast("Sign-off not saved", "Tick the box to confirm you have read the answer and it is true today.", "warn");
      if (typeof pciSignSave !== "function") return toast("Offline", "The office could not be reached to save the sign-off.", "warn");
      const res = await pciSignSave(year, signedBy, letterRef, confirmed);
      if (!res || !res.ok) return toast("Sign-off not saved", (res && res.error) || "The office did not accept the sign-off.", "warn");
      pciSignDraft = { year: "", signedBy: "", letterRef: "", confirmed: false };
      if (pciData) {
        pciData = {
          ...pciData,
          ...res,
          ok: true,
        };
      }
      render();
      toast("PCI answer signed", `Year ${year} is signed by ${signedBy} and written into the audit trail.`, "ok");
    },
  };
