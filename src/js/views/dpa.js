  // files/js/views/dpa.js
  /* The data processing agreement draft and subprocessor list: the paper a
     buyer's lawyer asks for. It is a public page, and the same text downloads as
     a plain text file from /api/dpa.txt. It says plainly that it is a draft for
     a lawyer to review, not legal advice, and lists every outside service that
     can touch customer data in this build. */
  var dpaData = null;
  var dpaRequested = false;
  var dpaFailed = false;
  function loadDpa(force) {
    if (force) {
      dpaRequested = false;
      dpaFailed = false;
    }
    if (dpaData || dpaRequested) return;
    if (typeof fetch !== "function") return;
    dpaRequested = true;
    fetch("/api/dpa", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          dpaData = data;
          dpaFailed = false;
        } else dpaFailed = true;
      })
      .catch(() => { dpaFailed = true; })
      .finally(() => { render(); });
  }
  function askDpa() {
    if (!String(location.hash || "").startsWith("#/dpa")) return;
    loadDpa(false);
  }
  function dpaPage() {
    if (!dpaData && !dpaRequested) loadDpa(false);
    const d = dpaData;
    const item = (title, body) => `<div class="setup-row"><div><b>${esc(title)}</b><div class="small muted">${esc(body)}</div></div></div>`;
    if (!d) {
      return {
        title: "Data agreement",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("file")}Data agreement</h1><div class="lede">The data processing agreement draft and the list of outside services that can touch customer data.</div></div></div>
        <div class="card mt18" id="dpa-page">${dpaFailed ? `<div class="note warn">${icon("alert")}The agreement could not be read from the office. <button class="btn ghost sm ml10" data-action="dpa-retry">Try again</button></div>` : `<div class="small muted">Reading the data agreement from the office…</div>`}</div>`,
      };
    }
    const subs = Array.isArray(d.subprocessors) ? d.subprocessors : [];
    const sections = Array.isArray(d.sections) ? d.sections : [];
    return {
      title: "Data agreement",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="dpa-page">
        <div><h1>${icon("file")}Data agreement</h1><div class="lede">The draft data processing agreement and the list of every outside service that can touch customer data in this build.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/dpa.txt" download id="dpa-download">${icon("download")}Download the agreement</a>
          <button class="btn ghost" type="button" data-action="dpa-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/security">${icon("shield")}Security</a>
        </div>
      </div>

      <div class="note warn mt18" id="dpa-draft-note">${icon("alert")} <b>Draft for a lawyer to review.</b> This is not signed and it is not legal advice. Version ${esc(d.version || "")}, last updated ${esc(d.updated || "")}. The parties' lawyers should complete the places marked [to complete], including legal names, addresses, governing law and the liability cap, before signing.</div>

      <div class="grid g4 mt18">
        ${stat({ k: "Status", v: "Draft", s: "For the customer's lawyer to review" })}
        ${stat({ k: "Version", v: d.version || "Draft 1", s: `Last updated ${d.updated || ""}` })}
        ${stat({ k: "Agreement parts", v: String(sections.length), s: "Plain-English sections" })}
        ${stat({ k: "Subprocessors", v: String(subs.length), s: "Outside services listed" })}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}The agreement</h3>${badge("Draft", "warn")}</div>
        <div class="setup-list">
          ${sections.map((s) => item(s.title, s.body)).join("")}
        </div>
      </div>

      <div class="card mt18" id="dpa-subprocessors">
        <div class="card-head"><h3>${icon("cloud")}Subprocessor list</h3>${badge(`${subs.length} services`, "muted")}</div>
        <p class="small muted">Every outside service that can touch customer data in this build, what it does, what data it touches and when it is used. The provider will give at least 30 days notice before adding or replacing a subprocessor that touches customer data. Last updated ${esc(d.updated || "")}.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Service</th><th>Purpose</th><th>Data it touches</th><th>When used</th></tr></thead><tbody>
          ${subs.map((s) => `<tr data-subprocessor="${esc(s.id || "")}"><td class="small"><b>${esc(s.name || "")}</b></td><td class="small">${esc(s.purpose || "")}</td><td class="small">${esc(s.data || "")}</td><td class="small">${esc(s.when || "")}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}What the agreement points to</h3></div>
        <div class="small muted">The Security page lists the safeguards in this build and states plainly what is not held yet. The Data location page (a draft) says where the data sits on the hosting platform and marks the storage country and governing law to decide. The office has tools for exports, retention, erasure with a receipt, restore drills and per-record undo, so most requests from a person can be answered inside the app.</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Security questionnaire</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/location">${icon("cloud")}Data location note</a><a class="btn ghost" href="#/status">${icon("cloud")}Status</a><a class="btn ghost" href="/api/dpa.txt" download>${icon("download")}Download the draft (text)</a></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}Signatures</h3>${badge("To complete", "muted")}</div>
        <div class="grid g2">
          <div><b class="small">For the customer</b><div class="tiny dim mt8">Legal name: ______________________</div><div class="tiny dim mt8">Name and title: __________________</div><div class="tiny dim mt8">Signature: ______________________</div><div class="tiny dim mt8">Date: ___________________________</div></div>
          <div><b class="small">For Tiger Striped</b><div class="tiny dim mt8">Legal name: ______________________</div><div class="tiny dim mt8">Name and title: __________________</div><div class="tiny dim mt8">Signature: ______________________</div><div class="tiny dim mt8">Date: ___________________________</div></div>
        </div>
        <div class="tiny dim mt10">Governing law and notice addresses: [to complete by the parties' lawyers]. This page is a draft for review, not legal advice.</div>
      </div>`,
    };
  }
  var handlersDpa = {
    "dpa-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "dpa-retry": () => {
      dpaData = null;
      dpaRequested = false;
      dpaFailed = false;
      loadDpa(true);
      render();
    },
  };
