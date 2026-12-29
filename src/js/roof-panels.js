  // files/js/roof-panels.js
  var PITCHES = Array.from({ length: 13 }, (_, i) => i);
  var PANEL_COPY = {
    roofing: { title: "Roof panels", noun: "roof", area: "measured roof area", squares: true, runs: true },
    siding: { title: "Wall panels", noun: "wall", area: "measured wall area", squares: true },
    stone: { title: "Wall panels", noun: "wall", area: "measured stone area" },
    solar: { title: "Array panels", noun: "array", area: "measured roof area" },
    hvac: { title: "Floor panels", noun: "floor", area: "measured floor area" },
    electrical: { title: "Floor panels", noun: "floor", area: "measured floor area" },
    plumbing: { title: "Floor panels", noun: "floor", area: "measured floor area" },
    steam: { title: "Floor panels", noun: "floor", area: "measured floor area" },
    carpentry: { title: "Floor panels", noun: "floor", area: "measured floor area" },
    drywall: { title: "Board panels", noun: "surface", area: "measured board area" }
  };
  var panelCopy = (trade) => PANEL_COPY[trade] || { title: "Area panels", noun: "area", area: "measured area" };
  var SHAPES = {
    rectangle: {
      label: "Rectangle",
      note: "Length \xD7 width",
      dims: [["a", "Length"], ["b", "Width"]]
    },
    gable: {
      label: "Gable",
      note: "Length \xD7 width \xB7 two slopes",
      dims: [["a", "Length"], ["b", "Width"]]
    },
    shed: {
      label: "Shed",
      note: "Length \xD7 width \xB7 one slope",
      dims: [["a", "Length"], ["b", "Width"]]
    },
    triangle: {
      label: "Triangle",
      note: "Base \xD7 height \xF7 2",
      dims: [["a", "Base"], ["b", "Height"]]
    },
    hip: {
      label: "Hip",
      note: "Bottom + top \xF7 2 \xD7 height",
      dims: [["a", "Bottom length"], ["b", "Top length"], ["c", "Height"]]
    },
    valley: {
      label: "Valley",
      note: "Valley section \xB7 base \xD7 height \xF7 2",
      dims: [["a", "Base"], ["b", "Height"]]
    }
  };
  var ROOF_PANEL_SHAPES = Object.entries(SHAPES).map(([id, s2]) => ({ id, label: s2.label, note: s2.note }));
  var newRoofPanel = (trade = "roofing") => ({
    id: uid("RP"),
    shape: "rectangle",
    pitch: trade === "roofing" || trade === "solar" ? 6 : 0,
    a: 30,
    b: 20,
    c: 10
  });
  var pitchFactor2 = (pitch) => {
    const p = Math.max(0, Math.min(24, Number(pitch) || 0));
    return Math.sqrt(1 + (p / 12) ** 2);
  };
  var panelPlanArea = (panel = {}) => {
    const a = Math.max(0, Number(panel.a) || 0);
    const b = Math.max(0, Number(panel.b) || 0);
    const c = Math.max(0, Number(panel.c) || 0);
    if (panel.shape === "triangle" || panel.shape === "valley") return a * b / 2;
    if (panel.shape === "hip") return (a + b) / 2 * c;
    return a * b;
  };
  var panelArea = (panel = {}) => round2(panelPlanArea(panel) * pitchFactor2(panel.pitch));
  var panelsTotal = (panels = []) => round2((panels || []).reduce((sum8, p) => sum8 + panelArea(p), 0));
  var panelsPitch = (panels = []) => {
    let area = 0;
    let weighted = 0;
    (panels || []).forEach((p) => {
      const a = panelArea(p);
      if (!(a > 0)) return;
      area += a;
      weighted += a * (Number(p.pitch) || 6);
    });
    return area ? Math.max(2, Math.min(12, Math.round(weighted / area))) : 6;
  };
  var ROOF_RUN_FIELDS = [
    ["eavesLF", "Eaves"],
    ["rakesLF", "Rakes"],
    ["ridgeLF", "Ridge"],
    ["hipLF", "Hips"],
    ["valleyLF", "Valleys"]
  ];
  var autoRuns = (panels = []) => {
    let eavesLF = 0;
    let rakesLF = 0;
    let ridgeLF = 0;
    let hipLF = 0;
    let valleyLF = 0;
    (panels || []).forEach((panel) => {
      const a = Math.max(0, Number(panel.a) || 0);
      const b = Math.max(0, Number(panel.b) || 0);
      const c = Math.max(0, Number(panel.c) || 0);
      const f = pitchFactor2(panel.pitch);
      if (panel.shape === "triangle") {
        eavesLF += a;
        rakesLF += 2 * Math.hypot(a / 2, b * f);
      } else if (panel.shape === "hip") {
        eavesLF += a;
        ridgeLF += b;
        hipLF += 2 * Math.hypot((a - b) / 2, c * f);
      } else if (panel.shape === "valley") {
        eavesLF += a;
        valleyLF += 2 * Math.hypot(a / 2, b * f);
      } else if (panel.shape === "gable") {
        eavesLF += 2 * a;
        ridgeLF += a;
        rakesLF += 2 * b * f;
      } else if (panel.shape === "shed") {
        eavesLF += a;
        rakesLF += 2 * b * f;
      } else {
        eavesLF += a;
        ridgeLF += a;
        rakesLF += 2 * b * f;
      }
    });
    return {
      eavesLF: Math.round(eavesLF),
      rakesLF: Math.round(rakesLF),
      ridgeLF: Math.round(ridgeLF),
      hipLF: Math.round(hipLF),
      valleyLF: Math.round(valleyLF)
    };
  };
  var shapeOptions = (selected) => ROOF_PANEL_SHAPES.map((s2) => `<option value="${s2.id}"${s2.id === selected ? " selected" : ""}>${esc(s2.label)}</option>`).join("");
  var pitchOptions = (selected) => PITCHES.map((p) => `<option value="${p}"${Number(selected) === p ? " selected" : ""}>${p ? `${p}/12` : "0/12 \xB7 level"}</option>`).join("");
  var dimField = (panel, key, label) => `
  <label><span>${esc(label)} (ft)</span>
    <input data-rp-field="${key}" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(panel[key] ?? "")}" aria-label="${esc(label)} in feet">
  </label>`;
  var ftLabel = (value) => `${round2(Number(value) || 0)} ft`;
  var dimLabel = (key, x, y, panel, extra = "") => `<text data-rp-svg="${key}" x="${x}" y="${y}" text-anchor="middle" fill="var(--text)" font-size="8.4" font-weight="650" paint-order="stroke" stroke="var(--bg)" stroke-width="2.2" stroke-linejoin="round"${extra}>${esc(ftLabel(panel[key]))}</text>`;
  var diagram = (shapeId, panel = {}) => {
    const common = 'fill="rgba(226,149,63,.12)" stroke="var(--tiger)" stroke-width="2" stroke-linejoin="round"';
    const guide = 'fill="none" stroke="var(--dim)" stroke-width="1.2" stroke-dasharray="3 3"';
    if (shapeId === "triangle") {
      return `<svg viewBox="0 0 120 76" role="img" aria-label="Triangle panel"><polygon points="60,10 106,64 14,64" ${common}/><path d="M60 10v54" ${guide}/>${dimLabel("b", 66, 40, panel)}${dimLabel("a", 60, 73, panel)}</svg>`;
    }
    if (shapeId === "hip") {
      return `<svg viewBox="0 0 120 76" role="img" aria-label="Hip panel"><polygon points="36,12 84,12 106,64 14,64" ${common}/><path d="M60 12v52" ${guide}/>${dimLabel("b", 60, 9, panel)}${dimLabel("a", 60, 73, panel)}${dimLabel("c", 66, 40, panel)}</svg>`;
    }
    if (shapeId === "valley") {
      return `<svg viewBox="0 0 120 76" role="img" aria-label="Valley panel"><polygon points="60,10 106,64 14,64" ${common}/><path d="M60 10v54" stroke="var(--warn)" stroke-width="2" stroke-dasharray="4 3"/>${dimLabel("b", 66, 40, panel)}${dimLabel("a", 60, 73, panel)}</svg>`;
    }
    if (shapeId === "shed") {
      return `<svg viewBox="0 0 120 76" role="img" aria-label="Shed panel"><path d="M18 52 L102 18 L102 64 L18 72 Z" ${common}/><path d="M18 52l84-34" stroke="var(--warn)" stroke-width="1.6" stroke-dasharray="4 3"/>${dimLabel("a", 60, 73, panel)}${dimLabel("b", 111, 44, panel, ' transform="rotate(90 111 44)"')}</svg>`;
    }
    if (shapeId === "gable") {
      return `<svg viewBox="0 0 120 76" role="img" aria-label="Gable panel"><rect x="16" y="14" width="88" height="50" rx="2" ${common}/><path d="M16 39h88" stroke="var(--tiger)" stroke-width="2"/><path d="M16 14l14-8h88l-14 8M104 14l14-8v50l-14 8" ${guide}/>${dimLabel("a", 60, 73, panel)}${dimLabel("b", 110, 44, panel, ' transform="rotate(90 110 44)"')}</svg>`;
    }
    return `<svg viewBox="0 0 120 76" role="img" aria-label="Rectangle panel"><rect x="16" y="14" width="88" height="50" rx="2" ${common}/><path d="M16 14l14-8h88l-14 8M104 14l14-8v50l-14 8" ${guide}/>${dimLabel("a", 60, 73, panel)}${dimLabel("b", 110, 44, panel, ' transform="rotate(90 110 44)"')}</svg>`;
  };
  var panelHtml = (panel, i) => {
    const shape = SHAPES[panel.shape] || SHAPES.rectangle;
    return `
  <div class="rp-panel" data-rp-panel="${esc(panel.id)}">
    <div class="rp-top">
      <div class="rp-figure">${diagram(panel.shape, panel)}<span>${esc(shape.label)}</span></div>
      <span class="rp-num">${i + 1}</span>
      <label class="rp-select"><span>Shape</span><select data-rp-field="shape" aria-label="Section shape">${shapeOptions(panel.shape)}</select></label>
      <label class="rp-select"><span>Pitch</span><select data-rp-field="pitch" aria-label="Section pitch">${pitchOptions(panel.pitch)}</select></label>
      <span class="rp-area"><b data-rp-area>${numFmt(panelArea(panel))}</b> <span>sq ft</span></span>
      <button class="btn xs ghost rp-remove" type="button" data-rp-remove="${esc(panel.id)}" aria-label="Remove section ${i + 1}">\xD7</button>
    </div>
    <div class="rp-dims">
      ${shape.dims.map(([key, label]) => dimField(panel, key, label)).join("")}
    </div>
    <div class="rp-note">${esc(shape.note)} \xB7 ${panel.pitch ? "pitch adds the slope to the plan area" : "level section, measured flat"}</div>
  </div>`;
  };
  var roofPanelsHtml = (panels = [], { scope = "est", runs = {}, trade = "roofing" } = {}) => {
    const list2 = Array.isArray(panels) ? panels : [];
    const total = panelsTotal(list2);
    const copy2 = panelCopy(trade);
    return `
  <div class="rp" data-roof-panels data-rp-scope="${esc(scope)}">
    <div class="rp-head">
      <div>
        <div class="eyebrow">${esc(copy2.title)}</div>
        <div class="tiny dim">Add each section in feet. Choose its shape and pitch; the panel total becomes the ${esc(copy2.area)}.</div>
      </div>
      <button class="btn xs primary" type="button" data-rp-add>${icon("plus")}Add section</button>
    </div>
    ${list2.length ? `<div class="rp-list">${list2.map(panelHtml).join("")}</div>` : `<div class="rp-empty">No sections yet. Add the first ${esc(copy2.noun)} section to start the measurement.</div>`}
    <div class="rp-total">
      <div>
        <span class="tiny dim">Panel total</span>
        <b data-rp-total>${numFmt(total)}</b> <span>sq ft</span>
        ${copy2.squares ? `<span class="tiny dim">\xB7 <span data-rp-squares>${numFmt(total / 100)}</span> squares</span>` : ""}
      </div>
      <button class="btn sm subtle" type="button" data-rp-apply ${total > 0 ? "" : "disabled"}>${icon("ruler")}Use panel total</button>
    </div>
    ${list2.length && copy2.runs ? `<div class="rp-runs">
      <div class="rp-runs-head"><span>Edge runs (LF)</span><span class="tiny dim">Blank uses the panel estimate \xB7 type your tape measurement to override</span></div>
      <div class="rp-run-grid">${ROOF_RUN_FIELDS.map(([key, label]) => `
        <label class="rp-run-field"><span>${label} (LF)</span>
          <input data-rp-run="${key}" type="number" inputmode="decimal" min="0" step="1" value="${runs[key] == null || runs[key] === "" ? "" : esc(runs[key])}" placeholder="${autoRuns(list2)[key] || 0}" aria-label="${label} run in feet">
          <em data-rp-auto="${key}">Auto ${numFmt(autoRuns(list2)[key])} LF</em>
        </label>`).join("")}</div>
    </div>` : ""}
  </div>`;
  };
  var readRoofRuns = (scope, panels = []) => {
    const root = document.querySelector(`[data-roof-panels][data-rp-scope="${scope}"]`);
    const auto = autoRuns(panels);
    const out = {};
    ROOF_RUN_FIELDS.forEach(([key]) => {
      const el = root?.querySelector(`[data-rp-run="${key}"]`);
      const typed = el ? el.value : "";
      out[key] = typed === "" ? auto[key] : Math.max(0, Math.round(Number(typed) || 0));
    });
    return out;
  };
  var refreshRoofPanelTotals = (scope, panels = []) => {
    const root = document.querySelector(`[data-roof-panels][data-rp-scope="${scope}"]`);
    if (!root) return;
    (panels || []).forEach((p) => {
      const row2 = root.querySelector(`[data-rp-panel="${p.id}"]`);
      const label = row2?.querySelector("[data-rp-area]");
      if (label) label.textContent = numFmt(panelArea(p));
      row2?.querySelectorAll("[data-rp-svg]").forEach((el) => {
        const key = el.getAttribute("data-rp-svg");
        el.textContent = ftLabel(p[key]);
      });
    });
    const total = panelsTotal(panels);
    const totalEl = root.querySelector("[data-rp-total]");
    const squaresEl = root.querySelector("[data-rp-squares]");
    const apply2 = root.querySelector("[data-rp-apply]");
    if (totalEl) totalEl.textContent = numFmt(total);
    if (squaresEl) squaresEl.textContent = numFmt(total / 100);
    if (apply2) apply2.disabled = !(total > 0);
    const auto = autoRuns(panels);
    ROOF_RUN_FIELDS.forEach(([key]) => {
      const input = root.querySelector(`[data-rp-run="${key}"]`);
      if (input) input.placeholder = String(auto[key] || 0);
      const note = root.querySelector(`[data-rp-auto="${key}"]`);
      if (note) note.textContent = `Auto ${numFmt(auto[key])} LF`;
    });
  };
  var roofPanelShape = (shape) => SHAPES[shape] || SHAPES.rectangle;

