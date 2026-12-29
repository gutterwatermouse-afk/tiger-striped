  // files/js/trade-measure.js
  var AREA = "area";
  var TRADE_MEASURE = {
    siding: {
      title: "Wall measurement",
      add: "Add a wall",
      noun: "wall",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Measured wall area",
      dims: [["a", "Length (ft)"], ["b", "Height (ft)"]],
      openings: true,
      note: "Measure each wall outside face, length \xD7 height, then take the windows and doors off. Siding, wrap, starter, corners and trim all follow the net wall area."
    },
    stone: {
      title: "Stone area measurement",
      add: "Add a wall",
      noun: "wall",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Measured stone area",
      dims: [["a", "Length (ft)"], ["b", "Height (ft)"]],
      openings: true,
      note: "Measure the face of each stone wall, then subtract the openings. Lath, scratch coat, ties, weep screed and stone all follow the net face area."
    },
    solar: {
      title: "Array roof measurement",
      add: "Add a roof face",
      noun: "roof face",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Usable roof area",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      pitch: true,
      note: "Measure each roof face the array can use, length \xD7 width, and set its pitch so the sloped area is right. Panels, kW, racking, wiring and permits all follow the usable roof area."
    },
    hvac: {
      title: "Conditioned area measurement",
      add: "Add a room or area",
      noun: "room",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Conditioned floor area",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      note: "Measure every room the system conditions, length \xD7 width, and add a row for each floor. Heat loss sizes the furnace and 600 sq ft per ton sizes the cooling."
    },
    electrical: {
      title: "Floor area measurement",
      add: "Add a room or area",
      noun: "room",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Finished floor area",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      note: "Measure the finished floor room by room. One branch circuit per 70 sq ft sets the circuit count, and the service, devices, smoke/CO and permit follow from it."
    },
    plumbing: {
      title: "Floor area measurement",
      add: "Add a room or area",
      noun: "room",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Finished floor area",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      note: "Measure the finished floor room by room. About one fixture per 190 sq ft plus the kitchen and laundry sets the fixture count, and the pipe, heater and permit follow from it."
    },
    steam: {
      title: "Heated area measurement",
      add: "Add a room or area",
      noun: "room",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Heated floor area",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      note: "Measure the floor the system heats, room by room. One zone per 750 sq ft plus the boiler zone sets the zone count, and the boiler, loops, controls and permit follow from it."
    },
    carpentry: {
      title: "Floor area measurement",
      add: "Add a floor or area",
      noun: "floor",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Floor area framed",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      note: "Measure the floor the frame carries, basement to roof, one row per level. Studs, joists, beams, sheathing, trusses, connectors and the permit all follow the framed area."
    },
    drywall: {
      title: "Board area measurement",
      add: "Add a wall, ceiling or room",
      noun: "surface",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Board area",
      dims: [["a", "Length (ft)"], ["b", "Height (ft)"]],
      note: "Measure the surface that gets boarded, length \xD7 height, one row per wall, ceiling or room. Sheets, compound, tape, bead, screws, texture and the bin follow the board area."
    },
    welding: {
      title: "Weld measurement",
      add: "Add a joint",
      noun: "joint",
      mode: "weld",
      unit: "weld inches",
      totalLabel: "Finished weld length",
      dims: [["a", "Weld length (in)"], ["passes", "Passes"]],
      note: "Measure each joint in inches and the number of passes it takes. Steel, filler, gas, discs, qualification, NDT, machine time and mobilisation all follow the finished weld length."
    },
    windows: {
      title: "Opening measurement",
      add: "Add an opening",
      noun: "opening",
      mode: "openings",
      unit: "openings",
      totalLabel: "Openings",
      dims: [["a", "Width (ft)"], ["b", "Height (ft)"]],
      note: "Measure each window or door and count how many are the same size. Openings, not glass, set the price: capping, casing, flashing, foam, sealant, screens and disposal follow the count; a permit allowance is added only where the opening, egress or envelope changes."
    },
    eavestrough: {
      title: "Trough run measurement",
      add: "Add a run",
      noun: "run",
      mode: "linear",
      unit: "linear ft",
      totalLabel: "Trough run",
      dims: [["a", "Run (ft)"]],
      note: "Measure along the fascia, corner to corner, and count how many runs are the same length. Coil, hangers, downspouts, outlets, elbows, corners, caps and sealant follow the trough run."
    },
    painting: {
      title: "Painting area measurement",
      add: "Add a wall or ceiling",
      noun: "surface",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Painting area",
      dims: [["a", "Length (ft)"], ["b", "Height (ft)"]],
      openings: true,
      note: "Measure each wall and ceiling, length \xD7 height, then take the openings off. Coat count, paint volume, tape, masking, caulk, prep and cleanup follow the painted area."
    },
    insulation: {
      title: "Insulation area measurement",
      add: "Add an area",
      noun: "area",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Area to insulate",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      note: "Measure the attic floor, wall or ceiling that gets insulated, length \xD7 width, one row per area. Insulation volume, air-seal cans, baffles, hatch cover, membrane and disposal follow the area."
    },
    concrete: {
      title: "Slab area measurement",
      add: "Add a slab",
      noun: "slab",
      mode: AREA,
      unit: "sq ft",
      totalLabel: "Slab area",
      dims: [["a", "Length (ft)"], ["b", "Width (ft)"]],
      note: "Measure each slab, length \xD7 width. Concrete volume, mesh, granular base, forms, sealer and curing all follow the slab area \u2014 measure the slab, not the yard."
    }
  };
  var measureConfig = (trade = "siding") => TRADE_MEASURE[trade] || null;
  var blankMeasure = () => ({ rows: [], openings: [] });
  var newMeasureRow = (trade = "siding") => {
    const c = measureConfig(trade);
    const row2 = { id: uid("TM"), a: c?.mode === "openings" ? 3 : c?.mode === "weld" ? 100 : c?.mode === "linear" ? 60 : 20, count: 1 };
    if (c?.mode !== "linear") row2.b = c?.mode === "openings" ? 5 : c?.mode === "weld" ? 0 : 10;
    if (c?.mode === "weld") row2.passes = 1;
    if (c?.pitch) row2.pitch = 6;
    return row2;
  };
  var newOpeningRow = () => ({ id: uid("TO"), w: 3, h: 5, count: 1 });
  var num = (value) => Math.max(0, Number(value) || 0);
  var measureRowArea = (trade, row2 = {}) => {
    const c = measureConfig(trade);
    const count = Math.max(1, Math.round(num(row2.count) || 1));
    if (c?.mode === "weld") return round2(num(row2.a) * Math.max(1, Math.round(num(row2.passes) || 1)));
    if (c?.mode === "linear") return round2(num(row2.a) * count);
    const slope = c?.pitch ? pitchFactor2(row2.pitch) : 1;
    return round2(num(row2.a) * num(row2.b) * count * slope);
  };
  var measureOpeningsArea = (measure = {}) => round2((measure.openings || []).reduce((n4, o) => n4 + num(o.w) * num(o.h) * Math.max(1, Math.round(num(o.count) || 1)), 0));
  var measureValue = (trade, measure = {}) => {
    const c = measureConfig(trade);
    if (!c) return 0;
    const rows = Array.isArray(measure.rows) ? measure.rows : [];
    if (c.mode === "openings") return rows.reduce((n4, r) => n4 + Math.max(1, Math.round(num(r.count) || 1)), 0);
    if (c.mode === "weld" || c.mode === "linear") return Math.round(rows.reduce((n4, r) => n4 + measureRowArea(trade, r), 0));
    const gross = round2(rows.reduce((n4, r) => n4 + measureRowArea(trade, r), 0));
    return Math.round(Math.max(0, gross - (c.openings ? measureOpeningsArea(measure) : 0)));
  };
  var measureUnit = (trade) => measureConfig(trade)?.unit || "sq ft";
  var measureMinimum = (trade) => {
    const mode = measureConfig(trade)?.mode;
    if (mode === "openings") return 1;
    if (mode === "linear" || mode === "weld") return 10;
    return 50;
  };
  var rowHtml = (trade, row2, index19) => {
    const c = measureConfig(trade);
    return `<div class="rp-panel" data-tm-row="${esc(row2.id)}">
    <div class="rp-top">
      <span class="rp-num">${index19 + 1}</span>
      <div class="rp-figs">
        ${c.dims.map(([key, label]) => `<label><span>${esc(label)}</span><input data-tm-field="${key}" type="number" inputmode="decimal" min="0" step="${key === "passes" ? "1" : "0.5"}" value="${esc(row2[key] ?? "")}"></label>`).join("")}
        ${c.mode === "weld" || c.mode === "openings" ? "" : `<label><span>How many</span><input data-tm-field="count" type="number" inputmode="numeric" min="1" step="1" value="${esc(row2.count ?? 1)}"></label>`}
        ${c.mode === "openings" ? `<label><span>How many</span><input data-tm-field="count" type="number" inputmode="numeric" min="1" step="1" value="${esc(row2.count ?? 1)}"></label>` : ""}
        ${c.pitch ? `<label><span>Pitch</span><select data-tm-field="pitch">${Array.from({ length: 13 }, (_, p) => `<option value="${p}"${Number(row2.pitch) === p ? " selected" : ""}>${p ? `${p}/12` : "level"}</option>`).join("")}</select></label>` : ""}
      </div>
      <span class="rp-area"><b data-tm-rowarea="${esc(row2.id)}">${numFmt(measureRowArea(trade, row2))}</b> <span>${esc(c.mode === "openings" ? "sq ft rough" : c.unit)}</span></span>
      <button class="btn xs ghost rp-remove" type="button" data-tm-remove="${esc(row2.id)}" aria-label="Remove ${esc(c.noun)} ${index19 + 1}">\xD7</button>
    </div>
    <div class="rp-note">${esc(c.mode === "openings" ? "Width \xD7 height is the rough opening, for the size check. The count is what the job is priced on." : c.mode === "weld" ? "Length \xD7 passes gives the finished weld inches for this joint." : c.mode === "linear" ? "Run length \xD7 how many runs of that length." : "Length \xD7 width (or height) \xD7 how many, in feet.")}</div>
  </div>`;
  };
  var openingHtml = (opening2, index19) => `<div class="rp-panel" data-tm-opening="${esc(opening2.id)}">
    <div class="rp-top">
      <span class="rp-num">\u2212${index19 + 1}</span>
      <div class="rp-figs">
        <label><span>Width (ft)</span><input data-tm-ofield="w" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(opening2.w ?? "")}"></label>
        <label><span>Height (ft)</span><input data-tm-ofield="h" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(opening2.h ?? "")}"></label>
        <label><span>How many</span><input data-tm-ofield="count" type="number" inputmode="numeric" min="1" step="1" value="${esc(opening2.count ?? 1)}"></label>
      </div>
      <span class="rp-area"><b data-tm-oarea="${esc(opening2.id)}">${numFmt(num(opening2.w) * num(opening2.h) * Math.max(1, Math.round(num(opening2.count) || 1)))}</b> <span>sq ft</span></span>
      <button class="btn xs ghost rp-remove" type="button" data-tm-oremove="${esc(opening2.id)}" aria-label="Remove opening ${index19 + 1}">\xD7</button>
    </div>
    <div class="rp-note">Windows and doors are taken off the measured surface area, so the material is ordered for the surface that actually gets covered.</div>
  </div>`;
  var measureHtml = (trade, measure = {}, { scope = "wo" } = {}) => {
    const c = measureConfig(trade);
    if (!c) return "";
    const m = measure && typeof measure === "object" ? measure : blankMeasure();
    const rows = Array.isArray(m.rows) ? m.rows : [];
    const openings = Array.isArray(m.openings) ? m.openings : [];
    const value = measureValue(trade, m);
    const gross = round2(rows.reduce((n4, r) => n4 + measureRowArea(trade, r), 0));
    return `<div class="rp" data-trade-measure data-tm-scope="${esc(scope)}" data-tm-trade="${esc(trade)}">
    <div class="rp-head">
      <div>
        <div class="eyebrow">${esc(c.title)}</div>
        <div class="tiny dim">${esc(c.note)}</div>
      </div>
      <button class="btn xs primary" type="button" data-tm-add>${icon("plus")}${esc(c.add)}</button>
    </div>
    ${rows.length ? `<div class="rp-list">${rows.map((r, i) => rowHtml(trade, r, i)).join("")}</div>` : `<div class="rp-empty">No measurements yet. ${esc(c.add)} to start measuring the ${esc(c.noun)}.</div>`}
    ${c.openings ? `<div class="rp-runs">
      <div class="rp-runs-head"><span>Windows and doors \u2014 taken off the area</span><button class="btn xs ghost" type="button" data-tm-oadd>${icon("plus")}Add an opening</button></div>
      ${openings.length ? `<div class="rp-list">${openings.map(openingHtml).join("")}</div>` : `<div class="rp-empty">No openings yet. Add each window or door once and set how many are that size.</div>`}
    </div>` : ""}
    <div class="rp-total">
      <div>
        <span class="tiny dim">${esc(c.totalLabel)}</span>
        <b data-tm-total>${numFmt(value)}</b> <span>${esc(c.unit)}</span>
        ${c.mode === AREA && c.openings ? `<span class="tiny dim">\xB7 <span data-tm-gross>${numFmt(gross)}</span> gross \u2212 <span data-tm-oparea>${numFmt(measureOpeningsArea(m))}</span> openings</span>` : ""}
        ${c.mode === AREA && !c.openings && (trade === "roofing" || trade === "siding") ? `<span class="tiny dim">\xB7 <span data-tm-squares>${numFmt(gross / 100)}</span> squares</span>` : ""}
        ${c.mode === "openings" ? `<span class="tiny dim">\xB7 <span data-tm-warea>${numFmt(gross)}</span> sq ft of rough opening</span>` : ""}
      </div>
      <button class="btn sm subtle" type="button" data-tm-apply ${value > 0 ? "" : "disabled"}>${icon("ruler")}Use measured ${esc(c.unit)}</button>
    </div>
  </div>`;
  };
  var refreshMeasureTotals = (scope, trade, measure = {}) => {
    const root = document.querySelector(`[data-trade-measure][data-tm-scope="${scope}"]`);
    if (!root) return;
    const c = measureConfig(trade);
    if (!c) return;
    (measure.rows || []).forEach((row2) => {
      const el = root.querySelector(`[data-tm-rowarea="${row2.id}"]`);
      if (el) el.textContent = numFmt(measureRowArea(trade, row2));
    });
    (measure.openings || []).forEach((o) => {
      const el = root.querySelector(`[data-tm-oarea="${o.id}"]`);
      if (el) el.textContent = numFmt(round2(num(o.w) * num(o.h) * Math.max(1, Math.round(num(o.count) || 1))));
    });
    const value = measureValue(trade, measure);
    const gross = round2((measure.rows || []).reduce((n4, r) => n4 + measureRowArea(trade, r), 0));
    const total = root.querySelector("[data-tm-total]");
    const grossEl = root.querySelector("[data-tm-gross]");
    const openEl = root.querySelector("[data-tm-oparea]");
    const squaresEl = root.querySelector("[data-tm-squares]");
    const wareaEl = root.querySelector("[data-tm-warea]");
    const apply2 = root.querySelector("[data-tm-apply]");
    if (total) total.textContent = numFmt(value);
    if (grossEl) grossEl.textContent = numFmt(gross);
    if (openEl) openEl.textContent = numFmt(measureOpeningsArea(measure));
    if (squaresEl) squaresEl.textContent = numFmt(gross / 100);
    if (wareaEl) wareaEl.textContent = numFmt(gross);
    if (apply2) apply2.disabled = !(value > 0);
  };

