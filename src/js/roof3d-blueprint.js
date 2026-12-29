  // files/js/roof3d-blueprint.js
  /* Automatic blueprint drawing. Every line, label, dimension and takeoff value comes
     from the same roof model as the 3D view, so the plan redraws the moment a control
     or a footprint cell changes. No external drawing library. */
  var R3_BP_COL = {
    eave: "#e8f6ff", rake: "#b9dcf5", ridge: "#ffd166", hip: "#7dd3fc", valley: "#ff8fb1",
    breakLine: "#9fb7cb", wall: "#6f95b6", dim: "#8fc2e6", label: "#d8efff", faint: "rgba(147,197,253,0.22)"
  };
  var r3PlanBounds = (model) => {
    const b = model.bbox;
    const f = model.footBBox;
    return {
      minX: Math.min(b.minX, f.minX) - 0.6,
      maxX: Math.max(b.maxX, f.maxX) + 0.6,
      minZ: Math.min(b.minZ, f.minZ) - 0.6,
      maxZ: Math.max(b.maxZ, f.maxZ) + 0.6
    };
  };
  var r3PlanMap = (model, ax, ay, aw, ah) => {
    const b = r3PlanBounds(model);
    const padL = 44;
    const padR = 40;
    const padT = 28;
    const padB = 50;
    const usableW = Math.max(40, aw - padL - padR);
    const usableH = Math.max(40, ah - padT - padB);
    const scale = Math.min(usableW / Math.max(4, b.maxX - b.minX), usableH / Math.max(4, b.maxZ - b.minZ));
    const px = ax + padL + usableW / 2;
    const py = ay + padT + usableH / 2;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    return {
      scale, bounds: b,
      toPx: (x, z) => ({ x: px + (x - cx) * scale, y: py + (z - cz) * scale }),
      px, py, cx, cz
    };
  };
  var r3SvgPoly = (pts, close = true) => `${pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ")}${close ? " Z" : ""}`;
  var r3Clip = (text, max) => {
    const s = String(text || "").trim();
    return s.length > max ? `${s.slice(0, max - 1)}\u2026` : s;
  };
  var r3PolyPx = (poly, toPx) => poly.map((p) => toPx(p.x, p.z));
  /* One entry per roof plane, combining the pieces a concave footprint may split
     it into. The largest piece gives the label position and all pieces add up to
     the plane area. */
  var r3PlaneGroups = (model) => {
    const map = new Map();
    model.faces.forEach((f) => {
      const key = `${f.setIndex}|${f.raw.A.toFixed(4)}|${f.raw.B.toFixed(4)}|${f.raw.C.toFixed(4)}`;
      let g = map.get(key);
      if (!g) {
        g = { key, area3: 0, effSlope: f.effSlope, pitchDeg: f.pitchDeg, raw: f.raw, face: f };
        map.set(key, g);
      }
      g.area3 += f.area3;
      if (f.area3 > g.face.area3) g.face = f;
    });
    return [...map.values()].sort((a, b) => b.area3 - a.area3);
  };

  var r3PlanSvg = (model, design, ax, ay, aw, ah, opts = {}) => {
    const map = r3PlanMap(model, ax, ay, aw, ah);
    const toPx = map.toPx;
    const detail = opts.detail !== false;
    const out = [];
    /* footprint below the roof (hidden line) */
    model.loops.forEach((loop) => {
      const d = r3SvgPoly(r3PolyPx(loop, toPx));
      out.push(`<path d="${d}" fill="rgba(255,255,255,0.022)" stroke="${R3_BP_COL.wall}" stroke-width="1.15" stroke-dasharray="4 3" opacity="0.95"/>`);
    });
    /* roof faces, shaded a little darker as the pitch gets steeper */
    model.faces.forEach((face) => {
      const t = r3Clamp(face.effSlope / 1.25, 0, 1);
      const tone = 0.06 + t * 0.12 + (face.raw.kind === "upper" ? 0.025 : 0);
      const d = r3SvgPoly(r3PolyPx(face.poly2, toPx));
      out.push(`<path d="${d}" fill="rgba(96,176,232,${tone.toFixed(3)})" stroke="none"/>`);
    });
    /* roof lines */
    const linePath = (list) => list.map((s) => {
      const a = toPx(s.a.x, s.a.z);
      const b = toPx(s.b.x, s.b.z);
      return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} L${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
    }).join(" ");
    if (model.lines.breaks.length) out.push(`<path d="${linePath(model.lines.breaks)}" fill="none" stroke="${R3_BP_COL.breakLine}" stroke-width="1" stroke-dasharray="3 3" opacity="0.75"/>`);
    if (model.lines.valleys.length) out.push(`<path d="${linePath(model.lines.valleys)}" fill="none" stroke="${R3_BP_COL.valley}" stroke-width="2.3" stroke-dasharray="7 4" stroke-linecap="round"/>`);
    if (model.lines.hips.length) out.push(`<path d="${linePath(model.lines.hips)}" fill="none" stroke="${R3_BP_COL.hip}" stroke-width="2.25" stroke-linecap="round"/>`);
    if (model.lines.ridges.length) out.push(`<path d="${linePath(model.lines.ridges)}" fill="none" stroke="${R3_BP_COL.ridge}" stroke-width="3.3" stroke-linecap="round"/>`);
    if (model.lines.rakes.length) out.push(`<path d="${linePath(model.lines.rakes)}" fill="none" stroke="${R3_BP_COL.rake}" stroke-width="1.9" stroke-linecap="round"/>`);
    if (model.lines.eaves.length) out.push(`<path d="${linePath(model.lines.eaves)}" fill="none" stroke="${R3_BP_COL.eave}" stroke-width="2.6" stroke-linecap="round"/>`);
    /* Name and length on every roof line, so ridges, hips, valleys, rakes and
       eaves read straight off the drawing. Short pieces stay clean. */
    const tagLine = (seg, name, color, minPx) => {
      const a = toPx(seg.a.x, seg.a.z);
      const b = toPx(seg.b.x, seg.b.z);
      const pxLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (pxLen < minPx) return "";
      const ft = Math.hypot(seg.b.x - seg.a.x, seg.b.z - seg.a.z);
      if (ft < 1.5) return "";
      let ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      if (ang > 90 || ang < -90) ang += 180;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const text = `${name} ${Math.round(ft)}'`;
      return `<g transform="translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${ang.toFixed(1)})" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle" paint-order="stroke" stroke="#06182a" stroke-width="3" stroke-linejoin="round"><text x="0" y="0" font-size="${detail ? 7.4 : 6.8}" font-weight="700" fill="${color}" dominant-baseline="middle">${r3SvgEsc(text)}</text></g>`;
    };
    const tags = [];
    (model.lines.eaves || []).forEach((s) => tags.push(tagLine(s, "EAVE", R3_BP_COL.eave, 46)));
    (model.lines.rakes || []).forEach((s) => tags.push(tagLine(s, "RAKE", R3_BP_COL.rake, 40)));
    (model.lines.hips || []).forEach((s) => tags.push(tagLine(s, "HIP", R3_BP_COL.hip, 34)));
    (model.lines.valleys || []).forEach((s) => tags.push(tagLine(s, "VALLEY", R3_BP_COL.valley, 34)));
    (model.lines.ridges || []).forEach((s) => tags.push(tagLine(s, "RIDGE", R3_BP_COL.ridge, 34)));
    const tagSvg = tags.filter(Boolean);
    if (tagSvg.length) out.push(tagSvg.join("\n"));
    /* pitch labels and slope arrows on the largest planes */
    const labelled = r3PlaneGroups(model).slice(0, detail ? 10 : 6);
    const fontSize = detail ? 9.6 : 8.6;
    labelled.forEach((group) => {
      if (group.area3 < 9) return;
      const face = group.face;
      const c = toPx(face.centroid.x, face.centroid.z);
      const hasSlope = face.effSlope > 0.045;
      const rawA = face.raw.A;
      const rawB = face.raw.B;
      const gl = Math.hypot(rawA, rawB) || 1;
      if (hasSlope) {
        /* arrow points down-slope (away from the ridge) */
        const dx = -(rawA / gl);
        const dz = -(rawB / gl);
        const l = detail ? 15 : 11;
        const sx = c.x + dx * 7;
        const sy = c.y + dz * 7;
        const ex = c.x + dx * (7 + l);
        const ey = c.y + dz * (7 + l);
        const nx = -dz;
        const nz = dx;
        const hx = ex - dx * 4.4;
        const hy = ey - dz * 4.4;
        out.push(`<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${R3_BP_COL.label}" stroke-width="1.1" opacity="0.72"/>`);
        out.push(`<path d="M${ex.toFixed(1)} ${ey.toFixed(1)} L${(hx + nx * 2.4).toFixed(1)} ${(hy + nz * 2.4).toFixed(1)} L${(hx - nx * 2.4).toFixed(1)} ${(hy - nz * 2.4).toFixed(1)} Z" fill="${R3_BP_COL.label}" opacity="0.8"/>`);
      }
      const label = r3PitchLabel(face.effSlope * 12);
      const ty = c.y - (hasSlope ? 4 : 0);
      const deg = hasSlope ? `${r3SlopeToDeg(face.effSlope).toFixed(1)}\u00b0` : "0\u00b0";
      out.push(`<g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" text-anchor="middle" paint-order="stroke" stroke="#081d31" stroke-width="3.4" stroke-linejoin="round">`);
      out.push(`<text x="${c.x.toFixed(1)}" y="${ty.toFixed(1)}" font-size="${fontSize}" font-weight="700" fill="#eaf6ff">${r3SvgEsc(label)}</text>`);
      out.push(`<text x="${c.x.toFixed(1)}" y="${(ty + 10).toFixed(1)}" font-size="${(fontSize - 2.2).toFixed(1)}" fill="#9fd0ee">${r3SvgEsc(deg)}</text>`);
      out.push("</g>");
    });
    /* each extra measured loop is a second roof, normally the detached garage. */
    model.loops.slice(1).forEach((loop) => {
      if (!Array.isArray(loop) || loop.length < 3) return;
      const c = loop.reduce((acc, p) => ({ x: acc.x + p.x / loop.length, z: acc.z + p.z / loop.length }), { x: 0, z: 0 });
      const q = toPx(c.x, c.z);
      const bw = detail ? 46 : 38;
      out.push(`<g transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})"><rect x="${(-bw / 2).toFixed(1)}" y="-7" width="${bw}" height="14" rx="3" fill="#0a2338" stroke="rgba(125,211,252,0.5)" stroke-width="0.8"/><text x="0" y="3" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="${detail ? 8 : 7}" font-weight="700" fill="#cfeaff" text-anchor="middle" letter-spacing="0.4">GARAGE</text></g>`);
    });
    /* dimensions: overall footprint width and depth */
    const f = model.footBBox;
    const roofB = r3PlanBounds(model);
    const left = toPx(roofB.minX, f.minZ).x;
    const right = toPx(roofB.maxX, f.minZ).x;
    const dimY = toPx(0, roofB.maxZ).y + 25;
    const fl = toPx(f.minX, 0).x;
    const fr = toPx(f.maxX, 0).x;
    const tick = (x, y) => `<line x1="${x.toFixed(1)}" y1="${(y - 5).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y + 5).toFixed(1)}" stroke="${R3_BP_COL.dim}" stroke-width="1.2"/>`;
    out.push(`<g stroke="${R3_BP_COL.dim}" stroke-width="1.1" fill="none" opacity="0.95">`);
    out.push(`<line x1="${fl.toFixed(1)}" y1="${(dimY - 9).toFixed(1)}" x2="${fl.toFixed(1)}" y2="${(dimY + 4).toFixed(1)}"/>`);
    out.push(`<line x1="${fr.toFixed(1)}" y1="${(dimY - 9).toFixed(1)}" x2="${fr.toFixed(1)}" y2="${(dimY + 4).toFixed(1)}"/>`);
    out.push(`<line x1="${fl.toFixed(1)}" y1="${dimY.toFixed(1)}" x2="${fr.toFixed(1)}" y2="${dimY.toFixed(1)}"/>`);
    out.push(`<line x1="${toPx(f.minX, 0).x.toFixed(1)}" y1="${(dimY - 9).toFixed(1)}" x2="${toPx(f.minX, 0).x.toFixed(1)}" y2="${(dimY + 4).toFixed(1)}"/>`);
    out.push("</g>");
    out.push(`<rect x="${((fl + fr) / 2 - 39).toFixed(1)}" y="${(dimY - 8).toFixed(1)}" width="78" height="15" rx="3" fill="#0a2338"/>`);
    out.push(`<text x="${((fl + fr) / 2).toFixed(1)}" y="${(dimY + 3.2).toFixed(1)}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9.4" font-weight="700" fill="#cfeaff" text-anchor="middle">${r3FtIn(f.maxX - f.minX)}</text>`);
    const dimX = toPx(roofB.minX, 0).x - 25;
    const ft2 = toPx(0, f.minZ).y;
    const fb = toPx(0, f.maxZ).y;
    out.push(`<g stroke="${R3_BP_COL.dim}" stroke-width="1.1" fill="none" opacity="0.95">`);
    out.push(`<line x1="${(dimX - 4).toFixed(1)}" y1="${ft2.toFixed(1)}" x2="${(dimX + 8).toFixed(1)}" y2="${ft2.toFixed(1)}"/>`);
    out.push(`<line x1="${(dimX - 4).toFixed(1)}" y1="${fb.toFixed(1)}" x2="${(dimX + 8).toFixed(1)}" y2="${fb.toFixed(1)}"/>`);
    out.push(`<line x1="${dimX.toFixed(1)}" y1="${ft2.toFixed(1)}" x2="${dimX.toFixed(1)}" y2="${fb.toFixed(1)}"/>`);
    out.push("</g>");
    out.push(`<g transform="translate(${dimX.toFixed(1)} ${((ft2 + fb) / 2).toFixed(1)}) rotate(-90)"><rect x="-36" y="-7.5" width="72" height="15" rx="3" fill="#0a2338"/><text x="0" y="3.2" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9.4" font-weight="700" fill="#cfeaff" text-anchor="middle">${r3FtIn(f.maxZ - f.minZ)}</text></g>`);
    out.push(`<text x="${((fl + fr) / 2).toFixed(1)}" y="${(dimY + 19).toFixed(1)}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7.4" fill="#7fb3d6" text-anchor="middle" letter-spacing="0.8">OVERALL FOOTPRINT</text>`);
    /* north arrow */
    const nx0 = ax + 25;
    const ny0 = ay + 26;
    out.push(`<g transform="translate(${nx0} ${ny0})" opacity="0.95">`);
    out.push(`<circle r="14" fill="rgba(6,24,40,0.55)" stroke="${R3_BP_COL.faint}" stroke-width="1"/>`);
    out.push(`<path d="M0 -10 L4.2 3.5 L0 1.2 L-4.2 3.5 Z" fill="#e8f6ff"/>`);
    out.push(`<text x="0" y="11.4" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="6.8" fill="#b9dcf5" text-anchor="middle" font-weight="700">N</text>`);
    out.push("</g>");
    /* scale bar */
    const nice = map.scale >= 5.2 ? 10 : map.scale >= 2.8 ? 20 : 40;
    const barLen = nice * map.scale;
    const bx0 = ax + 10;
    const by0 = ay + ah - 13;
    out.push(`<g transform="translate(${bx0} ${by0})">`);
    out.push(`<rect x="0" y="0" width="${(barLen / 2).toFixed(1)}" height="4.5" fill="#d8efff" opacity="0.9"/>`);
    out.push(`<rect x="${(barLen / 2).toFixed(1)}" y="0" width="${(barLen / 2).toFixed(1)}" height="4.5" fill="none" stroke="#d8efff" stroke-width="0.9" opacity="0.9"/>`);
    out.push(`<text x="0" y="13" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7" fill="#9fd0ee">0</text>`);
    out.push(`<text x="${(barLen / 2).toFixed(1)}" y="13" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7" fill="#9fd0ee" text-anchor="middle">${nice / 2}</text>`);
    out.push(`<text x="${barLen.toFixed(1)}" y="13" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7" fill="#9fd0ee" text-anchor="middle">${nice} ft</text>`);
    out.push("</g>");
    return { svg: out.join("\n"), map };
  };

  var r3TakeoffRows = (model, design) => {
    const s = model.stats;
    const mt = r3MatTakeoff(model, design);
    const wallInfo = r3WallStyleInfo(design.wallStyle);
    const rows = [
      ["Roof form", r3FormLabel(design)],
      ["Footprint", `${r3QtyFmt(s.footprintSqFt, 2)} sf \u00b7 ${r3QtyFmt(s.footprintWidthFt, 2)} \u00d7 ${r3QtyFmt(s.footprintDepthFt, 2)}`],
      ["Roof area", `${r3QtyFmt(mt.roofArea, 2)} sf \u00b7 ${r3QtyFmt(mt.squares, 2)} sq`],
      ["Roof planes", `${s.facets} facet${s.facets === 1 ? "" : "s"} \u00b7 ${s.pitches.length ? s.pitches.slice(0, 2).join(", ") : "flat"}`],
      ["Ridge", `${r3QtyFmt(mt.ridgeLF, 2)} lf`],
      ["Hips", `${r3QtyFmt(mt.hipLF, 2)} lf`],
      ["Valleys", `${r3QtyFmt(mt.valleyLF, 2)} lf`],
      ["Eaves", `${r3QtyFmt(mt.eaveLF, 2)} lf`],
      ["Rakes / high edge", `${r3QtyFmt(mt.rakeLF, 2)} lf`],
      ["Wall height", r3FtIn(s.wallHeightFt)],
      ["Peak height", `${r3FtIn(s.peakHeightFt - s.wallHeightFt)} above plate \u00b7 ${r3FtIn(s.peakHeightFt)} AGL`],
      ["Roof cover", r3MatInfo(design.material).label],
      ["Wall finish", `${wallInfo.label} \u00b7 ${design.wallColor.toUpperCase()}`]
    ];
    return rows;
  };
  var r3LegendSvg = (x, y, compact = false) => {
    const rows = [
      ["ridge", "Ridge line (cap)", R3_BP_COL.ridge, "3.2", ""],
      ["hip", "Hip line (cap)", R3_BP_COL.hip, "2.2", ""],
      ["valley", "Valley (flashing)", R3_BP_COL.valley, "2.2", "6 3.5"],
      ["eave", "Eave / gutter line", R3_BP_COL.eave, "2.4", ""],
      ["rake", "Rake / gable end", R3_BP_COL.rake, "1.9", ""],
      ["wall", "Footprint below roof", R3_BP_COL.wall, "1.2", "4 3"],
      ["", "Down-slope arrow", R3_BP_COL.label, "1", ""]
    ];
    const step = compact ? 14.6 : 18;
    return `<g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="${compact ? 8.6 : 9.4}" fill="#b9dcf5">${rows.map((r, i) => {
      const yy = y + i * step;
      const sample = r[0] === "wall" ? `<line x1="${x}" y1="${yy - 3}" x2="${x + 20}" y2="${yy - 3}" stroke="${r[2]}" stroke-width="${r[3]}" stroke-dasharray="${r[4]}"/>`
        : `<line x1="${x}" y1="${yy - 3}" x2="${x + 20}" y2="${yy - 3}" stroke="${r[2]}" stroke-width="${r[3]}" stroke-dasharray="${r[4]}" stroke-linecap="round"/>`;
      return `${sample}<text x="${x + 27}" y="${yy}">${r3SvgEsc(r[1])}</text>`;
    }).join("")}</g>`;
  };
  var r3SvgDefs = () => `<defs>
    <linearGradient id="r3bpBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#06182a"/><stop offset="0.55" stop-color="#0a2439"/><stop offset="1" stop-color="#0c2d47"/>
    </linearGradient>
    <pattern id="r3bpGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M24 0H0V24" fill="none" stroke="rgba(125,211,252,0.055)" stroke-width="0.7"/>
    </pattern>
    <pattern id="r3bpGridBig" width="120" height="120" patternUnits="userSpaceOnUse">
      <path d="M120 0H0V120" fill="none" stroke="rgba(125,211,252,0.09)" stroke-width="0.9"/>
    </pattern>
  </defs>`;

  /* Compact live blueprint drawn beside the 3D studio. */
  var r3BpSvg = (model, design, opts = {}) => {
    const W = 680;
    const H = 510;
    const s = model.stats;
    const mt = r3MatTakeoff(model, design);
    const propAddress = String(design.address || "").trim();
    const planY = propAddress ? 72 : 58;
    const planH = propAddress ? 426 : 440;
    const sepY = propAddress ? 68 : 60;
    const plan = r3PlanSvg(model, design, 18, planY, 446, planH, { detail: !opts.compact });
    const rx = 474;
    const rows = [
      ["FORM", r3FormLabel(design)],
      ["FOOTPRINT", `${r3QtyFmt(s.footprintSqFt, 1)} sf \u00b7 ${r3QtyFmt(s.footprintWidthFt, 1)} \u00d7 ${r3QtyFmt(s.footprintDepthFt, 1)} ft`],
      ["ROOF AREA", `${r3QtyFmt(mt.roofArea, 2)} sf`],
      ["SQUARES +5%", `${r3QtyFmt(mt.squaresWaste, 2)} sq`],
      ["PLANES", String(s.facets)],
      ["RIDGE", `${r3QtyFmt(mt.ridgeLF, 2)} lf`],
      ["HIPS", `${r3QtyFmt(mt.hipLF, 2)} lf`],
      ["VALLEYS", `${r3QtyFmt(mt.valleyLF, 2)} lf`],
      ["EAVES", `${r3QtyFmt(mt.eaveLF, 2)} lf`],
      ["RAKES", `${r3QtyFmt(mt.rakeLF, 2)} lf`],
      ["PEAK", r3FtIn(s.peakHeightFt)],
      ["PITCH", s.pitchLabel]
    ];
    const table = rows.map((r, i) => {
      const yy = 112 + i * 18.3;
      return `<g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9.6"><text x="${rx}" y="${yy.toFixed(1)}" fill="#7fb3d6" letter-spacing="0.5">${r3SvgEsc(r[0])}</text><text x="${W - 20}" y="${yy.toFixed(1)}" fill="#e6f4ff" text-anchor="end" font-weight="700">${r3SvgEsc(String(r[1]))}</text></g><line x1="${rx}" y1="${(yy + 5).toFixed(1)}" x2="${W - 20}" y2="${(yy + 5).toFixed(1)}" stroke="rgba(125,211,252,0.12)" stroke-width="0.7"/>`;
    }).join("");
    const mtRows = mt.rows.filter((r) => r.key !== "starter" && r.orderQty > 0).slice(0, 7);
    const matRows = mtRows.map((r, i) => {
      const yy = 370 + i * 15.6;
      return `<g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.5"><text x="${rx}" y="${yy.toFixed(1)}" fill="#8fc2e4" letter-spacing="0.4">${r3SvgEsc(r.shortLabel.toUpperCase())}</text><text x="${W - 20}" y="${yy.toFixed(1)}" fill="#eaf6ff" text-anchor="end" font-weight="700">${r3SvgEsc(r.orderShort)}</text></g><line x1="${rx}" y1="${(yy + 4.2).toFixed(1)}" x2="${W - 20}" y2="${(yy + 4.2).toFixed(1)}" stroke="rgba(125,211,252,0.12)" stroke-width="0.7"/>`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" class="r3d-bp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Live roof plan blueprint for ${r3SvgEsc(design.name)}">
      ${r3SvgDefs()}
      <rect width="${W}" height="${H}" rx="14" fill="url(#r3bpBg)"/>
      <rect width="${W}" height="${H}" rx="14" fill="url(#r3bpGrid)"/>
      <rect width="${W}" height="${H}" rx="14" fill="url(#r3bpGridBig)"/>
      <rect x="9" y="9" width="${W - 18}" height="${H - 18}" rx="9" fill="none" stroke="rgba(147,197,253,0.32)" stroke-width="1"/>
      <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="6" fill="none" stroke="rgba(147,197,253,0.14)" stroke-width="0.8"/>
      <g font-family="ui-monospace,Menlo,Consolas,monospace">
        <text x="26" y="${propAddress ? 34 : 36}" font-size="10" fill="#7dd3fc" letter-spacing="2">TIGER STRIPED \u00b7 ROOF STUDIO</text>
        <text x="26" y="${propAddress ? 49 : 52}" font-size="15.5" font-weight="700" fill="#f0f8ff">${r3SvgEsc(r3Clip(design.name, 42))} \u00b7 Roof Plan</text>
        <text x="${W - 26}" y="36" font-size="9" fill="#7fb3d6" text-anchor="end" letter-spacing="1.4">AUTO-DRAWN \u00b7 RS-01</text>
        <text x="${W - 26}" y="52" font-size="9.4" fill="#ffd166" text-anchor="end">LIVE \u00b7 ${r3SvgEsc(r3MatInfo(design.material).short.toUpperCase())}</text>
        ${propAddress ? `<text x="26" y="62" font-size="8.8" fill="#9fd0ee" letter-spacing="0.2">PROPERTY \u00b7 <tspan fill="#eaf6ff" font-weight="700">${r3SvgEsc(r3Clip(propAddress, 68))}</tspan></text>` : ""}
      </g>
      <line x1="20" y1="${sepY}" x2="${W - 20}" y2="${sepY}" stroke="rgba(147,197,253,0.28)" stroke-width="1"/>
      <line x1="470" y1="68" x2="470" y2="${H - 20}" stroke="rgba(147,197,253,0.18)" stroke-width="1"/>
      ${plan.svg}
      <text x="${rx}" y="88" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="10" fill="#7dd3fc" letter-spacing="1.8">TAKEOFF</text>
      <text x="${rx}" y="100" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7.6" fill="#6c9ec0" letter-spacing="0.6">EXACT 3D AREAS &amp; LINEAL FEET</text>
      ${table}
      <text x="${rx}" y="342" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="10" fill="#7dd3fc" letter-spacing="1.8">MATERIALS</text>
      <text x="${W - 20}" y="342" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8" fill="#ffd166" text-anchor="end" font-weight="700">+5% WASTE</text>
      <text x="${rx}" y="354" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7.2" fill="#6c9ec0" letter-spacing="0.4">ORDER QTY FROM THE 3D MODEL</text>
      ${matRows}
      <text x="${rx}" y="${H - 22}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7.4" fill="#6c9ec0">3D-measured orders \u00b7 +5% waste \u00b7 no API key</text>
    </svg>`;
  };

  /* Schematic front or side elevation built from the same roof faces. */
  var r3ElevationSvg = (model, design, view, x, y, w, h) => {
    const isFront = view === "front";
    const minCoord = isFront ? model.footBBox.minX : model.footBBox.minZ;
    const maxCoord = isFront ? model.footBBox.maxX : model.footBBox.maxZ;
    const roofB = model.bbox;
    const lo = Math.min(minCoord, isFront ? roofB.minX : roofB.minZ);
    const hi = Math.max(maxCoord, isFront ? roofB.maxX : roofB.maxZ);
    const span = Math.max(4, hi - lo);
    const peak = Math.max(design.wallHeight + 2, model.peakY);
    const padL = 20;
    const padR = 16;
    const padT = 28;
    const padB = 24;
    const sx = (w - padL - padR) / span;
    const sy = (h - padT - padB) / (peak + 1.2);
    const scl = Math.min(sx, sy);
    const px = x + padL + (w - padL - padR - span * scl) / 2;
    const baseY = y + h - padB;
    const toX = (c) => px + (c - lo) * scl;
    const toY = (v) => baseY - v * scl;
    const N = 56;
    const tops = [];
    for (let i = 0; i < N; i += 1) {
      const q = lo + (i + 0.5) / N * span;
      let best = design.wallHeight;
      model.faces.forEach((face) => {
        const poly = face.poly3;
        for (let a = 0; a < poly.length; a += 1) {
          const p1 = poly[a];
          const p2 = poly[(a + 1) % poly.length];
          const q1 = isFront ? p1.x : p1.z;
          const q2 = isFront ? p2.x : p2.z;
          if (q1 === q2) continue;
          if ((q1 - q) * (q2 - q) <= 0) {
            const t = (q - q1) / (q2 - q1);
            const yy = p1.y + (p2.y - p1.y) * t;
            if (yy > best) best = yy;
          }
        }
      });
      tops.push({ q, y: best });
    }
    const roofPts = tops.map((t) => `${toX(t.q).toFixed(1)},${toY(t.y).toFixed(1)}`).join(" ");
    const wallPts = `M${toX(lo).toFixed(1)} ${baseY.toFixed(1)} L${toX(lo).toFixed(1)} ${toY(design.wallHeight).toFixed(1)} L${toX(hi).toFixed(1)} ${toY(design.wallHeight).toFixed(1)} L${toX(hi).toFixed(1)} ${baseY.toFixed(1)} Z`;
    const silhouette = `M${toX(lo).toFixed(1)} ${baseY.toFixed(1)} ` + tops.map((t) => `L${toX(t.q).toFixed(1)} ${toY(t.y).toFixed(1)}`).join(" ") + ` L${toX(hi).toFixed(1)} ${baseY.toFixed(1)} Z`;
    const maxShown = Math.max(...tops.map((t) => t.y));
    const hatch = Array.from({ length: 16 }, (_, i) => {
      const hx = x + 14 + i * ((w - 28) / 15);
      return `<line x1="${hx.toFixed(1)}" y1="${(baseY + 1).toFixed(1)}" x2="${(hx - 5).toFixed(1)}" y2="${(baseY + 6).toFixed(1)}" stroke="rgba(125,211,252,0.28)" stroke-width="0.8"/>`;
    }).join("");
    const label = isFront ? "FRONT ELEVATION" : "SIDE ELEVATION";
    return `<g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="rgba(5,22,38,0.55)" stroke="rgba(147,197,253,0.24)" stroke-width="1"/>
      <text x="${x + 10}" y="${y + 15}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.6" fill="#7dd3fc" letter-spacing="1.3">${label}</text>
      <text x="${x + w - 10}" y="${y + 15}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7.4" fill="#7fb3d6" text-anchor="end">SCHEMATIC</text>
      <path d="${silhouette}" fill="rgba(98,170,220,0.14)" stroke="none"/>
      <path d="${wallPts}" fill="rgba(14,44,68,0.5)" stroke="none"/>
      <polyline points="${roofPts}" fill="none" stroke="#e8f6ff" stroke-width="2" stroke-linejoin="round"/>
      <line x1="${toX(lo).toFixed(1)}" y1="${toY(model.stats.wallHeightFt).toFixed(1)}" x2="${toX(hi).toFixed(1)}" y2="${toY(model.stats.wallHeightFt).toFixed(1)}" stroke="#7dd3fc" stroke-width="1" stroke-dasharray="4 3" opacity="0.8"/>
      <line x1="${x + 10}" y1="${baseY.toFixed(1)}" x2="${x + w - 10}" y2="${baseY.toFixed(1)}" stroke="#bfe3ff" stroke-width="1.5"/>
      ${hatch}
      <text x="${x + w - 10}" y="${toY(maxShown) - 5 > y + 24 ? (toY(maxShown) - 5).toFixed(1) : (y + 26).toFixed(1)}" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="7.8" fill="#ffd166" text-anchor="end">peak ${r3FtIn(maxShown)} AGL</text>
    </g>`;
  };

  var r3SheetMatRowsSvg = (rows, cols, yStart, step = 30) => rows.map((r, i) => {
    const yy = yStart + i * step;
    return `<g font-family="ui-monospace,Menlo,Consolas,monospace">
      <text x="${cols.item}" y="${yy}" font-size="9.7" font-weight="700" fill="#eaf6ff">${r3SvgEsc(r.label)}</text>
      <text x="${cols.item}" y="${(yy + 11).toFixed(1)}" font-size="7.5" fill="#83b6d8">${r3SvgEsc(r.basis)}</text>
      <text x="${cols.net}" y="${(yy + 5).toFixed(1)}" font-size="9.5" fill="#d8efff" text-anchor="end">${r3QtyFmt(r.net, 2)} ${r3SvgEsc(r.netUnit)}</text>
      <text x="${cols.waste}" y="${(yy + 5).toFixed(1)}" font-size="9.5" fill="#ffd166" text-anchor="end">+${r3QtyFmt(r.waste, 2)} ${r3SvgEsc(r.netUnit)}</text>
      <text x="${cols.order}" y="${(yy + 5).toFixed(1)}" font-size="9.7" font-weight="700" fill="#b8f3d5" text-anchor="end">${r3SvgEsc(r.orderText)}</text>
      ${r.orderNote ? `<text x="${cols.order}" y="${(yy + 15).toFixed(1)}" font-size="7.4" fill="#83b6d8" text-anchor="end">${r3SvgEsc(r.orderNote)}</text>` : ""}
      <line x1="${cols.item}" y1="${(yy + 21).toFixed(1)}" x2="${cols.order}" y2="${(yy + 21).toFixed(1)}" stroke="rgba(125,211,252,0.12)" stroke-width="0.7"/>
    </g>`;
  }).join("");

  /* Full blueprint sheet shown behind the "Open sheet" button; print and PNG ready. */
  var r3SheetSvg = (model, design) => {
    const W = 1200;
    const H = 1188;
    const s = model.stats;
    const mt = r3MatTakeoff(model, design);
    const plan = r3PlanSvg(model, design, 34, 104, 704, 466, { detail: true });
    const rows = r3TakeoffRows(model, design);
    const rx = 752;
    const rw = 404;
    const takeoff = rows.slice(0, 9).map((r, i) => {
      const yy = 153 + i * 19.5;
      return `<g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="10.1"><text x="${rx + 16}" y="${yy.toFixed(1)}" fill="#83b6d8">${r3SvgEsc(r[0].toUpperCase())}</text><text x="${rx + rw - 16}" y="${yy.toFixed(1)}" fill="#eaf6ff" text-anchor="end" font-weight="700">${r3SvgEsc(String(r[1]))}</text></g><line x1="${rx + 16}" y1="${(yy + 5.5).toFixed(1)}" x2="${rx + rw - 16}" y2="${(yy + 5.5).toFixed(1)}" stroke="rgba(125,211,252,0.12)" stroke-width="0.7"/>`;
    }).join("");
    const planeRows = r3PlaneGroups(model).slice(0, 4);
    const planes = planeRows.map((f, i) => {
      const yy = 522 + i * 15.5;
      const kind = f.raw.kind === "lower" ? "Lower tier" : f.raw.kind === "upper" ? "Upper tier" : f.raw.kind === "flat" ? "Flat deck" : r3FormLabel(design);
      return `<g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9.8"><text x="${rx + 16}" y="${yy}" fill="#cfeaff">R${String(i + 1).padStart(2, "0")}</text><text x="${rx + 66}" y="${yy}" fill="#eaf6ff" font-weight="700">${r3SvgEsc(r3PitchLabel(f.effSlope * 12))}</text><text x="${rx + 138}" y="${yy}" fill="#9fd0ee">${f.pitchDeg.toFixed(1)}\u00b0</text><text x="${rx + 216}" y="${yy}" fill="#d8efff" text-anchor="end">${Math.round(f.area3)} sf</text><text x="${rx + rw - 16}" y="${yy}" fill="#83b6d8" text-anchor="end">${r3SvgEsc(kind)}</text></g>`;
    }).join("");
    const today = typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10);
    const propAddress = String(design.address || "").trim();
    return `<svg xmlns="http://www.w3.org/2000/svg" class="r3d-bp-svg r3d-sheet-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Automatic roof blueprint sheet for ${r3SvgEsc(design.name)}">
      ${r3SvgDefs()}
      <rect width="${W}" height="${H}" fill="url(#r3bpBg)"/>
      <rect width="${W}" height="${H}" fill="url(#r3bpGrid)"/>
      <rect width="${W}" height="${H}" fill="url(#r3bpGridBig)"/>
      <rect x="18" y="18" width="${W - 36}" height="${H - 36}" fill="none" stroke="rgba(147,197,253,0.42)" stroke-width="1.4"/>
      <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="none" stroke="rgba(147,197,253,0.16)" stroke-width="0.8"/>
      <g font-family="ui-monospace,Menlo,Consolas,monospace">
        <text x="44" y="44" font-size="10.5" fill="#7dd3fc" letter-spacing="2.4">TIGER STRIPED \u00b7 3D ROOF STUDIO</text>
        <text x="44" y="74" font-size="27" font-weight="700" fill="#f3faff">${r3SvgEsc(r3Clip(design.name, 46))}</text>
        <text x="44" y="93" font-size="11" fill="${propAddress ? "#ffd166" : "#9fd0ee"}">${propAddress ? `PROPERTY \u00b7 <tspan fill="#eaf6ff" font-weight="700">${r3SvgEsc(r3Clip(propAddress, 86))}</tspan>` : `${r3SvgEsc(r3FormLabel(design))} \u00b7 ${r3SvgEsc(r3MatInfo(design.material).label)} \u00b7 ${r3SvgEsc(r3WallStyleInfo(design.wallStyle).label)}`}</text>
        <text x="${W - 44}" y="48" font-size="12" fill="#f0f8ff" text-anchor="end" font-weight="700" letter-spacing="1.8">AUTOMATIC ROOF BLUEPRINT</text>
        <text x="${W - 44}" y="66" font-size="10" fill="#83b6d8" text-anchor="end">SHEET RS-01 \u00b7 ROOF PLAN \u00b7 MATERIAL TAKEOFF \u00b7 ELEVATIONS</text>
        <text x="${W - 44}" y="84" font-size="10" fill="#ffd166" text-anchor="end">DRAWN FROM THE 3D MODEL ON THIS DEVICE</text>
      </g>
      <line x1="34" y1="102" x2="${W - 34}" y2="102" stroke="rgba(147,197,253,0.35)" stroke-width="1.2"/>
      <rect x="34" y="110" width="704" height="466" rx="8" fill="rgba(5,22,38,0.34)" stroke="rgba(147,197,253,0.2)" stroke-width="1"/>
      ${plan.svg}
      <rect x="${rx}" y="110" width="${rw}" height="206" rx="8" fill="rgba(5,22,38,0.42)" stroke="rgba(147,197,253,0.22)" stroke-width="1"/>
      <text x="${rx + 16}" y="134" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="11" fill="#7dd3fc" letter-spacing="1.8">ROOF TAKEOFF</text>
      ${takeoff}
      <rect x="${rx}" y="324" width="${rw}" height="130" rx="8" fill="rgba(5,22,38,0.42)" stroke="rgba(147,197,253,0.22)" stroke-width="1"/>
      <text x="${rx + 16}" y="346" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="11" fill="#7dd3fc" letter-spacing="1.8">LINE LEGEND</text>
      ${r3LegendSvg(rx + 16, 360, true)}
      <text x="${rx + 212}" y="364" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.6" fill="#83b6d8">COVER</text>
      <text x="${rx + 212}" y="379" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9.8" fill="#eaf6ff" font-weight="700">${r3SvgEsc(r3MatInfo(design.material).label)}</text>
      <text x="${rx + 212}" y="399" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.6" fill="#83b6d8">OVERHANG</text>
      <text x="${rx + 212}" y="414" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9.8" fill="#eaf6ff" font-weight="700">${r3FtIn(design.overhang)} all around</text>
      <text x="${rx + 212}" y="434" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8" fill="#7fb3d6">Pitch prints as rise / 12</text>
      <text x="${rx + 212}" y="445" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8" fill="#7fb3d6">and degrees on every plane.</text>
      <rect x="${rx}" y="462" width="${rw}" height="114" rx="8" fill="rgba(5,22,38,0.42)" stroke="rgba(147,197,253,0.22)" stroke-width="1"/>
      <text x="${rx + 16}" y="480" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="11" fill="#7dd3fc" letter-spacing="1.8">ROOF PLANES</text>
      <text x="${rx + rw - 16}" y="480" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8" fill="#6f9fc0" text-anchor="end">${s.facets > 4 ? `TOP 4 OF ${s.facets} PLANES` : `${s.facets} PLANE${s.facets === 1 ? "" : "S"}`}</text>
      <text x="${rx + 16}" y="500" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.2" fill="#6f9fc0">PLANE</text>
      <text x="${rx + 66}" y="500" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.2" fill="#6f9fc0">PITCH</text>
      <text x="${rx + 138}" y="500" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.2" fill="#6f9fc0">DEG</text>
      <text x="${rx + 216}" y="500" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.2" fill="#6f9fc0" text-anchor="end">AREA</text>
      <text x="${rx + rw - 16}" y="500" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="8.2" fill="#6f9fc0" text-anchor="end">TYPE</text>
      ${planes}
      ${r3ElevationSvg(model, design, "front", 34, 588, 300, 130)}
      ${r3ElevationSvg(model, design, "side", 346, 588, 300, 130)}
      <rect x="658" y="588" width="498" height="130" rx="8" fill="rgba(5,22,38,0.42)" stroke="rgba(147,197,253,0.22)" stroke-width="1"/>
      <text x="674" y="608" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="11" fill="#7dd3fc" letter-spacing="1.8">GENERAL NOTES</text>
      <g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="9.1" fill="#b9dcf5">
        <text x="674" y="626">1. One 3D model drives the roof faces, linework, areas and elevations.</text>
        <text x="674" y="641">2. Hips form at convex corners, valleys at re-entrant corners and roof intersections.</text>
        <text x="674" y="656">3. Ridge lift raises the ridge; horizontal ridge shift leans it while eaves stay put.</text>
        <text x="674" y="671">4. Roof area is measured on the sloped 3D faces. Material orders add 5% waste.</text>
        <text x="674" y="686">5. Pitches print as effective rise / 12 and degrees after lift and pitch changes.</text>
        <text x="674" y="701">6. Concept drawing only \u2014 confirm structure, code and site dimensions before building.</text>
      </g>
      <rect x="34" y="730" width="552" height="330" rx="8" fill="rgba(5,22,38,0.42)" stroke="rgba(147,197,253,0.22)" stroke-width="1"/>
      <rect x="594" y="730" width="572" height="330" rx="8" fill="rgba(5,22,38,0.42)" stroke="rgba(147,197,253,0.22)" stroke-width="1"/>
      <g font-family="ui-monospace,Menlo,Consolas,monospace">
        <text x="50" y="754" font-size="11" fill="#7dd3fc" letter-spacing="1.8">MATERIAL TAKEOFF \u00b7 ROOF SYSTEM</text>
        <text x="570" y="754" font-size="8.2" fill="#ffd166" text-anchor="end" font-weight="700">+5% WASTE INCLUDED</text>
        <text x="50" y="776" font-size="8" fill="#6f9fc0">ITEM / MEASURED FROM 3D</text>
        <text x="380" y="776" font-size="8" fill="#6f9fc0" text-anchor="end">NET MEASURED</text>
        <text x="448" y="776" font-size="8" fill="#6f9fc0" text-anchor="end">WASTE 5%</text>
        <text x="570" y="776" font-size="8" fill="#6f9fc0" text-anchor="end">ORDER QTY</text>
        ${r3SheetMatRowsSvg(mt.roofRows, { item: 50, net: 380, waste: 448, order: 570 }, 796, 30)}
        <text x="50" y="988" font-size="8.4" fill="#7dd3fc" letter-spacing="1.2">COVERAGE RATES USED</text>
        <text x="50" y="1004" font-size="7.7" fill="#9fd0ee">${r3SvgEsc(mt.rows[0].label)}: ${r3SvgEsc(mt.rows[0].coverage)}</text>
        <text x="50" y="1017" font-size="7.7" fill="#9fd0ee">Underlayment / membrane 10 sq (1,000 sf) per roll \u00b7 Starter strip 100 lf per roll \u00b7 Drip edge 10 ft sticks</text>
        <text x="50" y="1030" font-size="7.7" fill="#9fd0ee">Ridge, hip and valley are measured in true 3D length; cut on site. Order rounds up after 5% waste.</text>
        <text x="50" y="1043" font-size="7.7" fill="#9fd0ee">Order rounds up to whole bundles, tiles, rolls, sticks, bricks, boxes or 0.1 square.</text>
        <text x="610" y="754" font-size="11" fill="#7dd3fc" letter-spacing="1.8">MATERIAL TAKEOFF \u00b7 WALLS &amp; EXTERIOR</text>
        <text x="1150" y="754" font-size="8.2" fill="#ffd166" text-anchor="end" font-weight="700">+5% WASTE INCLUDED</text>
        <text x="610" y="776" font-size="8" fill="#6f9fc0">ITEM / MEASURED FROM 3D</text>
        <text x="948" y="776" font-size="8" fill="#6f9fc0" text-anchor="end">NET MEASURED</text>
        <text x="1018" y="776" font-size="8" fill="#6f9fc0" text-anchor="end">WASTE 5%</text>
        <text x="1150" y="776" font-size="8" fill="#6f9fc0" text-anchor="end">ORDER QTY</text>
        ${r3SheetMatRowsSvg(mt.wallRows, { item: 610, net: 948, waste: 1018, order: 1150 }, 796, 30)}
        <line x1="610" y1="868" x2="1150" y2="868" stroke="rgba(147,197,253,0.18)" stroke-width="1"/>
        <text x="610" y="890" font-size="8.4" fill="#7dd3fc" letter-spacing="1.2">OPENINGS DEDUCTED</text>
        <text x="610" y="906" font-size="8.2" fill="#cfeaff">${mt.windowCount} window${mt.windowCount === 1 ? "" : "s"} \u00b7 ${r3QtyFmt(mt.windowArea, 2)} sf + ${mt.doorCount} door${mt.doorCount === 1 ? "" : "s"} \u00b7 ${r3QtyFmt(mt.doorArea, 2)} sf</text>
        <text x="610" y="920" font-size="8.2" fill="#cfeaff">Gross 3D wall area ${r3QtyFmt(mt.wallGross, 2)} sf \u2212 openings ${r3QtyFmt(mt.wallOpenings, 2)} sf = net ${r3QtyFmt(mt.wallNet, 2)} sf</text>
        <text x="610" y="946" font-size="8.4" fill="#7dd3fc" letter-spacing="1.2">HOW MATERIALS ARE MEASURED</text>
        <text x="610" y="962" font-size="7.8" fill="#b9dcf5">1. Roof area = exact sum of sloped 3D roof faces (true triangle areas).</text>
        <text x="610" y="976" font-size="7.8" fill="#b9dcf5">2. Ridge, hip, valley, eave and rake = true 3D edge lengths.</text>
        <text x="610" y="990" font-size="7.8" fill="#b9dcf5">3. Walls = actual 3D wall mesh triangles, less window + door openings.</text>
        <text x="610" y="1004" font-size="7.8" fill="#b9dcf5">4. Every order line adds 5% waste, then rounds up to the next whole unit.</text>
        <text x="610" y="1018" font-size="7.8" fill="#9fd0ee">Wall cover: ${r3SvgEsc(mt.wallRows[0].coverage)}</text>
        <text x="610" y="1032" font-size="7.8" fill="#9fd0ee">Weather barrier: 10 sq (1,000 sf) per roll. Siding sold by 100 sf square.</text>
      </g>
      <rect x="34" y="1072" width="1122" height="86" rx="8" fill="rgba(5,22,38,0.55)" stroke="rgba(147,197,253,0.3)" stroke-width="1"/>
      <g font-family="ui-monospace,Menlo,Consolas,monospace">
        <line x1="314" y1="1070" x2="314" y2="1158" stroke="rgba(147,197,253,0.24)" stroke-width="1"/>
        <line x1="548" y1="1070" x2="548" y2="1158" stroke="rgba(147,197,253,0.24)" stroke-width="1"/>
        <line x1="792" y1="1070" x2="792" y2="1158" stroke="rgba(147,197,253,0.24)" stroke-width="1"/>
        <text x="48" y="1090" font-size="8" fill="#6f9fc0" letter-spacing="1.2">PROJECT</text>
        <text x="48" y="1110" font-size="13.5" fill="#f0f8ff" font-weight="700">${r3SvgEsc(design.name)}</text>
        <text x="48" y="1132" font-size="8.6" fill="#9fd0ee">${r3SvgEsc(r3FormLabel(design))} \u00b7 ${r3SvgEsc(r3MatInfo(design.material).short)} \u00b7 ${r3SvgEsc(r3WallStyleInfo(design.wallStyle).label)}</text>
        <text x="48" y="1147" font-size="8" fill="#6f9fc0">${propAddress ? `${r3SvgEsc(r3Clip(propAddress, 42))}` : `${s.cells} footprint grid cells \u00b7 ${String(design.cell)} ft grid`}</text>
        <text x="328" y="1090" font-size="8" fill="#6f9fc0" letter-spacing="1.2">DRAWN</text>
        <text x="328" y="1110" font-size="13.5" fill="#f0f8ff" font-weight="700">${r3SvgEsc(today)}</text>
        <text x="328" y="1132" font-size="8.6" fill="#9fd0ee">On-device roof model</text>
        <text x="328" y="1147" font-size="8" fill="#6f9fc0">No API key \u00b7 drawn on this device</text>
        <text x="562" y="1090" font-size="8" fill="#6f9fc0" letter-spacing="1.2">SCALE</text>
        <text x="562" y="1110" font-size="13.5" fill="#f0f8ff" font-weight="700">01 : 120</text>
        <text x="562" y="1132" font-size="8.6" fill="#9fd0ee">Plan as shown \u00b7 use scale bar</text>
        <text x="562" y="1147" font-size="8" fill="#6f9fc0">Peak ${r3FtIn(s.peakHeightFt)} AGL</text>
        <text x="806" y="1090" font-size="8" fill="#6f9fc0" letter-spacing="1.2">SHEET</text>
        <text x="806" y="1110" font-size="13.5" fill="#f0f8ff" font-weight="700">RS-01 \u00b7 1 OF 1</text>
        <text x="806" y="1132" font-size="8.6" fill="#9fd0ee">Tiger Striped 3D Roof Studio</text>
        <text x="806" y="1147" font-size="8" fill="#ffd166">Concept design \u2014 not for construction</text>
      </g>
    </svg>`;
  };
