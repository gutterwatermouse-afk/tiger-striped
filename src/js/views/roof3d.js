  // files/js/views/roof3d.js
  /* 3D Roof Studio screen: the page, controls, 360-degree orbit, live blueprint panel,
     blueprint sheet, saved designs and handlers. Runs fully on this device. */
  var r3dUI = { sheet: false, shareUrl: "", address: "" };
  var r3dHasGarage = (design) => Array.isArray(design && design.footprintLoops) && design.footprintLoops.length > 1;
  var r3dEngine = null;
  var r3dRaf = 0;
  var r3dLastT = 0;
  var r3dSaveTimer = null;
  var r3dPaint = null;
  var r3Esc = (text) => r3SvgEsc(text);
  var r3dCanEdit = () => r3CanEdit();
  var r3dShareSeen = "";
  var r3dShareToken = (design) => {
    const clean = r3NormDesign(r3Clone(design));
    clean.id = "";
    clean.savedId = null;
    clean.updatedAt = "";
    const json = JSON.stringify({ kind: "tiger-roof-design", v: 1, design: clean });
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  };
  var r3dReadShare = (token) => {
    try {
      const b64 = String(token || "").replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64 + "===".slice((b64.length + 3) % 4);
      const bin = atob(pad);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      const raw = parsed && parsed.design ? parsed.design : parsed;
      if (!raw || typeof raw !== "object" || !Array.isArray(raw.cells) || !raw.cells.length) return null;
      return r3NormDesign(raw);
    } catch (err) {
      return null;
    }
  };
  var r3dLoadShared = () => {
    const m = String(location.hash || "").match(/[?&]design=([^&]+)/);
    if (!m) return;
    const token = decodeURIComponent(m[1]);
    if (token === r3dShareSeen) return;
    r3dShareSeen = token;
    const d = r3dReadShare(token);
    if (!d) { toast("That share link could not be read", "Ask for a new link from the 3D Roof Studio.", "warn"); return; }
    d.id = `R3D-${Date.now().toString(36)}`;
    d.savedId = null;
    const st = r3Store();
    st.current = d;
    r3dUI.sheet = false;
    r3dSaveNow();
    toast("Shared design opened", `${d.name} \xB7 ${r3FormLabel(d)}. Save it to add a copy to your workspace.`, "ok");
  };
  var R3D_VIEWS = {
    hero: { yaw: 0.68, pitch: 0.39, label: "3/4" },
    front: { yaw: 0, pitch: 0.2, label: "Front" },
    right: { yaw: Math.PI / 2, pitch: 0.2, label: "Right" },
    back: { yaw: Math.PI, pitch: 0.28, label: "Back" },
    left: { yaw: -Math.PI / 2, pitch: 0.2, label: "Left" },
    top: { yaw: 0, pitch: 1.47, label: "Top" },
    low: { yaw: 0.55, pitch: 0.08, label: "Low" }
  };
  var r3dFmtVal = (key, v) => {
    const n = Number(v) || 0;
    if (key === "pitch") return `${r3PitchLabel(n)} \u00b7 ${r3SlopeToDeg(n / 12).toFixed(1)}\u00b0`;
    if (key === "lowerPitch") return `${Math.round(n)}\u00b0`;
    if (key === "breakRun") return `${n.toFixed(2)} ft`;
    if (key === "overhang") return `${n.toFixed(2)} ft`;
    if (key === "wallHeight") return `${n.toFixed(1)} ft`;
    if (key === "cell") return `${n.toFixed(1)} ft`;
    if (key === "ridgeLift") return `${n > 0 ? "+" : ""}${n.toFixed(1)} ft`;
    if (key === "ridgeShiftX" || key === "ridgeShiftZ") return `${n > 0 ? "+" : ""}${n.toFixed(2)} ft`;
    return String(n);
  };
  var r3dSlider = (key, label, min, max, step, design, hint = "") => {
    const v = Number(design[key]);
    const pct = r3Clamp((v - min) / (max - min) * 100, 0, 100);
    return `<div class="r3d-range-row" style="--p:${pct.toFixed(1)}%">
      <div class="r3d-range-head"><label for="r3d-${key}">${r3Esc(label)}</label><output for="r3d-${key}" data-r3d-out="${key}">${r3dFmtVal(key, v)}</output></div>
      <input id="r3d-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-r3d-key="${key}">
      ${hint ? `<div class="r3d-range-hint">${r3Esc(hint)}</div>` : ""}
    </div>`;
  };
  var r3dFootInfoText = (design, model) => {
    const s = model.stats;
    const sat = Array.isArray(design.footprintLoops) && design.footprintLoops.length > 0;
    const head = sat ? "Satellite outline" : `${design.cells.length} cell${design.cells.length === 1 ? "" : "s"}`;
    return `${head} · ${r3FtIn(s.footprintWidthFt)} × ${r3FtIn(s.footprintDepthFt)}`;
  };
  var r3dGridHtml = (design) => {
    const set = new Set(design.cells);
    const cells = [];
    for (let r = 0; r < design.rows; r += 1) {
      for (let c = 0; c < design.cols; c += 1) {
        const key = r3CellKey(c, r);
        const on = set.has(key);
        cells.push(`<button type="button" class="r3d-cell${on ? " on" : ""}" data-r3d-cell="${key}" aria-label="Footprint cell column ${c + 1}, row ${r + 1}${on ? ", filled" : ""}" aria-pressed="${on ? "true" : "false"}"></button>`);
      }
    }
    return cells.join("");
  };
  var r3dSeg = (label, attr, options, current) => `<div class="r3d-axis-row"><span class="r3d-mini-label">${r3Esc(label)}</span><div class="r3d-seg">${options.map((o) => `<button type="button" class="${o[0] === current ? "on" : ""}" data-r3d-${attr}="${o[0]}">${r3Esc(o[1])}</button>`).join("")}</div></div>`;
  var r3dShapeIcon = (id) => {
    const wall = `<path d="M15 27 H57 V38 H15 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`;
    const open = `<svg viewBox="0 0 72 44" aria-hidden="true" focusable="false">`;
    const close = `</svg>`;
    const roof = (d) => `<path d="${d}" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (id === "gable-single") return `${open}${wall}${roof("M5 27 L36 7 L67 27 Z")}<path d="M36 7 V27" stroke="currentColor" stroke-width="1" stroke-opacity=".45"/>${close}`;
    if (id === "hip-single") return `${open}${wall}${roof("M15 8 L57 8 L68 27 L4 27 Z")}<path d="M15 8 L4 27 M57 8 L68 27" stroke="currentColor" stroke-width="1" stroke-opacity=".45"/>${close}`;
    if (id === "pyramid") return `${open}${wall}${roof("M36 6 L68 27 L4 27 Z")}<path d="M36 6 V27" stroke="currentColor" stroke-width="1" stroke-opacity=".45"/>${close}`;
    if (id === "shed") return `${open}<path d="M15 38 V26 L57 13 V38 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>${roof("M4 29 L68 6 L68 13 L4 35 Z")}${close}`;
    if (id === "flat") return `${open}${wall}<rect x="4" y="20" width="64" height="7" rx="1.6" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="1.8"/><path d="M10 20 V17 H62 V20" stroke="currentColor" stroke-width="1.4" fill="none" stroke-opacity=".55"/>${close}`;
    if (id === "mansard") return `${open}${wall}${roof("M22 7 H50 L57 17 H15 Z")}${roof("M15 17 H57 L67 27 H5 Z")}${close}`;
    if (id === "gambrel") return `${open}${wall}${roof("M4 27 L17 17 L24 7 H48 L55 17 L68 27 Z")}<path d="M17 17 H55" stroke="currentColor" stroke-width="1" stroke-opacity=".45"/>${close}`;
    return `${open}${wall}${roof("M15 8 L57 8 L68 27 L4 27 Z")}${close}`;
  };
  var r3dMatPickerHtml = (design) => {
    const active = r3MatInfo(design.material);
    const activeWall = r3WallStyleInfo(design.wallStyle);
    const families = R3_MAT_FAMILIES.map((fam) => {
      const mats = R3_MATERIALS.filter((m) => m.family === fam.id);
      if (!mats.length) return "";
      return `<div class="r3d-mat-family">
        <div class="r3d-mat-family-head"><b>${r3Esc(fam.label)}</b><span>${r3Esc(fam.hint)}</span></div>
        <div class="r3d-mat-grid" role="group" aria-label="${r3Esc(fam.label)}">
          ${mats.map((m) => {
            const on = design.material === m.id;
            return `<button type="button" class="r3d-mat-card${on ? " on" : ""}" data-r3d-set="material" data-r3d-val="${m.id}" aria-pressed="${on ? "true" : "false"}" title="${r3Esc(m.label)}">
              <span class="r3d-mat-preview r3d-pat-${r3Esc(m.pattern || "shingle")}" style="--sw:${m.swatch};--cap:${m.capColor}" aria-hidden="true"></span>
              <span class="r3d-mat-copy"><b>${r3Esc(m.short)}</b><em>${r3Esc(m.profile || "")}</em></span>
            </button>`;
          }).join("")}
        </div>
      </div>`;
    }).join("");
    return `${families}
      <div class="r3d-mat-detail" data-r3d-mat-detail>
        <div class="r3d-mat-detail-top"><b>${r3Esc(active.label)}</b><span>${r3Esc(active.finish || active.profile || "")}</span></div>
        <p>${r3Esc(active.detail || "")}</p>
      </div>
      <div class="r3d-mini-label">Wall finish</div>
      <div class="r3d-wall-grid" role="group" aria-label="Wall finish">
        ${R3_WALL_STYLES.map((w) => {
          const on = design.wallStyle === w.id;
          return `<button type="button" class="r3d-wall-card${on ? " on" : ""}" data-r3d-set="wallStyle" data-r3d-val="${w.id}" aria-pressed="${on ? "true" : "false"}" title="${r3Esc(w.detail || w.label)}">
            <span class="r3d-wall-preview r3d-wpat-${r3Esc(w.pattern || "siding")}" style="--wc:${design.wallColor}" aria-hidden="true"></span>
            <span>${r3Esc(w.label)}</span>
          </button>`;
        }).join("")}
      </div>
      <div class="r3d-wall-detail" data-r3d-wall-detail><b>${r3Esc(activeWall.label)}:</b> ${r3Esc(activeWall.detail || "")}</div>`;
  };
  var r3dMatRowHtml = (r, digits = 1) => `<div class="r3d-mt-row" role="row">
    <span class="r3d-mt-item" role="cell"><b>${r3Esc(r.label)}</b><em>${r3Esc(r.basis)}</em></span>
    <span class="r3d-mt-net num" role="cell"><em>Net measured</em>${r3QtyFmt(r.net, digits)} ${r3Esc(r.netUnit)}</span>
    <span class="r3d-mt-waste num" role="cell"><em>Waste 5%</em>+${r3QtyFmt(r.waste, digits)} ${r3Esc(r.netUnit)}</span>
    <span class="r3d-mt-order num" role="cell"><em>Order qty</em><b>${r3Esc(r.orderText)}</b>${r.orderNote ? `<small>${r3Esc(r.orderNote)}</small>` : ""}</span>
  </div>`;
  var r3dTakeoffHtml = (model, design) => {
    const s = model.stats;
    const mt = r3MatTakeoff(model, design);
    const fin = roofFinishOfJob({ finish: design.material });
    const cost = roofFinishCost(fin.id, mt.squares, mt.wastePct);
    const r3dCostMoney = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
    const costHtml = `<div class="r3d-cost-card" data-r3d-cost>
      <div class="r3d-card-head"><div><span class="r3d-kicker">Estimate cost</span><h3>${r3Esc(fin.label)}</h3></div>${badge(`#${fin.rank} \xB7 ${fin.score.toFixed(1)}/10`, "viking")}</div>
      <div class="r3d-cost-grid">
        <div class="r3d-cost-main"><span>Typical installed</span><b>${r3dCostMoney(cost.typical)}</b><em>${cost.squares.toFixed(1)} squares \xB7 ${r3dCostMoney(fin.pricing.typical)}/sq</em></div>
        <div><span>Planning range</span><b>${r3dCostMoney(cost.low)} \u2013 ${r3dCostMoney(cost.high)}</b><em>Alberta 2026 \xB7 before GST</em></div>
        <div><span>Covering material</span><b>${r3dCostMoney(cost.material)}</b><em>incl. ${cost.wastePct}% waste</em></div>
        <div><span>Labour &amp; installation</span><b>${r3dCostMoney(cost.labour)}</b><em>allowance</em></div>
      </div>
      <div class="r3d-cost-acts">
        <button type="button" class="btn primary sm" data-action="r3d-to-estimate">${icon("file")}Send to Estimate portal</button>
        <a class="btn ghost sm" href="#/roof-finishes?finish=${encodeURIComponent(fin.id)}">${icon("roof")}Finish book &amp; install guide</a>
      </div>
      <div class="tiny dim">Planning band covers tear-off, underlayment, flashing and disposal. Confirm with itemized local quotes.</div>
    </div>`;
    const tiles = [
      ["Roof area", `${r3QtyFmt(mt.roofArea, 1)}`, "sq ft net on the slope"],
      ["Order squares", mt.squaresOrder.toFixed(1), "100 sq ft \u00b7 +5% waste"],
      ["Roof planes", String(s.facets), "pitch-labelled faces"],
      ["Peak height", r3FtIn(s.peakHeightFt), "above grade"],
      ["Ridge", `${Math.round(s.ridgeLF)} lf`, `${s.ridgeCount} run${s.ridgeCount === 1 ? "" : "s"}`],
      ["Hips", `${Math.round(s.hipLF)} lf`, `${s.hipCount} line${s.hipCount === 1 ? "" : "s"}`],
      ["Valleys", `${Math.round(s.valleyLF)} lf`, `${s.valleyCount} line${s.valleyCount === 1 ? "" : "s"}`],
      ["Eaves / rakes", `${Math.round(s.eaveLF)} / ${Math.round(s.rakeLF)} lf`, "perimeter runs"]
    ];
    return `<div class="r3d-card-head"><div><span class="r3d-kicker">Live takeoff</span><h3>Numbers from the model</h3></div>${badge(r3FormLabel(design), "viking")}</div>
      <div class="r3d-stat-grid">${tiles.map((t) => `<div class="r3d-stat"><span class="k">${r3Esc(t[0])}</span><b class="v num">${r3Esc(t[1])}</b><em>${r3Esc(t[2])}</em></div>`).join("")}</div>
      <div class="r3d-takeoff-rows">
        <div><span>Pitch</span><b>${r3Esc(s.pitchLabel)}</b></div>
        <div><span>Footprint</span><b>${Math.round(s.footprintSqFt).toLocaleString()} sf \u00b7 ${r3FtIn(s.footprintWidthFt)} \u00d7 ${r3FtIn(s.footprintDepthFt)}</b></div>
        <div><span>Roof cover</span><b>${r3Esc(r3MatInfo(design.material).label)}</b></div>
        <div><span>Walls</span><b>${r3Esc(r3WallStyleInfo(design.wallStyle).label)} \u00b7 ${r3FtIn(design.wallHeight)}</b></div>
        <div><span>Overhang</span><b>${r3FtIn(design.overhang)}</b></div>
      </div>
      <div class="r3d-mt-block" data-r3d-takeoff-materials>
        <div class="r3d-mt-head">
          <div><span class="r3d-kicker">Material takeoff</span><h3>Measured from the 3D model</h3></div>
          <span class="r3d-waste-pill">+${mt.wastePct}% waste</span>
        </div>
        <p class="r3d-mt-note">Roof faces, edge lengths and wall mesh areas come straight from the 3D model. Window and door openings are deducted from walls. Every order line adds 5% waste, then rounds up to the next orderable unit.</p>
        <div class="r3d-mt-table" role="table" aria-label="Material takeoff measured from the 3D model with 5 percent waste">
          <div class="r3d-mt-row r3d-mt-header" role="row">
            <span role="columnheader">Item</span><span role="columnheader">Measured net</span><span role="columnheader">Waste 5%</span><span role="columnheader">Order qty</span>
          </div>
          <div class="r3d-mt-group" role="row"><span>Roof system</span></div>
          ${mt.roofRows.map((r) => r3dMatRowHtml(r, 1)).join("")}
          <div class="r3d-mt-group" role="row"><span>Walls &amp; exterior</span></div>
          ${mt.wallRows.map((r) => r3dMatRowHtml(r, 1)).join("")}
        </div>
        <div class="r3d-mt-openings"><b>Openings deducted:</b> ${mt.windowCount} window${mt.windowCount === 1 ? "" : "s"} (${r3QtyFmt(mt.windowArea, 1)} sf) + ${mt.doorCount} door${mt.doorCount === 1 ? "" : "s"} (${r3QtyFmt(mt.doorArea, 1)} sf). Gross 3D wall ${r3QtyFmt(mt.wallGross, 1)} sf \u2212 openings ${r3QtyFmt(mt.wallOpenings, 1)} sf = net ${r3QtyFmt(mt.wallNet, 1)} sf.</div>
        <div class="r3d-mt-rates"><b>Coverage used</b><ul>${mt.coverages.map((c) => `<li>${r3Esc(c)}</li>`).join("")}</ul></div>
      </div>
      ${costHtml}
      <div class="r3d-tips"><b>How the drawing is made</b><span>Every roof plane is solved from the eaves and pitches. Hips form where roof planes meet at outside corners, valleys where they meet over inside corners and intersecting wings, and ridges where the high planes meet. Roof and wall materials are measured from the exact 3D faces and edges, with 5% waste added to every order line.</span></div>`;
  };
  var r3dControlsHtml = (design, model, st) => {
    const saved = st.saved || [];
    const satFoot = Array.isArray(design.footprintLoops) && design.footprintLoops.length > 0;
    const satGarage = satFoot && r3dHasGarage(design);
    const activeChoice = R3_TWO_PITCH_CHOICES.find((c) => c.id === r3FormChoice(design)) || R3_TWO_PITCH_CHOICES[1];
    const axisRow = design.form === "gable" ? r3dSeg("Ridge direction", "axis", [["auto", "Auto"], ["x", "East\u2013West"], ["z", "North\u2013South"]], design.ridgeAxis) : "";
    const shedRow = design.form === "shed" ? r3dSeg("High side", "high", [["front", "Front"], ["back", "Back"], ["right", "Right"], ["left", "Left"]], design.shedHigh) : "";
    const canTwo = design.form === "gable" || design.form === "hip";
    const hasSlope = design.form !== "flat";
    const savedHtml = saved.length ? `<div class="r3d-saved">
      <div class="r3d-mini-label">Saved designs (${saved.length})</div>
      <div class="r3d-saved-list">${saved.map((rec) => `<div class="r3d-saved-item${design.savedId === rec.id ? " on" : ""}">
        <button type="button" class="r3d-saved-load" data-action="r3d-load-saved" data-id="${r3Esc(rec.id)}" title="Load ${r3Esc(rec.name)}"><b>${r3Esc(rec.name)}</b><em>${r3Esc(r3FormLabel(rec))} \u00b7 ${Math.round(r3Num(r3Build(rec).stats.roofSqFt))} sf</em></button>
        <button type="button" class="r3d-saved-del" data-action="r3d-delete-saved" data-id="${r3Esc(rec.id)}" title="Delete saved design" aria-label="Delete ${r3Esc(rec.name)}">${icon("trash")}</button>
      </div>`).join("")}</div>
    </div>` : "";
    return `
      <div class="r3d-card r3d-controls" aria-label="Roof design controls">
        <div class="r3d-controls-head">
          <div><span class="r3d-kicker">Design controls</span><h2>Build your roof</h2></div>
          <span class="r3d-offline-pill">${icon("shield")} No API key</span>
        </div>
        ${typeof atlas3dCardHtml === "function" ? atlas3dCardHtml() : ""}

        <section class="r3d-sec">
          <div class="r3d-sec-head"><span class="r3d-step">01</span><h3>Project &amp; templates</h3></div>
          <form class="r3d-addr-form" data-action="r3d-address-build" id="r3d-address-form" novalidate>
            <label class="r3d-name-field" for="r3d-address"><span>Property address · build from the satellite</span>
              <input id="r3d-address" name="address" type="text" maxlength="140" value="${r3Esc(r3dUI.address || design.address || "")}" placeholder="Type a street address, for example 1234 12 Street SW, Calgary" autocomplete="off" spellcheck="false">
            </label>
            <div class="r3d-addr-row">
              <button class="btn primary sm" type="submit" id="r3d-address-go">${icon("target")}Build 3D from satellite</button>
            </div>
            ${design.preset === "satellite" && design.address
              ? `<div class="r3d-addr-ok" id="r3d-address-ok">${icon("check")}<span>Built from the satellite outline at <b>${r3Esc(design.address)}</b>${satGarage ? " with the detached garage" : ""}. The 3D model, blueprint and takeoff all come from that outline. Pitch, roof shape, overhang and material below still change the model live.</span></div>`
              : `<div class="r3d-addr-note" id="r3d-address-note">${icon("target")}<span>Type the property address. The satellite finds the house and garage outline, then the 3D model, live blueprint and material takeoff build by themselves.</span></div>`}
          </form>
          <label class="r3d-name-field" for="r3d-name"><span>Design name</span><input id="r3d-name" type="text" maxlength="56" value="${r3Esc(design.name)}" data-r3d-key="name" autocomplete="off" spellcheck="false"></label>
          <div class="r3d-mini-label">Start from a template</div>
          <div class="r3d-preset-grid">${R3_PRESETS.map((p) => `<button type="button" class="r3d-preset${design.preset === p.id ? " on" : ""}" data-action="r3d-preset" data-id="${p.id}" title="Load ${r3Esc(p.name)}">${r3Esc(p.name)}</button>`).join("")}</div>
          <div class="r3d-btn-row">
            <button type="button" class="btn primary sm" data-action="r3d-save-design">${icon("check")}${design.savedId ? "Save changes" : "Save design"}</button>
            <button type="button" class="btn subtle sm" data-action="r3d-duplicate">Duplicate</button>
            <button type="button" class="btn ghost sm" data-action="r3d-new">New</button>
            <button type="button" class="btn ghost sm" data-action="r3d-export-json">Export JSON</button>
            <button type="button" class="btn ghost sm" data-action="r3d-share-design">${icon("send")}Share link</button>
            <label class="btn ghost sm r3d-file-btn" title="Import a .json roof design">Import JSON<input id="r3d-import-file" type="file" accept=".json,application/json" hidden></label>
          </div>
          ${r3dUI.shareUrl ? `<div class="r3d-share-box">
            <label for="r3d-share-url">Share this design</label>
            <input id="r3d-share-url" type="text" readonly value="${r3Esc(r3dUI.shareUrl)}">
            <div class="r3d-share-acts"><button type="button" class="btn primary sm" data-action="r3d-copy-share">Copy link</button><button type="button" class="btn ghost sm" data-action="r3d-close-share">Close</button></div>
            <div class="tiny dim">Anyone who opens this link sees this exact roof, finish and walls. Saving adds a copy to their workspace.</div>
          </div>` : ""}
          ${savedHtml}
        </section>

        <section class="r3d-sec">
          <div class="r3d-sec-head"><span class="r3d-step">02</span><h3>Footprint</h3></div>
          <div class="r3d-grid-head"><span>${satFoot ? "The footprint comes from the satellite outline." : "Paint any shape. The roof re-frames live."}</span><b data-r3d-footinfo>${r3Esc(r3dFootInfoText(design, model))}</b></div>
          ${satFoot
                          ? `<div class="r3d-sat-foot" id="r3d-sat-foot">
                <b>Satellite outline in use${satGarage ? " \u00b7 house + garage" : ""}</b>
                <span>${design.address ? `The ${satGarage ? "house and garage outlines" : "house outline"} the satellite found for ${r3Esc(design.address)} ${satGarage ? "are" : "is"} the footprint of the 3D model.` : `The measured ${satGarage ? "house and garage outlines" : "house outline"} from the satellite ${satGarage ? "are" : "is"} the footprint of the 3D model.`} The model, blueprint and takeoff all measure that outline. Use the grid painter only if you want to swap it for a painted footprint.</span>
                <div class="r3d-foot-shapes"><button type="button" class="r3d-shape-btn" data-action="r3d-footprint-paint">Use the grid painter</button></div>
              </div>`
            : `<div class="r3d-grid-axis"><span>North / back</span><span>${design.cols} × ${design.rows} grid</span></div>
              <div class="r3d-grid-wrap"><div id="r3d-grid" class="r3d-grid" style="grid-template-columns:repeat(${design.cols},minmax(0,1fr))" role="group" aria-label="Footprint painter. Click or drag cells to add or remove building squares.">${r3dGridHtml(design)}</div></div>
              <div class="r3d-grid-axis r3d-grid-axis-bottom"><span>Street side / entry →</span><span>Drag to paint</span></div>
              <div class="r3d-foot-shapes">
                <button type="button" class="r3d-shape-btn" data-r3d-foot="rect">Rectangle</button>
                <button type="button" class="r3d-shape-btn" data-r3d-foot="lshape">L-shape</button>
                <button type="button" class="r3d-shape-btn" data-r3d-foot="tshape">T-shape</button>
                <button type="button" class="r3d-shape-btn" data-r3d-foot="ushape">U-shape</button>
                <button type="button" class="r3d-shape-btn" data-r3d-foot="cross">Cross</button>
                <button type="button" class="r3d-shape-btn r3d-shape-clear" data-r3d-foot="clear">Clear</button>
              </div>
              ${r3dSlider("cell", "Grid square", 2, 4.5, 0.5, design, "Each square in the painter is this wide. The whole house scales with it.")}`}
          ${r3dSlider("wallHeight", "Wall height", 7.5, 24, 0.5, design, "Ground to wall plate. Taller walls gain a second row of windows.")}
        </section>

        <section class="r3d-sec">
          <div class="r3d-sec-head"><span class="r3d-step">03</span><h3>Roof shape</h3></div>
          <div class="r3d-picker-head"><span>Pick a roof shape</span><b>${R3_TWO_PITCH_CHOICES.length} shapes</b></div>
          <div class="r3d-shape-grid" role="group" aria-label="Roof shape picker">
            ${R3_TWO_PITCH_CHOICES.map((c) => {
              const on = activeChoice.id === c.id;
              return `<button type="button" class="r3d-shape-card${on ? " on" : ""}" data-r3d-form="${c.id}" aria-pressed="${on ? "true" : "false"}" title="${r3Esc(c.desc)}">
                <span class="r3d-shape-art" aria-hidden="true">${r3dShapeIcon(c.id)}</span>
                <span class="r3d-shape-copy"><b>${r3Esc(c.label)}</b><em>${r3Esc(c.short || c.desc)}</em></span>
                ${on ? `<span class="r3d-shape-tick" aria-hidden="true">${icon("check")}</span>` : ""}
              </button>`;
            }).join("")}
          </div>
          <div class="r3d-choice-note"><b>Selected: ${r3Esc(activeChoice.label)}</b><span>${r3Esc(activeChoice.desc)}</span></div>
          ${axisRow}
          ${shedRow}
          ${canTwo ? `<button type="button" class="r3d-toggle${design.twoPitch ? " on" : ""}" data-r3d-two-pitch aria-pressed="${design.twoPitch ? "true" : "false"}"><span class="r3d-toggle-dot"></span><span>Pitch change (two-tier ${design.form === "hip" ? "mansard" : "gambrel"})</span></button>` : ""}
          ${hasSlope ? r3dSlider("pitch", design.twoPitch ? "Upper roof pitch" : "Roof pitch", 2, 16, 0.5, design, design.twoPitch ? "Shallow upper slope from the break to the ridge." : "Rise per 12 of run. Steeper pitch lifts the ridge and grows the roof area.") : ""}
          ${design.twoPitch && canTwo ? r3dSlider("lowerPitch", "Lower pitch (steep skirt)", 35, 82, 1, design, "The steep first tier from the eave up to the break.") + r3dSlider("breakRun", "Pitch break run", 1, 8, 0.25, design, "Horizontal run of the lower tier from the eave to the break line.") : ""}
          ${r3dSlider("overhang", "Eave overhang", 0, 3.5, 0.25, design, "The roof reaches this far past every wall, forming the eave line on the plan.")}
          ${hasSlope ? r3dSlider("ridgeLift", "Ridge lift (vertical)", -4, 12, 0.5, design, "Raises or lowers the high part of the roof. The eaves stay on the walls.") : `<div class="r3d-note">A flat roof has no pitch, ridge lift or ridge lean. Pick another form to shape the roof.</div>`}
          ${hasSlope ? r3dSlider("ridgeShiftX", "Ridge lift (horizontal \u00b7 east\u2013west)", -8, 8, 0.25, design, "Slides the ridge sideways up to 8 ft at the top while the eaves stay put.") : ""}
          ${hasSlope ? r3dSlider("ridgeShiftZ", "Ridge lift (horizontal \u00b7 front\u2013back)", -8, 8, 0.25, design, "Leans the ridge toward the street or the back while the eaves stay put.") : ""}
        </section>

        <section class="r3d-sec">
          <div class="r3d-sec-head"><span class="r3d-step">04</span><h3>Finish &amp; mood</h3></div>
          <div class="r3d-mini-label">Roof cover <span class="r3d-mini-aside">${R3_MATERIALS.length} finishes \u00b7 5 families</span></div>
          ${r3dMatPickerHtml(design)}
          <div class="r3d-mini-label">Wall colour</div>
          <div class="r3d-color-row">
            <div class="r3d-color-dots">${R3_WALL_COLORS.map((c) => `<button type="button" class="r3d-color-dot${design.wallColor.toLowerCase() === c ? " on" : ""}" style="background:${c}" data-r3d-set="wallColor" data-r3d-val="${c}" aria-label="Wall colour ${c}" title="${c}"></button>`).join("")}</div>
            <label class="r3d-color-input" title="Pick any wall colour"><input type="color" value="${design.wallColor}" data-r3d-color="wallColor" aria-label="Custom wall colour"><span>Custom</span></label>
          </div>
          <div class="r3d-mini-label">Scene lighting</div>
          <div class="r3d-moods">${R3_MOODS.map((m) => `<button type="button" class="r3d-mood r3d-mood-${m.id}${design.mood === m.id ? " on" : ""}" data-r3d-set="mood" data-r3d-val="${m.id}"><span class="r3d-mood-sky"></span><b>${r3Esc(m.label)}</b></button>`).join("")}</div>
          <div class="r3d-sec-foot">${icon("shield")} <span><b>No API key needed.</b> Every calculation and pixel happens on this device. Designs save in your Tiger Striped workspace.</span></div>
        </section>
      </div>`;
  };
  var r3dHeroHtml = () => `<div class="r3d-intro">
    <div class="r3d-intro-copy">
      <span class="r3d-kicker">Keyless 3D home builder</span>
      <h1 class="r3d-title">3D Roof Studio</h1>
      <p>Type a property address and the satellite finds the house roof, then the 3D model, live blueprint and takeoff build by themselves. Or paint a footprint, pick a roof shape, choose detailed roof and wall materials, and orbit the finished house in full 360\u00b0. Hips, valleys, ridges, pitch changes, ridge lift and lean are all live, and the blueprint draws itself the moment anything changes.</p>
      <div class="r3d-intro-chips">
        <span>${icon("roof")}Hips, valleys &amp; ridges</span>
        <span>${icon("target")}360\u00b0 orbit</span>
        <span>${icon("file")}Auto blueprint</span>
        <span>${icon("shield")}No API key \u00b7 on-device model</span>
      </div>
    </div>
    <figure class="r3d-mascot">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./photos/3d-maker-tiger-still.svg">
        <img src="./photos/3d-maker-tiger.svg" width="440" height="240" alt="A tiger holds a drafting pen in its mouth and draws a house roof blueprint on the drafting table" decoding="async" loading="lazy">
      </picture>
    </figure>
  </div>`;
  function roof3dPage() {
    r3dLoadShared();
    if (r3dUI.sheet) return r3dSheetPage();
    const design = r3Current();
    const st = r3Store();
    const model = r3Build(design);
    const html = `<div class="r3d-page">
      ${r3dHeroHtml()}
      <div class="r3d-layout">
        ${r3dControlsHtml(design, model, st)}
        <div class="r3d-main">
          <div class="r3d-card r3d-stage-card">
            <div class="r3d-stage" id="r3d-stage">
              <canvas id="r3d-canvas" aria-label="Interactive 3D home and roof model. Drag to orbit, scroll to zoom."></canvas>
              <div id="r3d-gl-status" class="r3d-gl-status"><span class="r3d-spin"></span><span>Building your 3D view\u2026</span></div>
              <div class="r3d-hud r3d-hud-top">
                <div class="r3d-hud-left"><span class="r3d-live-pill"><i></i>LIVE 3D</span><span class="r3d-hud-text" id="r3d-cam-readout">Yaw 0\u00b0 \u00b7 Tilt 0\u00b0</span></div>
                <div class="r3d-compass" title="Compass \u00b7 north moves as you orbit" aria-hidden="true"><div class="r3d-compass-dial" id="r3d-compass-dial"><span class="r3d-card-n">N</span><span class="r3d-card-e">E</span><span class="r3d-card-s">S</span><span class="r3d-card-w">W</span><i></i></div></div>
              </div>
              <div class="r3d-hud r3d-hud-bottom">
                <div class="r3d-views" role="group" aria-label="Camera views">${["hero", "front", "right", "back", "left", "top", "low"].map((id) => `<button type="button" class="r3d-view-btn${id === "hero" ? " on" : ""}" data-r3d-view="${id}" title="${R3D_VIEWS[id].label} view">${R3D_VIEWS[id].label}</button>`).join("")}</div>
                <div class="r3d-cam-ctrls" role="group" aria-label="Orbit and zoom controls">
                  <button type="button" data-r3d-cam="orbit-left" title="Orbit left" aria-label="Orbit left">\u21ba</button>
                  <button type="button" data-r3d-cam="orbit-right" title="Orbit right" aria-label="Orbit right">\u21bb</button>
                  <button type="button" data-r3d-cam="tilt-up" title="Tilt up" aria-label="Tilt up">\u2191</button>
                  <button type="button" data-r3d-cam="tilt-down" title="Tilt down" aria-label="Tilt down">\u2193</button>
                  <button type="button" data-r3d-cam="zoom-in" title="Zoom in" aria-label="Zoom in">+</button>
                  <button type="button" data-r3d-cam="zoom-out" title="Zoom out" aria-label="Zoom out">\u2212</button>
                  <button type="button" data-r3d-cam="auto" id="r3d-auto-btn" title="Auto-rotate 360\u00b0" aria-label="Auto-rotate 360 degrees">360\u00b0</button>
                  <button type="button" data-r3d-cam="reset" title="Reset view" aria-label="Reset view">\u2302</button>
                </div>
              </div>
              <div class="r3d-drag-hint" id="r3d-drag-hint">Drag to orbit 360\u00b0 \u00b7 scroll or pinch to zoom \u00b7 shift-drag to pan</div>
            </div>
          </div>
          <div class="r3d-lower">
            <div class="r3d-card r3d-bp-card">
              <div class="r3d-card-head">
                <div><span class="r3d-kicker">Automatic blueprint</span><h3>Live roof plan</h3></div>
                <div class="r3d-bp-acts">
                  <span class="r3d-auto-pill">Auto-draws</span>
                  <button type="button" class="btn primary sm" data-action="r3d-sheet">Open full sheet</button>
                  <button type="button" class="btn subtle sm" data-action="r3d-export-svg">SVG</button>
                </div>
              </div>
              <div id="r3d-bp-live" class="r3d-bp-live">${r3BpSvg(model, design)}</div>
            </div>
            <div class="r3d-card r3d-takeoff-card" id="r3d-takeoff">${r3dTakeoffHtml(model, design)}</div>
          </div>
        </div>
      </div>
    </div>`;
    setTimeout(() => { if (typeof r3dBoot === "function") r3dBoot(); }, 0);
    return { title: "3D Roof Studio", eyebrow: "Roofing \u00b7 keyless 3D", html };
  }
  function r3dSheetPage() {
    const design = r3Current();
    const model = r3Build(design);
    const html = `<div class="r3d-sheet-view">
      <div class="r3d-sheet-bar">
        <div class="r3d-sheet-bar-copy"><span class="r3d-kicker">Auto-drawn blueprint sheet</span><h1 class="r3d-sheet-title" style="margin:3px 0 0;font-size:21px;line-height:1.2;letter-spacing:-.01em">${r3Esc(design.name)}</h1><p>${r3Esc(r3FormLabel(design))} \u00b7 ${r3Esc(r3MatInfo(design.material).label)} \u00b7 redrawn from the live 3D model with a 5% waste material takeoff. Print it, save it as SVG, or export a high-resolution PNG.</p></div>
        <div class="r3d-sheet-acts">
          <button type="button" class="btn subtle sm" data-action="r3d-close-sheet">${icon("arrow-left")}Back to studio</button>
          <button type="button" class="btn primary sm" data-action="r3d-print">${icon("file")}Print / PDF</button>
          <button type="button" class="btn subtle sm" data-action="r3d-export-svg">${icon("download")}SVG</button>
          <button type="button" class="btn subtle sm" data-action="r3d-bp-png">${icon("download")}PNG</button>
        </div>
      </div>
      <div class="r3d-sheet-frame">${r3SheetSvg(model, design)}</div>
      <div class="r3d-sheet-foot">Tiger Striped 3D Roof Studio \u00b7 generated on this device \u00b7 no API key \u00b7 saved in your workspace \u00b7 concept drawing, confirm structure and code before building.</div>
    </div>`;
    return { title: "Roof blueprint sheet", eyebrow: "3D Roof Studio", html };
  }

  /* ---------- live updates while controls move ---------- */
  var r3dQueueSave = () => {
    clearTimeout(r3dSaveTimer);
    r3dSaveTimer = setTimeout(() => {
      r3dSaveTimer = null;
      try { save(); } catch (err) {}
    }, 220);
  };
  var r3dSaveNow = () => {
    clearTimeout(r3dSaveTimer);
    r3dSaveTimer = null;
    try { save(); } catch (err) {}
  };
  var r3dResetCamera = () => {
    r3dNeedFit = true;
    r3dNeedAngles = true;
    r3dCam.auto = false;
    r3dCam.viewName = "";
  };
  var r3dApplyLive = (opts = {}) => {
    const design = r3Current();
    const model = r3Build(design);
    if (r3dEngine && r3dEngine.canvas === document.getElementById("r3d-canvas")) {
      r3dEngine.setModel(model);
      if (opts.refit) {
        r3dNeedFit = false;
        r3dNeedAngles = false;
        r3dEngine.fit(false);
      }
    }
    const bp = document.getElementById("r3d-bp-live");
    if (bp) bp.innerHTML = r3BpSvg(model, design, { compact: Boolean(opts.fast) });
    const take = document.getElementById("r3d-takeoff");
    if (take) take.innerHTML = r3dTakeoffHtml(model, design);
    const info = document.querySelector("[data-r3d-footinfo]");
    if (info) info.textContent = r3dFootInfoText(design, model);
    if (!opts.skipSave) r3dQueueSave();
  };
  var r3dStructural = (opts = {}) => {
    if (!r3dCanEdit()) {
      toast("View only", "Sign in as the office or a partner to edit the roof studio.", "warn");
      return;
    }
    r3dSaveNow();
    if (opts.resetCamera) r3dResetCamera();
    const prevCtl = document.querySelector(".r3d-controls");
    const prevScroll = prevCtl ? prevCtl.scrollTop : 0;
    if (parseHash().route === "roof3d") {
      render();
      if (prevScroll > 0) {
        /* The screen fade swaps the DOM on its own frame, so wait for the new
           controls to land before putting the sidebar back where it was. */
        let tries = 0;
        const restoreScroll = () => {
          const ctl = document.querySelector(".r3d-controls");
          if (ctl && ctl !== prevCtl) {
            ctl.scrollTop = prevScroll;
            return;
          }
          if (tries++ < 45) requestAnimationFrame(restoreScroll);
        };
        requestAnimationFrame(restoreScroll);
      }
    }
  };

  /* ---------- WebGL engine boot, loop and HUD ---------- */
  var r3dSyncHud = () => {
    const dial = document.getElementById("r3d-compass-dial");
    const readout = document.getElementById("r3d-cam-readout");
    const autoBtn = document.getElementById("r3d-auto-btn");
    const yawDeg = ((r3dCam.yaw * 180 / Math.PI) % 360 + 360) % 360;
    const tiltDeg = r3dCam.pitch * 180 / Math.PI;
    if (dial) dial.style.transform = `rotate(${(-r3dCam.yaw * 180 / Math.PI).toFixed(1)}deg)`;
    if (readout) readout.textContent = `Yaw ${Math.round(yawDeg)}\u00b0 \u00b7 Tilt ${Math.round(tiltDeg)}\u00b0`;
    if (autoBtn) autoBtn.classList.toggle("on", Boolean(r3dCam.auto));
    document.querySelectorAll("[data-r3d-view]").forEach((btn) => btn.classList.toggle("on", btn.getAttribute("data-r3d-view") === r3dCam.viewName));
  };
  var r3dCameraBasis = () => {
    const cp = Math.cos(r3dCam.pitch);
    const eye = [
      r3dCam.tx + r3dCam.dist * Math.sin(r3dCam.yaw) * cp,
      r3dCam.ty + r3dCam.dist * Math.sin(r3dCam.pitch),
      r3dCam.tz + r3dCam.dist * Math.cos(r3dCam.yaw) * cp
    ];
    const fwd = r3dV3.norm([r3dCam.tx - eye[0], r3dCam.ty - eye[1], r3dCam.tz - eye[2]]);
    const right = r3dV3.norm(r3dV3.cross(fwd, [0, 1, 0]));
    const up = r3dV3.cross(right, fwd);
    return { eye, fwd, right, up };
  };
  var r3dStep = (now) => {
    const canvas = document.getElementById("r3d-canvas");
    if (!canvas || !r3dEngine || r3dEngine.canvas !== canvas || r3dUI.sheet || parseHash().route !== "roof3d") {
      r3dRaf = 0;
      return;
    }
    const dt = r3dLastT ? Math.min(0.06, Math.max(0.001, (now - r3dLastT) / 1000)) : 0.016;
    r3dLastT = now;
    if (r3dCam.auto && !(r3dPaint && r3dPaint.draggingCam)) {
      r3dCam.yaw += dt * 0.34;
      r3dCam.dirty = true;
    }
    if (r3dCam.dirty) {
      r3dCam.dirty = false;
      try { r3dEngine.draw(); } catch (err) { console.error("3D Roof Studio draw failed", err); }
      r3dSyncHud();
    }
    r3dRaf = requestAnimationFrame(r3dStep);
  };
  var r3dBoot = () => {
    const canvas = document.getElementById("r3d-canvas");
    if (!canvas || r3dUI.sheet) return;
    const status = document.getElementById("r3d-gl-status");
    let eng = canvas.__r3dEngine || null;
    let fresh = false;
    if (!eng) {
      /* A redraw makes a new canvas element. Release the old WebGL context so long
         editing sessions never run out of contexts. */
      if (r3dEngine && r3dEngine.canvas && r3dEngine.canvas !== canvas && typeof r3dEngine.dispose === "function") {
        try { r3dEngine.dispose(); } catch (err) {}
      }
      eng = typeof r3dCreateEngine === "function" ? r3dCreateEngine(canvas) : null;
      fresh = true;
      if (eng) canvas.__r3dEngine = eng;
    }
    r3dEngine = eng;
    if (r3dRaf) { cancelAnimationFrame(r3dRaf); r3dRaf = 0; }
    if (!eng) {
      if (status) {
        status.classList.add("err");
        status.innerHTML = "<b>3D view could not start</b><span>This browser did not give the page WebGL 2. The blueprint and takeoff still work. Try a current Chrome, Edge, Safari or Firefox with hardware acceleration on.</span>";
      }
      return;
    }
    if (status) status.classList.add("hidden");
    const model = r3Build(r3Current());
    if (fresh) eng.setModel(model);
    if (fresh || r3dNeedFit) {
      eng.fit(r3dNeedAngles);
      r3dNeedFit = false;
      r3dNeedAngles = false;
    }
    if (!canvas.__r3dBound) {
      canvas.__r3dBound = true;
      canvas.addEventListener("pointerdown", r3dPointerDown);
      canvas.addEventListener("wheel", r3dWheel, { passive: false });
      canvas.addEventListener("contextmenu", (e) => e.preventDefault());
      canvas.addEventListener("dblclick", () => { r3dSetView("hero"); });
    }
    r3dCam.dirty = true;
    r3dLastT = 0;
    r3dSyncHud();
    r3dRaf = requestAnimationFrame(r3dStep);
  };
  /* Screen fades can place a new canvas in the page after the view was built, so
     the 3D view starts when its canvas actually enters the page. */
  var r3dBootQueued = false;
  var r3dQueueBoot = () => {
    if (r3dBootQueued) return;
    r3dBootQueued = true;
    requestAnimationFrame(() => {
      r3dBootQueued = false;
      if (r3dUI.sheet || (typeof parseHash === "function" && parseHash().route !== "roof3d")) return;
      const c = document.getElementById("r3d-canvas");
      if (!c) return;
      if (r3dEngine && r3dEngine.canvas === c && c.__r3dBound) return;
      r3dBoot();
    });
  };
  if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
    new MutationObserver(() => {
      if (r3dUI.sheet) return;
      const c = document.getElementById("r3d-canvas");
      if (c && !(r3dEngine && r3dEngine.canvas === c && c.__r3dBound)) r3dQueueBoot();
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ---------- 360-degree orbit, pan, zoom and touch ---------- */
  var r3dPointers = new Map();
  var r3dPointerMode = "";
  var r3dPinch = { dist: 0, mx: 0, my: 0 };
  var r3dPointerDown = (e) => {
    const canvas = e.currentTarget || e.target;
    if (e.button !== undefined && e.button !== 0 && e.button !== 2) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    r3dPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    r3dCam.auto = false;
    if (r3dPointers.size === 1) {
      r3dPointerMode = (e.button === 2 || e.shiftKey) ? "pan" : "orbit";
      r3dPinch.mx = e.clientX;
      r3dPinch.my = e.clientY;
      if (r3dPointerMode === "orbit") r3dCam.viewName = "";
      r3dPointer.x = e.clientX;
      r3dPointer.y = e.clientY;
    } else if (r3dPointers.size === 2) {
      r3dPointerMode = "pinch";
      const pts = [...r3dPointers.values()];
      r3dPinch.dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      r3dPinch.mx = (pts[0].x + pts[1].x) / 2;
      r3dPinch.my = (pts[0].y + pts[1].y) / 2;
    }
    r3dSyncHud();
    e.preventDefault();
  };
  var r3dPointer = { x: 0, y: 0 };
  var r3dPanBy = (dx, dy) => {
    const basis = r3dCameraBasis();
    const scale = r3dCam.dist * 0.00155;
    r3dCam.tx += (-basis.right[0] * dx + basis.up[0] * dy) * scale;
    r3dCam.ty += (-basis.right[1] * dx + basis.up[1] * dy) * scale;
    r3dCam.tz += (-basis.right[2] * dx + basis.up[2] * dy) * scale;
    r3dCam.tx = r3Clamp(r3dCam.tx, -60, 60);
    r3dCam.tz = r3Clamp(r3dCam.tz, -60, 60);
    r3dCam.ty = r3Clamp(r3dCam.ty, 0.3, 45);
  };
  var r3dPointerMove = (e) => {
    if (!r3dPointers.has(e.pointerId)) return;
    r3dPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (r3dPointers.size === 1) {
      const dx = e.clientX - r3dPointer.x;
      const dy = e.clientY - r3dPointer.y;
      r3dPointer.x = e.clientX;
      r3dPointer.y = e.clientY;
      if (r3dPointerMode === "pan") r3dPanBy(dx, dy);
      else {
        r3dCam.yaw -= dx * 0.0082;
        r3dCam.pitch = r3Clamp(r3dCam.pitch - dy * 0.0062, -0.06, 1.5);
      }
      r3dCam.dirty = true;
      return;
    }
    if (r3dPointers.size >= 2) {
      const pts = [...r3dPointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mx = (pts[0].x + pts[1].x) / 2;
      const my = (pts[0].y + pts[1].y) / 2;
      if (r3dPinch.dist > 0) {
        r3dCam.dist = r3Clamp(r3dCam.dist * (r3dPinch.dist / Math.max(20, dist)), 14, 260);
        r3dPanBy(mx - r3dPinch.mx, my - r3dPinch.my);
      }
      r3dPinch.dist = dist;
      r3dPinch.mx = mx;
      r3dPinch.my = my;
      r3dCam.dirty = true;
    }
  };
  var r3dPointerUp = (e) => {
    r3dPointers.delete(e.pointerId);
    if (r3dPointers.size === 0) {
      r3dPointerMode = "";
    } else if (r3dPointers.size === 1) {
      const only = [...r3dPointers.values()][0];
      r3dPointer.x = only.x;
      r3dPointer.y = only.y;
      r3dPointerMode = "orbit";
    }
  };
  var r3dWheel = (e) => {
    e.preventDefault();
    r3dCam.auto = false;
    r3dCam.dist = r3Clamp(r3dCam.dist * Math.exp((e.deltaY || 0) * 0.0011), 14, 260);
    r3dCam.dirty = true;
    r3dSyncHud();
  };
  window.addEventListener("pointermove", r3dPointerMove, { passive: true });
  window.addEventListener("pointerup", r3dPointerUp);
  window.addEventListener("pointercancel", r3dPointerUp);
  window.addEventListener("resize", () => {
    if (r3dEngine && r3dEngine.canvas === document.getElementById("r3d-canvas")) r3dCam.dirty = true;
  });

  var r3dSetView = (id) => {
    const v = R3D_VIEWS[id];
    if (!v) return;
    r3dCam.auto = false;
    if (r3dEngine && r3dEngine.canvas === document.getElementById("r3d-canvas")) {
      r3dEngine.fit(false);
      r3dCam.yaw = v.yaw;
      r3dCam.pitch = v.pitch;
      if (id === "top") {
        r3dCam.ty = 0;
        r3dCam.dist *= 1.1;
      }
      r3dCam.viewName = id;
      r3dCam.dirty = true;
      r3dSyncHud();
    } else {
      r3dCam.yaw = v.yaw;
      r3dCam.pitch = v.pitch;
      r3dCam.viewName = id;
      r3dCam.dirty = true;
    }
  };
  var r3dCamAction = (action) => {
    if (!r3dEngine) return;
    r3dCam.auto = action === "auto" ? !r3dCam.auto : false;
    if (action === "orbit-left") { r3dCam.yaw -= 0.28; r3dCam.viewName = ""; }
    else if (action === "orbit-right") { r3dCam.yaw += 0.28; r3dCam.viewName = ""; }
    else if (action === "tilt-up") { r3dCam.pitch = r3Clamp(r3dCam.pitch + 0.13, -0.06, 1.5); r3dCam.viewName = ""; }
    else if (action === "tilt-down") { r3dCam.pitch = r3Clamp(r3dCam.pitch - 0.13, -0.06, 1.5); r3dCam.viewName = ""; }
    else if (action === "zoom-in") r3dCam.dist = r3Clamp(r3dCam.dist * 0.85, 14, 260);
    else if (action === "zoom-out") r3dCam.dist = r3Clamp(r3dCam.dist * 1.17, 14, 260);
    else if (action === "reset") {
      r3dEngine.fit(false);
      r3dCam.yaw = 0.68;
      r3dCam.pitch = 0.39;
      r3dCam.viewName = "hero";
    }
    r3dCam.dirty = true;
    r3dSyncHud();
  };

  /* ---------- footprint painting ---------- */
  var r3dPaintCell = (cell, add) => {
    if (!cell) return false;
    const key = cell.getAttribute("data-r3d-cell");
    const design = r3Current();
    const has = design.cells.includes(key);
    if (add && has) return false;
    if (!add && !has) return false;
    if (!add && design.cells.length <= 1) {
      toast("Keep one square", "A house needs at least one footprint square. Add another square before removing this one.", "warn");
      return false;
    }
    design.cells = add ? [...design.cells, key] : design.cells.filter((k) => k !== key);
    /* Painting a square switches a satellite outline roof over to the painted footprint. */
    design.footprintLoops = [];
    design.preset = "custom";
    cell.classList.toggle("on", add);
    cell.setAttribute("aria-pressed", add ? "true" : "false");
    r3dApplyLive({ refit: true });
    return true;
  };
  var r3dGridMove = (e) => {
    if (!r3dPaint) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const cell = el && el.closest ? el.closest("#r3d-grid [data-r3d-cell]") : null;
    if (!cell) return;
    const key = cell.getAttribute("data-r3d-cell");
    if (r3dPaint.seen.has(key)) return;
    r3dPaint.seen.add(key);
    r3dPaintCell(cell, r3dPaint.add);
  };
  var r3dGridUp = () => {
    window.removeEventListener("pointermove", r3dGridMove);
    if (r3dPaint) {
      r3dPaint = null;
      r3dSaveNow();
    }
  };
  document.addEventListener("pointerdown", (e) => {
    const grid = e.target && e.target.closest ? e.target.closest("#r3d-grid") : null;
    if (!grid) return;
    const cell = e.target.closest("[data-r3d-cell]");
    if (!cell) return;
    if (!r3dCanEdit()) {
      toast("View only", "Sign in as the office or a partner to edit the footprint.", "warn");
      e.preventDefault();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const key = cell.getAttribute("data-r3d-cell");
    const design = r3Current();
    const add = !design.cells.includes(key);
    r3dPaint = { add, seen: new Set([key]) };
    r3dPaintCell(cell, add);
    window.addEventListener("pointermove", r3dGridMove);
    window.addEventListener("pointerup", r3dGridUp, { once: true });
  }, true);

  /* ---------- delegated structural clicks (capture so the app's router does not redraw) ---------- */
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const camBtn = t.closest("[data-r3d-cam]");
    if (camBtn) {
      e.preventDefault();
      e.stopPropagation();
      r3dCamAction(camBtn.getAttribute("data-r3d-cam"));
      return;
    }
    const viewBtn = t.closest("[data-r3d-view]");
    if (viewBtn) {
      e.preventDefault();
      e.stopPropagation();
      r3dSetView(viewBtn.getAttribute("data-r3d-view"));
      return;
    }
    const setBtn = t.closest("[data-r3d-set]");
    if (setBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (!r3dCanEdit()) { toast("View only", "Sign in as the office or a partner to edit the roof studio.", "warn"); return; }
      const key = setBtn.getAttribute("data-r3d-set");
      const value = setBtn.getAttribute("data-r3d-val");
      const design = r3Current();
      if (key === "material" || key === "wallStyle" || key === "wallColor" || key === "mood") design[key] = value;
      if (key !== "mood") design.preset = "custom";
      r3dStructural();
      return;
    }
    const formBtn = t.closest("[data-r3d-form]");
    if (formBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (!r3dCanEdit()) { toast("View only", "Sign in as the office or a partner to edit the roof studio.", "warn"); return; }
      const id = formBtn.getAttribute("data-r3d-form");
      const choice = R3_TWO_PITCH_CHOICES.find((c) => c.id === id);
      if (!choice) return;
      const design = r3Current();
      design.form = choice.form;
      design.twoPitch = choice.twoPitch;
      if (id === "mansard") {
        design.pitch = 5;
        if (design.lowerPitch < 55) design.lowerPitch = 72;
        if (design.breakRun < 1.5) design.breakRun = 3.25;
      } else if (id === "gambrel") {
        design.pitch = 6;
        if (design.lowerPitch < 55) design.lowerPitch = 72;
        if (design.breakRun < 1.5) design.breakRun = 4;
      } else if (id === "gable-single") design.pitch = design.form === "gable" && design.pitch > 2 ? Math.max(design.pitch, 6) : 8;
      else if (id === "hip-single") design.pitch = design.twoPitch ? 6.5 : design.pitch;
      else if (id === "pyramid") design.pitch = Math.max(design.pitch, 6);
      else if (id === "shed") design.pitch = Math.min(design.pitch, 5);
      design.preset = "custom";
      r3dStructural();
      return;
    }
    const axisBtn = t.closest("[data-r3d-axis]");
    if (axisBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (!r3dCanEdit()) return;
      r3Current().ridgeAxis = axisBtn.getAttribute("data-r3d-axis");
      r3dStructural();
      return;
    }
    const highBtn = t.closest("[data-r3d-high]");
    if (highBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (!r3dCanEdit()) return;
      r3Current().shedHigh = highBtn.getAttribute("data-r3d-high");
      r3dStructural();
      return;
    }
    const twoBtn = t.closest("[data-r3d-two-pitch]");
    if (twoBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (!r3dCanEdit()) return;
      const design = r3Current();
      if (!["gable", "hip"].includes(design.form)) return;
      design.twoPitch = !design.twoPitch;
      if (design.twoPitch) {
        if (design.lowerPitch < 55) design.lowerPitch = 70;
        if (design.pitch > 8) design.pitch = 6;
      }
      design.preset = "custom";
      r3dStructural();
      return;
    }
    const footBtn = t.closest("[data-r3d-foot]");
    if (footBtn) {
      e.preventDefault();
      e.stopPropagation();
      if (!r3dCanEdit()) { toast("View only", "Sign in as the office or a partner to edit the footprint.", "warn"); return; }
      const shape = footBtn.getAttribute("data-r3d-foot");
      const design = r3Current();
      if (design.footprintLoops && design.footprintLoops.length) {
        design.footprintLoops = [];
        design.address = "";
        r3dUI.address = "";
      }
      if (shape === "clear") design.cells = [r3CellKey(Math.floor(design.cols / 2), Math.floor(design.rows / 2))];
      else {
        const rects = R3_FOOT_SHAPES[shape];
        if (rects) design.cells = r3CellsFromRects(rects, design.cols, design.rows);
      }
      design.preset = "custom";
      r3dStructural({ resetCamera: true });
    }
  }, true);

  /* ---------- live inputs: sliders, name, colour picker ---------- */
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const colorKey = t.getAttribute("data-r3d-color");
    if (colorKey) {
      if (!r3dCanEdit()) return;
      const design = r3Current();
      if (colorKey === "wallColor" && /^#[0-9a-f]{6}$/i.test(t.value)) {
        design.wallColor = t.value;
        design.preset = "custom";
        r3dApplyLive();
      }
      return;
    }
    const key = t.getAttribute("data-r3d-key");
    if (!key) return;
    if (!r3dCanEdit()) return;
    const design = r3Current();
    if (key === "name") {
      design.name = String(t.value || "").slice(0, 56);
      r3dApplyLive();
      return;
    }
    if (t.type !== "range") return;
    const v = Number(t.value);
    if (!Number.isFinite(v)) return;
    design[key] = v;
    design.preset = key === "wallHeight" || key === "cell" ? "custom" : design.preset;
    const out = document.querySelector(`[data-r3d-out="${key}"]`);
    if (out) out.textContent = r3dFmtVal(key, v);
    const row = t.closest(".r3d-range-row");
    if (row) {
      const min = Number(t.min);
      const max = Number(t.max);
      row.style.setProperty("--p", `${r3Clamp((v - min) / Math.max(0.0001, max - min) * 100, 0, 100).toFixed(1)}%`);
    }
    r3dApplyLive();
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === "r3d-import-file") {
      const file = t.files && t.files[0];
      t.value = "";
      if (!file) return;
      if (!r3dCanEdit()) { toast("View only", "Sign in as the office or a partner to import a design.", "warn"); return; }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          const raw = parsed && parsed.design ? parsed.design : parsed;
          if (!raw || typeof raw !== "object" || !Array.isArray(raw.cells) || !raw.cells.length) throw new Error("Not a roof design");
          const d = r3NormDesign(raw);
          d.id = `R3D-${Date.now().toString(36)}`;
          d.savedId = null;
          d.updatedAt = new Date().toISOString();
          r3Store().current = d;
          r3dUI.sheet = false;
          r3dUI.address = "";
          r3dSaveNow();
          r3dResetCamera();
          toast("Design imported", `${d.name} \u00b7 ${r3FormLabel(d)}`, "ok");
          if (parseHash().route === "roof3d") render();
        } catch (err) {
          toast("That file is not a roof design", "Choose a .json file exported from the 3D Roof Studio.", "bad");
        }
      };
      reader.onerror = () => toast("File could not be opened", "Try choosing the file again.", "bad");
      reader.readAsText(file);
      return;
    }
    if (t.matches && t.matches("input[data-r3d-key], input[data-r3d-color]")) r3dSaveNow();
  });

  /* ---------- blueprint PNG export ---------- */
  var r3dExportBpPng = (design) => {
    const model = r3Build(design);
    const svg = r3SheetSvg(model, design);
    const vb = svg.match(/viewBox="0 0 ([0-9.]+) ([0-9.]+)"/);
    const sheetW = vb ? Number(vb[1]) : 1200;
    const sheetH = vb ? Number(vb[2]) : 1188;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = 2;
        const c = document.createElement("canvas");
        c.width = sheetW * scale;
        c.height = sheetH * scale;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#06182a";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, sheetW, sheetH);
        downloadDataUrl(`${r3Slug(design.name)}-blueprint.png`, c.toDataURL("image/png"));
        toast("Blueprint PNG saved", "High-resolution blueprint image saved to this device.", "ok");
      } catch (err) {
        toast("Could not draw the blueprint image", "Try the SVG download instead.", "bad");
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast("Could not draw the blueprint image", "Try the SVG download instead.", "bad");
    };
    img.src = url;
  };

  /* ---------- build the 3D roof from a typed property address ---------- */
  var r3dAddressBusy = false;
  /* The address goes through the same satellite find the estimate and work order use:
     address search, then the building outline measured into a roof ring. The ring becomes
     the 3D footprint, so the model, blueprint, takeoff and estimate all use the house
     that the satellite found. */
  var r3dBuildFromAddress = async (typed) => {
    const address = String(typed || "").replace(/\s+/g, " ").trim();
    r3dUI.address = address;
    if (!r3dCanEdit()) {
      toast("View only", "Sign in as the office or a partner to build the 3D roof.", "warn");
      return false;
    }
    if (address.length < 5) {
      toast("Type an address first", "Enter the property street address, for example 1234 12 Street SW, Calgary. The satellite finds the house from that address.", "warn");
      return false;
    }
    if (typeof measureRoofFromAddress !== "function" || typeof r3ModelFromRing !== "function") {
      toast("Satellite find is not ready", "Reload the page, then try the address again.", "warn");
      return false;
    }
    if (r3dAddressBusy) return false;
    r3dAddressBusy = true;
    try {
      const res = await measureRoofFromAddress({ address, pitch: 6 });
      if (!res || !res.ok) {
        toast("Address not found", res && res.reason === "address" ? `No map match for "${address}". Check the street number, street name and quadrant, then try again.` : "The address search did not answer. Try again in a moment.", "warn");
        return false;
      }
      const options = Array.isArray(res.options) ? res.options : [];
      const chosen = options.find((o) => String(o.id) === String(res.chosenId)) || options[0];
      const ring = chosen && Array.isArray(chosen.ring)
        ? chosen.ring.map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))
        : [];
      if (!chosen || ring.length < 3) {
        toast("No roof outline at that address", "No house outline came back for that address. Check the address, or start from a template and paint the footprint.", "warn");
        return false;
      }
      const cur = r3Current();
      /* A detached garage near the house joins the same measured outline, so the 3D
         model, blueprint and takeoff include both roofs. */
      let garage = null;
      const placeLat = Number(res.place && res.place.lat);
      const placeLon = Number(res.place && res.place.lon);
      const gLat = Number.isFinite(placeLat) && Number.isFinite(placeLon) ? placeLat : Number(chosen.lat);
      const gLon = Number.isFinite(placeLat) && Number.isFinite(placeLon) ? placeLon : Number(chosen.lon);
      if (typeof garageAt === "function" && Number.isFinite(gLat) && Number.isFinite(gLon)) {
        try {
          garage = await garageAt(
            { lat: gLat, lon: gLon },
            { pitch: Number(chosen.pitch) || 6, wallHeightFt: Number(cur.wallHeight) || 9.5, exclude: [chosen.id] }
          );
        } catch (err) { garage = null; }
      }
      const garageRing = garage && Array.isArray(garage.ring) && garage.ring.length >= 3 ? garage.ring : null;
      const built = r3ModelFromRing(ring, {
        pitch: chosen.pitch,
        roofType: chosen.roofType,
        overhangFt: chosen.overhangFt,
        wallHeight: Number(cur.wallHeight) || 9.5,
        name: address,
        material: cur.material,
        garageRing
      });
      if (!built || !built.design || !built.model) {
        toast("The 3D roof could not be built from that outline", "The house outline came back, but the roof did not solve. Try the address again, or start from a template and paint the footprint.", "warn");
        return false;
      }
      const next = r3NormDesign({
        ...built.design,
        name: address.slice(0, 56),
        preset: "satellite",
        address,
        material: cur.material || built.design.material,
        mood: cur.mood || built.design.mood,
        wallStyle: cur.wallStyle || built.design.wallStyle,
        wallColor: cur.wallColor || built.design.wallColor,
        ridgeAxis: "auto",
        savedId: null,
        footprintLoops: built.design.footprintLoops,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      const st = r3Store();
      st.current = next;
      r3dUI.sheet = false;
      r3dUI.address = address;
      r3dSaveNow();
      r3dResetCamera();
      const roofFt = Math.round(Number(chosen.roofSqFt) || 0);
      const footFt = Math.round(Number(chosen.footprintSqFt) || 0);
      const typeLabel = String(chosen.typeLabel || (chosen.estimated ? "Estimated house outline" : "House outline"));
      const garageNote = garageRing ? ` \xB7 ${String(garage.typeLabel || "Detached garage")} added` : "";
      toast("3D roof built from the address", `${next.name} \xB7 ${typeLabel} \xB7 ${footFt.toLocaleString("en-CA")} sq ft footprint \xB7 ${roofFt.toLocaleString("en-CA")} sq ft roof at ${next.pitch}/12 ${next.form}${garageNote}${chosen.estimated ? " \xB7 estimated outline, check it before you quote" : ""}`, "ok");
      return true;
    } catch (err) {
      toast("The satellite find did not finish", "Check the connection and try the address again, or start from a template and paint the footprint.", "warn");
      return false;
    } finally {
      r3dAddressBusy = false;
    }
  };

  /* ---------- action handlers ---------- */
  var handlersRoof3d = {
    "r3d-sheet": () => { r3dUI.sheet = true; },
    "r3d-close-sheet": () => { r3dUI.sheet = false; },
    "r3d-print": () => {
      setTimeout(() => {
        try { window.print(); } catch (err) {}
      }, 80);
    },
    "r3d-preset": (id) => {
      if (!r3dCanEdit()) { toast("View only", "Sign in as the office or a partner to edit the roof studio.", "warn"); return; }
      const preset = R3_PRESETS.find((p) => p.id === id);
      if (!preset) return;
      const next = r3DefaultDesign(id);
      r3Store().current = next;
      r3dUI.sheet = false;
      r3dUI.address = "";
      r3dSaveNow();
      r3dResetCamera();
      toast("Template loaded", `${next.name} \u00b7 ${r3FormLabel(next)}`, "ok");
    },
    "r3d-new": () => {
      if (!r3dCanEdit()) return;
      const next = r3DefaultDesign("hip-ranch");
      r3Store().current = next;
      r3dUI.sheet = false;
      r3dUI.address = "";
      r3dSaveNow();
      r3dResetCamera();
      toast("New design", "A fresh hip ranch is ready. The previous unsaved draft stays in saved designs if you saved it.", "ok");
    },
    "r3d-address-build": (_id, form) => {
      const field = (form && form.querySelector ? form.querySelector("#r3d-address") : null) || document.getElementById("r3d-address");
      return r3dBuildFromAddress(field ? field.value : r3dUI.address);
    },
    "r3d-footprint-paint": () => {
      if (!r3dCanEdit()) { toast("View only", "Sign in as the office or a partner to edit the roof studio.", "warn"); return; }
      const design = r3Current();
      design.footprintLoops = [];
      design.preset = "custom";
      design.address = "";
      r3dUI.address = "";
      r3dResetCamera();
      r3dSaveNow();
      toast("Grid painter ready", "The footprint is back on the grid. Click or drag squares to shape the house.", "ok");
    },
    "r3d-save-design": () => {
      if (!r3dCanEdit()) { toast("View only", "Sign in as the office or a partner to save designs.", "warn"); return; }
      const st = r3Store();
      const d = r3NormDesign(st.current);
      const now = new Date().toISOString();
      let savedId = d.savedId;
      const entry = r3Clone({ ...d, updatedAt: now });
      if (savedId && st.saved.some((s) => s.id === savedId)) {
        const idx = st.saved.findIndex((s) => s.id === savedId);
        entry.id = savedId;
        entry.savedId = savedId;
        st.saved[idx] = entry;
      } else {
        savedId = `RS-${Date.now().toString(36)}`;
        entry.id = savedId;
        entry.savedId = savedId;
        st.saved.unshift(entry);
        d.savedId = savedId;
        st.current = d;
      }
      r3dSaveNow();
      toast("Design saved", `${d.name} \u00b7 ${r3FormLabel(d)} saved in your workspace.`, "ok");
    },
    "r3d-duplicate": () => {
      if (!r3dCanEdit()) return;
      const st = r3Store();
      const d = r3NormDesign(st.current);
      const copy = r3Clone(d);
      copy.id = `R3D-${Date.now().toString(36)}`;
      copy.savedId = null;
      copy.name = `${d.name} copy`.slice(0, 56);
      copy.updatedAt = new Date().toISOString();
      st.current = copy;
      r3dSaveNow();
      toast("Design copied", "Change anything you like, then save it as a new design.", "ok");
    },
    "r3d-load-saved": (id) => {
      const st = r3Store();
      const rec = st.saved.find((s) => s.id === id);
      if (!rec) { toast("Design not found", "It may have been removed from your saved designs.", "warn"); return; }
      const d = r3NormDesign(r3Clone(rec));
      d.id = rec.id;
      d.savedId = rec.id;
      st.current = d;
      r3dUI.sheet = false;
      r3dUI.address = "";
      r3dSaveNow();
      r3dResetCamera();
      toast("Design loaded", `${d.name} \u00b7 ${r3FormLabel(d)}`, "ok");
    },
    "r3d-delete-saved": (id) => {
      const st = r3Store();
      const rec = st.saved.find((s) => s.id === id);
      if (!rec) return;
      openModal({
        title: "Delete saved design?",
        subtitle: rec.name,
        submitLabel: "Delete design",
        action: "r3d-delete-saved-yes",
        danger: true,
        body: `<input type="hidden" id="r3d-delete-id" value="${r3Esc(rec.id)}"><div class="note bad">${icon("alert")}<b>${r3Esc(rec.name)}</b> will be removed from your saved designs. The design open in the studio stays as it is until you save again.</div>`
      });
    },
    "r3d-delete-saved-yes": () => {
      const st = r3Store();
      const id = val("r3d-delete-id");
      const rec = st.saved.find((s) => s.id === id);
      st.saved = st.saved.filter((s) => s.id !== id);
      if (st.current && st.current.savedId === id) st.current.savedId = null;
      r3dSaveNow();
      closeModal();
      toast("Saved design removed", rec ? rec.name : "", "ok");
    },
    "r3d-export-json": () => {
      const d = r3Current();
      download(`${r3Slug(d.name)}-roof-design.json`, JSON.stringify({ app: "Tiger Striped 3D Roof Studio", kind: "roof-design", version: 1, exportedAt: new Date().toISOString(), design: d }, null, 2), "application/json");
      toast("Design exported", "A .json copy was saved to this device. Import it back any time.", "ok");
    },
    "r3d-export-svg": () => {
      const d = r3Current();
      const model = r3Build(d);
      download(`${r3Slug(d.name)}-blueprint.svg`, r3SheetSvg(model, d), "image/svg+xml");
      toast("Blueprint SVG saved", "Open it in any browser or drawing app.", "ok");
    },
    "r3d-export-3d": () => {
      const canvas = document.getElementById("r3d-canvas");
      if (!r3dEngine || r3dEngine.canvas !== canvas) { toast("3D view not ready", "Wait for the 3D view to finish loading, then try again.", "warn"); return; }
      try {
        r3dEngine.draw();
        const url = canvas.toDataURL("image/png");
        downloadDataUrl(`${r3Slug(r3Current().name)}-3d.png`, url);
        toast("3D snapshot saved", "A PNG picture was saved to this device.", "ok");
      } catch (err) {
        toast("Could not save the 3D picture", "Try again once the view has finished drawing.", "bad");
      }
    },
    "r3d-share-design": () => {
      const d = r3Current();
      const url = `${location.origin}${location.pathname}${location.search}#/roof3d?design=${r3dShareToken(d)}`;
      r3dUI.shareUrl = url;
      r3dUI.sheet = false;
      if (parseHash().route === "roof3d") render();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => toast("Share link copied", "Paste it in a message or email. Anyone who opens it sees this design.", "ok")).catch(() => toast("Share link ready", "Copy the link from the share box and send it on.", "ok"));
          return;
        }
      } catch (err) {}
      toast("Share link ready", "Copy the link from the share box and send it on.", "ok");
    },
    "r3d-copy-share": () => {
      const input = document.getElementById("r3d-share-url");
      const url = r3dUI.shareUrl || (input ? input.value : "");
      if (!url) return;
      try {
        if (input) { input.focus(); input.select(); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(() => toast("Share link copied", "Paste it in a message or email.", "ok")).catch(() => { try { document.execCommand("copy"); toast("Share link copied", "", "ok"); } catch (err) {} });
        } else {
          document.execCommand("copy");
          toast("Share link copied", "", "ok");
        }
      } catch (err) { toast("Copy the link", "Select the link in the box and copy it.", "warn"); }
    },
    "r3d-close-share": () => {
      r3dUI.shareUrl = "";
      if (parseHash().route === "roof3d") render();
    },
    "r3d-to-estimate": () => {
      const d = r3Current();
      const model = r3Build(d);
      const mt = r3MatTakeoff(model, d);
      const fin = roofFinishOfJob({ finish: d.material });
      try {
        B.trade = "roofing";
        B.address = String(d.address || "").trim();
        B.finish = fin.id;
        B.product = roofFinishDefaultBrand(fin.id);
        if (typeof defaultColour === "function") B.colour = defaultColour("roofing", B.product) || B.colour;
        B.areaSqft = Math.max(100, Math.round(mt.roofArea));
        B.pitch = Math.max(2, Math.min(16, Math.round((Number(d.pitch) || 6.5) * 10) / 10));
        B.roofType = d.form === "gable" ? "gable" : "hip";
        B.roofPanels = [];
        B.roofRuns = {};
        B.lineEdits = {};
        B.lineChoice = {};
        B.notes = `From 3D Roof Studio: ${d.name} (${r3FormLabel(d)}, ${mt.squares.toFixed(1)} squares measured at 5% waste).`;
        if (typeof remember2 === "function") remember2();
        toast("Sent to Estimate portal", `${fin.label} \xB7 ${Math.round(mt.roofArea).toLocaleString()} sq ft \xB7 ${d.name}`, "ok");
        location.hash = "#/estimator";
      } catch (err) {
        toast("Could not open the estimate", "Open the Estimate portal and pick this finish there.", "warn");
      }
    },
    "r3d-bp-png": () => { r3dExportBpPng(r3Current()); }
  };
