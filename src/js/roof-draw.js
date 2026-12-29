  // files/js/roof-draw.js
  /* Roof drawings painted on a canvas: a dimensioned roof blueprint and a 3D roof
     drawing, both built from the same measured outline and pitch the takeoff uses.
     They are synchronous JPEG data URLs, so the quote PDF, the work order PDF, the
     auction cards and the quote page can all carry the same pictures. No network. */
  var RD_FONT = "ui-monospace, Menlo, Consolas, monospace";
  var RD_W = 1600;
  var RD_H = 1100;
  var RD_COL = {
    bg0: "#06182a", bg1: "#0a2439", bg2: "#0c2d47",
    kicker: "#7dd3fc", title: "#f3faff", sub: "#9fd0ee", dimText: "#83b6d8",
    value: "#eaf6ff", amber: "#ffd166", eave: "#f4a259", rake: "#b9dcf5",
    ridge: "#ffd166", hip: "#7dd3fc", valley: "#ff8fb1", wall: "#6f95b6",
    chipBg: "rgba(6,24,42,0.92)", chipLine: "rgba(125,211,252,0.5)"
  };
  var rdCache = /* @__PURE__ */ new Map();
  var RD_CACHE_MAX = 24;

  var rdClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  var rdNum = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  var rdPitchDeg = (pitch) => Math.atan((Number(pitch) || 6) / 12) * 180 / Math.PI;
  var rdPitchText = (pitch) => `${rdNum(pitch, 6)}/12`;
  var rdSq = (n) => `${Math.round(Number(n) || 0).toLocaleString("en-CA")} sf`;

  var rdCacheGet = (key) => (rdCache.has(key) ? rdCache.get(key) : null);
  var rdCacheSet = (key, value) => {
    if (!value) return value;
    rdCache.set(key, value);
    while (rdCache.size > RD_CACHE_MAX) {
      const first = rdCache.keys().next().value;
      if (first == null) break;
      rdCache.delete(first);
    }
    return value;
  };
  var rdRoundRect = (ctx, x, y, w, h, r) => {
    const rr = Math.max(0, Math.min(Number(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  };

  var rdWrapLines = (ctx, text, maxW) => {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const out = [];
    let line = "";
    words.forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxW) {
        out.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    if (line) out.push(line);
    return out;
  };

  /* The plan input, whichever shape the caller has: a quote/work-order roofPlan,
     a sat-camera blueprint, or a bare ring with a pitch. */
  var rdPlanInput = (plan = {}) => {
    if (!plan || typeof plan !== "object") return null;
    const rawRing = Array.isArray(plan.ring) && plan.ring.length >= 3
      ? plan.ring
      : Array.isArray(plan.blueprint?.ring) && plan.blueprint.ring.length >= 3
        ? plan.blueprint.ring
        : [];
    const ring = rawRing
      .map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    if (ring.length < 3) return null;
    const pitch = rdClamp(Math.round(rdNum(plan.pitch, 6) * 10) / 10, 2, 24);
    const roofType = String(plan.roofType || "gable").toLowerCase();
    const overhang = rdNum(plan.overhangFt, typeof RP_OVERHANG_FT === "number" ? RP_OVERHANG_FT : 1.5);
    let geo = rpRoofGeometry(ring, { pitch, roofType, overhangFt: overhang });
    if (!geo || !geo.ok || !Array.isArray(geo.points) || geo.points.length < 3) return null;
    /* Draw the exact same 3D roof model as Roof Studio when the model builder is
       loaded: the same planes, hips, valleys, ridges and areas feed both sheets. */
    if (typeof r3ModelFromRing === "function" && typeof r3ModelPlanGeo === "function") {
      try {
        const built = r3ModelFromRing(ring, { pitch, roofType, overhangFt: overhang, name: plan.addressLabel || plan.address || plan.title || "Measured roof" });
        const g3 = built ? r3ModelPlanGeo(built.model, built.design) : null;
        if (g3 && Array.isArray(g3.points) && g3.points.length >= 3) {
          geo = { ...geo, ...g3, ok: true };
        }
      } catch (err) {
        /* keep the outline geometry if the 3D model cannot build */
      }
    }
    const address = String(plan.addressLabel || plan.address || plan.title || "").trim();
    const typeLabel = String(plan.typeLabel || "").trim();
    const origin = rpRingOrigin(ring);
    const garage = [];
    if (Array.isArray(plan.garage?.ring) && plan.garage.ring.length >= 3 && origin) {
      try {
        const gRing = plan.garage.ring
          .map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) }))
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
        if (gRing.length >= 3) {
          const gOrigin = rpRingOrigin(gRing);
          const gPitch = rdClamp(Math.round(rdNum(plan.garage.pitch, pitch) * 10) / 10, 2, 24);
          const gGeo = rpRoofGeometry(gRing, {
            pitch: gPitch,
            roofType: plan.garage.roofType || "gable",
            overhangFt: overhang
          });
          if (gGeo && gGeo.ok && gOrigin && gOrigin.lat === gOrigin.lat && gOrigin.lon === gOrigin.lon) {
            const mLon = 111320 * Math.cos(origin.lat * Math.PI / 180) * RP_FT_PER_M;
            const mLat = 110574 * RP_FT_PER_M;
            garage.push({
              geo: gGeo,
              pitch: gPitch,
              roofType: plan.garage.roofType || "gable",
              shift: {
                x: (gOrigin.lon - origin.lon) * mLon,
                y: (gOrigin.lat - origin.lat) * mLat
              }
            });
          }
        }
      } catch (err) {
        /* a garage that will not draw never stops the house */
      }
    }
    return {
      ring, pitch, roofType, overhang, geo, origin, garage, address, typeLabel,
      estimated: plan.estimated === true,
      sig: [
        ring.map((p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`).join("|"),
        pitch, roofType, overhang.toFixed(2), address, typeLabel,
        plan.estimated === true ? 1 : 0,
        garage.length ? garage.map((g) => `${g.pitch}:${g.roofType}:${g.shift.x.toFixed(2)},${g.shift.y.toFixed(2)}:${g.geo.points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join("|")}`).join(";") : "",
        /* Areas and runs change the numbers printed on the sheets, so they belong in
           the cache key: a billed job must not reuse the estimate's cached drawing. */
        ["roofSqFt", "footprintSqFt", "planSqFt", "squares", "ridgeLF", "hipLF", "valleyLF", "eavesLF", "rakesLF"].map((k) => Number(plan[k]) || 0).join(",")
      ].join("~")
    };
  };

  var rdMakeCanvas = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };

  var rdBackground = (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, RD_COL.bg0);
    g.addColorStop(0.55, RD_COL.bg1);
    g.addColorStop(1, RD_COL.bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    /* faint minor and major grid */
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(125,211,252,0.055)";
    ctx.beginPath();
    for (let x = 24; x < W; x += 24) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
    }
    for (let y = 24; y < H; y += 24) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(125,211,252,0.09)";
    ctx.beginPath();
    for (let x = 120; x < W; x += 120) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
    }
    for (let y = 120; y < H; y += 120) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
    }
    ctx.stroke();
    ctx.restore();
    /* frame */
    ctx.strokeStyle = "rgba(147,197,253,0.42)";
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.strokeStyle = "rgba(147,197,253,0.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(25, 25, W - 50, H - 50);
  };

  var rdHeader = (ctx, W, o = {}) => {
    ctx.save();
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = RD_COL.kicker;
    ctx.font = `600 15px ${RD_FONT}`;
    ctx.fillText(String(o.kicker || "TIGER STRIPED \u00b7 ROOF DRAWING"), 48, 56);
    ctx.fillStyle = RD_COL.title;
    ctx.font = `700 34px ${RD_FONT}`;
    const title = String(o.title || "Measured roof");
    ctx.fillText(title.length > 44 ? `${title.slice(0, 42)}\u2026` : title, 48, 96);
    ctx.fillStyle = RD_COL.sub;
    ctx.font = `500 15px ${RD_FONT}`;
    const sub = String(o.subtitle || "");
    ctx.fillText(sub.length > 92 ? `${sub.slice(0, 90)}\u2026` : sub, 48, 121);
    /* right block */
    ctx.textAlign = "right";
    ctx.fillStyle = RD_COL.title;
    ctx.font = `700 17px ${RD_FONT}`;
    ctx.fillText(String(o.right1 || ""), W - 48, 58);
    ctx.fillStyle = RD_COL.dimText;
    ctx.font = `500 14px ${RD_FONT}`;
    ctx.fillText(String(o.right2 || ""), W - 48, 82);
    ctx.fillStyle = RD_COL.amber;
    ctx.font = `700 14px ${RD_FONT}`;
    ctx.fillText(String(o.right3 || ""), W - 48, 105);
    ctx.restore();
    ctx.strokeStyle = "rgba(147,197,253,0.35)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(40, 138);
    ctx.lineTo(W - 40, 138);
    ctx.stroke();
  };

  var rdFooter = (ctx, W, H, o = {}) => {
    const y = H - 34;
    ctx.save();
    ctx.strokeStyle = "rgba(147,197,253,0.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, y - 22);
    ctx.lineTo(W - 40, y - 22);
    ctx.stroke();
    ctx.textBaseline = "middle";
    ctx.font = `600 13px ${RD_FONT}`;
    ctx.fillStyle = RD_COL.dimText;
    ctx.textAlign = "left";
    ctx.fillText(String(o.left || "TIGER STRIPED \u00b7 ALBERTA"), 48, y);
    ctx.textAlign = "center";
    ctx.fillStyle = RD_COL.value;
    ctx.font = `600 13px ${RD_FONT}`;
    ctx.fillText(String(o.center || ""), W / 2, y);
    ctx.textAlign = "right";
    ctx.fillStyle = o.amber ? RD_COL.amber : RD_COL.dimText;
    ctx.font = `700 13px ${RD_FONT}`;
    ctx.fillText(String(o.right || ""), W - 48, y);
    ctx.restore();
  };

  var rdChip = (ctx, text, x, y, angle, o = {}) => {
    const size = o.size || 15;
    const weight = o.weight || 700;
    const padX = o.padX == null ? 7 : o.padX;
    const padY = o.padY == null ? 5 : o.padY;
    const label = String(text || "");
    if (!label) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.font = `${weight} ${size}px ${RD_FONT}`;
    const w = ctx.measureText(label).width;
    const h = size + padY * 2;
    ctx.fillStyle = o.bg || RD_COL.chipBg;
    rdRoundRect(ctx, -w / 2 - padX, -h / 2, w + padX * 2, h, 5);
    ctx.fill();
    if (o.border !== false) {
      ctx.strokeStyle = o.border || RD_COL.chipLine;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = o.color || RD_COL.value;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 0.5);
    ctx.restore();
  };

  var rdStrokeSeg = (ctx, a, b, color, width, dash) => {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash(dash || []);
    ctx.strokeStyle = "rgba(4,12,20,0.6)";
    ctx.lineWidth = width + 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  };

  var rdStrokePoly = (ctx, pts, color, width, dash, fill) => {
    if (!Array.isArray(pts) || pts.length < 2) return;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.setLineDash(dash || []);
    ctx.strokeStyle = "rgba(4,12,20,0.6)";
    ctx.lineWidth = width + 3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.restore();
  };

  var rdSegmentMatches = (a, b, list, tol = 2.4) => (Array.isArray(list) ? list : []).some(([ra, rb]) => {
    if (!ra || !rb) return false;
    const fwd = Math.hypot(ra.x - a.x, ra.y - a.y) + Math.hypot(rb.x - b.x, rb.y - b.y);
    const rev = Math.hypot(ra.x - b.x, ra.y - b.y) + Math.hypot(rb.x - a.x, rb.y - a.y);
    return Math.min(fwd, rev) < tol;
  });

  /* ---------- normal roof blueprint with dimensions ---------- */
  var roofDrawPlanImage = (plan, opts = {}) => {
    try {
      if (typeof document === "undefined") return null;
      const info = rdPlanInput(plan);
      if (!info) return null;
      const extra = opts && typeof opts === "object" ? JSON.stringify(opts) : "";
      const key = `plan|${info.sig}|${extra}`;
      const cached = rdCacheGet(key);
      if (cached) return cached;
      const W = RD_W, H = RD_H;
      const canvas = rdMakeCanvas(W, H);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const { geo, pitch, roofType, address, typeLabel, garage, estimated } = info;
      rdBackground(ctx, W, H);
      const deg = rdPitchDeg(pitch);
      const roofSqFt = rdNum(plan.roofSqFt, 0) || Number(geo.roofSqFt) || 0;
      const planSqFt = rdNum(plan.planSqFt, 0) || Number(geo.planSqFt) || 0;
      const footprintSqFt = rdNum(plan.footprintSqFt, 0) || (typeof rpAreaFt === "function" ? rpAreaFt(geo.footprint) : 0);
      /* Squares on the drawings are the measured roof only (area divided by 100), so the
         two sheets agree with each other; the waste allowance lives on the order list. */
      const squares = roofSqFt > 0 ? roofSqFt / 100 : rdNum(plan.squares, 0);
      const typeWord = typeLabel || `${roofType.charAt(0).toUpperCase()}${roofType.slice(1)} roof`;
      rdHeader(ctx, W, {
        kicker: "TIGER STRIPED \u00b7 ROOF BLUEPRINT",
        title: address || "Measured roof",
        subtitle: `${typeWord} \u00b7 ${rdPitchText(pitch)} pitch (${deg.toFixed(1)}\u00b0) \u00b7 ${rdSq(roofSqFt)} roof \u00b7 ${squares.toFixed(1)} squares`,
        right1: "ROOF PLAN \u00b7 DIMENSIONED",
        right2: "SHEET R-01 \u00b7 MEASURED FROM SATELLITE",
        right3: estimated ? "ESTIMATED OUTLINE \u00b7 CONFIRM ON SITE" : "DIMENSIONS IN FT-IN"
      });

      /* plan area */
      const area = { x: 44, y: 154, w: 1024, h: H - 154 - 92 };
      ctx.save();
      ctx.fillStyle = "rgba(5,22,38,0.34)";
      rdRoundRect(ctx, area.x, area.y, area.w, area.h, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(147,197,253,0.2)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const housePts = geo.points;
      const houseFoot = geo.footprint || [];
      const garageList = garage.map((g) => ({
        geo: g.geo,
        pitch: g.pitch,
        pts: g.geo.points.map((p) => ({ x: p.x + g.shift.x, y: p.y + g.shift.y })),
        foot: (g.geo.footprint || []).map((p) => ({ x: p.x + g.shift.x, y: p.y + g.shift.y })),
        ridge: (g.geo.ridge || []).map(([a, b]) => [{ x: a.x + g.shift.x, y: a.y + g.shift.y }, { x: b.x + g.shift.x, y: b.y + g.shift.y }]),
        hips: (g.geo.hips || []).map(([a, b]) => [{ x: a.x + g.shift.x, y: a.y + g.shift.y }, { x: b.x + g.shift.x, y: b.y + g.shift.y }]),
        rakes: (g.geo.rakes || []).map(([a, b]) => [{ x: a.x + g.shift.x, y: a.y + g.shift.y }, { x: b.x + g.shift.x, y: b.y + g.shift.y }])
      }));
      const allPts = housePts.slice();
      garageList.forEach((g) => g.pts.forEach((p) => allPts.push(p)));
      const minX = Math.min(...allPts.map((p) => p.x));
      const maxX = Math.max(...allPts.map((p) => p.x));
      const minY = Math.min(...allPts.map((p) => p.y));
      const maxY = Math.max(...allPts.map((p) => p.y));
      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);
      const pad = 92;
      const scale = Math.min((area.w - pad * 2) / spanX, (area.h - pad * 2 - 24) / spanY);
      const cxFt = (minX + maxX) / 2;
      const cyFt = (minY + maxY) / 2;
      const cxPx = area.x + area.w / 2;
      const cyPx = area.y + area.h / 2 - 12;
      const to = (p) => ({ x: cxPx + (p.x - cxFt) * scale, y: cyPx - (p.y - cyFt) * scale });
      const polyPx = (pts) => pts.map(to);

      /* footprint below roof */
      if (houseFoot.length >= 3) {
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = "rgba(111,149,182,0.75)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        polyPx(houseFoot).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      garageList.forEach((g) => {
        if (g.foot.length >= 3) {
          ctx.save();
          ctx.setLineDash([7, 5]);
          ctx.strokeStyle = "rgba(111,149,182,0.7)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          polyPx(g.foot).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      });
      /* a light roof fill so the plan reads as a solid shape */
      ctx.save();
      ctx.beginPath();
      polyPx(housePts).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = "rgba(96,176,232,0.10)";
      ctx.fill();
      ctx.restore();

      /* roof lines */
      (geo.valleys || []).forEach(([a, b]) => rdStrokeSeg(ctx, to(a), to(b), RD_COL.valley, 2.6, [9, 6]));
      (geo.hips || []).forEach(([a, b]) => rdStrokeSeg(ctx, to(a), to(b), RD_COL.hip, 3.2));
      (geo.rakes || []).forEach(([a, b]) => rdStrokeSeg(ctx, to(a), to(b), RD_COL.rake, 2.6));
      (geo.ridge || []).forEach(([a, b]) => rdStrokeSeg(ctx, to(a), to(b), RD_COL.ridge, 4.6));
      rdStrokePoly(ctx, polyPx(housePts).concat([polyPx(housePts)[0]]), RD_COL.eave, 3.6);
      garageList.forEach((g) => {
        g.hips.forEach(([a, b]) => rdStrokeSeg(ctx, to(a), to(b), RD_COL.hip, 2.6));
        g.rakes.forEach(([a, b]) => rdStrokeSeg(ctx, to(a), to(b), RD_COL.rake, 2.2));
        g.ridge.forEach(([a, b]) => rdStrokeSeg(ctx, to(a), to(b), RD_COL.ridge, 3.6));
        rdStrokePoly(ctx, polyPx(g.pts).concat([polyPx(g.pts)[0]]), RD_COL.eave, 3);
      });

      /* side dimensions on every eave and rake of the merged outline */
      const merged = rpMergeCollinear(housePts);
      merged.forEach((p, i) => {
        const q = merged[(i + 1) % merged.length];
        const a = to(p);
        const b = to(q);
        if (Math.hypot(b.x - a.x, b.y - a.y) < 46) return;
        const ft = Math.hypot(q.x - p.x, q.y - p.y);
        if (ft < 8) return;
        const rake = rdSegmentMatches(p, q, geo.rakes, 2.6);
        let angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        if (angle > 90 || angle < -90) angle += 180;
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        /* Offset away from the roof along the edge's own outward normal, so a
           dimension in a concave corner lands outside the roof, not on it. */
        const faceSign = typeof rpSignedArea === "function" && rpSignedArea(housePts) < 0 ? -1 : 1;
        const nx = (q.y - p.y) * faceSign;
        const ny = (q.x - p.x) * faceSign;
        const nl = Math.hypot(nx, ny) || 1;
        const off = 20;
        const px = mid.x + (nx / nl) * off;
        const py = mid.y + (ny / nl) * off;
        rdChip(ctx, `${rpFtIn(ft)} ${rake ? "RAKE" : "EAVE"}`, px, py, angle * Math.PI / 180, {
          size: 14, weight: 700, color: rake ? "#cfeaff" : "#ffe2c4",
          border: rake ? "rgba(185,220,245,0.55)" : "rgba(244,162,89,0.6)"
        });
      });
      garageList.forEach((g) => {
        if (!g.pts.length) return;
        const gc = g.pts.reduce((s, p) => ({ x: s.x + p.x / g.pts.length, y: s.y + p.y / g.pts.length }), { x: 0, y: 0 });
        const c = to(gc);
        /* Label each outside garage edge, skipping a shared edge that falls inside
           the house roof so the two dimension sets do not print on top of each other. */
        rpMergeCollinear(g.pts).forEach((p, i, list) => {
          const q = list[(i + 1) % list.length];
          const midFt = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
          if (typeof rpPointInside === "function" && rpPointInside(midFt, housePts)) return;
          const a = to(p);
          const b = to(q);
          if (Math.hypot(b.x - a.x, b.y - a.y) < 46) return;
          const ft = Math.hypot(q.x - p.x, q.y - p.y);
          if (ft < 8) return;
          const rake = rdSegmentMatches(p, q, g.rakes, 2.6);
          let angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
          if (angle > 90 || angle < -90) angle += 180;
          const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
          const gSign = typeof rpSignedArea === "function" && rpSignedArea(g.pts) < 0 ? -1 : 1;
          const nx = (q.y - p.y) * gSign;
          const ny = (q.x - p.x) * gSign;
          const nl = Math.hypot(nx, ny) || 1;
          const off = 20;
          const px = mid.x + (nx / nl) * off;
          const py = mid.y + (ny / nl) * off;
          rdChip(ctx, `${rpFtIn(ft)} ${rake ? "RAKE" : "EAVE"}`, px, py, angle * Math.PI / 180, {
            size: 14, weight: 700, color: rake ? "#cfeaff" : "#ffe2c4",
            border: rake ? "rgba(185,220,245,0.55)" : "rgba(244,162,89,0.6)"
          });
        });
        rdChip(ctx, "GARAGE", c.x, c.y, 0, { size: 13, weight: 700, color: "#cfeaff", border: "rgba(125,211,252,0.5)" });
      });

      /* ridge length label */
      /* Put the pitch chip on a real roof face instead of the bounding-box centre,
         which can fall in a concave corner or between the house and the garage. */
      const houseCentreFt = (() => {
        let best = null;
        let bestArea = 0;
        (geo.faces || []).forEach((f) => {
          const poly = Array.isArray(f.poly) ? f.poly : [];
          if (poly.length < 3) return;
          const area = typeof rpAreaFt === "function" ? rpAreaFt(poly) : 0;
          if (area > bestArea) {
            bestArea = area;
            best = poly;
          }
        });
        if (best) {
          return best.reduce((sum, p) => ({ x: sum.x + p.x / best.length, y: sum.y + p.y / best.length }), { x: 0, y: 0 });
        }
        const bx = housePts.reduce((sum, p) => sum + p.x / housePts.length, 0);
        const by = housePts.reduce((sum, p) => sum + p.y / housePts.length, 0);
        return { x: bx, y: by };
      })();
      const roofCentrePx = to(houseCentreFt);
      (geo.ridge || []).forEach(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 8) return;
        const pa = to(a);
        const pb = to(b);
        let mx = (pa.x + pb.x) / 2;
        let my = (pa.y + pb.y) / 2;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dl = Math.hypot(dx, dy) || 1;
        /* push the label to one side of the ridge, away from the plan centre line */
        const perp = { x: -dy / dl, y: dx / dl };
        mx += perp.x * 30 * (mx >= cxPx ? 1 : -1);
        my += perp.y * 30 * (mx >= cxPx ? 1 : -1);
        /* keep the ridge chip clear of the centre pitch chip */
        if (Math.abs(mx - roofCentrePx.x) < 120 && Math.abs(my - roofCentrePx.y) < 46) return;
        rdChip(ctx, `RIDGE ${rpFtIn(len)}`, mx, my, 0, {
          size: 14, weight: 700, color: "#ffe9b8", border: "rgba(255,209,102,0.65)"
        });
      });

      /* overall width dimension below the plan */
      const boxW = { minX, maxX, minY, maxY };
      const leftPx = to({ x: boxW.minX, y: boxW.minY }).x;
      const rightPx = to({ x: boxW.maxX, y: boxW.minY }).x;
      const bottomPx = to({ x: boxW.minX, y: boxW.minY }).y;
      const dimY = Math.min(area.y + area.h - 30, bottomPx + 52);
      const dimColor = "rgba(143,194,230,0.9)";
      ctx.save();
      ctx.strokeStyle = dimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(leftPx, bottomPx + 12);
      ctx.lineTo(leftPx, dimY + 10);
      ctx.moveTo(rightPx, bottomPx + 12);
      ctx.lineTo(rightPx, dimY + 10);
      ctx.moveTo(leftPx, dimY);
      ctx.lineTo(rightPx, dimY);
      ctx.stroke();
      /* arrow heads */
      const arrow = (x, dir) => {
        ctx.beginPath();
        ctx.moveTo(x, dimY);
        ctx.lineTo(x + dir * 12, dimY - 5);
        ctx.lineTo(x + dir * 12, dimY + 5);
        ctx.closePath();
        ctx.fillStyle = dimColor;
        ctx.fill();
      };
      arrow(leftPx, 1);
      arrow(rightPx, -1);
      ctx.restore();
      rdChip(ctx, `OVERALL ${rpFtIn(boxW.maxX - boxW.minX)}`, (leftPx + rightPx) / 2, dimY, 0, {
        size: 15, weight: 700, color: "#eaf6ff", border: "rgba(143,194,230,0.75)"
      });

      /* overall depth dimension left of the plan */
      const topPx = to({ x: boxW.minX, y: boxW.maxY }).y;
      const dimX = Math.max(area.x + 28, Math.min(leftPx, rightPx) - 48);
      ctx.save();
      ctx.strokeStyle = dimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.min(leftPx, rightPx) - 12, topPx);
      ctx.lineTo(dimX - 10, topPx);
      ctx.moveTo(Math.min(leftPx, rightPx) - 12, bottomPx);
      ctx.lineTo(dimX - 10, bottomPx);
      ctx.moveTo(dimX, topPx);
      ctx.lineTo(dimX, bottomPx);
      ctx.stroke();
      ctx.restore();
      rdChip(ctx, `OVERALL ${rpFtIn(boxW.maxY - boxW.minY)}`, dimX, (topPx + bottomPx) / 2, -Math.PI / 2, {
        size: 15, weight: 700, color: "#eaf6ff", border: "rgba(143,194,230,0.75)"
      });

      /* pitch label at the centre of the roof */
      const pitchChipY = rdClamp(roofCentrePx.y - 4, area.y + 40, area.y + area.h - 60);
      rdChip(ctx, `PITCH ${rdPitchText(pitch)} \u00b7 ${deg.toFixed(1)}\u00b0`, roofCentrePx.x, pitchChipY, 0, {
        size: 18, weight: 700, color: "#ffd166", border: "rgba(255,209,102,0.7)", padX: 10, padY: 6
      });

      /* north arrow in the plan area, top right */
      const nx = area.x + area.w - 54;
      const ny = area.y + 52;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.fillStyle = "rgba(6,24,42,0.6)";
      ctx.strokeStyle = "rgba(125,211,252,0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e8f6ff";
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(6.4, 5.5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-6.4, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#9fd0ee";
      ctx.font = `700 13px ${RD_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("N", 0, 15);
      ctx.restore();

      /* scale bar bottom left of the plan area */
      const niceList = [5, 10, 20, 40, 80, 100];
      let nice = niceList[0];
      niceList.forEach((n) => {
        if (n * scale >= 70 && n * scale <= 190) nice = n;
      });
      if (nice * scale < 40) nice = niceList[niceList.length - 1];
      const barLen = nice * scale;
      const bx = area.x + 28;
      const by = area.y + area.h - 30;
      ctx.save();
      ctx.fillStyle = "rgba(216,239,255,0.92)";
      ctx.fillRect(bx, by, barLen / 2, 6);
      ctx.strokeStyle = "rgba(216,239,255,0.92)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, barLen, 6);
      ctx.font = `600 12px ${RD_FONT}`;
      ctx.fillStyle = "#9fd0ee";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("0", bx, by + 10);
      ctx.textAlign = "center";
      ctx.fillText(String(nice / 2), bx + barLen / 2, by + 10);
      ctx.fillText(`${nice} ft`, bx + barLen, by + 10);
      ctx.restore();
      ctx.restore();

      /* right takeoff panel */
      const px0 = 1088;
      const pw = W - px0 - 44;
      const panelTop = 154;
      ctx.save();
      ctx.fillStyle = "rgba(5,22,38,0.42)";
      rdRoundRect(ctx, px0, panelTop, pw, 470, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(147,197,253,0.22)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillStyle = RD_COL.kicker;
      ctx.font = `700 16px ${RD_FONT}`;
      ctx.fillText("TAKEOFF", px0 + 22, panelTop + 36);
      ctx.fillStyle = "#6f9fc0";
      ctx.font = `500 12px ${RD_FONT}`;
      ctx.fillText("FROM THE MEASURED OUTLINE", px0 + 22, panelTop + 55);
      const runVal = (key, fb) => {
        const v = rdNum(plan[key], 0);
        return v > 0 ? Math.round(v) : Math.round(Number(fb) || 0);
      };
      const rows = [
        ["FOOTPRINT", rdSq(footprintSqFt)],
        ["ROOF AREA", rdSq(roofSqFt)],
        ["SQUARES", `${(Math.round(squares * 10) / 10).toFixed(1)} sq`],
        ["PITCH", `${rdPitchText(pitch)} \u00b7 ${deg.toFixed(1)}\u00b0`],
        ["RIDGE", `${runVal("ridgeLF", geo.runs?.ridgeLF)} LF`],
        ["HIPS", `${runVal("hipLF", geo.runs?.hipLF)} LF`],
        ["VALLEYS", `${runVal("valleyLF", geo.runs?.valleyLF)} LF`],
        ["EAVES", `${runVal("eavesLF", geo.runs?.eavesLF)} LF`],
        ["RAKES", `${runVal("rakesLF", geo.runs?.rakesLF)} LF`]
      ];
      rows.forEach((row, i) => {
        const yy = panelTop + 92 + i * 39;
        ctx.textAlign = "left";
        ctx.fillStyle = RD_COL.dimText;
        ctx.font = `500 13px ${RD_FONT}`;
        ctx.fillText(row[0], px0 + 22, yy);
        ctx.textAlign = "right";
        ctx.fillStyle = RD_COL.value;
        ctx.font = `700 17px ${RD_FONT}`;
        ctx.fillText(row[1], px0 + pw - 22, yy);
        ctx.strokeStyle = "rgba(125,211,252,0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px0 + 22, yy + 12);
        ctx.lineTo(px0 + pw - 22, yy + 12);
        ctx.stroke();
      });
      ctx.restore();

      /* legend panel */
      ctx.save();
      const legTop = panelTop + 486;
      ctx.fillStyle = "rgba(5,22,38,0.42)";
      rdRoundRect(ctx, px0, legTop, pw, 214, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(147,197,253,0.22)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = RD_COL.kicker;
      ctx.font = `700 16px ${RD_FONT}`;
      ctx.textAlign = "left";
      ctx.fillText("LEGEND", px0 + 22, legTop + 34);
      const legend = [
        ["Ridge line (cap)", RD_COL.ridge, 4, []],
        ["Hip line (cap)", RD_COL.hip, 3, []],
        ["Valley (flashing)", RD_COL.valley, 2.6, [8, 5]],
        ["Eave / drip edge", RD_COL.eave, 3, []],
        ["Rake / gable end", RD_COL.rake, 2.4, []],
        ["Footprint below roof", RD_COL.wall, 1.4, [6, 4]]
      ];
      legend.forEach((row, i) => {
        const yy = legTop + 64 + i * 24;
        ctx.strokeStyle = row[1];
        ctx.lineWidth = row[2];
        ctx.setLineDash(row[3]);
        ctx.beginPath();
        ctx.moveTo(px0 + 24, yy);
        ctx.lineTo(px0 + 64, yy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#b9dcf5";
        ctx.font = `500 13px ${RD_FONT}`;
        ctx.textAlign = "left";
        ctx.fillText(row[0], px0 + 76, yy + 4);
      });
      ctx.restore();

      /* note panel */
      ctx.save();
      const noteTop = legTop + 230;
      const noteH = H - 92 - noteTop;
      ctx.fillStyle = "rgba(5,22,38,0.34)";
      rdRoundRect(ctx, px0, noteTop, pw, Math.max(70, noteH), 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(147,197,253,0.16)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = RD_COL.dimText;
      ctx.font = `500 12.5px ${RD_FONT}`;
      ctx.textAlign = "left";
      const note = "Drawn from the measured outline. Dimensions are in feet and inches. Confirm on site before ordering. Areas come from the same geometry as the takeoff.";
      rdWrapLines(ctx, note, pw - 44).slice(0, 7).forEach((line, i) => {
        ctx.fillText(line, px0 + 22, noteTop + 30 + i * 19);
      });
      ctx.restore();

      rdFooter(ctx, W, H, {
        left: "TIGER STRIPED \u00b7 ALBERTA",
        center: `ROOF PLAN \u00b7 ${rdPitchText(pitch)} PITCH \u00b7 ${rdSq(roofSqFt)} \u00b7 ${squares.toFixed(1)} SQUARES`,
        right: estimated ? "ESTIMATED OUTLINE" : "DIMENSIONS IN FT-IN",
        amber: estimated
      });
      const result = { data: canvas.toDataURL("image/jpeg", 0.86), width: W, height: H };
      return rdCacheSet(key, result);
    } catch (err) {
      return null;
    }
  };

  /* ---------- roof height field for the 3D view ---------- */
  var rdHeightField = (geo, pitch) => {
    if (geo && typeof geo.heightAt === "function") return geo.heightAt;
    const slope = rdClamp(rdNum(pitch, 6), 2, 24) / 12;
    const pts = Array.isArray(geo.points) ? geo.points : [];
    const n = pts.length;
    const rakes = Array.isArray(geo.rakes) ? geo.rakes : [];
    /* A gable is two straight planes meeting at the ridge line, so the surface is
       built from the ridge itself. This keeps the ridge dead straight on an L-shaped
       or cut-up outline instead of rounding it off in the corners. */
    if (geo.kind === "gable" && Array.isArray(geo.ridge) && geo.ridge.length) {
      let main = null;
      geo.ridge.forEach(([a, b]) => {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (!main || len > main.len) main = { a, b, len };
      });
      if (main && main.len > 1) {
        const rl = main.len || 1;
        const nx = -(main.b.y - main.a.y) / rl;
        const ny = (main.b.x - main.a.x) / rl;
        const lineC = nx * main.a.x + ny * main.a.y;
        let halfSpan = 0;
        pts.forEach((p) => {
          const d = Math.abs(nx * p.x + ny * p.y - lineC);
          if (d > halfSpan) halfSpan = d;
        });
        const ridgeH = Math.max(0.5, halfSpan) * slope;
        return (x, y) => {
          const d = Math.abs(nx * x + ny * y - lineC);
          return Math.max(0, ridgeH - d * slope);
        };
      }
    }
    const edges = [];
    for (let i = 0; i < n; i += 1) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 0.5) continue;
      if (rdSegmentMatches(a, b, rakes, 2.4)) continue;
      edges.push({ a, b, len, ex: (b.x - a.x) / len, ey: (b.y - a.y) / len });
    }
    if (!edges.length) {
      for (let i = 0; i < n; i += 1) {
        const a = pts[i];
        const b = pts[(i + 1) % n];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 0.5) continue;
        edges.push({ a, b, len, ex: (b.x - a.x) / len, ey: (b.y - a.y) / len });
      }
    }
    /* Distance to the nearest rising eave segment, measured to the segment itself so
       the surface stays continuous over L-shapes and complex outlines. A gable end
       then rises from its two corners to the ridge end, and a hip roof still falls
       away evenly from every eave. */
    return (x, y) => {
      let best = Infinity;
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        const dx = e.b.x - e.a.x;
        const dy = e.b.y - e.a.y;
        const l2 = dx * dx + dy * dy;
        let t = l2 > 0 ? ((x - e.a.x) * dx + (y - e.a.y) * dy) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const d = Math.hypot(x - (e.a.x + dx * t), y - (e.a.y + dy * t));
        if (d < best) best = d;
      }
      if (!Number.isFinite(best)) best = 0;
      return best * slope;
    };
  };

  /* ---------- 3D roof drawing (axonometric from the measured outline) ---------- */
  var roofDraw3dImage = (plan, opts = {}) => {
    try {
      if (typeof document === "undefined") return null;
      const info = rdPlanInput(plan);
      if (!info) return null;
      const extra = opts && typeof opts === "object" ? JSON.stringify(opts) : "";
      const key = `3d|${info.sig}|${extra}`;
      const cached = rdCacheGet(key);
      if (cached) return cached;
      const W = RD_W, H = RD_H;
      const canvas = rdMakeCanvas(W, H);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      const { geo, pitch, roofType, address, typeLabel, garage, estimated } = info;
      rdBackground(ctx, W, H);
      const deg = rdPitchDeg(pitch);
      const roofSqFt = rdNum(plan.roofSqFt, 0) || Number(geo.roofSqFt) || 0;
      /* Squares on the drawings are the measured roof only (area divided by 100), so the
         two sheets agree with each other; the waste allowance lives on the order list. */
      const squares = roofSqFt > 0 ? roofSqFt / 100 : rdNum(plan.squares, 0);
      const footprintSqFt = rdNum(plan.footprintSqFt, 0) || (typeof rpAreaFt === "function" ? rpAreaFt(geo.footprint) : 0);
      const typeWord = typeLabel || `${roofType.charAt(0).toUpperCase()}${roofType.slice(1)} roof`;
      rdHeader(ctx, W, {
        kicker: "TIGER STRIPED \u00b7 3D ROOF DRAWING",
        title: address || "Measured roof",
        subtitle: `3D view \u00b7 ${typeWord} \u00b7 ${rdPitchText(pitch)} pitch (${deg.toFixed(1)}\u00b0) \u00b7 ${rdSq(roofSqFt)} roof`,
        right1: "3D VIEW \u00b7 NOT TO SCALE",
        right2: "SHEET 3D-01 \u00b7 FROM THE MEASURED OUTLINE",
        right3: estimated ? "ESTIMATED OUTLINE \u00b7 CONFIRM ON SITE" : "ILLUSTRATIVE 3D"
      });

      const wallH = rdClamp(rdNum(opts.wallHeight, 9), 6, 20);
      const shiftSeg = (list, sh) => (Array.isArray(list) ? list : []).map(([a, b]) => [
        { x: a.x + sh.x, y: a.y + sh.y },
        { x: b.x + sh.x, y: b.y + sh.y }
      ]);
      const makeSurface = (sg, sh, sp, main) => {
        if (!sg || !Array.isArray(sg.points) || sg.points.length < 3) return null;
        const local = typeof sg.heightAt === "function" ? sg.heightAt : rdHeightField(sg, sp);
        const field = (x, y) => {
          try {
            const h = local(x - sh.x, y - sh.y);
            return Number.isFinite(h) ? Math.max(0, h) : 0;
          } catch (err) {
            return 0;
          }
        };
        const moved = (pts) => (Array.isArray(pts) ? pts : []).map((p) => ({ x: p.x + sh.x, y: p.y + sh.y }));
        return {
          geo: sg, pitch: sp, shift: sh, main: !!main, field,
          points: moved(sg.points),
          footprint: moved(Array.isArray(sg.footprint) && sg.footprint.length >= 3 ? sg.footprint : sg.points),
          ridge: shiftSeg(sg.ridge, sh),
          hips: shiftSeg(sg.hips, sh),
          valleys: shiftSeg(sg.valleys, sh),
          rakes: shiftSeg(sg.rakes, sh),
          faces: (Array.isArray(sg.faces) ? sg.faces : []).map((f) => ({
            poly: moved(f.poly),
            z: Array.isArray(f.z) ? f.z : [],
            plane: f.plane || null
          }))
        };
      };
      const surfaces = [
        makeSurface(geo, { x: 0, y: 0 }, pitch, true),
        ...(Array.isArray(garage) ? garage : []).map((g) => makeSurface(g.geo, g.shift, g.pitch, false))
      ].filter(Boolean);
      const main = surfaces[0];
      if (!main) return null;

      /* every eave point of the house and any garage sets the plan bounds */
      const pts = surfaces.flatMap((s) => s.points);
      const minX = Math.min(...pts.map((p) => p.x));
      const maxX = Math.max(...pts.map((p) => p.x));
      const minY = Math.min(...pts.map((p) => p.y));
      const maxY = Math.max(...pts.map((p) => p.y));
      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);
      const N = 56;
      const cw = spanX / N;
      const ch = spanY / N;
      let hmax = 0;
      let peakAt = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
      surfaces.forEach((s) => {
        s.faces.forEach((f) => {
          (f.poly || []).forEach((p, k) => {
            const h = Number.isFinite(Number(f.z[k])) ? Number(f.z[k]) : s.field(p.x, p.y);
            if (h > hmax) {
              hmax = h;
              peakAt = { x: p.x, y: p.y };
            }
          });
        });
      });
      if (!(hmax > 0.2)) {
        const hpts = main.points;
        const hMinX = Math.min(...hpts.map((p) => p.x));
        const hMaxX = Math.max(...hpts.map((p) => p.x));
        const hMinY = Math.min(...hpts.map((p) => p.y));
        const hMaxY = Math.max(...hpts.map((p) => p.y));
        const hCw = (hMaxX - hMinX) / N;
        const hCh = (hMaxY - hMinY) / N;
        for (let i = 0; i < N; i += 1) {
          for (let j = 0; j < N; j += 1) {
            const x0 = hMinX + i * hCw;
            const y0 = hMinY + j * hCh;
            if (!rpPointInside({ x: x0 + hCw / 2, y: y0 + hCh / 2 }, main.points)) continue;
            const corners = [
              { x: x0, y: y0 }, { x: x0 + hCw, y: y0 },
              { x: x0 + hCw, y: y0 + hCh }, { x: x0, y: y0 + hCh }
            ];
            for (let k = 0; k < corners.length; k += 1) {
              const h = main.field(corners[k].x, corners[k].y);
              if (h > hmax) {
                hmax = h;
                peakAt = corners[k];
              }
            }
          }
        }
      }
      if (!(hmax > 0.2)) hmax = Math.max(1.5, (Math.min(spanX, spanY) / 2) * (pitch / 12));

      /* projection */
      const theta = (rdNum(opts.azimuth, 35)) * Math.PI / 180;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const rawX = (x, y) => x * ct + y * st;
      const rawD = (x, y) => x * st - y * ct;
      const rawY = (x, y, z) => rawD(x, y) * 0.46 - z * 0.82;

      /* bounds so the whole house fits the content area */
      let bMinX = Infinity, bMaxX = -Infinity, bMinY = Infinity, bMaxY = -Infinity;
      const noteRaw = (x, y, z) => {
        const rx = rawX(x, y);
        const ry = rawY(x, y, z);
        if (rx < bMinX) bMinX = rx;
        if (rx > bMaxX) bMaxX = rx;
        if (ry < bMinY) bMinY = ry;
        if (ry > bMaxY) bMaxY = ry;
      };
      surfaces.forEach((s) => {
        s.points.forEach((p) => {
          noteRaw(p.x, p.y, 0);
          noteRaw(p.x, p.y, hmax);
        });
        s.footprint.forEach((p) => {
          noteRaw(p.x, p.y, -wallH);
          noteRaw(p.x, p.y, 0);
        });
        s.faces.forEach((f) => {
          (f.poly || []).forEach((p, k) => {
            const h = Number.isFinite(Number(f.z[k])) ? Number(f.z[k]) : s.field(p.x, p.y);
            noteRaw(p.x, p.y, h);
          });
        });
      });
      noteRaw(peakAt.x, peakAt.y, hmax);
      const content = { x: 90, y: 165, w: W - 180, h: H - 165 - 112 };
      const scale = Math.min(content.w / Math.max(1, bMaxX - bMinX), content.h / Math.max(1, bMaxY - bMinY));
      const ox = content.x + content.w / 2 - ((bMinX + bMaxX) / 2) * scale;
      const oy = content.y + content.h / 2 - ((bMinY + bMaxY) / 2) * scale;
      const proj = (x, y, z) => {
        const rx = rawX(x, y);
        const ry = rawY(x, y, z);
        return { x: ox + rx * scale, y: oy + ry * scale, depth: rawD(x, y) };
      };

      /* soft ground shadow under each roof outline */
      ctx.save();
      surfaces.forEach((s) => {
        ctx.beginPath();
        s.footprint.forEach((p, i) => {
          const q = proj(p.x, p.y, -wallH);
          if (i === 0) ctx.moveTo(q.x + 10, q.y + 8);
          else ctx.lineTo(q.x + 10, q.y + 8);
        });
        ctx.closePath();
        ctx.fillStyle = "rgba(0,8,16,0.42)";
        ctx.fill();
      });
      ctx.restore();

      /* walls: footprint extruded down to the ground */
      const camDir = { x: st, y: -ct };
      const light2 = (() => {
        const lx = -0.55, ly = -0.62;
        const ll = Math.hypot(lx, ly) || 1;
        return { x: lx / ll, y: ly / ll };
      })();
      const walls = [];
      surfaces.forEach((s) => {
        for (let i = 0; i < s.footprint.length; i += 1) {
          const a = s.footprint[i];
          const b = s.footprint[(i + 1) % s.footprint.length];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy);
          if (len < 0.5) continue;
          /* CCW footprint: outward normal is (dy, -dx) */
          const nx = dy / len;
          const ny = -dx / len;
          if (nx * camDir.x + ny * camDir.y <= 0.02) continue;
          /* Raise the wall tops to the roof underside at the wall line. A gable end
             is then closed up to the rake instead of leaving a gap under the roof. */
          const topA = s.field(a.x, a.y);
          const topB = s.field(b.x, b.y);
          const p0 = proj(a.x, a.y, topA);
          const p1 = proj(b.x, b.y, topB);
          const p2 = proj(b.x, b.y, -wallH);
          const p3 = proj(a.x, a.y, -wallH);
          const lit = 0.5 + 0.5 * Math.max(0, nx * light2.x + ny * light2.y);
          const tone = Math.round(26 + 30 * lit);
          walls.push({
            pts: [p0, p1, p2, p3],
            depth: (p0.depth + p1.depth) / 2,
            fill: `rgb(${Math.round(tone * 0.72)},${Math.round(tone * 1.28)},${Math.round(tone * 1.72)})`
          });
        }
      });
      walls.sort((a, b) => a.depth - b.depth);
      walls.forEach((w) => {
        ctx.save();
        ctx.beginPath();
        w.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = w.fill;
        ctx.fill();
        ctx.strokeStyle = "rgba(120,170,205,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      });

      /* roof surface: exact planar faces solved from the eaves. Every roof plane is
         one flat shade, so creases stay straight along hips, ridges and valleys and
         true diagonals never round off into a sampled grid. */
      const light3 = (() => {
        const lx = -0.45, ly = -0.5, lz = 0.74;
        const ll = Math.hypot(lx, ly, lz) || 1;
        return { x: lx / ll, y: ly / ll, z: lz / ll };
      })();
      const faces = [];
      surfaces.forEach((s) => {
        if (s.faces.length) {
          s.faces.forEach((f) => {
            const poly = Array.isArray(f.poly) ? f.poly : [];
            if (poly.length < 3) return;
            let gx = 0;
            let gy = 0;
            if (f.plane && Number.isFinite(f.plane.A) && Number.isFinite(f.plane.B)) {
              gx = f.plane.A;
              gy = f.plane.B;
            } else {
              const p0 = poly[0];
              const h0 = Number.isFinite(Number(f.z[0])) ? Number(f.z[0]) : s.field(p0.x, p0.y);
              let best = null;
              for (let k = 1; k < poly.length - 1 && !best; k += 1) {
                const a = poly[k];
                const b = poly[k + 1];
                const ha = Number.isFinite(Number(f.z[k])) ? Number(f.z[k]) : s.field(a.x, a.y);
                const hb = Number.isFinite(Number(f.z[k + 1])) ? Number(f.z[k + 1]) : s.field(b.x, b.y);
                const ax = a.x - p0.x, ay = a.y - p0.y;
                const bx = b.x - p0.x, by = b.y - p0.y;
                const det = ax * by - ay * bx;
                if (Math.abs(det) < 1e-6) continue;
                const dzx = ha - h0;
                const dzy = hb - h0;
                gx = (dzx * by - dzy * ay) / det;
                gy = (dzy * ax - dzx * bx) / det;
                best = true;
              }
            }
            const nl = Math.hypot(gx, gy, 1) || 1;
            const lit = Math.max(0, (-gx * light3.x - gy * light3.y + light3.z) / nl);
            const bright = 0.30 + 0.70 * Math.pow(lit, 1.15);
            const fill = `rgb(${Math.round(26 + 104 * bright)},${Math.round(72 + 116 * bright)},${Math.round(114 + 112 * bright)})`;
            const p3 = poly.map((p, k) => proj(p.x, p.y, Number.isFinite(Number(f.z[k])) ? Number(f.z[k]) : s.field(p.x, p.y)));
            faces.push({
              pts: p3,
              depth: p3.reduce((sum, p) => sum + p.depth, 0) / p3.length,
              fill
            });
          });
          return;
        }
        const sx = s.points.map((p) => p.x);
        const sy = s.points.map((p) => p.y);
        const sMinX = Math.min(...sx), sMaxX = Math.max(...sx);
        const sMinY = Math.min(...sy), sMaxY = Math.max(...sy);
        const step = 28;
        const gx0 = Math.max(0.1, (sMaxX - sMinX) / step);
        const gy0 = Math.max(0.1, (sMaxY - sMinY) / step);
        for (let i = 0; i < step; i += 1) {
          for (let j = 0; j < step; j += 1) {
            const x0 = sMinX + i * gx0;
            const y0 = sMinY + j * gy0;
            if (!rpPointInside({ x: x0 + gx0 / 2, y: y0 + gy0 / 2 }, s.points)) continue;
            const x1 = x0 + gx0, y1 = y0 + gy0;
            const z00 = s.field(x0, y0), z10 = s.field(x1, y0), z11 = s.field(x1, y1), z01 = s.field(x0, y1);
            if (z00 + z10 + z11 + z01 < 0.05) continue;
            const q00 = proj(x0, y0, z00), q10 = proj(x1, y0, z10), q11 = proj(x1, y1, z11), q01 = proj(x0, y1, z01);
            const gx = (z10 - z00) / gx0;
            const gy = (z01 - z00) / gy0;
            const nl = Math.hypot(gx, gy, 1) || 1;
            const lit = Math.max(0, (-gx * light3.x - gy * light3.y + light3.z) / nl);
            const bright = 0.42 + 0.58 * lit;
            faces.push({
              pts: [q00, q10, q11, q01],
              depth: (q00.depth + q10.depth + q11.depth + q01.depth) / 4,
              fill: `rgb(${Math.round(46 + 84 * bright)},${Math.round(102 + 92 * bright)},${Math.round(148 + 84 * bright)})`
            });
          }
        }
      });
      faces.sort((a, b) => a.depth - b.depth);
      faces.forEach((f) => {
        ctx.beginPath();
        f.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath();
        ctx.fillStyle = f.fill;
        ctx.fill();
        /* a hairline in the same colour seals the seams between face pieces */
        ctx.strokeStyle = f.fill;
        ctx.lineWidth = 1.1;
        ctx.lineJoin = "round";
        ctx.stroke();
      });

      /* roof lines lifted onto the 3D surface */
      surfaces.forEach((s) => {
        const lift = (p) => proj(p.x, p.y, s.field(p.x, p.y));
        const lineOf = (a, b, color, width, dash) => rdStrokeSeg(ctx, lift(a), lift(b), color, width, dash);
        (s.valleys || []).forEach(([a, b]) => lineOf(a, b, RD_COL.valley, 3, [10, 6]));
        /* Hips sit on blue roof slopes, so use a bright near-white cyan and a
           heavier line than on the dark plan sheet. They must not blend in. */
        (s.hips || []).forEach(([a, b]) => lineOf(a, b, "#c8f6ff", 5));
        (s.ridge || []).forEach(([a, b]) => lineOf(a, b, RD_COL.ridge, 5));
        (s.rakes || []).forEach(([a, b]) => lineOf(a, b, RD_COL.rake, 2.6));
        const eavePx = s.points.map(lift);
        rdStrokePoly(ctx, eavePx.concat([eavePx[0]]), RD_COL.eave, 3.6);
      });

      /* pitch label on the main roof surface, using the largest face so a concave
         outline or a wing never pulls the label off the roof */
      const centroidOf = (s) => s.points.reduce((acc, p) => ({ x: acc.x + p.x / s.points.length, y: acc.y + p.y / s.points.length }), { x: 0, y: 0 });
      const centreOf = (s) => {
        let best = null;
        let bestArea = 0;
        (s.faces || []).forEach((f) => {
          if (!f.poly || f.poly.length < 3) return;
          const area = typeof rpAreaFt === "function" ? rpAreaFt(f.poly) : 0;
          if (area > bestArea) {
            bestArea = area;
            best = f.poly;
          }
        });
        if (best) return best.reduce((acc, p) => ({ x: acc.x + p.x / best.length, y: acc.y + p.y / best.length }), { x: 0, y: 0 });
        return centroidOf(s);
      };
      const centre = centreOf(main);
      const centrePx = proj(centre.x, centre.y, main.field(centre.x, centre.y));
      rdChip(ctx, `PITCH ${rdPitchText(pitch)} \u00B7 ${deg.toFixed(1)}\u00B0`, centrePx.x, centrePx.y, 0, {
        size: 18, weight: 700, color: "#ffd166", border: "rgba(255,209,102,0.7)", padX: 10, padY: 6
      });

      /* label each garage roof on the drawing, when the outline has one */
      surfaces.filter((s) => !s.main).forEach((s) => {
        const gc = centreOf(s);
        const gp = proj(gc.x, gc.y, s.field(gc.x, gc.y));
        rdChip(ctx, "GARAGE", gp.x, gp.y, 0, {
          size: 13, weight: 700, color: "#cfeaff", border: "rgba(125,211,252,0.5)"
        });
      });

      /* peak label above the highest point, kept clear of the pitch chip when both
         sit over the same part of the roof */
      const peakPx = proj(peakAt.x, peakAt.y, hmax);
      let peakChipX = rdClamp(peakPx.x, content.x + 90, content.x + content.w - 90);
      let peakChipY = rdClamp(peakPx.y - 34, content.y + 20, content.y + content.h - 40);
      if (Math.abs(peakChipX - centrePx.x) < 180 && Math.abs(peakChipY - centrePx.y) < 50) {
        peakChipY = Math.max(content.y + 22, centrePx.y - 62);
        if (Math.abs(peakChipY - centrePx.y) < 44) {
          peakChipX = rdClamp(centrePx.x + 215, content.x + 90, content.x + content.w - 90);
          peakChipY = centrePx.y;
        }
      }
      rdChip(ctx, `PEAK +${rpFtIn(hmax)}`, peakChipX, peakChipY, 0, {
        size: 15, weight: 700, color: "#eaf6ff", border: "rgba(143,194,230,0.7)"
      });

      /* overall width and depth strip above the footer */
      const stripY = H - 96;
      rdChip(ctx, `OVERALL ${rpFtIn(spanX)} W \u00D7 ${rpFtIn(spanY)} D \u00B7 EAVE`, content.x + content.w / 2 - 150, stripY, 0, {
        size: 15, weight: 700, color: "#eaf6ff", border: "rgba(143,194,230,0.6)"
      });
      rdChip(ctx, `WALLS ${rpFtIn(wallH)} \u00B7 ${typeWord.toUpperCase()}`, content.x + content.w / 2 + 190, stripY, 0, {
        size: 15, weight: 700, color: "#cfeaff", border: "rgba(125,211,252,0.45)"
      });

      /* north arrow showing where north points in this 3D view */
      const northDx = rawX(0, 1) * scale;
      const northDy = rawY(0, 1, 0) * scale;
      const nl = Math.hypot(northDx, northDy) || 1;
      const ux = northDx / nl;
      const uy = northDy / nl;
      const nax = content.x + content.w - 62;
      const nay = content.y + 54;
      ctx.save();
      ctx.translate(nax, nay);
      ctx.fillStyle = "rgba(6,24,42,0.6)";
      ctx.strokeStyle = "rgba(125,211,252,0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#e8f6ff";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-ux * 12, -uy * 12);
      ctx.lineTo(ux * 10, uy * 10);
      ctx.stroke();
      ctx.fillStyle = "#e8f6ff";
      ctx.beginPath();
      ctx.arc(ux * 10, uy * 10, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9fd0ee";
      ctx.font = `700 13px ${RD_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("N", ux * 19, uy * 19);
      ctx.restore();

      rdFooter(ctx, W, H, {
        left: "TIGER STRIPED \u00B7 ALBERTA",
        center: `FOOTPRINT ${rdSq(footprintSqFt)} \u00B7 ROOF AREA ${rdSq(roofSqFt)} \u00B7 ${squares.toFixed(1)} SQUARES \u00B7 ${rdPitchText(pitch)} PITCH`,
        right: estimated ? "ESTIMATED OUTLINE" : "3D ROOF DRAWING \u00B7 NOT TO SCALE",
        amber: estimated
      });
      const result = { data: canvas.toDataURL("image/jpeg", 0.86), width: W, height: H };
      return rdCacheSet(key, result);
    } catch (err) {
      return null;
    }
  };

  /* Both drawings from one call, for PDF builders and auction cards. */
  var roofDrawImages = (plan, opts = {}) => ({
    plan: roofDrawPlanImage(plan, opts),
    roof3d: roofDraw3dImage(plan, opts)
  });

  /* The plan a site's accepted satellite top view carries, so a PDF can draw it. */
  var roofDrawPlanFromSite = (sitePhotos = {}) => {
    const top = sitePhotos && typeof sitePhotos === "object" ? sitePhotos.top : null;
    const bp = top && typeof top === "object" ? top.blueprint : null;
    if (!bp || !Array.isArray(bp.ring) || bp.ring.length < 3) return null;
    const ring = bp.ring
      .map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
    if (ring.length < 3) return null;
    return {
      ring,
      pitch: rdNum(bp.pitch, 6),
      roofType: bp.roofType || "gable",
      overhangFt: rdNum(bp.overhangFt, typeof RP_OVERHANG_FT === "number" ? RP_OVERHANG_FT : 1.5),
      roofSqFt: rdNum(bp.roofSqFt, 0),
      planSqFt: rdNum(bp.planSqFt, 0),
      footprintSqFt: rdNum(bp.footprintSqFt, 0),
      squares: rdNum(bp.squares, 0),
      ridgeLF: rdNum(bp.ridgeLF, 0),
      hipLF: rdNum(bp.hipLF, 0),
      valleyLF: rdNum(bp.valleyLF, 0),
      eavesLF: rdNum(bp.eavesLF, 0),
      rakesLF: rdNum(bp.rakesLF, 0),
      estimated: bp.estimated === true,
      typeLabel: bp.typeLabel || "Roof from the overhead satellite view",
      addressLabel: bp.addressLabel || (top && top.address) || "",
      garage: bp.garage && Array.isArray(bp.garage.ring) && bp.garage.ring.length >= 3 ? {
        ring: bp.garage.ring.map((p) => ({ lat: Number(p && p.lat), lon: Number(p && p.lon) })),
        pitch: rdNum(bp.garage.pitch, rdNum(bp.pitch, 6)),
        roofType: bp.garage.roofType || "gable"
      } : null
    };
  };
