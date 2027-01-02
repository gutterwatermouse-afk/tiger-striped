  // files/js/views/accessibility.js
  /* Accessibility statement (E5, first part): what works today, the honest gaps
     and how to get help. Public and read-only; reads no customer record. */
  function accessibilityPage() {
    return {
      title: "Accessibility statement",
      eyebrow: "Tiger Striped",
      html: `
      <div id="accessibility-page">
      <div class="page-head">
        <div><h1>${icon("access")}Accessibility statement</h1><div class="lede">Tiger Striped aims to meet WCAG 2.2 AA. This page says what works today, what is still a gap and how to get help.</div></div>
        <div class="actions">
          <button class="btn ghost" type="button" data-action="accessibility-print" id="accessibility-print-btn">${icon("file")}Print</button>
          <a class="btn subtle" href="#/support" id="accessibility-settings-link">${icon("settings")}Accessibility settings</a>
        </div>
      </div>

      <div class="note mt18" id="accessibility-note">${icon("shield")} <b>This statement is a work in progress, not an independent audit certificate. No outside accessibility audit has been done yet.</b> Last reviewed Jan 1, 2027.</div>

      <div class="grid g4 mt18" id="accessibility-summary">
        ${stat({ k: "Target", v: "WCAG 2.2 AA", s: "The level we build toward", tone: "accent" })}
        ${stat({ k: "Keyboard", v: "Skip link and focus ring", s: "On app pages, including public pages" })}
        ${stat({ k: "Display settings", v: "Text, contrast, motion", s: "Save on this browser from Support" })}
        ${stat({ k: "Outside audit", v: "Not done yet", s: "No VPAT or conformance report yet", tone: "warn" })}
      </div>

      <div class="card mt18" id="accessibility-works">
        <div class="card-head"><h3>${icon("check")}What works today</h3>${badge("Built and checked", "ok")}</div>
        <div class="setup-list">
          <div class="setup-row" data-a11y-works="skip"><div><b>Skip to main content:</b> the first link on app pages jumps keyboard and screen reader users straight to the main content, without changing the page address.</div></div>
          <div class="setup-row" data-a11y-works="focus"><div><b>Visible focus:</b> links, buttons, inputs, selects and switches show a clear focus outline when reached with the keyboard.</div></div>
          <div class="setup-row" data-a11y-works="landmark"><div><b>Landmarks and headings:</b> app pages use a main landmark, a labelled navigation area and one page heading, so screen reader users can move by region and heading.</div></div>
          <div class="setup-row" data-a11y-works="switches"><div><b>Display switches:</b> Support → Accessibility turns on larger text, high contrast, reduced motion and stops the moving copper shine. Each switch has a name, an on/off state and keyboard focus; Space or Enter toggles it. The settings apply app-wide and save on this browser.</div></div>
          <div class="setup-row" data-a11y-works="names"><div><b>Names and labels:</b> form fields have labels, icon-only controls carry text alternatives where built, and status messages use live regions so they can be read aloud.</div></div>
          <div class="setup-row" data-a11y-works="phone"><div><b>Zoom and phone fit:</b> the layout reflows to a phone screen and does not scroll sideways at 390 pixels wide on the pages covered by the automated checks.</div></div>
        </div>
      </div>

      <div class="card mt18" id="accessibility-gaps">
        <div class="card-head"><h3>${icon("alert")}Gaps we have not closed yet</h3>${badge("Honest list", "warn")}</div>
        <div class="setup-list">
          ${[
            ["audit", "No independent accessibility audit, VPAT or Accessibility Conformance Report yet. This page does not claim full WCAG 2.2 AA conformance."],
            ["screenreader", "No recorded manual screen reader test yet with NVDA, JAWS or VoiceOver on every screen."],
            ["canvas", "Some complex screens (the 3D Roof Studio, maps and drawings) use pictures and canvas that do not yet have a full text description or keyboard equivalent."],
            ["drag", "Some pointer actions, such as schedule drag and drop, pinned action reordering and map pans, still need keyboard alternatives on every screen."],
            ["tables", "A few large tables and charts are not yet checked for complete header associations or readable text summaries in every theme."],
            ["contrast", "Contrast has not been measured on every colour theme, hover state and disabled state, and high contrast is a switch a person turns on rather than a guaranteed pass."],
            ["legacy", "Some older buttons and links may still be missing a clear name for assistive technology."],
          ].map(([key, text]) => `<div class="setup-row" data-a11y-gap="${esc(key)}"><div class="small">${esc(text)}</div></div>`).join("")}
        </div>
      </div>

      <div class="card mt18" id="accessibility-help">
        <div class="card-head"><h3>${icon("chat")}Get help or report a barrier</h3>${badge("Real person", "tiger")}</div>
        <div class="small muted">If a page or control blocks you, tell the office. Say which page you were on, what you tried and what assistive technology or keyboard you use. We can arrange a callback and send case records as plain text.</div>
        <div class="list support-contact mt12">
          <div class="list-item"><div class="ico">${icon("user")}</div><div class="main"><div class="t">Office line — <a href="tel:+15879146423">1-587-914-6423</a></div><div class="s">Mon–Fri 7am–7pm MT · Sat 8am–4pm MT</div></div></div>
          <div class="list-item"><div class="ico">${icon("chat")}</div><div class="main"><div class="t"><a href="mailto:office@tigerstriped.ca">office@tigerstriped.ca</a></div><div class="s">Replies within one business day</div></div></div>
          <div class="list-item"><div class="ico">${icon("support")}</div><div class="main"><div class="t">TTY or relay support</div><div class="s">Ask for accessibility support and we can arrange a callback</div></div></div>
        </div>
        <div class="btn-row mt12">
          <a class="btn primary" href="#/support">${icon("support")}Support and accessibility settings</a>
          <a class="btn ghost" href="#/trust">${icon("shield")}Trust page</a>
          <a class="btn ghost" href="#/change-log">${icon("file")}Change log</a>
        </div>
      </div>

      <div class="note mt18" id="accessibility-next">${icon("settings")} <b>Next work on accessibility:</b> an independent audit read, manual screen reader testing, keyboard paths for drag actions and text alternatives for visual tools. Progress is recorded in the Change log.</div>
      </div>`,
    };
  }
  var handlersAccessibility = {
    "accessibility-print": () => {
      if (typeof window !== "undefined" && typeof window.print === "function") window.print();
    },
    "skip-main": (id, el, event) => {
      if (event && typeof event.preventDefault === "function") event.preventDefault();
      const main = document.getElementById("view");
      if (!main) return;
      try { main.focus({ preventScroll: true }); } catch (err) { main.focus(); }
      try { main.scrollIntoView({ block: "start", behavior: "auto" }); } catch (err) { main.scrollIntoView(); }
    },
  };
