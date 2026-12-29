  // files/js/roof3d-core.js
  /* 3D Roof Studio: one design, one model. The same roof faces, ridges, hips, valleys
     and eaves drive the 3D view, the live takeoff and the automatic blueprint. It all
     runs on this device with plain geometry and a WebGL canvas. No outside service,
     no API key, no upload. */
  var R3_GRID_COLS = 14;
  var R3_GRID_ROWS = 10;
  var R3_TWO_PITCH_CHOICES = [
    { id: "gable-single", form: "gable", twoPitch: false, label: "Gable", short: "2 slopes \u00b7 1 ridge", desc: "Two straight slopes meet at one ridge. Cross wings form valleys." },
    { id: "hip-single", form: "hip", twoPitch: false, label: "Hip / Valley", short: "4 slopes \u00b7 hips", desc: "All sides slope. Hips sit at outside corners and valleys form on L, T and U plans." },
    { id: "pyramid", form: "pyramid", twoPitch: false, label: "Pyramid", short: "4 slopes \u00b7 1 apex", desc: "All four sides climb to a single apex." },
    { id: "shed", form: "shed", twoPitch: false, label: "Shed", short: "1 clean slope", desc: "One mono-pitch slope from a low eave to a high wall." },
    { id: "flat", form: "flat", twoPitch: false, label: "Flat", short: "Level deck", desc: "A level roof deck with a clean fascia edge." },
    { id: "mansard", form: "hip", twoPitch: true, label: "Mansard", short: "Steep skirt \u00b7 low top", desc: "A steep lower skirt with a shallow upper hip." },
    { id: "gambrel", form: "gable", twoPitch: true, label: "Gambrel", short: "Barn profile", desc: "A barn roof: steep lower pitch with a shallow upper pitch." }
  ];
  var R3_MAT_FAMILIES = [
    { id: "asphalt", label: "Asphalt shingle", hint: "Layered tabs \u00b7 matte granules" },
    { id: "metal", label: "Standing seam metal", hint: "Vertical ribs \u00b7 clean sheen" },
    { id: "tile", label: "Clay tile", hint: "Barrel rows \u00b7 earthy colour" },
    { id: "slate", label: "Slate", hint: "Stone courses \u00b7 natural cleft" },
    { id: "cedar", label: "Cedar shake", hint: "Split shakes \u00b7 deep grain" }
  ];
  var R3_MATERIALS = [
    { id: "charcoal", label: "Charcoal architectural shingle", short: "Charcoal", mat: 0, family: "asphalt", pattern: "shingle", profile: "Architectural laminate", finish: "Matte mineral granules", detail: "Layered charcoal tabs with deep shadow lines. A neutral cover that suits most homes and hides dust well.", color: "#3b4148", capColor: "#262b31", swatch: "#454b52" },
    { id: "black", label: "Black architectural shingle", short: "Black", mat: 0, family: "asphalt", pattern: "shingle", profile: "Architectural laminate", finish: "Deep black granules", detail: "Deep black tabs with crisp shadow lines for a sharp, modern contrast.", color: "#23272c", capColor: "#15181c", swatch: "#24282d" },
    { id: "weathered", label: "Weathered grey shingle", short: "Driftwood", mat: 0, family: "asphalt", pattern: "shingle", profile: "Architectural laminate", finish: "Heathered grey granules", detail: "Mixed grey tabs that mimic aged cedar and soften bright sunlight.", color: "#7a756c", capColor: "#5c574f", swatch: "#847e74" },
    { id: "brown", label: "Brown architectural shingle", short: "Bark brown", mat: 0, family: "asphalt", pattern: "shingle", profile: "Architectural laminate", finish: "Warm brown granules", detail: "Warm brown layering that pairs with natural siding, brick and timber trim.", color: "#5e4433", capColor: "#3e2a1f", swatch: "#6b4d39" },
    { id: "pewter", label: "Pewter architectural shingle", short: "Pewter", mat: 0, family: "asphalt", pattern: "shingle", profile: "Architectural laminate", finish: "Cool grey granules", detail: "A mid-tone grey with cool undertones. Good for modern and coastal-looking homes.", color: "#60676e", capColor: "#4b5258", swatch: "#6c7379" },
    { id: "metal-charcoal", label: "Standing seam metal \u00b7 charcoal", short: "Charcoal steel", mat: 1, family: "metal", pattern: "metal", profile: "Standing seam ribs", finish: "Matte charcoal coating", detail: "Tall vertical ribs with a low-sheen charcoal finish and strong shadow lines.", color: "#39434d", capColor: "#26303a", swatch: "#485663" },
    { id: "metal-copper", label: "Standing seam metal \u00b7 copper", short: "Copper", mat: 1, family: "metal", pattern: "metal", profile: "Standing seam ribs", finish: "Satin copper tone", detail: "Warm copper colour with a soft metallic sheen and crisp raised seams.", color: "#b06a47", capColor: "#864c32", swatch: "#c07853" },
    { id: "metal-green", label: "Standing seam metal \u00b7 forest", short: "Forest green", mat: 1, family: "metal", pattern: "metal", profile: "Standing seam ribs", finish: "Forest green coating", detail: "Deep forest green painted steel. A quiet, traditional look for country homes.", color: "#2e493f", capColor: "#1f332c", swatch: "#36584c" },
    { id: "metal-silver", label: "Standing seam metal \u00b7 galvalume", short: "Galvalume", mat: 1, family: "metal", pattern: "metal", profile: "Standing seam ribs", finish: "Bright metallic silver", detail: "Bare silver-grey steel with reflective seams. Bright and clean on modern builds.", color: "#aab4ba", capColor: "#7b878f", swatch: "#c0c9ce" },
    { id: "tile-terracotta", label: "Clay tile \u00b7 terracotta", short: "Terracotta", mat: 2, family: "tile", pattern: "tile", profile: "Barrel clay tile", finish: "Unglazed terracotta", detail: "Classic curved clay barrels with warm orange-red colour and deep row shadows.", color: "#b3552f", capColor: "#883f21", swatch: "#c25f36" },
    { id: "tile-sand", label: "Clay tile \u00b7 sand", short: "Sand clay", mat: 2, family: "tile", pattern: "tile", profile: "Barrel clay tile", finish: "Buff clay", detail: "Soft sand-coloured clay barrels. Light, warm and good for Spanish or Tuscan styles.", color: "#c39a6d", capColor: "#987650", swatch: "#cfa77a" },
    { id: "tile-graphite", label: "Clay tile \u00b7 graphite", short: "Graphite clay", mat: 2, family: "tile", pattern: "tile", profile: "Barrel clay tile", finish: "Glazed graphite", detail: "Dark graphite clay with a slight glaze. Traditional shape in a modern colour.", color: "#464a4d", capColor: "#2f3235", swatch: "#55595d" },
    { id: "slate", label: "Natural slate", short: "Natural slate", mat: 3, family: "slate", pattern: "slate", profile: "Cleft stone slate", finish: "Blue-grey natural stone", detail: "Staggered stone pieces with fine riven texture and subtle blue-grey colour drift.", color: "#4c5965", capColor: "#333e47", swatch: "#56636f" },
    { id: "slate-blue", label: "Blue slate", short: "Blue slate", mat: 3, family: "slate", pattern: "slate", profile: "Cleft stone slate", finish: "Blue-black natural stone", detail: "Deeper blue-black slate with crisp square edges and a low, cool sheen.", color: "#40546a", capColor: "#2d3c4c", swatch: "#4a6079" },
    { id: "slate-multi", label: "Multi-colour slate", short: "Mixed slate", mat: 3, family: "slate", pattern: "slate", profile: "Cleft stone slate", finish: "Mixed purple, green and grey", detail: "A soft mix of purple, green and grey stone pieces for an older, hand-laid look.", color: "#5a5a63", capColor: "#42424a", swatch: "#67646b" },
    { id: "cedar", label: "Cedar shake", short: "Natural cedar", mat: 4, family: "cedar", pattern: "cedar", profile: "Hand-split shake", finish: "Warm sawn face", detail: "Hand-split shakes with warm honey-brown grain and deep shadow gaps.", color: "#8b6343", capColor: "#684930", swatch: "#9a7150" },
    { id: "cedar-grey", label: "Weathered cedar", short: "Weathered cedar", mat: 4, family: "cedar", pattern: "cedar", profile: "Hand-split shake", finish: "Silver-grey aged face", detail: "Silver-grey aged cedar with a soft grain. A relaxed, natural look.", color: "#85796c", capColor: "#645b51", swatch: "#93877a" }
  ];
  var R3_WALL_STYLES = [
    { id: "siding", label: "Lap siding", short: "Lap", mat: 5, pattern: "siding", detail: "Horizontal lap boards with a crisp shadow line under every course." },
    { id: "board", label: "Board & batten", short: "Board", mat: 19, pattern: "board", detail: "Vertical boards with raised battens. Strong lines for modern and farmhouse walls." },
    { id: "brick", label: "Brick", short: "Brick", mat: 6, pattern: "brick", detail: "Staggered brick courses with recessed mortar and a warm kiln tone." },
    { id: "stucco", label: "Stucco", short: "Stucco", mat: 7, pattern: "stucco", detail: "Trowelled cement finish with a soft, mottled grain." },
    { id: "stone", label: "Stone veneer", short: "Stone", mat: 20, pattern: "stone", detail: "Irregular layered stones with deep mortar joints for a solid base." },
    { id: "cedar", label: "Cedar siding", short: "Cedar", mat: 21, pattern: "cedar", detail: "Horizontal cedar boards with warm grain and tight shadow gaps." }
  ];
  var R3_WALL_COLORS = ["#e8e2d6", "#d7cdbb", "#9caa90", "#7e93a8", "#56616b", "#3d444b", "#e3c7a0", "#8f4138", "#a5614b", "#6f7e6b"];
  var R3_MOODS = [
    { id: "day", label: "Day" },
    { id: "golden", label: "Golden" },
    { id: "dusk", label: "Dusk" },
    { id: "night", label: "Night" }
  ];
  var R3_PRESETS = [
    { id: "gable-craftsman", name: "Craftsman Gable", form: "gable", twoPitch: false, pitch: 9, overhang: 2, wallHeight: 9.5, wallStyle: "siding", wallColor: "#b7c1aa", material: "brown", mood: "day", cells: [["rect", 2, 2, 10, 6]] },
    { id: "hip-ranch", name: "Hip Ranch", form: "hip", twoPitch: false, pitch: 6.5, overhang: 2, wallHeight: 9.5, wallStyle: "siding", wallColor: "#ded6c6", material: "charcoal", mood: "day", cells: [["rect", 1, 2, 12, 7]] },
    { id: "l-valley", name: "L-Shape Valley", form: "hip", twoPitch: false, pitch: 7, overhang: 1.75, wallHeight: 9.5, wallStyle: "siding", wallColor: "#c9c1b2", material: "charcoal", mood: "golden", cells: [["rect", 2, 1, 9, 5], ["rect", 2, 5, 5, 4]] },
    { id: "cross-gable", name: "Cross-Wing Farmhouse", form: "hip", twoPitch: false, pitch: 8, overhang: 1.5, wallHeight: 9.5, wallStyle: "siding", wallColor: "#e6e0d4", material: "slate", mood: "day", cells: [["rect", 1, 3, 12, 4], ["rect", 5, 1, 4, 8]] },
    { id: "two-storey", name: "Two-Storey Hip", form: "hip", twoPitch: false, pitch: 5.5, overhang: 2, wallHeight: 18.5, wallStyle: "siding", wallColor: "#9fb2c4", material: "charcoal", mood: "golden", cells: [["rect", 2, 1, 11, 8]] },
    { id: "modern-shed", name: "Modern Shed Roof", form: "shed", twoPitch: false, pitch: 4, overhang: 1.25, wallHeight: 10.5, wallStyle: "board", wallColor: "#3e464e", material: "metal-charcoal", mood: "day", shedHigh: "front", cells: [["rect", 2, 2, 11, 7]] },
    { id: "mansard-manor", name: "Mansard Manor", form: "hip", twoPitch: true, pitch: 5, lowerPitch: 72, breakRun: 3.25, overhang: 1.5, wallHeight: 10, wallStyle: "brick", wallColor: "#9c604a", material: "slate-blue", mood: "dusk", cells: [["rect", 2, 2, 10, 7]] },
    { id: "gambrel-barn", name: "Gambrel Barn", form: "gable", twoPitch: true, pitch: 6, lowerPitch: 72, breakRun: 4, overhang: 1.25, wallHeight: 10.5, wallStyle: "board", wallColor: "#8c3f36", material: "metal-charcoal", mood: "golden", cells: [["rect", 2, 2, 10, 7]] },
    { id: "u-courtyard", name: "Courtyard Villa", form: "hip", twoPitch: false, pitch: 6, overhang: 1.5, wallHeight: 10, wallStyle: "stucco", wallColor: "#e4cfaa", material: "tile-terracotta", mood: "golden", cells: [["rect", 1, 1, 10, 4], ["rect", 1, 5, 3, 4], ["rect", 8, 5, 3, 4]] },
    { id: "pyramid-pavilion", name: "Pyramid Pavilion", form: "pyramid", twoPitch: false, pitch: 9, overhang: 2, wallHeight: 9.5, wallStyle: "board", wallColor: "#d6cbb8", material: "cedar", mood: "day", cells: [["rect", 4, 2, 7, 7]] },
    { id: "hip-wing", name: "House & Garage Wing", form: "hip", twoPitch: false, pitch: 7, overhang: 1.75, wallHeight: 9.5, wallStyle: "siding", wallColor: "#c7d0d5", material: "brown", mood: "day", cells: [["rect", 1, 2, 9, 6], ["rect", 9, 1, 4, 5]] },
    { id: "copper-craftsman", name: "Copper Craftsman", form: "gable", twoPitch: false, pitch: 9, overhang: 2.25, wallHeight: 10, wallStyle: "cedar", wallColor: "#c9b28f", material: "metal-copper", mood: "golden", cells: [["rect", 2, 2, 10, 6]] },
    { id: "galvalume-farmhouse", name: "Galvalume Farmhouse", form: "gable", twoPitch: false, pitch: 8, overhang: 1.75, wallHeight: 9.5, wallStyle: "board", wallColor: "#ece8df", material: "metal-silver", mood: "day", cells: [["rect", 2, 2, 10, 6]] },
    { id: "green-valley-barn", name: "Green Valley Barn", form: "gable", twoPitch: true, pitch: 6, lowerPitch: 72, breakRun: 4, overhang: 1.25, wallHeight: 10.5, wallStyle: "board", wallColor: "#b23c2e", material: "metal-green", mood: "day", cells: [["rect", 2, 2, 10, 7]] },
    { id: "terracotta-hacienda", name: "Terracotta Hacienda", form: "hip", twoPitch: false, pitch: 6, overhang: 1.75, wallHeight: 9.5, wallStyle: "stucco", wallColor: "#e8d2ad", material: "tile-sand", mood: "golden", cells: [["rect", 2, 1, 9, 5], ["rect", 2, 5, 5, 4]] },
    { id: "blue-slate-victorian", name: "Blue Slate Victorian", form: "gable", twoPitch: false, pitch: 11, overhang: 2.25, wallHeight: 11, wallStyle: "siding", wallColor: "#d7d2c8", material: "slate-blue", mood: "dusk", cells: [["rect", 1, 3, 12, 4], ["rect", 5, 1, 4, 8]] },
    { id: "cedar-lodge", name: "Cedar Lodge", form: "hip", twoPitch: false, pitch: 8, overhang: 2, wallHeight: 9.5, wallStyle: "cedar", wallColor: "#8a6b4e", material: "cedar", mood: "golden", cells: [["rect", 1, 2, 9, 6], ["rect", 9, 1, 4, 5]] }
  ];
  var r3SvgEsc = (text) => String(text ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  var r3Clone = (obj) => JSON.parse(JSON.stringify(obj));
  var r3Clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  var r3Num = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  var r3FtIn = (feet) => {
    const inches = Math.max(0, Math.round(r3Num(feet) * 12));
    return `${Math.floor(inches / 12)}'-${inches % 12}"`;
  };
  var r3Slug = (text) => String(text || "roof-design").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "roof-design";
  var r3MatInfo = (id) => R3_MATERIALS.find((m) => m.id === id) || R3_MATERIALS[0];
  var r3WallStyleInfo = (id) => R3_WALL_STYLES.find((w) => w.id === id) || R3_WALL_STYLES[0];
  var r3HexRgb = (hex, fallback = [0.5, 0.5, 0.5]) => {
    const h = String(hex || "").replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(h)) return fallback;
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  };
  var r3SlopeFactor = (slope) => Math.hypot(1, r3Num(slope, 0));
  var r3PitchToSlope = (risePer12) => Math.max(0, r3Num(risePer12, 6)) / 12;
  var r3DegToSlope = (deg) => Math.tan(r3Num(deg, 0) * Math.PI / 180);
  var r3SlopeToDeg = (slope) => Math.atan(Math.max(0, r3Num(slope))) * 180 / Math.PI;
  var r3PitchLabel = (rise) => {
    if (!(rise > 0.05)) return "FLAT";
    const r = Math.round(rise * 2) / 2;
    const txt = Number.isInteger(r) ? String(r) : r.toFixed(1);
    return `${txt}/12`;
  };
  /* ---------- footprint grid ---------- */
  var r3CellKey = (c, r) => `${c},${r}`;
  var r3ParseCell = (key) => {
    const m = String(key || "").match(/^(-?\d+),(-?\d+)$/);
    return m ? { c: Number(m[1]), r: Number(m[2]) } : null;
  };
  var r3CellsFromRects = (rects = [], cols = R3_GRID_COLS, rows = R3_GRID_ROWS) => {
    const out = new Set();
    rects.forEach(([kind, c0, r0, w, h]) => {
      if (kind !== "rect") return;
      for (let c = c0; c < c0 + w; c += 1) {
        for (let r = r0; r < r0 + h; r += 1) {
          if (c >= 0 && c < cols && r >= 0 && r < rows) out.add(r3CellKey(c, r));
        }
      }
    });
    return [...out];
  };
  var R3_FOOT_SHAPES = {
    rect: [["rect", 2, 2, 10, 6]],
    lshape: [["rect", 2, 1, 9, 5], ["rect", 2, 6, 5, 3]],
    tshape: [["rect", 1, 2, 12, 4], ["rect", 5, 6, 4, 3]],
    ushape: [["rect", 1, 1, 10, 4], ["rect", 1, 5, 3, 4], ["rect", 8, 5, 3, 4]],
    cross: [["rect", 1, 3, 12, 4], ["rect", 5, 1, 4, 8]]
  };
  var r3PresetCells = (presetId) => {
    const p = R3_PRESETS.find((x) => x.id === presetId);
    return p ? r3CellsFromRects(p.cells) : [];
  };
  var r3DefaultDesign = (presetId = "hip-ranch") => {
    const p = R3_PRESETS.find((x) => x.id === presetId) || R3_PRESETS[0];
    return r3NormDesign({
      id: `R3D-${Date.now().toString(36)}`,
      name: p.name,
      preset: p.id,
      cols: R3_GRID_COLS,
      rows: R3_GRID_ROWS,
      cell: 3,
      cells: r3PresetCells(p.id),
      wallHeight: p.wallHeight,
      wallStyle: p.wallStyle,
      wallColor: p.wallColor,
      form: p.form,
      twoPitch: p.twoPitch,
      pitch: p.pitch,
      lowerPitch: p.lowerPitch || 70,
      breakRun: p.breakRun || 3.5,
      overhang: p.overhang,
      ridgeAxis: "auto",
      shedHigh: p.shedHigh || "front",
      ridgeLift: 0,
      ridgeShiftX: 0,
      ridgeShiftZ: 0,
      material: p.material,
      mood: p.mood || "day",
      savedId: null
    });
  };
  var r3NormDesign = (raw) => {
    const d = raw && typeof raw === "object" ? raw : {};
    const base = {
      id: `R3D-${Date.now().toString(36)}`,
      name: "Untitled roof design",
      address: "",
      preset: "custom",
      cols: R3_GRID_COLS,
      rows: R3_GRID_ROWS,
      cell: 3,
      cells: [],
      wallHeight: 9.5,
      wallStyle: "siding",
      wallColor: "#ded6c6",
      form: "hip",
      twoPitch: false,
      pitch: 6.5,
      lowerPitch: 70,
      breakRun: 3.5,
      overhang: 1.75,
      ridgeAxis: "auto",
      shedHigh: "front",
      ridgeLift: 0,
      ridgeShiftX: 0,
      ridgeShiftZ: 0,
      material: "charcoal",
      mood: "day",
      footprintLoops: [],
      savedId: null,
      updatedAt: new Date().toISOString()
    };
    const out = { ...base };
    out.id = typeof d.id === "string" && d.id ? d.id : base.id;
    out.name = String(d.name || base.name).replace(/[<>]/g, "").trim().slice(0, 56) || base.name;
    /* The typed property address the satellite outline was found from, kept so the
       studio remembers where a measured roof came from. */
    out.address = String(d.address || "").replace(/[<>]/g, "").trim().slice(0, 140);
    out.preset = String(d.preset || "custom").slice(0, 40);
    out.cols = R3_GRID_COLS;
    out.rows = R3_GRID_ROWS;
    out.cell = r3Clamp(r3Num(d.cell, 3), 2, 4.5);
    const validCells = [...new Set((Array.isArray(d.cells) ? d.cells : []).map((key) => {
      const p = r3ParseCell(key);
      return p && p.c >= 0 && p.c < R3_GRID_COLS && p.r >= 0 && p.r < R3_GRID_ROWS ? r3CellKey(p.c, p.r) : "";
    }).filter(Boolean))];
    out.cells = validCells.length ? validCells : r3PresetCells("hip-ranch");
    out.wallHeight = r3Clamp(r3Num(d.wallHeight, 9.5), 7.5, 24);
    out.wallStyle = R3_WALL_STYLES.some((w) => w.id === d.wallStyle) ? d.wallStyle : "siding";
    out.wallColor = /^#[0-9a-f]{6}$/i.test(String(d.wallColor || "")) ? String(d.wallColor) : base.wallColor;
    out.form = ["gable", "hip", "pyramid", "shed", "flat"].includes(d.form) ? d.form : "hip";
    out.twoPitch = Boolean(d.twoPitch) && (out.form === "gable" || out.form === "hip");
    out.pitch = r3Clamp(r3Num(d.pitch, 6.5), 2, 16);
    out.lowerPitch = r3Clamp(r3Num(d.lowerPitch, 70), 35, 82);
    out.breakRun = r3Clamp(r3Num(d.breakRun, 3.5), 0.75, 9);
    out.overhang = r3Clamp(r3Num(d.overhang, 1.75), 0, 3.5);
    out.ridgeAxis = ["auto", "x", "z"].includes(d.ridgeAxis) ? d.ridgeAxis : "auto";
    out.shedHigh = ["front", "back", "right", "left"].includes(d.shedHigh) ? d.shedHigh : "front";
    out.ridgeLift = r3Clamp(r3Num(d.ridgeLift, 0), -4, 12);
    out.ridgeShiftX = r3Clamp(r3Num(d.ridgeShiftX, 0), -8, 8);
    out.ridgeShiftZ = r3Clamp(r3Num(d.ridgeShiftZ, 0), -8, 8);
    out.material = R3_MATERIALS.some((m) => m.id === d.material) ? d.material : "charcoal";
    out.mood = R3_MOODS.some((m) => m.id === d.mood) ? d.mood : "day";
    out.footprintLoops = (Array.isArray(d.footprintLoops) ? d.footprintLoops : [])
      .map((loop) => (Array.isArray(loop) ? loop : [])
        .map((p) => ({ x: Number(p && p.x), z: Number(p && p.z) }))
        .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z)))
      .filter((loop) => loop.length >= 3)
      .slice(0, 4);
    out.savedId = typeof d.savedId === "string" && d.savedId ? d.savedId : null;
    out.updatedAt = typeof d.updatedAt === "string" && d.updatedAt ? d.updatedAt : new Date().toISOString();
    if (out.form === "flat") {
      out.twoPitch = false;
    }
    if (!["gable", "hip"].includes(out.form)) out.twoPitch = false;
    return out;
  };
  var r3FormChoice = (d) => {
    if (d.twoPitch && d.form === "hip") return "mansard";
    if (d.twoPitch && d.form === "gable") return "gambrel";
    if (d.form === "gable") return "gable-single";
    if (d.form === "hip") return "hip-single";
    return d.form;
  };
  var r3FormLabel = (d) => {
    const c = R3_TWO_PITCH_CHOICES.find((x) => x.id === r3FormChoice(d));
    return c ? c.label : "Hip / Valley";
  };
  var r3Store = () => {
    const s2 = get();
    if (!s2.roofing) s2.roofing = {};
    if (!s2.roofing.roofStudio || typeof s2.roofing.roofStudio !== "object") s2.roofing.roofStudio = { current: null, saved: [] };
    const st = s2.roofing.roofStudio;
    if (!Array.isArray(st.saved)) st.saved = [];
    return st;
  };
  var r3Current = () => {
    const st = r3Store();
    if (!st.current || typeof st.current !== "object") st.current = r3DefaultDesign("hip-ranch");
    st.current = r3NormDesign(st.current);
    return st.current;
  };
  var r3CanEdit = () => ["admin", "sales", "contractor", "worker"].includes(get().role);

  /* ---------- geometry helpers ---------- */
  var r3SignedArea = (poly = []) => {
    let sum = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      sum += a.x * b.z - b.x * a.z;
    }
    return sum / 2;
  };
  var r3Area = (poly = []) => Math.abs(r3SignedArea(poly));
  var r3CleanPoly = (poly = [], eps = 0.015) => {
    let pts = [];
    for (const p of poly) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      const prev = pts[pts.length - 1];
      if (prev && Math.hypot(p.x - prev.x, p.z - prev.z) < eps) continue;
      pts.push({ x: p.x, z: p.z });
    }
    if (pts.length > 2) {
      const first = pts[0];
      const last = pts[pts.length - 1];
      if (Math.hypot(first.x - last.x, first.z - last.z) < eps) pts.pop();
    }
    let changed = true;
    while (changed && pts.length > 3) {
      changed = false;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[(i + pts.length - 1) % pts.length];
        const b = pts[i];
        const c = pts[(i + 1) % pts.length];
        const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
        const l1 = Math.hypot(b.x - a.x, b.z - a.z);
        const l2 = Math.hypot(c.x - b.x, c.z - b.z);
        const dot = (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z);
        if (Math.abs(cross) < 1e-5 * Math.max(1, l1 * l2) && dot >= 0) {
          pts.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    return pts.length >= 3 ? pts : [];
  };
  var r3MergeCollinear = (poly = [], tol = 0.02) => {
    let pts = poly.slice();
    let changed = true;
    while (changed && pts.length > 3) {
      changed = false;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[(i + pts.length - 1) % pts.length];
        const b = pts[i];
        const c = pts[(i + 1) % pts.length];
        const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
        const len = Math.hypot(c.x - a.x, c.z - a.z);
        if (Math.abs(cross) < tol * Math.max(1, len)) {
          pts.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    return pts;
  };
  /* Footprint outline tracing from painted grid cells. Cell edges that touch another
     painted cell cancel, leaving the outer boundary. Multiple buildings are kept as
     separate loops; any enclosed hole is bridged. */
  var r3FootprintLoops = (cells = [], cellSize = 3, cols = R3_GRID_COLS, rows = R3_GRID_ROWS) => {
    const filled = new Array((cols + 1) * (rows + 1)).fill(false);
    const set = new Set(cells);
    set.forEach((key) => {
      const p = r3ParseCell(key);
      if (p && p.c >= 0 && p.c < cols && p.r >= 0 && p.r < rows) filled[p.r * (cols + 1) + p.c] = true;
    });
    const edges = new Map();
    const vk = (c, r) => `${c},${r}`;
    const addEdge = (a, b) => {
      const key = `${a}>${b}`;
      const rev = `${b}>${a}`;
      if (edges.has(rev)) edges.delete(rev);
      else edges.set(key, { a, b });
    };
    set.forEach((key) => {
      const p = r3ParseCell(key);
      if (!p) return;
      const { c, r } = p;
      addEdge(vk(c, r), vk(c + 1, r));
      addEdge(vk(c + 1, r), vk(c + 1, r + 1));
      addEdge(vk(c + 1, r + 1), vk(c, r + 1));
      addEdge(vk(c, r + 1), vk(c, r));
    });
    const outgoing = new Map();
    const handleKey = (v) => {
      const [c, r] = v.split(",").map(Number);
      return [c, r];
    };
    const edgeKey = (a, b) => `${a}|${b}`;
    edges.forEach((e) => {
      if (!outgoing.has(e.a)) outgoing.set(e.a, []);
      outgoing.get(e.a).push(e);
    });
    const used = new Set();
    const loops = [];
    const turnAngle = (from, to, cand) => {
      const ix = to[0] - from[0];
      const iz = to[1] - from[1];
      const ca = handleKey(cand.a);
      const cb = handleKey(cand.b);
      const ox = cb[0] - ca[0];
      const oz = cb[1] - ca[1];
      return Math.atan2(ix * oz - iz * ox, ix * ox + iz * oz);
    };
    edges.forEach((startEdge) => {
      const k0 = edgeKey(startEdge.a, startEdge.b);
      if (used.has(k0)) return;
      const loopVerts = [];
      let cur = startEdge;
      let guard = 0;
      while (cur && guard < 600) {
        guard += 1;
        const k = edgeKey(cur.a, cur.b);
        if (used.has(k)) break;
        used.add(k);
        loopVerts.push(handleKey(cur.a));
        const a = handleKey(cur.a);
        const b = handleKey(cur.b);
        const nextList = (outgoing.get(cur.b) || []).filter((cand) => !used.has(edgeKey(cand.a, cand.b)));
        if (!nextList.length) break;
        /* Where two painted corners touch, take the sharpest left turn so each
           outline hugs its own filled squares and stays a simple polygon. */
        let next = nextList[0];
        if (nextList.length > 1) {
          let best = -Infinity;
          nextList.forEach((cand) => {
            const ang = turnAngle(a, b, cand);
            if (ang > best) { best = ang; next = cand; }
          });
        }
        cur = next;
      }
      if (loopVerts.length < 4) return;
      let poly = loopVerts.map(([c, r]) => ({ x: c * cellSize, z: r * cellSize }));
      let area = r3SignedArea(poly);
      if (area < -1e-6) {
        /* reverse to counter-clockwise (holes are skipped: a painted ring is treated as a solid pad) */
        return;
      }
      if (Math.abs(area) < cellSize * cellSize * 0.5) return;
      poly = r3MergeCollinear(poly);
      if (poly.length >= 3) loops.push(poly);
    });
    loops.sort((a, b) => r3Area(b) - r3Area(a));
    return loops;
  };
  /* Offset a polygon outward (positive) or inward (negative, used by tests and framing). */
  var r3OffsetPoly = (poly = [], dist = 0) => {
    if (dist === 0) return poly.map((p) => ({ x: p.x, z: p.z }));
    const pts = rpOffset(poly.map((p) => ({ x: p.x, y: p.z })), dist);
    return r3CleanPoly(pts.map((p) => ({ x: p.x, z: p.y })), 0.005);
  };

  var r3ClipIneq = (poly = [], fa = 0, fb = 0, fc = 0) => {
    if (!poly.length) return [];
    const out = [];
    const val = (p) => fa * p.x + fb * p.z + fc;
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const va = val(a);
      const vb = val(b);
      const ina = va <= 1e-7;
      const inb = vb <= 1e-7;
      if (ina) out.push({ x: a.x, z: a.z });
      if (ina !== inb) {
        const t = va / (va - vb);
        out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      }
    }
    return r3CleanPoly(out, 0.008);
  };
  var r3Triangulate = (poly = []) => {
    /* Ear clipping in 2D plan coordinates. Returns index triples. */
    const n = poly.length;
    if (n < 3) return [];
    let pts = poly.map((p, i) => ({ x: p.x, z: p.z, i }));
    if (r3SignedArea(poly) < 0) pts.reverse();
    const tris = [];
    const cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const inTri = (p, a, b, c) => {
      const d1 = cross(a, b, p);
      const d2 = cross(b, c, p);
      const d3 = cross(c, a, p);
      return d1 >= -1e-7 && d2 >= -1e-7 && d3 >= -1e-7;
    };
    let guard = 0;
    while (pts.length > 3 && guard < 6000) {
      guard += 1;
      let clipped = false;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[(i + pts.length - 1) % pts.length];
        const b = pts[i];
        const c = pts[(i + 1) % pts.length];
        if (cross(a, b, c) <= 1e-7) continue;
        let ok = true;
        for (let j = 0; j < pts.length; j += 1) {
          const p = pts[j];
          if (p === a || p === b || p === c) continue;
          if (inTri(p, a, b, c)) { ok = false; break; }
        }
        if (!ok) continue;
        tris.push([a.i, b.i, c.i]);
        pts.splice(i, 1);
        clipped = true;
        break;
      }
      if (!clipped) break;
    }
    if (pts.length === 3) tris.push([pts[0].i, pts[1].i, pts[2].i]);
    return tris;
  };
  var r3NewellNormal = (poly3 = []) => {
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let i = 0; i < poly3.length; i += 1) {
      const a = poly3[i];
      const b = poly3[(i + 1) % poly3.length];
      nx += (a.y - b.y) * (a.z + b.z);
      ny += (a.z - b.z) * (a.x + b.x);
      nz += (a.x - b.x) * (a.y + b.y);
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len, area: len / 2 };
  };
  var r3PolyCentroid = (poly = []) => {
    let a = 0;
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const f = p.x * q.z - q.x * p.z;
      a += f;
      cx += (p.x + q.x) * f;
      cz += (p.z + q.z) * f;
    }
    if (Math.abs(a) < 1e-6) {
      return { x: poly.reduce((s, p) => s + p.x, 0) / Math.max(1, poly.length), z: poly.reduce((s, p) => s + p.z, 0) / Math.max(1, poly.length) };
    }
    return { x: cx / (3 * a), z: cz / (3 * a) };
  };

  /* ---------- roof model ---------- */
  var r3EdgePlane = (edge, slope, offset = 0, meta = {}) => ({
    ox: edge.a.x,
    oz: edge.a.z,
    nx: edge.nx,
    nz: edge.nz,
    ux: edge.ux,
    uz: edge.uz,
    slope,
    A: slope * edge.nx,
    B: slope * edge.nz,
    C: offset - slope * (edge.a.x * edge.nx + edge.a.z * edge.nz),
    ...meta
  });
  var r3PolyIsConvex = (poly = []) => {
    if (poly.length < 4) return poly.length === 3;
    let sign = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const c = poly[(i + 2) % poly.length];
      const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
      if (Math.abs(cross) < 1e-7) continue;
      const s = cross > 0 ? 1 : -1;
      if (!sign) sign = s;
      else if (s !== sign) return false;
    }
    return true;
  };
  /* Convex polygon minus a convex polygon, returned as disjoint convex pieces. */
  var r3SubtractConvex = (A, B) => {
    if (!A || A.length < 3) return [];
    if (!B || B.length < 3) return [A];
    const b = r3SignedArea(B) < 0 ? B.slice().reverse() : B;
    let inside = [A];
    const out = [];
    for (let i = 0; i < b.length && inside.length; i += 1) {
      const p = b[i];
      const q = b[(i + 1) % b.length];
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      /* Left of a CCW edge is inside B. */
      const fa = -dz;
      const fb = dx;
      const fc = dz * p.x - dx * p.z;
      const nextInside = [];
      inside.forEach((pc) => {
        const outside = r3ClipIneq(pc, fa, fb, fc);
        if (outside.length >= 3 && r3Area(outside) > 0.015) out.push(outside);
        const ins = r3ClipIneq(pc, -fa, -fb, -fc);
        if (ins.length >= 3 && r3Area(ins) > 0.015) nextInside.push(ins);
      });
      inside = nextInside;
    }
    return out;
  };
  var r3DropSpikes = (poly = []) => {
    let pts = [];
    (Array.isArray(poly) ? poly : []).forEach((p) => {
      const prev = pts[pts.length - 1];
      if (!prev || Math.hypot(p.x - prev.x, p.z - prev.z) > 0.01) pts.push({ x: p.x, z: p.z });
    });
    if (pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) <= 0.01) pts.pop();
    let changed = true;
    let guard = 0;
    while (changed && pts.length > 3 && guard < 100) {
      changed = false;
      guard += 1;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[(i + pts.length - 1) % pts.length];
        const b = pts[i];
        const c = pts[(i + 1) % pts.length];
        const ax = b.x - a.x;
        const az = b.z - a.z;
        const bx = c.x - b.x;
        const bz = c.z - b.z;
        const cross = ax * bz - az * bx;
        const l1 = Math.hypot(ax, az) || 1;
        const l2 = Math.hypot(bx, bz) || 1;
        if (Math.abs(cross) / (l1 * l2) < 0.01) {
          pts.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    return pts;
  };
  var r3RectPartitions = (poly = [], depth = 0) => {
    const pts = r3DropSpikes(poly);
    if (pts.length <= 4 || depth > 5) return [pts];
    let reflex = -1;
    for (let i = 0; i < pts.length; i += 1) {
      const prev = pts[(i + pts.length - 1) % pts.length];
      const p = pts[i];
      const next = pts[(i + 1) % pts.length];
      const cross = (p.x - prev.x) * (next.z - p.z) - (p.z - prev.z) * (next.x - p.x);
      if (cross < -5) { reflex = i; break; }
    }
    if (reflex < 0) return [pts];
    const corner = pts[reflex];
    const cutPoly = (axis, value, keepGreater) => {
      const fa = axis === "x" ? (keepGreater ? -1 : 1) : 0;
      const fb = axis === "z" ? (keepGreater ? -1 : 1) : 0;
      const fc = keepGreater ? value : -value;
      return r3ClipIneq(pts, fa, fb, fc);
    };
    let best = null;
    let bestScore = -1;
    for (const cut of [{ axis: "x", value: corner.x }, { axis: "z", value: corner.z }]) {
      const a = r3DropSpikes(cutPoly(cut.axis, cut.value, true));
      const b = r3DropSpikes(cutPoly(cut.axis, cut.value, false));
      if (a.length < 3 || b.length < 3 || r3Area(a) <= 10 || r3Area(b) <= 10) continue;
      const parts = [...r3RectPartitions(a, depth + 1), ...r3RectPartitions(b, depth + 1)];
      const score = parts.reduce((sum, part) => {
        const area = r3Area(part);
        return sum + area * area;
      }, 0);
      if (score > bestScore) { best = parts; bestScore = score; }
    }
    return best || [pts];
  };
  /* Gable roof for an axis-aligned rectilinear outline (L, T, U, cross). Each
     rectangle wing is framed as its own gable. A cross wing at the same or lower
     pitch runs into the main roof and stops where the valley planes meet. */
  var r3GableWingRoof = (outline = [], slope = 0.5) => {
    try {
      if (!Array.isArray(outline) || outline.length < 4) return null;
      const rects = r3RectPartitions(outline);
      if (!rects.length || !rects.every((r) => r.length === 4 && r3Area(r) > 10)) return null;
      const boxes = rects.map((r) => {
        const xs = r.map((p) => p.x);
        const zs = r.map((p) => p.z);
        return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
      });
      const mainIndex = boxes.map((box, i) => ({
        i,
        area: (box.maxX - box.minX) * (box.maxZ - box.minZ),
        long: Math.max(box.maxX - box.minX, box.maxZ - box.minZ)
      })).sort((a, b) => b.area - a.area || b.long - a.long)[0].i;
      const mainBox = boxes[mainIndex];
      const mainLongAxis = (mainBox.maxX - mainBox.minX) >= (mainBox.maxZ - mainBox.minZ) ? "x" : "z";
      const makeWing = (box, axis) => {
        const width = box.maxX - box.minX;
        const depth = box.maxZ - box.minZ;
        const cx = (box.minX + box.maxX) / 2;
        const cz = (box.minZ + box.maxZ) / 2;
        const wing = { box, axis, cx, cz, rules: [], planes: [] };
        if (axis === "x") {
          wing.rules.push([0, -1, box.minZ], [0, 1, -box.maxZ]);
          wing.planes.push({ nx: 0, nz: 1, c: -box.minZ, ox: 0, oz: box.minZ }, { nx: 0, nz: -1, c: box.maxZ, ox: 0, oz: box.maxZ });
          wing.ridgeVal = cz;
          wing.ridgeHeight = slope * depth / 2;
        } else {
          wing.rules.push([-1, 0, box.minX], [1, 0, -box.maxX]);
          wing.planes.push({ nx: 1, nz: 0, c: -box.minX, ox: box.minX, oz: 0 }, { nx: -1, nz: 0, c: box.maxX, ox: box.maxX, oz: 0 });
          wing.ridgeVal = cx;
          wing.ridgeHeight = slope * width / 2;
        }
        return wing;
      };
      const wings = boxes.map((box, i) => {
        const w = box.maxX - box.minX;
        const d2 = box.maxZ - box.minZ;
        let axis;
        if (i === mainIndex) axis = w >= d2 ? "x" : "z";
        else axis = mainLongAxis === "x" ? "z" : "x";
        return makeWing(box, axis);
      });
      const main = wings[mainIndex];
      wings.forEach((wing, i) => {
        if (i === mainIndex) return;
        if (wing.axis === main.axis) return;
        if (wing.ridgeHeight > main.ridgeHeight + 0.05) return;
        if (main.axis === "x") {
          wing.rules.push(wing.cz >= main.ridgeVal ? [0, -1, main.ridgeVal] : [0, 1, -main.ridgeVal]);
        } else {
          wing.rules.push(wing.cx >= main.ridgeVal ? [-1, 0, main.ridgeVal] : [1, 0, -main.ridgeVal]);
        }
      });
      const validAt = (wing, x, z) => wing.rules.every(([a, b, cc]) => a * x + b * z + cc <= 1e-6);
      const heightAt = (x, z) => {
        let best = 0;
        wings.forEach((wing) => {
          if (!validAt(wing, x, z)) return;
          const p0 = wing.planes[0];
          const p1 = wing.planes[1];
          const h = Math.min(p0.nx * x + p0.nz * z + p0.c, p1.nx * x + p1.nz * z + p1.c) * slope;
          if (h > best) best = h;
        });
        return Math.max(0, best);
      };
      const planeKey = (i, p) => `gable|${i}|${p}`;
      const planes = [];
      wings.forEach((wing, i) => {
        wing.planes.forEach((p, pi) => {
          const plane = {
            ox: p.ox, oz: p.oz, nx: p.nx, nz: p.nz,
            ux: p.nz, uz: -p.nx,
            slope,
            A: slope * p.nx, B: slope * p.nz, C: slope * p.c,
            key: planeKey(i, pi), wing: i, plane: pi
          };
          planes.push(plane);
        });
      });
      const pieces = [];
      const tris = r3Triangulate(outline).map((t) => t.map((k) => ({ x: outline[k].x, z: outline[k].z })));
      const clipRules = (poly, rules) => {
        let out = poly;
        for (let i = 0; i < rules.length; i += 1) {
          out = r3ClipIneq(out, rules[i][0], rules[i][1], rules[i][2]);
          if (out.length < 3 || r3Area(out) < 0.01) return [];
        }
        return out;
      };
      tris.forEach((T) => {
        wings.forEach((wing, wi) => {
          wing.planes.forEach((qp, qi) => {
            const mate = wing.planes[1 - qi];
            let region = clipRules(T, wing.rules);
            if (region.length < 3) return;
            region = r3ClipIneq(region, qp.nx - mate.nx, qp.nz - mate.nz, qp.c - mate.c);
            if (region.length < 3 || r3Area(region) < 0.01) return;
            let parts = [region];
            wings.forEach((other, oi) => {
              if (oi === wi || !parts.length) return;
              let bad = clipRules(T, other.rules);
              if (bad.length < 3) return;
              bad = r3ClipIneq(bad, qp.nx - other.planes[0].nx, qp.nz - other.planes[0].nz, qp.c - other.planes[0].c);
              if (bad.length < 3 || r3Area(bad) < 0.01) return;
              bad = r3ClipIneq(bad, qp.nx - other.planes[1].nx, qp.nz - other.planes[1].nz, qp.c - other.planes[1].c);
              if (bad.length < 3 || r3Area(bad) < 0.015) return;
              const next = [];
              parts.forEach((pc) => {
                r3SubtractConvex(pc, bad).forEach((part) => {
                  if (part.length >= 3 && r3Area(part) > 0.015) next.push(part);
                });
              });
              parts = next;
            });
            const plane = planes.find((p) => p.wing === wi && p.plane === qi);
            parts.forEach((pc) => {
              const clean = r3CleanPoly(pc, 0.01);
              if (clean.length >= 3 && r3Area(clean) > 0.015) pieces.push({ poly: clean, plane });
            });
          });
        });
      });
      if (!pieces.length) return null;
      return { planes, pieces, heightAt };
    } catch (err) {
      return null;
    }
  };

  /* Cluster axis coordinates that sit within a small tolerance of each other.
     Satellite-traced corners drift a little, so a rotated house is snapped back
     to true walls before the roof solver runs. */
  var r3SnapAxisValues = (vals = [], tol = 0.5) => {
    const sorted = vals.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const clusters = [];
    sorted.forEach((o) => {
      const last = clusters[clusters.length - 1];
      if (last && o.v - last.max <= tol) {
        last.items.push(o);
        if (o.v > last.max) last.max = o.v;
      } else {
        clusters.push({ items: [o], max: o.v });
      }
    });
    const out = new Array(vals.length);
    clusters.forEach((cl) => {
      const mean = cl.items.reduce((s, o) => s + o.v, 0) / cl.items.length;
      cl.items.forEach((o) => { out[o.i] = mean; });
    });
    return out;
  };
  /* Turn an outline onto its longest wall and report whether it is rectilinear
     in that frame. A rotated rectangle, L, T, U or drifted satellite ring comes
     back as exact axis-aligned walls; a true diagonal shape stays as it was. */
  var r3OutlineFrame = (outline = []) => {
    const n = outline.length;
    if (n < 3) return null;
    let longest = null;
    for (let i = 0; i < n; i += 1) {
      const a = outline[i];
      const b = outline[(i + 1) % n];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (!longest || len > longest.len) longest = { len, ang: Math.atan2(b.z - a.z, b.x - a.x) };
    }
    if (!longest || longest.len < 1) return null;
    const theta = longest.ang;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const toFrame = (p) => ({ x: p.x * c + p.z * s, z: -p.x * s + p.z * c });
    const fromFrame = (p) => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c });
    const pts = outline.map(toFrame);
    const xs = pts.map((p) => p.x);
    const zs = pts.map((p) => p.z);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanZ = Math.max(...zs) - Math.min(...zs);
    const tol = Math.max(0.35, Math.min(0.85, Math.max(spanX, spanZ) * 0.011));
    const sx = r3SnapAxisValues(xs, tol);
    const sz = r3SnapAxisValues(zs, tol);
    const snapped = r3DropSpikes(pts.map((p, i) => ({ x: sx[i], z: sz[i] })));
    let rectilinear = snapped.length >= 3;
    for (let i = 0; i < snapped.length && rectilinear; i += 1) {
      const a = snapped[i];
      const b = snapped[(i + 1) % snapped.length];
      const dx = Math.abs(b.x - a.x);
      const dz = Math.abs(b.z - a.z);
      const len = Math.hypot(dx, dz);
      if (len < 0.35) continue;
      if (Math.min(dx, dz) / len > 0.035) rectilinear = false;
    }
    return { theta, c, s, toFrame, fromFrame, rectilinear, snapped };
  };
  /* Join touching collinear roof line segments so the blueprint shows one clean
     line with its true length instead of many short mesh pieces. */
  var r3MergeSegLine = (list = []) => {
    const segs = (Array.isArray(list) ? list : [])
      .filter((s) => s && s.a && s.b && Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y, s.b.z - s.a.z) > 0.05)
      .map((s) => ({ a: { x: s.a.x, y: s.a.y, z: s.a.z }, b: { x: s.b.x, y: s.b.y, z: s.b.z } }));
    const dir = (s) => {
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const dz = s.b.z - s.a.z;
      const l = Math.hypot(dx, dy, dz) || 1;
      return { x: dx / l, y: dy / l, z: dz / l };
    };
    const samePoint = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.12;
    const parallel = (u, v) => (
      Math.abs(u.x * v.y - u.y * v.x) + Math.abs(u.x * v.z - u.z * v.x) + Math.abs(u.y * v.z - u.z * v.y) < 0.025
      && u.x * v.x + u.y * v.y + u.z * v.z > 0
    );
    const onLine = (s, p) => {
      const d = dir(s);
      const vx = p.x - s.a.x;
      const vy = p.y - s.a.y;
      const vz = p.z - s.a.z;
      const t = vx * d.x + vy * d.y + vz * d.z;
      const px = s.a.x + d.x * t;
      const py = s.a.y + d.y * t;
      const pz = s.a.z + d.z * t;
      return Math.hypot(px - p.x, py - p.y, pz - p.z) < 0.14;
    };
    const make = (a, b) => ({ a, b, len: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), planLen: Math.hypot(b.x - a.x, b.z - a.z) });
    const out = segs.map((s) => make(s.a, s.b));
    let changed = true;
    let guard = 0;
    while (changed && guard < 200) {
      changed = false;
      guard += 1;
      for (let i = 0; i < out.length && !changed; i += 1) {
        for (let j = i + 1; j < out.length; j += 1) {
          const s = out[i];
          const t = out[j];
          if (!parallel(dir(s), dir(t))) continue;
          let next = null;
          if (samePoint(s.b, t.a) && onLine(s, t.b)) next = make(s.a, t.b);
          else if (samePoint(s.a, t.b) && onLine(s, t.a)) next = make(t.a, s.b);
          else if (samePoint(s.b, t.b) && onLine(s, t.a)) next = make(s.a, t.a);
          else if (samePoint(s.a, t.a) && onLine(s, t.b)) next = make(s.b, t.b);
          if (!next) continue;
          out.splice(j, 1);
          out[i] = next;
          changed = true;
          break;
        }
      }
    }
    return out;
  };
  var r3BuildRoofLoop = (loop, d, loopIndex) => {
    const rawOutline = r3OffsetPoly(loop, d.overhang);
    let outline = rawOutline.length >= 3 && r3Area(rawOutline) > 1 ? rawOutline : loop.map((p) => ({ x: p.x, z: p.z }));
    if (r3SignedArea(outline) < 0) outline = outline.slice().reverse();
    const edges = outline.map((a, i) => {
      const b = outline[(i + 1) % outline.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      return { a, b, ux: dx / len, uz: dz / len, nx: -dz / len, nz: dx / len, len, index: i };
    });
    const xs = outline.map((p) => p.x);
    const zs = outline.map((p) => p.z);
    const bx = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
    const spanX = bx.maxX - bx.minX;
    const spanZ = bx.maxZ - bx.minZ;
    const form = d.form;
    const sUp = r3PitchToSlope(d.pitch);
    const sLow = r3DegToSlope(d.lowerPitch);
    const breakRun = d.breakRun;
    const breakH = sLow * breakRun;
    const two = d.twoPitch && (form === "gable" || form === "hip");
    const rawFaces = [];
    const planes = [];
    let roofEval = () => 0;
    let roofKind = "flat";

    const pushFace = (polyRaw, plane, kind, meta = {}) => {
      const poly = r3CleanPoly(polyRaw, 0.012);
      if (poly.length < 3) return;
      const area2 = r3Area(poly);
      if (area2 < 0.08) return;
      const face = {
        poly,
        A: plane.A,
        B: plane.B,
        C: plane.C,
        kind,
        loopIndex,
        origin: { x: plane.ox ?? 0, z: plane.oz ?? 0 },
        nx: plane.nx ?? 0,
        nz: plane.nz ?? 0,
        ux: plane.ux ?? 1,
        uz: plane.uz ?? 0,
        slopeRaw: Math.hypot(plane.A, plane.B),
        rawKind: kind,
        label: meta.label || ""
      };
      face.uv = poly.map((p) => {
        const dx = p.x - face.origin.x;
        const dz = p.z - face.origin.z;
        const dist = dx * face.nx + dz * face.nz;
        let u;
        let v;
        if (meta.uvMode === "xy") {
          u = dx * face.ux + dz * face.uz;
          v = dist * Math.hypot(1, meta.slopeForUv ?? face.slopeRaw);
        } else {
          u = dx * face.ux + dz * face.uz;
          v = meta.vFn ? meta.vFn(dist) : dist * Math.hypot(1, meta.slopeForUv ?? face.slopeRaw);
        }
        return { u, v };
      });
      rawFaces.push(face);
    };

    if (form === "flat") {
      const plane = { A: 0, B: 0, C: 0, ox: 0, oz: 0, nx: 0, nz: 1, ux: 1, uz: 0, slope: 0 };
      pushFace(outline, plane, "flat", { uvMode: "xy", slopeForUv: 0, label: "FLAT" });
      roofEval = () => 0;
      roofKind = "flat";
      planes.push(plane);
    } else if (form === "shed") {
      const dir = d.shedHigh === "back" ? { x: 0, z: -1 } : d.shedHigh === "right" ? { x: 1, z: 0 } : d.shedHigh === "left" ? { x: -1, z: 0 } : { x: 0, z: 1 };
      const vals = outline.map((p) => p.x * dir.x + p.z * dir.z);
      const minQ = Math.min(...vals);
      const plane = { A: sUp * dir.x, B: sUp * dir.z, C: -sUp * minQ, ox: 0, oz: 0, nx: dir.x, nz: dir.z, ux: -dir.z, uz: dir.x, slope: sUp };
      /* UV along the high edge and up the slope */
      pushFace(outline, plane, "roof", {
        uvMode: "xy",
        slopeForUv: sUp,
        label: "SHED",
        vFn: null
      });
      /* For a shed, u should run along the high edge; keep the basis perpendicular to the slope. */
      const last = rawFaces[rawFaces.length - 1];
      if (last) {
        last.origin = { x: 0, z: 0 };
        last.ux = -dir.z;
        last.uz = dir.x;
        last.nx = dir.x;
        last.nz = dir.z;
        last.uv = last.poly.map((p) => {
          const u = p.x * last.ux + p.z * last.uz;
          const v = (p.x * dir.x + p.z * dir.z - minQ) * Math.hypot(1, sUp);
          return { u, v };
        });
      }
      roofEval = (x, z) => Math.max(0, (x * dir.x + z * dir.z - minQ) * sUp);
      roofKind = "planes";
      planes.push(plane);
    } else if (form === "pyramid" && r3PolyIsConvex(outline)) {
      const c0 = outline.reduce((acc, p) => ({ x: acc.x + p.x / outline.length, z: acc.z + p.z / outline.length }), { x: 0, z: 0 });
      const apexD = edges.map((e) => Math.max(0.25, (c0.x - e.a.x) * e.nx + (c0.z - e.a.z) * e.nz));
      const H = Math.max(...apexD) * sUp;
      const plists = edges.map((e, i) => r3EdgePlane(e, H / apexD[i], 0, { index: i }));
      for (let i = 0; i < plists.length; i += 1) {
        let region = outline.map((p) => ({ x: p.x, z: p.z }));
        const pi = plists[i];
        for (let j = 0; j < plists.length && region.length >= 3; j += 1) {
          if (j === i) continue;
          const pj = plists[j];
          region = r3ClipIneq(region, pi.A - pj.A, pi.B - pj.B, pi.C - pj.C);
        }
        if (region.length >= 3) pushFace(region, pi, "roof", { slopeForUv: pi.slope });
      }
      roofEval = (x, z) => {
        let best = Infinity;
        plists.forEach((p) => {
          const h = (p.A * x + p.B * z + p.C);
          if (h < best) best = h;
        });
        return Number.isFinite(best) ? Math.max(0, best) : 0;
      };
      roofKind = "planes";
      planes.push(...plists);
    } else {
      /* Turn the outline onto its longest wall so a rotated house or a satellite
         ring with drifted corners is solved like a clean axis-aligned roof. */
      const frame = r3OutlineFrame(outline);
      const frameRect = frame && frame.rectilinear && r3Area(frame.snapped) > 1 ? frame.snapped : null;
      const fp = frame ? outline.map((p) => frame.toFrame(p)) : outline;
      const fSpanX = Math.max(...fp.map((p) => p.x)) - Math.min(...fp.map((p) => p.x));
      const fSpanZ = Math.max(...fp.map((p) => p.z)) - Math.min(...fp.map((p) => p.z));
      let ridgeDir;
      if (form === "gable") {
        if (frame && d.ridgeAxis === "auto") {
          ridgeDir = fSpanX >= fSpanZ ? { x: frame.c, z: frame.s } : { x: -frame.s, z: frame.c };
        } else {
          const axis = d.ridgeAxis === "auto" ? (spanX >= spanZ ? "x" : "z") : d.ridgeAxis;
          ridgeDir = axis === "x" ? { x: 1, z: 0 } : { x: 0, z: 1 };
        }
      }
      const concaveRoof = !r3PolyIsConvex(outline);
      const selected = form === "gable"
        ? edges.filter((e) => Math.abs(e.ux * ridgeDir.x + e.uz * ridgeDir.z) > 0.72)
        : edges;
      const useEdges = selected.length >= (form === "gable" ? 2 : 1) ? selected : edges;
      /* Gable roofs on a rectangle, L, T, U or cross plan use the wing solver on
         the snapped rectilinear frame, so each wing gets its own ridge, valleys
         and rakes. A diagonal outline falls back to the exact roof below. */
      const wingGableRaw = form === "gable" && !two
        ? (frameRect ? r3GableWingRoof(frameRect, sUp) : (concaveRoof ? r3GableWingRoof(outline, sUp) : null))
        : null;
      const wingGable = wingGableRaw ? { result: wingGableRaw, inFrame: Boolean(frameRect) } : null;
      if (wingGable) {
        const wg = wingGable.result;
        const useFrame = wingGable.inFrame && frame;
        const toBack = (p) => (useFrame ? frame.fromFrame(p) : { x: p.x, z: p.z });
        const planeBack = (pl) => {
          if (!useFrame) return pl;
          const c = frame.c;
          const s = frame.s;
          return {
            ...pl,
            nx: pl.nx * c - pl.nz * s,
            nz: pl.nx * s + pl.nz * c,
            ux: pl.ux * c - pl.uz * s,
            uz: pl.ux * s + pl.uz * c,
            A: pl.A * c - pl.B * s,
            B: pl.A * s + pl.B * c
          };
        };
        wg.pieces.forEach(({ poly, plane }) => {
          pushFace(poly.map(toBack), planeBack(plane), "roof", { slopeForUv: sUp });
        });
        roofEval = useFrame
          ? (x, z) => { const q = frame.toFrame({ x, z }); return wg.heightAt(q.x, q.z); }
          : (x, z) => wg.heightAt(x, z);
        roofKind = "gableWings";
        planes.push(...wg.planes.map(planeBack));
      } else if (!two) {
        /* Exact roof from the outline. The plan roof solver clips every eave plane
           by its own validity wedge, so a rotated, concave or satellite-drifted
           outline gets true ridges, hips, valleys, rakes and eaves. */
        const solved = typeof rpSolveRoofPlanes === "function"
          ? rpSolveRoofPlanes(outline.map((p) => ({ x: p.x, y: p.z })), {
              pitch: d.pitch,
              ...(form === "gable" ? { gable: true, active: useEdges.map((e) => e.index) } : {})
            })
          : null;
        if (solved && solved.ok && solved.coverage >= 0.82 && solved.faces.length) {
          const seenPlane = new Set();
          solved.faces.forEach((f) => {
            const p2 = f.plane;
            const plane = {
              A: p2.A, B: p2.B, C: p2.C,
              ox: p2.edge ? p2.edge.a.x : 0, oz: p2.edge ? p2.edge.a.y : 0,
              nx: p2.nx, nz: p2.ny, ux: p2.ny, uz: -p2.nx, slope: sUp
            };
            pushFace(f.poly.map((p) => ({ x: p.x, z: p.y })), plane, "roof", { slopeForUv: sUp });
            if (!seenPlane.has(plane)) { seenPlane.add(plane); planes.push(plane); }
          });
          roofEval = (x, z) => solved.heightAt(x, z);
          roofKind = "planes";
        } else {
          /* Fallback: clip the outline directly by every eave plane. This is exact
             for a convex outline and keeps the model usable if the solver is absent. */
          const plists = useEdges.map((e, i) => r3EdgePlane(e, sUp, 0, { index: i }));
          for (let i = 0; i < plists.length; i += 1) {
            let region = outline.map((p) => ({ x: p.x, z: p.z }));
            const pi = plists[i];
            for (let j = 0; j < plists.length && region.length >= 3; j += 1) {
              if (j === i) continue;
              const pj = plists[j];
              region = r3ClipIneq(region, pi.A - pj.A, pi.B - pj.B, pi.C - pj.C);
            }
            if (region.length >= 3) pushFace(region, pi, "roof", { slopeForUv: sUp });
          }
          roofEval = (x, z) => {
            let best = Infinity;
            plists.forEach((p) => {
              const h = p.A * x + p.B * z + p.C;
              if (h < best) best = h;
            });
            return Number.isFinite(best) ? Math.max(0, best) : 0;
          };
          roofKind = "planes";
          planes.push(...plists);
        }
      } else {
        const lowers = useEdges.map((e, i) => r3EdgePlane(e, sLow, 0, { index: i }));
        const uppers = useEdges.map((e, i) => r3EdgePlane(e, sUp, breakH - sUp * breakRun, { index: i }));
        for (let i = 0; i < lowers.length; i += 1) {
          let region = outline.map((p) => ({ x: p.x, z: p.z }));
          const pi = lowers[i];
          const e = useEdges[i];
          /* d_i <= breakRun */
          region = r3ClipIneq(region, e.nx, e.nz, -(e.nx * e.a.x + e.nz * e.a.z) - breakRun);
          for (let j = 0; j < lowers.length && region.length >= 3; j += 1) {
            if (j === i) continue;
            const pj = lowers[j];
            region = r3ClipIneq(region, pi.A - pj.A, pi.B - pj.B, pi.C - pj.C);
          }
          if (region.length >= 3) {
            pushFace(region, pi, "lower", {
              slopeForUv: sLow,
              vFn: (dist) => dist * r3SlopeFactor(sLow)
            });
          }
        }
        for (let i = 0; i < uppers.length; i += 1) {
          let region = outline.map((p) => ({ x: p.x, z: p.z }));
          const pi = uppers[i];
          const e = useEdges[i];
          /* d_i >= breakRun */
          region = r3ClipIneq(region, -e.nx, -e.nz, (e.nx * e.a.x + e.nz * e.a.z) + breakRun);
          for (let j = 0; j < uppers.length && region.length >= 3; j += 1) {
            if (j === i) continue;
            const pj = uppers[j];
            region = r3ClipIneq(region, pi.A - pj.A, pi.B - pj.B, pi.C - pj.C);
          }
          if (region.length >= 3) {
            pushFace(region, pi, "upper", {
              slopeForUv: sUp,
              vFn: (dist) => breakRun * r3SlopeFactor(sLow) + Math.max(0, dist - breakRun) * r3SlopeFactor(sUp)
            });
          }
        }
        roofEval = (x, z) => {
          let best = Infinity;
          useEdges.forEach((e) => {
            const dist = Math.max(0, (x - e.a.x) * e.nx + (z - e.a.z) * e.nz);
            const h = dist <= breakRun ? dist * sLow : breakH + (dist - breakRun) * sUp;
            if (h < best) best = h;
          });
          return Number.isFinite(best) ? best : 0;
        };
        roofKind = "two";
        planes.push(...lowers, ...uppers);
      }
    }
    return { loopIndex, loop, outline, rawFaces, planes, roofEval, roofKind, edgeCount: edges.length, bbox: bx };
  };

  var r3Build = (rawDesign) => {
    const d = r3NormDesign(rawDesign);
    const cellSize = d.cell;
    /* A measured satellite outline can be used directly as the footprint, so a roof
       measured from an address runs through the exact same 3D roof builder as a
       painted Roof Studio design. */
    const customLoops = (Array.isArray(d.footprintLoops) ? d.footprintLoops : []).map((raw) => {
      let poly = raw.map((p) => ({ x: Number(p.x), z: Number(p.z) })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
      if (poly.length >= 4) {
        const a = poly[0];
        const b = poly[poly.length - 1];
        if (Math.hypot(a.x - b.x, a.z - b.z) < 0.05) poly.pop();
      }
      if (poly.length >= 4 && r3SignedArea(poly) < 0) poly = poly.slice().reverse();
      poly = r3MergeCollinear(poly);
      return poly;
    }).filter((poly) => poly.length >= 3 && r3Area(poly) > 1);
    const loopsRaw = customLoops.length ? customLoops : r3FootprintLoops(d.cells, cellSize, d.cols, d.rows);
    /* A single filled cell still has a four-point outline. */
    if (!loopsRaw.length) {
      const c = Math.floor(d.cols / 2);
      const r = Math.floor(d.rows / 2);
      loopsRaw.push(...r3FootprintLoops([r3CellKey(c, r)], cellSize, d.cols, d.rows));
    }
    /* Centre the whole building on its footprint bounds. */
    const allPts = loopsRaw.flat();
    const fMinX = Math.min(...allPts.map((p) => p.x));
    const fMaxX = Math.max(...allPts.map((p) => p.x));
    const fMinZ = Math.min(...allPts.map((p) => p.z));
    const fMaxZ = Math.max(...allPts.map((p) => p.z));
    const cx = (fMinX + fMaxX) / 2;
    const cz = (fMinZ + fMaxZ) / 2;
    const loops = loopsRaw.map((poly) => poly.map((p) => ({ x: p.x - cx, z: p.z - cz })));
    const footBBox = { minX: fMinX - cx, maxX: fMaxX - cx, minZ: fMinZ - cz, maxZ: fMaxZ - cz };
    const footprintArea = loops.reduce((sum, poly) => sum + r3Area(poly), 0);
    const roofSets = loops.map((loop, i) => r3BuildRoofLoop(loop, d, i));
    const rawFaces = roofSets.flatMap((set) => set.rawFaces);
    /* Highest raw roof point controls the vertical lift and the horizontal ridge lean. */
    let HmaxRaw = 0;
    rawFaces.forEach((f) => f.poly.forEach((p) => {
      const h = f.A * p.x + f.B * p.z + f.C;
      if (h > HmaxRaw) HmaxRaw = h;
    }));
    const pitched = d.form !== "flat";
    const scaleZ = pitched ? r3Clamp(1 + d.ridgeLift / Math.max(HmaxRaw, 2), 0.32, 3.2) : 1;
    const Hmax = Math.max(HmaxRaw, 0.001);
    const shiftX = pitched ? d.ridgeShiftX : 0;
    const shiftZ = pitched ? d.ridgeShiftZ : 0;
    const xform = (x, z, rawH) => ({
      x: x + shiftX * (rawH / Hmax),
      y: d.wallHeight + rawH * scaleZ,
      z: z + shiftZ * (rawH / Hmax)
    });
    const material = r3MatInfo(d.material);
    const faces = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const includePt = (p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    };
    roofSets.forEach((set) => {
      set.rawFaces.forEach((rf) => {
        const poly3 = rf.poly.map((p, idx) => {
          const rawH = rf.A * p.x + rf.B * p.z + rf.C;
          const q = xform(p.x, p.z, rawH);
          return { ...q, u: rf.uv[idx].u, v: rf.uv[idx].v };
        });
        const poly2 = poly3.map((p) => ({ x: p.x, z: p.z }));
        const nrm = r3NewellNormal(poly3);
        if (nrm.y < 0) nrm.y = -nrm.y;
        const nlen = Math.hypot(nrm.x, nrm.y, nrm.z) || 1;
        const normal = { x: -nrm.x / nlen, y: -nrm.y / nlen, z: -nrm.z / nlen };
        /* Newell above returns an area vector; use direct plane gradient for the normal. */
        const gradX = rf.A * scaleZ;
        const gradZ = rf.B * scaleZ;
        const nn = Math.hypot(gradX, 1, gradZ) || 1;
        const effSlope = Math.hypot(gradX, gradZ);
        const centroid = r3PolyCentroid(poly2);
        poly3.forEach(includePt);
        const face = {
          raw: rf,
          poly3,
          poly2,
          uv: rf.uv,
          normal: { x: -gradX / nn, y: 1 / nn, z: -gradZ / nn },
          area3: nrm.area,
          area2: r3Area(poly2),
          centroid,
          effSlope,
          pitchDeg: r3SlopeToDeg(effSlope),
          material: material.id,
          setIndex: rf.loopIndex
        };
        faces.push(face);
      });
    });
    /* Wall footprint corners belong in the view bounds too. */
    loops.forEach((poly) => poly.forEach(includePt));
    if (!Number.isFinite(minX)) {
      minX = -3; maxX = 3; minZ = -3; maxZ = 3;
    }
    let peakRawY = 0;
    faces.forEach((f) => f.poly3.forEach((p) => { peakRawY = Math.max(peakRawY, p.y); }));
    const peakY = peakRawY || d.wallHeight;

    /* Classify roof edges once, from raw plan keys, then transform the endpoints.
       Every T-junction is split at every face vertex that lands on an edge, so two
       neighbouring faces always share the exact same sub-edges. That keeps ridges,
       hips, valleys and eaves complete even where three or more planes meet. */
    const keyOf = (p) => `${(Math.round(p.x * 100) / 100 || 0).toFixed(2)},${(Math.round(p.z * 100) / 100 || 0).toFixed(2)}`;
    const allVerts = new Map();
    rawFaces.forEach((rf) => rf.poly.forEach((p) => {
      const k = keyOf(p);
      if (!allVerts.has(k)) allVerts.set(k, { x: p.x, z: p.z });
    }));
    const verts = [...allVerts.values()];
    const edgeMap = new Map();
    rawFaces.forEach((rf, fi) => {
      for (let i = 0; i < rf.poly.length; i += 1) {
        const A = rf.poly[i];
        const B = rf.poly[(i + 1) % rf.poly.length];
        const dx = B.x - A.x;
        const dz = B.z - A.z;
        const len2 = dx * dx + dz * dz;
        if (len2 < 1e-10) continue;
        const cuts = [];
        for (const v of verts) {
          const t = ((v.x - A.x) * dx + (v.z - A.z) * dz) / len2;
          if (t <= 1e-4 || t >= 1 - 1e-4) continue;
          const px = A.x + dx * t;
          const pz = A.z + dz * t;
          if (Math.hypot(v.x - px, v.z - pz) > 0.012) continue;
          cuts.push({ t, v });
        }
        cuts.sort((a, b) => a.t - b.t);
        const pts = [{ t: 0, v: { x: A.x, z: A.z } }];
        cuts.forEach((c) => {
          if (c.t - pts[pts.length - 1].t > 1e-4 && 1 - c.t > 1e-4) pts.push(c);
        });
        pts.push({ t: 1, v: { x: B.x, z: B.z } });
        for (let k = 0; k < pts.length - 1; k += 1) {
          const pa = pts[k].v;
          const pb = pts[k + 1].v;
          if (Math.hypot(pa.x - pb.x, pa.z - pb.z) < 0.02) continue;
          const ka = keyOf(pa);
          const kb = keyOf(pb);
          if (ka === kb) continue;
          const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          if (!edgeMap.has(key)) edgeMap.set(key, { a: pa, b: pb, refs: [] });
          edgeMap.get(key).refs.push({ fi, a: pa, b: pb });
        }
      }
    });
    const xformRawPoint = (rf, p) => {
      const rawH = rf.A * p.x + rf.B * p.z + rf.C;
      return xform(p.x, p.z, rawH);
    };
    const seg = (a, b) => ({
      a, b,
      len: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
      planLen: Math.hypot(b.x - a.x, b.z - a.z)
    });
    const lines = { ridges: [], hips: [], valleys: [], eaves: [], rakes: [], breaks: [] };
    const rawPlaneKey = (rf) => `${rf.loopIndex}|${rf.A.toFixed(4)}|${rf.B.toFixed(4)}|${rf.C.toFixed(4)}`;
    edgeMap.forEach((entry) => {
      const uniqueRefs = entry.refs.filter((r, i, arr) => arr.findIndex((x) => x.fi === r.fi) === i);
      if (!uniqueRefs.length) return;
      const refs = [];
      uniqueRefs.forEach((r) => {
        const k = rawPlaneKey(rawFaces[r.fi]);
        if (!refs.some((x) => rawPlaneKey(rawFaces[x.fi]) === k)) refs.push(r);
      });
      /* An edge between two pieces of the same roof plane is only a mesh seam,
         not a ridge, hip, valley or eave. */
      if (uniqueRefs.length >= 2 && refs.length === 1) return;
      const M = { x: (entry.a.x + entry.b.x) / 2, z: (entry.a.z + entry.b.z) / 2 };
      if (refs.length >= 2) {
        const f1 = rawFaces[refs[0].fi];
        const f2 = rawFaces[refs[1].fi];
        const ex = entry.b.x - entry.a.x;
        const ez = entry.b.z - entry.a.z;
        const elen = Math.hypot(ex, ez) || 1;
        const slopeDiff = (rf) => {
          /* Change in roof height per foot, stepping straight into this face from the
             edge. Negative means the face falls away from the line, positive means it
             climbs. Using the edge-normal avoids any skew along the line itself. */
          const c = r3PolyCentroid(rf.poly);
          const side = ex * (c.z - M.z) - ez * (c.x - M.x) >= 0 ? 1 : -1;
          return ((rf.A * -ez + rf.B * ex) / elen) * side;
        };
        const d1 = slopeDiff(f1);
        const d2 = slopeDiff(f2);
        const pA = xformRawPoint(f1, entry.a);
        const pB = xformRawPoint(f1, entry.b);
        const sgm = seg(pA, pB);
        if (sgm.planLen < 0.08) return;
        const bothDown = d1 < -0.02 && d2 < -0.02;
        const bothUp = d1 > 0.02 && d2 > 0.02;
        const flat = Math.abs(d1) <= 0.02 && Math.abs(d2) <= 0.02;
        if (flat) return;
        if (bothDown) {
          const dy = Math.abs(pA.y - pB.y);
          if (dy <= Math.max(0.22, sgm.planLen * 0.03)) lines.ridges.push(sgm);
          else lines.hips.push(sgm);
        } else if (bothUp) {
          lines.valleys.push(sgm);
        } else {
          lines.breaks.push(sgm);
        }
        return;
      }
      const rf = rawFaces[refs[0].fi];
      const pA = xformRawPoint(rf, entry.a);
      const pB = xformRawPoint(rf, entry.b);
      const sgm = seg(pA, pB);
      if (sgm.planLen < 0.08) return;
      const rawMidH = rf.A * M.x + rf.B * M.z + rf.C;
      if (rawMidH <= 0.09) lines.eaves.push(sgm);
      else lines.rakes.push(sgm);
    });
    lines.ridges = r3MergeSegLine(lines.ridges);
    lines.hips = r3MergeSegLine(lines.hips);
    lines.valleys = r3MergeSegLine(lines.valleys);
    lines.eaves = r3MergeSegLine(lines.eaves);
    lines.rakes = r3MergeSegLine(lines.rakes);
    const sumLen = (list, key = "len") => list.reduce((s, x) => s + x[key], 0);
    const roofArea = faces.reduce((s, f) => s + f.area3, 0);
    const pitchGroups = new Map();
    faces.forEach((f) => {
      if (f.effSlope < 0.04) return;
      const label = r3PitchLabel(f.effSlope * 12);
      const prev = pitchGroups.get(label) || { label, area: 0, deg: f.pitchDeg };
      prev.area += f.area3;
      pitchGroups.set(label, prev);
    });
    const pitches = [...pitchGroups.values()].sort((a, b) => b.area - a.area).map((p) => p.label);
    const facetKeys = /* @__PURE__ */ new Set();
    faces.forEach((f) => facetKeys.add(`${f.setIndex}|${f.raw.A.toFixed(4)}|${f.raw.B.toFixed(4)}|${f.raw.C.toFixed(4)}`));
    const stats = {
      footprintSqFt: footprintArea,
      roofSqFt: roofArea,
      squares: roofArea / 100,
      facets: facetKeys.size,
      ridgeLF: sumLen(lines.ridges),
      hipLF: sumLen(lines.hips),
      valleyLF: sumLen(lines.valleys),
      eaveLF: sumLen(lines.eaves),
      rakeLF: sumLen(lines.rakes),
      breakLF: sumLen(lines.breaks),
      wallHeightFt: d.wallHeight,
      peakHeightFt: peakY,
      ridgeCount: lines.ridges.length,
      hipCount: lines.hips.length,
      valleyCount: lines.valleys.length,
      pitches,
      pitchLabel: pitches.length ? pitches.join(" \u00b7 ") : "Flat",
      cells: d.cells.length,
      footprintWidthFt: footBBox.maxX - footBBox.minX,
      footprintDepthFt: footBBox.maxZ - footBBox.minZ,
      roofWidthFt: maxX - minX,
      roofDepthFt: maxZ - minZ
    };
    return {
      ok: true,
      design: d,
      loops,
      footBBox,
      roofSets,
      faces,
      lines,
      stats,
      bbox: { minX, maxX, minZ, maxZ },
      material,
      scaleZ,
      HmaxRaw,
      Hmax,
      peakY
    };
  };
  /* ---------- measured satellite outline -> same 3D model as Roof Studio ---------- */
  var r3OriginFromRing = (ring = []) => {
    const clean = (Array.isArray(ring) ? ring : [])
      .map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    if (clean.length < 3) return null;
    if (typeof rpRingOrigin === "function") {
      try {
        const o = rpRingOrigin(clean);
        if (o && Number.isFinite(Number(o.lat)) && Number.isFinite(Number(o.lon))) return { lat: Number(o.lat), lon: Number(o.lon) };
      } catch (err) { /* fall back to the centroid */ }
    }
    return {
      lat: clean.reduce((sum, p) => sum + p.lat, 0) / clean.length,
      lon: clean.reduce((sum, p) => sum + p.lon, 0) / clean.length
    };
  };
  var r3RingToFeet = (ring, origin) => {
    const ftPerM = 3.280839895;
    const mLon = 111320 * Math.cos(Number(origin.lat) * Math.PI / 180) * ftPerM;
    const mLat = 110574 * ftPerM;
    const pts = (Array.isArray(ring) ? ring : [])
      .map((p) => ({
        x: (Number(p && p.lon) - Number(origin.lon)) * mLon,
        z: (Number(origin.lat) - Number(p && p.lat)) * mLat
      }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
    if (pts.length >= 4 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05) pts.pop();
    return pts;
  };
  /* Build a Roof Studio design from a measured satellite ring. The coordinates are
     real feet from the ring origin, kept as the footprint, so the 3D view, live
     takeoff and blueprint all come from the same r3Build model. */
  var r3DesignFromRing = (ring, opts = {}) => {
    const clean = (Array.isArray(ring) ? ring : [])
      .map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    const origin = r3OriginFromRing(clean);
    if (!origin) return null;
    const loops = [];
    const house = r3RingToFeet(clean, origin);
    if (house.length >= 3) loops.push(house);
    if (Array.isArray(opts.garageRing) && opts.garageRing.length >= 3) {
      const garage = r3RingToFeet(opts.garageRing, origin);
      if (garage.length >= 3) loops.push(garage);
    }
    if (!loops.length) return null;
    const roofType = String(opts.roofType || "gable").toLowerCase();
    const form = /hip|pyramid/.test(roofType) ? "hip" : /flat/.test(roofType) ? "flat" : /shed|skillion|mono/.test(roofType) ? "shed" : "gable";
    const pitch = Math.max(2, Math.min(16, Number(opts.pitch) || 6));
    const overhang = Number.isFinite(Number(opts.overhangFt)) ? Number(opts.overhangFt) : (Number.isFinite(Number(opts.overhang)) ? Number(opts.overhang) : 1.5);
    const wallHeight = Number.isFinite(Number(opts.wallHeight)) ? Number(opts.wallHeight) : 9.5;
    return r3NormDesign({
      id: `R3D-${Date.now().toString(36)}`,
      name: String(opts.name || opts.addressLabel || "Measured roof").replace(/[<>]/g, "").trim().slice(0, 56) || "Measured roof",
      preset: "satellite",
      form,
      pitch,
      overhang,
      wallHeight,
      wallStyle: "siding",
      material: R3_MATERIALS.some((m) => m.id === opts.material) ? opts.material : "charcoal",
      footprintLoops: loops
    });
  };
  var r3ModelFromRing = (ring, opts = {}) => {
    const design = r3DesignFromRing(ring, opts);
    if (!design) return null;
    let model = null;
    try {
      model = r3Build(design);
    } catch (err) {
      model = null;
    }
    if (!model || !model.ok || !Array.isArray(model.faces) || !model.faces.length) return null;
    return { design: model.design || design, model, origin: r3OriginFromRing(ring) };
  };
  /* Turns the 3D model back into the plan shape the PDF and work-order drawings
     read (points use x east and y north). The blueprint and 3D drawing then show
     the exact same planes, lines and areas as Roof Studio. */
  var r3ModelPlanGeo = (model, design) => {
    if (!model || !Array.isArray(model.loops) || !model.loops.length) return null;
    const d = design || model.design || {};
    const loop = model.loops[0];
    if (!loop || loop.length < 3) return null;
    /* r3Build centres the model on its footprint bounds and stores every face at
       wall height plus roof height. Put the plan geometry back in the ring's own
       feet frame and drop the wall height, so the garage sits where it belongs
       and the roof planes meet the eave line instead of floating above it. */
    const rawLoops = Array.isArray(d.footprintLoops) ? d.footprintLoops : [];
    const rawPts = rawLoops.flat().map((p) => ({ x: Number(p.x), z: Number(p.z) })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.z));
    const shiftX = rawPts.length ? (Math.min(...rawPts.map((p) => p.x)) + Math.max(...rawPts.map((p) => p.x))) / 2 : 0;
    const shiftZ = rawPts.length ? (Math.min(...rawPts.map((p) => p.z)) + Math.max(...rawPts.map((p) => p.z))) / 2 : 0;
    const wallH = Number.isFinite(Number(d.wallHeight)) ? Number(d.wallHeight) : 0;
    const pt = (p) => ({ x: Number(p.x) + shiftX, y: -(Number(p.z) + shiftZ) });
    let foot = loop.map(pt);
    if (rpSignedArea(foot) < 0) foot = foot.slice().reverse();
    let eave = r3OffsetPoly(foot.map((p) => ({ x: p.x, z: p.y })), Number(d.overhang) || 0);
    if (!eave || eave.length < 3) eave = foot.map((p) => ({ x: p.x, z: p.y }));
    eave = eave.map((p) => ({ x: Number(p.x), y: Number(p.z) }));
    if (rpSignedArea(eave) < 0) eave = eave.slice().reverse();
    const segs = (list) => (Array.isArray(list) ? list : []).map((s) => [pt(s.a), pt(s.b)]);
    const faces = (Array.isArray(model.faces) ? model.faces : []).map((f) => ({
      poly: (f.poly2 || []).map(pt),
      z: (f.poly3 || []).map((p) => Math.max(0, Number(p.y) - wallH))
    })).filter((f) => f.poly.length >= 3);
    const set = Array.isArray(model.roofSets) ? model.roofSets[0] : null;
    const zScale = Number.isFinite(Number(model.scaleZ)) ? Number(model.scaleZ) : 1;
    const heightAt = set && typeof r3SetHeightAt === "function"
      ? (x, y) => Math.max(0, r3SetHeightAt(set, x - shiftX, -y - shiftZ) * zScale)
      : null;
    const s = model.stats || {};
    return {
      points: eave,
      footprint: foot,
      ridge: segs(model.lines.ridges),
      hips: segs(model.lines.hips),
      valleys: segs(model.lines.valleys),
      rakes: segs(model.lines.rakes),
      eaves: segs(model.lines.eaves),
      kind: d.form === "gable" ? "gable" : d.form === "flat" ? "flat" : "hip",
      faces,
      heightAt,
      planSqFt: Number(s.footprintSqFt) || 0,
      roofSqFt: Number(s.roofSqFt) || 0,
      runs: {
        ridgeLF: Number(s.ridgeLF) || 0,
        hipLF: Number(s.hipLF) || 0,
        valleyLF: Number(s.valleyLF) || 0,
        eavesLF: Number(s.eaveLF) || 0,
        rakesLF: Number(s.rakeLF) || 0
      },
      model: {
        facets: Number(s.facets) || 0,
        squares: Number(s.squares) || 0,
        peakHeightFt: Number(s.peakHeightFt) || 0,
        footprintWidthFt: Number(s.footprintWidthFt) || 0,
        footprintDepthFt: Number(s.footprintDepthFt) || 0
      }
    };
  };
  /* Raw roof height above the eave at any plan point, used to grow the walls up to
     the underside of the roof so there is never a gap under a gable or a shed. */
  var r3SetHeightAt = (set, x, z) => {
    if (!set) return 0;
    if (set.roofKind === "flat") return 0;
    if (set.roofKind === "planes") {
      let best = Infinity;
      set.planes.forEach((p) => {
        const h = p.A * x + p.B * z + p.C;
        if (h < best) best = h;
      });
      return Number.isFinite(best) ? Math.max(0, best) : 0;
    }
    return set.roofEval(x, z);
  };
