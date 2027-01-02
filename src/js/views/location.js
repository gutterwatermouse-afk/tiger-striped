  // files/js/views/location.js
  /* The data location note (draft): where the office's data sits on the hosting
     platform and which country's law applies. It is a public page, and the same
     text downloads as a plain text file from /api/location.txt. It states the
     platform facts this build keeps and marks the storage country and the
     governing law as open decisions instead of guessing them. */
  var locationData = null;
  var locationRequested = false;
  var locationFailed = false;
  function loadLocation(force) {
    if (force) {
      locationRequested = false;
      locationFailed = false;
    }
    if (locationData || locationRequested) return;
    if (typeof fetch !== "function") return;
    locationRequested = true;
    fetch("/api/location", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          locationData = data;
          locationFailed = false;
        } else locationFailed = true;
      })
      .catch(() => { locationFailed = true; })
      .finally(() => { render(); });
  }
  function askLocation() {
    if (!String(location.hash || "").startsWith("#/location")) return;
    loadLocation(false);
  }
  function locationPage() {
    if (!locationData && !locationRequested) loadLocation(false);
    const d = locationData;
    const item = (title, body) => `<div class="setup-row"><div><b>${esc(title)}</b><div class="small muted">${esc(body)}</div></div></div>`;
    if (!d) {
      return {
        title: "Data location",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("cloud")}Data location</h1><div class="lede">Where the office's data sits on the hosting platform, and which country's law applies.</div></div></div>
        <div class="card mt18" id="location-page">${locationFailed ? `<div class="note warn">${icon("alert")}The data location note could not be read from the office. <button class="btn ghost sm ml10" data-action="location-retry">Try again</button></div>` : `<div class="small muted">Reading the data location note from the office…</div>`}</div>`,
      };
    }
    const facts = Array.isArray(d.facts) ? d.facts : [];
    const sections = Array.isArray(d.sections) ? d.sections : [];
    const decisions = Array.isArray(d.decisions) ? d.decisions : [];
    return {
      title: "Data location",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="location-page">
        <div><h1>${icon("cloud")}Data location</h1><div class="lede">Where the office's data sits on the hosting platform, and which country's law applies.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/location.txt" download id="location-download">${icon("download")}Download the note</a>
          <button class="btn ghost" type="button" data-action="location-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/dpa">${icon("file")}Data agreement</a>
        </div>
      </div>

      <div class="note warn mt18" id="location-draft-note">${icon("alert")} <b>Draft: two decisions are still open.</b> The platform facts below are true of this build. The storage country or region and the governing law are marked [to decide] and are not guessed. This is not legal advice. Version ${esc(d.version || "")}, last updated ${esc(d.updated || "")}.</div>

      <div class="grid g4 mt18">
        ${stat({ k: "Status", v: "Draft", s: "Two decisions still to make" })}
        ${stat({ k: "Version", v: d.version || "Draft 1", s: `Last updated ${d.updated || ""}` })}
        ${stat({ k: "Platform facts", v: String(facts.length), s: "Where the data sits" })}
        ${stat({ k: "Open decisions", v: String(decisions.length), s: "Country and law" })}
      </div>

      <div class="card mt18" id="location-facts">
        <div class="card-head"><h3>${icon("cloud")}Where the data sits</h3>${badge("This build", "muted")}</div>
        <div class="setup-list">
          ${facts.map((f) => item(`${f.label}: ${f.value}`, f.note)).join("")}
        </div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("file")}The note in plain words</h3>${badge("Draft", "warn")}</div>
        <div class="setup-list">
          ${sections.map((s) => item(s.title, s.body)).join("")}
        </div>
      </div>

      <div class="card mt18" id="location-decisions">
        <div class="card-head"><h3>${icon("alert")}Decisions still open</h3>${badge(`${decisions.length} to decide`, "warn")}</div>
        <p class="small muted">These need a person, not code. Until they are decided and a lawyer has read the papers, this note and the data agreement are drafts.</p>
        <div class="tbl-wrap mt12"><table class="tbl compact"><thead><tr><th>Question</th><th>Status</th><th>What to do</th></tr></thead><tbody>
          ${decisions.map((x) => `<tr data-decision="${esc(x.id || "")}"><td class="small"><b>${esc(x.question || "")}</b></td><td class="small"><span class="badge warn">${esc(x.status || "")}</span></td><td class="small">${esc(x.note || "")}</td></tr>`).join("")}
        </tbody></table></div>
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}What this note points to</h3></div>
        <div class="small muted">The Data agreement page holds the draft agreement and the subprocessor list. The Security page lists the safeguards in this build and states plainly what is not held yet.</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/dpa">${icon("file")}Data agreement</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/status">${icon("cloud")}Status</a><a class="btn ghost" href="/api/location.txt" download>${icon("download")}Download the note (text)</a></div>
      </div>`,
    };
  }
  var handlersLocation = {
    "location-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "location-retry": () => {
      locationData = null;
      locationRequested = false;
      locationFailed = false;
      loadLocation(true);
      render();
    },
  };
