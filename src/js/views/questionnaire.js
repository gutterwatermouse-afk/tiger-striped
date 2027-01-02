  // files/js/views/questionnaire.js
  /* The security questionnaire pack: 100 buyer questions answered once from
     the facts this build holds, with evidence links and gaps named plainly.
     The same pack downloads from /api/questionnaire.txt and .csv. */
  var questionnaireData = null;
  var questionnaireRequested = false;
  var questionnaireFailed = false;
  function loadQuestionnaire(force) {
    if (force) {
      questionnaireRequested = false;
      questionnaireFailed = false;
    }
    if (questionnaireData || questionnaireRequested) return;
    if (typeof fetch !== "function") return;
    questionnaireRequested = true;
    fetch("/api/questionnaire", { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data && data.ok) {
          questionnaireData = data;
          questionnaireFailed = false;
        } else questionnaireFailed = true;
      })
      .catch(() => { questionnaireFailed = true; })
      .finally(() => { render(); });
  }
  function askQuestionnaire() {
    if (!String(location.hash || "").startsWith("#/questionnaire")) return;
    loadQuestionnaire(false);
  }
  function questionnairePage() {
    if (!questionnaireData && !questionnaireRequested) loadQuestionnaire(false);
    const d = questionnaireData;
    if (!d) {
      return {
        title: "Security questionnaire",
        eyebrow: "Tiger Striped",
        html: `<div class="page-head"><div><h1>${icon("file")}Security questionnaire</h1><div class="lede">The 100 questions a buyer sends, answered once with links to the evidence and the gaps named.</div></div></div>
        <div class="card mt18" id="questionnaire-page">${questionnaireFailed ? `<div class="note warn">${icon("alert")}The security questionnaire could not be read from the office. <button class="btn ghost sm ml10" data-action="questionnaire-retry">Try again</button></div>` : `<div class="small muted">Reading the security questionnaire from the office…</div>`}</div>`,
      };
    }
    const questions = Array.isArray(d.questions) ? d.questions : [];
    const sections = Array.isArray(d.sections) ? d.sections : [];
    const summary = d.summary && typeof d.summary === "object" ? d.summary : {};
    const row = (one) => `<tr data-questionnaire-question="${esc(one.id)}">
      <td data-label="Ref"><b>${esc(one.id)}</b><div class="mt6">${one.gap ? badge("Gap named", "warn") : badge("Answered", "ok")}</div></td>
      <td data-label="Question"><b>${esc(one.question)}</b></td>
      <td data-label="Answer" class="small">${esc(one.answer)}</td>
      <td data-label="Evidence" class="small">${(Array.isArray(one.evidence) ? one.evidence : []).map((link) => `<a class="btn xs ghost" href="${esc(link.href)}">${esc(link.label)}</a>`).join(" ")}</td>
    </tr>`;
    const sectionCard = (section) => {
      const rows = questions.filter((one) => one.section === section.id);
      return `<div class="card mt18" data-questionnaire-section="${esc(section.id)}">
        <div class="card-head"><h3>${icon("file")}${esc(section.title)}</h3>${badge(`${rows.length} questions`, "muted")}</div>
        <div class="small muted">${esc(section.lede || "")}</div>
        <div class="tbl-wrap mt10"><table class="tbl compact">
          <thead><tr><th>Ref</th><th>Question</th><th>Answer</th><th>Evidence</th></tr></thead>
          <tbody>${rows.map(row).join("")}</tbody>
        </table></div>
      </div>`;
    };
    return {
      title: "Security questionnaire",
      eyebrow: "Tiger Striped",
      html: `
      <div class="page-head" id="questionnaire-page">
        <div><h1>${icon("file")}Security questionnaire</h1><div class="lede">The 100 questions a buyer sends, answered once with links to the evidence and the gaps named.</div></div>
        <div class="actions">
          <a class="btn primary" href="/api/questionnaire.csv" download id="questionnaire-csv">${icon("download")}Download CSV</a>
          <a class="btn ghost" href="/api/questionnaire.txt" download id="questionnaire-txt">${icon("download")}Download text</a>
          <button class="btn ghost" type="button" data-action="questionnaire-print">${icon("file")}Print</button>
          <a class="btn subtle" href="#/trust">${icon("shield")}Trust page</a>
        </div>
      </div>

      <div class="note mt18" id="questionnaire-note">${icon("file")} <b>${esc(String(summary.total || questions.length))} questions, ${esc(String(summary.gaps || 0))} gaps named.</b> Every answer describes what this build really holds and links to the evidence. Answers marked Gap named are things this build does not hold yet. It is not a claim of SOC 2 or an outside penetration test, and it is not legal advice. Version ${esc(d.version || "1")}, last updated ${esc(d.updated || "")}.</div>

      <div class="grid g4 mt18" id="questionnaire-summary">
        ${stat({ k: "Questions", v: String(summary.total || questions.length), s: "Each with evidence links" })}
        ${stat({ k: "Sections", v: String(summary.sections || sections.length), s: "Grouped by topic" })}
        ${stat({ k: "Gaps named", v: String(summary.gaps || 0), s: "Marked Gap named" })}
        ${stat({ k: "Answered", v: String(summary.answered || 0), s: "Backed by this build" })}
      </div>

      <div class="card mt18" id="questionnaire-links">
        <div class="card-head"><h3>${icon("shield")}Where to find the evidence</h3></div>
        <div class="small muted">Public pages open without a sign-in. Office screens such as Audit trail, Access review, Roles and Erasure open after an administrator signs in. The Trust page answers the six buyer questions; this pack answers the full list.</div>
        <div class="btn-row mt12"><a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a><a class="btn ghost" href="#/security">${icon("shield")}Security page</a><a class="btn ghost" href="#/dpa">${icon("file")}Data agreement</a><a class="btn ghost" href="#/vendors">${icon("file")}Vendor list</a><a class="btn ghost" href="#/location">${icon("cloud")}Data location note</a><a class="btn ghost" href="#/status">${icon("cloud")}Status</a><a class="btn ghost" href="#/change-log">${icon("file")}Change log</a><a class="btn ghost" href="/api/questionnaire.txt" download>${icon("download")}Download the pack (text)</a></div>
      </div>

      <div id="questionnaire-sections">
        ${sections.map(sectionCard).join("")}
      </div>

      <div class="card mt18">
        <div class="card-head"><h3>${icon("download")}Take the pack with you</h3></div>
        <div class="small muted">The CSV opens in a spreadsheet with one row per question. The text file is the same pack in plain words.</div>
        <div class="btn-row mt12"><a class="btn primary" href="/api/questionnaire.csv" download>${icon("download")}Download CSV</a><a class="btn ghost" href="/api/questionnaire.txt" download>${icon("download")}Download text</a><button class="btn ghost" type="button" data-action="questionnaire-print">${icon("file")}Print</button></div>
      </div>`,
    };
  }
  var handlersQuestionnaire = {
    "questionnaire-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "questionnaire-retry": () => {
      questionnaireData = null;
      questionnaireRequested = false;
      questionnaireFailed = false;
      loadQuestionnaire(true);
      render();
    },
  };
