  // files/js/roof3d-mesh.js
  /* Turns the roof model into triangles for the on-device WebGL renderer: roof planes,
     caps, valley flashing, fascia, walls that grow up to the roof, windows, front door,
     stoop, walkway, lawn, trees and shrubs. Vertex layout (13 floats):
     position(3) normal(3) uv(2) colour(3) materialId(1) materialParam(1). */
  var R3_MAT = {
    SHINGLE: 0, METAL: 1, TILE: 2, SLATE: 3, CEDAR: 4, SIDING: 5, BRICK: 6, STUCCO: 7,
    GLASS: 8, TRIM: 9, GRASS: 10, CONCRETE: 11, FASCIA: 12, DOOR: 13, CAP: 14, VALLEY: 15,
    FOLIAGE: 17, TRUNK: 18, BOARD: 19, STONE: 20, CEDAR_SIDE: 21, GUTTER: 22
  };
  var r3LinFromHex = (hex) => r3HexRgb(hex).map((v) => Math.pow(r3Clamp(v, 0, 1), 2.2));
  var R3_COL = {
    trim: r3LinFromHex("#f3efe6"),
    fascia: r3LinFromHex("#ece8df"),
    glass: [0.035, 0.075, 0.11],
    door: r3LinFromHex("#72452c"),
    concrete: r3LinFromHex("#a9a49b"),
    plinth: r3LinFromHex("#7d7971"),
    walk: r3LinFromHex("#b9b4a8"),
    grass: r3LinFromHex("#6c8a54"),
    valley: r3LinFromHex("#b9c4cc"),
    trunk: r3LinFromHex("#5d4532"),
    bushA: r3LinFromHex("#4e7b44"),
    bushB: r3LinFromHex("#5f8c4c"),
    treeA: r3LinFromHex("#3f6d41"),
    treeB: r3LinFromHex("#4b7c47"),
    treeC: r3LinFromHex("#5b8b50"),
    gutter: r3LinFromHex("#4b5056"),
    chimney: r3LinFromHex("#8f5a45"),
    chimneyCap: r3LinFromHex("#8f8a80"),
    vent: r3LinFromHex("#2c3237")
  };
  var r3BuildMesh = (model) => {
    const d = model.design;
    const matInfo = model.material;
    const wallInfo = r3WallStyleInfo(d.wallStyle);
    const roofColor = r3LinFromHex(matInfo.color);
    const capColor = r3LinFromHex(matInfo.capColor);
    const wallColor = r3HexRgb(d.wallColor).map((v) => Math.pow(r3Clamp(v, 0, 1), 2.2));
    const data = [];
    const openings = { windowCount: 0, windowSqFt: 0, doorCount: 0, doorSqFt: 0 };
    let wallGross = 0;
    const vCountRef = { n: 0 };
    const pushV = (p, n, u, v, c, matId, matParam = 0) => {
      data.push(p.x, p.y, p.z, n.x, n.y, n.z, u, v, c[0], c[1], c[2], matId, matParam);
      vCountRef.n += 1;
    };
    const tri = (p0, p1, p2, n0, n1, n2, uv0, uv1, uv2, color, matId, param = 0) => {
      pushV(p0, n0, uv0[0], uv0[1], color, matId, param);
      pushV(p1, n1, uv1[0], uv1[1], color, matId, param);
      pushV(p2, n2, uv2[0], uv2[1], color, matId, param);
    };
    const quadFlat = (p0, p1, p2, p3, normal, uvs, color, matId, param = 0) => {
      tri(p0, p1, p2, normal, normal, normal, uvs[0], uvs[1], uvs[2], color, matId, param);
      tri(p0, p2, p3, normal, normal, normal, uvs[0], uvs[2], uvs[3], color, matId, param);
    };
    const triArea = (p0, p1, p2) => {
      const ux = p1.x - p0.x, uy = p1.y - p0.y, uz = p1.z - p0.z;
      const vx = p2.x - p0.x, vy = p2.y - p0.y, vz = p2.z - p0.z;
      return 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    };
    const quadArea = (p0, p1, p2, p3) => triArea(p0, p1, p2) + triArea(p0, p2, p3);
    const vNorm = (a) => {
      const l = Math.hypot(a.x, a.y, a.z) || 1;
      return { x: a.x / l, y: a.y / l, z: a.z / l };
    };
    const up = { x: 0, y: 1, z: 0 };
    const shiftX = d.form === "flat" ? 0 : d.ridgeShiftX;
    const shiftZ = d.form === "flat" ? 0 : d.ridgeShiftZ;
    const Hmax = model.Hmax || 1;
    const scaleZ = model.scaleZ;

    /* ---------- 1. roof planes ---------- */
    model.faces.forEach((face) => {
      const tris = r3Triangulate(face.poly2);
      const n = face.normal;
      tris.forEach(([ia, ib, ic]) => {
        const idx = [ia, ib, ic];
        idx.forEach((k) => pushV(face.poly3[k], n, face.uv[k].u, face.uv[k].v, roofColor, matInfo.mat, 0));
      });
    });

    /* ---------- 2. ridge, hip and break caps + valley flashing ---------- */
    const addCapRibbon = (sgm, width, color, matId, lift, dropFactor) => {
      const A = sgm.a;
      const B = sgm.b;
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const plen = Math.hypot(dx, dz) || 1;
      const ux = dx / plen;
      const uz = dz / plen;
      const px = -uz;
      const pz = ux;
      const hw = width / 2;
      const drop = Math.max(0.025, width * dropFactor);
      const mk = (base, side, sign) => ({
        x: base.x + px * hw * side,
        y: base.y + lift - drop + (sign < 0 ? 0.02 : 0),
        z: base.z + pz * hw * side
      });
      const aL = mk(A, -1, 0);
      const aR = mk(A, 1, 0);
      const bR = mk(B, 1, 0);
      const bL = mk(B, -1, 0);
      const n = up;
      const uvs = [[0, 0], [width, 0], [width, plen], [0, plen]];
      quadFlat(aL, aR, bR, bL, n, uvs, color, matId, 0);
    };
    model.lines.ridges.forEach((s) => addCapRibbon(s, 0.56, capColor, R3_MAT.CAP, 0.085, 0.2));
    model.lines.hips.forEach((s) => addCapRibbon(s, 0.46, capColor, R3_MAT.CAP, 0.08, 0.2));
    model.lines.breaks.forEach((s) => addCapRibbon(s, 0.26, capColor, R3_MAT.CAP, 0.055, 0.12));
    /* slim ridge vent strip on every ridge */
    model.lines.ridges.forEach((s) => addCapRibbon(s, 0.24, R3_COL.vent, R3_MAT.GUTTER, 0.108, 0.12));
    model.lines.valleys.forEach((sgm) => {
      const A = sgm.a;
      const B = sgm.b;
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const plen = Math.hypot(dx, dz) || 1;
      const px = -dz / plen;
      const pz = dx / plen;
      const hw = 0.5;
      const rise = 0.17;
      const mk = (base, side) => ({ x: base.x + px * hw * side, y: base.y + 0.075 + rise, z: base.z + pz * hw * side });
      const mkc = (base) => ({ x: base.x, y: base.y + 0.085, z: base.z });
      const aL = mk(A, -1);
      const aC = mkc(A);
      const aR = mk(A, 1);
      const bR = mk(B, 1);
      const bC = mkc(B);
      const bL = mk(B, -1);
      const uvsL = [[0, 0], [hw, 0], [hw, plen], [0, plen]];
      const uvsR = [[0, 0], [hw, 0], [hw, plen], [0, plen]];
      quadFlat(aL, aC, bC, bL, up, uvsL, R3_COL.valley, R3_MAT.VALLEY, 0);
      quadFlat(aC, aR, bR, bC, up, uvsR, R3_COL.valley, R3_MAT.VALLEY, 0);
    });

    /* ---------- 3. fascia boards on every eave and rake edge ---------- */
    const addRim = (sgm, thickness, color, matId) => {
      const a = sgm.a;
      const b = sgm.b;
      const aBot = { x: a.x, y: a.y - thickness, z: a.z };
      const bBot = { x: b.x, y: b.y - thickness, z: b.z };
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const plen = Math.hypot(dx, dz) || 1;
      let nx = -dz / plen;
      let nz = dx / plen;
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
      const n = { x: nx, y: 0, z: nz };
      const uvs = [[0, a.y], [plen, a.y], [plen, a.y - thickness], [0, a.y - thickness]];
      quadFlat(a, b, bBot, aBot, n, uvs, color, matId, 0);
    };
    model.lines.eaves.forEach((s) => addRim(s, 0.52, R3_COL.fascia, R3_MAT.FASCIA));
    model.lines.rakes.forEach((s) => addRim(s, 0.52, R3_COL.fascia, R3_MAT.FASCIA));
    /* K-style rain gutters run along every eave under the shingle edge. */
    model.lines.eaves.forEach((sgm) => {
      const a = sgm.a;
      const b = sgm.b;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const plen = Math.hypot(dx, dz) || 1;
      let nx = -dz / plen;
      let nz = dx / plen;
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
      const mk = (base, out, y) => ({ x: base.x + nx * out, y, z: base.z + nz * out });
      const yT = a.y + 0.02;
      const yB = a.y - 0.34;
      const aTO = mk(a, 0.26, yT);
      const bTO = mk(b, 0.26, yT);
      const bBO = mk(b, 0.26, yB);
      const aBO = mk(a, 0.26, yB);
      quadFlat(aTO, bTO, bBO, aBO, { x: nx, y: 0, z: nz },
        [[0, yT], [plen, yT], [plen, yB], [0, yB]], R3_COL.gutter, R3_MAT.GUTTER, 0);
      const aBI = mk(a, 0.04, yB);
      const bBI = mk(b, 0.04, yB);
      quadFlat(aBI, bBI, bBO, aBO, { x: 0, y: -1, z: 0 },
        [[0, 0], [plen, 0], [plen, 0.22], [0, 0.22]], R3_COL.gutter, R3_MAT.GUTTER, 0);
    });

    /* ---------- 4. walls, gable infill, windows, doors ---------- */
    const footprintEdges = [];
    model.roofSets.forEach((set, setIdx) => {
      const poly = set.loop;
      for (let i = 0; i < poly.length; i += 1) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const ux = dx / len;
        const uz = dz / len;
        footprintEdges.push({
          setIdx, a, b, ux, uz, len,
          out: { x: uz, z: -ux },
          index: footprintEdges.length
        });
      }
    });
    /* Walls: vertical to the plate, then an infill band that follows the roof underside
       (including ridge lift and horizontal lean), so gables, sheds and mansard walls
       close cleanly against the roof. */
    footprintEdges.forEach((e) => {
      const set = model.roofSets[e.setIdx];
      const segs = Math.max(2, Math.ceil(e.len / 1.8));
      const samples = [];
      for (let k = 0; k <= segs; k += 1) {
        const t = k / segs;
        const px = e.a.x + (e.b.x - e.a.x) * t;
        const pz = e.a.z + (e.b.z - e.a.z) * t;
        const rawH = Math.max(0, r3SetHeightAt(set, px, pz));
        samples.push({
          bottom: { x: px, y: 0, z: pz },
          plate: { x: px, y: d.wallHeight, z: pz },
          top: { x: px + shiftX * (rawH / Hmax), y: d.wallHeight + rawH * scaleZ, z: pz + shiftZ * (rawH / Hmax) },
          u: t * e.len,
          rawH
        });
      }
      const nOut = { x: e.out.x, y: 0, z: e.out.z };
      for (let k = 0; k < segs; k += 1) {
        const s0 = samples[k];
        const s1 = samples[k + 1];
        /* vertical plate wall */
        quadFlat(s0.bottom, s1.bottom, s1.plate, s0.plate, nOut,
          [[s0.u, 0], [s1.u, 0], [s1.u, d.wallHeight], [s0.u, d.wallHeight]], wallColor, wallInfo.mat, 0);
        wallGross += quadArea(s0.bottom, s1.bottom, s1.plate, s0.plate);
        /* infill up to the sheared roof surface */
        if (s0.top.y - d.wallHeight > 0.025 || s1.top.y - d.wallHeight > 0.025) {
          quadFlat(s0.plate, s1.plate, s1.top, s0.top, nOut,
            [[s0.u, d.wallHeight], [s1.u, d.wallHeight], [s1.u, s1.top.y], [s0.u, s0.top.y]], wallColor, wallInfo.mat, 0);
          wallGross += quadArea(s0.plate, s1.plate, s1.top, s0.top);
        }
      }
    });
    /* Concrete plinth (foundation strip) just outside the wall line. */
    model.loops.forEach((loop) => {
      const plinth = r3OffsetPoly(loop, 0.2);
      const poly = plinth.length >= 3 ? plinth : loop;
      for (let i = 0; i < poly.length; i += 1) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const n = { x: dz / len, y: 0, z: -dx / len };
        const p0 = { x: a.x, y: 0, z: a.z };
        const p1 = { x: b.x, y: 0, z: b.z };
        const p2 = { x: b.x, y: 0.55, z: b.z };
        const p3 = { x: a.x, y: 0.55, z: a.z };
        quadFlat(p0, p1, p2, p3, n, [[0, 0], [len, 0], [len, 0.55], [0, 0.55]], R3_COL.plinth, R3_MAT.CONCRETE, 0);
        /* thin cap so the strip reads as a ledge */
        const capN = up;
        const c0 = { x: p3.x - n.x * 0.02, y: 0.55, z: p3.z - n.z * 0.02 };
        const c1 = { x: p2.x - n.x * 0.02, y: 0.55, z: p2.z - n.z * 0.02 };
        const c2 = { x: p2.x + n.x * 0.2, y: 0.55, z: p2.z + n.z * 0.2 };
        const c3 = { x: p3.x + n.x * 0.2, y: 0.55, z: p3.z + n.z * 0.2 };
        quadFlat(c0, c1, c2, c3, capN, [[0, 0], [len, 0], [len, 0.22], [0, 0.22]], R3_COL.concrete, R3_MAT.CONCRETE, 0);
      }
    });

    /* Pick the front door wall: the longest south-facing wall. */
    let frontEdge = null;
    footprintEdges.forEach((e) => {
      if (e.out.z > 0.55 && e.len > 5.5) {
        if (!frontEdge || e.len > frontEdge.len) frontEdge = e;
      }
    });
    if (!frontEdge) frontEdge = footprintEdges.slice().sort((a, b) => b.len - a.len)[0];
    const doorW = 3.25;
    const doorH = Math.max(5.8, Math.min(6.9, d.wallHeight - 0.9));
    const doorBottom = 0.55;
    let doorInfo = null;
    if (frontEdge) {
      const t = 0.5;
      const c = { x: frontEdge.a.x + (frontEdge.b.x - frontEdge.a.x) * t, z: frontEdge.a.z + (frontEdge.b.z - frontEdge.a.z) * t };
      doorInfo = { edge: frontEdge, center: c, tangent: { x: frontEdge.ux, z: frontEdge.uz }, out: frontEdge.out, t };
    }
    /* Flat opening helper: a quad on the outside of a wall. */
    const wallOpening = (edge, alongCenter, width, y0, height, offset, color, matId, param = 0, uvScale = 1) => {
      const T = { x: edge.ux, z: edge.uz };
      const O = edge.out;
      const base = { x: edge.a.x + T.x * alongCenter + O.x * offset, z: edge.a.z + T.z * alongCenter + O.z * offset };
      const hw = width / 2;
      const BL = { x: base.x - T.x * hw, y: y0, z: base.z - T.z * hw };
      const BR = { x: base.x + T.x * hw, y: y0, z: base.z + T.z * hw };
      const TR = { x: BR.x, y: y0 + height, z: BR.z };
      const TL = { x: BL.x, y: y0 + height, z: BL.z };
      const n = { x: O.x, y: 0, z: O.z };
      quadFlat(BL, BR, TR, TL, n,
        [[0, y0 * uvScale], [width * uvScale, y0 * uvScale], [width * uvScale, (y0 + height) * uvScale], [0, (y0 + height) * uvScale]],
        color, matId, param);
    };
    const addWindow = (edge, alongCenter, width, height, y0) => {
      openings.windowCount += 1;
      openings.windowSqFt += (width + 0.42) * (height + 0.44);
      wallOpening(edge, alongCenter, width + 0.42, y0 - 0.22, height + 0.44, 0.065, R3_COL.trim, R3_MAT.TRIM, 0);
      wallOpening(edge, alongCenter, width, height, y0, 0.085, R3_COL.glass, R3_MAT.GLASS, 1);
      /* mullions */
      wallOpening(edge, alongCenter, 0.13, y0, height, 0.105, R3_COL.trim, R3_MAT.TRIM, 0);
      wallOpening(edge, alongCenter, width, y0 + height * 0.5 - 0.055, 0.11, 0.105, R3_COL.trim, R3_MAT.TRIM, 0);
      /* sill */
      wallOpening(edge, alongCenter, width + 0.7, 0.16, y0 - 0.38, 0.18, R3_COL.trim, R3_MAT.TRIM, 0);
    };
    footprintEdges.forEach((e) => {
      if (e.len < 6.8) return;
      const n = r3Clamp(Math.floor((e.len - 3.2) / 6.4), 1, 4);
      let rows;
      if (d.wallHeight >= 15.5) rows = [3.1, 11.1];
      else if (d.wallHeight >= 8.6) rows = [2.95];
      else rows = [2.05];
      const winH = d.wallHeight >= 8.6 ? 4.1 : 3.5;
      const winW = r3Clamp((e.len / (n + 1)) * 0.46, 2.1, 3.4);
      for (let j = 0; j < n; j += 1) {
        const pos = e.len * (j + 1) / (n + 1);
        if (doorInfo && e.index === doorInfo.edge.index && Math.abs(pos - e.len / 2) < doorW / 2 + 2.3) continue;
        rows.forEach((y0) => addWindow(e, pos, winW, winH, y0));
      }
    });
    if (doorInfo) {
      openings.doorCount += 1;
      openings.doorSqFt += (doorW + 0.5) * (doorH + 0.32);
      const e = doorInfo.edge;
      const along = e.len / 2;
      /* trim surround */
      wallOpening(e, along, doorW + 0.5, doorBottom - 0.06, doorH + 0.32, 0.07, R3_COL.trim, R3_MAT.TRIM, 0);
      /* door leaf */
      wallOpening(e, along, doorW, doorBottom, doorH, 0.09, R3_COL.door, R3_MAT.DOOR, 0);
      /* upper glass lite */
      wallOpening(e, along, doorW - 1.1, doorBottom + doorH - 2.05, 1.55, 0.11, R3_COL.glass, R3_MAT.GLASS, 1);
      wallOpening(e, along, 0.1, doorBottom + doorH - 2.05, 1.55, 0.125, R3_COL.trim, R3_MAT.TRIM, 0);
      /* brass handle */
      wallOpening(e, along + doorW * 0.32, 0.16, doorBottom + doorH * 0.46, 0.55, 0.15, r3LinFromHex("#c9a24a"), R3_MAT.TRIM, 0);
      /* stoop and walkway */
      const T = { x: e.ux, z: e.uz };
      const O = e.out;
      const stopW = doorW + 2.7;
      const stopDepth = 2.8;
      const stopTop = 0.55;
      const baseC = { x: e.a.x + T.x * along, z: e.a.z + T.z * along };
      const mk = (offT, offO, y) => ({ x: baseC.x + T.x * offT + O.x * offO, y, z: baseC.z + T.z * offT + O.z * offO });
      /* top slab (two triangles) */
      const s0 = mk(-stopW / 2, 0.02, stopTop);
      const s1 = mk(stopW / 2, 0.02, stopTop);
      const s2 = mk(stopW / 2, stopDepth, stopTop);
      const s3 = mk(-stopW / 2, stopDepth, stopTop);
      quadFlat(s0, s1, s2, s3, up, [[0, 0], [stopW, 0], [stopW, stopDepth], [0, stopDepth]], R3_COL.walk, R3_MAT.CONCRETE, 0);
      const b0 = mk(-stopW / 2, 0.02, 0);
      const b1 = mk(stopW / 2, 0.02, 0);
      const b2 = mk(stopW / 2, stopDepth, 0);
      const b3 = mk(-stopW / 2, stopDepth, 0);
      const nO = { x: O.x, y: 0, z: O.z };
      quadFlat(b1, b2, s2, s1, nO, [[0, 0], [stopDepth, 0], [stopDepth, stopTop], [0, stopTop]], R3_COL.concrete, R3_MAT.CONCRETE, 0);
      const nT = { x: T.x, y: 0, z: T.z };
      quadFlat(b2, b3, s3, s2, nT, [[0, 0], [stopW, 0], [stopW, stopTop], [0, stopTop]], R3_COL.concrete, R3_MAT.CONCRETE, 0);
      quadFlat(b3, b0, s0, s3, { x: -T.x, y: 0, z: -T.z }, [[0, 0], [stopW, 0], [stopW, stopTop], [0, stopTop]], R3_COL.concrete, R3_MAT.CONCRETE, 0);
      /* walkway running out from the stoop */
      const walkW = 3.6;
      const walkLen = 20;
      const w0 = mk(-walkW / 2, stopDepth, 0.05);
      const w1 = mk(walkW / 2, stopDepth, 0.05);
      const w2 = mk(walkW / 2, stopDepth + walkLen, 0.05);
      const w3 = mk(-walkW / 2, stopDepth + walkLen, 0.05);
      quadFlat(w0, w1, w2, w3, up, [[0, 0], [walkW, 0], [walkW, walkLen], [0, walkLen]], R3_COL.walk, R3_MAT.CONCRETE, 0);
      doorInfo = { ...doorInfo, stopWidth: stopW, stopDepth, T, O, baseC };
    }

    /* ---------- 5. lawn ---------- */
    {
      const g = 190;
      const y = -0.03;
      const p0 = { x: -g, y, z: -g };
      const p1 = { x: g, y, z: -g };
      const p2 = { x: g, y, z: g };
      const p3 = { x: -g, y, z: g };
      quadFlat(p0, p1, p2, p3, up, [[-g, -g], [g, -g], [g, g], [-g, g]], R3_COL.grass, R3_MAT.GRASS, 0);
    }

    /* ---------- 6. landscaping (stylised trees and foundation shrubs) ---------- */
    const addCylinder = (cx, cz, y0, height, radius, color, matId, seg = 10) => {
      for (let j = 0; j < seg; j += 1) {
        const a0 = (j / seg) * Math.PI * 2;
        const a1 = ((j + 1) / seg) * Math.PI * 2;
        const x0 = Math.cos(a0) * radius;
        const z0 = Math.sin(a0) * radius;
        const x1 = Math.cos(a1) * radius;
        const z1 = Math.sin(a1) * radius;
        const n0 = { x: Math.cos(a0), y: 0, z: Math.sin(a0) };
        const n1 = { x: Math.cos(a1), y: 0, z: Math.sin(a1) };
        const b0 = { x: cx + x0, y: y0, z: cz + z0 };
        const b1 = { x: cx + x1, y: y0, z: cz + z1 };
        const t0 = { x: cx + x0, y: y0 + height, z: cz + z0 };
        const t1 = { x: cx + x1, y: y0 + height, z: cz + z1 };
        const u0 = (j / seg) * Math.PI * 2 * radius;
        const u1 = ((j + 1) / seg) * Math.PI * 2 * radius;
        tri(b0, b1, t1, n0, n1, n1, [u0, 0], [u1, 0], [u1, height], color, matId, 0);
        tri(b0, t1, t0, n0, n1, n0, [u0, 0], [u1, height], [u0, height], color, matId, 0);
      }
    };
    const addBox = (cx, cz, y0, y1, hx, hz, color, matId, uvScale = 1) => {
      const p = [
        { x: cx - hx, z: cz - hz },
        { x: cx + hx, z: cz - hz },
        { x: cx + hx, z: cz + hz },
        { x: cx - hx, z: cz + hz }
      ];
      const sides = [
        { a: 0, b: 1, n: { x: 0, y: 0, z: -1 } },
        { a: 1, b: 2, n: { x: 1, y: 0, z: 0 } },
        { a: 2, b: 3, n: { x: 0, y: 0, z: 1 } },
        { a: 3, b: 0, n: { x: -1, y: 0, z: 0 } }
      ];
      sides.forEach((f) => {
        const A = p[f.a];
        const B = p[f.b];
        const w = Math.hypot(B.x - A.x, B.z - A.z);
        quadFlat(
          { x: A.x, y: y0, z: A.z }, { x: B.x, y: y0, z: B.z },
          { x: B.x, y: y1, z: B.z }, { x: A.x, y: y1, z: A.z },
          f.n,
          [[0, y0 * uvScale], [w * uvScale, y0 * uvScale], [w * uvScale, y1 * uvScale], [0, y1 * uvScale]],
          color, matId, 0
        );
      });
      quadFlat(
        { x: cx - hx, y: y1, z: cz - hz }, { x: cx + hx, y: y1, z: cz - hz },
        { x: cx + hx, y: y1, z: cz + hz }, { x: cx - hx, y: y1, z: cz + hz },
        up, [[0, 0], [hx * 2, 0], [hx * 2, hz * 2], [0, hz * 2]], color, matId, 0
      );
    };
    /* Downspouts at up to four outside wall corners. */
    const corners = [];
    footprintEdges.forEach((e, idx) => {
      const prev = footprintEdges[(idx - 1 + footprintEdges.length) % footprintEdges.length];
      if (!prev || prev.setIdx !== e.setIdx) return;
      const dot = e.ux * prev.ux + e.uz * prev.uz;
      if (dot < 0.3) corners.push({ p: e.a, out: e.out });
    });
    corners.slice(0, 4).forEach((c) => {
      const px = c.p.x + c.out.x * 0.16;
      const pz = c.p.z + c.out.z * 0.16;
      addCylinder(px, pz, 0.18, Math.max(2.4, d.wallHeight - 0.2), 0.15, R3_COL.gutter, R3_MAT.GUTTER, 8);
    });
    /* Chimney on the roof, with a concrete crown and two dark flue pots. */
    let chX = (model.footBBox.minX + model.footBBox.maxX) / 2 + 2.2;
    let chZ = (model.footBBox.minZ + model.footBBox.maxZ) / 2 - 1.6;
    let chBase = d.wallHeight - 0.4;
    let chTop = Math.max(d.wallHeight + 2.6, model.peakY + 1.7);
    if (model.lines.ridges.length) {
      const r = model.lines.ridges[0];
      const mxr = (r.a.x + r.b.x) / 2;
      const mzr = (r.a.z + r.b.z) / 2;
      let rx = r.b.x - r.a.x;
      let rz = r.b.z - r.a.z;
      const rl = Math.hypot(rx, rz) || 1;
      rx /= rl;
      rz /= rl;
      chX = mxr - rz * 1.7;
      chZ = mzr + rx * 1.7;
      chBase = Math.max(d.wallHeight - 0.3, model.peakY - 3.0);
      chTop = model.peakY + 2.2;
    }
    addBox(chX, chZ, chBase, chTop, 1.05, 1.05, R3_COL.chimney, R3_MAT.BRICK, 1);
    addBox(chX, chZ, chTop, chTop + 0.28, 1.25, 1.25, R3_COL.chimneyCap, R3_MAT.CONCRETE, 1);
    addCylinder(chX - 0.35, chZ, chTop + 0.28, 0.9, 0.22, R3_COL.vent, R3_MAT.GUTTER, 8);
    addCylinder(chX + 0.35, chZ + 0.18, chTop + 0.28, 0.74, 0.2, R3_COL.vent, R3_MAT.GUTTER, 8);
    const addEllipsoid = (cx, cy, cz, rx, ry, rz, color, matId, seg = 12, rings = 8) => {
      const pt = (lat, lon) => {
        const cl = Math.cos(lat);
        const sl = Math.sin(lat);
        const x = cl * Math.cos(lon);
        const z = cl * Math.sin(lon);
        const y = sl;
        return {
          p: { x: cx + x * rx, y: cy + y * ry, z: cz + z * rz },
          n: vNorm({ x: x / rx, y: y / ry, z: z / rz }),
          u: lon * Math.max(rx, rz),
          v: lat * ry
        };
      };
      /* colour shifts a little between layers for depth */
      for (let i = 0; i < rings; i += 1) {
        const lat0 = -Math.PI / 2 + (i / rings) * Math.PI;
        const lat1 = -Math.PI / 2 + ((i + 1) / rings) * Math.PI;
        for (let j = 0; j < seg; j += 1) {
          const lon0 = (j / seg) * Math.PI * 2;
          const lon1 = ((j + 1) / seg) * Math.PI * 2;
          const a = pt(lat0, lon0);
          const b = pt(lat0, lon1);
          const c = pt(lat1, lon1);
          const d = pt(lat1, lon0);
          const shade = 0.86 + 0.14 * ((j + (i % 2)) % 2);
          const col = [color[0] * shade, color[1] * shade, color[2] * shade];
          if (i > 0) tri(a.p, b.p, c.p, a.n, b.n, c.n, [a.u, a.v], [b.u, b.v], [c.u, c.v], col, matId, 0);
          if (i < rings - 1) tri(a.p, c.p, d.p, a.n, c.n, d.n, [a.u, a.v], [c.u, c.v], [d.u, d.v], col, matId, 0);
        }
      }
    };
    const addTree = (tx, tz, scale = 1) => {
      const trunkH = 5.4 * scale;
      addCylinder(tx, tz, 0, trunkH, 0.46 * scale, R3_COL.trunk, R3_MAT.TRUNK, 10);
      addEllipsoid(tx, trunkH + 2.3 * scale, tz, 3.25 * scale, 2.75 * scale, 3.25 * scale, R3_COL.treeA, R3_MAT.FOLIAGE, 14, 9);
      addEllipsoid(tx + 0.5 * scale, trunkH + 4.5 * scale, tz - 0.4 * scale, 2.45 * scale, 2.15 * scale, 2.45 * scale, R3_COL.treeB, R3_MAT.FOLIAGE, 12, 8);
      addEllipsoid(tx - 0.55 * scale, trunkH + 6.15 * scale, tz + 0.35 * scale, 1.65 * scale, 1.55 * scale, 1.65 * scale, R3_COL.treeC, R3_MAT.FOLIAGE, 10, 7);
    };
    const bb = model.bbox;
    addTree(bb.minX - 8.2, bb.maxZ - 1.5, 1.05);
    addTree(bb.maxX + 8.4, bb.minZ + 2.5, 0.92);
    if (model.stats.footprintWidthFt < 22) addTree(bb.maxX + 6.5, bb.maxZ + 3.5, 0.8);
    /* low shrubs in front of the house, with a gap at the stoop */
    const bushZ = model.footBBox.maxZ + 0.95;
    let bx = model.footBBox.minX + 1.4;
    let bi = 0;
    const doorC = doorInfo ? doorInfo.baseC.x : 1e9;
    while (bx < model.footBBox.maxX - 0.8 && bi < 12) {
      if (Math.abs(bx - doorC) > 4.4) {
        const col = bi % 2 ? R3_COL.bushB : R3_COL.bushA;
        const r = (bi % 3 === 0 ? 1.15 : 0.95);
        addEllipsoid(bx, 0.55 + r * 0.65, bushZ + (bi % 2) * 0.35, r * 1.22, r * 0.82, r * 1.05, col, R3_MAT.FOLIAGE, 10, 6);
      }
      bx += 3.05;
      bi += 1;
    }

    return { data: new Float32Array(data), count: vCountRef.n, stride: 13, openings, wallGross };
  };

  /* ---------- material takeoff measured from the 3D model ---------- */
  /* Roof areas come from the exact 3D roof faces; linear materials follow the true
     3D ridge, hip, valley, eave and rake lengths; wall areas are summed from the
     triangles of the actual 3D wall mesh, with rough window and door openings
     deducted. Every order line adds 5% waste, then rounds up to the next whole
     pack, roll, stick or count. */
  var R3_WASTE_PCT = 5;
  var R3_WASTE_RATE = R3_WASTE_PCT / 100;
  var r3QtyFmt = (v, digits = 2) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "0";
    const p = Math.pow(10, digits);
    const r = Math.round((n + Number.EPSILON) * p) / p;
    return r.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  var r3QtyInt = (v) => Math.ceil(v - 1e-9).toLocaleString("en-US");
  var r3MatTakeoff = (model, design) => {
    const d = design || model.design;
    const mat = r3MatInfo(d.material);
    const wallInfo = r3WallStyleInfo(d.wallStyle);
    const roofArea = model.faces.reduce((sum, f) => sum + f.area3, 0);
    const lineSum = (list) => list.reduce((s, x) => s + x.len, 0);
    const ridgeLF = lineSum(model.lines.ridges);
    const hipLF = lineSum(model.lines.hips);
    const valleyLF = lineSum(model.lines.valleys);
    const eaveLF = lineSum(model.lines.eaves);
    const rakeLF = lineSum(model.lines.rakes);
    const mesh = r3BuildMesh(model);
    /* Sum only the triangles built for the four wall bands (plate walls plus gable/shed
       infill), so brick chimneys and other trim that share a material are never counted. */
    const grossWall = mesh.wallGross || 0;
    const openings = mesh.openings || { windowCount: 0, windowSqFt: 0, doorCount: 0, doorSqFt: 0 };
    const openingArea = openings.windowSqFt + openings.doorSqFt;
    const wallNet = Math.max(0, grossWall - openingArea);
    const wasteOf = (v) => v * R3_WASTE_RATE;
    const withWaste = (v) => v + wasteOf(v);
    const roofOrderRaw = withWaste(roofArea);
    const roofSqWaste = roofOrderRaw / 100;
    const roofSqOrder = Math.ceil(roofSqWaste * 10 - 1e-9) / 10;
    const wallWaste = wasteOf(wallNet);
    const wallWithWaste = withWaste(wallNet);
    const roofRows = [];
    const wallRows = [];
    const isFlat = d.form === "flat";

    let coverQty;
    let coverOrder;
    let coverShort;
    let coverNote;
    let coverCoverage;
    if (mat.family === "asphalt") {
      coverQty = Math.ceil(roofSqWaste * 3 - 1e-9);
      coverOrder = `${r3QtyInt(coverQty)} bundles`;
      coverShort = `${r3QtyInt(coverQty)} bdl`;
      coverNote = `${r3QtyFmt(roofSqOrder, 1)} sq incl. waste`;
      coverCoverage = "Shingles: 3 bundles per square (100 sf)";
    } else if (mat.family === "metal") {
      coverQty = Math.ceil(roofOrderRaw - 1e-9);
      coverOrder = `${r3QtyInt(coverQty)} sf`;
      coverShort = `${r3QtyInt(coverQty)} sf`;
      coverNote = `${r3QtyFmt(roofSqOrder, 1)} sq incl. waste`;
      coverCoverage = "Standing seam metal: measured by sloped face area";
    } else if (mat.family === "tile") {
      coverQty = Math.ceil(roofSqWaste * 90 - 1e-9);
      coverOrder = `${r3QtyInt(coverQty)} tiles`;
      coverShort = `${r3QtyInt(coverQty)} tile`;
      coverNote = `${r3QtyFmt(roofSqOrder, 1)} sq incl. waste`;
      coverCoverage = "Clay tile: 90 tiles per square (100 sf)";
    } else if (mat.family === "slate") {
      coverQty = roofSqOrder;
      coverOrder = `${r3QtyFmt(roofSqOrder, 1)} sq`;
      coverShort = `${r3QtyFmt(roofSqOrder, 1)} sq`;
      coverNote = `${r3QtyFmt(roofOrderRaw, 2)} sf incl. waste`;
      coverCoverage = "Slate: sold by the square (100 sf)";
    } else {
      coverQty = roofSqOrder;
      coverOrder = `${r3QtyFmt(roofSqOrder, 1)} sq`;
      coverShort = `${r3QtyFmt(roofSqOrder, 1)} sq`;
      coverNote = `${r3QtyFmt(roofOrderRaw, 2)} sf incl. waste`;
      coverCoverage = "Cedar shake: sold by the square (100 sf)";
    }
    roofRows.push({
      key: "cover", group: "roof",
      label: `Roof cover \u00b7 ${mat.label}`,
      shortLabel: "Roof cover",
      basis: "Exact sloped 3D roof faces",
      net: roofArea, netUnit: "sf",
      waste: wasteOf(roofArea),
      orderQty: coverQty, orderUnit: mat.family === "asphalt" ? "bundles" : mat.family === "tile" ? "tiles" : mat.family === "metal" ? "sf" : "sq",
      orderText: coverOrder, orderNote: coverNote, orderShort: coverShort,
      coverage: coverCoverage
    });

    const underRolls = Math.ceil(withWaste(roofArea) / 1000 - 1e-9);
    roofRows.push({
      key: "underlayment", group: "roof",
      label: isFlat ? "Roof membrane" : "Underlayment",
      shortLabel: isFlat ? "Membrane" : "Underlayment",
      basis: isFlat ? "Level 3D roof deck faces" : "Exact sloped 3D roof faces",
      net: roofArea, netUnit: "sf",
      waste: wasteOf(roofArea),
      orderQty: underRolls, orderUnit: "rolls",
      orderText: `${r3QtyInt(underRolls)} roll${underRolls === 1 ? "" : "s"}`,
      orderNote: `${r3QtyFmt(underRolls * 10, 0)} sq capacity`,
      orderShort: `${r3QtyInt(underRolls)} roll${underRolls === 1 ? "" : "s"}`,
      coverage: `${isFlat ? "Membrane" : "Underlayment"}: 10 sq (1,000 sf) per roll`
    });

    const perimeter = eaveLF + rakeLF;
    if (!isFlat && mat.family === "asphalt") {
      const starterRolls = Math.ceil(withWaste(perimeter) / 100 - 1e-9);
      roofRows.push({
        key: "starter", group: "roof",
        label: "Starter strip",
        shortLabel: "Starter strip",
        basis: "Eaves + rakes, true 3D length",
        net: perimeter, netUnit: "lf",
        waste: wasteOf(perimeter),
        orderQty: starterRolls, orderUnit: "rolls",
        orderText: `${r3QtyInt(starterRolls)} roll${starterRolls === 1 ? "" : "s"}`,
        orderNote: `${r3QtyFmt(starterRolls * 100, 0)} lf capacity`,
        orderShort: `${r3QtyInt(starterRolls)} roll${starterRolls === 1 ? "" : "s"}`,
        coverage: "Starter strip: 100 lf per roll"
      });
    }

    const ridgeHip = ridgeLF + hipLF;
    if (ridgeHip > 0.001) {
      const ridgeOrderLf = Math.ceil(withWaste(ridgeHip) - 1e-9);
      roofRows.push({
        key: "ridgehip", group: "roof",
        label: mat.family === "metal" ? "Ridge & hip flashing" : "Ridge & hip cap",
        shortLabel: "Ridge & hip",
        basis: "True 3D ridge + hip length",
        net: ridgeHip, netUnit: "lf",
        waste: wasteOf(ridgeHip),
        orderQty: ridgeOrderLf, orderUnit: "lf",
        orderText: `${r3QtyInt(ridgeOrderLf)} lf`,
        orderNote: `${r3QtyFmt(withWaste(ridgeHip), 2)} lf incl. waste`,
        orderShort: `${r3QtyInt(ridgeOrderLf)} lf`,
        coverage: "Ridge & hip: measured linear feet; cut on site"
      });
    }
    if (valleyLF > 0.001) {
      const valleyOrderLf = Math.ceil(withWaste(valleyLF) - 1e-9);
      roofRows.push({
        key: "valley", group: "roof",
        label: "Valley flashing",
        shortLabel: "Valley metal",
        basis: "True 3D valley length",
        net: valleyLF, netUnit: "lf",
        waste: wasteOf(valleyLF),
        orderQty: valleyOrderLf, orderUnit: "lf",
        orderText: `${r3QtyInt(valleyOrderLf)} lf`,
        orderNote: `${r3QtyFmt(withWaste(valleyLF), 2)} lf incl. waste`,
        orderShort: `${r3QtyInt(valleyOrderLf)} lf`,
        coverage: "Valley flashing: measured linear feet; cut on site"
      });
    }
    if (perimeter > 0.001) {
      const dripLf = withWaste(perimeter);
      const dripSticks = Math.ceil(dripLf / 10 - 1e-9);
      roofRows.push({
        key: "dripedge", group: "roof",
        label: "Drip edge",
        shortLabel: "Drip edge",
        basis: "Eaves + rakes, true 3D length",
        net: perimeter, netUnit: "lf",
        waste: wasteOf(perimeter),
        orderQty: dripSticks, orderUnit: "sticks",
        orderText: `${r3QtyInt(dripSticks)} stick${dripSticks === 1 ? "" : "s"}`,
        orderNote: `${r3QtyFmt(dripLf, 2)} lf incl. waste`,
        orderShort: `${r3QtyInt(dripSticks)} stick${dripSticks === 1 ? "" : "s"}`,
        coverage: "Drip edge: 10 ft sticks"
      });
    }

    let wallQty;
    let wallOrder;
    let wallShort;
    let wallNote;
    let wallOrderUnit;
    let wallCoverage;
    if (wallInfo.pattern === "brick") {
      wallQty = Math.ceil(wallWithWaste * 7 - 1e-9);
      wallOrderUnit = "bricks";
      wallOrder = `${r3QtyInt(wallQty)} bricks`;
      wallShort = `${r3QtyInt(wallQty)} bricks`;
      wallNote = `${r3QtyFmt(wallWithWaste, 2)} sf \u00d7 7 per sf`;
      wallCoverage = "Brick: 7 bricks per sf";
    } else if (wallInfo.pattern === "stone") {
      wallQty = Math.ceil(wallWithWaste / 10 - 1e-9);
      wallOrderUnit = "boxes";
      wallOrder = `${r3QtyInt(wallQty)} boxes`;
      wallShort = `${r3QtyInt(wallQty)} boxes`;
      wallNote = `${r3QtyFmt(wallWithWaste, 2)} sf \u00f7 10 sf per box`;
      wallCoverage = "Stone veneer: 10 sf per box";
    } else {
      wallQty = Math.ceil((wallWithWaste / 100) * 10 - 1e-9) / 10;
      wallOrderUnit = "sq";
      wallOrder = `${r3QtyFmt(wallQty, 1)} sq`;
      wallShort = `${r3QtyFmt(wallQty, 1)} sq`;
      wallNote = `${r3QtyFmt(wallWithWaste, 2)} sf incl. waste`;
      wallCoverage = `${wallInfo.label}: sold by the square (100 sf)`;
    }
    wallRows.push({
      key: "wallcover", group: "wall",
      label: `Wall cover \u00b7 ${wallInfo.label}`,
      shortLabel: "Wall cover",
      basis: "3D wall mesh area less window + door openings",
      net: wallNet, netUnit: "sf",
      waste: wallWaste,
      orderQty: wallQty, orderUnit: wallOrderUnit,
      orderText: wallOrder, orderNote: wallNote, orderShort: wallShort,
      coverage: wallCoverage
    });
    if (wallNet > 0.001) {
      const wrapRolls = Math.ceil(wallWithWaste / 1000 - 1e-9);
      wallRows.push({
        key: "wrap", group: "wall",
        label: "Weather barrier",
        shortLabel: "Wall wrap",
        basis: "3D wall mesh area less window + door openings",
        net: wallNet, netUnit: "sf",
        waste: wallWaste,
        orderQty: wrapRolls, orderUnit: "rolls",
        orderText: `${r3QtyInt(wrapRolls)} roll${wrapRolls === 1 ? "" : "s"}`,
        orderNote: `${r3QtyFmt(wrapRolls * 10, 0)} sq capacity`,
        orderShort: `${r3QtyInt(wrapRolls)} roll${wrapRolls === 1 ? "" : "s"}`,
        coverage: "Weather barrier: 10 sq (1,000 sf) per roll"
      });
    }
    const rows = [...roofRows, ...wallRows];
    const coverages = [];
    rows.forEach((r) => { if (!coverages.includes(r.coverage)) coverages.push(r.coverage); });
    return {
      wastePct: R3_WASTE_PCT,
      wasteRate: R3_WASTE_RATE,
      roofArea, roofWaste: wasteOf(roofArea), roofWithWaste: roofOrderRaw,
      squares: roofArea / 100, squaresWaste: roofSqWaste, squaresOrder: roofSqOrder,
      wallGross: grossWall, wallOpenings: openingArea, wallNet, wallWaste, wallWithWaste,
      wallNetWithWaste: wallWithWaste,
      windowCount: openings.windowCount, windowArea: openings.windowSqFt,
      doorCount: openings.doorCount, doorArea: openings.doorSqFt,
      ridgeLF, hipLF, valleyLF, eaveLF, rakeLF,
      rows, roofRows, wallRows, coverages
    };
  };
