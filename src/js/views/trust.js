  // files/js/views/trust.js
  /* The trust page: one public page that answers the six questions a buyer
     asks, with links to the evidence this build holds and the gaps stated
     plainly. The same text downloads from /api/trust.txt. */
  var trustData = null;
  var trustRequested = false;
  var trustFailed = false;
  function loadTrust(force) {
    if (force) {
      trustRequested = false;
      trustFailed = false;
    }
    if (trustData || trustRequested) return;
    if (typeof fetch !== "function") return;
    trustRequested = true;
    fetch("/api/trust", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          trustData = data;
          trustFailed = false;
        } else trustFailed = true;
      })
      .catch(() => { trustFailed = true; })
      .finally(() => { render(); });
  }
  function askTrust() {
    if (!String(location.hash || "").startsWith("#/trust")) return;
    loadTrust(false);
  }
  function trustPage() {
    if (!trustData && !trustRequested) loadTrust(false);
    const d = trustData;
    if (!d) {
      return {
        title: "Trust page",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("shield")}Trust page</h1><div class="lede">The six questions a buyer asks, answered in plain words with links to the evidence.</div></div></div>
        <div class="card mt18" id="trust-page">${trustFailed ? `<div class="note warn">${icon("alert")}The trust page could not be read from the office. <button class="btn ghost sm ml10" data-action="trust-retry">Try again</button></div>` : `<div class="small muted">Reading the trust page from the office…</div>`}</div>`,
      };
    }
    const questions = Array.isArray(d.questions) ? d.questions : [];
    const card = (one, index) => `<div class="card mt18" data-trust-question="${esc(one.id)}">
      <div class="card-head"><h3>${index + 1}. ${esc(one.question)}</h3>${badge("Answered", "ok")}</div>
      <div class="small muted">${esc(one.short || "")}</div>
      <p class="small mt8"><b>${esc(one.answer || "")}</b></p>
      <div class="setup-list mt10">
        ${(Array.isArray(one.points) ? one.points : []).map((point) => `<div class="setup-row"><div class="small">${esc(point)}</div></div>`).join("")}
      </div>
      <div class="btn-row mt12">
        ${(Array.isArray(one.links) ? one.links : []).map((link) => `<a class="btn ghost sm" href="${esc(link.href)}">${esc(link.label)}</a>`).join("")}
      </div>
    </div>`;
    return {
      title: "Trust page",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="trust-page">
        <div><h1>${icon("shield")}Trust page</h1><div class="lede">The six questions a buyer asks, answered in plain words with links to the evidence this build holds.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/trust.txt" download id="trust-download">${icon("download")}Download the page</a>
          <a class="btn ghost" href="#/questionnaire" id="trust-questionnaire-link">${icon("file")}Questionnaire (${Number(d.questionnaireTotal) || 100} questions)</a>
          <button class="btn ghost" type="button" data-action="trust-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/security">${icon("shield")}Security</a>
        </div>
      </div>

      <div class="note mt18" id="trust-note">${icon("shield")} <b>Six questions, six answers, with the gaps named.</b> Every line describes what this build really holds. It is not a claim of SOC 2 or an outside penetration test, and it is not legal advice. Version ${esc(d.version || "1")}, last updated ${esc(d.updated || "")}.</div>

      <div class="grid g4 mt18" id="trust-summary">
        ${stat({ k: "Questions", v: String(questions.length), s: "Each with evidence links" })}
        ${stat({ k: "Outside services", v: String(d.vendorsTotal || 9), s: "Named on the vendor list" })}
        ${stat({ k: "Audit trail", v: "24 mo", s: "Chained and sealed" })}
        ${stat({ k: "Backups", v: "24 + 15", s: "Hourly and daily copies" })}
      </div>

      <div id="trust-questions">
        ${questions.map(card).join("")}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}Read the evidence</h3></div>
        <div class="small muted">The public pages below hold the detail behind these answers. Office screens such as Audit trail and Access review open after an administrator signs in. The vendor list, data agreement, data location note and Security page open without a sign-in.</div>
        <div class="btn-row mt12"><a class="btn primary" href="#/questionnaire">${icon("file")}Security questionnaire (${Number(d.questionnaireTotal) || 100} questions)</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/dpa">${icon("file")}Data agreement</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/location">${icon("cloud")}Data location note</a><a class="btn ghost" href="#/status">${icon("cloud")}Status</a><a class="btn ghost" href="#/change-log" id="trust-change-log-link">${icon("file")}Change log</a><a class="btn ghost" href="#/dependencies" id="trust-dependencies-link">${icon("file")}Software and patch watch</a><a class="btn ghost" href="/api/trust.txt" download>${icon("download")}Download the trust page (text)</a></div>
      </div>`,
    };
  }
  var handlersTrust = {
    "trust-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "trust-retry": () => {
      trustData = null;
      trustRequested = false;
      trustFailed = false;
      loadTrust(true);
      render();
    },
  };
