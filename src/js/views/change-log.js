  // files/js/views/change-log.js
  /* The public change log: every build in the app's release record, newest
     first, with what changed, who asked and the release date. It is read-only
     and reads no company record. A signed-out visitor can search, print and
     download the whole log as plain text. */
  var CHANGE_LOG_VERSION = "1";
  var CHANGE_LOG_UPDATED = "2027-01-01";
  var CHANGE_LOG_REQUESTER = "Office owner";
  var changeLogBuilds = () => (Array.isArray(WHATS_NEW_BUILDS) ? WHATS_NEW_BUILDS : []);
  var changeLogText = () => {
    const builds = changeLogBuilds();
    const newest = builds[0] || {};
    const oldest = builds[builds.length - 1] || {};
    const out = [
      "TIGER STRIPED - CHANGE LOG",
      `Version ${CHANGE_LOG_VERSION} - last updated ${CHANGE_LOG_UPDATED}`,
      `Builds listed: ${builds.length} - newest: ${newest.id || "none"} - oldest: ${oldest.id || "none"}`,
      `Requested by: ${CHANGE_LOG_REQUESTER}`,
      "",
      "Every build in the app's release record, newest first. Each entry names the build, its release date, who asked and what changed. Dates are the release dates recorded with each build.",
      ""
    ];
    builds.forEach((b) => {
      out.push(`${b.id} - ${b.date}, ${b.year || 2026}`);
      out.push(`${b.title || ""}`);
      out.push(`Requested by: ${CHANGE_LOG_REQUESTER}`);
      out.push(`Status: Shipped build`);
      if (b.summary) out.push(b.summary);
      (Array.isArray(b.points) ? b.points : []).forEach((p) => out.push(`- ${p}`));
      out.push("");
    });
    return `${out.join("\n")}\n`;
  };
  function changeLogPage() {
    const builds = changeLogBuilds();
    const newest = builds[0] || {};
    const oldest = builds[builds.length - 1] || {};
    const totalPoints = builds.reduce((n, b) => n + (Array.isArray(b.points) ? b.points.length : 0), 0);
    const rows = builds.map((b, i) => {
      const points = Array.isArray(b.points) ? b.points : [];
      const hay = [b.id, b.date, b.title, b.summary, ...points].join(" ").toLowerCase();
      return `<details class="card fold change-row" data-change="${esc(b.id)}" data-text="${esc(hay)}"${i === 0 ? " open" : ""}>
        <summary><span class="flex gap8 wrap" style="align-items:center">${badge(b.id || "build", "tiger")}<b>${esc(b.title || "Build")}</b><span class="tiny dim">${esc(b.date || "")}, ${b.year || 2026}</span></span></summary>
        <div class="fold-body">
          <p class="small muted">${esc(b.summary || "")}</p>
          ${points.length ? `<ul class="small muted" style="padding-left:18px;display:grid;gap:5px;line-height:1.5">${points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
          <div class="tiny dim mt8"><b>Requested by:</b> ${CHANGE_LOG_REQUESTER} &middot; <b>Release date:</b> ${esc(b.date || "")}, ${b.year || 2026} &middot; <b>Status:</b> Shipped build &middot; ${points.length} point${points.length === 1 ? "" : "s"}</div>
        </div>
      </details>`;
    }).join("");
    return {
      title: "Change log",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="change-log-page">
        <div><h1>${icon("file")}Change log</h1><div class="lede">Every build in the app's release record, newest first: what changed, who asked and when it went live.</div></div>
        <div class="actions">
          <button class="btn primary" type="button" data-action="change-log-download" id="change-log-download">${icon("download")}Download the log</button>
          <button class="btn ghost" type="button" data-action="change-log-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/trust">${icon("shield")}Trust page</a>
        </div>
      </div>

      <div class="note mt18" id="change-log-note">${icon("file")} <b>Every build in the release record.</b> Each entry names the build, its release date, who asked and what changed. Dates are the release dates recorded with each build. Version ${esc(CHANGE_LOG_VERSION)}, last updated ${esc(CHANGE_LOG_UPDATED)}. This page reads no company record.</div>

      <div class="grid g4 mt18" id="change-log-summary">
        ${stat({ k: "Builds listed", v: String(builds.length), s: "Newest first" })}
        ${stat({ k: "Newest build", v: String(newest.id || "—"), s: String(newest.date || "") + ", " + (newest.year || 2026), tone: "accent" })}
        ${stat({ k: "Oldest build", v: String(oldest.id || "—"), s: String(oldest.date || "") + ", " + (oldest.year || 2026) })}
        ${stat({ k: "Change points", v: String(totalPoints), s: "What changed in each build" })}
      </div>

      <div class="card mt18" id="change-log-controls">
        <div class="between wrap gap10" style="align-items:flex-end">
          <label class="field" for="cl-search" style="margin:0;flex:1;min-width:220px"><span>Search the change log</span>
            <input id="cl-search" class="input" type="search" placeholder="Search a build, date or word — for example backup or tb955" autocomplete="off">
          </label>
          <span class="tiny dim" id="cl-count">${builds.length} of ${builds.length} builds</span>
        </div>
        <div class="tiny dim mt8">Requested by: ${CHANGE_LOG_REQUESTER}. Builds that were later changed still keep their original entry here; the newest build at the top holds the current state.</div>
      </div>

      <div class="col gap10 mt18" id="change-log-list">
        ${rows || `<div class="tiny dim">No builds are recorded yet.</div>`}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("shield")}Where this log points</h3></div>
        <div class="small muted">The Trust page answers the six buyer questions. The Security page lists safeguards and gaps. The Vendor list names every outside service, and the Security questionnaire answers 100 buyer questions with evidence links.</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/questionnaire">${icon("file")}Security questionnaire</a><button class="btn ghost" type="button" data-action="change-log-download">${icon("download")}Download the log (text)</button></div>
      </div>`
    };
  }
  document.addEventListener("input", (ev) => {
    if (!ev.target || ev.target.id !== "cl-search") return;
    const q = String(ev.target.value || "").trim().toLowerCase();
    const list = document.querySelectorAll("#change-log-list [data-change]");
    let shown = 0;
    list.forEach((row) => {
      const hit = !q || String(row.getAttribute("data-text") || "").includes(q);
      row.style.display = hit ? "" : "none";
      if (hit) shown += 1;
    });
    const count = document.getElementById("cl-count");
    if (count) count.textContent = `${shown} of ${list.length} builds`;
  });
  var handlersChangeLog = {
    "change-log-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "change-log-download": () => {
      if (typeof document === "undefined" || typeof Blob === "undefined") return;
      const text = changeLogText();
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tiger-striped-change-log-${CHANGE_LOG_UPDATED}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (err) {} }, 2000);
      if (typeof toast === "function") toast("Change log downloaded", `${changeLogBuilds().length} builds saved as plain text.`, "ok");
    }
  };
