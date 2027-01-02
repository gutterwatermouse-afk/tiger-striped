  // files/js/views/policies.js
  /* Written policies (E3) and the HIPAA decision (E13): six short, plain
     policies with the owner's yearly signature, plus the recorded decision that
     the office does not hold health information. Read-only except for an
     administrator signing a policy or recording the decision. It reads no
     customer record. */
  var policiesData = null;
  var policiesRequested = false;
  var policiesFailed = false;
  var policyDraft = { policyId: "", year: "", signedBy: "", note: "", confirmed: false };
  var hipaaDraft = { signedBy: "", note: "", confirmed: false };
  var rememberPolicyField = (el) => {
    if (!el || !el.id) return;
    if (el.id === "policy-sign-policy") policyDraft.policyId = String(el.value || "");
    else if (el.id === "policy-sign-year") policyDraft.year = String(el.value || "");
    else if (el.id === "policy-sign-name") policyDraft.signedBy = String(el.value || "");
    else if (el.id === "policy-sign-note") policyDraft.note = String(el.value || "");
    else if (el.id === "policy-sign-confirm") policyDraft.confirmed = Boolean(el.checked);
    else if (el.id === "hipaa-sign-name") hipaaDraft.signedBy = String(el.value || "");
    else if (el.id === "hipaa-sign-note") hipaaDraft.note = String(el.value || "");
    else if (el.id === "hipaa-sign-confirm") hipaaDraft.confirmed = Boolean(el.checked);
  };
  if (typeof document !== "undefined") {
    document.addEventListener("input", (ev) => rememberPolicyField(ev.target));
    document.addEventListener("change", (ev) => rememberPolicyField(ev.target));
  }
  function loadPolicies(force) {
    if (force) {
      policiesRequested = false;
      policiesFailed = false;
    }
    if (policiesData || policiesRequested) return;
    if (typeof fetch !== "function") return;
    policiesRequested = true;
    fetch("/api/policies", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          policiesData = data;
          policiesFailed = false;
        } else policiesFailed = true;
      })
      .catch(() => { policiesFailed = true; })
      .finally(() => { render(); });
  }
  function askPolicies() {
    if (!String(location.hash || "").startsWith("#/policies")) return;
    loadPolicies(false);
  }
  function policiesPage() {
    if (!policiesData && !policiesRequested) loadPolicies(false);
    const d = policiesData;
    if (!d) {
      return {
        title: "Written policies",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("file")}Written policies and HIPAA decision</h1><div class="lede">Six short, plain policies with the owner's yearly signature, and the recorded HIPAA decision.</div></div></div>
        <div class="card mt18" id="policies-page">${policiesFailed ? `<div class="note warn">${icon("alert")}The written policies could not be read from the office. <button class="btn ghost sm ml10" data-action="policies-retry">Try again</button></div>` : `<div class="small muted">Reading the written policies from the office…</div>`}</div>`,
      };
    }
    const list = Array.isArray(d.policies) ? d.policies : [];
    const hipaa = d.hipaa && typeof d.hipaa === "object" ? d.hipaa : {};
    const hipaaRecord = hipaa.record && typeof hipaa.record === "object" ? hipaa.record : null;
    const hipaaState = hipaa.state && typeof hipaa.state === "object" ? hipaa.state : { label: "Not recorded yet", tone: "warn" };
    const currentYear = Number(d.currentYear) || new Date().getFullYear();
    const signedCount = Number(d.summary?.signed) || list.filter((one) => one.state && one.state.id === "signed").length;
    const isAdmin = get().role === "admin";
    const policyCard = (policy) => {
      const state = policy.state && typeof policy.state === "object" ? policy.state : { label: "Not signed yet", tone: "warn" };
      const signoff = policy.signoff && typeof policy.signoff === "object" ? policy.signoff : null;
      const rules = Array.isArray(policy.rules) ? policy.rules : [];
      const limits = Array.isArray(policy.limits) ? policy.limits : [];
      return `<div class="card mt18" data-policy="${esc(policy.id || "")}">
        <div class="card-head"><h3>${icon("shield")}${esc(policy.title || "")}</h3>${badge(String(state.label || "Not signed yet"), state.tone || "muted")}</div>
        <p class="small muted">${esc(policy.purpose || "")}</p>
        <div class="tiny dim mt4">Owner: ${esc(policy.owner || "Office owner")} &middot; Review: ${esc(policy.review || "Once a year")}</div>
        <ul class="small muted mt10" style="padding-left:18px;display:grid;gap:5px;line-height:1.5">${rules.map((rule) => `<li data-policy-rule="${esc(rule.id || "")}">${esc(rule.text || "")}</li>`).join("")}</ul>
        <div class="note mt10"><b>Honest limits.</b> ${limits.map((limit) => esc(limit)).join(" ")}</div>
        ${signoff ? `<div class="small mt10" data-policy-signed="${esc(policy.id || "")}"><b>${Number(signoff.year) || currentYear}:</b> signed by <b>${esc(signoff.signedBy || "")}</b> on ${esc(fmtDate(signoff.at) || signoff.at || "")}${signoff.byEmail ? ` &middot; ${esc(signoff.byEmail)}` : ""}.${signoff.note ? ` <span class="tiny dim">Note: ${esc(signoff.note)}</span>` : ""}</div>` : `<div class="small muted mt10" data-policy-unsigned="${esc(policy.id || "")}">Not signed for ${currentYear} yet.</div>`}
      </div>`;
    };
    const chosenPolicy = policyDraft.policyId && list.some((one) => one.id === policyDraft.policyId)
      ? policyDraft.policyId
      : (list.find((one) => one.state && one.state.id !== "signed")?.id || list[0]?.id || "");
    const signCard = isAdmin ? `<div class="card mt18" id="policy-sign-card">
      <div class="card-head"><h3>${icon("lock")}Sign a written policy</h3>${badge(signedCount + " of " + list.length + " signed for " + currentYear, signedCount === list.length ? "ok" : "warn")}</div>
      <p class="small muted">Signing says you have read the policy and it is true today. Your typed name, the signed-in account, your role and the office time are kept on the public page and written into the audit trail as <b>Policy signed</b>. Signing the same policy again replaces the earlier signature. The same form signs each of the six policies; sign them one by one.</p>
      <div class="grid g4 mt10">
        <label class="field" for="policy-sign-policy"><span>Policy</span><select id="policy-sign-policy" class="input">${list.map((one) => `<option value="${esc(one.id || "")}"${one.id === chosenPolicy ? " selected" : ""}>${esc(one.title || "")}</option>`).join("")}</select></label>
        <label class="field" for="policy-sign-year"><span>Year</span><input id="policy-sign-year" class="input" type="number" min="2024" max="2100" step="1" value="${esc(policyDraft.year || String(currentYear))}" /></label>
        <label class="field" for="policy-sign-name"><span>Type your name to sign</span><input id="policy-sign-name" class="input" type="text" maxlength="120" placeholder="Your full name" value="${esc(policyDraft.signedBy || "")}" /></label>
        <label class="field" for="policy-sign-note"><span>Review note (optional)</span><input id="policy-sign-note" class="input" type="text" maxlength="200" placeholder="For example: annual review" value="${esc(policyDraft.note || "")}" /></label>
      </div>
      <label class="checkline mt10"><input type="checkbox" id="policy-sign-confirm"${policyDraft.confirmed ? " checked" : ""}> I have read this policy and it is true today.</label>
      <div class="btn-row mt12"><button class="btn primary" type="button" data-action="policy-sign-save">${icon("check")}Sign the policy</button></div>
      <div class="tiny dim mt8">Only a signed-in administrator can sign. The signature is a typed name kept with your account, not a legal certificate.</div>
    </div>` : "";
    const hipaaCard = `<div class="card mt18" id="hipaa-decision">
      <div class="card-head"><h3>${icon("alert")}HIPAA decision</h3>${badge(String(hipaaState.label || "Not recorded yet"), hipaaState.tone || "warn")}</div>
      <div class="note"><b>${esc(hipaa.status || "Decided: no health information held")}.</b> ${esc(hipaa.statement || "")}</div>
      <div class="small muted mt10"><b>Why.</b></div>
      <ul class="small muted mt6" style="padding-left:18px;display:grid;gap:5px;line-height:1.5">${(Array.isArray(hipaa.reasons) ? hipaa.reasons : []).map((reason) => `<li>${esc(reason)}</li>`).join("")}</ul>
      <div class="small mt10"><b>Rule for everyone:</b> ${esc(hipaa.rule || "")}</div>
      <div class="small muted mt6"><b>If this changes:</b> ${esc(hipaa.ifChanged || "")}</div>
      ${hipaaRecord ? `<div class="small mt10" data-hipaa-recorded="yes"><b>Decision recorded${hipaaRecord.decision === "no" ? ": no health information held" : ""}.</b> Recorded by <b>${esc(hipaaRecord.signedBy || "")}</b> on ${esc(fmtDate(hipaaRecord.at) || hipaaRecord.at || "")}${hipaaRecord.byEmail ? ` &middot; ${esc(hipaaRecord.byEmail)}` : ""}.${hipaaRecord.note ? ` <span class="tiny dim">Note: ${esc(hipaaRecord.note)}</span>` : ""}</div>` : `<div class="small muted mt10" data-hipaa-recorded="no">The decision is not recorded in the office yet.</div>`}
    </div>`;
    const hipaaForm = isAdmin ? `<div class="card mt18" id="hipaa-record-card">
      <div class="card-head"><h3>${icon("lock")}Record the HIPAA decision</h3></div>
      <p class="small muted">This records that the office does not hold health information and does not offer a HIPAA business associate agreement. If the office ever wants health customers, the host must change to a HIPAA-ready paid host first. Your typed name, the signed-in account, your role and the office time are kept on the public page and written into the audit trail as <b>HIPAA decision recorded</b>.</p>
      <div class="grid g2 mt10">
        <label class="field" for="hipaa-sign-name"><span>Type your name to record the decision</span><input id="hipaa-sign-name" class="input" type="text" maxlength="120" placeholder="Your full name" value="${esc(hipaaDraft.signedBy || "")}" /></label>
        <label class="field" for="hipaa-sign-note"><span>Note (optional)</span><input id="hipaa-sign-note" class="input" type="text" maxlength="200" placeholder="For example: trades office, no health data" value="${esc(hipaaDraft.note || "")}" /></label>
      </div>
      <label class="checkline mt10"><input type="checkbox" id="hipaa-sign-confirm"${hipaaDraft.confirmed ? " checked" : ""}> I confirm the office holds no health information and does not offer HIPAA cover.</label>
      <div class="btn-row mt12"><button class="btn primary" type="button" data-action="hipaa-record-save">${icon("check")}Record the decision</button></div>
      <div class="tiny dim mt8">Only a signed-in administrator can record the decision.</div>
    </div>` : "";
    return {
      title: "Written policies",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="policies-page">
        <div><h1>${icon("file")}Written policies and HIPAA decision</h1><div class="lede">Six short, plain policies the office owner signs once a year, and the recorded decision that the office holds no health information.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/policies.txt" download id="policies-download">${icon("download")}Download the policies</a>
          <button class="btn ghost" type="button" data-action="policies-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/security">${icon("shield")}Security page</a>
        </div>
      </div>

      <div class="note mt18" id="policies-note">${icon("file")} <b>${esc(d.adoption || "")}</b></div>

      <div class="grid g4 mt18" id="policies-summary">
        ${stat({ k: "Policies", v: String(list.length), s: "Short, plain, true" })}
        ${stat({ k: "Signed for " + currentYear, v: signedCount + " of " + list.length, s: "Owner signs each policy once a year", tone: signedCount === list.length ? "accent" : "warn" })}
        ${stat({ k: "HIPAA decision", v: hipaaRecord ? "Recorded" : "Open", s: "No health information held", tone: hipaaRecord ? "accent" : "warn" })}
        ${stat({ k: "Outside audit", v: "None yet", s: "Policies are not audited by an outside firm" })}
      </div>

      <div id="policies-list">${list.map(policyCard).join("")}</div>

      ${signCard}

      ${hipaaCard}

      ${hipaaForm}

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Where this page points</h3></div>
        <div class="small muted">The Security page lists the safeguards in this build and names the gaps. The GDPR and PIPEDA pack holds the privacy notice and breach plan. The Vendor list names every outside service that touches company data.${isAdmin ? "" : " Only an administrator can sign a policy or record the HIPAA decision."}</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/gdpr">${icon("file")}GDPR and PIPEDA pack</a><a class="btn ghost" href="#/pci">${icon("card")}PCI answer</a><a class="btn ghost" href="#/dpa">${icon("file")}Data agreement</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Security questionnaire</a><a class="btn ghost" href="#/change-log">${icon("file")}Change log</a><a class="btn ghost" href="/api/policies.txt" download>${icon("download")}Download the policies (text)</a></div>
      </div>`,
    };
  }
  var handlersPolicies = {
    "policies-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "policies-retry": () => {
      policiesData = null;
      policiesRequested = false;
      policiesFailed = false;
      loadPolicies(true);
      render();
    },
    "policy-sign-save": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can sign a written policy.", "warn");
      const pick = (id, key) => {
        const el = document.getElementById(id);
        const live = el && "value" in el ? String(el.value || "").trim() : "";
        return live || String(key || "").trim();
      };
      const policyEl = document.getElementById("policy-sign-policy");
      const policyId = String((policyEl && policyEl.value) || policyDraft.policyId || (policiesData && policiesData.policies && policiesData.policies[0] && policiesData.policies[0].id) || "");
      const policy = policiesData && Array.isArray(policiesData.policies) ? policiesData.policies.find((one) => one.id === policyId) : null;
      const year = Number(pick("policy-sign-year", policyDraft.year) || (policiesData && policiesData.currentYear) || new Date().getFullYear());
      const signedBy = pick("policy-sign-name", policyDraft.signedBy).slice(0, 120);
      const note = pick("policy-sign-note", policyDraft.note).slice(0, 200);
      const confirmEl = document.getElementById("policy-sign-confirm");
      const confirmed = Boolean(policyDraft.confirmed || (confirmEl && confirmEl.checked));
      if (!policy) return toast("Policy not signed", "Choose one of the written policies to sign.", "warn");
      if (!Number.isInteger(year) || year < 2024 || year > 2100) return toast("Policy not signed", "Enter the year as a whole number from 2024 to 2100.", "warn");
      if (signedBy.length < 2) return toast("Policy not signed", "Type your name to sign this policy.", "warn");
      if (!confirmed) return toast("Policy not signed", "Tick the box to confirm you have read this policy and it is true today.", "warn");
      if (typeof policySignSave !== "function") return toast("Offline", "The office could not be reached to save the signature.", "warn");
      const res = await policySignSave(policyId, year, signedBy, note, confirmed);
      if (!res || !res.ok) return toast("Policy not signed", (res && res.error) || "The office did not accept the signature.", "warn");
      policyDraft = { policyId: "", year: "", signedBy: "", note: "", confirmed: false };
      if (policiesData) {
        policiesData = {
          ...policiesData,
          ...res,
          ok: true,
        };
      }
      render();
      toast("Policy signed", `${policy.title} is signed by ${signedBy} and written into the audit trail.`, "ok");
    },
    "hipaa-record-save": async () => {
      if (get().role !== "admin") return toast("Not allowed", "Only an administrator can record the HIPAA decision.", "warn");
      const pick = (id, key) => {
        const el = document.getElementById(id);
        const live = el && "value" in el ? String(el.value || "").trim() : "";
        return live || String(key || "").trim();
      };
      const signedBy = pick("hipaa-sign-name", hipaaDraft.signedBy).slice(0, 120);
      const note = pick("hipaa-sign-note", hipaaDraft.note).slice(0, 200);
      const confirmEl = document.getElementById("hipaa-sign-confirm");
      const confirmed = Boolean(hipaaDraft.confirmed || (confirmEl && confirmEl.checked));
      if (signedBy.length < 2) return toast("Decision not recorded", "Type your name to record the HIPAA decision.", "warn");
      if (!confirmed) return toast("Decision not recorded", "Tick the box to confirm the office holds no health information.", "warn");
      if (typeof hipaaRecordSave !== "function") return toast("Offline", "The office could not be reached to save the decision.", "warn");
      const res = await hipaaRecordSave("no", signedBy, note, confirmed);
      if (!res || !res.ok) return toast("Decision not recorded", (res && res.error) || "The office did not accept the decision.", "warn");
      hipaaDraft = { signedBy: "", note: "", confirmed: false };
      if (policiesData) {
        policiesData = {
          ...policiesData,
          ...res,
          ok: true,
        };
      }
      render();
      toast("HIPAA decision recorded", `Recorded by ${signedBy} and written into the audit trail.`, "ok");
    },
  };
